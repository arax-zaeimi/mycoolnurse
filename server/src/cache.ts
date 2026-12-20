// Saved AI work, so the same thing is not paid for twice. Two kinds:
//
//   LESSON#<key> / S          an illustrated guide (routes/learn.ts), by topic, level and angle
//   CASES#<pool> / <plan id>  case plans, by unit, focus, tier, patient... (routes/sim.ts)
//   STAGE#<key> / S           a stage of a saved case, by every choice that led to it
//   SEEN#<nurse> / <plan id>  cases a nurse has had: nobody gets the same patient twice
//   CACHED#<yyyy-mm-dd> / <kind>   counters: times reused, and micro-dollars saved
//
// Keys include the model and CONTENT_VERSION, so better prompts or a better model never serve
// old work. Entries expire (settings: cacheDays) and a nurse's "wrong" report removes one at once.
import { createHash } from 'node:crypto';
import type { Store } from './store.js';
import { day } from './http.js';

/** Raise this when prompts or shapes change in a way that should retire saved content. */
export const CONTENT_VERSION = 2;

export const keyOf = (...parts: unknown[]) => createHash('sha256').update(JSON.stringify([CONTENT_VERSION, ...parts])).digest('hex').slice(0, 40);

export async function reused(store: Store, kind: 'guide' | 'case', usd: number) {
  await store.bump('CACHED#' + day(), kind, { n: 1, usd: Math.round(usd * 1e6) }, 400 * 86400).catch(() => {});
}

export interface Saved { date: string; kind: string; n: number; usd: number }
export async function readSaved(store: Store, dates: string[]): Promise<Saved[]> {
  const rows = await Promise.all(dates.map(async (date) => (await store.counters('CACHED#' + date)).map((r) => ({ date, kind: r.sk, n: r.n || 0, usd: (r.usd || 0) / 1e6 }))));
  return rows.flat();
}
