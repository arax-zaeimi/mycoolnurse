// Content flags: a nurse who spots something wrong (a question, a rationale, a drug card, a
// lesson step, an answer from Nova) reports it, and an admin reviews it with a clinician.
//
//   POST /flag              report something (guests too; limited per day)
//   GET  /me/flags          a signed-in nurse's own reports and what became of them
//   GET  /admin/flags       the review queue
//   POST /admin/flags/:id   set its status and a note
//
// Live cases expire after a few hours, so a flag on one keeps a copy of that stage with its
// answer key and quotes: the reviewer sees exactly what the nurse saw.
import { randomUUID } from 'node:crypto';
import { ok, err, parse, day, type Handler } from '../http.js';
import { getSettings } from '../settings.js';
import { log } from '../obs.js';
import { dropCase } from './sim.js';
import { dropLesson } from './learn.js';

export const REASONS = ['wrong', 'unsafe', 'unclear', 'outdated', 'typo', 'other'] as const;
/** Reports that take saved AI content out of use at once; a clinician looks at it later. */
const RETIRES = ['wrong', 'unsafe', 'outdated'];
export const KINDS = ['question', 'stage', 'debrief', 'drug', 'lesson', 'tutor', 'standards', 'other'] as const;
export const STATUSES = ['new', 'reviewing', 'confirmed', 'fixed', 'rejected'] as const;
type Status = (typeof STATUSES)[number];

export interface Flag {
  id: string; at: string; status: Status; kind: string; reason: string; ref: string; title: string; comment: string;
  who: string; name?: string; snapshot?: unknown; caseCopy?: unknown;
  note?: string; reviewedBy?: string; reviewedAt?: string;
}

const TTL = 400 * 86400;
const str = (x: unknown, n: number) => (typeof x === 'string' ? x.trim().slice(0, n) : '');

export const create: Handler = async (req, caller, deps) => {
  const s = await getSettings(deps.store);
  if (!s.flagsEnabled) return err(503, 'off');
  if ((req.body?.length || 0) > 40_000) return err(413, 'too_large');
  const b = parse<Record<string, unknown>>(req) || {};
  const kind = KINDS.includes(b.kind as never) ? String(b.kind) : 'other';
  const reason = REASONS.includes(b.reason as never) ? String(b.reason) : 'other';
  const comment = str(b.comment, 1000);
  const title = str(b.title, 200);
  if (!title && !comment) return err(400, 'empty');
  const who = caller ? 'u:' + caller.sub : `d:${str(b.device, 64)}`;
  const n = await deps.store.hit(`flag:${caller ? who : 'ip:' + req.ip}:d${day()}`, 2 * 86400);
  if (n > (caller ? 30 : 8)) return err(429, 'rate_limited');

  // A live case: keep the stage the nurse saw, with its key and quotes, before the case expires.
  let caseCopy: unknown;
  const simId = str(b.simId, 60);
  if (simId && /^[\w-]{10,60}$/.test(simId)) {
    const sim = await deps.store.getSim<{ plan: unknown; turns: { stage: unknown; evidence: unknown; answer?: string; score?: number }[]; unit: string; level: number }>(simId);
    if (sim) {
      const t = Number.isInteger(b.turn) ? Number(b.turn) : sim.turns.length - 1;
      const turn = sim.turns[Math.max(0, Math.min(sim.turns.length - 1, t))];
      caseCopy = { unit: sim.unit, level: sim.level, plan: sim.plan, turn, turnIndex: t };
      if (RETIRES.includes(reason)) await dropCase(deps, simId, t);
    }
  }
  const guide = str(b.ref, 200).match(/^guide:(\w+)$/)?.[1];
  if (guide && RETIRES.includes(reason)) caseCopy = { guide: await dropLesson(deps, guide) };
  const at = new Date().toISOString();
  const id = `${at}#${randomUUID().slice(0, 8)}`;
  const snap = b.snapshot && JSON.stringify(b.snapshot).length < 20_000 ? b.snapshot : undefined;
  const f: Flag = { id, at, status: 'new', kind, reason, ref: str(b.ref, 200), title, comment, who, name: str(b.name, 40) || undefined, snapshot: snap, caseCopy };
  await deps.store.putItem('FLAG', id, f, TTL);
  if (caller) await deps.store.putItem('MYFLAGS#' + caller.sub, id, { id, at, title, kind, reason, status: 'new' }, TTL);
  await log(deps.store, { level: 'info', kind: 'flag', who, msg: `Flag (${reason}) on ${kind}: ${title || comment.slice(0, 80)}`, data: { id, ref: f.ref } });
  return ok({ id, thanks: true });
};

export const mine: Handler = async (_req, caller, deps) => {
  const rows = await deps.store.query<{ id: string; at: string; title: string; kind: string; reason: string; status: Status; note?: string }>('MYFLAGS#' + caller!.sub, { desc: true, limit: 50 });
  return ok({ flags: rows.map((r) => r.data) });
};

export const list: Handler = async (req, _caller, deps) => {
  const status = req.query.status;
  const rows = await deps.store.query<Flag>('FLAG', { desc: true, limit: 500 });
  const all = rows.map((r) => r.data);
  const counts = Object.fromEntries(STATUSES.map((st) => [st, all.filter((f) => f.status === st).length]));
  return ok({ flags: status && status !== 'all' ? all.filter((f) => f.status === status) : all, counts });
};

export const review: Handler = async (req, caller, deps, id) => {
  const b = parse<{ status?: string; note?: string }>(req);
  if (!b || !STATUSES.includes(b.status as Status)) return err(400, 'invalid', { detail: 'status' });
  const f = await deps.store.getItem<Flag>('FLAG', id);
  if (!f) return err(404, 'not_found');
  const next: Flag = { ...f, status: b.status as Status, note: str(b.note, 1000) || f.note, reviewedBy: caller!.username, reviewedAt: new Date().toISOString() };
  await deps.store.putItem('FLAG', id, next, TTL);
  // The nurse who reported it sees the outcome in the app.
  if (f.who.startsWith('u:')) {
    await deps.store.putItem('MYFLAGS#' + f.who.slice(2), id, { id, at: f.at, title: f.title, kind: f.kind, reason: f.reason, status: next.status, note: next.note }, TTL);
  }
  await log(deps.store, { level: 'info', kind: 'audit', who: 'u:' + caller!.sub, msg: `${caller!.username} set flag "${f.title || f.id}" to ${next.status}`, data: { id, note: next.note } });
  return ok(next);
};
