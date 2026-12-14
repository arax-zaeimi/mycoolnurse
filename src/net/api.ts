// Talking to the MyCoolNurse server: runtime config, sign-in, and API calls.
//
// config.json sits next to index.html and is written at deploy time from the Terraform
// outputs, so one build works in every environment. Locally, VITE_API_URL points at the
// development server (server/: npm start), which accepts a test sign-in instead of Cognito.

/** auth.inApp: sign in inside the app (email + password against Cognito's API). Off: Cognito's own sign-in page. */
export interface AppConfig { apiUrl: string; wsUrl?: string; auth?: { domain: string; clientId: string; region?: string; inApp?: boolean } | null; dev?: boolean }

let cfg: Promise<AppConfig | null> | null = null;
export function config(): Promise<AppConfig | null> {
  return (cfg ??= (async () => {
    const env = import.meta.env.VITE_API_URL as string | undefined;
    // The local server takes its live feed on the same port, at /ws.
    if (env) return { apiUrl: env.replace(/\/$/, ''), wsUrl: env.replace(/\/$/, '').replace(/^http/, 'ws') + '/ws', auth: null, dev: true };
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}config.json`, { cache: 'no-cache' });
      if (!r.ok) return null;
      const c = (await r.json()) as AppConfig;
      return c.apiUrl ? { ...c, apiUrl: c.apiUrl.replace(/\/$/, '') } : null;
    } catch { return null; }
  })());
}

// ── Sign-in: inside the app (auth.inApp), else Cognito's managed login
//    with the authorization-code + PKCE flow ──
interface Tokens { access: string; id: string; refresh?: string; exp: number }
const TK = 'mycoolnurse.auth';
const VK = 'mycoolnurse.pkce';

const b64url = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const readTokens = (): Tokens | null => { try { return JSON.parse(localStorage.getItem(TK) || 'null'); } catch { return null; } };
const writeTokens = (t: Tokens | null) => { try { t ? localStorage.setItem(TK, JSON.stringify(t)) : localStorage.removeItem(TK); } catch { /* private mode */ } };
const returnUrl = () => location.origin + location.pathname;

const regionOf = (a: NonNullable<AppConfig['auth']>) => a.region || /\.auth\.([a-z0-9-]+)\.amazoncognito\.com$/.exec(a.domain)?.[1] || '';
async function cognito(a: NonNullable<AppConfig['auth']>) {
  const m = await import('./cognito');
  m.useCognito(regionOf(a), a.clientId);
  return m;
}

function claims(jwt: string): Record<string, unknown> {
  try { return JSON.parse(decodeURIComponent(escape(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return {}; }
}

export interface Me { email: string; admin: boolean; sub: string }
export function me(): Me | null {
  const t = readTokens();
  if (!t) return null;
  if (t.access.startsWith('Dev ')) { const [sub, role] = t.access.slice(4).split(':'); return { sub, email: `${sub} (test)`, admin: role === 'admin' }; }
  const id = claims(t.id), ac = claims(t.access);
  return { sub: String(id.sub || ''), email: String(id.email || id['cognito:username'] || ''), admin: ((ac['cognito:groups'] as string[]) || []).includes('admin') };
}

export async function signIn() {
  const c = await config();
  if (!c) return;
  if (c.dev || !c.auth) {
    // Development server only: a pretend account.
    const name = prompt('Test sign-in name (add ":admin" for an admin):', 'sam');
    if (name) { writeTokens({ access: 'Dev ' + name.trim(), id: '', exp: Date.now() + 7 * 864e5 }); location.reload(); }
    return;
  }
  if (c.auth.inApp) {
    const [{ signInSheet }] = await Promise.all([import('../ui/signin'), cognito(c.auth)]);
    const t = await signInSheet();
    // Start again signed in: progress sync, co-op and the menus all pick up the account.
    if (t) { writeTokens(t); location.reload(); }
    return;
  }
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(12)));
  sessionStorage.setItem(VK, JSON.stringify({ verifier, state }));
  const q = new URLSearchParams({
    response_type: 'code', client_id: c.auth.clientId, redirect_uri: returnUrl(),
    scope: 'openid email profile', code_challenge: challenge, code_challenge_method: 'S256', state,
  });
  location.assign(`https://${c.auth.domain}/oauth2/authorize?${q}`);
}

export async function signOut() {
  const c = await config();
  const t = readTokens();
  writeTokens(null);
  if (c?.auth?.inApp && !c.dev) { if (t?.refresh) await (await cognito(c.auth)).revoke(t.refresh); location.reload(); }
  else if (c?.auth && !c.dev) location.assign(`https://${c.auth.domain}/logout?${new URLSearchParams({ client_id: c.auth.clientId, logout_uri: returnUrl() })}`);
  else location.reload();
}

async function tokenCall(body: Record<string, string>): Promise<Tokens | null> {
  const c = await config();
  if (!c?.auth) return null;
  const r = await fetch(`https://${c.auth.domain}/oauth2/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.auth.clientId, ...body }),
  });
  if (!r.ok) return null;
  const j = await r.json() as { access_token: string; id_token: string; refresh_token?: string; expires_in: number };
  return { access: j.access_token, id: j.id_token, refresh: j.refresh_token || body.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
}

/** Call once at start-up: finishes a sign-in redirect if there is one. */
export async function completeSignIn(): Promise<boolean> {
  const p = new URLSearchParams(location.search);
  const code = p.get('code');
  if (!code) return false;
  const saved = JSON.parse(sessionStorage.getItem(VK) || 'null') as { verifier: string; state: string } | null;
  sessionStorage.removeItem(VK);
  history.replaceState(null, '', returnUrl() + location.hash);
  if (!saved || saved.state !== p.get('state')) return false;
  const t = await tokenCall({ grant_type: 'authorization_code', code, redirect_uri: returnUrl(), code_verifier: saved.verifier });
  if (t) writeTokens(t);
  return !!t;
}

async function accessToken(): Promise<string | null> {
  let t = readTokens();
  if (!t) return null;
  if (t.access.startsWith('Dev ')) return t.access;
  if (Date.now() > t.exp) {
    const c = await config();
    try {
      t = !t.refresh ? null
        : c?.auth?.inApp ? await (await cognito(c.auth)).refresh(t.refresh)
        : await tokenCall({ grant_type: 'refresh_token', refresh_token: t.refresh });
    } catch { return null; } // offline: stay signed in and try again later
    writeTokens(t);
    if (!t) return null;
  }
  return 'Bearer ' + t.access;
}

/** The Authorization header for the signed-in nurse (refreshed if needed), or null for a guest. */
export const authHeader = () => accessToken();

export class ApiError extends Error {
  constructor(public status: number, public code: string, public detail?: string, public body: Record<string, unknown> = {}) { super(detail || code); }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; timeout?: number } = {}): Promise<T> {
  const c = await config();
  if (!c) throw new ApiError(0, 'off');
  const auth = await accessToken();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), init.timeout ?? 20000);
  try {
    const r = await fetch(c.apiUrl + path, {
      method: init.method || 'GET', signal: ctl.signal,
      headers: { ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(auth ? { Authorization: auth } : {}) },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const data = await r.json().catch(() => ({})) as { error?: string; detail?: string };
    if (r.status === 401 && data.error === 'invalid_token') writeTokens(null);
    if (!r.ok) throw new ApiError(r.status, data.error || 'http_' + r.status, data.detail, data as Record<string, unknown>);
    return data as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, navigator.onLine ? 'network' : 'offline');
  } finally { clearTimeout(timer); }
}
