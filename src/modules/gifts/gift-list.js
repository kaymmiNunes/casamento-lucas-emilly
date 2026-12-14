/**
 * Vitrine da lista de presentes: pesquisa, filtros, ordenação, estados de
 * disponibilidade, fluxo de reserva/contribuição e histórico do convidado.
 * @module modules/gifts/gift-list
 */
import { h, icon, qs, qsa, assetBase, announce } from '../../utils/dom.js';
import { money, formatDateTime } from '../../utils/format.js';
import { cleanText } from '../../utils/text.js';
import { Modal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { availability, filterGifts, GIFT_TYPE, SELECTION_STATUS, UnavailableError } from './gift-rules.js';
import { ValidationError } from '../../services/repositories/collection.js';

const FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'physical', label: 'Presentes físicos' },
  { value: 'symbolic', label: 'Contribuições simbólicas' },
];

/** Só aceita imagens locais (assets/) ou https — dados importados nunca são confiáveis. */
const imageSrc = (src) => {
  if (typeof src !== 'string' || !/^(\.\.\/)?assets\/[\w\-./]+$|^https:\/\/[^\s"'<>]+$/i.test(src)) return null;
  return /^https:/i.test(src) ? src : assetBase() + src.replace(/^\.\.\//, '');
};

/**
 * @param {{ root: HTMLElement|null, dialog: HTMLDialogElement|null, services: import('../../services/data-source.js').Services, demo: boolean }} opts
 */
export function initGifts({ root, dialog, services, demo }) {
  if (!root || !dialog) return;
  const { gifts, selections, device, payments } = services;
  const modal = new Modal(dialog);
  const state = { query: '', type: /** @type {'all'|'physical'|'symbolic'} */ ('all'), onlyAvailable: false, sort: /** @type {any} */ ('featured') };
  let catalog = [];
  let held = new Map();
  let animateNext = false; // anima a entrada dos cartões só após uma ação de filtro

  // --- Estrutura -----------------------------------------------------------
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Pesquisar presentes', 'aria-label': 'Pesquisar presentes', autocomplete: 'off', enterkeyhint: 'search' });
  const chips = FILTERS.map((f) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(f.value === 'all'), 'data-filter': f.value }, f.label));
  const onlyAvail = h('button', { class: 'chip', type: 'button', 'aria-pressed': 'false' }, 'Somente disponíveis');
  const sort = h('select', { class: 'select', 'aria-label': 'Ordenar presentes' },
    h('option', { value: 'featured' }, 'Destaques'), h('option', { value: 'price-asc' }, 'Menor valor'), h('option', { value: 'price-desc' }, 'Maior valor'));
  const count = h('p', { class: 'gift-count', 'aria-live': 'polite' });
  const grid = h('div', { class: 'gift-grid', 'aria-live': 'off' });
  const historyList = h('div', { class: 'history-list' });
  const historyCount = h('span');
  const history = h('details', { class: 'gift-history', hidden: true },
    h('summary', null, 'Minhas escolhas neste aparelho ', historyCount, icon('i-arrow-down')), historyList);

  root.replaceChildren(
    h('div', { class: 'gift-toolbar', 'data-reveal': 'up' },
      h('div', { class: 'search' }, icon('i-search'), search),
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtrar por tipo' }, ...chips, onlyAvail),
      h('div', { class: 'gift-toolbar__row' }, count, sort)),
    grid,
    h('p', { class: 'notice notice--center' }, icon('i-info'),
      h('span', null, `${demo ? 'Catálogo e valores ilustrativos. ' : ''}Reservas e contribuições são registros de intenção: ${payments.statusMessage}`)),
    history);

  // --- Eventos da barra ------------------------------------------------------
  let debounce = 0;
  search.addEventListener('input', () => { clearTimeout(debounce); debounce = window.setTimeout(() => { state.query = search.value; filterChanged(); }, 160); });
  chips.forEach((chip) => chip.addEventListener('click', () => {
    state.type = /** @type {any} */ (chip.dataset.filter);
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    filterChanged();
  }));
  onlyAvail.addEventListener('click', () => { state.onlyAvailable = !state.onlyAvailable; onlyAvail.setAttribute('aria-pressed', String(state.onlyAvailable)); filterChanged(); });
  sort.addEventListener('change', () => { state.sort = sort.value; filterChanged(); });

  // --- Renderização ------------------------------------------------------------
  const card = (gift, i) => {
    const av = availability(gift, held);
    const physical = gift.type === 'physical';
    const disabled = av.state === 'unavailable' || av.state === 'inactive';
    return h('article', { class: `card card--interactive gift gift--${gift.type}${disabled ? ' is-unavailable' : ''}${animateNext ? ' is-new' : ''}`, style: { '--i': i }, 'data-gift': gift.id },
      h('div', { class: 'gift__art' },
        imageSrc(gift.image) ? h('img', { src: imageSrc(gift.image), alt: '', loading: 'lazy', decoding: 'async', width: 480, height: 330 }) : icon(/^i-[a-z-]+$/.test(gift.icon ?? '') ? gift.icon : 'i-gift'),
        h('span', { class: `badge badge--${gift.type}` }, physical ? 'Presente' : 'Contribuição')),
      h('div', { class: 'gift__body' },
        h('span', { class: 'gift__category' }, h('span', { class: 'gift__kind' }, physical ? 'Presente · ' : 'Contribuição · '), gift.category),
        h('h3', null, gift.name),
        gift.description ? h('p', { class: 'gift__desc' }, gift.description) : null,
        h('div', { class: 'gift__meta' },
          h('span', { class: 'gift__price' }, money(gift.price), physical ? null : h('span', { class: 'sr-only' }, ' por cota')),
          h('span', { class: 'gift__stock', 'data-state': av.state }, av.label)),
        h('button', {
          class: `btn btn--block${physical ? '' : ' btn--ghost'}`, type: 'button', disabled: disabled || null,
          'aria-label': disabled ? `${gift.name}: ${av.label}` : `${physical ? 'Reservar' : 'Contribuir com'} ${gift.name}`,
          onclick: (e) => openDialog(gift, /** @type {HTMLElement} */ (e.currentTarget)),
        }, disabled ? av.label : physical ? 'Reservar presente' : 'Contribuir')));
  };

  function render() {
    const list = filterGifts(catalog, held, state);
    count.textContent = `${list.length} ${list.length === 1 ? 'item' : 'itens'}`;
    grid.replaceChildren(...(list.length ? list.map(card) : [h('div', { class: 'empty-state', style: { 'grid-column': '1 / -1' } },
      icon('i-search'), h('p', null, 'Nenhum presente encontrado com esses filtros.'),
      h('button', { class: 'btn btn--ghost btn--sm', type: 'button', style: { 'margin-top': '1rem' }, onclick: resetFilters }, 'Limpar filtros'))]));
    animateNext = false;
  }
  const filterChanged = () => { animateNext = true; render(); };

  function resetFilters() {
    state.query = ''; state.type = 'all'; state.onlyAvailable = false; state.sort = 'featured';
    search.value = ''; sort.value = 'featured';
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.filter === 'all')));
    onlyAvail.setAttribute('aria-pressed', 'false');
    render();
    search.focus();
  }

  async function renderHistory() {
    const mine = (await selections.list()).filter((s) => device.owns(s.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    history.hidden = mine.length === 0;
    historyCount.textContent = `(${mine.length})`;
    historyList.replaceChildren(...mine.map((s) => {
      const cancellable = s.status === 'reserved' || s.status === 'pending_payment';
      const badge = s.status === 'cancelled' ? 'badge--muted' : s.kind === 'contribution' ? 'badge--symbolic' : 'badge--physical';
      return h('div', { class: 'history-item' },
        h('div', null,
          h('strong', null, `${s.giftName}${s.quantity > 1 ? ` × ${s.quantity}` : ''}`),
          h('div', { class: 'muted small' }, `${s.kind === 'contribution' ? 'Contribuição simbólica' : 'Reserva'} · ${money(s.amount)} · ${formatDateTime(s.createdAt)}`)),
        h('div', { style: { display: 'grid', 'justify-items': 'end', gap: '.35rem' } },
          h('span', { class: `badge ${badge}` }, SELECTION_STATUS[s.status] ?? s.status),
          cancellable ? h('button', { class: 'link small', type: 'button', onclick: async () => {
            try { await selections.cancel(s.id); } catch { toast('Não foi possível cancelar. Tente novamente.'); return; }
            toast('Escolha cancelada. O presente voltou a ficar disponível.', { icon: 'i-info' });
          } }, 'Cancelar') : null));
    }));
  }

  async function refresh() {
    catalog = await gifts.list();
    held = await selections.held();
    render();
    await renderHistory();
  }

  // --- Diálogo de seleção ----------------------------------------------------
  function openDialog(gift, opener) {
    const av = availability(gift, held);
    if (av.state === 'unavailable' || av.state === 'inactive') return;
    const physical = gift.type === 'physical';
    const max = av.remaining == null ? 10 : Math.min(av.remaining, 10);
    let qty = 1;

    const qtyOut = h('output', { 'aria-live': 'polite' }, '1');
    const total = h('strong', { class: 'gift-modal__price' }, money(gift.price));
    const minus = h('button', { type: 'button', 'aria-label': 'Diminuir quantidade', disabled: true, onclick: () => setQty(qty - 1) }, icon('i-minus'));
    const plus = h('button', { type: 'button', 'aria-label': 'Aumentar quantidade', disabled: max <= 1 || null, onclick: () => setQty(qty + 1) }, icon('i-plus'));
    const setQty = (n) => {
      qty = Math.max(1, Math.min(max, n));
      qtyOut.textContent = String(qty);
      total.textContent = money(gift.price * qty);
      minus.disabled = qty <= 1;
      plus.disabled = qty >= max;
    };

    const nameId = `gift-name-${gift.id}`;
    const msgId = `gift-msg-${gift.id}`;
    const errorBox = h('p', { class: 'field-error', id: `${nameId}-error` });
    const formAlert = h('div', { class: 'alert alert--error', role: 'alert', hidden: true });
    const lastName = (() => { try { return sessionStorage.getItem('casamento:last-name') ?? ''; } catch { return ''; } })();

    const form = h('form', { class: 'form-grid', novalidate: true },
      h('div', { class: 'field' },
        h('label', { for: nameId }, 'Seu nome'),
        h('input', { class: 'input', id: nameId, name: 'guestName', required: true, maxlength: '100', autocomplete: 'name', value: lastName, autofocus: true, 'aria-describedby': `${nameId}-error` }),
        errorBox),
      max > 1 ? h('div', { class: 'field' },
        h('span', { class: 'label' }, physical ? 'Quantidade' : 'Número de cotas'),
        h('div', { style: { display: 'flex', 'align-items': 'center', 'justify-content': 'space-between', gap: '1rem' } },
          h('div', { class: 'stepper', role: 'group', 'aria-label': physical ? 'Quantidade' : 'Número de cotas' }, minus, qtyOut, plus),
          h('span', null, h('span', { class: 'muted small' }, 'Total: '), total))) : null,
      h('div', { class: 'field' },
        h('label', { for: msgId }, 'Mensagem aos noivos ', h('span', { class: 'muted' }, '(opcional)')),
        h('textarea', { class: 'textarea', id: msgId, name: 'message', maxlength: '500', placeholder: 'Deixe um recado carinhoso…' })),
      h('p', {class:'hint'}, 'Seu nome e sua mensagem serão utilizados pelos noivos exclusivamente para organizar os presentes do casamento.'),
      formAlert,
      h('button', { class: 'btn btn--block', type: 'submit' }, physical ? 'Confirmar reserva' : 'Registrar intenção de contribuição'),
      h('p', { class: 'notice' }, icon(physical ? 'i-gift' : 'i-lock'), h('span', null, physical
        ? 'Nenhum pagamento é feito aqui. A reserva apenas evita presentes repetidos; a entrega é combinada com os noivos.'
        : `${payments.statusMessage} Registraremos somente a sua intenção.`)));

    const content = h('div', { class: 'modal__paper' },
      h('button', { class: 'icon-btn modal__close', type: 'button', 'aria-label': 'Fechar', onclick: () => modal.close() }, icon('i-close')),
      h('header', { class: 'modal__head' },
        h('span', { class: 'eyebrow' }, physical ? 'Reservar presente' : GIFT_TYPE.symbolic),
        h('h2', { id: 'gift-dialog-title' }, gift.name)),
      h('div', { class: `gift-modal__summary${physical ? '' : ' is-symbolic'}` },
        icon(gift.icon || 'i-gift'),
        h('div', null,
          h('div', { class: 'gift-modal__price' }, money(gift.price), physical ? null : h('span', { class: 'muted small' }, ' por cota')),
          h('p', { class: 'small muted' }, physical
            ? 'Presente físico: ao reservar, ele fica indicado como escolhido para ninguém repeti-lo.'
            : 'Contribuição financeira simbólica para os noivos.'))),
      form);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const guestName = cleanText(fd.get('guestName'), { max: 100 });
      errorBox.textContent = '';
      formAlert.hidden = true;
      if (guestName.length < 3) {
        errorBox.textContent = 'Informe seu nome.';
        qs(`#${nameId}`, form).setAttribute('aria-invalid', 'true');
        qs(`#${nameId}`, form).focus();
        return;
      }
      const submit = qs('button[type="submit"]', form);
      submit.classList.add('is-loading'); submit.setAttribute('disabled', '');
      try {
        const sel = await selections.select({ giftId: gift.id, guestName, quantity: qty, message: String(fd.get('message') ?? '') });
        try { device.addSelection(sel.id); } catch { /* escolha já registrada */ }
        try { sessionStorage.setItem('casamento:last-name', guestName); } catch { /* opcional */ }
        showSuccess(sel, physical);
      } catch (err) {
        submit.classList.remove('is-loading'); submit.removeAttribute('disabled');
        formAlert.hidden = false;
        formAlert.textContent = err instanceof UnavailableError || err instanceof ValidationError ? err.message : 'Não foi possível registrar agora. Tente novamente.';
        if (err instanceof UnavailableError) refresh();
      }
    });

    function showSuccess(sel, isPhysical) {
      content.replaceChildren(
        h('button', { class: 'icon-btn modal__close', type: 'button', 'aria-label': 'Fechar', onclick: () => modal.close() }, icon('i-close')),
        h('div', { class: 'success-card', tabindex: '-1' },
          h('div', { class: 'success-card__seal' }, icon(isPhysical ? 'i-gift' : 'i-heart')),
          h('h2', { id: 'gift-dialog-title', style: { 'font-size': '2.2rem' } }, isPhysical ? 'Presente reservado!' : 'Intenção registrada'),
          h('p', { class: 'muted', style: { 'margin-top': '.5rem' } }, isPhysical
            ? `Obrigado, ${sel.guestName.split(' ')[0]}! ${sel.giftName} ficou indicado como escolhido por você.`
            : `Obrigado pelo carinho, ${sel.guestName.split(' ')[0]}! Sua intenção de contribuir com ${money(sel.amount)} foi registrada.`),
          h('dl', { class: 'summary' },
            h('div', null, h('dt', null, 'Situação'), h('dd', null, SELECTION_STATUS[sel.status])),
            h('div', null, h('dt', null, isPhysical ? 'Valor de referência' : 'Valor declarado'), h('dd', null, money(sel.amount)))),
          isPhysical ? null : h('p', { class: 'notice' }, icon('i-lock'), h('span', null, 'Nenhuma cobrança foi realizada. Combine a contribuição diretamente com os noivos.')),
          h('button', { class: 'btn', type: 'button', style: { 'margin-top': '1.5rem' }, onclick: () => modal.close() }, 'Concluir')));
      qs('.success-card', content)?.focus();
      announce(isPhysical ? 'Presente reservado.' : 'Intenção de contribuição registrada.');
    }

    dialog.replaceChildren(content);
    modal.open(opener);
  }

  // --- Ciclo de vida -------------------------------------------------------
  gifts.subscribe(refresh);
  selections.subscribe(refresh);
  services.ready
    .then(refresh)
    .catch(() => {
      grid.replaceChildren(h('div', { class: 'empty-state', style: { 'grid-column': '1 / -1' } }, icon('i-info'),
        h('p', null, 'Não foi possível carregar a lista de presentes agora. Recarregue a página para tentar novamente.')));
    });

  return { refresh, focusFirst: () => qsa('.gift button', grid)[0]?.focus() };
}
