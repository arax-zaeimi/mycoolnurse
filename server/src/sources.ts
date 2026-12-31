// Official sources the tutor may read. The server fetches them itself, so the app
// can't make it read anything else, and admins can only cite pages from these sites.

import { pageByUrl, pageDoc } from './learn/atlas.js';
import { span } from './telemetry.js';

export const SOURCE_HOSTS = [
  'nih.gov', 'cdc.gov', 'medlineplus.gov', 'fda.gov', 'canada.ca', 'ncsbn.org', 'who.int',
  'caccn.ca', 'heartandstroke.ca', 'ismpcanada.ca', 'ismp-canada.org', 'cna-aiic.ca',
  // Canadian nursing regulators
  'cno.org', 'oiiq.org', 'bccnm.ca', 'nurses.ab.ca', 'crns.ca', 'crnm.mb.ca', 'nanb.nb.ca',
  'nsnmr.ca', 'crnpei.ca', 'nlcn.ca', 'cnnn.ca', 'yukonnurses.ca',
  // BCcampus open textbooks (CC BY 4.0), e.g. Clinical Procedures for Safer Patient Care
  'opentextbc.ca',
  // Open RN nursing textbooks (WisTech Open, CC BY 4.0): the handbook's disease pages quote them
  'wtcs.pressbooks.pub',
  // National clinical guides on blood clots
  'thrombosiscanada.ca',
];

export function isOfficialUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && SOURCE_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith('.' + h));
  } catch { return false; }
}

export interface Doc { title: string; url: string; text: string }

const MAX_PAGE = 24000;

// Pages and labels change rarely, so each server keeps recent ones for a few hours.
// "Not found" is kept for minutes only: the site may just have been slow.
const CACHE_MS = 6 * 3600_000;
const MISS_MS = 5 * 60_000;
const CACHE_MAX = 300;
const cache = new Map<string, { at: number; value: unknown }>();

async function cached<T>(key: string, load: () => Promise<T | null>): Promise<T | null> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < (hit.value === null ? MISS_MS : CACHE_MS)) return hit.value as T | null;
  const value = await load().catch(() => null);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!); // drop the oldest
  cache.set(key, { at: Date.now(), value });
  return value;
}

// The time limit covers reading the body too, so a slow site cannot stall an answer
// (the API gives up after 30 seconds).
function get(url: string, ms = 8000): Promise<Response> {
  const u = new URL(url);
  // The span names the site and the path, never the query (it may hold what a nurse searched for).
  return span(`GET ${u.hostname}`, { 'server.address': u.hostname, 'url.path': u.pathname }, async (sp) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'MyCoolNurse/1.0 (education)' } });
    sp.setAttribute('http.response.status_code', r.status);
    return r;
  });
}

// Menus, breadcrumbs, share bars and sidebars repeat on every page: they cost
// tokens and the AI could quote them, so they are cut before the text is used.
const CHROME = /\b(class|id|role|aria-label)="[^"]*\b(nav|navigation|navbar|subnav|menu|breadcrumbs?|sidebar|share|social|addtoany|toolbar|skip|language|pager|footer|header)\b[^"]*"/i;

function dropChrome(html: string): string {
  const open = /<([a-z][a-z0-9]*)\b[^>]*>/gi;
  let out = '', from = 0, m: RegExpExecArray | null;
  while ((m = open.exec(html))) {
    if (!CHROME.test(m[0]) || m[0].endsWith('/>')) continue;
    const tag = m[1].toLowerCase(), re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    re.lastIndex = open.lastIndex;
    let depth = 1, t: RegExpExecArray | null, end = html.length;
    while (depth && (t = re.exec(html))) { depth += t[1] ? -1 : 1; if (!depth) end = re.lastIndex; }
    out += html.slice(from, m.index) + ' ';
    from = end; open.lastIndex = end;
  }
  return out + html.slice(from);
}

export function htmlToText(html: string): string {
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] || html.match(/<article[\s\S]*?<\/article>/i)?.[0] || html;
  return dropChrome(main.replace(/<(script|style|nav|header|footer|form|svg|noscript|aside)[\s\S]*?<\/\1>/gi, ' '))
    .replace(/<li[^>]*>/gi, '\n- ').replace(/<\/(p|div|h[1-6]|li|tr|section)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&[mn]dash;|&#821[12];/g, '-').replace(/&#\d+;/g, ' ')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').replace(/^\s*-?\s*$/gm, '').replace(/\n+/g, '\n').trim();
}

/** An official page: a BCcampus textbook page from the app's own copy, anything else from its site. */
export const readPage = (url: string): Promise<Doc | null> => {
  const own = pageByUrl(url);
  return own ? Promise.resolve(pageDoc(own.id)) : fetchPage(url);
};

export function fetchPage(url: string): Promise<Doc | null> {
  if (!isOfficialUrl(url)) return Promise.resolve(null);
  return cached('page:' + url, async () => {
    const r = await get(url);
    // Redirects are followed, so check where we ended up is still an official site.
    if (!r.ok || (r.url && !isOfficialUrl(r.url))) return null;
    // Only web pages: a PDF read as text is noise the AI could "quote".
    const type = r.headers.get('content-type') || '';
    if (type && !/html|text\/plain/i.test(type)) return null;
    const html = await r.text();
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || url).replace(/\s+/g, ' ').trim();
    const text = htmlToText(html).slice(0, MAX_PAGE);
    return text.length > 200 ? { title, url, text } : null;
  });
}

