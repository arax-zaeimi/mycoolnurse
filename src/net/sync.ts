// Keeps a signed-in nurse's progress on the server, so it follows them across devices.
// Guests keep progress on the phone only. Merging never loses progress: each number takes
// the higher of the two copies.
import { api, me } from './api';
import { save, persist, onPersist, type SaveData, type MedProgress } from '../core/store';

const max = (a?: number, b?: number) => Math.max(a ?? 0, b ?? 0);

export function merge(local: SaveData, remote: Partial<SaveData>): SaveData {
  const best = { ...(remote.best || {}) };
  for (const [k, v] of Object.entries(local.best)) best[k] = max(v, best[k]);
  const meds: Record<string, MedProgress> = { ...(remote.meds || {}) };
  for (const [k, v] of Object.entries(local.meds)) {
    const r = meds[k];
    meds[k] = r ? { seen: max(v.seen, r.seen), correct: max(v.correct, r.correct), mastery: max(v.mastery, r.mastery) } : v;
  }
  return {
    ...local,
    name: local.name || remote.name || '',
    xp: max(local.xp, remote.xp), shifts: max(local.shifts, remote.shifts), smashBest: max(local.smashBest, remote.smashBest),
    best, meds,
    // The case level is an estimate of skill, not a score: this device's latest wins once it has one.
    simLevel: local.simLevel || remote.simLevel || 0,
    simCases: max(local.simCases, remote.simCases),
    simRecent: local.simRecent?.length ? local.simRecent : remote.simRecent || [],
  };
}

export type SyncState = 'guest' | 'syncing' | 'synced' | 'error';
let state: SyncState = 'guest';
const watchers: ((s: SyncState) => void)[] = [];
const set = (s: SyncState) => { state = s; watchers.forEach((f) => f(s)); };
export const syncState = () => state;
/** Calls f whenever the sync state changes. Returns a function that stops it. */
export function onSync(f: (s: SyncState) => void): () => void {
  watchers.push(f);
  return () => { const i = watchers.indexOf(f); if (i >= 0) watchers.splice(i, 1); };
}

let timer = 0;
async function push() {
  if (!me()) return;
  set('syncing');
  try { await api('/me/progress', { method: 'PUT', body: { save } }); set('synced'); } catch { set('error'); }
}

export async function startSync() {
  if (!me()) return;
  set('syncing');
  try {
    const r = await api<{ save: Partial<SaveData> | null }>('/me/progress');
    if (r.save) { Object.assign(save, merge(save, r.save)); persist(true); }
    await push();
  } catch { set('error'); }
  onPersist(() => { clearTimeout(timer); timer = window.setTimeout(push, 3000); });
}
