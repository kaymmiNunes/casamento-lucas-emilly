/**
 * Configuração técnica da aplicação (não contém dados do casamento).
 *
 * Nenhum segredo deve ser colocado aqui: tudo o que vai para o frontend é público.
 * Chaves administrativas (ex.: service_role do Supabase) ficam APENAS no servidor.
 *
 * @module config/app
 */
import { backendConfig } from './backend.config.js';
import { deepFreeze } from '../utils/object.js';

const remoteReady = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(backendConfig.url) && !!backendConfig.anonKey;
if (remoteReady && (backendConfig.anonKey.startsWith('sb_secret_') || (()=>{try{return JSON.parse(atob(backendConfig.anonKey.split('.')[1])).role==='service_role';}catch{return false;}})())) throw new Error('Use somente a chave pública do Supabase.');

export const appConfig = deepFreeze({
  version: '8.0.0',
  publicForms: 'native',
  checkoutEnabled: false, // habilitar somente após homologação das Edge Functions e aprovação dos valores.


  /**
   * 'local'  → protótipo: dados no localStorage deste navegador (demonstração).
   * 'remote' → backend real (Supabase). Requer configuração do projeto Supabase.
   */
  dataSource: remoteReady ? 'remote' : 'local',

  storage: {
    namespace: 'lucas-emilly-v8-preview',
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
     * (útil para testar o encerramento do RSVP). Desative em produção.
     */
    allowClockOverride: false,
  },

  motion: {
    petals: { high: 26, medium: 16, low: 8 },
    /** Se o tempo médio de quadro passar deste limite, a densidade de pétalas é reduzida. */
    slowFrameMs: 26,
  },
});
