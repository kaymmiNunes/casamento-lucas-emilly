/** Notificações breves e acessíveis (região aria-live). @module components/toast */
import { h, icon } from '../utils/dom.js';

let region = null;

/**
 * @param {string} message
 * @param {{ icon?: string, duration?: number }} [opts]
 */
export function toast(message, { icon: iconId = 'i-check', duration = 4200 } = {}) {
  region ??= document.querySelector('[data-toasts]');
  if (!region) return;
  const el = h('div', { class: 'toast', role: 'status' }, icon(iconId), h('span', null, message));
  region.append(el);
  const remove = () => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 320);
  };
  setTimeout(remove, duration);
}
