/**
 * Preferências de movimento e nível de desempenho do dispositivo.
 * @module utils/motion
 */

const reducedQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** Usuário pediu menos movimento? */
export const prefersReducedMotion = () => Boolean(reducedQuery?.matches);

/** @param {(reduced:boolean)=>void} cb */
export function onReducedMotionChange(cb) {
  reducedQuery?.addEventListener?.('change', (e) => cb(e.matches));
}

/**
 * Estima a capacidade do aparelho: 'high' | 'medium' | 'low'.
 * Heurística conservadora — a densidade ainda é ajustada em runtime pelo FrameMonitor.
 */
export function performanceTier() {
  const nav = /** @type {any} */ (globalThis.navigator ?? {});
  const conn = nav.connection;
  if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? '')) return 'low';
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const small = globalThis.innerWidth < 600;
  if (cores <= 2 || memory <= 2) return 'low';
  if (cores <= 4 || memory <= 4 || small) return 'medium';
  return 'high';
}

/**
 * Mede o tempo médio de quadro durante `sampleMs` e chama `onSlow` se o
 * dispositivo não sustentar a animação (ex.: < ~38 fps).
 * @param {{ sampleMs?: number, thresholdMs?: number, onSlow: () => void }} opts
 */
export function monitorFrames({ sampleMs = 2500, thresholdMs = 26, onSlow }) {
  let frames = 0;
  let start = 0;
  let raf = 0;
  const tick = (t) => {
    if (!start) start = t;
    else frames++;
    if (t - start < sampleMs) { raf = requestAnimationFrame(tick); return; }
    const avg = (t - start) / Math.max(frames, 1);
    if (avg > thresholdMs && document.visibilityState === 'visible') onSlow();
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/** Celulares, tablets com toque e dispositivos de baixa capacidade usam abertura leve. */
export function useLightEnvelope() {
  return performanceTier() === 'low' || globalThis.innerWidth <= 900 ||
    (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
}
