/** Gerenciamento de convidados (individuais e famílias). @module modules/admin/views/guests */
import { h } from '../../../utils/dom.js';
import { fold } from '../../../utils/text.js';
import { matchGuestsToRsvps } from '../../../services/repositories/guest-repository.js';
import { table, viewHead, iconButton, actionButton, openForm, searchBox, filterChips } from '../ui.js';
import { exportGuestsXlsx, exportGuestsCsv } from '../exporters.js';
import { toast } from '../../../components/toast.js';

const STATUS = { yes: ['Confirmado', 'badge--success'], no: ['Ausente', 'badge--danger'], pending: ['Pendente', 'badge--warn'] };

/** @param {any} ctx */
export async function guestsView(ctx) {
  const { services, state } = ctx;
  state.guests ??= { query: '', status: 'all' };
  const st = state.guests;
  const [guests, rsvps] = await Promise.all([services.guests.list(), services.rsvps.list()]);
  const matches = matchGuestsToRsvps(guests, rsvps);
  const statusOf = (g) => matches.get(g.id)?.attendance ?? 'pending';

  const rows = guests
    .filter((g) => st.status === 'all' || statusOf(g) === st.status)
    .filter((g) => !st.query || fold(`${g.name} ${g.members.join(' ')} ${g.contact ?? ''}`).includes(fold(st.query)))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  const edit = (g) => openForm(ctx.modal, {
    title: g ? 'Editar convidado' : 'Novo convidado',
    eyebrow: 'Cadastro',
    submitLabel: 'Salvar',
    fields: [
      { name: 'name', label: 'Nome do convidado ou da família', required: true, value: g?.name, span: true, attrs: { maxlength: 100, autocomplete: 'off' } },
      { name: 'type', label: 'Tipo', type: 'select', value: g?.type ?? 'individual', options: [['individual', 'Individual'], ['family', 'Familiar']], required: true },
      { name: 'seats', label: 'Lugares previstos', type: 'number', value: g?.seats ?? 1, required: true, attrs: { min: 1, max: 30, inputmode: 'numeric' } },
      { name: 'members', label: 'Integrantes da família (um por linha)', type: 'textarea', value: g?.members?.join('\n') ?? '', span: true, hint: 'Usado para reconhecer a confirmação de qualquer integrante.' },
      { name: 'contact', label: 'Telefone ou e-mail', value: g?.contact ?? '', attrs: { maxlength: 120 } },
      { name: 'notes', label: 'Observações', type: 'textarea', value: g?.notes ?? '', rows: 2 },
    ],
    onSubmit: async (v) => {
      if (g) await services.guests.edit(g.id, v); else await services.guests.create(v);
      toast(g ? 'Convidado atualizado.' : 'Convidado cadastrado.');
    },
  });

  const remove = async (g) => {
    if (!(await ctx.confirm({ title: 'Excluir convidado?', message: `${g.name} será removido do cadastro. As respostas recebidas não são apagadas.`, confirmLabel: 'Excluir', danger: true }))) return;
    await services.guests.remove(g.id);
    toast('Convidado excluído.', { icon: 'i-trash' });
  };


  const data = { guests, rsvps };
  return h('section', { class: 'view' },
    viewHead('Convidados', `${guests.length} cadastros · ${guests.reduce((s, g) => s + g.seats, 0)} lugares previstos`,
      actionButton('Exportar Excel', 'i-download', () => exportGuestsXlsx(data)),
      actionButton('CSV', 'i-download', () => exportGuestsCsv(data)),
      actionButton('Novo convidado', 'i-plus', () => edit(null), 'btn--sm')),
    h('div', { class: 'toolbar' },
      searchBox(st.query, (q) => { st.query = q; ctx.rerender(); }, 'Pesquisar por nome, integrante ou contato'),
      filterChips([['all', 'Todos'], ['yes', 'Confirmados'], ['no', 'Ausentes'], ['pending', 'Pendentes']], st.status, (s) => { st.status = s; ctx.rerender(); }, 'Filtrar por situação')),
    guests.length === 0
      ? h('div', { class: 'panel empty-state' },
        h('p', null, 'Nenhum convidado cadastrado ainda.'),
        h('div', { class: 'admin-actions', style: { 'justify-content': 'center', 'margin-top': '1rem' } },
          actionButton('Cadastrar o primeiro', 'i-plus', () => edit(null), 'btn--sm')))
      : table({
        caption: 'Convidados cadastrados',
        empty: 'Nenhum convidado corresponde aos filtros.',
        rows,
        columns: [
          { label: 'Convidado', cell: (g) => h('div', null, h('strong', null, g.name), g.members.length ? h('div', { class: 'muted small' }, g.members.join(', ')) : null) },
          { label: 'Tipo', cell: (g) => (g.type === 'family' ? 'Familiar' : 'Individual') },
          { label: 'Lugares', class: 'num', cell: (g) => String(g.seats) },
          { label: 'Situação', cell: (g) => { const [t, c] = STATUS[statusOf(g)]; const r = matches.get(g.id); return h('span', null, h('span', { class: `badge ${c}` }, t), r?.attendance === 'yes' ? h('span', { class: 'muted small' }, ` ${r.partySize} p.`) : null); } },
          { label: 'Contato', cell: (g) => g.contact ?? '—' },
          { label: 'Ações', class: 'table__actions', cell: (g) => h('div', { class: 'row-actions' }, iconButton(`Editar ${g.name}`, 'i-edit', () => edit(g)), iconButton(`Excluir ${g.name}`, 'i-trash', () => remove(g), 'icon-btn--danger')) },
        ],
      }),
    h('p', { class: 'notice' }, 'A situação é calculada comparando nomes do cadastro com as respostas. Respostas podem ser vinculadas manualmente em “Confirmações”.'));
}
