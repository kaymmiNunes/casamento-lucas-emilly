/** Contraste das combinações de cor usadas em TEXTO (WCAG 2.2 AA: 4,5:1; texto grande: 3:1). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from './helpers.mjs';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
const token = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1];

const pairs = [
  ['fuchsia-ink sobre marfim (eyebrows, links)', token('c-fuchsia-ink'), token('c-ivory'), 4.5],
  ['fuchsia-ink sobre rosa delicado', token('c-fuchsia-ink'), token('c-rose'), 4.5],
  ['fuchsia-deep sobre marfim (títulos)', token('c-fuchsia-deep'), token('c-ivory'), 4.5],
  ['texto suave sobre marfim', token('c-muted'), token('c-ivory'), 4.5],
  ['texto suave sobre rosa delicado', token('c-muted'), token('c-rose'), 4.5],
  ['dourado de texto sobre marfim', token('c-gold-ink'), token('c-ivory'), 4.5],
  ['eucalipto de texto sobre marfim', token('c-eucalyptus-ink'), token('c-ivory'), 4.5],
  ['texto principal sobre página', token('c-ink'), token('surface-page') ?? '#f7efe9', 4.5],
  ['branco sobre botão fúcsia', '#ffffff', token('c-fuchsia-deep'), 4.5],
  ['texto claro sobre contagem (#98185a)', '#fce3ee', '#98185a', 4.5],
  ['rodapé sobre fúcsia noturno', '#f9e3ec', token('c-fuchsia-night'), 4.5],
  ['azul royal (foco/links) sobre marfim', token('c-royal'), token('c-ivory'), 4.5],
  ['placeholder de campo', '#7d6c73', '#fffefb', 4.5],
  ['erro sobre fundo de erro', token('c-danger'), token('c-danger-bg'), 4.5],
];

for (const [label, fg, bg, min] of pairs) {
  test(`contraste: ${label}`, () => {
    assert.ok(fg && bg, `token ausente para ${label}`);
    const ratio = contrast(fg, bg);
    assert.ok(ratio >= min, `${label}: ${ratio.toFixed(2)}:1 < ${min}:1`);
  });
}
