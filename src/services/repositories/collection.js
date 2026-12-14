/**
 * Coleção genérica persistida no LocalStore, com API assíncrona — a mesma
 * forma que um repositório remoto (API/Supabase) terá. Assim, trocar a fonte
 * de dados não exige mudanças nas telas.
 *
 * @module services/repositories/collection
 */
import { uid } from '../../utils/id.js';
import { clone } from '../../utils/object.js';

export class NotFoundError extends Error { constructor(m = 'Registro não encontrado.') { super(m); this.name = 'NotFoundError'; } }
export class ValidationError extends Error {
  /** @param {string} m @param {Record<string,string>} [fields] */
  constructor(m, fields = {}) { super(m); this.name = 'ValidationError'; this.fields = fields; }
}

/**
 * @template {{ id: string, createdAt: string, updatedAt: string }} T
 */
export class Collection {
  /**
   * @param {import('../storage/local-store.js').LocalStore} store
   * @param {string} key
   */
  constructor(store, key) {
    this.store = store;
    this.key = key;
    this.events = new EventTarget();
    store.onExternalChange((k) => { if (k === key) this.#emit('external'); });
  }

  /** @returns {T[]} */
  #all() { return this.store.read(this.key, []); }

  /** @param {T[]} items */
  #save(items, reason) { this.store.write(this.key, items); this.#emit(reason); }

  #emit(reason) { this.events.dispatchEvent(new CustomEvent('change', { detail: { reason } })); }

  /** @param {(detail:{reason:string})=>void} cb */
  subscribe(cb) {
    const handler = (e) => cb(/** @type {CustomEvent} */ (e).detail);
    this.events.addEventListener('change', handler);
    return () => this.events.removeEventListener('change', handler);
  }

  /** @returns {Promise<T[]>} */
  async list() { return clone(this.#all()); }

  /** @param {string} id @returns {Promise<T|null>} */
  async get(id) { return clone(this.#all().find((x) => x.id === id) ?? null); }

  /** @param {Omit<T,'id'|'createdAt'|'updatedAt'> & {id?:string}} data @returns {Promise<T>} */
  async insert(data) {
    const stamp = new Date().toISOString();
    const record = /** @type {T} */ ({ ...data, id: data.id ?? uid(), createdAt: stamp, updatedAt: stamp });
    this.#save([...this.#all(), record], 'insert');
    return clone(record);
  }

  /** @param {string} id @param {Partial<T>} patch @returns {Promise<T>} */
  async update(id, patch) {
    const items = this.#all();
    const i = items.findIndex((x) => x.id === id);
    if (i < 0) throw new NotFoundError();
    items[i] = { ...items[i], ...patch, id, createdAt: items[i].createdAt, updatedAt: new Date().toISOString() };
    this.#save(items, 'update');
    return clone(items[i]);
  }

  /** @param {string} id */
  async remove(id) {
    const items = this.#all();
    const next = items.filter((x) => x.id !== id);
    if (next.length === items.length) throw new NotFoundError();
    this.#save(next, 'remove');
  }

  /** Substitui todos os registros (importação/restauração). @param {T[]} items */
  async replaceAll(items) { this.#save(items, 'replace'); }

  /** Sem registros armazenados ainda? */
  isEmpty() { return this.#all().length === 0; }

  /** Já foi inicializada alguma vez (mesmo que vazia)? */
  isInitialized() { return this.store.read(this.key, null) !== null; }
}
