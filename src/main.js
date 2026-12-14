/**
 * Ponto de entrada do portal do convidado.
 * Responsabilidade única: compor os módulos na ordem certa.
 */
import { wedding } from './config/wedding.config.js';
import { appConfig } from './config/app.config.js';
import { h, icon, qs, qsa } from './utils/dom.js';
import { initClock } from './utils/clock.js';
import { prefersReducedMotion, performanceTier, monitorFrames, useLightEnvelope } from './utils/motion.js';
import { createServices } from './services/data-source.js';
import { bindText, renderMonograms, renderCoupleNames, renderCouple, renderStory, renderEvents, splitWords } from './modules/content/content.js';
import { EnvelopeController } from './modules/envelope/envelope.js';
import { PetalField } from './modules/animations/petals.js';
import { initReveal, initFloralVisibility, initScrollLoop } from './modules/animations/scroll-effects.js';
import { initCountdown } from './modules/countdown/countdown.js';
import { initGallery } from './modules/gallery/gallery.js';
import { initCalendar } from './modules/calendar/calendar.js';
import { initNavigation } from './modules/navigation/navigation.js';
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
initGallery({ root: qs('[data-gallery]'), note: qs('[data-gallery-note]'), dialog: /** @type {any} */ (qs('[data-lightbox]')), gallery: wedding.gallery });
splitWords();

const hero = /** @type {HTMLElement} */ (qs('#inicio'));
qsa('.hero__card > *', hero).forEach((el, i) => el.style.setProperty('--i', String(i)));

// Local interaction is opt-in and never enabled on a hosted domain.
const localPreview = preview(appConfig);

// --- Dados ----------------------------------------------------------------------
const services = localPreview ? createServices({ app: appConfig, wedding }) : null;

// --- Pétalas (densidade conforme o aparelho) -------------------------------
const lightEnvelope = useLightEnvelope();
const base = lightEnvelope ? Math.min(8, appConfig.motion.petals[tier]) : appConfig.motion.petals[tier];
const fieldShare = { gate: 1, global: 0.85, countdown: 0.7, thanks: 0.85 };
/** @type {Map<string, PetalField>} */
const petals = new Map();
function startPetals(gateOnly) {
  if (reduced || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;
  qsa('[data-petals]').forEach((el, i) => {
    const name = el.dataset.petals ?? '';
    if ((name === 'gate') !== gateOnly || petals.has(name)) return;
    petals.set(name, new PetalField(el, { count: Math.round(base * (fieldShare[name] ?? 0.5)), seed: 11 + i * 7 }).start());
  });
}
startPetals(true);

// --- Música ---------------------------------------------------------------------
const audio = new AudioPlayer({ root: qs('[data-music]'), music: wedding.music, allowLocalPreview: false }).init();

// --- Envelope -------------------------------------------------------------------
let revealed = false;
const nav = initNavigation({ nav: qs('#nav') });
const envelope = new EnvelopeController({
  gate: /** @type {HTMLElement} */ (qs('#gate')),
  site: /** @type {HTMLElement} */ (qs('#site')),
  hero,
  onOpenStart: () => {
    if (lightEnvelope) { petals.get('gate')?.destroy(); petals.delete('gate'); }
    audio.startFromGesture();
  },
  onRevealed: () => {
    petals.get('gate')?.destroy();
    petals.delete('gate');
    if (revealed) return;
    revealed = true;
    startPetals(false);
    if (!reduced) monitorFrames({ thresholdMs: appConfig.motion.slowFrameMs, onSlow: () => petals.forEach(p => p.reduce(0.5)) });
    // Efeitos de rolagem só começam com o portal visível.
    if (!reduced) { initReveal(); initFloralVisibility(); }
    else qsa('[data-reveal]').forEach((el) => el.removeAttribute('data-reveal'));
    const globalField = qs('[data-petals="global"]');
    const darkSections = { countdown: qs('#contagem'), thanks: qs('#agradecimento') };
    initScrollLoop({ enabled: !reduced, onScroll: (y, max) => {
      nav.setProgress(y, max);
      // Recorta as pétalas vinho em cada seção escura, mesmo quando duas bordas estão visíveis.
      if (!globalField || reduced) return;
      const clamp = (n) => Math.max(0, Math.min(globalField.clientHeight, n));
      for (const [name, section] of Object.entries(darkSections)) {
        if (!section) continue;
        const rect = section.getBoundingClientRect();
        globalField.style.setProperty(`--${name}-start`, `${clamp(rect.top)}px`);
        globalField.style.setProperty(`--${name}-end`, `${clamp(rect.bottom)}px`);
      }
    } });
  },
  onReset: () => {
    startPetals(true);
  },
}).init();
qs('[data-reopen]')?.addEventListener('click', () => envelope.reopen());

// Compatibilidade com links compartilhados em versões anteriores.
if (location.hash === '#rsvp') history.replaceState(null, '', '#confirmacao');
// Âncora direta: pula o envelope.
if (/^#[a-z][a-z0-9-]*$/i.test(location.hash) && location.hash !== '#inicio' && qs(location.hash) && !qs(location.hash).hidden) {
  const target = location.hash;
  envelope.skip(false);
  // Rolagem instantânea: com 'smooth' o formulário continuaria deslizando sob o dedo do convidado.
  requestAnimationFrame(() => qs(target)?.scrollIntoView({ behavior: 'instant', block: 'start' }));
}

// --- Funcionalidades ---------------------------------------------------------
initCountdown({ root: qs('[data-countdown]'), targetIso: wedding.ceremony.startsAt });
initCalendar(wedding);
initV8({api:createV8Api(appConfig,services),wedding});
window.__appReady = true;