// The parts of a label the AI reads, the ones a nurse acts on first.
const LABEL_SECTIONS: [string, string][] = [
  ['boxed_warning', 'Boxed warning'], ['indications_and_usage', 'Indications and usage'], ['dosage_and_administration', 'Dosage and administration'],
  ['contraindications', 'Contraindications'], ['warnings_and_cautions', 'Warnings and precautions'], ['warnings', 'Warnings'], ['precautions', 'Precautions'],
  ['adverse_reactions', 'Adverse reactions'], ['drug_interactions', 'Drug interactions'], ['use_in_specific_populations', 'Use in specific populations'], ['overdosage', 'Overdosage'],
  ['clinical_pharmacology', 'Clinical pharmacology'], ['mechanism_of_action', 'Mechanism of action'], ['pharmacodynamics', 'Pharmacodynamics'], ['pharmacokinetics', 'Pharmacokinetics'],
  ['dosage_forms_and_strengths', 'Dosage forms and strengths'], ['how_supplied', 'How supplied'], ['storage_and_handling', 'Storage and handling'], ['information_for_patients', 'Information for patients'],
];
const SECTION_CHARS = 18000;

export interface Label extends Doc { setId: string; routes: string[] }
interface FdaLabel { set_id?: string; effective_time?: string; openfda?: { generic_name?: string[]; route?: string[]; product_type?: string[] }; [section: string]: unknown }

const ingredients = (r: FdaLabel) => (r.openfda?.generic_name?.[0] || '').split(/,| and /i).length;

/**
 * The labels that are really about this drug, best first. A name search also finds products
 * that only contain it (combinations, and homeopathic mixtures listing "norepinephrine").
 */
