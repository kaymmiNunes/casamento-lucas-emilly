/**
 * Arquivo de calendário (.ics, RFC 5545) para "Adicionar à agenda".
 * Sem horário de término: o cliente não informou a duração da cerimônia.
 * @module utils/ics
 */

const fmt = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const escIcs = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Dobra linhas longas (máx. 75 octetos) conforme a RFC. */
function fold(line) {
  const out = [];
  let rest = line;
  while (rest.length > 74) { out.push(rest.slice(0, 74)); rest = ' ' + rest.slice(74); }
  out.push(rest);
  return out.join('\r\n');
}

/**
 * @param {{ uid: string, title: string, start: string, location: string, description?: string, url?: string }} ev
 */
export function buildIcs(ev) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Convite Tropical Elegante//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ev.uid}`,
    `DTSTAMP:${fmt(Date.now())}`,
    `DTSTART:${fmt(ev.start)}`,
    `SUMMARY:${escIcs(ev.title)}`,
    `LOCATION:${escIcs(ev.location)}`,
    ev.description ? `DESCRIPTION:${escIcs(ev.description)}` : null,
    ev.url ? `URL:${ev.url}` : null,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escIcs(ev.title)} — amanhã`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
  return lines.map(fold).join('\r\n') + '\r\n';
}
