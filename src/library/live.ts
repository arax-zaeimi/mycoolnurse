// Live lookups for drugs the built-in library doesn't have. Every source is a government or
// national-library service that allows browser access:
//   NLM RxNorm (spelling + normalization), openFDA drug labels (FDA SPL),
//   Health Canada Drug Product Database API, NLM MedlinePlus Connect.
import { getJSON, type DrugData, type Section } from './data';
import { norm } from './search';

// ── openFDA ──────────────────────────────────────────────────────────
/** Label sections shown on a drug page, in order. */
const KEY: [string, string][] = [
  ['boxed_warning', 'Boxed warning'], ['indications_and_usage', 'Indications & usage'],
  ['dosage_and_administration', 'Dosage & administration'], ['dosage_forms_and_strengths', 'Dosage forms & strengths'],
  ['contraindications', 'Contraindications'], ['warnings_and_cautions', 'Warnings & precautions'], ['warnings', 'Warnings'],
  ['precautions', 'Precautions'], ['adverse_reactions', 'Adverse reactions'], ['drug_interactions', 'Drug interactions'],
  ['use_in_specific_populations', 'Use in specific populations'], ['pregnancy', 'Pregnancy'], ['pediatric_use', 'Pediatric use'],
  ['geriatric_use', 'Geriatric use'], ['overdosage', 'Overdosage'], ['mechanism_of_action', 'Mechanism of action'],
  ['information_for_patients', 'Patient counselling'],
];

export type FdaLabel = Record<string, string[] | undefined> & { openfda?: Record<string, string[]>; set_id?: string; effective_time?: string };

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

export const joinTxt = (a?: string[]) => (a || []).join('\n').replace(/[ \t]{2,}/g, ' ').trim();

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

/** Products whose details are fetched. Kept small: the DPD API throttles bursts of requests. */
const DPD_DETAIL_LIMIT = 10;

interface DpdDetails { prod: DpdProduct | null; status?: string; route: string[]; form: string[]; sched: string[] }

const titleCase = (s: string) => s.toLowerCase()
  .replace(/\b([a-z])/g, (m) => m.toUpperCase())
  .replace(/\b(Usp|Bp|Hcl|Iv|Im)\b/g, (m) => m.toUpperCase());
const unique = <T,>(a: T[]) => [...new Set(a)];
const dpd = <T,>(path: string, fallback: T) => getJSON<T>(`${DPD}/${path}`).catch(() => fallback);

/** The DPD drug codes for an ingredient (or, failing that, a brand name). */
async function findProducts(term: string) {
  const q = encodeURIComponent(term);
  const ingredients = await dpd<{ drug_code: number; strength: string; strength_unit: string }[]>(`activeingredient/?lang=en&type=json&ingredientname=${q}`, []);
  if (ingredients.length) {
    return {
      codes: unique(ingredients.map((i) => i.drug_code)),
      strengths: new Map(ingredients.map((i) => [i.drug_code, `${i.strength} ${i.strength_unit}`.trim()])),
      known: [] as DpdProduct[],
    };
  }
  const known = await dpd<DpdProduct[]>(`drugproduct/?lang=en&type=json&brandname=${q}`, []);
  return { codes: known.map((p) => p.drug_code), strengths: new Map<number, string>(), known };
}

async function productDetails(code: number, known?: DpdProduct): Promise<DpdDetails> {
  const id = `lang=en&type=json&id=${code}`;
  const [prod, status, route, form, sched] = await Promise.all([
    known ?? dpd<DpdProduct[] | DpdProduct | null>(`drugproduct/?${id}`, null).then((a) => (Array.isArray(a) ? a[0] ?? null : a)),
    dpd<{ status: string } | null>(`status/?${id}`, null),
    dpd<{ route_of_administration_name: string }[]>(`route/?${id}`, []),
    dpd<{ pharmaceutical_form_name: string }[]>(`form/?${id}`, []),
    dpd<{ schedule_name: string }[]>(`schedule/?${id}`, []),
  ]);
  return {
    prod, status: status?.status,
    route: route.map((r) => r.route_of_administration_name),
    form: form.map((f) => f.pharmaceutical_form_name),
    sched: sched.map((s) => s.schedule_name),
  };
}

async function healthCanada(term: string): Promise<DrugData['canada']> {
  const { codes, strengths, known } = await findProducts(term);
  if (!codes.length) return null;

  const details: DpdDetails[] = [];
  for (const code of codes.slice(0, DPD_DETAIL_LIMIT)) {
    details.push(await productDetails(code, known.find((p) => p.drug_code === code)));
  }
  const human = details.filter((d): d is DpdDetails & { prod: DpdProduct } => d.prod?.class_name === 'Human');

  return {
    products: codes.length,
    brands: unique(human.map((d) => titleCase(d.prod.brand_name))),
    schedules: unique(human.flatMap((d) => d.sched)),
    routes: unique(human.flatMap((d) => d.route)),
    forms: unique(human.flatMap((d) => d.form)),
    atc: null,
    sample: human.map(({ prod: p, form, route, status }) => ({
      din: p.drug_identification_number, brand: titleCase(p.brand_name), company: titleCase(p.company_name),
      strength: strengths.get(p.drug_code), form: form.join(', '), route: route.join(', '), code: p.drug_code, status,
    })),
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
