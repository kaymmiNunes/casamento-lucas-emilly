import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('pétalas globais e claras na contagem e no agradecimento, sem duplicação no hero',()=>{
 const html=read('index.html'), css=read('src/styles/animations.css'), main=read('src/main.js');
 assert.match(html,/petal-field--global" data-petals="global"/);
 assert.match(html,/petal-field--light" data-petals="thanks"/);
 assert.match(html,/petal-field--light" data-petals="countdown"/);
 assert.doesNotMatch(html,/data-petals="hero"/);
 assert.match(css,/\.petal-field--light \.petal \{ filter: brightness\(0\) invert\(1\)/);
 assert.match(css,/mask-image: linear-gradient/);
 assert.match(main,/countdown: qs\('#contagem'\), thanks: qs\('#agradecimento'\)/);
 assert.match(main,/section\.getBoundingClientRect/);
 assert.match(css,/transparent var\(--countdown-start\) var\(--countdown-end\)/);
 assert.match(css,/transparent var\(--thanks-start\) var\(--thanks-end\)/);
});
test('rodapé compacto sem data e com autoria',()=>{
 const footer=read('index.html').match(/<footer class="footer">[\s\S]*?<\/footer>/)[0];
 assert.match(footer,/Gostou do site\? Venha garantir o seu!/);
 assert.match(footer,/Kaymmi Nunes/);
 assert.doesNotMatch(footer,/01 · 05 · 2027|footer__date/);
});
