/**
 * Aplicação do painel: acesso, navegação por hash (#/convidados) e re-renderização
 * quando os dados mudam (inclusive a partir de outra aba).
 * @module modules/admin/admin-app
 */
import { h, icon, qs, assetBase } from '../../utils/dom.js';
import { Modal } from '../../components/modal.js';
import { createConfirm } from '../../components/confirm.js';
import { monogram } from '../../components/monogram.js';
import { dashboardView } from './views/dashboard.js';
import { guestsView } from './views/guests.js';
import { rsvpsView } from './views/rsvps.js';
import { giftsView } from './views/gifts.js';
import { messagesView } from './views/messages.js';
import { settingsView } from './views/settings.js';

import { ordersView, wallView, reportsView } from '../wedding-v8/admin.js';

const ROUTES = [
  { path: '', label: 'Visão geral', icon: 'i-chart', view: dashboardView },
  { path: 'convidados', label: 'Convidados', icon: 'i-users', view: guestsView },
  { path: 'confirmacoes', label: 'Confirmações', icon: 'i-envelope', view: rsvpsView },
  { path: 'pedidos', label: 'Intenções de presente', icon: 'i-list', view: ordersView },
  { path: 'mural', label: 'Mural de mensagens', icon: 'i-message', view: wallView },
  { path: 'relatorios', label: 'Relatórios', icon: 'i-download', view: reportsView },
  { path: 'mensagens', label: 'Mensagens', icon: 'i-message', view: messagesView },
  { path: 'configuracoes', label: 'Configurações', icon: 'i-settings', view: settingsView },
];

/**
 * @param {{ root: HTMLElement, services: any, wedding: any, app: any }} deps
 */
