/** Formatação para pt-BR. @module utils/format */

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateTime = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo',
});
const dateOnly = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' });

/** @param {number} n */
export const money = (n) => currency.format(Number.isFinite(n) ? n : 0);

/** @param {string|number|Date} d */
export const formatDateTime = (d) => (d ? dateTime.format(new Date(d)) : '—');

/** @param {string|number|Date} d */
export const formatDate = (d) => (d ? dateOnly.format(new Date(d)) : '—');

/**
 * Pluralização simples.
 * @param {number} n @param {string} one @param {string} many
 */
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Converte "249,90" ou "249.90" em número. */
export function parseMoney(v) {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace(/[^\d,.-]/g, '');
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  const n = Number.parseFloat(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
