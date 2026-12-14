/**
 * Catálogo de presentes e seleções (reservas e intenções de contribuição).
 * @module services/repositories/gift-repository
 */
import { Collection, ValidationError } from './collection.js';
import { cleanText } from '../../utils/text.js';
import { parseMoney } from '../../utils/format.js';
import { assertCanHold, heldByGift, validateContributionAmount } from '../../modules/gifts/gift-rules.js';

const SAFE_IMAGE = /^(assets\/|\.\.\/assets\/|https:\/\/)[^\s"'<>]+$/i;

/** @param {any} input */
export function normalizeGift(input) {
  /** @type {Record<string,string>} */
  const errors = {};
  const name = cleanText(input.name, { max: 80 });
  if (name.length < 2) errors.name = 'Informe o nome do presente.';
  const type = input.type === 'symbolic' ? 'symbolic' : 'physical';
  const price = parseMoney(input.price);
  if (!Number.isFinite(price) || price <= 0 || price > 100_000) errors.price = 'Valor inválido.';
  let quantity = input.quantity === '' || input.quantity == null ? null : Number.parseInt(input.quantity, 10);
  if (type === 'physical' && quantity == null) quantity = 1;
  if (quantity != null && (!Number.isInteger(quantity) || quantity < 1 || quantity > 999)) errors.quantity = 'Quantidade entre 1 e 999.';
  const image = cleanText(input.image, { max: 300 });
  if (image && !SAFE_IMAGE.test(image)) errors.image = 'Use um caminho em assets/ ou um endereço https://.';
  if (Object.keys(errors).length) throw new ValidationError('Verifique os campos destacados.', errors);
  return {
    name,
    description: cleanText(input.description, { max: 240 }) || '',
    type,
    category: cleanText(input.category, { max: 40 }) || (type === 'physical' ? 'Casa' : 'Experiências'),
    price,
    quantity,
    image: image || null,
    icon: /^i-[a-z-]+$/.test(input.icon ?? '') ? input.icon : 'i-gift',
    active: input.active !== false && input.active !== 'false',
    order: Number.isFinite(Number(input.order)) ? Number(input.order) : 100,
  };
}

export class GiftRepository extends Collection {
  /** @param {import('../storage/local-store.js').LocalStore} store */
  constructor(store) { super(store, 'gifts'); }

  /** Carrega o catálogo demonstrativo na primeira execução. @param {()=>Promise<any[]>} loader */
  async seedIfNeeded(loader) {
    if (this.isInitialized()) return false;
    const items = await loader();
    await this.replaceAll(items.map((g, i) => ({ ...normalizeGift(g), id: g.id ?? `gift-${i + 1}`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })));
    return true;
  }

  async create(input) { return this.insert(normalizeGift(input)); }
  async edit(id, input) { return this.update(id, normalizeGift(input)); }
}

export class SelectionRepository extends Collection {
  /**
   * @param {import('../storage/local-store.js').LocalStore} store
   * @param {GiftRepository} gifts
   */
  constructor(store, gifts) { super(store, 'selections'); this.gifts = gifts; }

  async held() { return heldByGift(await this.list()); }

  /**
   * Reserva de presente físico ou intenção de contribuição.
   * No backend, esta operação deve ser uma RPC transacional (bloqueio de linha)
   * para evitar duas reservas simultâneas da última unidade.
   * @param {{ giftId: string, guestName: string, quantity?: number, amount?: number, message?: string }} input
   */
  async select(input) {
    const gift = await this.gifts.get(input.giftId);
    if (!gift) throw new ValidationError('Presente não encontrado.');
    const guestName = cleanText(input.guestName, { max: 100 });
    if (guestName.length < 3) throw new ValidationError('Informe seu nome.', { guestName: 'Informe seu nome.' });
    const quantity = Number.parseInt(String(input.quantity ?? 1), 10);
    assertCanHold(gift, await this.held(), quantity);

    const isContribution = gift.type === 'symbolic';
    const amount = isContribution ? Math.round(gift.price * quantity * 100) / 100 : gift.price * quantity;
    if (isContribution && !validateContributionAmount(amount)) throw new ValidationError('Valor de contribuição inválido.');

    return this.insert({
      giftId: gift.id,
      giftName: gift.name,
      kind: isContribution ? 'contribution' : 'reservation',
      quantity,
      amount,
      guestName,
      message: cleanText(input.message, { max: 500, multiline: true }) || null,
      status: isContribution ? 'pending_payment' : 'reserved',
      paymentReference: null,
    });
  }

  /** @param {string} id */
  async cancel(id) { return this.update(id, { status: 'cancelled' }); }

  /** Conciliação manual pelos noivos (ex.: conferiram um Pix no extrato). */
  async markReceived(id, received) { return this.update(id, { status: received ? 'received_manual' : 'pending_payment' }); }
}
