/**
 * Pagamentos — arquitetura preparada, integração AINDA NÃO DEFINIDA.
 *
 * O frontend nunca deve marcar um pagamento como concluído por conta própria.
 * Fluxo previsto (ver docs/ROADMAP.md):
 *   1. Frontend chama Edge Function `create-contribution` → cria a cobrança no
 *      provedor (ex.: Pix) usando credenciais guardadas apenas no servidor.
 *   2. Provedor confirma via webhook → Edge Function atualiza o status no banco.
 *   3. Frontend apenas lê o status.
 *
 * @module services/payments/payment-service
 */
export class PaymentService {
  /** @param {{ method: string|null }} opts */
  constructor({ method }) { this.method = method; }

  get isConfigured() { return false; }

  /** Texto honesto para a interface. */
  get statusMessage() {
    return 'Combine a forma de contribuição diretamente com os noivos. Nenhuma cobrança é feita neste site.';
  }

  async createCharge() {
    throw new Error('Pagamentos ainda não estão disponíveis.');
  }
}
