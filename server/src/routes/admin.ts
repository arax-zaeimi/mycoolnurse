// /admin/*: the dashboard's API. The router only sends signed-in admins here.
import { ok, err, parse, day, type Handler } from '../http.js';
import { getSettings, validateSettings, clearSettingsCache, engineOf, costOf } from '../settings.js';
import { getKeys, keyStatus } from '../keys.js';
import { listModels } from '../ai/engine.js';
import type { EngineChoice, Provider } from '../ai/types.js';
import { gatherDocs, isOfficialUrl } from '../sources.js';
import { metered } from '../budget.js';
import { log } from '../obs.js';

const DAY_MS = 86_400_000;

export const overview: Handler = async (_req, caller, { store }) => {
  const s = await getSettings(store);
  const today = (await store.usage([day()])).map((r) => ({ ...r, cost: costOf(s, r.model, r.input, r.output) }));
  return ok({ settings: s, keys: await keyStatus(), today, me: caller!.username });
};

export const saveSettings: Handler = async (req, caller, { store }) => {
  const patch = parse<Record<string, unknown>>(req);
  if (!patch) return err(400, 'bad_json');
  const cur = await getSettings(store);
  const next = validateSettings(cur, patch);
  if (typeof next === 'string') return err(400, 'invalid', { detail: next });
  const saved = { ...next, updatedAt: new Date().toISOString(), updatedBy: caller!.username };
  await store.putSettings(saved);
  clearSettingsCache();
  // The audit log: what changed, from what to what.
  const changed: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of Object.keys(saved) as (keyof typeof saved)[]) {
    if (k === 'updatedAt' || k === 'updatedBy') continue;
    if (JSON.stringify(cur[k]) !== JSON.stringify(saved[k])) changed[k] = { from: cur[k], to: saved[k] };
  }
  if (Object.keys(changed).length) {
    await log(store, { level: 'info', kind: 'audit', who: 'u:' + caller!.sub, msg: `${caller!.username} changed ${Object.keys(changed).join(', ')}`, data: changed });
  }
  return ok(saved);
};

export const models: Handler = async (req) => {
  const p = req.query.provider;
  if (p !== 'anthropic' && p !== 'openai') return err(400, 'invalid', { detail: 'provider must be anthropic or openai' });
  try {
    return ok({ provider: p, models: await listModels(await getKeys(), p as Provider) });
  } catch (e) {
    return err(502, 'provider_error', { detail: (e as Error).message });
  }
};

/** The same question to up to four engines, side by side, with time and cost. */
export const compare: Handler = async (req, _caller, { store, answer }) => {
  const s = await getSettings(store);
  const b = parse<{ q?: string; urls?: string[]; drug?: string; engines?: EngineChoice[] }>(req);
  const q = (b?.q || '').trim().slice(0, 500);
  const engines = (b?.engines || []).slice(0, 4).map((e) => ({ ...engineOf(s), ...e, maxTokens: e.maxTokens || s.maxTokens }));
  if (q.length < 3 || !engines.length) return err(400, 'invalid', { detail: 'need a question and at least one engine' });
  for (const e of engines) {
    const problem = validateSettings(s, e);
    if (typeof problem === 'string') return err(400, 'invalid', { detail: problem });
  }
  const docs = await gatherDocs((b?.urls || []).filter(isOfficialUrl), b?.drug);
  if (!docs.length) return err(400, 'invalid', { detail: 'add at least one official page or a drug name' });

  const keys = await getKeys();
  const results = await Promise.all(engines.map(async (e) => {
    try {
      const a = await metered(store, s, { feature: 'admin', who: '', engine: e, admin: true }, (x) => answer(keys, x, docs, q));
      return { ...a, cost: costOf(s, a.model, a.usage.input, a.usage.output) };
    } catch (x) {
      return { provider: e.provider, model: e.model, error: (x as Error).message };
    }
  }));
  return ok({ docs: docs.map((d) => ({ title: d.title, url: d.url, chars: d.text.length })), results });
};

export const usage: Handler = async (req, _caller, { store }) => {
  const s = await getSettings(store);
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
  const dates = Array.from({ length: days }, (_, i) => day(new Date(Date.now() - i * DAY_MS)));
  const rows = (await store.usage(dates)).map((r) => ({ ...r, cost: costOf(s, r.model, r.input, r.output) }));
  return ok({ rows: rows.sort((a, b) => b.date.localeCompare(a.date)) });
};

interface SavedGame { xp?: number; shifts?: number; best?: Record<string, number>; name?: string }

/** Nurse accounts with a short summary of their saved game. */
export const listUsers: Handler = async (req, _caller, { store, users }) => {
  const page = await users.list(req.query.q || undefined, req.query.next || undefined);
  const rows = await Promise.all(page.users.map(async (u) => {
    const p = await store.getProgress(u.sub);
    if (!p) return { ...u, progress: null };
    const g = p.save as SavedGame;
    const lessons = Object.keys(g.best || {}).filter((k) => k.startsWith('acad:')).length;
    return { ...u, progress: { xp: g.xp || 0, shifts: g.shifts || 0, lessons, name: g.name || '', updatedAt: p.updatedAt } };
  }));
  return ok({ users: rows, next: page.next });
};

/** One action on a nurse's account: { enabled } | { admin } | { resetProgress } | { delete }. */
export const updateUser: Handler = async (req, caller, { store, users }, username) => {
  const b = parse<{ enabled?: boolean; admin?: boolean; resetProgress?: boolean; delete?: boolean; sub?: string }>(req);
  if (!b) return err(400, 'bad_json');
  const locksSelfOut = username === caller!.username && (b.enabled === false || b.admin === false || b.delete);
  if (locksSelfOut) return err(400, 'invalid', { detail: 'you cannot lock yourself out' });
  if (typeof b.enabled === 'boolean') await users.setEnabled(username, b.enabled);
  if (typeof b.admin === 'boolean') await users.setAdmin(username, b.admin);
  if ((b.resetProgress || b.delete) && b.sub) await store.deleteProgress(b.sub);
  if (b.delete) await users.remove(username);
  const what = Object.entries(b).filter(([k]) => k !== 'sub').map(([k, v]) => `${k}=${v}`).join(', ');
  await log(store, { level: 'info', kind: 'audit', who: 'u:' + caller!.sub, msg: `${caller!.username} updated nurse ${username}: ${what}`, data: { username, sub: b.sub } });
  return ok({ done: true });
};
