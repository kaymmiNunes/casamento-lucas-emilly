/**
 * Navegação: link ativo por seção (IntersectionObserver), barra de progresso,
 * menu móvel compacto e acessível (Esc fecha, sem bloquear a página).
 * @module modules/navigation
 */
import { qs, qsa } from '../../utils/dom.js';

/** @param {{ nav: HTMLElement|null }} opts */
export function initNavigation({ nav }) {
  if (!nav) return { setProgress: () => {} };
  const toggle = qs('[data-nav-toggle]', nav);
  const sheet = qs('[data-nav-sheet]', nav);
  const links = qsa('a[href^="#"]', nav);
  const progress = qs('.nav__progress', nav);

  // Divulgação compacta, sem bloquear a rolagem da página.
  const setSheet = (open, restoreFocus = false) => {
    if (!sheet || !toggle) return;
    sheet.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (restoreFocus) toggle.focus({ preventScroll: true });
  };
  toggle?.addEventListener('click', () => setSheet(sheet.hidden));
  sheet?.addEventListener('click', (e) => {
    if (/** @type {HTMLElement} */ (e.target).closest('a')) setSheet(false, true);
  });
  nav.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheet && !sheet.hidden) setSheet(false, true);
  });
  document.addEventListener('click', (e) => {
    if (sheet && !sheet.hidden && e.target instanceof Node && !nav.contains(e.target)) setSheet(false);
  });
  nav.addEventListener('focusout', (e) => {
    if (sheet && !sheet.hidden && e.relatedTarget instanceof Node && !nav.contains(e.relatedTarget)) setSheet(false);
  });
  window.matchMedia('(min-width: 64em)').addEventListener('change', (m) => { if (m.matches) setSheet(false); });

  // Link ativo: a seção que cruza a faixa superior da tela
  const targets = [...new Set(links.map((a) => a.getAttribute('href')))]
    .map((href) => document.querySelector(href)).filter(Boolean);
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const id = `#${e.target.id}`;
      links.forEach((a) => {
        if (a.getAttribute('href') === id) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    }
  }, { rootMargin: '-30% 0px -65% 0px' });
  targets.forEach((t) => io.observe(t));

  return {
    /** @param {number} y @param {number} max */
    setProgress(y, max) { progress?.style.setProperty('--progress', String(max > 0 ? Math.min(1, y / max) : 0)); },
  };
}
