import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAttendance,contactData,cartRows,cartTotal } from '../../src/modules/wedding-v8/api.js';
const base={name:'Pessoa Fictícia',phone:'83999999999',email:'teste@example.com',consent:true,attendance:'yes',type:'family',adults:['Adulto Fictício'],children:['Criança Fictícia']};
test('v8: separa adultos e crianças e conta titular',()=>{const r=normalizeAttendance(base);assert.equal(r.adultCount,2);assert.equal(r.childCount,1);assert.equal(r.partySize,3);});
test('v8: ausência ignora acompanhantes',()=>{const r=normalizeAttendance({...base,attendance:'no'});assert.equal(r.partySize,0);assert.equal(r.adultCount,0);assert.equal(r.childCount,0);});
test('v8: nome duplicado, contato inválido e consentimento ausente são rejeitados',()=>{assert.throws(()=>normalizeAttendance({...base,children:['ADULTO FICTÍCIO']}));assert.throws(()=>contactData({...base,phone:'123'}));assert.throws(()=>contactData({...base,consent:false}));});
test('v8: carrinho calcula centavos e não inventa preços',()=>{const c=new Map([['1',2],['2',1]]);const rows=cartRows(c,[{id:'1',name:'A',price:0.1},{id:'2',name:'B',price:0.2}]);assert.equal(cartTotal(rows),0.4);assert.equal(cartTotal([{price:null,quantity:1}]),null);});
