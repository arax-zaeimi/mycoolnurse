// Checks for content the admin adds from the dashboard: new Academy lessons and new units.
// The same shapes as the built-in content in src/data/academy.ts. Every lesson step must
// cite a page on an official site, which keeps the app's "official sources only" rule.
import { isOfficialUrl } from './sources.js';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const strs = (v: unknown, max: number, n: number) => Array.isArray(v) && v.length <= n && v.every((x) => str(x, max));
const ID = /^[a-z0-9][a-z0-9-]{1,40}$/;

function checkStep(s: unknown, i: number): string | null {
  const at = `step ${i + 1}`;
  if (!isObj(s)) return `${at} is not an object`;
  if (typeof s.src !== 'string' || !isOfficialUrl(s.src)) return `${at}: source must be an https link on an official site`;
  switch (s.k) {
    case 'card':
      if (!str(s.title, 80) || !str(s.icon, 8)) return `${at}: a card needs a title and an icon`;
      if (s.body !== undefined && typeof s.body !== 'string') return `${at}: body must be text`;
      if (!str(s.body, 900) && !(Array.isArray(s.points) && s.points.length)) return `${at}: a card needs a body or points`;
      if (s.points !== undefined && !strs(s.points, 300, 8)) return `${at}: up to 8 points of 300 characters`;
      return null;
    case 'mcq':
      if (!str(s.q, 400) || !strs(s.opts, 200, 4) || (s.opts as string[]).length < 2) return `${at}: a question needs text and 2 to 4 options`;
      if (!Number.isInteger(s.a) || (s.a as number) < 0 || (s.a as number) >= (s.opts as string[]).length) return `${at}: the right answer must be one of the options`;
      return str(s.why, 600) ? null : `${at}: explain why the answer is right`;
    case 'order':
      if (!str(s.q, 400) || !strs(s.items, 200, 7) || (s.items as string[]).length < 3) return `${at}: an ordering drill needs 3 to 7 steps`;
      return str(s.why, 600) ? null : `${at}: explain the order`;
    case 'sort': {
      if (!str(s.q, 400) || !strs(s.bins, 60, 2) || (s.bins as string[]).length !== 2) return `${at}: a sort game needs a question and two bins`;
      const items = s.items;
      if (!Array.isArray(items) || items.length < 3 || items.length > 10) return `${at}: a sort game needs 3 to 10 items`;
      if (!items.every((x) => Array.isArray(x) && str(x[0], 120) && (x[1] === 0 || x[1] === 1))) return `${at}: each item needs text and bin 0 or 1`;
      return str(s.why, 600) ? null : `${at}: explain the sorting`;
    }
    default:
      return `${at}: type must be card, mcq, order or sort`;
  }
}

export function checkLesson(d: unknown): string | null {
  if (!isObj(d)) return 'lesson must be an object';
  if (typeof d.id !== 'string' || !ID.test(d.id)) return 'lesson id: lowercase letters, numbers and dashes';
  if (!str(d.title, 60) || !str(d.icon, 8) || !str(d.blurb, 120)) return 'lesson needs a title, an icon and a short blurb';
  if (!Array.isArray(d.steps) || d.steps.length < 1 || d.steps.length > 20) return 'a lesson has 1 to 20 steps';
  for (let i = 0; i < d.steps.length; i++) { const e = checkStep(d.steps[i], i); if (e) return e; }
  return null;
}

export function checkTrack(d: unknown): string | null {
  if (!isObj(d)) return 'unit must be an object';
  if (typeof d.id !== 'string' || !ID.test(d.id)) return 'unit id: lowercase letters, numbers and dashes';
  if (!str(d.name, 30) || !str(d.full, 60) || !str(d.icon, 8) || !str(d.tagline, 140)) return 'unit needs a short name, full name, icon and tagline';
  if (typeof d.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(d.color)) return 'colour must look like #5b8cff';
  if (!isObj(d.bridge) || !str(d.bridge.title, 80) || !strs(d.bridge.points, 300, 6)) return 'unit needs a "coming from another unit" title and up to 6 points';
  if (!Array.isArray(d.meds) || !d.meds.every((g) => isObj(g) && str(g.name, 40) && str(g.icon, 8) && strs(g.ids, 60, 20))) return 'drug groups need a name, icon and library drug ids';
  if (!Array.isArray(d.lessons) || !d.lessons.every((l) => checkLesson(l) === null)) return 'every lesson in the unit must be valid';
  return null;
}
