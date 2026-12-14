/** Visão geral do painel. @module modules/admin/views/dashboard */
import { h, icon } from '../../../utils/dom.js';
import { money, formatDateTime, plural } from '../../../utils/format.js';
import { now } from '../../../utils/clock.js';
import { daysUntilClose } from '../../rsvp/rsvp-rules.js';
import { matchGuestsToRsvps } from '../../../services/repositories/guest-repository.js';
import { kpi, viewHead } from '../ui.js';

/** @param {any} ctx */
export async function dashboardView(ctx) {
  const { services, wedding } = ctx;
  const [rsvps, guests, selections] = await Promise.all([services.rsvps.list(), services.guests.list(), services.selections.list()]);
  const yes = rsvps.filter((r) => r.attendance === 'yes');
  const no = rsvps.filter((r) => r.attendance === 'no');
  const people = yes.reduce((s, r) => s + (r.partySize || 0), 0);
  const expected = wedding.rsvp.expectedGuests;
  const orders = ctx.services.v8 ? await ctx.services.v8.listOrders() : []; 
  const matches = matchGuestsToRsvps(guests, rsvps);
  const pending = guests.filter((g) => !matches.has(g.id));
  const active = selections.filter((s) => s.status !== 'cancelled' && !s.legacy);
  const reservations = active.filter((s) => s.kind === 'reservation');
  const intents = active.filter((s) => s.kind === 'contribution' && s.status === 'pending_payment');
  const received = active.filter((s) => s.status === 'received_manual');
  const days = daysUntilClose(now(), wedding.rsvp.closesAt);

  const activity = [
    ...rsvps.map((r) => ({ at: r.updatedAt, icon: r.attendance === 'yes' ? 'i-check' : 'i-close', text: `${r.name} ${r.attendance === 'yes' ? `confirmou presença (${plural(r.partySize, 'pessoa', 'pessoas')})` : 'não poderá comparecer'}` })),
    ...active.map((s) => ({ at: s.createdAt, icon: s.kind === 'contribution' ? 'i-coins' : 'i-gift', text: `${s.guestName} ${s.kind === 'contribution' ? `registrou intenção de contribuir com ${money(s.amount)} (${s.giftName})` : `reservou ${s.giftName}`}` })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);

  return h('section', { class: 'view' },
    viewHead('Visão geral', 'Acompanhe confirmações, presentes e pendências.'),
    h('div', { class: 'kpi-grid' },
      kpi({ label: 'Pessoas confirmadas', value: people, hint: `de ${expected} convidados previstos`, icon: 'i-users', tone: 'accent', progress: people / expected }),
      kpi({ label: 'Respostas recebidas', value: rsvps.length, hint: `${yes.length} sim · ${no.length} não`, icon: 'i-envelope' }),
      kpi({ label: 'Ausências', value: no.length, hint: 'responderam que não poderão ir', icon: 'i-close' }),
      kpi({ label: 'Pendências', value: pending.length, hint: guests.length ? `de ${guests.length} cadastros sem resposta` : 'cadastre convidados para acompanhar', icon: 'i-clock', tone: pending.length ? 'warn' : '' }),
      kpi({ label: 'Prazo do RSVP', value: days ? plural(days, 'dia', 'dias') : 'Encerrado', hint: `até ${wedding.rsvp.deadlineLabel}`, icon: 'i-calendar' }),
      kpi({ label: 'Pedidos de presentes', value: orders.length, hint: 'Inclui solicitações sem cobrança', icon: 'i-gift' }),
      kpi({ label: 'Pagamentos aprovados', value: money(orders.filter(o=>o.status==='approved').reduce((s,o)=>s+Number(o.total||0),0)), hint: 'Valor bruto do checkout', icon: 'i-coins' }),
      kpi({ label: 'Adultos / crianças', value: `${yes.reduce((s,r)=>s+(r.adultCount??0),0)} / ${yes.reduce((s,r)=>s+(r.childCount??0),0)}`, hint: 'Somente respostas com classificação', icon: 'i-users' }),
      kpi({ label: 'Presentes reservados', value: reservations.reduce((s, r) => s + r.quantity, 0), hint: `${money(reservations.reduce((s, r) => s + r.amount, 0))} em valor de referência`, icon: 'i-gift' }),
      kpi({ label: 'Intenções de contribuição', value: money(intents.reduce((s, r) => s + r.amount, 0)), hint: `${plural(intents.length, 'registro', 'registros')} · não são pagamentos`, icon: 'i-coins', tone: 'royal' }),
      kpi({ label: 'Recebido (conferido)', value: money(received.reduce((s, r) => s + r.amount, 0)), hint: 'marcado manualmente pelos noivos', icon: 'i-check', tone: 'success' })),
    h('div', { class: 'admin-grid-2' },
      h('section', { class: 'panel' },
        h('h2', { class: 'panel__title' }, 'Atividade recente'),
        activity.length
          ? h('ol', { class: 'activity', role: 'list' }, activity.map((a) => h('li', null, icon(a.icon), h('div', null, h('p', null, a.text), h('time', { class: 'muted small' }, formatDateTime(a.at))))))
          : h('p', { class: 'muted' }, 'Ainda não há respostas nem presentes registrados.')),
      h('section', { class: 'panel' },
        h('h2', { class: 'panel__title' }, 'O grande dia'),
        h('p', null, wedding.ceremony.dateLabel),
        h('p', { class: 'muted' }, `${wedding.ceremony.venue} · ${wedding.ceremony.timeLabel}`))));
}
