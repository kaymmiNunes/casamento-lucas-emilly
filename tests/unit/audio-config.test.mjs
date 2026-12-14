import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { wedding } from '../../src/config/wedding.config.js';
test('trilha completa: volume inicial 30%, fonte MP3, loop e início pelo selo', () => {
  assert.equal(wedding.music.volume, 0.3);
  assert.equal(wedding.music.type, 'audio/mpeg');
  assert.equal(wedding.music.startAfterEnvelope, true);
  const file = new URL('../../' + wedding.music.src, import.meta.url);
  if (existsSync(file)) assert.ok(statSync(file).size > 2000000);
  const player = readFileSync(new URL('../../src/modules/audio/audio-player.js', import.meta.url), 'utf8');
  assert.match(player, /this\.audio\.loop = true/);
});
