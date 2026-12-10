// The MyCoolNurse API. Framework-free: one function from a request to a response, used by
// the Lambda handler in AWS and by the local development server.
//
//   POST /ask                       Nova tutor (guests and signed-in nurses)
//   GET  /content                   admin-added lessons and units (published only)
//   GET  /me/progress               a signed-in nurse's saved game
//   PUT  /me/progress
//   GET  /admin/overview            admin: key status, settings, today's usage
//   PUT  /admin/settings            admin: engine, model, limits, prices
//   GET  /admin/models?provider=    admin: model ids this key can use
//   POST /admin/compare             admin: same question to several engines, side by side
//   GET  /admin/usage?days=         admin: questions, tokens and cost per day per model
//   GET  /admin/users?q=&next=      admin: nurse accounts with their progress
//   POST /admin/users/<username>    admin: {enabled} | {admin} | {resetProgress} | {delete}
//   GET  /admin/content             admin: all added content, drafts too
//   PUT  /admin/content/<id>        admin: save a lesson or unit
//   DELETE /admin/content/<id>
import type { Store, ContentItem } from './store.js';
import type { Users } from './users.js';
import { callerFrom, type Caller } from './auth.js';
import { getSettings, validateSettings, clearSettingsCache, type Settings } from './settings.js';
import { getKeys, keyStatus } from './keys.js';
import { answer, listModels, type EngineChoice, type Provider } from './llm.js';
import { gatherDocs, isOfficialUrl } from './sources.js';
import { checkLesson, checkTrack } from './content.js';

export interface Req { method: string; path: string; query: Record<string, string | undefined>; headers: Record<string, string | undefined>; body: string | null; ip: string }
export interface Res { status: number; body: unknown; headers?: Record<string, string> }
export interface Deps { store: Store; users: Users }

const ok = (body: unknown, status = 200): Res => ({ status, body });
const err = (status: number, error: string, extra: Record<string, unknown> = {}): Res => ({ status, body: { error, ...extra } });
const today = (d = new Date()) => d.toISOString().slice(0, 10);

function parse<T>(req: Req): T | null {
  try { return req.body ? (JSON.parse(req.body) as T) : null; } catch { return null; }
}

// ── Tutor ──────────────────────────────────────────────────────────────
interface AskBody { q?: string; urls?: string[]; drug?: string; device?: string }

async function ask(req: Req, caller: Caller | null, { store }: Deps): Promise<Res> {
  const s = await getSettings(store);
  if (!s.tutorEnabled) return err(503, 'off');
  const b = parse<AskBody>(req);
  const q = (b?.q || '').trim().slice(0, 500);
  if (q.length < 3) return err(400, 'empty');

  const who = caller ? 'u:' + caller.sub : 'd:' + String(b?.device || '').slice(0, 64) + ':' + req.ip;
  const minute = Math.floor(Date.now() / 60000);
  const [perMin, perIp, perDay] = await Promise.all([
    store.hit(`${who}:m${minute}`, 120),
    store.hit(`ip:${req.ip}:m${minute}`, 120),
    store.hit(`${caller ? who : 'ip:' + req.ip}:d${today()}`, 2 * 86400),
  ]);
  if (perMin > s.perMinute || perIp > s.perMinute * 4) return err(429, 'rate_limited');
  if (perDay > (caller ? s.userPerDay : s.guestPerDay)) return err(429, caller ? 'daily_limit' : 'guest_daily_limit');

  const docs = await gatherDocs(Array.isArray(b?.urls) ? b!.urls.filter((u) => typeof u === 'string') : [], typeof b?.drug === 'string' ? b.drug : undefined);
  if (!docs.length) return err(502, 'no_sources');
  try {
    const a = await answer(await getKeys(), engineOf(s), docs, q);
    await store.addUsage(today(), a.provider, a.model, a.usage.input, a.usage.output);
    const { usage, ms, provider, model, ...forApp } = a;
    void usage; void ms; void provider; void model;
    return ok(forApp);
  } catch (e) {
    console.error('ask failed', (e as Error).message);
    return err(502, (e as { code?: string }).code === 'no_key' ? 'off' : 'ai_error');
  }
}

const engineOf = (s: Settings): EngineChoice => ({ provider: s.provider, model: s.model, effort: s.effort, maxTokens: s.maxTokens });

