/** Links públicos de resposta, nunca URLs de edição ou dados de convidados. */
export function formUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
    if (url.hostname === 'forms.gle' && /^\/[\w-]+\/?$/.test(url.pathname)) return url.href;
    if (url.hostname === 'docs.google.com' && /^\/forms\/(?:u\/\d+\/)?d\/(?:e\/)?[\w-]+\/viewform\/?$/.test(url.pathname)) return url.href;
  } catch {}
  return '';
}
export function sheetUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.hostname === 'docs.google.com' && !url.username && !url.password && !url.port && /^\/spreadsheets\/d\/[\w-]+\/edit\/?$/.test(url.pathname)) return url.href;
  } catch {}
  return '';
}
export async function loadForms(base = '') {
  const response = await fetch(`${base}data/google-forms.json`, { cache: 'no-cache' });
  if (!response.ok) throw new Error('Não foi possível carregar as informações.');
  const c = await response.json();
  return { individual: formUrl(c.rsvpIndividualUrl), family: formUrl(c.rsvpFamilyUrl), gift: formUrl(c.giftFormUrl), sheet: sheetUrl(c.spreadsheetUrl),
    giftUrls: c.giftUrls || {}, catalog: Array.isArray(c.catalog) ? c.catalog : [] };
}
