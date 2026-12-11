// Official sources the tutor may read. The server fetches them itself, so the app
// can't make it read anything else, and admins can only cite pages from these sites.

export const SOURCE_HOSTS = [
  'nih.gov', 'cdc.gov', 'medlineplus.gov', 'fda.gov', 'canada.ca', 'ncsbn.org', 'who.int',
  'caccn.ca', 'heartandstroke.ca', 'ismpcanada.ca', 'ismp-canada.org', 'cna-aiic.ca',
  // Canadian nursing regulators
  'cno.org', 'oiiq.org', 'bccnm.ca', 'nurses.ab.ca', 'crns.ca', 'crnm.mb.ca', 'nanb.nb.ca',
  'nsnmr.ca', 'crnpei.ca', 'nlcn.ca', 'cnnn.ca', 'yukonnurses.ca',
  // BCcampus open textbooks (CC BY 4.0), e.g. Clinical Procedures for Safer Patient Care
  'opentextbc.ca',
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
const CACHE_MS = 6 * 3600_000;
const CACHE_MAX = 300;
const cache = new Map<string, { at: number; doc: Doc | null }>();

async function cached(key: string, load: () => Promise<Doc | null>): Promise<Doc | null> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.doc;
  const doc = await load().catch(() => null);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!); // drop the oldest
  cache.set(key, { at: Date.now(), doc });
  return doc;
}

// The time limit covers reading the body too, so a slow site cannot stall an answer
// (the API gives up after 30 seconds).
function get(url: string, ms = 8000): Promise<Response> {
  return fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'MyCoolNurse/1.0 (education)' } });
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
    .replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&#\d+;/g, ' ')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').replace(/^\s*-?\s*$/gm, '').replace(/\n+/g, '\n').trim();
}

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

const LABEL_SECTIONS: [string, string][] = [
  ['boxed_warning', 'Boxed warning'], ['indications_and_usage', 'Indications and usage'], ['dosage_and_administration', 'Dosage and administration'],
  ['contraindications', 'Contraindications'], ['warnings_and_cautions', 'Warnings and precautions'], ['warnings', 'Warnings'],
  ['adverse_reactions', 'Adverse reactions'], ['drug_interactions', 'Drug interactions'], ['use_in_specific_populations', 'Use in specific populations'], ['overdosage', 'Overdosage'],
];

/** The FDA label for a generic name, from openFDA (public domain). */
export function fetchLabel(name: string): Promise<Doc | null> {
  const clean = name.replace(/["\\]/g, '').trim().slice(0, 80);
  if (!clean) return Promise.resolve(null);
  return cached('label:' + clean.toLowerCase(), async () => {
    const q = encodeURIComponent(`openfda.generic_name:"${clean}"`);
    const r = await get(`https://api.fda.gov/drug/label.json?search=${q}&limit=1`);
    if (!r.ok) return null;
    const res = ((await r.json()) as { results?: Record<string, unknown>[] }).results?.[0];
    if (!res) return null;
    const parts = LABEL_SECTIONS.flatMap(([k, label]) => {
      const v = res[k];
      return Array.isArray(v) && v.length ? [`${label}: ${v.join(' ').replace(/\s+/g, ' ')}`] : [];
    });
    const setId = typeof res.set_id === 'string' ? res.set_id : '';
    return {
      title: `FDA label: ${clean} (US label; the Canadian product monograph can differ)`,
      url: setId ? `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${setId}` : 'https://open.fda.gov/apis/drug/label/',
      text: parts.join('\n\n').slice(0, MAX_PAGE * 2),
    };
  });
}

export async function gatherDocs(urls: string[] = [], drug?: string): Promise<Doc[]> {
  const pages = urls.filter(isOfficialUrl).slice(0, 3);
  const docs = await Promise.all([...pages.map(fetchPage), drug ? fetchLabel(drug) : Promise.resolve(null)]);
  return docs.filter((d): d is Doc => !!d);
}
