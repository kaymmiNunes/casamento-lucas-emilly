/**
 * Regras de negócio da confirmação de presença (puras, sem DOM).
 * As mesmas validações devem ser repetidas no servidor (Edge Function/RLS).
 * @module modules/rsvp/rsvp-rules
 */
import { cleanText, nameKey, titleCaseName, isEmail, isPhoneBR, splitNames } from '../../utils/text.js';

export const ATTENDANCE = Object.freeze({ yes: 'Confirmado', no: 'Ausente' });
export const RSVP_TYPE = Object.freeze({ individual: 'Individual', family: 'Familiar' });

/**
 * Prazo encerra ao final do dia informado (horário de Brasília).
 * @param {number} nowMs @param {string} closesAtIso
 */
export const isRsvpOpen = (nowMs, closesAtIso) => nowMs < Date.parse(closesAtIso);

/** Dias inteiros restantes até o encerramento (0 quando encerrado). */
export function daysUntilClose(nowMs, closesAtIso) {
  const diff = Date.parse(closesAtIso) - nowMs;
  return diff <= 0 ? 0 : Math.ceil(diff / 86_400_000);
}

/**
 * @typedef {{
 *   name: string, attendance: 'yes'|'no', type: 'individual'|'family',
 *   members?: string[]|string, contact?: string, message?: string,
 *   consent?: boolean, website?: string
 * }} RsvpInput
 */

/**
 * Valida e normaliza a resposta.
 * @param {RsvpInput} input
 * @param {{ maxFamilyMembers: number }} rules
 * @returns {{ ok: true, value: any } | { ok: false, errors: Record<string,string> }}
 */
export function validateRsvp(input, { maxFamilyMembers }) {
  /** @type {Record<string,string>} */
  const errors = {};

  // Campo-armadilha anti-spam: humanos não preenchem.
  if (cleanText(input.website)) errors.form = 'Não foi possível enviar. Recarregue a página e tente novamente.';

  const name = titleCaseName(input.name ?? '');
  if (name.length < 3) errors.name = 'Informe seu nome completo.';
  else if (!/[a-zA-ZÀ-ÿ]/.test(name)) errors.name = 'O nome deve conter letras.';

  if (input.attendance !== 'yes' && input.attendance !== 'no') errors.attendance = 'Escolha se poderá comparecer.';
  const type = input.type === 'family' ? 'family' : 'individual';

  const members = (Array.isArray(input.members) ? input.members : splitNames(input.members))
    .map((m) => titleCaseName(m))
    .filter((m) => m.length >= 2 && nameKey(m) !== nameKey(name));
  const uniqueMembers = [...new Map(members.map((m) => [nameKey(m), m])).values()];

  if (type === 'family' && input.attendance === 'yes') {
    if (uniqueMembers.length === 0) errors.members = 'Adicione o nome de ao menos um familiar.';
    if (uniqueMembers.length > maxFamilyMembers) errors.members = `Limite de ${maxFamilyMembers} familiares por confirmação.`;
  }

  const contact = cleanText(input.contact, { max: 120 });
  if (contact && !isEmail(contact) && !isPhoneBR(contact)) errors.contact = 'Informe um e-mail ou telefone com DDD válido.';

  const message = cleanText(input.message, { max: 500, multiline: true });

  if (!input.consent) errors.consent = 'É necessário autorizar o uso dos dados para a organização do casamento.';

  if (Object.keys(errors).length) return { ok: false, errors };

  const going = input.attendance === 'yes';
  const finalMembers = type === 'family' && going ? uniqueMembers : [];
  return {
    ok: true,
    value: {
      name,
      nameKey: nameKey(name),
      attendance: input.attendance,
      type: going ? type : 'individual',
      members: finalMembers,
      partySize: going ? 1 + finalMembers.length : 0,
      contact: contact || null,
      message: message || null,
      consentAt: new Date().toISOString(),
    },
  };
}
