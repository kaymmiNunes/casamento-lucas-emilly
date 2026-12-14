/** Gerenciamento da lista de presentes e disponibilidade. @module modules/admin/views/gifts */
import { h, icon } from '../../../utils/dom.js';
import { money } from '../../../utils/format.js';
import { availability, heldByGift } from '../../gifts/gift-rules.js';
import { table, viewHead, iconButton, actionButton, openForm } from '../ui.js';
import { toast } from '../../../components/toast.js';

/** @type {Array<[string, string]>} */
const ICONS = [['i-gift', 'Presente'], ['i-plate', 'Prato'], ['i-bed', 'Cama'], ['i-cheers', 'Taças'], ['i-cup', 'Café'], ['i-home', 'Casa'], ['i-sun', 'Lua de mel'], ['i-plane', 'Viagem'], ['i-heart', 'Coração']];

/** @param {any} ctx */
export async function giftsView(ctx) {
  const { services } = ctx;
  const [gifts, selections] = await Promise.all([services.gifts.list(), services.selections.list()]);
  const held = heldByGift(selections);
  gifts.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const edit = (g) => openForm(ctx.modal, {
    title: g ? 'Editar presente' : 'Novo presente',
    eyebrow: 'Lista de presentes',
    submitLabel: 'Salvar',
    note: 'Presente físico = reserva (o convidado entrega o item). Contribuição simbólica = valor financeiro, registrado como intenção até a conferência do recebimento.',
    fields: [
      { name: 'name', label: 'Nome', required: true, value: g?.name, span: true, attrs: { maxlength: 80 } },
      { name: 'type', label: 'Tipo', type: 'select', required: true, value: g?.type ?? 'physical', options: [['physical', 'Presente físico (reserva)'], ['symbolic', 'Contribuição simbólica']] },
      { name: 'category', label: 'Categoria', value: g?.category ?? '', attrs: { maxlength: 40 } },
      { name: 'price', label: 'Valor (R$)', required: true, value: g?.price != null ? String(g.price).replace('.', ',') : '', attrs: { inputmode: 'decimal' } },
      { name: 'quantity', label: 'Quantidade disponível', type: 'number', value: g?.quantity ?? '', hint: 'Em branco = ilimitado (apenas contribuições).', attrs: { min: 1, max: 999, inputmode: 'numeric' } },
      { name: 'description', label: 'Descrição', type: 'textarea', value: g?.description ?? '', span: true, rows: 2, attrs: { maxlength: 240 } },
      { name: 'image', label: 'Imagem própria', value: g?.image ?? '', hint: 'Caminho em assets/images/ ou endereço https://', attrs: { maxlength: 300 } },
      { name: 'icon', label: 'Ícone (sem imagem)', type: 'select', value: g?.icon ?? 'i-gift', options: ICONS },
      { name: 'order', label: 'Ordem de exibição', type: 'number', value: g?.order ?? 100, attrs: { min: 0, max: 999 } },
      { name: 'active', label: 'Exibir na lista dos convidados', type: 'checkbox', value: g ? g.active : true },
    ],
    onSubmit: async (v) => {
      if (g) await services.gifts.edit(g.id, v); else await services.gifts.create(v);
      toast(g ? 'Presente atualizado.' : 'Presente adicionado.');
    },
  });

  const toggle = async (g) => {
    await services.gifts.update(g.id, { active: !g.active });
    toast(g.active ? 'Presente ocultado da lista.' : 'Presente visível na lista.');
  };

  const remove = async (g) => {
    const used = held.get(g.id) ?? 0;
    const ok = await ctx.confirm({
      title: 'Excluir presente?',
      message: used ? `${g.name} possui ${used} unidade(s) reservada(s). Prefira ocultá-lo para não perder o histórico. Excluir mesmo assim?` : `${g.name} será removido do catálogo.`,
      confirmLabel: 'Excluir', danger: true,
    });
    if (!ok) return;
    await services.gifts.remove(g.id);
    toast('Presente excluído.', { icon: 'i-trash' });
  };


  return h('section', { class: 'view' },
    viewHead('Lista de presentes', `${gifts.length} itens · ${gifts.filter((g) => g.active).length} visíveis aos convidados`,
      actionButton('Novo presente', 'i-plus', () => edit(null), 'btn--sm')),
    table({
      caption: 'Catálogo de presentes',
      empty: 'Nenhum presente cadastrado.',
      rows: gifts,
      columns: [
        { label: 'Presente', cell: (g) => h('div', { class: 'cell-gift' }, icon(g.icon || 'i-gift'), h('div', null, h('strong', null, g.name), h('div', { class: 'muted small' }, g.category))) },
        { label: 'Tipo', cell: (g) => h('span', { class: `badge badge--${g.type}` }, g.type === 'physical' ? 'Físico' : 'Simbólico') },
        { label: 'Valor', class: 'num', cell: (g) => money(g.price) },
        { label: 'Qtd.', class: 'num', cell: (g) => (g.quantity == null ? '∞' : String(g.quantity)) },
        { label: 'Comprometido', class: 'num', cell: (g) => String(held.get(g.id) ?? 0) },
        { label: 'Disponibilidade', cell: (g) => { const a = availability(g, held); return h('span', { class: `badge ${a.state === 'available' ? 'badge--success' : a.state === 'few' ? 'badge--warn' : 'badge--muted'}` }, a.label); } },
        { label: 'Visível', cell: (g) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', role: 'switch', checked: g.active || null, 'aria-label': `Exibir ${g.name} na lista`, onchange: () => toggle(g) }), h('span', { 'aria-hidden': 'true' })) },
        { label: 'Ações', class: 'table__actions', cell: (g) => h('div', { class: 'row-actions' }, iconButton(`Editar ${g.name}`, 'i-edit', () => edit(g)), iconButton(`Excluir ${g.name}`, 'i-trash', () => remove(g), 'icon-btn--danger')) },
      ],
    }));
}
