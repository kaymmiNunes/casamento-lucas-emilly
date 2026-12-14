/**
 * Confirmações de presença.
 * Regra de integridade: um nome (normalizado) = uma confirmação. No backend,
 * isto vira uma restrição UNIQUE + validação na Edge Function.
 * @module services/repositories/rsvp-repository
 */
import { Collection, ValidationError } from './collection.js';
import { nameKey } from '../../utils/text.js';

export class DuplicateRsvpError extends ValidationError {
  /** @param {any} existing */
  constructor(existing) {
    super('Já existe uma confirmação com este nome.', { name: 'Já existe uma confirmação com este nome.' });
    this.name = 'DuplicateRsvpError';
    this.existing = existing;
  }
}

export class RsvpRepository extends Collection {
  /** @param {import('../storage/local-store.js').LocalStore} store */
  constructor(store) { super(store, 'rsvps'); }

  /** @param {string} name */
  async findByName(name) {
    const key = nameKey(name);
    return (await this.list()).find((r) => r.nameKey === key) ?? null;
  }

  /**
   * Cria uma nova resposta, impedindo duplicidade por nome.
   * @param {any} value resultado normalizado de validateRsvp
   */
  async create(value) {
    const existing = await this.findByName(value.name);
    if (existing) throw new DuplicateRsvpError(existing);
    return this.insert({ ...value, guestId: null, source: 'site' });
  }

  /** Atualiza uma resposta existente (o convidado mudou de ideia). */
  async replace(id, value) {
    const clash = await this.findByName(value.name);
    if (clash && clash.id !== id) throw new DuplicateRsvpError(clash);
    return this.update(id, value);
  }
}
