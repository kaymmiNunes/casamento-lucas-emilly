/**
 * Renderiza o conteúdo do casamento a partir de config/wedding.config.js.
 * Todo texto é inserido via textContent (seguro contra XSS).
 * @module modules/content
 */
import { h, icon, qsa, setText } from '../../utils/dom.js';
import { getPath } from '../../utils/object.js';
import { monogram } from '../../components/monogram.js';

const mapsUrl = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
const mapsEmbedUrl = (query) => `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;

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

/** "Lucas & Emilly" (ou null se os nomes ainda não foram informados). */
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

/** Cartões da cerimônia e da recepção, com mapa carregado sob demanda. */
export function renderEvents(config, root) {
  if (!root) return;
  const card = (ev, iconId, when) => {
    const mapSlot = h('div', { class: 'map-slot' });
    const origin = h('input', { class: 'input', type:'text', maxlength:180, placeholder:'Endereço de partida', 'aria-label':'Endereço de partida' });
    const route = h('form',{class:'v8-route'},h('label',null,'De onde você vai sair?',origin),h('button',{class:'btn btn--sm',type:'submit'},'Traçar rota'));
    route.addEventListener('submit', e=>{e.preventDefault();const q=new URLSearchParams({api:'1',destination:ev.mapsQuery,travelmode:'driving'});if(origin.value.trim())q.set('origin',origin.value.trim());window.open('https://www.google.com/maps/dir/?'+q,'_blank','noopener,noreferrer');});
    const showMap = h('button', {
      class: 'btn btn--ghost btn--sm', type: 'button', 'aria-expanded': 'false',
      onclick: (e) => {
        const btn = /** @type {HTMLButtonElement} */ (e.currentTarget);
        if (mapSlot.firstChild) { mapSlot.replaceChildren(); btn.setAttribute('aria-expanded', 'false'); btn.lastChild.textContent = 'Ver mapa aqui'; return; }
        // O iframe do Google só é carregado após a ação do convidado (privacidade e desempenho).
        mapSlot.append(h('div', { class: 'map-embed' }, h('iframe', {
          src: mapsEmbedUrl(ev.mapsQuery), title: `Mapa: ${ev.venue}`, loading: 'lazy',
          referrerpolicy: 'no-referrer-when-downgrade', allowfullscreen: true,
        })));
        btn.setAttribute('aria-expanded', 'true');
        btn.lastChild.textContent = 'Ocultar mapa';
      },
    }, icon('i-map'), h('span', null, 'Ver mapa aqui'));

    return h('article', { class: 'card card--interactive event-card', 'data-reveal': 'up' },
      icon(iconId, 'icon event-card__icon'),
      h('span', { class: 'eyebrow event-card__when' }, `${ev.label} · ${when}`),
      h('h3', null, ev.venue),
      h('address', null, ev.address, h('br'), ev.city ?? '', ev.city ? null : h('span', { class: 'event-card__note' }, ev.cityNote ?? '')),
      ev.city ? h('div', { class: 'event-card__actions' },
        h('a', { class: 'btn btn--sm', href: mapsUrl(ev.mapsQuery), target: '_blank', rel: 'noopener noreferrer' },
          icon('i-pin'), 'Como chegar', h('span', { class: 'sr-only' }, ' (abre o Google Maps em nova aba)')),
        showMap) : null,
      mapSlot, ev.city ? route : h('p',{class:'muted small'},'A localização exata da recepção será confirmada pelos noivos.')); 
  };
  root.replaceChildren(
    card(config.ceremony, 'i-church', config.ceremony.timeLabel),
    card(config.reception, 'i-cheers', config.reception.timeLabel),
  );
}

/** Orientações aos convidados. */
export function renderGuides(config, root) {
  if (!root) return;
  root.replaceChildren(...config.guidance.filter((g) => g.text).map((g, i) =>
    h('article', { class: 'card guide', 'data-reveal': 'up', style: { '--reveal-delay': `${i * 90}ms` } },
      icon(g.icon, 'icon guide__icon'),
      h('h3', null, g.title),
      h('p', null, g.text))));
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
