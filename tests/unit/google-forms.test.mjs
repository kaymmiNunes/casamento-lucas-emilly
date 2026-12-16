import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formUrl, sheetUrl } from '../../src/modules/google-forms/config.js';
const config=JSON.parse(readFileSync(new URL('../../data/google-forms.json',import.meta.url),'utf8'));
test('Google Forms: aceita apenas links HTTPS de resposta',()=>{
  assert.ok(formUrl('https://docs.google.com/forms/d/e/abc_123/viewform?entry.123=Individual'));
  assert.ok(formUrl('https://forms.gle/abc123'));
  for(const u of ['','javascript:alert(1)','http://forms.gle/a','https://docs.google.com.evil.test/forms/d/e/x/viewform','https://docs.google.com/forms/d/x/edit','https://evil@docs.google.com/forms/d/x/viewform']) assert.equal(formUrl(u),'');
});
test('Google Sheets: aceita apenas URL da planilha privada',()=>{
  assert.ok(sheetUrl('https://docs.google.com/spreadsheets/d/abc123/edit#gid=0'));
  assert.equal(sheetUrl('https://example.com/spreadsheets/d/x/edit'),'');
});
test('catálogo contém 30 contribuições simbólicas com valores a partir de R$ 200 e centavos não nulos',()=>{
  assert.equal(config.catalog.length,30);
  assert.equal(new Set(config.catalog.map(g=>g.id)).size,30);
  assert.ok(config.catalog.every(g=>/^S\d{2}$/.test(g.id)));
  assert.ok(config.catalog.every(g=>g.kind==='Simbólico'));
  assert.ok(config.catalog.every(g=>Number.isFinite(g.price)&&g.price>=200&&!Number.isInteger(g.price)&&Math.abs(g.price*100-Math.round(g.price*100))<1e-7));
});
test('catálogo do gerador e do portal são iguais',()=>{
  const script=readFileSync(new URL('../../google-apps-script/Code.gs',import.meta.url),'utf8');
  const match=script.match(/^const CATALOGO = ([\s\S]*?);\n/);
  assert.deepEqual(JSON.parse(match[1]),config.catalog);
});
