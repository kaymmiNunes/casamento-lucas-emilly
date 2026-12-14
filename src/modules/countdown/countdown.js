/**
 * Contagem regressiva sem deriva (alinhada à virada de cada segundo), com
 * animação de troca de dígitos somente quando visível e pausa em aba oculta.
 * @module modules/countdown
 */
import { qs } from '../../utils/dom.js';
import { now } from '../../utils/clock.js';
import { prefersReducedMotion } from '../../utils/motion.js';
import { countdownParts, countdownSentence } from './countdown-math.js';

const UNITS = /** @type {const} */ (['days', 'hours', 'minutes', 'seconds']);

/**
 * @param {{ root: HTMLElement|null, targetIso: string }} opts
 */
export function initCountdown({ root, targetIso }) {
  if (!root) return () => {};
  const target = Date.parse(targetIso);
  const els = Object.fromEntries(UNITS.map((u) => [u, qs(`[data-unit="${u}"]`, root)]));
  const sentence = qs('[data-countdown-sentence]');
  const done = qs('[data-countdown-done]');
  let visible = false;
  let timer = 0;
  let lastMinute = -1;

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.2 });
  io.observe(root);

  /** Atualiza um valor animando apenas os dígitos que mudaram. */
  const paint = (el, value) => {
    const text = String(value).padStart(2, '0');
    if (el.dataset.value === text) return;
    const prev = el.dataset.value ?? '';
    el.dataset.value = text;
    const animate = visible && prev && !prefersReducedMotion() && !document.hidden;
    el.replaceChildren(...[...text].map((ch, i) => {
      const span = document.createElement('span');
      span.className = 'countdown__digit';
      span.textContent = ch;
      if (animate && prev[i] !== ch) {
        span.animate(
          [{ transform: 'translateY(-38%) rotateX(70deg)', opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' },
        );
      }
      return span;
    }));
  };

  const tick = () => {
    const p = countdownParts(target, now());
    if (p.phase !== 'before') {
      root.hidden = true;
      if (done) { done.hidden = false; done.textContent = countdownSentence(p); }
      if (sentence) sentence.textContent = countdownSentence(p);
      return; // encerra o ciclo
    }
    UNITS.forEach((u) => paint(els[u], p[u]));
    if (sentence && p.minutes !== lastMinute) { lastMinute = p.minutes; sentence.textContent = countdownSentence(p); }
    timer = window.setTimeout(tick, 1000 - (now() % 1000) + 8);
  };

  const onVisibility = () => {
    clearTimeout(timer);
    if (!document.hidden) tick();
  };
  document.addEventListener('visibilitychange', onVisibility);
  tick();

  return () => { clearTimeout(timer); io.disconnect(); document.removeEventListener('visibilitychange', onVisibility); };
}
