import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeAttendance } from '../../src/modules/wedding-v8/api.js';
const read = p => readFileSync(new URL('../../'+p,import.meta.url),'utf8');

test("Confirmação pública sem contador infantil; contrato anterior preservado",()=>{
  const source=read('src/modules/wedding-v8/public.js');
  const form=source.slice(source.indexOf('function attendance('),source.indexOf('function giftArt('));
  assert.doesNotMatch(form,/Criança|counts\.child|members\.child/);
  assert.match(form,/children:\[\]/);
  const r=normalizeAttendance({name:'Pessoa Teste',phone:'83999999999',email:'',consent:true,attendance:'yes',type:'family',adults:['Outro Adulto'],children:[]});
  assert.equal(r.partySize,2);assert.equal(r.childCount,0);assert.deepEqual(r.childMembers,[]);
});

test("Marca do menu contém somente monograma, com nome acessível",()=>{
  const nav=read('index.html').match(/<nav class="nav"[\s\S]*?<\/nav>/)[0];
  assert.match(nav,/<a class="nav__brand" href="#inicio" aria-label="Emilly e Lucas — início do convite"><span class="monogram" data-monogram aria-hidden="true"><\/span><\/a>/);
  assert.doesNotMatch(nav,/nav__brand-text/);
  assert.match(nav,/data-nav-toggle/); assert.match(nav,/href="#confirmacao"/);
});

test("Capa sem atalho para confirmar; navegação e formulário permanecem",()=>{
  const html=read('index.html');
  const hero=html.match(/<header class="hero[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(hero,/href="#confirmacao"|Confirmar presença/);
  assert.match(hero,/href="#cerimonia"/); assert.match(hero,/class="scroll-cue"/);
  assert.match(html,/class="btn nav__cta" href="#confirmacao"/);assert.match(html,/id="confirmacao"/);
});
