/**
 * Abertura cinematográfica do convite.
 *
 * Sequência (Web Animations API, cancelável a qualquer momento):
 *   1. Toque no selo → leve pressão.
 *   2. O selo se parte em duas metades que caem; a fita de cetim se recolhe.
 *   3. A aba gira em 3D (0° → 90°: escurece; troca de face; 90° → 180°: forro iluminado).
 *   4. A carta desliza para fora enquanto o envelope desce.
 *   5. A carta se destaca, vem à frente e se expande…
 *   6. …até ocupar exatamente o lugar do cartão principal do portal (técnica FLIP),
 *      enquanto o fundo do envelope se dissolve e revela a página.
 *   7. O conteúdo do cartão surge em sequência; folhagens e pétalas entram.
 *
 * Não há tela vazia em nenhum momento: a página já está renderizada por baixo.
 *
 * @module modules/envelope
 */
import { h, qs, qsa } from '../../utils/dom.js';
import { prefersReducedMotion, useLightEnvelope } from '../../utils/motion.js';

const EASE = {
  out: 'cubic-bezier(.22,1,.36,1)',
  inOut: 'cubic-bezier(.65,0,.35,1)',
  paper: 'cubic-bezier(.35,0,.2,1)',
  gravity: 'cubic-bezier(.5,0,.9,.45)',
  flapIn: 'cubic-bezier(.55,.06,.85,.4)',
  flapOut: 'cubic-bezier(.15,.62,.3,1)',
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class EnvelopeController {
  /**
   * @param {{
   *   gate: HTMLElement, site: HTMLElement, hero: HTMLElement,
   *   onOpenStart?: () => void, onRevealStart?: () => void, onRevealed?: () => void, onReset?: () => void
   * }} opts
   */
  constructor(opts) {
    this.opts = opts;
    const g = opts.gate;
    this.el = {
      gate: g,
      backdrop: qs('[data-gate-backdrop]', g),
      frame: qs('[data-gate-frame]', g),
      florals: qsa('[data-gate-floral]', g),
      petals: qs('[data-petals="gate"]', g),
      texts: qsa('[data-gate-text]', g),
      skip: qs('[data-gate-skip]', g),
      stage: qs('[data-env-stage]', g),
      shadow: qs('[data-env-shadow]', g),
      envelope: qs('[data-envelope]', g),
      letterWrap: qs('[data-env-letter]', g),
      letter: qs('[data-letter]', g),
      flap: qs('[data-env-flap]', g),
      shades: qsa('[data-flap-shade]', g),
      ribbons: qsa('[data-ribbon]', g),
      seal: qs('[data-seal]', g),
      halves: qsa('[data-seal-half]', g),
      heroCard: qs('[data-hero-card]', opts.hero),
    };
    /** @type {'closed'|'opening'|'open'} */
    this.state = 'closed';
    /** @type {Set<Animation>} */
    this.anims = new Set();
    this.run = 0;
    this.watchdog = 0;
    this.light = useLightEnvelope();
    /** @type {HTMLElement|null} */
    this.sheet = null;
  }

  init() {
    const { seal, envelope, skip, gate } = this.el;
    gate.classList.toggle('is-light', this.light);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'opening') this.#finish(this.run);
    });
    window.addEventListener('pageshow', () => {
      if (this.state === 'opening') this.#finish(this.run);
    });
    seal.addEventListener('click', (e) => { e.stopPropagation(); this.open(); });
    envelope.addEventListener('click', () => this.open());
    skip?.addEventListener('click', () => this.skip());
    gate.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); this.skip(); } });

    // Só inicia a coreografia de entrada quando as fontes estiverem prontas
    // (evita a troca de fonte no meio da animação).
    if (this.light) gate.classList.add('is-ready');
    else Promise.race([document.fonts?.ready ?? Promise.resolve(), wait(900)]).then(() => gate.classList.add('is-ready'));
    return this;
  }

  /** Registra uma animação para poder cancelá-la ao pular/reabrir. */
  #play(el, keyframes, options) {
    if (!el) return Promise.resolve();
    if (typeof el.animate !== 'function') return Promise.resolve(false);
    try {
      const a = el.animate(keyframes, { fill: 'both', ...options });
      this.anims.add(a);
      // Alguns navegadores suspendem a timeline sem resolver Animation.finished.
      return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(false), Number(options.duration || 0) + Number(options.delay || 0) + 250);
        Promise.resolve(a.finished).then(() => { clearTimeout(timer); resolve(true); }, () => { clearTimeout(timer); resolve(false); });
      });
    } catch { return Promise.resolve(false); }
  }

  /** Abre o convite (com animação, salvo preferência por menos movimento). */
  open() {
    if (this.state !== 'closed') return;
    this.state = 'opening';
    const run = ++this.run;
    this.el.gate.classList.add('is-opening', 'is-ready');
    this.el.seal.blur();
    const reduced = prefersReducedMotion();
    // Independente do áudio e das promessas de animação.
    this.watchdog = window.setTimeout(() => this.#finish(run), reduced ? 2400 : this.light ? 5600 : 6500);
    try { this.opts.onOpenStart?.(); } catch { /* áudio não pode bloquear o convite */ }
    const animation = reduced ? this.#gentle(run) : this.light ? this.#mobile(run) : this.#cinematic(run);
    animation.catch(() => this.#finish(run));
  }

  /**
   * Pula direto para o portal.
   * @param {boolean} [fromGesture] falso quando acionado por código (ex.: link com âncora)
   */
  skip(fromGesture = true) {
    if (this.state === 'open') return;
    if (this.state === 'closed' && fromGesture) { try { this.opts.onOpenStart?.(); } catch { /* áudio opcional */ } }
    this.state = 'opening';
    const run = ++this.run;
    this.#finish(run);
  }

  /** Versão com movimento reduzido: um simples esmaecer. */
  async #gentle(run) {
    this.opts.onRevealStart?.();
    this.#prepareHero('instant');
    await this.#play(this.el.gate, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease' });
    this.#finish(run);
  }

  /** Coreografia leve: etapas 2D, sem FLIP, filtros animados ou clonagem. */
  async #mobile(run) {
    const E = this.el;
    const alive = () => this.run === run && this.state === 'opening';
    // Se não há WAAPI, a carta não deve bloquear o acesso ao conteúdo.
    if (typeof E.seal.animate !== 'function') { this.#finish(run); return; }
    const play = (el, frames, duration, easing = EASE.inOut) =>
      this.#play(el, frames, { duration, easing });

    // 1 — uma pequena pressão dá resposta imediata ao toque.
    E.texts.forEach(t => play(t, [{ opacity: 1 }, { opacity: 0 }], 480, EASE.out));
    await play(E.seal, [{ transform: 'scale(1)' }, { transform: 'scale(.94)' }], 220, EASE.out);
    if (!alive()) return;

    // 2 — as duas partes do selo se afastam; a fita se recolhe.
    const [l, r] = E.halves;
    play(E.seal, [{ transform: 'scale(.94)' }, { transform: 'scale(1)' }], 260, EASE.out);
    play(l, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-35%, 85%) rotate(-22deg)', opacity: 0 }], 680, EASE.paper);
    play(r, [{ transform: 'none', opacity: 1 }, { transform: 'translate(35%, 85%) rotate(22deg)', opacity: 0 }], 680, EASE.paper);
    await Promise.all(E.ribbons.map(rb => play(rb, [{ transform: 'scaleX(1)', opacity: 1 }, { transform: 'scaleX(0)', opacity: 0 }], 680)));
    if (!alive()) return;

    // 3 — a aba abre em dois tempos, simulando a dobra com escala 2D.
    await play(E.flap, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], 420, EASE.flapIn);
    if (!alive()) return;
    E.flap.classList.add('is-open');
    await play(E.flap, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(-1)' }], 460, EASE.flapOut);
    if (!alive()) return;

    // 4 — mede o espaço apenas uma vez, e anima somente transform.
    const bounds = E.envelope.getBoundingClientRect();
    const rise = bounds.height * .95;
    const needed = rise - bounds.height * .05 - bounds.top + 12;
    const room = Math.max(0, window.innerHeight - bounds.bottom - 12);
    const shift = Math.min(Math.max(bounds.height * .12, needed), room);
    play(E.stage, [{ transform: 'none' }, { transform: `translateY(${shift}px)` }], 1040, EASE.paper);
    await play(E.letterWrap, [{ transform: 'translateY(0)' }, { transform: `translateY(${-rise}px)` }], 1040, EASE.paper);
    if (!alive()) return;
    await wait(260); // deixa o convite legível antes da transição
    if (!alive()) return;

    // 5 — dissolve o envelope para o convite já renderizado, sem cloná-lo.
    this.opts.onRevealStart?.();
    this.#prepareHero('instant');
    await play(E.gate, [{ opacity: 1 }, { opacity: 0 }], 720, EASE.inOut);
    this.#finish(run);
  }

  async #cinematic(run) {
    const E = this.el;
    const alive = () => this.run === run && this.state === 'opening';
    E.gate.classList.add('is-opening');

    // 1 — textos se recolhem; selo é pressionado
    E.texts.forEach((t, i) => this.#play(t, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-12px)' }], { duration: 520, delay: i * 40, easing: EASE.out }));
    await this.#play(E.seal, [{ transform: 'scale(1)' }, { transform: 'scale(.88)' }], { duration: 170, easing: 'ease-out' });
    if (!alive()) return;

    // 2 — o selo se parte; a fita se recolhe; o envelope reage ao toque
    const [l, r] = E.halves;
    this.#play(E.seal, [{ transform: 'scale(.88)' }, { transform: 'scale(1)' }], { duration: 260, easing: EASE.out });
    this.#play(l, [
      { transform: 'none', opacity: 1, easing: 'cubic-bezier(.2,.8,.3,1)' },
      { offset: 0.22, transform: 'translate(-7%, 2%) rotate(-9deg)', opacity: 1, easing: EASE.gravity },
      { transform: 'translate(-48%, 175%) rotate(-42deg)', opacity: 0 },
    ], { duration: 980 });
    this.#play(r, [
      { transform: 'none', opacity: 1, easing: 'cubic-bezier(.2,.8,.3,1)' },
      { offset: 0.2, transform: 'translate(8%, 1%) rotate(11deg)', opacity: 1, easing: EASE.gravity },
      { transform: 'translate(52%, 165%) rotate(36deg)', opacity: 0 },
    ], { duration: 1040 });
    E.ribbons.forEach((rb) => this.#play(rb, [{ transform: 'scaleX(1)', opacity: 1 }, { transform: 'scaleX(0)', opacity: 0.2 }], { duration: 720, delay: 120, easing: EASE.inOut }));
    this.#play(E.envelope, [{ transform: 'none' }, { offset: 0.35, transform: 'translateY(-4px) rotateX(5deg)' }, { transform: 'none' }], { duration: 760, easing: EASE.out });
    await wait(400);
    if (!alive()) return;

    // 3 — aba: primeira metade do giro (escurece ao se afastar da luz)
    const [outerShade, innerShade] = E.shades;
    this.#play(outerShade, [{ opacity: 0 }, { opacity: 0.6 }], { duration: 440, easing: EASE.flapIn });
    await this.#play(E.flap, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(90deg)' }], { duration: 440, easing: EASE.flapIn });
    if (!alive()) return;
    E.flap.classList.add('is-open'); // troca de face e passa para trás da carta (invisível: aba de perfil)

    // 3b — segunda metade: o forro aparece e se ilumina
    this.#play(innerShade, [{ opacity: 0.55 }, { opacity: 0 }], { duration: 600, easing: EASE.flapOut });
    this.#play(E.flap, [{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(180deg)' }], { duration: 600, easing: EASE.flapOut });
    await wait(300);
    if (!alive()) return;

    // 4 — a carta desliza para fora; o envelope desce para dar espaço
    const envH = E.envelope.offsetHeight;
    const rise = envH * 0.96;
    const stageTop = E.stage.getBoundingClientRect().top;
    const needed = rise - envH * 0.05 - stageTop + 16; // manter o topo da carta visível
    const shift = Math.min(Math.max(envH * 0.18, needed), window.innerHeight * 0.32);
    this.#play(E.stage, [{ transform: 'none' }, { transform: `translateY(${shift}px)` }], { duration: 1050, easing: EASE.paper });
    this.#play(E.shadow, [{ opacity: 1, transform: 'none' }, { opacity: 0.6, transform: 'scaleX(1.08)' }], { duration: 1050, easing: EASE.paper });
    await this.#play(E.letterWrap, [
      { transform: 'translateY(0) rotate(0deg)' },
      { offset: 0.72, transform: `translateY(${-rise}px) rotate(-1.4deg)` },
      { transform: `translateY(${-rise}px) rotate(0deg)` },
    ], { duration: 1050, easing: EASE.paper });
    if (!alive()) return;

    // 5–6 — a carta se destaca e voa até o cartão do portal (FLIP)
    const from = E.letter.getBoundingClientRect();
    const to = E.heroCard.getBoundingClientRect();
    const sheet = h('div', { class: 'letter-sheet', 'aria-hidden': 'true' });
    sheet.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
    const clone = /** @type {HTMLElement} */ (E.letter.cloneNode(true));
    clone.removeAttribute('data-letter');
    sheet.append(clone);
    document.body.append(sheet);
    this.sheet = sheet;
    E.letterWrap.style.visibility = 'hidden';

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sc = Math.min(1.2, (vw * 0.9) / from.width);
    const cx = vw / 2 - (from.width * sc) / 2 - from.left;
    const cy = vh / 2 - (from.height * sc) / 2 - from.top;
    const sx = to.width / from.width;
    const sy = to.height / from.height;
    const FLY = 1750;

    const flight = this.#play(sheet, [
      { transform: 'translate(0px, 0px) scale(1, 1)', easing: 'cubic-bezier(.3,0,.25,1)' },
      { offset: 0.4, transform: `translate(${cx}px, ${cy}px) scale(${sc}, ${sc})`, easing: 'cubic-bezier(.62,0,.22,1)' },
      { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${sx}, ${sy})` },
    ], { duration: FLY });
    [...clone.children].forEach((child) => this.#play(child, [{ opacity: 1 }, { offset: 0.4, opacity: 1 }, { offset: 0.66, opacity: 0 }, { opacity: 0 }], { duration: FLY, easing: 'linear' }));

    // o envelope e os florais se afastam; o fundo se dissolve revelando a página
    this.#play(E.stage, [{ transform: `translateY(${shift}px)`, opacity: 1 }, { transform: `translateY(${shift + 70}px) scale(.92)`, opacity: 0 }], { duration: 850, easing: EASE.out });
    this.#play(E.shadow, [{ opacity: 0.6 }, { opacity: 0 }], { duration: 600 });
    const [ftl, fbr] = E.florals;
    this.#play(ftl, [{ translate: '0 0', opacity: 1 }, { translate: '-14% -12%', opacity: 0 }], { duration: 1300, easing: EASE.inOut });
    this.#play(fbr, [{ translate: '0 0', opacity: 1 }, { translate: '14% 12%', opacity: 0 }], { duration: 1300, easing: EASE.inOut });
    this.#play(E.petals, [{ opacity: 1 }, { opacity: 0 }], { duration: 900 });
    this.#play(E.frame, [{ opacity: 1 }, { opacity: 0 }], { duration: 700 });
    this.#play(E.skip, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 });
    await wait(520);
    if (!alive()) return;
    this.opts.onRevealStart?.();
    this.#prepareHero('florals');
    this.#play(E.backdrop, [{ opacity: 1 }, { opacity: 0 }], { duration: 1000, easing: EASE.inOut });

    await flight;
    if (!alive()) return;

    // 7 — troca invisível: a folha vira o cartão real, que então revela o conteúdo
    this.#prepareHero('card');
    await this.#play(sheet, [{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-out' });
    this.#finish(run);
  }

  /**
   * Estados do hero durante a revelação.
   * @param {'florals'|'card'|'instant'} stage
   */
  #prepareHero(stage) {
    const hero = this.opts.hero;
    if (stage === 'florals' || stage === 'instant') {
      hero.classList.remove('is-awaiting');
      hero.classList.add('is-entering');
    }
    if (stage === 'card' || stage === 'instant') {
      hero.classList.remove('is-card-waiting');
      hero.classList.add('is-card-entering');
      setTimeout(() => hero.classList.remove('is-entering', 'is-card-entering'), 2600);
    }
  }

  /** Estado final: portal liberado, envelope oculto e pronto para ser revisto. */
  #finish(run) {
    if (run !== this.run || this.state === 'open') return;
    this.state = 'open';
    clearTimeout(this.watchdog);
    this.run++; // invalida etapas que ainda aguardam resolução
    const E = this.el;
    const hero = this.opts.hero;
    if (hero.classList.contains('is-awaiting')) this.#prepareHero('florals');
    if (hero.classList.contains('is-card-waiting')) this.#prepareHero('card');

    this.sheet?.remove();
    this.sheet = null;
    E.gate.classList.add('is-closed');
    E.gate.setAttribute('aria-hidden', 'true');
    this.opts.site.inert = false;
    document.body.classList.remove('is-gated');
    this.#cancelAll();

    const title = qs('#hero-title');
    try { title?.focus({ preventScroll: true }); } catch { /* foco opcional */ }
    this.opts.onRevealed?.();
  }

  #cancelAll() {
    this.anims.forEach((a) => a.cancel());
    this.anims.clear();
  }

  /** Volta ao envelope fechado ("Rever o envelope"). */
  reopen() {
    if (this.state !== 'open') return;
    this.run++;
    this.#cancelAll();
    const E = this.el;
    const hero = this.opts.hero;
    window.scrollTo({ top: 0, behavior: 'instant' });
    this.opts.site.inert = true;
    document.body.classList.add('is-gated');
    hero.classList.remove('is-entering', 'is-card-entering');
    hero.classList.add('is-awaiting', 'is-card-waiting');
    E.flap.classList.remove('is-open');
    E.letterWrap.style.visibility = '';
    E.gate.classList.remove('is-closed', 'is-opening', 'is-ready');
    E.gate.removeAttribute('aria-hidden');
    void E.gate.offsetWidth; // reinicia as animações de entrada
    E.gate.classList.add('is-ready');
    this.state = 'closed';
    this.opts.onReset?.();
    E.seal.focus({ preventScroll: true });
  }
}