// ── Content ────────────────────────────────────────────────────────────
async function publicContent({ store }: Deps): Promise<Res> {
  const items = (await store.listContent()).filter((c) => c.published);
  return { status: 200, body: { items: items.map(({ updatedBy, ...c }) => { void updatedBy; return c; }) }, headers: { 'Cache-Control': 'public, max-age=60' } };
}

async function saveContent(id: string, req: Req, caller: Caller, { store }: Deps): Promise<Res> {
  const b = parse<{ kind?: string; trackId?: string; published?: boolean; data?: Record<string, unknown> }>(req);
  if (!b || (b.kind !== 'lesson' && b.kind !== 'track')) return err(400, 'kind must be lesson or track');
  if (!b.data || b.data.id !== id.replace(/^(lesson|track):/, '')) return err(400, 'data.id must match the id in the address');
  const problem = b.kind === 'lesson' ? checkLesson(b.data) : checkTrack(b.data);
  if (problem) return err(400, 'invalid', { detail: problem });
  if (b.kind === 'lesson' && (typeof b.trackId !== 'string' || !/^[a-z0-9-]{2,40}$/.test(b.trackId))) return err(400, 'invalid', { detail: 'choose the unit this lesson belongs to' });
  const item: ContentItem = {
    id, kind: b.kind, trackId: b.kind === 'lesson' ? b.trackId : undefined, published: !!b.published,
    data: b.data, updatedAt: new Date().toISOString(), updatedBy: caller.username,
  };
  await store.putContent(item);
  return ok(item);
}

// ── Admin ──────────────────────────────────────────────────────────────
function cost(s: Settings, model: string, input: number, output: number) {
  const p = s.prices[model];
  return p ? (input * p.input + output * p.output) / 1e6 : null;
}

