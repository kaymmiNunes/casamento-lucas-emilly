import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { wedding } from '../../src/config/wedding.config.js';
test('trilha completa: volume inicial 15%, fonte MP3, loop e início pelo selo', () => {
  assert.equal(wedding.music.volume, 0.15);
  assert.equal(wedding.music.type, 'audio/mpeg');
  assert.equal(wedding.music.startAfterEnvelope, true);
  const file = new URL('../../' + wedding.music.src, import.meta.url);
  assert.ok(existsSync(file), 'O MP3 completo precisa estar presente antes da publicação.');
  assert.ok(statSync(file).size > 2000000, 'O arquivo esperado é a gravação integral otimizada, não o trecho antigo.');
  const player = readFileSync(new URL('../../src/modules/audio/audio-player.js', import.meta.url), 'utf8');
  assert.match(player, /this\.audio\.loop = true/);
});

test('git permite o MP3 oficial mas continua ignorando outras gravações', () => {
  const rules = readFileSync(new URL('../../.gitignore', import.meta.url), 'utf8');
  assert.match(rules, /^assets\/audio\/\*\.mp3$/m);
  assert.ok(rules.indexOf('!'+wedding.music.src) > rules.indexOf('assets/audio/*.mp3'));
});

test('faixa atenuada integral presente e permitida no Git', () => {
  const file = new URL('../../' + wedding.music.quietSrc, import.meta.url);
  assert.ok(existsSync(file));
  assert.ok(statSync(file).size > 2000000);
  const rules = readFileSync(new URL('../../.gitignore', import.meta.url), 'utf8');
  assert.ok(rules.includes('!' + wedding.music.quietSrc));
  const player = readFileSync(new URL('../../src/modules/audio/audio-player.js', import.meta.url), 'utf8');
  assert.doesNotMatch(player, /createMediaElementSource|new AudioContext|\.ctx\?\.resume/);
});
