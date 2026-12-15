/**
 * Trilha sonora com transições suaves (fade-in/fade-out).
 *
 * - Respeita as políticas de reprodução automática: só toca após um gesto do
 *   convidado (abrir o envelope ou apertar "Reproduzir").
 * - Usa Web Audio (GainNode) para fades — funciona inclusive no iOS, onde
 *   `audio.volume` é somente leitura. Sem Web Audio, recorre ao volume do elemento.
 * - Pausa ao trocar de aba e retoma ao voltar.
 * - A gravação fornecida está em assets/audio; confirme a autorização antes de publicar.
 *
 * @module modules/audio/audio-player
 */
import { qs, setText, assetBase } from '../../utils/dom.js';

const PREF_KEY = 'casamento:music-volume-v829';

export class AudioPlayer {
  /**
   * @param {{ root: HTMLElement|null, music: any, allowLocalPreview: boolean }} opts
   */
  constructor({ root, music, allowLocalPreview }) {
    this.root = root;
    this.music = music;
    this.allowLocalPreview = allowLocalPreview;
    this.audio = new Audio();
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.src = music.src ? assetBase() + music.src : null;
    if (this.src) this.audio.src = this.src;
    this.objectUrl = null;
    this.ctx = null;
    this.gain = null;
    this.target = this.#loadVolume();
    this.resumeOnVisible = false;
    this.fadeRaf = 0;
    this.fadeTimer = 0;
    this.fadeResolve = null;
    this.operation = 0;
    this.wantsPlaying = false;
  }

  init() {
    if (!this.root) return this;
    const $ = (s) => qs(s, this.root);
    this.ui = {
      toggle: $('[data-music-toggle]'), panel: $('[data-music-panel]'), play: /** @type {HTMLButtonElement} */ ($('[data-music-play]')),
      volume: /** @type {HTMLInputElement} */ ($('[data-music-volume]')), status: $('[data-music-status]'),
      file: /** @type {HTMLInputElement} */ ($('[data-music-file]')), local: $('[data-music-local]'), ref: /** @type {HTMLAnchorElement} */ ($('[data-music-reference]')),
      toggleLabel: $('[data-music-toggle-label]'),
    };
    const { toggle, panel, play, volume, file, local, ref } = this.ui;

    if (ref && this.music.referenceUrl) ref.href = this.music.referenceUrl; else ref?.parentElement?.remove();
    if (!this.allowLocalPreview) local?.remove();
    if (!this.src && !this.allowLocalPreview) play.closest('.music__controls')?.setAttribute('hidden', '');
    volume.value = String(Math.round(this.target * 100));

    toggle.addEventListener('click', () => this.#setPanel(panel.hidden));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { this.#setPanel(false); toggle.focus(); } });
    document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !this.root.contains(/** @type {Node} */ (e.target))) this.#setPanel(false); });

    play.addEventListener('click', () => (this.wantsPlaying ? this.pause() : this.play()));
    volume.addEventListener('input', () => {
      this.target = Number(volume.value) / 100;
      if (this.wantsPlaying) this.#applyVolume(this.target);
      try { localStorage.setItem(PREF_KEY, String(this.target)); } catch { /* preferência opcional */ }
    });
    file?.addEventListener('change', () => {
      const f = file.files?.[0];
      if (!f) return;
      if (!f.type.startsWith('audio/')) { this.#status('Selecione um arquivo de áudio.'); return; }
      if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = URL.createObjectURL(f);
      this.src = this.objectUrl;
      this.audio.src = this.src;
      this.#sync();
      this.play();
    });

    this.audio.addEventListener('play', () => this.#sync());
    this.audio.addEventListener('pause', () => this.#sync());
    this.audio.addEventListener('error', () => { ++this.operation; this.wantsPlaying = false; this.#cancelFade(); this.#sync(); this.#status('Não foi possível carregar o áudio.'); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.wantsPlaying) { this.pause({ fade: false }); this.resumeOnVisible = true; }
      else if (document.hidden && !this.audio.paused) { this.pause({ fade: false }); }
      else if (!document.hidden && this.resumeOnVisible) { this.resumeOnVisible = false; this.play(); }
    });
    window.addEventListener('pagehide', () => { if (this.objectUrl) URL.revokeObjectURL(this.objectUrl); });

    this.#sync();
    return this;
  }

  #loadVolume() {
    try {
      const v = Number.parseFloat(localStorage.getItem(PREF_KEY) ?? '');
      if (Number.isFinite(v) && v >= 0 && v <= 1) return v;
    } catch { /* sem armazenamento */ }
    return this.music.volume ?? 0.15;
  }

  #setPanel(open) {
    this.ui.panel.hidden = !open;
    this.ui.toggle.setAttribute('aria-expanded', String(open));
    if (open) (this.ui.play.disabled ? this.ui.ref : this.ui.play)?.focus({ preventScroll: true });
  }

  #status(text) { setText(this.ui?.status, text); }

  #sync() {
    if (!this.ui) return;
    const playing = this.wantsPlaying;
    this.root.classList.toggle('is-playing', playing);
    this.ui.play.disabled = !this.src;
    this.ui.play.setAttribute('aria-label', playing ? 'Pausar' : 'Reproduzir');
    this.ui.play.querySelector('use')?.setAttribute('href', `${assetBase()}assets/icons/icons.svg#${playing ? 'i-pause' : 'i-play'}`);
    setText(this.ui.toggleLabel, playing ? 'Música tocando — abrir controles' : 'Controles da música');
    if (!this.src) this.#status('');
    else this.#status(playing ? 'Reproduzindo.' : 'Pausada.');
  }

