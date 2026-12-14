/**
 * Controlador de <dialog> com animação de abertura/fechamento, retorno de foco
 * e fechamento por clique no fundo. O próprio <dialog> nativo cuida do
 * aprisionamento de foco e da tecla Esc.
 * @module components/modal
 */
import { prefersReducedMotion } from '../utils/motion.js';

export class Modal {
  /** @param {HTMLDialogElement} dialog */
  constructor(dialog) {
    this.dialog = dialog;
    /** @type {HTMLElement|null} */
    this.returnFocus = null;
    this.closing = false;
    this.downOnBackdrop = false;
    /** @type {(() => void) | null} */
    this.onClose = null;

    dialog.addEventListener('cancel', (e) => { e.preventDefault(); this.close(); });
    // Clique fora do conteúdo (no ::backdrop) fecha o modal.
    dialog.addEventListener('pointerdown', (e) => { this.downOnBackdrop = e.target === dialog; });
    dialog.addEventListener('click', (e) => { if (e.target === dialog && this.downOnBackdrop) this.close(); });
    dialog.addEventListener('close', () => {
      document.documentElement.style.removeProperty('overflow');
      this.returnFocus?.focus?.({ preventScroll: true });
      this.onClose?.();
    });
  }

  get isOpen() { return this.dialog.open; }

  /** @param {HTMLElement|null} [opener] */
  open(opener = /** @type {HTMLElement|null} */ (document.activeElement)) {
    if (this.dialog.open) return;
    this.returnFocus = opener;
    this.closing = false;
    this.dialog.classList.remove('is-closing');
    document.documentElement.style.overflow = 'hidden';
    this.dialog.showModal();
    const auto = this.dialog.querySelector('[autofocus]');
    if (auto instanceof HTMLElement) auto.focus();
  }

  close() {
    if (!this.dialog.open || this.closing) return;
    if (prefersReducedMotion()) { this.dialog.close(); return; }
    this.closing = true;
    this.dialog.classList.add('is-closing');
    const paper = this.dialog.firstElementChild;
    const done = () => { this.closing = false; this.dialog.classList.remove('is-closing'); if (this.dialog.open) this.dialog.close(); };
    const anim = paper?.getAnimations?.()[0];
    if (anim) anim.finished.then(done, done);
    else setTimeout(done, 260);
  }
}
