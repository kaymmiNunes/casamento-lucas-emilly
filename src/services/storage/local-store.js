/**
 * Armazenamento local com namespace, versão de esquema e fallback em memória.
 *
 * ATENÇÃO: localStorage NÃO é um mecanismo seguro. Qualquer pessoa com acesso
 * ao navegador pode ler e alterar estes dados. Ele existe apenas para o modo
 * demonstrativo; dados reais devem ficar no backend (ver docs/ARCHITECTURE.md).
 *
 * @module services/storage/local-store
 */

export class StorageError extends Error {
  constructor(message, cause) { super(message); this.name = 'StorageError'; this.cause = cause; }
}

function detectStorage() {
  try {
    const s = globalThis.localStorage;
    const probe = '__probe__';
    s.setItem(probe, probe);
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export class LocalStore {
  /**
   * @param {{ namespace: string, schemaVersion: number, storage?: Storage|null }} opts
   */
  constructor({ namespace, schemaVersion, storage }) {
    this.prefix = `${namespace}:v${schemaVersion}:`;
    this.storage = storage === undefined ? detectStorage() : storage;
    /** @type {Map<string,string>} */
    this.memory = new Map();
  }

  /** O armazenamento persistente está disponível? */
  get persistent() { return Boolean(this.storage); }

  /** @template T @param {string} key @param {T} fallback @returns {T} */
  read(key, fallback) {
    const raw = this.storage ? this.storage.getItem(this.prefix + key) : this.memory.get(key);
    if (raw == null) return fallback;
    try { return JSON.parse(raw); } catch { return fallback; }
  }

  /** @param {string} key @param {unknown} value */
  write(key, value) {
    const raw = JSON.stringify(value);
    if (!this.storage) { this.memory.set(key, raw); return; }
    try {
      this.storage.setItem(this.prefix + key, raw);
    } catch (err) {
      throw new StorageError('Não foi possível salvar neste navegador (armazenamento cheio ou bloqueado).', err);
    }
  }

  /** @param {string} key */
  remove(key) {
    if (this.storage) this.storage.removeItem(this.prefix + key);
    else this.memory.delete(key);
  }

  /** Chaves (sem prefixo) deste namespace. */
  keys() {
    if (!this.storage) return [...this.memory.keys()];
    const out = [];
    for (let i = 0; i < this.storage.length; i++) {
      const k = this.storage.key(i);
      if (k?.startsWith(this.prefix)) out.push(k.slice(this.prefix.length));
    }
    return out;
  }

  /** Remove todos os dados deste namespace. */
  clear() { this.keys().forEach((k) => this.remove(k)); }

  /**
   * Notifica alterações feitas em OUTRA aba (evento nativo "storage").
   * @param {(key:string)=>void} cb
   */
  onExternalChange(cb) {
    const handler = (e) => { if (e.key?.startsWith(this.prefix)) cb(e.key.slice(this.prefix.length)); };
    globalThis.addEventListener?.('storage', handler);
    return () => globalThis.removeEventListener?.('storage', handler);
  }
}
