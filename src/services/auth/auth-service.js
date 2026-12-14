/**
 * Autenticação do painel dos noivos.
 *
 * DemoAuthProvider: NÃO é segurança. Apenas separa a navegação da área
 * administrativa no protótipo. Não há senha embutida no código (isso daria uma
 * falsa sensação de proteção, já que todo o frontend é público).
 *
 * Produção: Supabase Auth (e-mail com link mágico ou senha + MFA) para as duas
 * contas dos noivos, com Row Level Security restringindo as tabelas a elas.
 *
 * @module services/auth/auth-service
 */

const SESSION_KEY = 'casamento:admin-session';

export class DemoAuthProvider {
  isSecure = false;
  mode = 'demo';

  /** @returns {{ user: { name: string, role: string }, startedAt: string } | null} */
  getSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null'); } catch { return null; }
  }

  async signInDemo() {
    const session = { user: { name: 'Noivos', role: 'owner' }, startedAt: new Date().toISOString() };
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* sessão só em memória */ }
    return session;
  }

  async signOut() { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* noop */ } }
}

