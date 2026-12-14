/**
 * Navegação: link ativo por seção (IntersectionObserver), barra de progresso,
 * menu móvel acessível (foco gerenciado, Esc fecha, rolagem bloqueada).
 * @module modules/navigation
 */
import { qs, qsa } from '../../utils/dom.js';

/** @param {{ nav: HTMLElement|null }} opts */
export function initNavigation({ nav }) {
  if (!nav) return { setProgress: () => {} };
  const toggle = qs('[data-nav-toggle]', nav);
  const sheet = qs('[data-nav-sheet]', nav);
  const close = qs('[data-nav-close]', nav);
  const links = qsa('a[href^="#"]', nav);
  const progress = qs('.nav__progress', nav);

  const setSheet = (open) => {
    sheet.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (open) qs('a', sheet)?.focus();
    else toggle.focus({ preventScroll: true });
  };
  toggle?.addEventListener('click', () => setSheet(sheet.hidden));
  close?.addEventListener('click', () => setSheet(false));
  sheet?.addEventListener('click', (e) => { if (/** @type {HTMLElement} */ (e.target).closest('a')) { sheet.hidden = true; toggle.setAttribute('aria-expanded', 'false'); document.documentElement.style.overflow = ''; } });
  sheet?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setSheet(false);
    if (e.key === 'Tab') { // mantém o foco dentro do menu aberto
      const items = qsa('a, button', sheet);
      const first = items[0]; const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.matchMedia('(min-width: 64em)').addEventListener('change', (m) => { if (m.matches && !sheet.hidden) setSheet(false); });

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
