// Searching the Drug Library and the Canadian catalogue. Pure functions: easy to test.
import type { IndexDrug, CatDrug } from './data';

/** Lower case, no accents, single spaces: how names are compared. */
export const norm = (s: string | null | undefined) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function searchIndex(drugs: IndexDrug[], q: string): IndexDrug[] {
  const t = norm(q);
  if (!t) return drugs;
  const scored: [number, IndexDrug][] = [];
  for (const d of drugs) {
    const n = norm(d.name);
    let s = 0;
    if (n === t) s = 100;
    else if (n.startsWith(t)) s = 80;
    else if (n.split(' ').some((w) => w.startsWith(t))) s = 70;
    else if ([...d.brandsCA, ...d.brandsUS].some((b) => norm(b).startsWith(t))) s = 60;
    else if (n.includes(t)) s = 50;
    else if ([...d.brandsCA, ...d.brandsUS].some((b) => norm(b).includes(t))) s = 40;
    else if ([...d.epc, d.atc].some((c) => c && norm(c).includes(t))) s = 30;
    if (s) scored.push([s, d]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name)).map((x) => x[1]);
}

/** Search the Canadian catalogue, skipping drugs that already have an in-depth library page. */
export function searchCatalog(cat: CatDrug[], q: string, skip: Set<string>): CatDrug[] {
  const t = norm(q);
  if (!t) return [];
  const scored: [number, CatDrug][] = [];
  for (const d of cat) {
    const n = norm(d.n);
    if (skip.has(n)) continue;
    let s = 0;
    if (n === t) s = 100;
    else if (n.startsWith(t)) s = 80;
    else if (n.split(' ').some((w) => w.startsWith(t))) s = 70;
    else if (d.b.some((b) => norm(b).startsWith(t))) s = 60;
    else if (t.length > 2 && n.includes(t)) s = 50;
    else if (t.length > 2 && d.b.some((b) => norm(b).includes(t))) s = 40;
    else if (t.length > 3 && d.a && norm(d.a[1]).includes(t)) s = 30;
    if (s) scored.push([s + Math.min(d.c, 50) / 100, d]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}
