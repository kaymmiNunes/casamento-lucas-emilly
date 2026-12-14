/**
 * Galeria de fotografias com carregamento preguiçoso, formatos modernos
 * (AVIF/WebP com fallback) e visualização ampliada acessível.
 * Sem fotos configuradas, exibe molduras de placeholder identificadas.
 * @module modules/gallery
 */
import { h, icon } from '../../utils/dom.js';
import { Modal } from '../../components/modal.js';

const LAYOUT = ['', 'photo--tall', '', 'photo--wide', '', 'photo--tall', '', ''];

/** <picture> responsivo com dimensões explícitas (evita deslocamento de layout). */
function picture(photo, { eager = false } = {}) {
  return h('picture', null,
    photo.avif ? h('source', { srcset: photo.avif, type: 'image/avif' }) : null,
    photo.webp ? h('source', { srcset: photo.webp, type: 'image/webp' }) : null,
    h('img', {
      src: photo.src, alt: photo.alt ?? '', width: photo.width, height: photo.height,
      loading: eager ? 'eager' : 'lazy', decoding: 'async',
      style: photo.width && photo.height ? { '--ratio': `${photo.width} / ${photo.height}` } : null,
    }));
}

/**
 * @param {{ root: HTMLElement|null, note: HTMLElement|null, dialog: HTMLDialogElement|null, gallery: any }} opts
 */
export function initGallery({ root, note, dialog, gallery }) {
  if (!root) return;
  const photos = gallery.photos ?? [];

  if (!photos.length) {
    root.replaceChildren();
    if (note) note.hidden = true;
    const section = root.closest('section');
    if (section) {
      section.hidden = true;
      document.querySelectorAll(`a[href="#${section.id}"]`).forEach((a) => a.remove());
    }
    return;
  }

  const modal = dialog ? new Modal(dialog) : null;
  let index = 0;

  const render = () => {
    const p = photos[index];
    const stage = dialog.querySelector('[data-stage]');
    stage.replaceChildren(picture(p, { eager: true }));
    dialog.querySelector('[data-caption]').textContent = `${p.caption ?? p.alt ?? ''} — ${index + 1} de ${photos.length}`;
  };
  const go = (delta) => { index = (index + delta + photos.length) % photos.length; render(); };

  if (dialog) {
    dialog.replaceChildren(h('div', { class: 'lightbox__stage', 'data-stage': '' }),
      h('button', { class: 'icon-btn lightbox__btn lightbox__close', type: 'button', 'aria-label': 'Fechar', onclick: () => modal.close() }, icon('i-close')),
      h('button', { class: 'icon-btn lightbox__btn lightbox__prev', type: 'button', 'aria-label': 'Foto anterior', onclick: () => go(-1) }, icon('i-arrow-left')),
      h('button', { class: 'icon-btn lightbox__btn lightbox__next', type: 'button', 'aria-label': 'Próxima foto', onclick: () => go(1) }, icon('i-arrow-right')),
      h('p', { class: 'lightbox__caption', 'data-caption': '', 'aria-live': 'polite' }));
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    });
    // Gesto de deslizar no celular
    let startX = 0;
    dialog.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    dialog.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  root.classList.add('gallery--photos');
  root.replaceChildren(...photos.map((p, i) =>
    h('button', {
      class: `photo ${LAYOUT[i % LAYOUT.length]}`, type: 'button', 'data-reveal': 'photo',
      'aria-label': `Ampliar foto: ${p.alt ?? `foto ${i + 1}`}`, style: { '--reveal-delay': `${(i % 4) * 90}ms` },
      onclick: (e) => { index = i; render(); modal?.open(/** @type {HTMLElement} */ (e.currentTarget)); },
    }, picture(p), p.caption ? h('span', { class: 'photo__caption' }, p.caption) : null)));
}
