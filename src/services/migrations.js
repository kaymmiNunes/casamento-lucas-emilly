/**
 * Migração dos registros de teste da versão 4 (chaves "weddingDemo:*").
 * Não destrutiva: as chaves antigas são mantidas; só é executada uma vez.
 * @module services/migrations
 */
import { nameKey, titleCaseName, cleanText, splitNames } from '../utils/text.js';
import { uid } from '../utils/id.js';

/**
 * @param {import('./storage/local-store.js').LocalStore} store
 */
export function migrateLegacyV4(store) {
  if (!store.storage || /** @type {any} */ (store.read('meta', {})).migratedV4) return { rsvps: 0, selections: 0 };
  const readOld = (k) => { try { return JSON.parse(store.storage.getItem(`weddingDemo:${k}`) ?? '[]'); } catch { return []; } };
  const oldRsvp = readOld('rsvp');
  const oldGifts = readOld('gifts');
  const stamp = new Date().toISOString();

  const rsvps = store.read('rsvps', []);
  const keys = new Set(rsvps.map((r) => r.nameKey));
  let migratedR = 0;
  for (const r of Array.isArray(oldRsvp) ? oldRsvp : []) {
    const name = titleCaseName(r?.name ?? '');
    if (name.length < 3 || keys.has(nameKey(name))) continue;
    const attendance = r.status === 'Ausente' ? 'no' : 'yes';
    const family = r.group === 'Familiar';
    const members = family ? splitNames(r.family) : [];
    rsvps.push({
      id: uid(), name, nameKey: nameKey(name), attendance, type: family ? 'family' : 'individual', members,
      partySize: attendance === 'yes' ? 1 + members.length : 0, contact: null,
      message: cleanText(r.message, { max: 500, multiline: true }) || null,
      consentAt: null, guestId: null, source: 'legado-v4', createdAt: stamp, updatedAt: stamp,
    });
    keys.add(nameKey(name));
    migratedR++;
  }

  const selections = store.read('selections', []);
  let migratedS = 0;
  for (const g of Array.isArray(oldGifts) ? oldGifts : []) {
    if (!g?.name || !g?.gift) continue;
    selections.push({
      id: uid(), giftId: null, giftName: cleanText(g.gift, { max: 80 }), kind: 'legacy', quantity: 1,
      amount: Number(g.price) || 0, guestName: cleanText(g.name, { max: 100 }),
      message: cleanText(g.message, { max: 500, multiline: true }) || null,
      status: 'cancelled', paymentReference: null, legacy: true, createdAt: stamp, updatedAt: stamp,
    });
    migratedS++;
  }

  if (migratedR) store.write('rsvps', rsvps);
  if (migratedS) store.write('selections', selections);
  store.write('meta', { ...store.read('meta', {}), migratedV4: true });
  return { rsvps: migratedR, selections: migratedS };
}
