// The Med Squad's cards from the server: cards the admin or the AI added or changed replace the
// built-in ones with the same id, and built-in cards the admin hid are taken out. Offline, or
// before the server answers, the built-in cards are all there is.
import { api, config } from './api';
import { MEDS, MED, type Med } from '../data/meds';

/** Merges the server's list into the cards in place, so every screen sees the same array. */
export function applyMeds(items: Med[], hidden: string[]) {
  for (const id of hidden) {
    const i = MEDS.findIndex((m) => m.id === id);
    if (i >= 0) MEDS.splice(i, 1);
    delete MED[id];
  }
  for (const m of items) {
    const i = MEDS.findIndex((x) => x.id === m.id);
    if (i >= 0) MEDS[i] = m; else MEDS.push(m);
    MED[m.id] = m;
  }
}

let loaded: Promise<void> | null = null;

export function ensureMeds(): Promise<void> {
  return (loaded ??= (async () => {
    if (!(await config())) return;
    const r = await api<{ items: Med[]; hidden: string[] }>('/meds', { timeout: 4000 });
    applyMeds(r.items, r.hidden);
  })().catch(() => { loaded = null; }));
}
