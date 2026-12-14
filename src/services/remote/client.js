/** Cliente REST do Supabase, sem dependências de execução. */
export class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
export class RemoteClient {
  constructor(config, { admin = false, fetcher = globalThis.fetch.bind(globalThis), storage = globalThis.sessionStorage } = {}) {
    this.url = config.url.replace(/\/$/, ''); this.key = config.anonKey; this.admin = admin;
    this.fetcher = fetcher; this.storage = storage; this.session = null; this.refreshing = null;
    this.storageKey = `wedding-auth:${this.url}`;
    if (admin) { try { this.session = JSON.parse(storage?.getItem(this.storageKey) || 'null'); } catch {} }
  }
  save(session) { this.session = session; try { if (session) this.storage?.setItem(this.storageKey, JSON.stringify(session)); else this.storage?.removeItem(this.storageKey); } catch {} }
  /** @param {string} path @param {any} [options] */
  async raw(path, { method = 'GET', body, token, prefer } = {}) {
    const headers = { apikey: this.key, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    else if (this.key.startsWith('eyJ')) headers.Authorization = `Bearer ${this.key}`;
    if (prefer) headers.Prefer = prefer;
    const r = await this.fetcher(this.url + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    const data = await r.json().catch(() => null);
    if (!r.ok) throw new ApiError(r.status, data?.code ?? data?.error_code, data?.message ?? data?.msg ?? 'Serviço indisponível.');
    return data;
  }
  async signIn(email, password) {
    const s = await this.raw('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
    this.save({ ...s, expires_at: s.expires_at ?? Math.floor(Date.now()/1000) + s.expires_in });
  }
  async token() {
    if (!this.admin) return undefined;
    if (!this.session) throw new Error('Entre novamente para continuar.');
    if (this.session.expires_at > Date.now()/1000 + 60) return this.session.access_token;
    if (!this.refreshing) this.refreshing = this.raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: this.session.refresh_token } })
      .then(s => { this.save({ ...s, expires_at: s.expires_at ?? Math.floor(Date.now()/1000) + s.expires_in }); return s.access_token; })
      .catch(e => { this.save(null); throw e; }).finally(() => { this.refreshing = null; });
    return this.refreshing;
  }
  async rest(path, options = {}) { return this.raw('/rest/v1/' + path, { ...options, token: await this.token() }); }
  rpc(name, body) { return this.rest('rpc/' + name, { method: 'POST', body }); }
  async signOut() { try { if (this.session) await this.raw('/auth/v1/logout', { method: 'POST', token: await this.token() }); } finally { this.save(null); } }
}
export class SupabaseAuth {
  isSecure = true; mode = 'remote'; session = null;
  constructor(client) { this.client = client; }
  getSession() { return this.session; }
  async restore() {
    if (!this.client.session) return null;
    try {
      const user = this.client.session.user;
      const rows = await this.client.rest('admins?select=display_name&user_id=eq.' + encodeURIComponent(user.id));
      if (!rows?.length) throw new Error('Conta não autorizada.');
      return this.session = { user: { name: rows[0].display_name, email: user.email, role: 'owner' }, startedAt: new Date().toISOString() };
    } catch (e) { this.client.save(null); this.session = null; throw e; }
  }
  async signIn(email, password) { await this.client.signIn(email, password); return this.restore(); }
  async signOut() { try { await this.client.signOut(); } finally { this.session = null; } }
}
