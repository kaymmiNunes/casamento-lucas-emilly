import { h, icon } from '../../utils/dom.js';
import { loadForms } from './config.js';
export async function renderGoogleAdmin(root, hasNativePanel) {
  const c = await loadForms('../').catch(() => null);
  const buttons = [];
  if (c?.sheet) buttons.push(h('a', { class: 'btn btn--block', href: c.sheet, target: '_blank', rel: 'noopener noreferrer' }, icon('i-list'), 'Abrir planilha privada'));

  root.replaceChildren(h('main', { class: 'login', id: 'admin-main' }, h('div', { class: 'login__card' }, h('span', { class: 'monogram', role: 'img', 'aria-label': 'Monograma Emilly e Lucas' }), h('h1', null, 'Área dos noivos'), h('p', { class: 'muted' }, 'Lucas & Emilly · 01.05.2027'),
    h('p', null, c?.sheet ? 'Acompanhe confirmações, intenções de presente e mensagens na planilha privada. Entre com a conta Google autorizada; aprove mensagens pela coluna Situação.' : 'A planilha privada será vinculada após a ativação da integração Google.'),
    ...buttons, h('a', { class: 'link', href: '../index.html' }, 'Voltar ao convite'))));
}