  /** Cria o grafo Web Audio (precisa acontecer dentro de um gesto do usuário). */
  #ensureGraph() {
    if (location.protocol === 'file:' || this.ctx || !('AudioContext' in window || 'webkitAudioContext' in window)) return;
    try {
      const Ctx = window.AudioContext ?? /** @type {any} */ (window).webkitAudioContext;
      this.ctx = new Ctx();
      const source = this.ctx.createMediaElementSource(this.audio);
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;
      source.connect(this.gain).connect(this.ctx.destination);
    } catch {
      this.ctx = null;
      this.gain = null;
    }
  }

  #applyVolume(v) {
    this.#cancelFade();
    if (this.gain && this.ctx) {
      const t = this.ctx.currentTime;
      this.gain.gain.setTargetAtTime(v, t, 0.05);
    } else this.audio.volume = v;
  }

  /** Cancela uma transição sem deixar a promessa anterior pendente. */
  #cancelFade() {
    cancelAnimationFrame(this.fadeRaf);
    clearTimeout(this.fadeTimer);
    if (this.gain && this.ctx) {
      const g = this.gain.gain;
      const t = this.ctx.currentTime;
      if (typeof g.cancelAndHoldAtTime === 'function') g.cancelAndHoldAtTime(t);
      else { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); }
    }
    const resolve = this.fadeResolve;
    this.fadeResolve = null;
    resolve?.();
  }

  /** Rampa de volume suave. */
  #fade(to, ms) {
    this.#cancelFade();
    return new Promise((resolve) => {
      this.fadeResolve = resolve;
      const done = () => { this.fadeResolve = null; resolve(); };
      if (this.gain && this.ctx) {
        const g = this.gain.gain;
        const t = this.ctx.currentTime;
        g.linearRampToValueAtTime(to, t + ms / 1000);
        this.fadeTimer = window.setTimeout(done, ms);
        return;
      }
      const from = this.audio.volume;
      const start = performance.now();
      const step = (now) => {
        const k = Math.max(0, Math.min(1, (now - start) / Math.max(1, ms)));
        this.audio.volume = from + (to - from) * (k * k * (3 - 2 * k));
        if (k < 1) this.fadeRaf = requestAnimationFrame(step); else done();
      };
      this.fadeRaf = requestAnimationFrame(step);
    });
  }

  /** Chamado no clique do envelope (gesto do usuário). */
  startFromGesture() {
    if (!this.music.startAfterEnvelope || !this.src || this.wantsPlaying) return;
    this.play().catch(() => this.#status('Toque em Reproduzir para ouvir a música.'));
  }

  async play() {
    if (!this.src) { this.#sync(); return; }
    const op = ++this.operation;
    this.wantsPlaying = true;
    this.resumeOnVisible = false;
    this.#cancelFade();
    if (this.audio.src !== new URL(this.src, location.href).href) this.audio.src = this.src;
    this.#ensureGraph();
    this.#applyVolume(0);
    this.#sync();
    try {
      // Inicia ambos os pedidos no mesmo gesto, inclusive em dispositivos móveis.
      const resume = this.ctx?.resume();
      const playback = this.audio.play();
      await Promise.all([resume, playback]);
      if (op !== this.operation) return;
      await this.#fade(this.target, this.music.fadeInMs ?? 650);
    } catch {
      if (op !== this.operation) return;
      this.wantsPlaying = false;
      this.audio.pause();
      this.#sync();
      this.#status('Toque em Reproduzir para ouvir a música.');
    }
  }

  async pause({ fade = true } = {}) {
    const op = ++this.operation;
    this.wantsPlaying = false;
    this.resumeOnVisible = false;
    this.#cancelFade();
    this.#sync();
    if (fade && !this.audio.paused) await this.#fade(0, this.music.fadeOutMs ?? 800);
    if (op !== this.operation) return;
    this.audio.pause();
    this.#sync();
  }
}
