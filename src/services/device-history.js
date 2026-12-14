/**
 * Histórico do convidado NESTE dispositivo (minhas escolhas, minha confirmação).
 * Não identifica a pessoa: guarda apenas os IDs dos registros criados aqui.
 * @module services/device-history
 */
export class DeviceHistory {
  /** @param {import('./storage/local-store.js').LocalStore} store */
  constructor(store) { this.store = store; }

  #read() { return this.store.read('device', { rsvpId: null, selectionIds: [] }); }
  #write(v) { this.store.write('device', v); }

  get rsvpId() { return this.#read().rsvpId; }
  set rsvpId(id) { this.#write({ ...this.#read(), rsvpId: id }); }

  get selectionIds() { return this.#read().selectionIds; }
  addSelection(id) {
    const cur = this.#read();
    this.#write({ ...cur, selectionIds: [...new Set([id, ...cur.selectionIds])].slice(0, 50) });
  }
  owns(selectionId) { return this.selectionIds.includes(selectionId); }
}
