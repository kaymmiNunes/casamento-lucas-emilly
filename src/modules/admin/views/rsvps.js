/** Acompanhamento das confirmações. @module modules/admin/views/rsvps */
import { h } from '../../../utils/dom.js';
import { fold } from '../../../utils/text.js';
import { formatDateTime } from '../../../utils/format.js';
import { table, viewHead, iconButton, actionButton, searchBox, filterChips } from '../ui.js';
import { exportGuestsXlsx, exportRsvpsCsv } from '../exporters.js';
import { toast } from '../../../components/toast.js';

/** @param {any} ctx */
export async function rsvpsView(ctx) {
  const { services, state } = ctx;
  state.rsvps ??= { query: '', filter: 'all' };
  const st = state.rsvps;
  const [rsvps, guests] = await Promise.all([services.rsvps.list(), services.guests.list()]);
  const rows = rsvps
    .filter((r) => st.filter === 'all' || r.attendance === st.filter)
    .filter((r) => !st.query || fold(`${r.name} ${(r.members ?? []).join(' ')}`).includes(fold(st.query)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const link = (r) => {
    const select = h('select', { class: 'select select--sm', 'aria-label': `Vincular ${r.name} a um convidado cadastrado` },
      h('option', { value: '' }, 'Automático'),
      guests.map((g) => h('option', { value: g.id, selected: r.guestId === g.id || null }, g.name)));
    select.addEventListener('change', async () => {
      select.disabled=true; try { await services.rsvps.update(r.id, { guestId: select.value || null }); toast('Vínculo atualizado.'); } catch { select.value=r.guestId||''; toast('Não foi possível atualizar o vínculo.'); } finally { select.disabled=false; }
    });
    return select;
  };

  const remove = async (r) => {
    if (!(await ctx.confirm({ title: 'Excluir resposta?', message: `A resposta de ${r.name} será apagada definitivamente.`, confirmLabel: 'Excluir', danger: true }))) return;
    await services.rsvps.remove(r.id);
    toast('Resposta excluída.', { icon: 'i-trash' });
  };

  const people = rsvps.filter((r) => r.attendance === 'yes').reduce((s, r) => s + r.partySize, 0);
  return h('section', { class: 'view' },
    viewHead('Confirmações', `${rsvps.length} respostas · ${people} pessoas confirmadas`,
      actionButton('Exportar Excel', 'i-download', () => exportGuestsXlsx({ guests, rsvps })),
      actionButton('CSV', 'i-download', () => exportRsvpsCsv({ guests, rsvps }))),
    h('div', { class: 'toolbar' },
      searchBox(st.query, (q) => { st.query = q; ctx.rerender(); }, 'Pesquisar nome ou familiar'),
      filterChips([['all', 'Todas'], ['yes', 'Confirmadas'], ['no', 'Ausências']], st.filter, (f) => { st.filter = f; ctx.rerender(); }, 'Filtrar respostas')),
    table({
      caption: 'Respostas de confirmação de presença',
      empty: rsvps.length ? 'Nenhuma resposta corresponde aos filtros.' : 'Nenhuma resposta recebida ainda.',
      rows,
      columns: [
        { label: 'Nome', cell: (r) => h('div', null, h('strong', null, r.name), r.members?.length ? h('div', { class: 'muted small' }, `+ ${r.members.join(', ')}`) : null) },
        { label: 'Resposta', cell: (r) => h('span', { class: `badge ${r.attendance === 'yes' ? 'badge--success' : 'badge--danger'}` }, r.attendance === 'yes' ? 'Confirmado' : 'Ausente') },
        { label: 'Pessoas', class: 'num', cell: (r) => String(r.partySize) },
        { label: 'Adultos', cell: (r) => r.adultCount ?? '—' },
        { label: 'Crianças', cell: (r) => r.childCount ?? '—' },
        { label: 'Contato', cell: (r) => r.phone ?? r.contact ?? '—' },
        { label: 'E-mail', cell: (r) => r.email ?? '—' },
        { label: 'Mensagem', cell: (r) => (r.message ? h('span', { class: 'clamp', title: r.message }, r.message) : '—') },
        { label: 'Data', cell: (r) => formatDateTime(r.updatedAt) },
        { label: 'Cadastro', cell: link },
        { label: 'Ações', class: 'table__actions', cell: (r) => iconButton(`Excluir resposta de ${r.name}`, 'i-trash', () => remove(r), 'icon-btn--danger') },
      ],
    }));
}
