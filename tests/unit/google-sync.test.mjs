import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { googleRequest } from '../../src/modules/wedding-v8/api.js';
import { onRequestPost } from '../../functions/api/casamento.js';
const url='https://convite.example/api/casamento';
const req=(action, data={})=>new Request(url,{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://convite.example'},body:JSON.stringify({action,data})});
test('API Google: falha fechada sem configuração e rejeita operações administrativas',async()=>{
 assert.equal((await onRequestPost({request:req('health'),env:{}})).status,503);
 const env={GOOGLE_SCRIPT_URL:'https://script.google.com/macros/s/abc/exec',GOOGLE_SYNC_SECRET:'secret'};
 assert.equal((await onRequestPost({request:req('listOrders'),env})).status,400);
});
test('cliente Google só confirma sucesso após resposta positiva',async()=>{
 const data=await googleRequest('/api/casamento','intencao',{items:[]},async(_u,opts)=>{assert.equal(JSON.parse(opts.body).action,'intencao');return Response.json({ok:true,data:{id:'abc'}});});assert.equal(data.id,'abc');
 await assert.rejects(()=>googleRequest('/api/casamento','mensagem',{},async()=>Response.json({ok:false,error:'Falha'})),/Falha/);
});
function mockScript(){const rows={ 'Confirmações':[['header']], 'Intenções':[['header']], 'Mensagens':[['header']] };const sheet=name=>({getLastRow:()=>rows[name].length,getLastColumn:()=>rows[name].at(-1).length,getRange:()=>({getValues:()=>rows[name].slice(1)}),appendRow:r=>rows[name].push(r.map(v=>typeof v==='string'&&v.startsWith("'")?v.slice(1):v))});const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='SYNC_SECRET'?'secret':'sheet'})},SpreadsheetApp:{openById:()=>({getSheetByName:sheet}),flush:()=>{}},ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({setMimeType:()=>JSON.parse(text)})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},Utilities:{getUuid:()=>`id-${Math.random()}`},console});vm.runInContext(readFileSync(new URL('../../google-apps-script/Code.gs',import.meta.url),'utf8'),c);return {rows,call:(action,data={},secret='secret')=>c.doPost({postData:{contents:JSON.stringify({action,data,secret})}})};}
const person={name:'Pessoa Teste',phone:'83999999999',email:'test@example.com',consent:true,message:'Olá'};
test('Apps Script: confirmações familiares, ausência e duplicidade',()=>{const {rows,call}=mockScript();assert.equal(call('confirmacao',{...person,attendance:'yes',type:'family',adultMembers:['Adulto Teste'],childMembers:['Criança Teste']}).ok,true);assert.deepEqual(Array.from(rows['Confirmações'][1].slice(5,8)),[2,1,3]);assert.equal(call('confirmacao',{...person,attendance:'no'}).ok,false);assert.equal(call('confirmacao',{...person,name:'Outra Pessoa',attendance:'no'}).ok,true);assert.deepEqual(Array.from(rows['Confirmações'][2].slice(5,8)),[0,0,0]);});
test('Apps Script: intenção com total calculado no servidor, idempotência e códigos válidos',()=>{const {rows,call}=mockScript();const v={...person,items:[{id:'S01',quantity:2,price:1},{id:'S02',quantity:1,price:1}],requestId:'request-123'};const a=call('intencao',v);assert.equal(a.ok,true);assert.equal(call('intencao',v).data.id,a.data.id);assert.equal(rows['Intenções'].length,2);assert.equal(rows['Intenções'][1][6],3);assert.match(rows['Intenções'][1][5],/Total da intenção: R\$ 644,73/);assert.equal(call('intencao',{...v,items:[{id:'invalid',quantity:1}]}).ok,false);});
test('Apps Script: mural só publica nome e mensagem aprovados; segredo exigido',()=>{const {rows,call}=mockScript();assert.equal(call('mensagem',person,'wrong').ok,false);assert.equal(call('mensagem',person).ok,true);assert.equal(call('mural').data.length,0);rows['Mensagens'][1][5]='Aprovada';assert.deepEqual(JSON.parse(JSON.stringify(call('mural').data)),[{name:person.name,message:person.message}]);});
