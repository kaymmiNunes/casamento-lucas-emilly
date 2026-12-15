/**
 * Trilha sonora com transições suaves (fade-in/fade-out).
 *
 * - Respeita as políticas de reprodução automática: só toca após um gesto do
 *   convidado (abrir o envelope ou apertar "Reproduzir").
 * - Usa reprodução nativa, sem AudioContext: o áudio não depende de um segundo desbloqueio.
 * - Quando o aparelho não permite ajuste de volume por script, usa a versão atenuada.
 * - Pausa ao trocar de aba e retoma ao voltar.
 * - A gravação fornecida está em assets/audio; confirme a autorização antes de publicar.
 *
 * @module modules/audio/audio-player
 */
import { qs, setText, assetBase } from '../../utils/dom.js';

const PREF_KEY = 'casamento:music-volume-v831';

function mediaUrl(path) {
  if (!path) return null;
  const url = new URL(assetBase() + path, document.baseURI || location.href);
  if (url.protocol === 'http:' || url.protocol === 'https:') url.searchParams.set('v', '831');
  return url.href;
}

function mediaError(error, nativeError) {
  if (error?.name === 'NotAllowedError') return 'O navegador bloqueou a reprodução. Toque em Reproduzir novamente.';
  if (nativeError?.code === 2 || error?.name === 'NetworkError') return 'Falha de rede ao carregar a música. Verifique a conexão e tente novamente.';
  if (nativeError?.code === 3) return 'Não foi possível decodificar o áudio. Tente outro navegador.';
  if (nativeError?.code === 4 || error?.name === 'NotSupportedError') return 'Arquivo de áudio indisponível ou formato não reconhecido. Verifique a publicação.';
  if (error?.name === 'AbortError') return 'Reprodução interrompida. Toque para tentar novamente.';
  return 'Não foi possível reproduzir a música. Tente novamente.';
}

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
    this.target = this.#loadVolume();
    // iOS pode ignorar a propriedade volume. Nesse caso, a gravação alternativa
    // já contém a atenuação de 15%, e o volume do aparelho continua ajustável.
    try { this.audio.volume = 0.15; } catch { /* controle reservado ao sistema */ }
    this.supportsVolume = Math.abs(this.audio.volume - 0.15) < 0.001;
    this.src = mediaUrl(!this.supportsVolume && music.quietSrc ? music.quietSrc : music.src);
    if (this.src) this.audio.src = this.src;
    this.objectUrl = null;
    this.resumeOnVisible = false;
    this.fadeRaf = 0;
    this.fadeResolve = null;
    this.operation = 0;
    this.wantsPlaying = false;
    this.failure = null;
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
    volume.value = String(Math.round((this.supportsVolume ? this.target : (this.music.volume ?? 0.15)) * 100));
    if (!this.supportsVolume) {
      volume.disabled = true;
      volume.title = 'Ajuste o volume pelos botões do aparelho.';
    }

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

    this.audio.addEventListener('playing', () => this.#sync());
    this.audio.addEventListener('waiting', () => { if (this.wantsPlaying) this.#status('Carregando música…'); });
    this.audio.addEventListener('pause', () => this.#sync());
    this.audio.addEventListener('error', () => { ++this.operation; this.wantsPlaying = false; this.#cancelFade(); this.failure = mediaError(null, this.audio.error); this.#sync(); });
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
    else if (this.failure) this.#status(this.failure);
    else this.#status(playing ? (this.audio.paused ? 'Carregando música…' : (this.supportsVolume ? 'Reproduzindo.' : 'Reproduzindo. Ajuste o volume no aparelho.')) : 'Pausada.');
  }

  #applyVolume(v) {
    this.#cancelFade();
    if (this.supportsVolume) this.audio.volume = v;
  }

  #cancelFade() {
    cancelAnimationFrame(this.fadeRaf);
    const resolve = this.fadeResolve;
    this.fadeResolve = null;
    resolve?.();
  }

  #fade(to, ms) {
    this.#cancelFade();
    if (!this.supportsVolume) return Promise.resolve();
    const from = this.audio.volume;
    const start = performance.now();
    return new Promise((resolve) => {
      this.fadeResolve = resolve;
      const step = (now) => {
        const k = Math.max(0, Math.min(1, (now - start) / Math.max(1, ms)));
        this.audio.volume = from + (to - from) * (k * k * (3 - 2 * k));
        if (k < 1) this.fadeRaf = requestAnimationFrame(step);
        else { this.fadeResolve = null; resolve(); }
      };
      this.fadeRaf = requestAnimationFrame(step);
    });
  }

  /** Chamado no clique do envelope (gesto do usuário). */
  startFromGesture() {
    if (!this.music.startAfterEnvelope || !this.src || this.wantsPlaying) return;
    this.play();
  }

  async play() {
    if (!this.src) { this.#sync(); return; }
    const op = ++this.operation;
    this.wantsPlaying = true;
    this.failure = null;
    this.resumeOnVisible = false;
    this.#cancelFade();
    try {
      if (this.audio.src !== new URL(this.src, location.href).href) this.audio.src = this.src;
      // Recarrega somente após falha real; a pausa normal preserva currentTime.
      if (this.audio.error) this.audio.load();
      const startVolume = Math.min(this.target, 0.02);
      this.#applyVolume(startVolume);
      this.#sync();
      // Chamada imediata no gesto, sem aguardar AudioContext, fetch ou animação.
      await this.audio.play();
      if (op !== this.operation) return;
      this.#sync();
      await this.#fade(this.target, this.music.fadeInMs ?? 650);
    } catch (error) {
      if (op !== this.operation) return;
      this.wantsPlaying = false;
      this.failure = mediaError(error, this.audio.error);
      this.audio.pause();
      this.#sync();
      console.warn('[Trilha sonora]', error?.name, this.audio.error?.code, this.audio.currentSrc || this.src);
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
