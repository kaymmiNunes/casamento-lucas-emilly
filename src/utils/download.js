/** Download de arquivos gerados no navegador. @module utils/download */

/**
 * @param {string} filename
 * @param {any} content  string | Uint8Array | Blob
 * @param {string} type
 */
export function downloadFile(filename, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  // Libera a memória depois que o navegador iniciar o download.
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Data compacta para nomes de arquivo: 2027-02-04_1530 */
export function fileStamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
}
