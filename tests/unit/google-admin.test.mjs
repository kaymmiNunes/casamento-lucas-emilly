import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet,onRequestPost} from '../../functions/api/admin.js';
import {onRequestPost as publicPost} from '../../functions/api/casamento.js';
const origin='https://convite.example';const env={ADMIN_ORIGIN:origin,ADMIN_ALLOWED_EMAILS:'couple@gmail.com',ADMIN_SESSION_SECRET:'x'.repeat(48),GOOGLE_OAUTH_CLIENT_ID:'client',GOOGLE_OAUTH_CLIENT_SECRET:'secret',GOOGLE_SCRIPT_URL:'https://script.google.com/macros/s/abc/exec',GOOGLE_SYNC_SECRET:'sync'};
const post=(action,data={},cookie='',o=origin)=>new Request(origin+'/api/admin',{method:'POST',headers:{Origin:o,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action,data})});
test('painel falha fechado sem sessão ou origem autorizada',async()=>{
 assert.equal((await onRequestPost({request:post('admin_list'),env})).status,401);
 assert.equal((await onRequestPost({request:post('admin_update',{},'','https://evil.example'),env})).status,403);
 assert.equal((await onRequestPost({request:post('session'),env:{}})).status,503);
 assert.equal((await publicPost({request:post('admin_list'),env})).status,400);
});
test('OAuth valida estado, conta verificada, sessão assinada e bloqueia alterações na sessão',async()=>{
 const first=await onRequestGet({request:new Request(origin+'/api/admin?action=login'),env});assert.equal(first.status,303);
 const loc=new URL(first.headers.get('Location'));assert.equal(loc.searchParams.get('redirect_uri'),origin+'/api/admin');assert.equal(loc.searchParams.get('code_challenge_method'),'S256');
 const cookie=first.headers.getSetCookie()[0].split(';')[0],state=loc.searchParams.get('state');
 const cb=s=>new Request(origin+'/api/admin?code=abc&state='+s,{headers:{Cookie:cookie}});
 const original=globalThis.fetch;let account='couple@gmail.com';let scriptCalls=0;
 globalThis.fetch=async(url,opts)=>{if(url.includes('oauth2.googleapis.com/token')){assert.ok(opts.body.get('code_verifier'));return Response.json({access_token:'token'});}if(url.includes('openidconnect.googleapis.com'))return Response.json({email:account,email_verified:true,sub:'123'});scriptCalls++;assert.equal(JSON.parse(opts.body).secret,'sync');return Response.json({ok:true,data:{guests:[]}});};
 try{
  assert.match((await onRequestGet({request:cb('bad'),env})).headers.get('Location'),/cancelado/);
  account='other@gmail.com';assert.match((await onRequestGet({request:cb(state),env})).headers.get('Location'),/negado/);
  account='couple@gmail.com';const res=await onRequestGet({request:cb(state),env});assert.equal(res.headers.get('Location'),'/pages/admin.html');
  const sc=res.headers.getSetCookie().find(x=>x.startsWith('__Host-wedding-admin=')).split(';')[0];assert.match(res.headers.getSetCookie()[1],/Secure; HttpOnly; SameSite=Lax/);
  assert.equal((await onRequestPost({request:post('session',{},sc),env})).status,200);
  assert.equal((await onRequestPost({request:post('admin_list',{},sc),env})).status,200);assert.equal(scriptCalls,1);
  assert.equal((await onRequestPost({request:post('session',{},sc+'invalid'),env})).status,401);
  assert.equal((await onRequestPost({request:post('session',{},sc),env:{...env,ADMIN_ALLOWED_EMAILS:'other@gmail.com'}})).status,401);
  assert.equal((await onRequestPost({request:post('logout',{},sc),env})).headers.getSetCookie().length,2);
 }finally{globalThis.fetch=original;}
});

