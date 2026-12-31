// One search over the whole app: diseases (also by symptom), medications and skills.
// Pure functions, so they are easy to test.
import { norm, searchIndex } from '../../library/search';
import type { IndexDrug } from '../../library/data';
import type { Condition, MedClass } from './types';

const SMALL = new Set(['of', 'the', 'a', 'an', 'in', 'on', 'with', 'and', 'or', 'to', 'for', 'is', 'my', 'has', 'patient', 'lot']);

/** Words that mean the same here: what nurses and patients type, and what the pages say. */
const SAME = [
  ['swollen', 'swelling', 'swell', 'edema', 'oedema', 'puffy'], ['breathless', 'breath', 'breathing', 'dyspnea', 'sob'], ['fever', 'febrile', 'temperature'],
  ['vomit', 'vomiting', 'throwing', 'emesis'], ['nausea', 'nauseous', 'nauseated'], ['pee', 'peeing', 'urine', 'urinate', 'urinating', 'urination'], ['poop', 'stool', 'stools', 'bowel'],
  ['tired', 'tiredness', 'fatigue', 'exhausted'], ['belly', 'abdomen', 'abdominal', 'stomach'], ['confused', 'confusion'], ['dizzy', 'dizziness', 'lightheaded'],
  ['itchy', 'itching', 'itch'], ['bleed', 'bleeding', 'blood'], ['hbp', 'hypertension'], ['sugar', 'glucose'], ['seizure', 'seizures', 'convulsion', 'fit'], ['leg', 'legs', 'calf'], ['weak', 'weakness'],
];
const alike = (q: string) => [q, ...SAME.filter((g) => g.includes(q)).flat()];

/** "diabet" finds "diabetes", and "legs" finds "leg". */
const same = (q: string, w: string) => w.startsWith(q) || (q.length > 3 && q.endsWith('s') && w === q.slice(0, -1));
const hasAll = (words: string[], text: string) => {
  const t = norm(text).split(' ');
  return words.every((q) => alike(q).some((x) => t.some((w) => same(x, w))));
};

export interface DiseaseHit { c: Condition; /** The sign that matched, when it isn't the name. */ sign?: string }

export function findDiseases(all: Condition[], q: string): DiseaseHit[] {
  const t = norm(q);
  const words = t.split(' ').filter((w) => w && !SMALL.has(w));
  if (!words.length) return [];
  const hits: [number, DiseaseHit][] = [];
  for (const c of all) {
    const names = [c.name, ...(c.aka || []), ...(c.search || [])].map(norm);
    let s = 0, sign: string | undefined;
    if (names.includes(t)) s = 100;
    else if (names[0].startsWith(t)) s = 90;
    else if (names.some((x) => x.startsWith(t))) s = 80;
    else if (names.some((x) => hasAll(words, x))) s = 70;
    else {
      // The nurse's words or the book's own (its quote says "edema" where the page says "swelling").
      const all = [...c.signs.map((x) => [x[1], x[2]]), ...c.urgent];
      const said = all.find(([text]) => hasAll(words, text));
      const f = said || all.find(([, quote]) => hasAll(words, quote));
      if (f) { s = said ? 50 : 40; sign = f[0]; }
    }
    if (s) hits.push([s, { c, sign }]);
  }
  return hits.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

/** Drug classes by name, by how their names end, or by what they are called for short. */
export function findClasses(all: MedClass[], q: string): MedClass[] {
  const words = norm(q).split(' ').filter(Boolean);
  return words.length ? all.filter((c) => hasAll(words, `${c.name} ${c.hint || ''}`)) : [];
}

export const findDrugs = (all: IndexDrug[], q: string) => (norm(q) ? searchIndex(all, q) : []);

export function findSkills<T extends { title: string; group: string }>(all: T[], q: string): T[] {
  const words = norm(q).split(' ').filter((w) => w && !SMALL.has(w));
  return words.length ? all.filter((p) => p.group !== 'body' && hasAll(words, p.title)) : [];
}