async function admin(req: Req, caller: Caller, deps: Deps): Promise<Res> {
  const { store, users } = deps;
  const rest = req.path.replace(/^\/admin\/?/, '');
  const [section, ...tail] = rest.split('/');
  const arg = decodeURIComponent(tail.join('/'));
  const s = await getSettings(store);

  if (section === 'overview' && req.method === 'GET') {
    const rows = await store.usage([today()]);
    return ok({ settings: s, keys: await keyStatus(), today: rows.map((r) => ({ ...r, cost: cost(s, r.model, r.input, r.output) })), me: caller.username });
  }
  if (section === 'settings' && req.method === 'PUT') {
    const patch = parse<Partial<Settings>>(req);
    if (!patch) return err(400, 'bad_json');
    const next = validateSettings(s, patch);
    if (typeof next === 'string') return err(400, 'invalid', { detail: next });
    next.updatedAt = new Date().toISOString(); next.updatedBy = caller.username;
    await store.putSettings(next); clearSettingsCache();
    return ok(next);
  }
  if (section === 'models' && req.method === 'GET') {
    const p = req.query.provider as Provider;
    if (p !== 'anthropic' && p !== 'openai') return err(400, 'provider must be anthropic or openai');
    try { return ok({ provider: p, models: await listModels(await getKeys(), p) }); }
    catch (e) { return err(502, 'provider_error', { detail: (e as Error).message.slice(0, 200) }); }
  }
  if (section === 'compare' && req.method === 'POST') {
    const b = parse<{ q?: string; urls?: string[]; drug?: string; engines?: EngineChoice[] }>(req);
    const q = (b?.q || '').trim().slice(0, 500);
    const engines = (b?.engines || []).slice(0, 4);
    if (q.length < 3 || !engines.length) return err(400, 'need a question and at least one engine');
    for (const e of engines) {
      const v = validateSettings(s, { provider: e.provider, model: e.model, effort: e.effort, maxTokens: e.maxTokens || s.maxTokens });
      if (typeof v === 'string') return err(400, 'invalid', { detail: v });
    }
    const docs = await gatherDocs((b?.urls || []).filter(isOfficialUrl), b?.drug);
    if (!docs.length) return err(400, 'invalid', { detail: 'add at least one official page or a drug name' });
    const keys = await getKeys();
    const results = await Promise.all(engines.map(async (e) => {
      const choice = { ...e, maxTokens: e.maxTokens || s.maxTokens };
      try {
        const a = await answer(keys, choice, docs, q);
        await store.addUsage(today(), a.provider, a.model, a.usage.input, a.usage.output);
        return { ...a, cost: cost(s, a.model, a.usage.input, a.usage.output) };
      } catch (x) { return { provider: e.provider, model: e.model, error: (x as Error).message.slice(0, 300) }; }
    }));
    return ok({ docs: docs.map((d) => ({ title: d.title, url: d.url, chars: d.text.length })), results });
  }
  if (section === 'usage' && req.method === 'GET') {
    const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
    const dates = Array.from({ length: days }, (_, i) => today(new Date(Date.now() - i * 86400000)));
    const rows = await store.usage(dates);
    return ok({ rows: rows.map((r) => ({ ...r, cost: cost(s, r.model, r.input, r.output) })).sort((a, b) => b.date.localeCompare(a.date)) });
  }
  if (section === 'users' && req.method === 'GET' && !arg) {
    const r = await users.list(req.query.q || undefined, req.query.next || undefined);
    const withProgress = await Promise.all(r.users.map(async (u) => {
      const p = await store.getProgress(u.sub);
      const sv = (p?.save || {}) as { xp?: number; shifts?: number; best?: Record<string, number>; name?: string };
      const lessons = Object.keys(sv.best || {}).filter((k) => k.startsWith('acad:')).length;
      return { ...u, progress: p ? { xp: sv.xp || 0, shifts: sv.shifts || 0, lessons, name: sv.name || '', updatedAt: p.updatedAt } : null };
    }));
    return ok({ users: withProgress, next: r.next });
  }
  if (section === 'users' && req.method === 'POST' && arg) {
    const b = parse<{ enabled?: boolean; admin?: boolean; resetProgress?: boolean; delete?: boolean; sub?: string }>(req);
    if (!b) return err(400, 'bad_json');
    if (arg === caller.username && (b.enabled === false || b.admin === false || b.delete)) return err(400, 'invalid', { detail: 'you cannot lock yourself out' });
    if (typeof b.enabled === 'boolean') await users.setEnabled(arg, b.enabled);
    if (typeof b.admin === 'boolean') await users.setAdmin(arg, b.admin);
    if (b.resetProgress && b.sub) await store.deleteProgress(b.sub);
    if (b.delete) { if (b.sub) await store.deleteProgress(b.sub); await users.remove(arg); }
    return ok({ done: true });
  }
  if (section === 'content' && req.method === 'GET' && !arg) return ok({ items: await store.listContent() });
  if (section === 'content' && req.method === 'PUT' && arg) return saveContent(arg, req, caller, deps);
  if (section === 'content' && req.method === 'DELETE' && arg) { await store.deleteContent(arg); return ok({ done: true }); }
  return err(404, 'not_found');
}

// ── Router ─────────────────────────────────────────────────────────────
export async function route(req: Req, deps: Deps): Promise<Res> {
  // A browser's CORS preflight. On AWS the HTTP API passes it to the function and adds
  // the CORS headers to whatever comes back, so it must succeed before any sign-in check.
  if (req.method === 'OPTIONS') return { status: 204, body: null };
  const caller = await callerFrom(req.headers.authorization);
  if (caller === 'invalid') return err(401, 'invalid_token');
  const { method, path } = req;
  try {
    if (path === '/health') return ok({ ok: true });
    if (path === '/ask' && method === 'POST') return await ask(req, caller, deps);
    if (path === '/content' && method === 'GET') return await publicContent(deps);
    if (path === '/me/progress') {
      if (!caller) return err(401, 'sign_in');
      if (method === 'GET') return ok((await deps.store.getProgress(caller.sub)) || { save: null, updatedAt: null });
      if (method === 'PUT') {
        if ((req.body?.length || 0) > 200000) return err(413, 'too_large');
        const b = parse<{ save?: Record<string, unknown> }>(req);
        if (!b?.save || typeof b.save !== 'object') return err(400, 'bad_json');
        const p = { save: b.save, updatedAt: new Date().toISOString() };
        await deps.store.putProgress(caller.sub, p);
        return ok(p);
      }
    }
    if (path.startsWith('/admin/')) {
      if (!caller) return err(401, 'sign_in');
      if (!caller.admin) return err(403, 'not_admin');
      return await admin(req, caller, deps);
    }
    return err(404, 'not_found');
  } catch (e) {
    console.error('unhandled', e);
    return err(500, 'server_error');
  }
}
