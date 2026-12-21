// The Med Squad's cards. The 39 built-in ones ship with the app (src/data/meds.ts); the admin
// can edit, hide or add cards, and the AI can draft new ones (Admin → Med Squad). Those live in
// the table, one item per card:
//
//   MED / <id>    the card, its status, who made it and who last changed it
//
// A stored card replaces the built-in one with the same id. The app shows only published cards
// (GET /meds) and is told which built-in ids to hide.
import { MEDS as SEED } from '../../src/data/meds.js';
import type { Med } from '../../src/data/meds.js';
import { isOfficialUrl } from './sources.js';
import type { Store } from './store.js';

export type { Med };
export type MedStatus = 'draft' | 'published' | 'archived';
/** seed: one of the built-in cards · ai: drafted by the AI · admin: written by an admin */
export type MedOrigin = 'seed' | 'ai' | 'admin';

export interface MedRecord extends Med {
  status: MedStatus;
  origin: MedOrigin;
  /** Bumped on every save, so two admins can't overwrite each other. */
  v: number;
  updatedAt: string;
  updatedBy: string;
  /** Who checked it against its sources, and when. */
  reviewedBy?: string;
  reviewedAt?: string;
  /** Why the AI could not prove something, or a note for the next admin. */
  note?: string;
  /** For a card the AI drafted: each statement and the words in the source that prove it. */
  proof?: { field: string; text: string; quote: string; url: string }[];
  /** A newer draft of a card that already exists, waiting for an admin to apply or dismiss it. */
  proposal?: { card: Med; proof: { field: string; text: string; quote: string; url: string }[]; at: string; note?: string };
}

/** What the admin list shows: stored cards, and built-in ones nobody has changed. */
export interface MedRow extends MedRecord { stored: boolean }

const PK = 'MED';
export const STATUSES: MedStatus[] = ['draft', 'published', 'archived'];
export const DEPTS = ['icu', 'ccu', 'hd', 'er', 'mh', 'ms', 'ob', 'peds', 'periop', 'onc'] as const;
export const SHAPES = ['capsule', 'vial', 'bag', 'puffer'] as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const list = (v: unknown, n: number) => Array.isArray(v) && v.length <= n;
const HEX = /^#[0-9a-fA-F]{6}$/;
export const MED_ID = /^[a-z0-9][a-z0-9-]{1,40}$/;

export const seedMeds = (): Med[] => SEED;
export const seedById = (id: string) => SEED.find((m) => m.id === id);

/** Returns what is wrong with a card, or null. A card that is not built in needs an official source. */
export function checkMed(d: unknown, origin: MedOrigin): string | null {
  if (!isObj(d)) return 'the card must be an object';
  if (typeof d.id !== 'string' || !MED_ID.test(d.id)) return 'id: lowercase letters, numbers and dashes';
  if (!str(d.name, 60)) return 'name is required (60 characters at most)';
  if (!str(d.brand, 120) || !str(d.cls, 60)) return 'brand and drug class are required';
  if (!str(d.nick, 40) || !str(d.says, 160) || !str(d.hook, 200) || !str(d.acc, 8)) return 'nickname, catchphrase, memory hook and an emoji are required';
  if (!str(d.power, 700)) return 'superpower (what it is for) is required, up to 700 characters';
  if (!Array.isArray(d.depts) || !d.depts.length || d.depts.length > 4 || !d.depts.every((x) => (DEPTS as readonly string[]).includes(x as string))) return `units: 1 to 4 of ${DEPTS.join(', ')}`;
  if (!(SHAPES as readonly string[]).includes(d.shape as string)) return `shape must be one of ${SHAPES.join(', ')}`;
  if (typeof d.c1 !== 'string' || !HEX.test(d.c1) || typeof d.c2 !== 'string' || !HEX.test(d.c2)) return 'colours must look like #5b8cff';
  if (!list(d.watch, 6) || !(d.watch as unknown[]).length || !(d.watch as unknown[]).every((w) => str(w, 300))) return 'watch out: 1 to 6 points of 300 characters';
  if (d.sidekick !== undefined && !str(d.sidekick, 400)) return 'sidekick: up to 400 characters';
  if (d.lib !== undefined && !(typeof d.lib === 'string' && /^[a-z0-9-]{2,60}$/.test(d.lib))) return 'library id: lowercase letters, numbers and dashes';
  if (!isObj(d.quiz) || !str(d.quiz.q, 300) || !str(d.quiz.a, 200) || !str(d.quiz.b, 200)) return 'quick check needs a question, the right answer and a wrong one';

  const sources = d.sources === undefined ? [] : d.sources;
  if (!list(sources, 8) || !(sources as unknown[]).every((s) => isObj(s) && str(s.name, 80) && typeof s.url === 'string' && isOfficialUrl(s.url))) return 'sources: up to 8, each with a name and an https link on an official site';
  if (origin !== 'seed' && !(sources as unknown[]).length) return 'add at least one official source: every fact on a card must trace to one';

  if (d.pictures !== undefined) {
    if (!list(d.pictures, 6) || !(d.pictures as unknown[]).every((p) => isObj(p) && typeof p.url === 'string' && isOfficialUrl(p.url) && str(p.caption, 200) && str(p.credit, 120) && typeof p.page === 'string' && isOfficialUrl(p.page))) return 'pictures: up to 6, each an official https link with a caption, a credit and its page';
  }
  if (d.conflicts !== undefined) {
    const levels = ['avoid', 'caution', 'monitor'];
    if (!list(d.conflicts, 10) || !(d.conflicts as unknown[]).every((c) => isObj(c) && str(c.with, 60) && levels.includes(c.level as string) && str(c.why, 300) && str(c.quote, 500) && typeof c.url === 'string' && isOfficialUrl(c.url))) return 'conflicts: up to 10, each with a drug, a level (avoid, caution or monitor), why, the label\'s words and an official link';
  }
  if (d.diagram !== undefined) {
    const g = d.diagram;
    if (!isObj(g) || !str(g.title, 80) || !Array.isArray(g.steps) || g.steps.length < 2 || g.steps.length > 8 || !g.steps.every((s) => isObj(s) && str(s.label, 60) && str(s.text, 240))) return 'diagram: a title and 2 to 8 steps, each with a label and a sentence';
  }
  return null;
}