import {readFileSync} from 'node:fs';
import vm from 'node:vm';
function scriptFixture(){
 const headers={guests:['Protocolo','Data','Nome','WhatsApp','E-mail','Grupo/Família','Observações'],confirmations:['Protocolo','Data','Nome','Presença','Modalidade','Adultos','Crianças','Total','Adultos acompanhantes','Crianças acompanhantes','WhatsApp','E-mail','Mensagem'],gifts:['Protocolo','Data','Nome','WhatsApp','E-mail','Presentes','Quantidade total','Mensagem','Situação','Chave da solicitação'],messages:['Protocolo','Data','Nome','E-mail','Mensagem','Situação']};
 const rows={'Convidados':[headers.guests],'Confirmações':[headers.confirmations,['c1','2026-12-14','Pessoa Teste','Sim','Individual',1,0,1,'','','83999999999','','']],'Intenções':[headers.gifts,['g1','2026-12-14','Pessoa Teste','','','1 × Copos',1,'','Aguardando contato','private-key']],'Mensagens':[headers.messages,['m1','2026-12-14','Pessoa Teste','','Felicidades!','Pendente']]};
 const clean=x=>typeof x==='string'&&x.startsWith("'")?x.slice(1):x;
 const sheet=name=>({getLastRow:()=>rows[name].length,getLastColumn:()=>rows[name][0].length,getRange:(row,col,n=1,w=1)=>({getValues:()=>rows[name].slice(row-1,row-1+n).map(r=>r.slice(col-1,col-1+w)),setValue:v=>{rows[name][row-1][col-1]=clean(v);},setValues:vs=>{vs.forEach((r,i)=>r.forEach((v,j)=>rows[name][row-1+i][col-1+j]=clean(v)));}}),appendRow:r=>rows[name].push(Array.from(r,clean)),deleteRow:i=>rows[name].splice(i-1,1)});
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='SYNC_SECRET'?'secret':'sheet'})},SpreadsheetApp:{openById:()=>({getSheetByName:n=>rows[n]?sheet(n):null}),flush:()=>{}},ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({setMimeType:()=>JSON.parse(text)})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},Utilities:{getUuid:()=>`id-${Math.random()}`},console});
 vm.runInContext(readFileSync(new URL('../../google-apps-script/Code.gs',import.meta.url),'utf8'),c);
 return {rows,call:(action,data={},secret='secret')=>c.doPost({postData:{contents:JSON.stringify({action,data,secret})}})};
}
test('Apps Script: administração privada, edição familiar, moderação e controle de concorrência',()=>{
 const {rows,call}=scriptFixture();assert.equal(call('admin_list',{},'wrong').ok,false);const list=call('admin_list').data;assert.equal(list.gifts[0].length,9);assert.equal(list.guests.length,0);
 assert.equal(call('admin_guest_add',{table:'guests',name:'Convidado Novo',phone:'83999999999',group:'Família A'}).ok,true);assert.equal(rows.Convidados.length,2);
 assert.equal(call('admin_update',{table:'confirmations',id:'c1',original:list.confirmations[0],name:'Pessoa Teste',phone:'83999999999',attendance:'Sim',adults:['Outro adulto'],children:['Uma criança']}).ok,true);assert.deepEqual(rows['Confirmações'][1].slice(5,8),[2,1,3]);
 assert.equal(call('admin_delete',{table:'confirmations',id:'c1',original:list.confirmations[0]}).ok,false);
 assert.equal(call('admin_update',{table:'messages',id:'m1',original:list.messages[0],status:'Aprovada'}).ok,true);assert.equal(call('mural').data[0].message,'Felicidades!');
 assert.equal(call('admin_update',{table:'gifts',id:'g1',original:list.gifts[0],status:'Concluída'}).ok,true);assert.equal(rows['Intenções'][1][8],'Concluída');
 const next=call('admin_list').data;assert.equal(call('admin_delete',{table:'messages',id:'m1',original:next.messages[0]}).ok,true);assert.equal(call('mural').data.length,0);
});
