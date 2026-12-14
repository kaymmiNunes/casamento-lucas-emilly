/** Mensagens recebidas (RSVP e presentes). @module modules/admin/views/messages */
import { h, icon } from '../../../utils/dom.js';
import { formatDateTime } from '../../../utils/format.js';
import { viewHead, filterChips } from '../ui.js';

/** @param {any} ctx */
export async function messagesView(ctx) {
  const { services, state } = ctx;
  state.messages ??= { source: 'all' };
  const st = state.messages;
  const [rsvps, selections] = await Promise.all([services.rsvps.list(), services.selections.list()]);
  const all = [
    ...rsvps.filter((r) => r.message).map((r) => ({ source: 'rsvp', name: r.name, at: r.updatedAt, text: r.message, context: r.attendance === 'yes' ? 'Confirmou presença' : 'Não poderá comparecer' })),
    ...selections.filter((s) => s.message).map((s) => ({ source: 'gift', name: s.guestName, at: s.createdAt, text: s.message, context: `${s.kind === 'contribution' ? 'Contribuição' : 'Presente'}: ${s.giftName}` })),
  ].filter((m) => st.source === 'all' || m.source === st.source).sort((a, b) => b.at.localeCompare(a.at));

  return h('section', { class: 'view' },
    viewHead('Mensagens', 'Recados carinhosos deixados pelos convidados.'),
    h('div', { class: 'toolbar' }, filterChips([['all', 'Todas'], ['rsvp', 'Da confirmação'], ['gift', 'Dos presentes']], st.source, (s) => { st.source = s; ctx.rerender(); }, 'Filtrar mensagens')),
    all.length
      ? h('div', { class: 'message-grid' }, all.map((m) => h('article', { class: 'message-card' },
        h('header', null, icon(m.source === 'rsvp' ? 'i-envelope' : 'i-gift'), h('div', null, h('strong', null, m.name), h('p', { class: 'muted small' }, `${m.context} · ${formatDateTime(m.at)}`))),
        h('blockquote', null, m.text))))
      : h('div', { class: 'panel empty-state' }, h('p', null, 'Nenhuma mensagem por enquanto.')));
}
