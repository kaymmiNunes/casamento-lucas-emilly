/** Ponto de entrada do painel dos noivos. */
import { wedding } from './config/wedding.config.js';
import { appConfig } from './config/app.config.js';
import { initClock } from './utils/clock.js';
import { prefersReducedMotion } from './utils/motion.js';
import { createServices } from './services/data-source.js';
import { startAdmin } from './modules/admin/admin-app.js';
import { renderGoogleAdmin } from './modules/google-forms/admin.js';
import { createV8Api, preview } from './modules/wedding-v8/api.js';
import { h } from './utils/dom.js';

document.documentElement.classList.toggle('motion', !prefersReducedMotion());
initClock({ allowOverride: appConfig.demo.enabled && appConfig.demo.allowClockOverride && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) });

const root = /** @type {HTMLElement} */ (document.getElementById('admin-root'));
const localPreview = preview(appConfig);
if (appConfig.publicForms === 'google' && !localPreview && new URLSearchParams(location.search).get('painel') !== 'supabase') {
  renderGoogleAdmin(root, appConfig.dataSource === 'remote');
} else if (localPreview || appConfig.dataSource === 'remote') {
  const services = createServices({ app: appConfig, wedding, basePath: '../', admin: true });
  services.v8 = createV8Api(appConfig, services, true);
  startAdmin({ root, services, wedding, app: appConfig });
} else {
  root.replaceChildren(h('main', { class: 'login', id: 'admin-main' },
    h('div', { class: 'login__card' }, h('span', { class: 'monogram', role: 'img', 'aria-label': 'Monograma Emilly e Lucas' }), h('h1', null, 'Área dos noivos'),
      h('p', { class: 'muted' }, 'O acesso ao painel está indisponível.'),
      h('a', { class: 'link', href: '../index.html' }, 'Voltar ao convite'))));
}
window.__appReady = true;