export function startAdmin({ root, services, wedding, app }) {
  const modal = new Modal(/** @type {HTMLDialogElement} */ (qs('[data-admin-dialog]')));
  const confirm = createConfirm(/** @type {HTMLDialogElement} */ (qs('[data-confirm-dialog]')));
  const mono = monogram(wedding.couple);
  const state = {};
  let main = null;
  let renderToken = 0;

  const current = () => ROUTES.find((r) => r.path === location.hash.replace(/^#\/?/, '')) ?? ROUTES[0];

  function renderLogin() {
    document.title = 'Área dos noivos · Acesso';
    if (services.mode === 'remote') {
      const email = h('input', { class:'input', type:'email', required:true, autocomplete:'username', id:'login-email' });
      const password = h('input', { class:'input', type:'password', required:true, autocomplete:'current-password', id:'login-password' });
      const error = h('p', { class:'alert alert--error', role:'alert', hidden:true });
      const submit = h('button', { class:'btn btn--block', type:'submit' }, icon('i-lock'), 'Entrar');
      const form = h('form', { class:'form-grid' }, h('div',{class:'field'},h('label',{for:'login-email'},'E-mail'),email),h('div',{class:'field'},h('label',{for:'login-password'},'Senha'),password),error,submit);
      form.addEventListener('submit', async e => { e.preventDefault(); submit.disabled=true; error.hidden=true; try { await services.auth.signIn(email.value.trim(),password.value); password.value=''; renderShell(); } catch { error.textContent='Não foi possível entrar. Confira seus dados ou solicite acesso ao responsável.'; error.hidden=false; } finally { submit.disabled=false; } });
      root.replaceChildren(h('main',{class:'login',id:'admin-main'},h('div',{class:'login__card'},h('span',{class:'monogram'}),h('h1',null,'Área dos noivos'),h('p',{class:'muted'},'Acompanhe convidados, confirmações e presentes.'),form,h('a',{class:'link small',href:`${assetBase()}index.html`},'Voltar ao convite'))));
      mono.render(qs('.monogram',root)); email.focus(); return;
    }
    const box = h('main', { class: 'login', id: 'admin-main' },
      h('div', { class: 'login__card' },
        h('span', { class: 'monogram', role: 'img', 'aria-label': mono.label }),
        h('h1', null, 'Área dos noivos'),
        h('p', { class: 'muted' }, 'Painel para acompanhar confirmações, convidados e presentes.'),
        h('div', { class: 'alert alert--warn', role: 'note', style: { 'text-align': 'left' } },
          h('strong', null, 'Acesso local sem autenticação. '),
          'Os registros ficam somente neste dispositivo.'),
        h('button', { class: 'btn btn--block', type: 'button', onclick: async () => { await services.auth.signInDemo(); renderShell(); } }, icon('i-lock'), 'Abrir painel local'),
        h('a', { class: 'link small', href: `${assetBase()}index.html` }, 'Voltar ao convite')));
    root.replaceChildren(box);
    mono.render(qs('.monogram', box));
    qs('button', box).focus();
  }

  function renderShell() {
    const navList = h('ul', { role: 'list', id: 'admin-nav-list' }, ROUTES.map((r) => h('li', null,
      h('a', { href: `#/${r.path}`, 'data-route': r.path }, icon(r.icon), h('span', null, r.label)))));
    const navToggle = h('button', { class: 'admin-nav__toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'admin-nav-list' }, icon('i-menu'), h('span', { 'data-admin-nav-label': '' }, current().label), h('span', { class: 'admin-nav__hint' }, 'Menu'));
    const setNav = (open) => navToggle.setAttribute('aria-expanded', String(open));
    navToggle.addEventListener('click', () => setNav(navToggle.getAttribute('aria-expanded') !== 'true'));
    navList.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('a')) { setNav(false); if (window.matchMedia('(max-width: 63.99em)').matches) navToggle.focus({ preventScroll: true }); } });
    const nav = h('nav', { class: 'admin-nav', 'aria-label': 'Seções do painel' }, navToggle, navList);
    nav.addEventListener('keydown', (e) => { if (e.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') { setNav(false); navToggle.focus(); } });
    const signOut = async () => { try { await services.auth.signOut(); } finally { main = null; renderToken++; location.hash = ''; renderLogin(); } };
    main = h('main', { class: 'admin-main', id: 'admin-main', tabindex: '-1' });

    root.replaceChildren(
      h('header', { class: 'admin-top' },
        h('a', { class: 'admin-brand', href: '#/' }, h('span', { class: 'monogram', 'aria-hidden': 'true' }), h('span', null, h('strong', null, 'Área dos noivos'), h('small', null, '01 · 05 · 2027'))),
        services.mode === 'local' ? h('span', { class: 'badge badge--warn admin-demo' }, 'Acesso local') : null,
        h('div', { class: 'admin-top__actions' },
          h('a', { class: 'btn btn--ghost btn--sm', 'aria-label': 'Ver convite', href: `${assetBase()}index.html`, target: '_blank', rel: 'noopener' }, icon('i-external'), h('span', { class: 'hide-sm' }, 'Ver convite')),
          h('button', { class: 'btn btn--ghost btn--sm', 'aria-label': 'Sair', type: 'button', onclick: signOut }, icon('i-logout'), h('span', { class: 'hide-sm' }, 'Sair')))),
      nav,
      main);
    mono.render(qs('.admin-brand .monogram', root));
    ctx.signOut = signOut;
    renderView(false);
  }

  const ctx = { services, wedding, app, modal, confirm, state, rerender: () => renderView(true), signOut: async () => {} };

  async function renderView(keepFocus) {
    if (!main) return;
    const route = current();
    const token = ++renderToken;
    document.title = `${route.label} · Área dos noivos`;
    const navLabel = qs('[data-admin-nav-label]', root);
    if (navLabel) navLabel.textContent = route.label;
    root.querySelectorAll('[data-route]').forEach((a) => {
      if (a.getAttribute('data-route') === route.path) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    // Preserva o foco/cursor do campo de busca entre re-renderizações.
    const active = /** @type {HTMLInputElement|null} */ (keepFocus && main.contains(document.activeElement) ? document.activeElement : null);
    const activeLabel = active?.getAttribute('aria-label');
    const caret = active && 'selectionStart' in active ? active.selectionStart : null;
    try {
      const view = await route.view(ctx);
      if (token !== renderToken) return;
      main.replaceChildren(view);
      if (activeLabel) {
        const again = /** @type {HTMLInputElement|null} */ (main.querySelector(`[aria-label="${CSS.escape(activeLabel)}"]`));
        again?.focus();
        if (again && caret != null && 'setSelectionRange' in again && again.type === 'search') again.setSelectionRange(caret, caret);
      } else if (!keepFocus) {
        qs('.view-title', main)?.focus({ preventScroll: true });
      }
    } catch (err) {
      if (!main || token !== renderToken) return;
      main.replaceChildren(h('div', { class: 'alert alert--error', role: 'alert' }, 'Não foi possível carregar esta seção. Confira sua conexão ou entre novamente.')); 
    }
  }

  // Re-renderiza quando qualquer coleção muda (debounce para lotes de alterações).
  let pending = 0;
  const schedule = () => { clearTimeout(pending); pending = window.setTimeout(() => { if (!modal.isOpen) renderView(true); }, 60); };
  ['rsvps', 'guests', 'gifts', 'selections'].forEach((k) => services[k].subscribe(schedule));
  if (services.mode === 'remote') setInterval(() => { if (services.auth.getSession() && !modal.isOpen && document.visibilityState === 'visible' && !main?.contains(document.activeElement)) renderView(true); }, 30000);
  modal.onClose = () => renderView(true);
  window.addEventListener('hashchange', () => { if (services.auth.getSession()) renderView(false); });

  services.ready.catch(() => { /* catálogo indisponível: o painel funciona sem ele */ }).finally(() => {
    if (services.auth.getSession()) renderShell(); else renderLogin();
  });
}
