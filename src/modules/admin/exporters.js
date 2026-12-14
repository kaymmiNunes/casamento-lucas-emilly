/**
 * Exportações do painel: Excel (.xlsx real) e CSV (compatível com Excel pt-BR).
 * @module modules/admin/exporters
 */
import { buildXlsx, XLSX_MIME } from '../../utils/xlsx.js';
import { toCsv } from '../../utils/csv.js';
import { downloadFile, fileStamp } from '../../utils/download.js';
import { formatDateTime } from '../../utils/format.js';
import { matchGuestsToRsvps } from '../../services/repositories/guest-repository.js';
import { SELECTION_STATUS } from '../gifts/gift-rules.js';

const attendanceLabel = (r) => (r ? (r.attendance === 'yes' ? 'Confirmado' : 'Ausente') : 'Pendente');
const typeLabel = (t) => (t === 'family' ? 'Familiar' : 'Individual');

/** Monta as abas da lista de convidados. */
export function guestWorkbookSheets({ guests, rsvps }) {
  const matches = matchGuestsToRsvps(guests, rsvps);
  const matchedRsvpIds = new Set([...matches.values()].map((r) => r.id));

  const guestSheet = {
    name: 'Convidados',
    columns: [
      { label: 'Convidado / Família', width: 32, value: (g) => g.name },
      { label: 'Tipo', width: 12, value: (g) => typeLabel(g.type) },
      { label: 'Integrantes', width: 40, value: (g) => g.members.join(', ') },
      { label: 'Lugares previstos', width: 16, type: 'number', value: (g) => g.seats },
      { label: 'Situação', width: 14, value: (g) => attendanceLabel(matches.get(g.id)) },
      { label: 'Pessoas confirmadas', width: 18, type: 'number', value: (g) => matches.get(g.id)?.partySize ?? 0 },
      { label: 'Contato', width: 24, value: (g) => g.contact ?? '' },
      { label: 'Observações', width: 30, value: (g) => g.notes ?? '' },
    ],
    rows: guests,
  };

  const rsvpSheet = {
    name: 'Confirmações',
    columns: [
      { label: 'Nome', width: 30, value: (r) => r.name },
      { label: 'Resposta', width: 12, value: (r) => attendanceLabel(r) },
      { label: 'Tipo', width: 12, value: (r) => typeLabel(r.type) },
      { label: 'Pessoas', width: 10, type: 'number', value: (r) => r.partySize },
      { label: 'Familiares', width: 40, value: (r) => (r.members ?? []).join(', ') },
      { label: 'Contato', width: 24, value: (r) => r.contact ?? '' },
      { label: 'Mensagem', width: 50, value: (r) => r.message ?? '' },
      { label: 'Vinculado ao cadastro', width: 20, value: (r) => (matchedRsvpIds.has(r.id) ? 'Sim' : 'Não') },
      { label: 'Atualizado em', width: 18, value: (r) => formatDateTime(r.updatedAt) },
    ],
    rows: rsvps,
  };

  // Uma linha por pessoa confirmada — útil para buffet, mesas e recepção.
  const people = rsvps.filter((r) => r.attendance === 'yes').flatMap((r) => [
    { name: r.name, role: 'Titular', of: r.name },
    ...(r.members ?? []).map((m) => ({ name: m, role: 'Familiar', of: r.name })),
  ]);
  const peopleSheet = {
    name: 'Pessoas confirmadas',
    columns: [
      { label: 'Nome', width: 32, value: (p) => p.name },
      { label: 'Papel', width: 12, value: (p) => p.role },
      { label: 'Confirmação de', width: 32, value: (p) => p.of },
    ],
    rows: people,
  };
  return [guestSheet, rsvpSheet, peopleSheet];
}

export function exportGuestsXlsx(data) {
  downloadFile(`convidados_${fileStamp()}.xlsx`, buildXlsx(guestWorkbookSheets(data)), XLSX_MIME);
}

export function exportGuestsCsv(data) {
  const [sheet] = guestWorkbookSheets(data);
  downloadFile(`convidados_${fileStamp()}.csv`, toCsv(sheet.rows, sheet.columns.map((c) => ({ key: c.label, label: c.label, value: c.value }))), 'text/csv;charset=utf-8');
}

export function exportRsvpsCsv({ rsvps, guests }) {
  const [, sheet] = guestWorkbookSheets({ guests, rsvps });
  downloadFile(`confirmacoes_${fileStamp()}.csv`, toCsv(sheet.rows, sheet.columns.map((c) => ({ key: c.label, label: c.label, value: c.value }))), 'text/csv;charset=utf-8');
}

export function exportFinanceXlsx({ selections }) {
  const sheet = {
    name: 'Presentes e contribuições',
    columns: [
      { label: 'Data', width: 18, value: (s) => formatDateTime(s.createdAt) },
      { label: 'Convidado', width: 28, value: (s) => s.guestName },
      { label: 'Presente', width: 28, value: (s) => s.giftName },
      { label: 'Tipo', width: 22, value: (s) => (s.kind === 'contribution' ? 'Contribuição simbólica' : s.kind === 'legacy' ? 'Registro legado (v4)' : 'Reserva de presente físico') },
      { label: 'Quantidade', width: 12, type: 'number', value: (s) => s.quantity },
      { label: 'Valor', width: 14, type: 'money', value: (s) => s.amount },
      { label: 'Situação', width: 36, value: (s) => SELECTION_STATUS[s.status] ?? s.status },
      { label: 'Mensagem', width: 50, value: (s) => s.message ?? '' },
    ],
    rows: selections,
  };
  downloadFile(`presentes_${fileStamp()}.xlsx`, buildXlsx([sheet]), XLSX_MIME);
}
