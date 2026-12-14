/**
 * Composição da camada de dados (injeção de dependências simples).
 *
 * As telas recebem `services` e nunca acessam o localStorage diretamente.
 * Para migrar para o backend, implemente repositórios remotos com a mesma
 * interface (list/get/insert/update/remove/subscribe) e troque aqui.
 *
 * @module services/data-source
 */
import { LocalStore } from './storage/local-store.js';
import { RsvpRepository } from './repositories/rsvp-repository.js';
import { GuestRepository } from './repositories/guest-repository.js';
import { GiftRepository, SelectionRepository } from './repositories/gift-repository.js';
import { DeviceHistory } from './device-history.js';
import { DemoAuthProvider } from './auth/auth-service.js';
import { RemoteClient, SupabaseAuth } from './remote/client.js';
import { RemoteCollection, publicRepositories } from './remote/repositories.js';
import { PaymentService } from './payments/payment-service.js';

/**
 * @param {{ app: any, wedding: any, basePath?: string, storage?: Storage|null, admin?: boolean }} deps
 */
/** @returns {any} */
export function createServices({ app, wedding, basePath = '', storage = undefined, admin = false }) {
  if (app.dataSource === 'remote') {
    const store = new LocalStore({ namespace: app.storage.namespace + ':remote', schemaVersion: 1, storage });
    const device = new DeviceHistory(store);
    const client = new RemoteClient(app.remote, { admin });
    const payments = new PaymentService({ method: wedding.gifts.paymentMethod });
    if (!admin) return { mode:'remote', store, device, payments, ...publicRepositories(client, store, device), ready:Promise.resolve() };
    const auth = new SupabaseAuth(client);
    const collections = {};
    const notify = () => Object.values(collections).forEach(c => c.emit());
    for (const [key, table] of Object.entries({guests:'guests',rsvps:'rsvps',gifts:'gifts',selections:'gift_selections'})) collections[key] = new RemoteCollection(client, table, notify);
    return { mode:'remote', store, device, payments, auth, ...collections, ready:auth.restore().catch(()=>null) };
  }
  const store = new LocalStore({ namespace: app.storage.namespace, schemaVersion: app.storage.schemaVersion, storage });
  const gifts = new GiftRepository(store);
  const services = {
    mode: 'local',
    store,
    rsvps: new RsvpRepository(store),
    guests: new GuestRepository(store),
    gifts,
    selections: new SelectionRepository(store, gifts),
    device: new DeviceHistory(store),
    // Provedor exclusivamente local; o modo remoto utiliza SupabaseAuth.
    auth: new DemoAuthProvider(),
    payments: new PaymentService({ method: wedding.gifts.paymentMethod }),
  };

  const ready = (async () => {
    await gifts.seedIfNeeded(async () => {
      const res = await fetch(basePath + wedding.gifts.catalogUrl, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Catálogo indisponível (${res.status}).`);
      const json = await res.json();
      return Array.isArray(json.gifts) ? json.gifts : [];
    });
  })();

  return { ...services, ready };
}

/** @typedef {ReturnType<typeof createServices>} Services */