export function rankLabels(results: FdaLabel[], name: string): FdaLabel[] {
  const wanted = name.split(/,| and |\//i).length;
  const rank = (r: FdaLabel) =>
    (ingredients(r) === wanted ? 8 : 0) + (r.openfda?.product_type?.some((t) => /PRESCRIPTION/i.test(t)) ? 4 : 0)
    + (r.clinical_pharmacology ? 2 : 0) + Number(r.effective_time || 0) / 1e8;
  return results.filter((r) => ingredients(r) <= wanted + 1 && !/homeopath/i.test(JSON.stringify(r))).sort((a, b) => rank(b) - rank(a));
}

/** The FDA labels for a generic name, from openFDA (public domain): the best one, and one for another route (IV and oral) if there is one. */
export async function fetchLabels(name: string): Promise<Label[]> {
  const clean = name.replace(/["\\]/g, '').trim().slice(0, 80);
  if (!clean) return [];
  return (await cached('label:' + clean.toLowerCase(), async () => {
    const q = encodeURIComponent(`openfda.generic_name:"${clean}"`);
    const r = await get(`https://api.fda.gov/drug/label.json?search=${q}&limit=20`);
    if (!r.ok) return null;
    const found = rankLabels(((await r.json()) as { results?: FdaLabel[] }).results || [], clean);
    const routesOf = (x: FdaLabel) => x.openfda?.route || [];
    const first = found[0];
    if (!first) return null;
    const other = found.find((x) => routesOf(x).length && !routesOf(x).some((k) => routesOf(first).includes(k)));
    return [first, ...(other ? [other] : [])].map((x): Label => {
      const routes = routesOf(x), setId = typeof x.set_id === 'string' ? x.set_id : '';
      return {
        setId, routes,
        title: `FDA label: ${clean}${routes.length ? `, ${routes.join(' / ').toLowerCase()}` : ''} (US label; the Canadian product monograph can differ)`,
        url: setId ? `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${setId}` : 'https://open.fda.gov/apis/drug/label/',
        text: LABEL_SECTIONS.flatMap(([k, label]) => { const v = x[k]; return Array.isArray(v) && v.length ? [`${label}: ${v.join(' ').replace(/\s+/g, ' ').slice(0, SECTION_CHARS)}`] : []; }).join('\n\n'),
      };
    });
  })) || [];
}

export async function fetchLabel(name: string): Promise<Doc | null> {
  const l = (await fetchLabels(name))[0];
  return l ? { title: l.title, url: l.url, text: l.text.slice(0, MAX_PAGE * 2) } : null;
}

/** The pictures a manufacturer filed with a label: the package, the vial, the structure. */
export async function labelPictures(setId: string): Promise<string[]> {
  if (!/^[\w-]{20,60}$/.test(setId)) return [];
  return (await cached('media:' + setId, async () => {
    const r = await get(`https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/${setId}/media.json`);
    if (!r.ok) return null;
    const media = ((await r.json()) as { data?: { media?: { mime_type?: string; url?: string }[] } }).data?.media || [];
    return media.filter((m) => /^image\//.test(m.mime_type || '') && m.url?.startsWith('https://dailymed.nlm.nih.gov/')).map((m) => m.url!).slice(0, 6);
  })) || [];
}

const unescape = (t: string) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');

/** The MedlinePlus page (US National Library of Medicine, public domain) that best matches a condition or a test. */
export function fetchTopic(term: string): Promise<Doc | null> {
  const clean = term.replace(/[^\p{L}\p{N} -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (clean.length < 3) return Promise.resolve(null);
  return cached('topic:' + clean.toLowerCase(), async () => {
    const words = clean.split(' ');
    // Every word must match, so a longer term often finds nothing: "atrial fibrillation monitoring" → "atrial fibrillation".
    const shorter = () => (words.length > 2 ? fetchTopic(words.slice(0, -1).join(' ')) : null);
    const r = await get(`https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&retmax=1&term=${encodeURIComponent(clean)}`);
    if (!r.ok) return null;
    const doc = (await r.text()).match(/<document [^>]*url="(https:\/\/medlineplus\.gov\/[^"]+)"[^>]*>([\s\S]*?)<\/document>/);
    const field = (name: string) => htmlToText(unescape(doc?.[2].match(new RegExp(`<content name="${name}">([\\s\\S]*?)</content>`))?.[1] || '').replace(/<\/?span[^>]*>/g, ''));
    if (!doc) return shorter();
    const text = field('FullSummary');
    return text.length > 200 ? { title: `${field('title')} (MedlinePlus, US National Library of Medicine)`, url: doc[1], text } : null;
  });
}

export async function gatherDocs(urls: string[] = [], drug?: string): Promise<Doc[]> {
  const pages = urls.filter(isOfficialUrl).slice(0, 3);
  const docs = await Promise.all([...pages.map(readPage), drug ? fetchLabel(drug) : Promise.resolve(null)]);
  return docs.filter((d): d is Doc => !!d);
}

const DPD = 'https://health-products.canada.ca/api/drug';

/**
 * Canadian brand names for a drug, from Health Canada's Drug Product Database: the most common
 * ones that are not just the generic name with a maker's prefix. Empty when the database does not answer.
 */
export async function fetchBrands(name: string): Promise<string[]> {
  const clean = name.replace(/[^\p{L}\p{N} -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).toLowerCase();
  if (clean.length < 3) return [];
  return (await cached('brands:' + clean, async () => {
    const found = await get(`${DPD}/activeingredient/?lang=en&type=json&ingredientname=${encodeURIComponent(clean)}`);
    if (!found.ok) return null;
    const codes = [...new Set(((await found.json()) as { drug_code?: number }[]).map((r) => r.drug_code).filter((c): c is number => typeof c === 'number'))].slice(0, 12);
    const counts = new Map<string, number>();
    for (const code of codes) {
      const r = await get(`${DPD}/drugproduct/?lang=en&type=json&id=${code}`).catch(() => null);
      if (!r?.ok) continue;
      const body = (await r.json().catch(() => null)) as { brand_name?: string } | { brand_name?: string }[] | null;
      for (const p of Array.isArray(body) ? body : body ? [body] : []) {
        // "KEFZOL ADD-VANTAGE INJ 1GM/VIAL" is one brand: Kefzol.
        const b = (p.brand_name || '').trim().split(/\s+/)[0]?.replace(/[^\p{L}\p{N}-]+$/u, '') || '';
        if (b.length >= 3 && !b.toLowerCase().includes(clean)) counts.set(b, (counts.get(b) || 0) + 1);
      }
    }
    const title = (b: string) => b.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase());
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([b]) => title(b));
  })) || [];
}
