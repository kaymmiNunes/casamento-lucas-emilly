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
  assert.doesNotMatch(hero,/href="#cerimonia"|Ver detalhes/); assert.match(hero,/class="scroll-cue" href="#versiculo"/);
  assert.match(html,/class="btn nav__cta" href="#confirmacao"/);assert.match(html,/id="confirmacao"/);
});

test("Indicador de rolagem responsivo sem botão de detalhes",()=>{
  const html=read('index.html');
  assert.match(html,/scroll-cue__desktop">Role para continuar/);
  assert.match(html,/scroll-cue__mobile">Deslize para cima/);
  assert.match(html,/class="scroll-cue__arrows"/);
  assert.match(html,/id="versiculo"/);
  assert.match(read('src/styles/layout.css'),/\(pointer: coarse\), \(hover: none\)/);
  assert.doesNotMatch(read('src/styles/responsive.css'),/\.scroll-cue\s*\{\s*display:\s*none/);
  assert.match(read('src/styles/animations.css'),/scroll-nudge 1\.6s var\(--ease-in-out\) 3/);
});


test("Pétalas mobile preservam queda e rotação 2D sem reativar a rotação 3D",()=>{
  const css=read('src/styles/animations.css');
  const mobile=css.slice(css.indexOf('@media (max-width: 900px), (pointer: coarse)'));
  const rule=mobile.match(/\.petal\s*\{[^}]+\}/)[0];
  assert.match(rule,/petal-fall var\(--fall\)/);
  assert.match(rule,/petal-mobile-spin var\(--tumble\)/);
  assert.doesNotMatch(rule,/petal-tumble|rotate3d/);
  assert.match(mobile,/rotate\(360deg\)/);
  assert.match(css,/\.gate\.is-light\.is-opening \.petal-field \{ display: none; \}/);
  assert.match(css,/prefers-reduced-motion: reduce/);
});


test("Lista de presentes antes da confirmação de presença no fluxo do convite",()=>{
  const html=read('index.html');
  const sections=[...html.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(m=>m[1]);
  const i=sections.indexOf('presentes');
  assert.ok(i>=0);
  assert.deepEqual(sections.slice(i-1,i+3),['cerimonia','presentes','confirmacao','mensagens']);
  assert.match(html,/id="presentes"[\s\S]*?data-gifts-root/);
  assert.match(html,/id="confirmacao"[\s\S]*?data-rsvp-root/);
});
