import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStorage } from './helpers.mjs';
import { LocalStore } from '../../src/services/storage/local-store.js';
import { RsvpRepository, DuplicateRsvpError } from '../../src/services/repositories/rsvp-repository.js';
import { GuestRepository, matchGuestsToRsvps } from '../../src/services/repositories/guest-repository.js';
import { GiftRepository, SelectionRepository, normalizeGift } from '../../src/services/repositories/gift-repository.js';
import { ValidationError } from '../../src/services/repositories/collection.js';
import { UnavailableError } from '../../src/modules/gifts/gift-rules.js';
import { migrateLegacyV4 } from '../../src/services/migrations.js';
import { validateRsvp } from '../../src/modules/rsvp/rsvp-rules.js';
import { validateBackup } from '../../src/modules/admin/views/settings.js';

const newStore = (storage = new MemoryStorage()) => new LocalStore({ namespace: 't', schemaVersion: 1, storage });
const rsvp = (name, extra = {}) => validateRsvp({ name, attendance: 'yes', type: 'individual', consent: true, ...extra }, { maxFamilyMembers: 5 }).value;

test('LocalStore: namespace, leitura tolerante e fallback em memória', () => {
  const storage = new MemoryStorage();
  const s = newStore(storage);
  s.write('k', { a: 1 });
  assert.equal(storage.getItem('t:v1:k'), '{"a":1}');
  storage.setItem('t:v1:bad', '{quebrado');
  assert.deepEqual(s.read('bad', []), []);
  assert.deepEqual(s.keys().sort(), ['bad', 'k']);
  const mem = new LocalStore({ namespace: 't', schemaVersion: 1, storage: null });
  mem.write('x', 1);
  assert.equal(mem.read('x', 0), 1);
  assert.equal(mem.persistent, false);
});

test('RSVP: impede duplicidade por nome normalizado e permite atualizar', async () => {
  const repo = new RsvpRepository(newStore());
  const first = await repo.create(rsvp('Ana Souza'));
  await assert.rejects(repo.create(rsvp('  ANA   souza ')), DuplicateRsvpError);
  const updated = await repo.replace(first.id, rsvp('Ana Souza', { attendance: 'no' }));
  assert.equal(updated.attendance, 'no');
  assert.equal(updated.createdAt, first.createdAt);
  assert.equal((await repo.list()).length, 1);
});

test('Convidados: normalização, duplicidade e vínculo com respostas', async () => {
  const guests = new GuestRepository(newStore());
  const fam = await guests.create({ name: 'família souza', type: 'family', members: 'Ana Souza\nJoão Souza', seats: '3' });
  await guests.create({ name: 'Carla Lima', type: 'individual' });
  await assert.rejects(guests.create({ name: 'Família Souza' }), ValidationError);
  await assert.rejects(guests.create({ name: 'X Y', contact: 'inválido' }), ValidationError);
  assert.deepEqual(fam.members, ['Ana Souza', 'João Souza']);
  const rsvps = [{ id: 'r1', nameKey: 'joao souza', members: [], guestId: null }, { id: 'r2', nameKey: 'outra pessoa', members: [], guestId: null }];
  const m = matchGuestsToRsvps(await guests.list(), rsvps);
  assert.equal(m.get(fam.id)?.id, 'r1');
  assert.equal(m.size, 1);
});

test('Presentes: reserva respeita estoque; contribuição nunca é marcada como paga', async () => {
  const store = newStore();
  const gifts = new GiftRepository(store);
  const sel = new SelectionRepository(store, gifts);
  await gifts.seedIfNeeded(async () => [
    { id: 'p', type: 'physical', name: 'Jarra', price: '99,90', quantity: 1 },
    { id: 's', type: 'symbolic', name: 'Cota', price: 50, quantity: 3 },
  ]);
  assert.equal(await gifts.seedIfNeeded(async () => { throw new Error('não deve recarregar'); }), false);

  const r1 = await sel.select({ giftId: 'p', guestName: 'Ana Souza' });
  assert.equal(r1.status, 'reserved');
  assert.equal(r1.amount, 99.9);
  await assert.rejects(sel.select({ giftId: 'p', guestName: 'João Lima' }), UnavailableError);
  await sel.cancel(r1.id);
  await assert.doesNotReject(sel.select({ giftId: 'p', guestName: 'João Lima' }));

  const c = await sel.select({ giftId: 's', guestName: 'Ana Souza', quantity: 2, message: 'Parabéns' });
  assert.equal(c.kind, 'contribution');
  assert.equal(c.status, 'pending_payment');
  assert.equal(c.amount, 100);
  await assert.rejects(sel.select({ giftId: 's', guestName: 'Bia Melo', quantity: 2 }), UnavailableError);
  await assert.rejects(sel.select({ giftId: 's', guestName: 'ab' }), ValidationError);
});

test('Presentes: validação do cadastro (valor, quantidade, imagem segura)', () => {
  assert.throws(() => normalizeGift({ name: 'X', price: 0 }), ValidationError);
  assert.throws(() => normalizeGift({ name: 'Ok', price: 10, image: 'javascript:alert(1)' }), ValidationError);
  assert.equal(normalizeGift({ name: 'Ok', price: '10', type: 'physical' }).quantity, 1);
  assert.equal(normalizeGift({ name: 'Ok', price: '10', type: 'symbolic', quantity: '' }).quantity, null);
  assert.equal(normalizeGift({ name: 'Ok', price: 10, icon: '"><img>' }).icon, 'i-gift');
});

test('Migração da v4: importa uma única vez, sem duplicar', () => {
  const storage = new MemoryStorage();
  storage.setItem('weddingDemo:rsvp', JSON.stringify([
    { name: 'ana souza', status: 'Confirmado', group: 'Familiar', family: 'João, Maria', message: 'oi' },
    { name: 'Ana Souza', status: 'Ausente', group: 'Individual' },
  ]));
  storage.setItem('weddingDemo:gifts', JSON.stringify([{ name: 'Bia', gift: 'Lua de mel', price: 200 }]));
  const store = newStore(storage);
  assert.deepEqual(migrateLegacyV4(store), { rsvps: 1, selections: 1 });
  assert.deepEqual(migrateLegacyV4(store), { rsvps: 0, selections: 0 });
  const [r] = store.read('rsvps', []);
  assert.equal(r.partySize, 3);
  assert.equal(r.source, 'legado-v4');
});

test('Backup: rejeita estruturas inválidas', () => {
  assert.ok(validateBackup(null));
  assert.ok(validateBackup({ app: 'outro', data: {} }));
  assert.ok(validateBackup({ app: 'convite-casamento', data: { rsvps: [], guests: [], gifts: [], selections: [{ semId: 1 }] } }));
  assert.equal(validateBackup({ app: 'convite-casamento', data: { rsvps: [], guests: [], gifts: [], selections: [] } }), null);
});
