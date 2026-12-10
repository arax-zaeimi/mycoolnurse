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
}

const KEY = 'mycoolnurse.save.v1';

const fresh = (): SaveData => ({
  name: '', xp: 0, meds: {}, best: {}, smashBest: 0,
  sound: true, haptics: true, shifts: 0, unlockAll: false,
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

export function isMet(id: string) {
  return save.unlockAll || (save.meds[id]?.seen ?? 0) > 0;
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
