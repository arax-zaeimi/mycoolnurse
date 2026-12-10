// Drug Library data: the static library built by scripts/build-library.mjs, plus live
// lookups against official public APIs when the library doesn't have something.
// Every live source is a government or national-library service that allows browser access:
//   NLM RxNorm (spelling + normalization), openFDA drug labels (FDA SPL),
//   Health Canada Drug Product Database API, NLM MedlinePlus Connect.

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

async function getJSON<T>(url: string, timeout = 12000): Promise<T> {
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
const loadRules = () => getJSON<Rules>(`${BASE}library/rules.json`);

// ── Search ────────────────────────────────────────────────────────────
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

// ── Text helpers ─────────────────────────────────────────────────────
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function sentencesWith(text: string, term: string, max = 2): string[] {
  const re = new RegExp(`\\b${escapeRe(term)}\\b`, 'i');
  const sents = text.replace(/\n+/g, ' ').split(/(?<=[.;:])\s+(?=[A-Z(•])/);
  // Skip table fragments from label Highlights such as "Risk of lithium toxicity (7.1) • Lithium:".
  return sents.filter((s) => re.test(s) && s.length > 40 && !/:\s*$/.test(s.trim())).slice(0, max).map((s) => (s.length > 420 ? s.slice(0, 417) + '…' : s.trim()));
}

export async function levelOf(text: string): Promise<Level> {
  const { levels } = await loadRules();
  for (const [src, flags, lv] of levels) if (new RegExp(src, flags).test(text)) return lv;
  return 'mention';
}

// ── openFDA ──────────────────────────────────────────────────────────
const KEY: [string, string][] = [
  ['boxed_warning', 'Boxed warning'], ['indications_and_usage', 'Indications & usage'],
  ['dosage_and_administration', 'Dosage & administration'], ['dosage_forms_and_strengths', 'Dosage forms & strengths'],
  ['contraindications', 'Contraindications'], ['warnings_and_cautions', 'Warnings & precautions'], ['warnings', 'Warnings'],
  ['precautions', 'Precautions'], ['adverse_reactions', 'Adverse reactions'], ['drug_interactions', 'Drug interactions'],
  ['use_in_specific_populations', 'Use in specific populations'], ['pregnancy', 'Pregnancy'], ['pediatric_use', 'Pediatric use'],
  ['geriatric_use', 'Geriatric use'], ['overdosage', 'Overdosage'], ['mechanism_of_action', 'Mechanism of action'],
  ['information_for_patients', 'Patient counselling'],
];

type FdaLabel = Record<string, string[] | undefined> & { openfda?: Record<string, string[]>; set_id?: string; effective_time?: string };

function scoreFda(r: FdaLabel, t: string) {
  const of = r.openfda || {};
  const gn = (of.generic_name || []).map(norm);
  const bn = (of.brand_name || []).map(norm);
  let s = 0;
  if (gn.includes(t)) s += 60; else if (bn.includes(t)) s += 50; else if (gn.some((g) => g.startsWith(t))) s += 30;
  if (gn.some((g) => g.includes(' and ')) && !t.includes(' and ')) s -= 50;
  if ((of.product_type || []).includes('HUMAN PRESCRIPTION DRUG')) s += 15;
  if ((of.application_number || []).some((a) => /^(NDA|BLA)/.test(a))) s += 12;
  s += KEY.filter(([k]) => r[k]).length * 4;
  return s;
}

/** The best FDA label for a generic or brand name, or null. */
export async function fdaLabelFor(name: string): Promise<FdaLabel | null> {
  const t = norm(name);
  const q = encodeURIComponent(`openfda.generic_name:"${name}" openfda.brand_name:"${name}" openfda.substance_name:"${name}"`);
  try {
    const j = await getJSON<{ results: FdaLabel[] }>(`https://api.fda.gov/drug/label.json?search=${q}&limit=25`);
    const best = (j.results || []).map((r) => [scoreFda(r, t), r] as const).sort((a, b) => b[0] - a[0])[0];
    return best ? best[1] : null;
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}

const joinTxt = (a?: string[]) => (a || []).join('\n').replace(/[ \t]{2,}/g, ' ').trim();

// ── RxNorm ───────────────────────────────────────────────────────────
async function rxnorm(term: string) {
  const out: { rxcui: string | null; name: string | null; suggestion: string | null } = { rxcui: null, name: null, suggestion: null };
  try {
    const a = await getJSON<{ approximateGroup?: { candidate?: { rxcui: string; name?: string; source: string }[] } }>(
      `https://rxnav.nlm.nih.gov/REST/approximateTerm.json?term=${encodeURIComponent(term)}&maxEntries=4`);
    const c = a.approximateGroup?.candidate?.[0];
    if (c) {
      out.rxcui = c.rxcui;
      const p = await getJSON<{ properties?: { name: string } }>(`https://rxnav.nlm.nih.gov/REST/rxcui/${c.rxcui}/properties.json`);
      out.name = p.properties?.name ?? null;
    }
  } catch { /* offline or blocked: carry on */ }
  try {
    const s = await getJSON<{ suggestionGroup?: { suggestionList?: { suggestion?: string[] } } }>(
      `https://rxnav.nlm.nih.gov/REST/spellingsuggestions.json?name=${encodeURIComponent(term)}`);
    out.suggestion = s.suggestionGroup?.suggestionList?.suggestion?.[0] ?? null;
  } catch { /* ignore */ }
  return out;
}

// ── Health Canada DPD ────────────────────────────────────────────────
const DPD = 'https://health-products.canada.ca/api/drug';
interface DpdProduct { drug_code: number; drug_identification_number: string; brand_name: string; company_name: string; class_name: string }

async function healthCanada(term: string): Promise<DrugData['canada']> {
  const ingr = await getJSON<{ drug_code: number; ingredient_name: string; strength: string; strength_unit: string }[]>(
    `${DPD}/activeingredient/?lang=en&type=json&ingredientname=${encodeURIComponent(term)}`).catch(() => []);
  let codes = [...new Set(ingr.map((i) => i.drug_code))];
  const strengths = new Map(ingr.map((i) => [i.drug_code, `${i.strength} ${i.strength_unit}`.trim()]));
  let byBrand: DpdProduct[] = [];
  if (!codes.length) {
    byBrand = await getJSON<DpdProduct[]>(`${DPD}/drugproduct/?lang=en&type=json&brandname=${encodeURIComponent(term)}`).catch(() => []);
    codes = byBrand.map((p) => p.drug_code);
  }
  if (!codes.length) return null;
  const pick = codes.slice(0, 24);
  const rows = await Promise.all(pick.map(async (code) => {
    const [prod, status, route, form, sched] = await Promise.all([
      byBrand.find((p) => p.drug_code === code) ?? getJSON<DpdProduct[]>(`${DPD}/drugproduct/?lang=en&type=json&id=${code}`).then((a) => (Array.isArray(a) ? a[0] : a)).catch(() => null),
      getJSON<{ status: string }>(`${DPD}/status/?lang=en&type=json&id=${code}`).catch(() => null),
      getJSON<{ route_of_administration_name: string }[]>(`${DPD}/route/?lang=en&type=json&id=${code}`).catch(() => []),
      getJSON<{ pharmaceutical_form_name: string }[]>(`${DPD}/form/?lang=en&type=json&id=${code}`).catch(() => []),
      getJSON<{ schedule_name: string }[]>(`${DPD}/schedule/?lang=en&type=json&id=${code}`).catch(() => []),
    ]);
    return { prod, status: status?.status, route: route.map((r) => r.route_of_administration_name), form: form.map((f) => f.pharmaceutical_form_name), sched: sched.map((s) => s.schedule_name) };
  }));
  const marketed = rows.filter((r) => r.prod && (r.prod as DpdProduct).class_name === 'Human');
  const uniq = <T,>(a: T[]) => [...new Set(a)];
  const tc = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\b(Usp|Bp|Hcl|Iv|Im)\b/g, (m) => m.toUpperCase());
  return {
    products: codes.length,
    brands: uniq(marketed.map((r) => tc((r.prod as DpdProduct).brand_name))).slice(0, 20),
    schedules: uniq(marketed.flatMap((r) => r.sched)),
    routes: uniq(marketed.flatMap((r) => r.route)),
    forms: uniq(marketed.flatMap((r) => r.form)),
    atc: null,
    sample: marketed.slice(0, 14).map((r) => {
      const p = r.prod as DpdProduct;
      return { din: p.drug_identification_number, brand: tc(p.brand_name), company: tc(p.company_name), strength: strengths.get(p.drug_code), form: r.form.join(', '), route: r.route.join(', '), code: p.drug_code, status: r.status };
    }),
  };
}

// ── MedlinePlus Connect ──────────────────────────────────────────────
async function medline(rxcui: string | null): Promise<DrugData['medline']> {
  if (!rxcui) return null;
  try {
    const j = await getJSON<{ feed: { entry?: { title: { _value: string }; link: { href: string }[]; summary?: { _value: string } }[] } }>(
      `https://connect.medlineplus.gov/service?mainSearchCriteria.v.cs=2.16.840.1.113883.6.88&mainSearchCriteria.v.c=${rxcui}&knowledgeResponseType=application/json`);
    const e = j.feed.entry?.[0];
    if (!e) return null;
    const tmp = document.createElement('div');
    tmp.innerHTML = e.summary?._value || '';
    return { title: e.title._value, url: e.link[0].href.replace(/\?utm_.*$/, ''), summary: (tmp.textContent || '').trim() };
  } catch { return null; }
}

export type LiveStep = 'rxnorm' | 'fda' | 'canada' | 'medline';

/** Look a medication up live in official sources and shape it like a library entry. */
export async function liveLookup(term: string, onStep: (s: LiveStep, ok: boolean) => void): Promise<DrugData | null> {
  const rx = await rxnorm(term);
  onStep('rxnorm', !!rx.rxcui);
  const name = rx.name || term;
  const [label, canada, ml] = await Promise.all([
    fdaLabelFor(name).catch(() => null).then((l) => { onStep('fda', !!l); return l; }),
    healthCanada(name).catch(() => null).then((c) => (c ? c : name !== term ? healthCanada(term).catch(() => null) : null)).then((c) => { onStep('canada', !!c); return c; }),
    medline(rx.rxcui).then((m) => { onStep('medline', !!m); return m; }),
  ]);
  if (!label && !canada && !ml) return null;
  const of = label?.openfda || {};
  const sections: Section[] = label ? KEY.filter(([k]) => label[k]).map(([k, l]) => ({ k, label: l, text: joinTxt(label[k]) })) : [];
  const display = (of.generic_name?.[0] || name).toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
  const sources: DrugData['sources'] = [];
  if (label?.set_id) sources.push({ name: 'FDA label (DailyMed)', url: `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${label.set_id}`, note: `${of.manufacturer_name?.[0] || ''} · effective ${label.effective_time || ''}` });
  if (canada) sources.push({ name: 'Health Canada Drug Product Database', url: `https://health-products.canada.ca/dpd-bdpp/search/fast-recherche?lang=eng&term=${encodeURIComponent(name)}`, note: 'Live query of the DPD API' });
  if (ml) sources.push({ name: 'MedlinePlus (NLM)', url: ml.url });
  if (rx.rxcui) sources.push({ name: 'RxNav (NLM RxNorm)', url: `https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&searchTerm=${rx.rxcui}` });
  return {
    id: 'live:' + norm(name), name: display, units: [], live: true, highAlert: null,
    classes: { epc: (of.pharm_class_epc || []).map((c) => c.replace(/ \[EPC\]$/, '')), moa: (of.pharm_class_moa || []).map((c) => c.replace(/ \[MoA\]$/, '')), atc: [] },
    us: label ? { generic: of.generic_name?.[0] || name, brands: [...new Set(of.brand_name || [])].slice(0, 6), route: of.route || [], rxcui: rx.rxcui, setId: label.set_id || '', effective: label.effective_time || '', manufacturer: of.manufacturer_name?.[0] || '', sections } : null,
    canada, interactions: [], sources, medline: ml,
    suggestion: rx.suggestion && norm(rx.suggestion) !== norm(term) ? rx.suggestion : null,
  };
}

// ── Interaction checker ──────────────────────────────────────────────
export interface Side { name: string; id?: string }
export interface IxFinding { from: string; about: string; term: string; via: 'name' | 'class' | 'library'; cls?: string; excerpt: string[]; level: Level; source: string }

/** Names and class phrases a label might use to refer to this drug. */
async function termsFor(side: Side, label: FdaLabel | null, local: DrugData | null) {
  const { classTerms } = await loadRules();
  const names = new Set<string>([side.name]);
  if (local?.us?.generic) names.add(local.us.generic.split(/[ ,]/)[0]);
  for (const b of (local?.us?.brands || label?.openfda?.brand_name || []).slice(0, 4)) if (b.length > 4) names.add(b);
  const epc = local?.classes.epc.length ? local.classes.epc : (label?.openfda?.pharm_class_epc || []).map((c) => c.replace(/ \[EPC\]$/, ''));
  const cls: [string, string][] = [];
  for (const c of epc) for (const t of classTerms[c] || []) cls.push([t, c]);
  return { names: [...names], cls };
}

async function interactionText(side: Side, local: DrugData | null) {
  // The library holds trimmed sections, so the checker always reads the live label text when it can.
  const label = await fdaLabelFor(local?.us?.generic || side.name).catch(() => null);
  const txt = label
    ? ['drug_interactions', 'contraindications', 'boxed_warning', 'warnings_and_cautions', 'warnings', 'precautions'].map((k) => joinTxt(label[k])).join('\n')
    : (local?.us?.sections || []).filter((s) => /interactions|contraindications|boxed|warnings/.test(s.k)).map((s) => s.text).join('\n');
  const src = label?.set_id ? `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${label.set_id}` : local?.sources[0]?.url || '';
  return { label, txt, src, live: !!label };
}

export async function checkPair(a: Side, b: Side) {
  const [la, lb] = await Promise.all([a.id ? loadDrug(a.id).catch(() => null) : null, b.id ? loadDrug(b.id).catch(() => null) : null]);
  const [ta, tb] = await Promise.all([interactionText(a, la), interactionText(b, lb)]);
  const findings: IxFinding[] = [];
  const scan = async (from: Side, fromTxt: typeof ta, about: Side, aboutLabel: FdaLabel | null, aboutLocal: DrugData | null) => {
    if (!fromTxt.txt) return;
    const { names, cls } = await termsFor(about, aboutLabel, aboutLocal);
    for (const n of names) {
      const ex = sentencesWith(fromTxt.txt, n, 3);
      if (ex.length) { findings.push({ from: from.name, about: about.name, term: n, via: 'name', excerpt: ex, level: await levelOf(ex.join(' ')), source: fromTxt.src }); return; }
    }
    for (const [t, c] of cls) {
      const ex = sentencesWith(fromTxt.txt, t, 3);
      if (ex.length) { findings.push({ from: from.name, about: about.name, term: t, via: 'class', cls: c, excerpt: ex, level: await levelOf(ex.join(' ')), source: fromTxt.src }); return; }
    }
  };
  await scan(a, ta, b, tb.label, lb);
  await scan(b, tb, a, ta.label, la);
  // Fall back to the pre-mined library pairs if the live labels couldn't be read.
  if (!findings.length) {
    for (const [x, y, lx] of [[a, b, la], [b, a, lb]] as const) {
      const hit = lx?.interactions.find((i) => i.with === y.id);
      if (hit) findings.push({ from: x.name, about: y.name, term: hit.term, via: 'library', cls: hit.cls, excerpt: hit.excerpt, level: hit.level, source: lx?.sources[0]?.url || '' });
    }
  }
  const order: Level[] = ['contraindicated', 'avoid', 'serious', 'monitor', 'mention'];
  findings.sort((p, q) => order.indexOf(p.level) - order.indexOf(q.level));
  return { findings, read: { a: !!ta.txt, b: !!tb.txt }, live: ta.live || tb.live };
}

export const LEVEL_INFO: Record<Level, { label: string; color: string; icon: string }> = {
  contraindicated: { label: 'Contraindicated', color: '#ff3355', icon: '⛔' },
  avoid: { label: 'Avoid / not recommended', color: '#ff7a45', icon: '🚫' },
  serious: { label: 'Serious', color: '#ffb020', icon: '⚠️' },
  monitor: { label: 'Monitor / adjust', color: '#4cc9ff', icon: '👀' },
  mention: { label: 'Mentioned', color: '#9aa3e0', icon: '💬' },
};
