/**
 * TESTE-GUARDA: garante que os dados oficiais fornecidos pelo cliente não
 * sejam alterados por engano. Se este teste falhar, confirme com os noivos.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { wedding } from '../../src/config/wedding.config.js';

test('cerimônia: data, horário, local e endereço oficiais', () => {
  assert.equal(wedding.ceremony.startsAt, '2027-05-01T16:30:00-03:00');
  assert.equal(wedding.ceremony.timeLabel, '16h30');
  assert.equal(wedding.ceremony.venue, 'Capela Nossa Senhora das Graças');
  assert.equal(wedding.ceremony.address, 'Rua Barão do Rio Branco');
  assert.equal(wedding.ceremony.city, 'Esperança – PB');
});

test('recepção: local, endereço e horário oficiais', () => {
  assert.equal(wedding.reception.venue, 'Privê');
  assert.equal(wedding.reception.address, 'Rua Juscelino Kubitschek, 143');
  assert.equal(wedding.reception.city, 'Campina Grande – PB');
  assert.equal(wedding.reception.timeLabel, 'Após a cerimônia');
  assert.equal(wedding.reception.mapsLink, 'https://maps.app.goo.gl/tJYtM8SdmN6jZVR76');
});

test('RSVP: prazo 04/02/2027 até o fim do dia (Brasília), 100 convidados', () => {
  assert.equal(wedding.rsvp.deadlineDate, '2027-02-04');
  assert.equal(wedding.rsvp.closesAt, '2027-02-05T00:00:00-03:00');
  assert.equal(wedding.rsvp.expectedGuests, 100);
});

test('versículo e música oficiais', () => {
  assert.equal(wedding.verse.text, 'Para que todos vejam, e saibam, e considerem, e juntamente entendam que a mão do Senhor fez isso, e o Santo de Israel o criou.');
  assert.equal(wedding.verse.reference, 'Isaías 41:20');
  assert.equal(wedding.music.title, "Can't Help Falling in Love");
  assert.equal(wedding.music.artist, 'Elvis Presley');
});

test('nomes oficiais dos noivos', () => {
  assert.deepEqual(wedding.couple.partners.map((p) => p.fullName), ['Lucas Diniz', 'Emilly Fernandes']);
  assert.deepEqual(wedding.couple.partners.map((p) => p.name), ['Lucas', 'Emilly']);
  assert.deepEqual(wedding.couple.monogramInitials, ['E', 'L']);
});

test('não inventa dados do casal ainda não fornecidos', () => {
  assert.deepEqual(wedding.gallery.photos, []);
  assert.ok(wedding.story.milestones.slice(0, 2).every(m => m.date === null));
  assert.ok(wedding.story.isPlaceholder);
});

test('HTML estático (prévia de links) coerente com a configuração', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const title = wedding.meta.title.replace('&', '&amp;');
  assert.ok(html.includes(`<title>${title}</title>`), 'atualize <title> em index.html');
  assert.ok(html.includes(`<meta property="og:title" content="${title}">`), 'atualize og:title em index.html');
});

test('configuração é imutável em tempo de execução', () => {
  assert.throws(() => { /** @type {any} */ (wedding.ceremony).venue = 'x'; }, TypeError);
});
