import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRsvp, isRsvpOpen, daysUntilClose } from '../../src/modules/rsvp/rsvp-rules.js';
import { availability, filterGifts, heldByGift, assertCanHold, UnavailableError } from '../../src/modules/gifts/gift-rules.js';
import { countdownParts, countdownSentence } from '../../src/modules/countdown/countdown-math.js';

const rules = { maxFamilyMembers: 3 };
const base = { name: 'ana souza', attendance: 'yes', type: 'individual', consent: true };

test('RSVP: normaliza nome e calcula pessoas', () => {
  const r = validateRsvp(base, rules);
  assert.equal(r.ok, true);
  assert.equal(r.value.name, 'Ana Souza');
  assert.equal(r.value.nameKey, 'ana souza');
  assert.equal(r.value.partySize, 1);
});

test('RSVP: familiar exige ao menos um familiar e respeita o limite', () => {
  assert.ok(validateRsvp({ ...base, type: 'family', members: [] }, rules).errors.members);
  assert.ok(validateRsvp({ ...base, type: 'family', members: ['A1 x', 'B2 x', 'C3 x', 'D4 x'] }, rules).errors.members);
  const ok = validateRsvp({ ...base, type: 'family', members: ['joão', 'João', 'Ana Souza', 'maria'] }, rules);
  assert.deepEqual(ok.value.members, ['João', 'Maria']); // remove duplicados e o próprio titular
  assert.equal(ok.value.partySize, 3);
});

test('RSVP: ausência zera pessoas e ignora familiares', () => {
  const r = validateRsvp({ ...base, attendance: 'no', type: 'family', members: ['joão'] }, rules);
  assert.equal(r.value.partySize, 0);
  assert.deepEqual(r.value.members, []);
  assert.equal(r.value.type, 'individual');
});

test('RSVP: validações de consentimento, contato, honeypot e nome', () => {
  assert.ok(validateRsvp({ ...base, consent: false }, rules).errors.consent);
  assert.ok(validateRsvp({ ...base, contact: 'abc' }, rules).errors.contact);
  assert.equal(validateRsvp({ ...base, contact: '(83) 99999-0000' }, rules).ok, true);
  assert.equal(validateRsvp({ ...base, contact: 'a@b.com.br' }, rules).ok, true);
  assert.ok(validateRsvp({ ...base, website: 'spam' }, rules).errors.form);
  assert.ok(validateRsvp({ ...base, name: 'ab' }, rules).errors.name);
  assert.ok(validateRsvp({ ...base, attendance: 'talvez' }, rules).errors.attendance);
});

test('RSVP: prazo encerra exatamente à 00h de 05/02/2027 (Brasília)', () => {
  const closes = '2027-02-05T00:00:00-03:00';
  assert.equal(isRsvpOpen(Date.parse('2027-02-04T23:59:59-03:00'), closes), true);
  assert.equal(isRsvpOpen(Date.parse('2027-02-05T00:00:00-03:00'), closes), false);
  assert.equal(daysUntilClose(Date.parse('2027-02-04T12:00:00-03:00'), closes), 1);
  assert.equal(daysUntilClose(Date.parse('2027-03-01T12:00:00-03:00'), closes), 0);
});

const gifts = [
  { id: 'a', name: 'Jogo de taças', type: 'physical', price: 159.9, quantity: 2, active: true, order: 2, category: 'Mesa' },
  { id: 'b', name: 'Cota lua de mel', type: 'symbolic', price: 200, quantity: null, active: true, order: 1, category: 'Viagem' },
  { id: 'c', name: 'Cafeteira', type: 'physical', price: 329, quantity: 1, active: true, order: 3 },
  { id: 'd', name: 'Oculto', type: 'physical', price: 10, quantity: 1, active: false, order: 4 },
];

test('Presentes: disponibilidade e estados', () => {
  const held = heldByGift([
    { id: '1', giftId: 'a', quantity: 1, status: 'reserved', amount: 0 },
    { id: '2', giftId: 'c', quantity: 1, status: 'cancelled', amount: 0 },
    { id: '3', giftId: 'c', quantity: 1, status: 'reserved', amount: 0 },
  ]);
  assert.equal(availability(gifts[0], held).state, 'few');
  assert.equal(availability(gifts[1], held).remaining, null);
  assert.equal(availability(gifts[2], held).state, 'unavailable');
  assert.equal(availability(gifts[3], held).state, 'inactive');
  assert.throws(() => assertCanHold(gifts[0], held, 2), UnavailableError);
  assert.doesNotThrow(() => assertCanHold(gifts[0], held, 1));
  assert.throws(() => assertCanHold(gifts[2], held, 1), UnavailableError);
});

test('Presentes: busca sem acentos, filtro por tipo, ordenação e somente disponíveis', () => {
  const held = heldByGift([{ id: '1', giftId: 'c', quantity: 1, status: 'reserved', amount: 0 }]);
  assert.deepEqual(filterGifts(gifts, held, { query: 'TACAS' }).map((g) => g.id), ['a']);
  assert.deepEqual(filterGifts(gifts, held, { type: 'symbolic' }).map((g) => g.id), ['b']);
  assert.deepEqual(filterGifts(gifts, held, { sort: 'price-desc' }).map((g) => g.id), ['c', 'b', 'a']);
  assert.deepEqual(filterGifts(gifts, held, { onlyAvailable: true }).map((g) => g.id), ['b', 'a']);
});

test('Contagem regressiva: partes e frases', () => {
  const t = Date.parse('2027-05-01T16:30:00-03:00');
  const p = countdownParts(t, t - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000);
  assert.deepEqual([p.phase, p.days, p.hours, p.minutes, p.seconds], ['before', 2, 3, 4, 5]);
  assert.equal(countdownSentence(p), 'Faltam 2 dias, 3 horas e 4 minutos para o casamento.');
  assert.equal(countdownParts(t, t + 60_000).phase, 'today');
  assert.equal(countdownParts(t, t + 86_400_000).phase, 'after');
  assert.equal(countdownSentence(countdownParts(t, t - 60_000)), 'Faltam 1 minuto para o casamento.');
});
