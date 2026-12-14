import { h, icon } from '../../utils/dom.js';
import { loadForms } from './config.js';
export async function renderGoogleAdmin(root, hasNativePanel) {
  const c = await loadForms('../').catch(() => null);
  const buttons = [];
  if (c?.sheet) buttons.push(h('a', { class: 'btn btn--block', href: c.sheet, target: '_blank', rel: 'noopener noreferrer' }, icon('i-list'), 'Abrir planilha privada'));
  if (hasNativePanel) buttons.push(h('a', { class: 'btn btn--ghost btn--block', href: '?painel=supabase' }, 'Painel Supabase (registros separados)'));
  root.replaceChildren(h('main', { class: 'login', id: 'admin-main' }, h('div', { class: 'login__card' }, h('span', { class: 'monogram', role: 'img', 'aria-label': 'Monograma Emilly e Lucas' }), h('h1', null, 'Área dos noivos'), h('p', { class: 'muted' }, 'Lucas & Emilly · 01.05.2027'),
    h('p', null, c?.sheet ? 'Acompanhe confirmações individuais e familiares, solicitações de presentes e mensagens na planilha. Entre com a conta Google autorizada.' : 'A área de acompanhamento estará disponível em breve.'),
    ...buttons, h('a', { class: 'link', href: '../index.html' }, 'Voltar ao convite'))));
}
