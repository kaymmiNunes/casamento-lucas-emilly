/** Diálogo de confirmação acessível (substitui window.confirm). @module components/confirm */
import { h, icon } from '../utils/dom.js';
import { Modal } from './modal.js';

/**
 * @param {HTMLDialogElement} dialog
 * @returns {(opts: { title: string, message: string, confirmLabel?: string, danger?: boolean }) => Promise<boolean>}
 */
export function createConfirm(dialog) {
  const modal = new Modal(dialog);
  return ({ title, message, confirmLabel = 'Confirmar', danger = false }) => new Promise((resolve) => {
    let answered = false;
    const answer = (v) => { if (answered) return; answered = true; resolve(v); modal.close(); };
    modal.onClose = () => { if (!answered) { answered = true; resolve(false); } };
    dialog.setAttribute('aria-labelledby', 'confirm-title');
    dialog.replaceChildren(h('div', { class: 'modal__paper' },
      h('header', { class: 'modal__head' }, h('h2', { id: 'confirm-title', style: { 'font-size': '1.9rem' } }, title)),
      h('p', { class: 'muted' }, message),
      h('div', { class: 'admin-actions', style: { 'margin-top': '1.5rem' } },
        h('button', { class: 'btn btn--ghost', type: 'button', autofocus: true, onclick: () => answer(false) }, 'Cancelar'),
        h('button', { class: `btn${danger ? ' btn--danger' : ''}`, type: 'button', onclick: () => answer(true) }, danger ? icon('i-trash') : null, confirmLabel))));
    modal.open();
  });
}
