/**
 * Regras da lista de presentes (puras, sem DOM).
 *
 * Dois fluxos distintos:
 *  - physical  → RESERVA de um presente físico (o convidado entrega o item).
 *  - symbolic  → CONTRIBUIÇÃO financeira simbólica (ex.: cota de lua de mel).
 *    Enquanto não houver forma de pagamento definida, apenas a INTENÇÃO é
 *    registrada — nenhuma transação é simulada como concluída.
 *
 * @module modules/gifts/gift-rules
 */
import { fold } from '../../utils/text.js';

export const GIFT_TYPE = Object.freeze({ physical: 'Presente físico', symbolic: 'Contribuição simbólica' });

/** Status de seleções que ocupam estoque. */
const HOLDING = new Set(['reserved', 'pending_payment', 'received_manual']);

/** Rótulos curtos para tabelas do painel. */
export const SELECTION_STATUS_SHORT = Object.freeze({
  reserved: 'Reservado',
  pending_payment: 'Intenção · sem pagamento',
  received_manual: 'Recebido',
  cancelled: 'Cancelado',
});

export const SELECTION_STATUS = Object.freeze({
  reserved: 'Reservado',
  pending_payment: 'Intenção registrada · pagamento pendente',
  received_manual: 'Recebido (confirmado manualmente)',
  cancelled: 'Cancelado',
});

/**
 * @typedef {{ id:string, name:string, description?:string, type:'physical'|'symbolic', category?:string,
 *   price:number, quantity:number|null, image?:string|null, icon?:string, active:boolean, order?:number }} Gift
 * @typedef {{ id:string, giftId:string|null, quantity:number, status:string, amount:number }} Selection
 */

/**
 * Unidades já comprometidas por gift.
 * @param {Selection[]} selections
 */
export function heldByGift(selections) {
  const map = new Map();
  for (const s of selections) {
    if (!s.giftId || !HOLDING.has(s.status)) continue;
    map.set(s.giftId, (map.get(s.giftId) ?? 0) + (s.quantity || 1));
  }
  return map;
}

/**
 * Disponibilidade de um presente.
 * @param {Gift} gift @param {Map<string,number>} held
 * @returns {{ remaining: number|null, state: 'available'|'few'|'unavailable'|'inactive', label: string }}
 */
export function availability(gift, held) {
  if (!gift.active) return { remaining: 0, state: 'inactive', label: 'Indisponível' };
  if (gift.quantity == null) return { remaining: null, state: 'available', label: 'Disponível' };
  const remaining = Math.max(0, gift.quantity - (held.get(gift.id) ?? 0));
  if (remaining === 0) return { remaining, state: 'unavailable', label: gift.type === 'physical' ? 'Já reservado' : 'Cotas esgotadas' };
  if (gift.quantity > 1 && remaining === 1) return { remaining, state: 'few', label: 'Última unidade' };
  return { remaining, state: 'available', label: gift.quantity > 1 ? `${remaining} de ${gift.quantity} disponíveis` : 'Disponível' };
}

/**
 * Filtra/ordena o catálogo para a vitrine.
 * @param {Gift[]} gifts
 * @param {Map<string,number>} held
 * @param {{ query?: string, type?: 'all'|'physical'|'symbolic', onlyAvailable?: boolean, sort?: 'featured'|'price-asc'|'price-desc' }} f
 */
export function filterGifts(gifts, held, { query = '', type = 'all', onlyAvailable = false, sort = 'featured' } = {}) {
  const q = fold(query);
  const list = gifts
    .filter((g) => g.active)
    .filter((g) => type === 'all' || g.type === type)
    .filter((g) => !q || fold(`${g.name} ${g.description ?? ''} ${g.category ?? ''}`).includes(q))
    .filter((g) => !onlyAvailable || availability(g, held).state !== 'unavailable');
  const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'pt-BR');
  if (sort === 'price-asc') return list.sort((a, b) => a.price - b.price || byOrder(a, b));
  if (sort === 'price-desc') return list.sort((a, b) => b.price - a.price || byOrder(a, b));
  return list.sort(byOrder);
}

export class UnavailableError extends Error { constructor(m = 'Este presente não está mais disponível.') { super(m); this.name = 'UnavailableError'; } }

/**
 * Verifica se é possível comprometer `quantity` unidades.
 * @param {Gift} gift @param {Map<string,number>} held @param {number} quantity
 */
export function assertCanHold(gift, held, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1) throw new UnavailableError('Quantidade inválida.');
  const { remaining, state } = availability(gift, held);
  if (state === 'inactive' || state === 'unavailable') throw new UnavailableError();
  if (remaining != null && quantity > remaining) throw new UnavailableError(`Restam apenas ${remaining} unidade(s).`);
}

/** Validação do valor de uma contribuição simbólica. */
export function validateContributionAmount(amount, { min = 1, max = 50_000 } = {}) {
  return Number.isFinite(amount) && amount >= min && amount <= max;
}
