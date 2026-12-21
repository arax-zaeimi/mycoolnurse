// Running the app: health, metrics, logs, spend, moderation and the app's own error reports.
//
//   GET  /status                   what the app may show and use right now (anyone)
//   POST /log/client               the app reports its own errors and load times (anyone, limited)
//   GET  /me/standing              a nurse's strikes, mute or ban
//   GET  /admin/health             the dashboard's front page
//   GET  /admin/metrics?days=      requests, errors and time per route per hour
//   GET  /admin/logs?date=&level=&kind=&q=&who=&after=   (also says whether Grafana is receiving, and its address)
//   GET  /admin/spend?days=        AI spend per day, per feature and per nurse, and what reuse saved
//   GET  /admin/moderation         strikes, bans and nurses' reports
//   POST /admin/moderation/:sub    clear | ban | unban | unmute
//   POST /admin/reports/:id        close a nurse's report
//   POST /admin/modtest            try a message against the filter and the AI
//   GET  /admin/user?sub=          one nurse: spend, strikes, recent log
import { ok, err, parse, day, type Handler } from '../http.js';
import { getSettings, FEATURES } from '../settings.js';
import { keyStatus } from '../keys.js';
import { log, readLogs, readMetrics } from '../obs.js';
import { telemetryOn } from '../telemetry.js';
import { readSaved } from '../cache.js';
import { readSpend, monthSpend, pastWarning } from '../budget.js';
import { modRecord, updateRecord, standing, tryText, type ModRecord } from '../moderation.js';

const DAY_MS = 86_400_000;
const dates = (n: number) => Array.from({ length: n }, (_, i) => day(new Date(Date.now() - i * DAY_MS)));
const str = (x: unknown, n: number) => (typeof x === 'string' ? x.trim().slice(0, n) : '');

export const status: Handler = async (_req, _caller, { store }) => {
  const s = await getSettings(store);
  return ok({
    maintenance: s.maintenance, announcement: s.announcement,
    tutor: s.tutorEnabled, cases: s.simEnabled, coop: s.coopEnabled, chat: s.chatEnabled, voice: s.voiceEnabled, flags: s.flagsEnabled,
    maxRoomSize: s.maxRoomSize,
  }, { 'Cache-Control': 'max-age=30' });
};

export const clientLog: Handler = async (req, caller, { store }) => {
  if ((req.body?.length || 0) > 8000) return err(413, 'too_large');
  const n = await store.hit(`clog:${req.ip}:h${Math.floor(Date.now() / 3600_000)}`, 7200);
  if (n > 40) return ok({ dropped: true });
  const b = parse<Record<string, unknown>>(req) || {};
  const kind = b.kind === 'perf' ? 'perf' : 'error';
  const who = caller ? 'u:' + caller.sub : `d:${str(b.device, 64)}`;
  if (kind === 'perf') {
    // Load times go into the metrics as their own "route", so the health page shows them.
    const ms = Math.max(0, Math.min(120_000, Number(b.ms) || 0));
    const what = /^[\w.-]{1,40}$/.test(String(b.what)) ? String(b.what) : 'load';
    await store.bump('METRIC#' + day(), `${String(new Date().getUTCHours()).padStart(2, '0')}#app ${what}`, { n: 1, ms: Math.round(ms), slow: ms > 4000 ? 1 : 0 }, 120 * 86400);
    return ok({ ok: true });
  }
  await log(store, {
    level: 'error', kind: 'client', who, msg: str(b.msg, 300) || 'app error',
    data: { stack: str(b.stack, 2000), url: str(b.url, 200), ua: str(req.headers['user-agent'], 200), screen: str(b.screen, 40), build: str(b.build, 40) },
  });
  return ok({ ok: true });
};

export const myStanding: Handler = async (_req, caller, deps) => {
  const s = await getSettings(deps.store);
  const r = await modRecord(deps, caller!.sub);
  const st = standing(r, s);
  const active = r.strikes.filter((x) => Date.now() - Date.parse(x.at) < s.strikeDays * DAY_MS).length;
  return ok({ strikes: active, limit: s.strikesToBan, banned: !!r.banned, mutedUntil: st.ok ? null : st.until || null });
};

// ── Dashboard ──

