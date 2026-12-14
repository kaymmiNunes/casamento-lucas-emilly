/**
 * Configuração técnica da aplicação (não contém dados do casamento).
 *
 * Nenhum segredo deve ser colocado aqui: tudo o que vai para o frontend é público.
 * O segredo de sincronização fica exclusivamente no ambiente do servidor.
 *
 * @module config/app
 */
import { backendConfig } from './backend.config.js';
import { deepFreeze } from '../utils/object.js';

export const appConfig = deepFreeze({
  version: '8.15.0',
  publicForms: 'native',
  googleEndpoint: '/api/casamento',


  /**
   * Google Sheets via Apps Script em produção; prévia local isolada.
   */
  dataSource: 'google',

  storage: {
    namespace: 'lucas-emilly-v85-preview',
    schemaVersion: 1,
  },

  /** Valores públicos do backend futuro (a anon key do Supabase é pública por design). */
  remote: backendConfig,

  demo: {
    enabled: false,
    label: '',
    showAdminLink: false,
    /**
     * Permite simular a data atual via ?agora=2027-02-05T00:00:00-03:00
     * (útil para testar o encerramento da confirmação). Desative em produção.
     */
    allowClockOverride: false,
  },

  motion: {
    petals: { high: 26, medium: 16, low: 8 },
    /** Se o tempo médio de quadro passar deste limite, a densidade de pétalas é reduzida. */
    slowFrameMs: 26,
  },
});
