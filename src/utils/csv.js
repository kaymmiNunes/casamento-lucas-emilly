/**
 * Geração de CSV compatível com Excel (pt-BR: separador ";" e BOM UTF-8),
 * com proteção contra injeção de fórmulas (CSV/Formula Injection).
 * @module utils/csv
 */

/** Neutraliza valores que o Excel interpretaria como fórmula. */
export function safeCell(value) {
  if (value == null) return '';
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return s;
}

/**
 * @param {Array<Record<string, any>>} rows
 * @param {Array<{ key: string, label: string, value?: (row:any)=>any }>} columns
 * @param {string} [sep]
 */
export function toCsv(rows, columns, sep = ';') {
  const quote = (v) => {
    const s = safeCell(v);
    return /["\n\r;,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => quote(c.label)).join(sep);
  const body = rows.map((r) => columns.map((c) => quote(c.value ? c.value(r) : r[c.key])).join(sep));
  return '﻿' + [header, ...body].join('\r\n');
}
