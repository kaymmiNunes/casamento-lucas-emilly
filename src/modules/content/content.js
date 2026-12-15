/**
 * Renderiza o conteúdo do casamento a partir de config/wedding.config.js.
 * Todo texto é inserido via textContent (seguro contra XSS).
 * @module modules/content
 */
import { h, icon, qsa, setText } from '../../utils/dom.js';
import { getPath } from '../../utils/object.js';
import { monogram } from '../../components/monogram.js';

const mapsUrl = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

/** Preenche todos os [data-bind="caminho.no.config"]. */
export function bindText(config, root = document) {
  for (const el of qsa('[data-bind]', root)) {
    const value = getPath(config, el.dataset.bind ?? '');
    if (value != null) setText(el, value);
    else el.hidden = true;
  }
}

/** Monogramas em todo o documento. */
export function renderMonograms(config, root = document) {
  const m = monogram(config.couple);
  qsa('[data-monogram]', root).forEach((el) => m.render(el));
  qsa('[data-seal-monogram]', root).forEach((el) => {
    el.textContent = m.text;
    if (m.text.length > 1) el.setAttribute('font-size', '22'); // iniciais: cabem dentro do anel do selo
  });
}

/** "Emilly & Lucas" (ou null se os nomes ainda não foram informados). */
export function coupleNames(couple) {
  const [a, b] = couple.partners.map((p) => p.name);
  return a && b ? `${a} & ${b}` : null;
}

/**
 * Nomes nos pontos de destaque: título do cartão principal e carta do envelope.
 * Sem nomes configurados, mantém "Nosso casamento".
 */
export function renderCoupleNames(config, root = document) {
  const [a, b] = config.couple.partners.map((p) => p.name);
  if (!a || !b) return;
  const title = root.querySelector('#hero-title');
  if (title) {
    title.classList.add('hero__title--names');
    title.replaceChildren(h('span', null, a), h('span', { class: 'hero__amp', 'aria-hidden': 'true' }, '&'), h('span', { class: 'sr-only' }, ' e '), h('span', null, b));
  }
  const eyebrow = root.querySelector('[data-hero-eyebrow]');
  if (eyebrow) eyebrow.textContent = 'Com alegria, convidamos você para o nosso casamento';
  qsa('[data-letter-names]', root).forEach((el) => { el.textContent = `${a} & ${b}`; });
}

/** Apresentação do casal (retratos ou placeholders identificados). */
export function renderCouple(config, root) {
  if (!root) return;
  const portraits = config.couple.partners.map((p, i) => {
    const photo = config.gallery.couplePortrait?.[i];
    const frame = photo
      ? h('div', { class: 'portrait__frame' }, h('img', { src: photo.src, alt: photo.alt ?? '', width: photo.width, height: photo.height, loading: 'lazy', decoding: 'async' }))
      : null;
    return h('figure', { class: 'portrait', 'data-reveal': i === 0 ? 'left' : 'right' },
      frame,
      h('figcaption', null,
        p.name
          ? h('span', { class: 'portrait__name' }, p.name)
          : null,
        p.fullName ? h('span', { class: 'portrait__fullname' }, p.fullName) : null));
  });
  root.replaceChildren(portraits[0], h('span', { class: 'couple__amp', 'aria-hidden': 'true', 'data-reveal': 'scale' }, '&'), portraits[1]);

  const intro = document.querySelector('[data-couple-intro]');
  if (intro) {
    if (config.couple.intro) setText(intro, config.couple.intro);
    else intro.setAttribute("hidden", "");
  }
}

/** Linha do tempo da história. */
export function renderStory(config, root) {
  if (!root) return;
  root.replaceChildren(...config.story.milestones.map((m, i) =>
    h('li', { class: 'timeline__item', 'data-reveal': i % 2 ? 'right' : 'left', style: { '--reveal-delay': `${i * 80}ms` } },
      m.date ? h('span', { class: 'eyebrow timeline__date' }, m.date) : null,
      h('h3', null, m.title),
      m.text ? h('p', null, m.text) : null)));
  root.hidden = config.story.milestones.length === 0;
}

/** Cartões de eventos com estrutura e ações idênticas. */
export function renderEvents(config, root) {
  if (!root) return;
  const card = (ev, iconId) => h('article', { class: 'card event-card', 'data-reveal': 'up' },
    icon(iconId, 'icon event-card__icon'),
    h('span', { class: 'eyebrow event-card__when' }, `${ev.label} · ${ev.timeLabel}`),
    h('h3', null, ev.venue),
    h('address', null, h('span', null, ev.address), ev.city ? h('span', null, ev.city) : null),
    h('div', { class: 'event-card__actions' },
      h('a', { class: 'btn btn--sm', href: ev.mapsLink || mapsUrl(ev.mapsQuery), target: '_blank', rel: 'noopener noreferrer' },
        icon('i-pin'), 'Como chegar', h('span', { class: 'sr-only' }, ` a ${ev.venue} (abre o Google Maps em nova aba)`))));
  root.replaceChildren(card(config.ceremony, 'i-church'), card(config.reception, 'i-cheers'));
}

/** Separa títulos marcados com [data-reveal-words] em palavras animáveis. */
export function splitWords(root = document) {
  for (const heading of qsa('[data-reveal-words]', root)) {
    let index = 0;
    const walk = (node) => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === Node.TEXT_NODE) {
          const parts = child.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          for (const part of parts) {
            if (!part) continue;
            if (/^\s+$/.test(part)) frag.append(part);
            else frag.append(h('span', { class: 'split-word', style: { '--w': index++ } }, part));
          }
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE) walk(child);
      }
    };
    walk(heading);
  }
}
