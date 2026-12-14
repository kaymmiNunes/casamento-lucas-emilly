/** Monograma dos noivos (provisório "&" até o cliente definir as iniciais). @module components/monogram */
import { h } from '../utils/dom.js';

/**
 * @param {{ monogramInitials: string[]|null }} couple
 * @returns {{ label: string, render: (el: HTMLElement) => void, text: string }}
 */
export function monogram(couple) {
  const initials = Array.isArray(couple.monogramInitials) && couple.monogramInitials.length === 2
    ? couple.monogramInitials.map((s) => String(s).trim().charAt(0).toUpperCase())
    : null;
  const label = initials ? `Monograma ${initials.join(' e ')}` : 'Monograma dos noivos';
  return {
    label,
    text: initials ? `${initials[0]}&${initials[1]}` : '&',
    render(el) {
      el.replaceChildren(initials
        ? h('span', null, initials[0], h('span', { class: 'monogram__amp' }, '&'), initials[1])
        : h('span', { class: 'monogram__amp' }, '&'));
      el.classList.toggle('monogram--initials', Boolean(initials));
      if (el.getAttribute('role') === 'img') el.setAttribute('aria-label', label);
    },
  };
}
