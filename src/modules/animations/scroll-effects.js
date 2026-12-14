/**
 * Efeitos ligados à rolagem:
 *  - revelação progressiva ([data-reveal]) via IntersectionObserver;
 *  - parallax sutil ([data-parallax]) em um único requestAnimationFrame;
 *  - pausa das folhagens animadas (.floral) fora da tela.
 * @module modules/animations/scroll-effects
 */
import { qsa } from '../../utils/dom.js';

/** Revela elementos uma única vez ao entrar na tela. */
export function initReveal(root = document) {
  const items = qsa('[data-reveal]', root);
  if (!('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('is-revealed')); return () => {}; }

  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = /** @type {HTMLElement} */ (entry.target);
      io.unobserve(el);
      el.classList.add('is-revealed');
      // Após a transição, devolve o elemento ao estilo normal (hover etc. voltam a funcionar).
      const delay = Number.parseFloat(getComputedStyle(el).transitionDelay) * 1000 || 0;
      setTimeout(() => {
        el.removeAttribute('data-reveal');
        el.removeAttribute('data-reveal-words');
        el.classList.remove('is-revealed');
      }, delay + 1300);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

  items.forEach((el) => io.observe(el));
  return () => io.disconnect();
}

/** Liga/desliga a animação das folhagens conforme a visibilidade. */
export function initFloralVisibility(root = document) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle('is-inview', e.isIntersecting));
  }, { rootMargin: '60px' });
  qsa('.floral', root).forEach((el) => io.observe(el));
  return () => io.disconnect();
}

/**
 * Parallax e indicadores de rolagem em um único laço rAF (sem layout thrashing:
 * todas as leituras acontecem antes das escritas).
 * @param {{ enabled: boolean, onScroll?: (y:number, max:number)=>void }} opts
 */
export function initScrollLoop({ enabled, onScroll }) {
  const layers = qsa('[data-parallax]').map((el) => ({ el, speed: Number(el.dataset.parallax) || 0, inView: true }));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { const l = layers.find((x) => x.el === e.target); if (l) l.inView = e.isIntersecting; });
  }, { rootMargin: '120px' });
  layers.forEach((l) => io.observe(l.el));

  let pending = false;
  const frame = () => {
    pending = false;
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    onScroll?.(y, max);
    if (!enabled) return;
    for (const l of layers) {
      if (!l.inView) continue;
      l.el.style.setProperty('--py', `${(Math.min(y, 1400) * l.speed).toFixed(1)}px`);
    }
  };
  const request = () => { if (!pending) { pending = true; requestAnimationFrame(frame); } };
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request, { passive: true });
  request();
  return () => {
    io.disconnect();
    window.removeEventListener('scroll', request);
    window.removeEventListener('resize', request);
  };
}
