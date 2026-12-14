/**
 * Ponto de entrada do portal do convidado.
 * Responsabilidade única: compor os módulos na ordem certa.
 */
import { wedding } from './config/wedding.config.js';
import { appConfig } from './config/app.config.js';
import { h, icon, qs, qsa } from './utils/dom.js';
import { initClock } from './utils/clock.js';
import { prefersReducedMotion, performanceTier, monitorFrames } from './utils/motion.js';
import { createServices } from './services/data-source.js';
import { bindText, renderMonograms, renderCoupleNames, renderCouple, renderStory, renderEvents, renderGuides, splitWords } from './modules/content/content.js';
import { EnvelopeController } from './modules/envelope/envelope.js';
import { PetalField } from './modules/animations/petals.js';
import { initReveal, initFloralVisibility, initScrollLoop } from './modules/animations/scroll-effects.js';
import { initCountdown } from './modules/countdown/countdown.js';
import { initGallery } from './modules/gallery/gallery.js';
import { initCalendar } from './modules/calendar/calendar.js';
import { initNavigation } from './modules/navigation/navigation.js';
import { initRsvp } from './modules/rsvp/rsvp-form.js';
import { isRsvpOpen } from './modules/rsvp/rsvp-rules.js';
import { initGifts } from './modules/gifts/gift-list.js';
import { initGoogleForms } from './modules/google-forms/public.js';
import { createV8Api, preview } from './modules/wedding-v8/api.js';
import { initV8 } from './modules/wedding-v8/public.js';
import { AudioPlayer } from './modules/audio/audio-player.js';

const reduced = prefersReducedMotion();
const tier = performanceTier();
document.documentElement.classList.toggle('motion', !reduced);
document.documentElement.dataset.tier = tier;
initClock({ allowOverride: appConfig.demo.enabled && appConfig.demo.allowClockOverride && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) });

// --- Conteúdo -------------------------------------------------------------------
document.title = wedding.meta.title;
bindText(wedding);
renderMonograms(wedding);
renderCoupleNames(wedding);
renderCouple(wedding, qs('[data-couple]'));
renderStory(wedding, qs('[data-timeline]'));
renderEvents(wedding, qs('[data-events]'));
renderGuides(wedding, qs('[data-guides]'));
initGallery({ root: qs('[data-gallery]'), note: qs('[data-gallery-note]'), dialog: /** @type {any} */ (qs('[data-lightbox]')), gallery: wedding.gallery });
splitWords();

const hero = /** @type {HTMLElement} */ (qs('#inicio'));
qsa('.hero__card > *', hero).forEach((el, i) => el.style.setProperty('--i', String(i)));

// Local interaction is opt-in and never enabled on a hosted domain.
const localPreview = preview(appConfig);

// --- Dados ----------------------------------------------------------------------
const services = (localPreview || appConfig.dataSource === 'remote') ? createServices({ app: appConfig, wedding }) : null;

// --- Pétalas (densidade conforme o aparelho) -------------------------------
const base = appConfig.motion.petals[tier];
const fieldShare = { gate: 1, hero: 0.85, countdown: 0.3, thanks: 0.45 };
/** @type {Map<string, PetalField>} */
const petals = new Map();
if (!reduced) {
  qsa('[data-petals]').forEach((el, i) => {
    const name = el.dataset.petals ?? '';
    petals.set(name, new PetalField(el, { count: Math.round(base * (fieldShare[name] ?? 0.5)), seed: 11 + i * 7 }).start());
  });
  // Se o aparelho não sustentar a animação, reduz a densidade dinamicamente.
  monitorFrames({ thresholdMs: appConfig.motion.slowFrameMs, onSlow: () => petals.forEach((p) => p.reduce(0.5)) });
}

// --- Música ---------------------------------------------------------------------
const audio = new AudioPlayer({ root: qs('[data-music]'), music: wedding.music, allowLocalPreview: false }).init();

// --- Envelope -------------------------------------------------------------------
let revealed = false;
const nav = initNavigation({ nav: qs('#nav') });
const envelope = new EnvelopeController({
  gate: /** @type {HTMLElement} */ (qs('#gate')),
  site: /** @type {HTMLElement} */ (qs('#site')),
  hero,
  onOpenStart: () => audio.startFromGesture(),
  onRevealed: () => {
    petals.get('gate')?.destroy();
    petals.delete('gate');
    if (revealed) return;
    revealed = true;
    // Efeitos de rolagem só começam com o portal visível.
    if (!reduced) { initReveal(); initFloralVisibility(); }
    else qsa('[data-reveal]').forEach((el) => el.removeAttribute('data-reveal'));
    initScrollLoop({ enabled: !reduced, onScroll: (y, max) => nav.setProgress(y, max) });
  },
  onReset: () => {
    if (reduced) return;
    const gateField = qs('[data-petals="gate"]');
    if (gateField && !petals.has('gate')) petals.set('gate', new PetalField(gateField, { count: base, seed: 11 }).start());
  },
}).init();
qs('[data-reopen]')?.addEventListener('click', () => envelope.reopen());

// Âncora direta (ex.: link compartilhado para #rsvp): pula o envelope.
if (/^#[a-z][a-z0-9-]*$/i.test(location.hash) && location.hash !== '#inicio' && qs(location.hash) && !qs(location.hash).hidden) {
  const target = location.hash;
  envelope.skip(false);
  // Rolagem instantânea: com 'smooth' o formulário continuaria deslizando sob o dedo do convidado.
  requestAnimationFrame(() => qs(target)?.scrollIntoView({ behavior: 'instant', block: 'start' }));
}

// --- Funcionalidades ---------------------------------------------------------
initCountdown({ root: qs('[data-countdown]'), targetIso: wedding.ceremony.startsAt });
initCalendar(wedding);
if (appConfig.publicForms === 'native') {
  initV8({api:createV8Api(appConfig,services),wedding});
} else if (appConfig.publicForms === 'google' && !localPreview) {
  initGoogleForms({ rsvpRoot: qs('[data-rsvp-root]'), giftsRoot: qs('[data-gifts-root]'), deadline: qs('[data-rsvp-deadline]'), rules: wedding.rsvp });
} else if (services) {
  initRsvp({ root: qs('[data-rsvp-root]'), rules: wedding.rsvp, services, demo: localPreview });
  initGifts({ root: qs('[data-gifts-root]'), dialog: /** @type {any} */ (qs('[data-gift-dialog]')), services, demo: localPreview });
} else {
  const deadline = qs('[data-rsvp-deadline]');
  if (deadline) { deadline.textContent = wedding.rsvp.deadlineLabel; deadline.setAttribute('datetime', wedding.rsvp.deadlineDate); }
  const open = isRsvpOpen(Date.now(), wedding.rsvp.closesAt);
  qs('[data-rsvp-root]')?.replaceChildren(h('div', { class: 'success-card' },
    h('div', { class: 'success-card__seal' }, icon(open ? 'i-envelope' : 'i-clock')),
    h('h3', null, open ? 'Sua presença é muito especial' : 'Confirmações encerradas'),
    h('p', { class: 'muted' }, open ? 'Para confirmar sua presença, entre em contato diretamente com os noivos.' : 'O prazo de confirmação terminou. Em caso de dúvidas, fale diretamente com os noivos.')));
  qs('[data-gifts-root]')?.replaceChildren(h('div', { class: 'card form-card success-card' },
    h('div', { class: 'success-card__seal' }, icon('i-gift')),
    h('p', { class: 'muted' }, 'Caso deseje nos presentear, fale diretamente conosco.')));
}

window.__appReady = true;
