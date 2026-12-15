import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioPlayer } from '../../src/modules/audio/audio-player.js';

// Testa o fluxo do player sem depender de codecs ou do navegador.
test('pausa, retomada e interrupção de fades preservam posição e volume', async () => {
  const previous = new Map();
  class FakeAudio {
    paused = true; volume = 1; currentTime = 0; loop = false;
    get src() { return this._src ?? ''; }
    set src(v) { this._src = new URL(v, globalThis.location.href).href; this.currentTime = 0; }
    async play() { this.paused = false; }
    pause() { this.paused = true; }
  }
  const globals = {
    Audio: FakeAudio, document: { querySelector: () => null },
    location: { protocol: 'file:', href: 'file:///convite/index.html' },
    localStorage: { getItem: () => null }, window: {},
    requestAnimationFrame: fn => setTimeout(() => fn(performance.now()), 1),
    cancelAnimationFrame: id => clearTimeout(id),
  };
  for (const [key, val] of Object.entries(globals)) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value: val, configurable: true, writable: true });
  }
  try {
    const p = new AudioPlayer({ root: null, music: { src: 'assets/audio/full.mp3', volume: .15, fadeInMs: 3, fadeOutMs: 20, startAfterEnvelope: true }, allowLocalPreview: false });
    await p.play();
    assert.equal(p.audio.volume, .15);
    assert.equal(p.audio.loop, true);
    p.audio.currentTime = 150;
    await p.pause({ fade: false });
    await p.play();
    assert.equal(p.audio.currentTime, 150);
    const pause = p.pause();
    const resume = p.play();
    await Promise.all([pause, resume]);
    assert.equal(p.audio.paused, false);
    assert.equal(p.audio.currentTime, 150);
    assert.equal(p.audio.volume, .15);
    await p.pause();
    assert.equal(p.audio.paused, true);
  } finally {
    for (const [key, desc] of previous) {
      if (desc) Object.defineProperty(globalThis, key, desc); else delete globalThis[key];
    }
  }
});

test('volume não ajustável seleciona faixa atenuada e não depende de AudioContext', async () => {
  const previous = new Map();
  class NativeAudio {
    paused = true; loop = false; currentTime = 0;
    get volume() { return 1; }
    set volume(v) { /* iOS pode ignorar o setter */ }
    async play() { this.paused = false; }
    pause() { this.paused = true; }
  }
  const globals = { Audio: NativeAudio, document: { querySelector: () => null, baseURI: 'https://convite.test/' },
    location: { protocol: 'https:', href: 'https://convite.test/' }, localStorage: { getItem: () => null },
    window: { AudioContext: class { constructor() { throw new Error('não deve ser usado'); } } },
    cancelAnimationFrame: () => {}, requestAnimationFrame: () => { throw new Error('fade não disponível neste aparelho'); } };
  for (const [key, val] of Object.entries(globals)) { previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { value: val, configurable: true, writable: true }); }
  try {
    const player = new AudioPlayer({root:null,music:{src:'full.mp3',quietSrc:'quiet.mp3',volume:.15,startAfterEnvelope:true},allowLocalPreview:false});
    assert.equal(player.supportsVolume,false);
    assert.equal(player.audio.src,'https://convite.test/quiet.mp3?v=831');
    await player.play(); assert.equal(player.audio.paused,false);
    await player.pause(); assert.equal(player.audio.paused,true);
  } finally { for (const [key, desc] of previous) { if (desc) Object.defineProperty(globalThis,key,desc); else delete globalThis[key]; } }
});