export const health: Handler = async (_req, _caller, deps) => {
  const { store } = deps;
  const s = await getSettings(store);
  const today = day(), yesterday = day(new Date(Date.now() - DAY_MS));
  const [metrics, spend, month, rooms, flags, mods, errors, keys] = await Promise.all([
    readMetrics(store, [today, yesterday]),
    readSpend(store, [today]),
    monthSpend(store),
    store.query<Record<string, unknown>>('ROOMS'),
    store.query<{ status: string }>('FLAG', { desc: true, limit: 500 }),
    store.query<{ banned: boolean; strikes: number }>('MODS'),
    readLogs(store, { date: today, level: 'error', limit: 50 }),
    keyStatus(),
  ]);
  // The last 24 hours, per hour.
  const now = new Date();
  const hours = Array.from({ length: 24 }, (_, i) => {
    const t = new Date(now.getTime() - (23 - i) * 3600_000);
    return { date: day(t), hour: String(t.getUTCHours()).padStart(2, '0') };
  });
  const api = metrics.filter((m) => !m.route.startsWith('app '));
  const perHour = hours.map((h) => {
    const rows = api.filter((m) => m.date === h.date && m.hour === h.hour);
    const n = rows.reduce((a, r) => a + r.n, 0);
    return { ...h, n, e5: rows.reduce((a, r) => a + r.e5, 0), e4: rows.reduce((a, r) => a + r.e4, 0), ms: n ? rows.reduce((a, r) => a + r.ms, 0) / n : 0 };
  });
  const total = perHour.reduce((a, h) => a + h.n, 0);
  const e5 = perHour.reduce((a, h) => a + h.e5, 0);
  const avgMs = total ? perHour.reduce((a, h) => a + h.ms * h.n, 0) / total : 0;
  const all = spend.find((r) => r.key === 'ALL');
  const byFeature = FEATURES.map((f) => ({ feature: f, ...(spend.find((r) => r.key === f) || { usd: 0, calls: 0, fail: 0, input: 0, output: 0 }), cap: s.featureDailyUsd[f] }));
  const loads = metrics.filter((m) => m.route.startsWith('app ') && m.date === today);
  const loadN = loads.reduce((a, r) => a + r.n, 0);
  // Models used today with no price: their cost counts as zero, so the budget can't see them.
  const usage = await store.usage([today]);
  const unpriced = [...new Set(usage.map((u) => u.model).filter((m) => !s.prices[m]))];
  const n = { day: all?.usd || 0, month, feature: 0, who: 0 };
  return ok({
    at: now.toISOString(), keys,
    switches: { maintenance: s.maintenance, tutor: s.tutorEnabled, cases: s.simEnabled, coop: s.coopEnabled, chat: s.chatEnabled, voice: s.voiceEnabled, flags: s.flagsEnabled, modMode: s.modMode },
    requests: { total, e5, errorRate: total ? e5 / total : 0, avgMs, perHour },
    app: { loads: loadN, avgLoadMs: loadN ? loads.reduce((a, r) => a + r.ms, 0) / loadN : 0 },
    spend: {
      today: n.day, month, calls: all?.calls || 0, fails: all?.fail || 0, byFeature,
      dailyCap: s.budgetDailyUsd, monthlyCap: s.budgetMonthlyUsd, warnPct: s.budgetWarnPct, warning: pastWarning(s, n),
      saverOn: !!s.saverModel && pastWarning(s, n), saverModel: s.saverModel, unpriced,
    },
    rooms: { open: rooms.length, running: rooms.filter((r) => r.data.status === 'running').length, nurses: rooms.reduce((a, r) => a + ((r.data.members as string[]) || []).length, 0) },
    flags: { open: flags.filter((f) => f.data.status === 'new' || f.data.status === 'reviewing').length },
    moderation: { banned: mods.filter((m) => m.data.banned).length, withStrikes: mods.filter((m) => m.data.strikes > 0).length },
    recentErrors: errors.entries.slice(0, 12),
  });
};

export const metrics: Handler = async (req, _caller, { store }) => {
  const days = Math.min(14, Math.max(1, Number(req.query.days) || 1));
  return ok({ rows: await readMetrics(store, dates(days)) });
};

