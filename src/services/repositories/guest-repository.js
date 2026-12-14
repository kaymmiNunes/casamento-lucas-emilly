/**
 * Convidados previstos (cadastro dos noivos): individuais ou famílias.
 * @module services/repositories/guest-repository
 */
import { Collection, ValidationError } from './collection.js';
import { cleanText, nameKey, splitNames, titleCaseName, isEmail, isPhoneBR } from '../../utils/text.js';

/**
 * @param {any} input
 * @returns {any}
 */
export function normalizeGuest(input) {
  /** @type {Record<string,string>} */
  const errors = {};
  const name = titleCaseName(input.name ?? '');
  if (name.length < 2) errors.name = 'Informe o nome do convidado ou da família.';
  const type = input.type === 'family' ? 'family' : 'individual';
  const members = type === 'family'
    ? (Array.isArray(input.members) ? input.members : splitNames(input.members, 30)).map(titleCaseName).filter(Boolean)
    : [];
  const seatsRaw = Number.parseInt(input.seats, 10);
  const seats = Number.isFinite(seatsRaw) ? seatsRaw : (type === 'family' ? Math.max(members.length, 1) : 1);
  if (seats < 1 || seats > 30) errors.seats = 'Quantidade de lugares entre 1 e 30.';
  const contact = cleanText(input.contact, { max: 120 });
  if (contact && !isEmail(contact) && !isPhoneBR(contact)) errors.contact = 'E-mail ou telefone inválido.';
  if (Object.keys(errors).length) throw new ValidationError('Verifique os campos destacados.', errors);
  return {
    name,
    nameKey: nameKey(name),
    type,
    members,
    memberKeys: members.map(nameKey),
    seats,
    contact: contact || null,
    notes: cleanText(input.notes, { max: 500, multiline: true }) || null,
  };
}

export class GuestRepository extends Collection {
  /** @param {import('../storage/local-store.js').LocalStore} store */
  constructor(store) { super(store, 'guests'); }

  async create(input) {
    const value = normalizeGuest(input);
    if ((await this.list()).some((g) => g.nameKey === value.nameKey)) {
      throw new ValidationError('Este convidado já está cadastrado.', { name: 'Nome já cadastrado.' });
    }
    return this.insert(value);
  }

  async edit(id, input) {
    const value = normalizeGuest(input);
    if ((await this.list()).some((g) => g.nameKey === value.nameKey && g.id !== id)) {
      throw new ValidationError('Outro convidado já usa este nome.', { name: 'Nome já cadastrado.' });
    }
    return this.update(id, value);
  }
}

/**
 * Relaciona convidados cadastrados às respostas recebidas.
 * Prioridade: vínculo explícito (rsvp.guestId) → nome do titular → nome de um familiar.
 * Heurística apenas DEMONSTRATIVA — a validação definitiva será definida pelos noivos.
 * @param {any[]} guests @param {any[]} rsvps
 * @returns {Map<string, any>} guestId -> rsvp
 */
export function matchGuestsToRsvps(guests, rsvps) {
  const result = new Map();
  const used = new Set();
  for (const r of rsvps) {
    if (r.guestId && guests.some((g) => g.id === r.guestId)) { result.set(r.guestId, r); used.add(r.id); }
  }
  for (const g of guests) {
    if (result.has(g.id)) continue;
    const r = rsvps.find((x) => !used.has(x.id) && !x.guestId
      && (x.nameKey === g.nameKey || g.memberKeys?.includes(x.nameKey) || x.members?.some((m) => nameKey(m) === g.nameKey)));
    if (r) { result.set(g.id, r); used.add(r.id); }
  }
  return result;
}
