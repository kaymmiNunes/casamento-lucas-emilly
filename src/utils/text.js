/** Normalização e validação de texto. @module utils/text */

// Caracteres de controle (exceto \n e \t) e marcas bidi usadas em ataques de spoofing.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‎‏‪-‮⁦-⁩]/g;

/**
 * Limpa texto livre digitado pelo usuário.
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [opts]
 */
export function cleanText(value, { max = 500, multiline = false } = {}) {
  let s = String(value ?? '').normalize('NFC').replace(CONTROL, '');
  s = multiline ? s.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
  return s.trim().slice(0, max);
}

/** Remove acentos e padroniza para comparação (busca, duplicidade). */
export function fold(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Chave para detectar nomes duplicados ("Ana  Souza" === "ana souza"). */
export const nameKey = (name) => fold(name);

/** Formata nome próprio com iniciais maiúsculas (mantém conectivos minúsculos). */
export function titleCaseName(name) {
  const small = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
  return cleanText(name, { max: 100 })
    .split(' ')
    .map((w, i) => (i > 0 && small.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

export const isEmail = (v) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(String(v));

/** Telefone brasileiro: 10 ou 11 dígitos, com ou sem +55. */
export function isPhoneBR(v) {
  const digits = String(v).replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  return /^\d{10,11}$/.test(digits);
}

/** Separa uma lista de nomes (um por linha ou separados por vírgula). */
export function splitNames(value, max = 20) {
  return String(value ?? '')
    .split(/[\n,;]+/)
    .map((n) => cleanText(n, { max: 100 }))
    .filter(Boolean)
    .slice(0, max);
}