export const logs: Handler = async (req, _caller, { store }) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date! : day();
  const s = await getSettings(store);
  const r = await readLogs(store, {
    date, level: req.query.level || undefined, kind: req.query.kind || undefined, q: str(req.query.q, 100) || undefined,
    who: str(req.query.who, 100) || undefined, after: req.query.after || undefined, limit: Number(req.query.limit) || 200,
  });
  // Whether logs and traces also go to Grafana, and where to find them.
  return ok({ ...r, grafana: { sending: telemetryOn(), url: s.grafanaUrl || null } });
};

export const spend: Handler = async (req, _caller, deps) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
  const rows = await readSpend(deps.store, dates(days));
  // The top spenders today, with their names where we know them.
  const top = rows.filter((r) => r.date === day() && r.key.startsWith('u:')).sort((a, b) => b.usd - a.usd).slice(0, 25);
  const [month, saved] = await Promise.all([monthSpend(deps.store), readSaved(deps.store, dates(days))]);
  return ok({ rows: rows.filter((r) => !r.key.startsWith('u:')), top, month, saved });
};

export const moderation: Handler = async (_req, _caller, deps) => {
  const [mods, reports] = await Promise.all([
    deps.store.query<Record<string, unknown>>('MODS'),
    deps.store.query<Record<string, unknown>>('REPORT', { desc: true, limit: 200 }),
  ]);
  return ok({ nurses: mods.map((m) => m.data).sort((a, b) => String(b.at).localeCompare(String(a.at))), reports: reports.map((r) => ({ id: r.sk, ...r.data })) });
};

export const moderate: Handler = async (req, caller, deps, sub) => {
  const b = parse<{ action?: string; reason?: string; username?: string }>(req) || {};
  const action = b.action;
  if (!['clear', 'ban', 'unban', 'unmute'].includes(action || '')) return err(400, 'invalid', { detail: 'action' });
  const r = await updateRecord(deps, sub, (x: ModRecord) => {
    if (action === 'clear') { x.strikes = []; x.mutedUntil = undefined; }
    if (action === 'unmute') x.mutedUntil = undefined;
    if (action === 'ban') { x.banned = true; x.bannedAt = new Date().toISOString(); x.bannedBy = caller!.username; x.reason = str(b.reason, 200) || 'admin'; }
    if (action === 'unban') { x.banned = false; x.strikes = []; x.mutedUntil = undefined; }
  });
  const s = await getSettings(deps.store);
  if (b.username && s.banDisablesAccount && (action === 'ban' || action === 'unban')) {
    await deps.users.setEnabled(b.username, action === 'unban').catch(() => {});
  }
  await log(deps.store, { level: 'info', kind: 'audit', who: 'u:' + caller!.sub, msg: `${caller!.username}: ${action} for ${b.username || sub}`, data: { sub, reason: b.reason } });
  return ok(r);
};

export const closeReport: Handler = async (req, caller, deps, id) => {
  const b = parse<{ status?: string }>(req) || {};
  const r = await deps.store.getItem<Record<string, unknown>>('REPORT', id);
  if (!r) return err(404, 'not_found');
  await deps.store.putItem('REPORT', id, { ...r, status: b.status === 'actioned' ? 'actioned' : 'dismissed', closedBy: caller!.username }, 30 * 86400);
  return ok({ done: true });
};

export const modTest: Handler = async (req, _caller, deps) => {
  const b = parse<{ text?: string }>(req) || {};
  const text = str(b.text, 500);
  if (!text) return err(400, 'empty');
  return ok(await tryText(deps, await getSettings(deps.store), text));
};

export const user: Handler = async (req, _caller, deps) => {
  const sub = str(req.query.sub, 80);
  if (!sub) return err(400, 'invalid');
  const days = dates(30);
  const [spendRows, mod, progress, logRows] = await Promise.all([
    Promise.all(days.map(async (d) => ({ date: d, c: await deps.store.bump('SPEND#' + d, 'u:u:' + sub, {}) }))),
    modRecord(deps, sub),
    deps.store.getProgress(sub),
    readLogs(deps.store, { date: day(), who: 'u:' + sub, limit: 50 }),
  ]);
  return ok({
    spend: spendRows.map((r) => ({ date: r.date, usd: (r.c.usd || 0) / 1e6, calls: r.c.calls || 0 })),
    moderation: mod, progress, log: logRows.entries,
  });
};
