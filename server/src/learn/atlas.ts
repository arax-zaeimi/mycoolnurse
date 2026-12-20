// The picture atlas: real photos, diagrams and videos from openly licensed BCcampus textbooks
// (CC BY 4.0), with the text of each page. Built by scripts/build-atlas.mjs. The AI picks
// pictures from here by id, so it can never show (or describe) one that doesn't exist.
import atlas from '../../../public/atlas/atlas.json' with { type: 'json' };
import texts from '../data/atlas-text.json' with { type: 'json' };
import type { TextDoc } from '../evidence.js';

export interface Figure { id: string; caption: string; step?: string; w: number; h: number }
export interface AtlasPage { id: string; title: string; chapter: string; group: string; book: string; url: string; figures: Figure[]; videos: { url: string; title: string; by: string }[] }

export const PAGES = (atlas as { pages: AtlasPage[] }).pages;
const byId = new Map(PAGES.map((p) => [p.id, p]));
const figures = new Map(PAGES.flatMap((p) => p.figures.map((f) => [f.id, { f, p }] as const)));

export const pageById = (id: string) => byId.get(id);
const bare = (url: string) => url.replace(/[?#].*$/, '').replace(/\/+$/, '');
const byUrl = new Map(PAGES.map((p) => [bare(p.url), p]));
export const pageByUrl = (url: string) => byUrl.get(bare(url));

/** A picture as the app shows it: its caption and where it comes from. */
export function picture(id: string) {
  const x = figures.get(id);
  return x ? { id, caption: x.f.caption, w: x.f.w, h: x.f.h, title: x.p.title, book: x.p.book, url: x.p.url } : null;
}
export type Picture = NonNullable<ReturnType<typeof picture>>;

/** A page as a document for the AI: its text, then its pictures by id. */
export function pageDoc(id: string, max = 24000): TextDoc | null {
  const p = byId.get(id), text = (texts as Record<string, string>)[id];
  if (!p || !text) return null;
  const pics = p.figures.map((f) => `[${f.id}] ${f.caption}${f.step ? ` (beside: ${f.step.slice(0, 140)})` : ''}`).join('\n');
  return { title: `${p.title} (${p.book}, BCcampus, CC BY 4.0)`, url: p.url, text: text.slice(0, max) + (pics ? `\n\nPictures on this page, by id:\n${pics}` : '') };
}

export const PAGE_LIST = PAGES.map((p) => `${p.id}: ${p.title} (${p.chapter})`).join('\n');
export const SKILL_LIST = PAGES.filter((p) => p.group !== 'body').map((p) => `${p.id}: ${p.title}`).join('\n');

/** The pages that show how to give a drug, from the routes on its label. */
const ROUTE_PAGES: [RegExp, RegExp][] = [
  [/INTRAVENOUS/i, /^(intravenous-medications-by-direct-iv|administering-intermittent-intravenous)/],
  [/SUBCUTANEOUS|INTRADERMAL/i, /^intradermal-and-subcutaneous/],
  [/INTRAMUSCULAR/i, /^intramuscular-injections/],
  [/^ORAL|SUBLINGUAL|BUCCAL/i, /^administering-medications-by-mouth/],
  [/RESPIRATORY|INHALATION/i, /^administering-inhaled/],
  [/OPHTHALMIC|OTIC|AURICULAR|NASAL/i, /^instilling-eye/],
  [/RECTAL|VAGINAL/i, /^administering-medications-rectally/],
  [/TOPICAL|TRANSDERMAL/i, /^administering-topical/],
];
export const pagesForRoutes = (routes: string[]) => [...new Set(ROUTE_PAGES.filter(([r]) => routes.some((x) => r.test(x))).flatMap(([, id]) => PAGES.filter((p) => id.test(p.id)).map((p) => p.id)))].slice(0, 2);
