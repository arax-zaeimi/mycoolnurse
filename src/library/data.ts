// The Drug Library's built-in data (made by scripts/build-library.mjs and build-catalog.mjs),
// and loading it. Searching is in search.ts, live lookups in live.ts, the interaction checker in interactions.ts.
/** How serious an interaction is, from the label's own wording. */
export type Level = 'contraindicated' | 'avoid' | 'serious' | 'monitor' | 'mention';

export interface IndexDrug {
  id: string; name: string; units: string[]; brandsCA: string[]; brandsUS: string[];
  epc: string[]; atc: string; ha: boolean; boxed: boolean; nIx: number;
}
export interface LibIndex {
  meta: { built: string; units: Record<string, string>; count: number; sources: Record<string, string> };
  drugs: IndexDrug[];
}
export interface Section { k: string; label: string; text: string }
export interface Interaction { with: string; withName?: string; via: string; term: string; cls?: string; excerpt: string[]; level: Level }
export interface CaProduct { din: string; brand: string; company: string; strength?: string; form?: string; route?: string; code?: string | number; status?: string }
export interface DrugData {
  id: string; name: string; note?: string; units: string[]; live?: boolean;
  highAlert?: { key: string; category: string; why: string } | null;
  classes: { epc: string[]; moa: string[]; atc: string[] };
  us: null | { generic: string; brands: string[]; route: string[]; rxcui: string | null; setId: string; effective: string; manufacturer: string; sections: Section[] };
  canada: null | { products: number; brands: string[]; schedules: string[]; routes: string[]; forms: string[]; atc?: { code: string; name: string } | null; sample: CaProduct[] };
  interactions: Interaction[];
  sources: { name: string; url: string; note?: string }[];
  medline?: { title: string; url: string; summary: string } | null;
  suggestion?: string | null;
}

const BASE = import.meta.env.BASE_URL;
const cache = new Map<string, Promise<unknown>>();

/** Fetches JSON once per URL (concurrent callers share the request); failures aren't cached. */
export async function getJSON<T>(url: string, timeout = 12000): Promise<T> {
  if (!cache.has(url)) {
    const p = (async () => {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), timeout);
      try {
        const r = await fetch(url, { signal: ctl.signal });
        if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
        return await r.json();
      } finally { clearTimeout(t); }
    })();
    cache.set(url, p);
    p.catch(() => cache.delete(url));
  }
  return cache.get(url) as Promise<T>;
}

export const loadIndex = () => getJSON<LibIndex>(`${BASE}library/index.json`);
export const loadDrug = (id: string) => getJSON<DrugData>(`${BASE}library/drugs/${id}.json`);

/** One entry of catalog.json: every human drug marketed in Canada, by ingredient set (Health Canada DPD). */
export interface CatDrug { n: string; b: string[]; s: string[]; r: string[]; f: string[]; a: [string, string] | null; c: number }
export interface Catalog { meta: { built: string; count: number; products: number; source: string }; drugs: CatDrug[] }
export const loadCatalog = () => getJSON<Catalog>(`${BASE}library/catalog.json`);

interface Rules { classTerms: Record<string, string[]>; levels: [string, string, Level][] }
export const loadRules = () => getJSON<Rules>(`${BASE}library/rules.json`);
