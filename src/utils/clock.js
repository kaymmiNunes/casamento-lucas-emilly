/**
 * Relógio da aplicação. Centraliza "agora" para permitir testes determinísticos
 * e, no modo demonstrativo, simular datas via ?agora=ISO (ex.: encerramento do RSVP).
 * @module utils/clock
 */

let offsetMs = 0;
let simulated = false;

/**
 * @param {{ allowOverride?: boolean, search?: string }} [opts]
 */
export function initClock({ allowOverride = false, search = globalThis.location?.search ?? '' } = {}) {
  if (!allowOverride) return;
  const value = new URLSearchParams(search).get('agora');
  if (!value) return;
  const t = Date.parse(value);
  if (Number.isFinite(t)) {
    offsetMs = t - Date.now();
    simulated = true;
  }
}

/** Timestamp atual (ms), considerando simulação. */
export const now = () => Date.now() + offsetMs;

/** Indica se a data está sendo simulada. */
export const isSimulated = () => simulated;

/** Apenas para testes. @param {number} ms */
export function setOffsetForTests(ms) { offsetMs = ms; simulated = ms !== 0; }
