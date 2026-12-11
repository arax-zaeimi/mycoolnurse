export interface MedProgress { seen: number; correct: number; mastery: number }

export interface SaveData {
  name: string;
  xp: number;
  meds: Record<string, MedProgress>;
  best: Record<string, number>;
  smashBest: number;
  sound: boolean;
  haptics: boolean;
  shifts: number;
  unlockAll: boolean;
  /** Live-case difficulty, 1 to 5 (adapts after every answer); 0 until the nurse picks a starting level. */
  simLevel: number;
  /** Live cases finished, and the titles of the last few (so the next one is about something else). */
  simCases: number;
  simRecent: string[];
}

const KEY = 'mycoolnurse.save.v1';

const fresh = (): SaveData => ({
  name: '', xp: 0, meds: {}, best: {}, smashBest: 0,
  sound: true, haptics: true, shifts: 0, unlockAll: false,
  simLevel: 0, simCases: 0, simRecent: [],
});

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw) };
  } catch { /* private mode etc. */ }
  return fresh();
}

export const save: SaveData = load();

const listeners: (() => void)[] = [];
/** Runs after every save (used to sync progress to the server for signed-in nurses). */
export function onPersist(f: () => void) { listeners.push(f); }

export function persist(quiet = false) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ignore */ }
  if (!quiet) listeners.forEach((f) => f());
}

export function resetSave() {
  Object.assign(save, fresh());
  persist();
}

export function medProg(id: string): MedProgress {
  return (save.meds[id] ??= { seen: 0, correct: 0, mastery: 0 });
}

/** Every Med Buddy is open now: shifts are live AI cases, not buddy picks. */
export function isMet(_id: string) {
  return true;
}

const TITLES = ['Fresh Grad', 'Float Nurse', 'Night Owl', 'Preceptor', 'Charge Nurse', 'Code Captain', 'Unit Legend'];

export function levelInfo(xp: number) {
  let level = 1;
  let need = 150;
  let rest = xp;
  while (rest >= need) {
    rest -= need;
    level++;
    need = 150 + (level - 1) * 60;
  }
  return { level, into: rest, need, pct: rest / need, title: TITLES[Math.min(level - 1, TITLES.length - 1)] };
}

// ── Best scores ──
// One map in the save holds every best score. The key formats predate this helper and are
// kept as they are, so existing saves (on phones and on the server) still match.
export type BestKind = 'unitShift' | 'lesson' | 'firstShift' | 'classMatch';
const BEST_KEY: Record<BestKind, (id: string) => string> = {
  unitShift: (id) => id, // stars for a unit shift (icu, ccu…)
  lesson: (id) => 'acad:' + id, // stars for an Academy lesson
  firstShift: (id) => 'shift:' + id, // stars for a track's first-shift challenge
  classMatch: (id) => 'drip:' + id, // points in a track's class-match game
};

/** The best score so far, or undefined if never played. */
export const bestOf = (kind: BestKind, id: string): number | undefined => save.best[BEST_KEY[kind](id)];

/** Records a score if it beats the best, and says whether it did. Call persist() after. */
export function recordBest(kind: BestKind, id: string, score: number): boolean {
  const key = BEST_KEY[kind](id);
  const beat = save.best[key] === undefined || score > save.best[key];
  if (beat) save.best[key] = score;
  return beat;
}
