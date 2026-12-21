// Observability: the app's log and its per-route metrics, both in the table so the admin
// dashboard can show them without CloudWatch. Every entry also goes to the function's own
// log (CloudWatch) as one JSON line.
//
//   LOG#<yyyy-mm-dd> / <iso>#<rand>      one entry: level, kind, message, who, details (expires after logRetentionDays)
//   METRIC#<yyyy-mm-dd> / <hh>#<route>   requests, 4xx, 5xx, slow ones and total time, per route per hour
//
// Metrics are added up in memory and written every few seconds, so a busy route doesn't cost a
// write per request. A function that is shut down can lose its last few seconds of counts.
import { randomBytes } from 'node:crypto';
import type { Store } from './store.js';
import { day } from './http.js';
import { emitLog, keepTrace, traceId } from './telemetry.js';

export type Level = 'info' | 'warn' | 'error';
/** request: a failed or slow request · ai: an AI call · moderation · audit: an admin's change · room: co-op · client: the app's own errors · flag · budget · auth */
export type Kind = 'request' | 'ai' | 'moderation' | 'audit' | 'room' | 'client' | 'flag' | 'budget' | 'auth' | 'job';

/** `trace` is the OpenTelemetry trace the entry happened in (search it in Grafana). */
export interface LogEntry { at: string; level: Level; kind: Kind; msg: string; who?: string; route?: string; ms?: number; trace?: string; data?: Record<string, unknown> }

let retentionDays = 30;
/** The settings set how long entries are kept; the router passes them along on each request. */
export function setRetention(days: number) { retentionDays = days; }

const clip = (x: unknown, n = 4000) => {
  const s = JSON.stringify(x ?? null);
  return s.length > n ? { truncated: s.slice(0, n) } : x;
};

/** Writes one log entry. Never throws: a log that can't be written must not break the request. */
export async function log(store: Store, e: Omit<LogEntry, 'at'>): Promise<void> {
  const at = new Date().toISOString();
  const trace = traceId();
  const entry: LogEntry = { at, ...e, msg: e.msg.slice(0, 500), ...(trace ? { trace } : {}), ...(e.data ? { data: clip(e.data) as Record<string, unknown> } : {}) };
  console.log(JSON.stringify({ log: e.kind, ...entry }));
  // A warning or error keeps its trace, so the entry has something to open in Grafana.
  if (e.level !== 'info') keepTrace();
  emitLog(e.level, entry.msg, {
    kind: e.kind, ...(e.who ? { who: e.who } : {}), ...(e.route ? { route: e.route } : {}), ...(e.ms !== undefined ? { ms: e.ms } : {}),
    ...(entry.data ? { data: JSON.stringify(entry.data) } : {}),
  });
  try {
    await store.putItem('LOG#' + at.slice(0, 10), `${at}#${randomBytes(3).toString('hex')}`, entry, retentionDays * 86400);
  } catch (x) {
    console.error('log write failed', (x as Error).message);
  }
}

/** Log entries of one day, newest first, filtered. `after` pages on. */
export async function readLogs(store: Store, o: { date: string; level?: string; kind?: string; q?: string; who?: string; after?: string; limit?: number }) {
  const want = Math.min(500, o.limit || 200);
  const out: (LogEntry & { id: string })[] = [];
  let after = o.after;
  const q = o.q?.toLowerCase();
  const levels = o.level === 'warn' ? ['warn', 'error'] : o.level === 'error' ? ['error'] : null;
  // Read in pages until enough entries pass the filter (or the day runs out).
  for (let page = 0; page < 10 && out.length < want; page++) {
    const rows = await store.query<LogEntry>('LOG#' + o.date, { desc: true, after, limit: 500 });
    if (!rows.length) break;
    for (const r of rows) {
      const e = r.data;
      if (levels && !levels.includes(e.level)) continue;
      if (o.kind && e.kind !== o.kind) continue;
      if (o.who && e.who !== o.who) continue;
      if (q && !JSON.stringify(e).toLowerCase().includes(q)) continue;
      out.push({ ...e, id: r.sk });
      if (out.length >= want) break;
    }
    after = rows[rows.length - 1].sk;
    if (rows.length < 500) { after = out.length >= want ? out[out.length - 1].id : undefined; break; }
  }
  return { entries: out, next: out.length >= want ? out[out.length - 1].id : undefined };
}

// ── Metrics ──

interface Bucket { n: number; e4: number; e5: number; slow: number; ms: number }
const pending = new Map<string, Bucket>();
let lastFlush = Date.now();
const FLUSH_MS = 5000;
export const SLOW_MS = 3000;

/** Counts one request. Written to the table at most every few seconds (see flushMetrics). */
export function countRequest(route: string, status: number, ms: number) {
  const now = new Date();
  const key = `${day(now)}|${String(now.getUTCHours()).padStart(2, '0')}#${route}`;
  const b = pending.get(key) || { n: 0, e4: 0, e5: 0, slow: 0, ms: 0 };
  b.n++; b.ms += Math.round(ms);
  if (status >= 500) b.e5++; else if (status >= 400) b.e4++;
  if (ms >= SLOW_MS) b.slow++;
  pending.set(key, b);
}

/** Writes the counts gathered so far, if it's been a few seconds (or always, with force). */
export async function flushMetrics(store: Store, force = false) {
  if (!pending.size || (!force && Date.now() - lastFlush < FLUSH_MS)) return;
  lastFlush = Date.now();
  const batch = [...pending.entries()];
  pending.clear();
  await Promise.all(batch.map(([key, b]) => {
    const [date, sk] = key.split('|');
    return store.bump('METRIC#' + date, sk, { ...b }, 120 * 86400).catch(() => {});
  }));
}

export interface MetricRow { date: string; hour: string; route: string; n: number; e4: number; e5: number; slow: number; ms: number }

/** Metrics for the given days. */
export async function readMetrics(store: Store, dates: string[]): Promise<MetricRow[]> {
  const all = await Promise.all(dates.map(async (date) => (await store.counters('METRIC#' + date)).map((r) => {
    const [hour, ...route] = r.sk.split('#');
    return { date, hour, route: route.join('#'), n: r.n || 0, e4: r.e4 || 0, e5: r.e5 || 0, slow: r.slow || 0, ms: r.ms || 0 };
  })));
  return all.flat();
}