/** Only the card's own fields, so nothing else a client sends is stored. */
export function cleanMed(d: Med): Med {
  const m: Med = {
    id: d.id, name: d.name.trim(), brand: d.brand.trim(), cls: d.cls.trim(), depts: d.depts, shape: d.shape, c1: d.c1, c2: d.c2, acc: d.acc,
    nick: d.nick.trim(), says: d.says.trim(), power: d.power.trim(), watch: d.watch.map((w) => w.trim()), hook: d.hook.trim(),
    quiz: { q: d.quiz.q.trim(), a: d.quiz.a.trim(), b: d.quiz.b.trim() },
  };
  if (d.sidekick) m.sidekick = d.sidekick.trim();
  if (d.lib) m.lib = d.lib;
  if (d.sources?.length) m.sources = d.sources.map(({ name, url }) => ({ name, url }));
  if (d.pictures?.length) m.pictures = d.pictures.map(({ url, caption, credit, page }) => ({ url, caption, credit, page }));
  if (d.conflicts?.length) m.conflicts = d.conflicts.map(({ with: w, level, why, quote, url }) => ({ with: w, level, why, quote, url }));
  if (d.diagram) m.diagram = { title: d.diagram.title, steps: d.diagram.steps.map(({ label, text }) => ({ label, text })) };
  return m;
}

export async function storedMeds(store: Store): Promise<MedRecord[]> {
  return (await store.query<MedRecord>(PK)).map((r) => r.data);
}
export const getMed = (store: Store, id: string) => store.getItem<MedRecord>(PK, id);

/** Saves a card. `v` is the version the writer last saw (0 for a card with no stored copy); false if someone else saved first. */
export async function saveMed(store: Store, rec: MedRecord, seen: number): Promise<MedRecord | null> {
  const next = { ...rec, v: seen + 1, updatedAt: new Date().toISOString() };
  return (await store.putItemIf(PK, rec.id, next, seen)) ? next : null;
}
export const deleteMed = (store: Store, id: string) => store.delItem(PK, id);

/** Every card an admin can manage: stored ones, then built-in ones nobody has changed. */
export async function adminMeds(store: Store): Promise<MedRow[]> {
  const stored = await storedMeds(store);
  const have = new Set(stored.map((m) => m.id));
  const rows: MedRow[] = stored.map((m) => ({ ...m, stored: true }));
  for (const s of SEED) if (!have.has(s.id)) rows.push({ ...s, status: 'published', origin: 'seed', v: 0, updatedAt: '', updatedBy: '', stored: false });
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

/** What the app gets: published cards, and the ids of built-in cards to take out. */
export async function publicMeds(store: Store): Promise<{ items: Med[]; hidden: string[] }> {
  const stored = await storedMeds(store);
  const items = stored.filter((m) => m.status === 'published').map(toCard);
  const hidden = stored.filter((m) => m.status !== 'published' && seedById(m.id)).map((m) => m.id);
  return { items, hidden };
}

/** The card without its bookkeeping. */
export const toCard = (r: MedRecord): Med => cleanMed(r);
