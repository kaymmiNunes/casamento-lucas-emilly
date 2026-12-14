/** Controle financeiro (intenções e conferência manual). @module modules/admin/views/finance */
import { h, icon } from '../../../utils/dom.js';
import { money, formatDateTime } from '../../../utils/format.js';
import { SELECTION_STATUS_SHORT } from '../../gifts/gift-rules.js';
import { table, viewHead, actionButton, filterChips, kpi } from '../ui.js';
import { exportFinanceXlsx } from '../exporters.js';
import { toast } from '../../../components/toast.js';

/** @param {any} ctx */
export async function financeView(ctx) {
  const { services, state } = ctx;
  state.finance ??= { filter: 'all' };
  const st = state.finance;
  const selections = (await services.selections.list()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const active = selections.filter((s) => s.status !== 'cancelled');
  const sum = (list) => list.reduce((s, x) => s + (x.amount || 0), 0);
  const rows = selections.filter((s) => st.filter === 'all' || (st.filter === 'contribution' ? s.kind === 'contribution' : st.filter === 'reservation' ? s.kind === 'reservation' : s.status === 'cancelled'));

  const actions = (s) => {
    const items = [];
    if (s.kind === 'contribution' && s.status === 'pending_payment') items.push(actionButton('Marcar recebido', 'i-check', async () => {
      if (!(await ctx.confirm({ title: 'Confirmar recebimento?', message: `Confirme somente após conferir o valor de ${money(s.amount)} de ${s.guestName} no seu extrato. Esta marcação é manual.`, confirmLabel: 'Marcar como recebido' }))) return;
      await services.selections.markReceived(s.id, true); toast('Marcado como recebido.');
    }));
    if (s.status === 'received_manual') items.push(actionButton('Desfazer', null, async () => { await services.selections.markReceived(s.id, false); toast('Marcação desfeita.', { icon: 'i-info' }); }));
    if (s.status === 'reserved' || s.status === 'pending_payment') items.push(actionButton('Cancelar', 'i-close', async () => {
      if (!(await ctx.confirm({ title: 'Cancelar registro?', message: `O item ${s.giftName} volta a ficar disponível.`, confirmLabel: 'Cancelar registro', danger: true }))) return;
      await services.selections.cancel(s.id); toast('Registro cancelado.', { icon: 'i-info' });
    }));
    return h('div', { class: 'row-actions' }, items);
  };

  return h('section', { class: 'view' },
    viewHead('Controle financeiro', 'Reservas de presentes físicos e intenções de contribuição simbólica.',
      actionButton('Exportar Excel', 'i-download', () => exportFinanceXlsx({ selections }))),
    h('div', { class: 'alert alert--warn', role: 'note' }, icon('i-lock'), ' Nenhuma transação real é processada por este site. Valores de contribuição são intenções declaradas pelos convidados; marque como “recebido” apenas após conferir no seu extrato.'),
    h('div', { class: 'kpi-grid kpi-grid--3' },
      kpi({ label: 'Presentes físicos reservados', value: money(sum(active.filter((s) => s.kind === 'reservation'))), hint: 'valor de referência (não é dinheiro recebido)', icon: 'i-gift' }),
      kpi({ label: 'Intenções pendentes', value: money(sum(active.filter((s) => s.status === 'pending_payment'))), hint: 'aguardando forma de pagamento', icon: 'i-coins', tone: 'royal' }),
      kpi({ label: 'Recebido (conferido)', value: money(sum(active.filter((s) => s.status === 'received_manual'))), hint: 'marcação manual dos noivos', icon: 'i-check', tone: 'success' })),
    h('div', { class: 'toolbar' }, filterChips([['all', 'Tudo'], ['contribution', 'Contribuições'], ['reservation', 'Reservas'], ['cancelled', 'Cancelados']], st.filter, (f) => { st.filter = f; ctx.rerender(); }, 'Filtrar registros')),
    table({
      caption: 'Registros de presentes e contribuições',
      empty: 'Nenhum registro.',
      rows,
      columns: [
        { label: 'Data', cell: (s) => formatDateTime(s.createdAt) },
        { label: 'Convidado', cell: (s) => h('strong', null, s.guestName) },
        { label: 'Item', cell: (s) => `${s.giftName}${s.quantity > 1 ? ` × ${s.quantity}` : ''}` },
        { label: 'Tipo', cell: (s) => h('span', { class: `badge ${s.kind === 'contribution' ? 'badge--symbolic' : 'badge--physical'}` }, s.kind === 'contribution' ? 'Contribuição' : s.kind === 'legacy' ? 'Legado v4' : 'Reserva') },
        { label: 'Valor', class: 'num', cell: (s) => money(s.amount) },
        { label: 'Situação', cell: (s) => h('span', { class: `badge ${s.status === 'received_manual' ? 'badge--success' : s.status === 'cancelled' ? 'badge--muted' : s.status === 'pending_payment' ? 'badge--warn' : ''}` }, SELECTION_STATUS_SHORT[s.status] ?? s.status) },
        { label: 'Ações', class: 'table__actions', cell: actions },
      ],
    }));
}
