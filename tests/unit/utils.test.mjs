import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, fold, titleCaseName, isEmail, isPhoneBR, splitNames } from '../../src/utils/text.js';
import { parseMoney, money } from '../../src/utils/format.js';
import { crc32, createZip } from '../../src/utils/zip.js';
import { buildXlsx, colName, sheetName } from '../../src/utils/xlsx.js';
import { toCsv, safeCell } from '../../src/utils/csv.js';
import { buildIcs } from '../../src/utils/ics.js';
import { seededRandom } from '../../src/utils/id.js';

test('texto: limpeza, controle bidi, acentos e capitalização', () => {
  assert.equal(cleanText('  Ana‮  \u0007 Souza  '), 'Ana Souza');
  assert.equal(cleanText('a'.repeat(600)).length, 500);
  assert.equal(cleanText('linha 1\r\n\r\n\r\nlinha 2', { multiline: true }), 'linha 1\n\nlinha 2');
  assert.equal(fold('  JOÃO  da Conceição! '), 'joao da conceicao');
  assert.equal(titleCaseName('maria DAS dores e silva'), 'Maria das Dores e Silva');
  assert.ok(isEmail('nome@dominio.com.br') && !isEmail('nome@dominio'));
  assert.ok(isPhoneBR('+55 (83) 99999-0000') && isPhoneBR('8333331234') && !isPhoneBR('12345'));
  assert.deepEqual(splitNames('Ana, João\n\nMaria;'), ['Ana', 'João', 'Maria']);
});

test('dinheiro: leitura e formatação pt-BR', () => {
  assert.equal(parseMoney('1.249,90'), 1249.9);
  assert.equal(parseMoney('249.90'), 249.9);
  assert.ok(Number.isNaN(parseMoney('abc')));
  assert.match(money(249.9), /R\$\s?249,90/);
});

test('ZIP: CRC32 de referência e estrutura', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const z = createZip([{ name: 'a.txt', data: 'olá' }]);
  assert.deepEqual([...z.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const view = new DataView(z.buffer);
  assert.equal(view.getUint32(z.length - 22, true), 0x06054b50); // fim do diretório central
});

test('XLSX: colunas, nomes de aba e conteúdo escapado', () => {
  assert.equal(colName(0), 'A');
  assert.equal(colName(25), 'Z');
  assert.equal(colName(26), 'AA');
  assert.equal(sheetName('a/b*c?[d]', 0), 'a b c  d');
  const bytes = buildXlsx([{ name: 'Teste', columns: [{ label: 'Nome', value: (r) => r.n }, { label: 'Valor', type: 'money', value: (r) => r.v }], rows: [{ n: '<script>&', v: 10.5 }] }]);
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes('&lt;script&gt;&amp;'));
  assert.ok(!text.includes('<script>'));
  assert.ok(text.includes('<v>10.5</v>'));
});

test('CSV: proteção contra injeção de fórmulas e aspas', () => {
  assert.equal(safeCell('=HYPERLINK("x")'), `'=HYPERLINK("x")`);
  assert.equal(safeCell('+55 83'), "'+55 83");
  assert.equal(safeCell('Ana'), 'Ana');
  const csv = toCsv([{ a: 'x;y', b: '=1+1' }], [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }]);
  assert.equal(csv, '﻿A;B\r\n"x;y";\'=1+1');
});

test('ICS: evento válido, horário em UTC e escapes', () => {
  const ics = buildIcs({ uid: 'u1', title: 'Casamento', start: '2027-05-01T16:30:00-03:00', location: 'Capela, Rua X; Esperança' });
  assert.ok(ics.includes('DTSTART:20270501T193000Z'));
  assert.ok(ics.includes('LOCATION:Capela\\, Rua X\\; Esperança'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR') && ics.trim().endsWith('END:VCALENDAR'));
  assert.ok(ics.split('\r\n').every((l) => l.length <= 75));
});

test('Aleatório determinístico (distribuição das pétalas)', () => {
  const a = seededRandom(7); const b = seededRandom(7);
  const seqA = [a(), a(), a()]; const seqB = [b(), b(), b()];
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((x) => x >= 0 && x < 1));
});
