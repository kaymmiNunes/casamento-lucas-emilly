import { h, icon } from '../../utils/dom.js';
import { money } from '../../utils/format.js';
import { isRsvpOpen } from '../rsvp/rsvp-rules.js';
import { formUrl, loadForms } from './config.js';

import { GIFT_PHOTOS, GIFT_PAGE_SIZE } from './gift-photos.js';

function giftArt(g) {
  const art = h('div', { class: 'gift__art' }, icon(g.icon || 'i-gift'));
  const id = GIFT_PHOTOS[g.id];
  if (!id) return art;
  const img = h('img', { class: 'gift__photo', alt: `Imagem ilustrativa — ${g.name}`, width: 1200, height: 675, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.addEventListener('load', () => art.classList.add('has-photo'), { once: true });
  img.addEventListener('error', () => img.remove());
  img.src = `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1200&h=675`;
  art.append(img);
  return art;
}

function action(label, url, iconName) {
  return url ? h('a', { class: 'btn btn--block', href: url, target: '_blank', rel: 'noopener noreferrer' }, icon(iconName), label)
    : h('span', { class: 'btn btn--block', 'aria-disabled': 'true' }, label);
}
export async function initGoogleForms({ rsvpRoot, giftsRoot, deadline, rules }) {
  if (deadline) { deadline.textContent = rules.deadlineLabel; deadline.setAttribute('datetime', rules.deadlineDate); }
  let c;
  try { c = await loadForms(); }
  catch {
    rsvpRoot?.replaceChildren(h('p', { class: 'muted' }, 'Não foi possível carregar a confirmação. Tente novamente mais tarde.'));
    giftsRoot?.replaceChildren(h('p', { class: 'muted' }, 'Não foi possível carregar a lista de presentes. Tente novamente mais tarde.'));
    return;
  }
  function drawRsvp() {
    if (!isRsvpOpen(Date.now(), rules.closesAt)) {
      rsvpRoot?.replaceChildren(h('div', { class: 'success-card' }, icon('i-clock'), h('h3', null, 'Confirmações encerradas'), h('p', { class: 'muted' }, 'O prazo de confirmação terminou. Em caso de dúvidas, fale diretamente com os noivos.')));
      return;
    }
    const choices = [['Individual', 'Para responder somente por você.', c.individual, 'i-heart'], ['Em família', 'Para informar os convidados do seu grupo familiar.', c.family, 'i-users']];
    rsvpRoot?.replaceChildren(h('div', { class: 'forms-choices' }, choices.map(([title, desc, url, sym]) => h('article', { class: 'forms-choice' }, icon(sym), h('h3', null, title), h('p', { class: 'muted' }, desc), action('Confirmar presença', url, 'i-external')))),
      h('p', { class: 'forms-note muted' }, c.individual && c.family ? 'Você será direcionado ao formulário de confirmação. Informe apenas pessoas convidadas.' : 'As confirmações estarão disponíveis em breve.'));
  }
  drawRsvp();
  const remaining = Date.parse(rules.closesAt) - Date.now();
  if (remaining > 0 && remaining < 2147483647) setTimeout(drawRsvp, remaining);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) drawRsvp(); });
  let category = 'Todos', term = '', limit = GIFT_PAGE_SIZE;
  const cats = ['Todos', ...new Set(c.catalog.map(g => g.category))];
  const grid = h('div', { class: 'gift-grid forms-gift-grid', id: 'forms-gift-grid' });
  const more = h('button', { class: 'btn btn--ghost forms-more', type: 'button', 'aria-controls': 'forms-gift-grid' }, 'Mostrar mais');
  const pager = h('div', { class: 'forms-pager' }, more);
  more.addEventListener('click', () => {
    if (more.dataset.mode === 'collapse') { limit = GIFT_PAGE_SIZE; draw(); search.focus({ preventScroll: true }); search.scrollIntoView({ block: 'center', behavior: 'auto' }); }
    else { const previous = grid.children.length; limit += GIFT_PAGE_SIZE; draw(); const next = grid.children[previous]; if (next instanceof HTMLElement) { next.tabIndex = -1; next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest', behavior: 'auto' }); } }
  });
  const count = h('p', { class: 'gift-count', 'aria-live': 'polite' });
  const filter = h('div', { class: 'forms-filters', role: 'group', 'aria-label': 'Categorias de presentes' });
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar um presente', 'aria-label': 'Buscar um presente' });
  const normalize = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function draw() {
    const list = c.catalog.filter(g => (category === 'Todos' || g.category === category) && normalize(`${g.name} ${g.description}`).includes(normalize(term)));
    const visible = Math.min(limit, list.length);
    count.textContent = `${visible} de ${list.length} ${list.length === 1 ? 'presente' : 'presentes'}`;
    pager.hidden = list.length <= GIFT_PAGE_SIZE;
    more.dataset.mode = visible < list.length ? 'expand' : 'collapse';
    more.textContent = visible < list.length ? 'Mostrar mais' : 'Mostrar menos';
    grid.replaceChildren(...list.slice(0, limit).map(g => {
      const url = formUrl(c.giftUrls[g.id]);
      const art = giftArt(g);
      return h('article', { class: `card gift ${g.kind === 'Simbólico' ? 'gift--symbolic' : ''}` }, art,
        h('div', { class: 'gift__body' }, h('p', { class: 'gift__category' }, g.category), h('h3', null, g.name), h('p', { class: 'gift__desc' }, g.description),
          typeof g.price === 'number' && g.price > 0 ? h('p', { class: 'gift__price' }, money(g.price)) : null,
          action('Presentear', url, 'i-gift')));
    }));
    if (!list.length) grid.append(h('p', { class: 'muted' }, 'Nenhum presente encontrado.'));
  }
  cats.forEach(cat => filter.append(h('button', { class: 'chip', type: 'button', 'aria-pressed': String(cat === category), onclick: e => { category = cat; limit = GIFT_PAGE_SIZE; for (const b of filter.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); draw(); } }, cat)));
  search.addEventListener('input', () => { term = search.value; limit = GIFT_PAGE_SIZE; draw(); });
  giftsRoot?.replaceChildren(h('div', { class: 'forms-toolbar' }, search, filter, count), grid, pager,
    h('p', { class: 'forms-note muted' }, c.gift ? 'A escolha será enviada aos noivos para conferência. O formulário não realiza cobranças nem garante disponibilidade.' : 'As opções para presentear estarão disponíveis em breve.'));
  draw();
}
