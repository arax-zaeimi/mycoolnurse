// Reads drug-label text for interactions: cuts it into sentences and rates each one by its wording.
// Used by the live checker (interactions.ts) and by scripts/build-library.mjs, so both agree.

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Labels pack headings, bullets and section numbers into one run of text. Each starts a new passage,
// otherwise one drug picks up the "contraindicated" written about its neighbour.
const PASSAGE = new RegExp([
  String.raw`\n`,
  String.raw`\s+(?=\d{1,2}\.\d{1,2}\s+[A-Z])`, // "… 7.2 Apomorphine"
  String.raw`\s+(?=•)`,
  String.raw`(?<=\(\s?\d{1,2}(?:\.\d{1,2})?(?:\s?,\s?\d{1,2}(?:\.\d{1,2})?)*\s?\))\s+(?=[A-Z])`, // "… ( 7 ) Use caution"
].join('|'));
// A table row's title has no punctuation before it: "… linezolid Opioid Analgesics Clinical Impact:".
const ROW_TITLE = /\b[A-Z][\w/()-]*,? (?:(?:[A-Z(][\w/()-]*|and|or|of|with),? )*(?=Clinical Impact)/g;
const SENTENCE_END = /(?<=[.;:])(?<!\be\.g\.|\bi\.e\.|\bvs\.|\bSt\.)\s+(?=[A-Z(•\[\d])/;
// What to do about it often comes in the next sentence: "… risk of bradycardia. Monitor patients closely."
const FOLLOW_UP = /^(?:Intervention|Prevention or Management|Clinical Implication|Monitor|Closely|Frequently|Carefully|Avoid|Consider|Reduce|Adjust|Therefore|Use caution|If |When )/;

/** The label as passages (one per heading or bullet), each a list of sentences. */
function passages(text) {
  return text.replace(/\s+/g, ' ').replace(ROW_TITLE, '\n$&').split(PASSAGE).map((block) => {
    const out = [];
    let head = '';
    for (const piece of block.split(SENTENCE_END)) {
      const s = `${head} ${piece}`.trim();
      // A heading on its own says nothing: it belongs to what follows it.
      if (s.endsWith(':') || (s.length < 30 && !s.endsWith('.'))) head = s;
      else { out.push(s); head = ''; }
    }
    return head ? [...out, head] : out;
  }).filter((p) => p.length);
}

export const splitSentences = (text) => passages(text).flat();

// "No dose adjustment is recommended" and "did not affect the levels" ask for nothing.
const CHANGE = String.raw`(?:adjustments?|modifications?)(?: (?:of|for|to|in) [\w' -]{1,60}?)?(?: is| are)?`;
const NOTHING_TO_DO = new RegExp([
  String.raw`\bno (?:[\w-]+ ){0,3}?${CHANGE}(?: necessary| needed| required| recommended)?`,
  String.raw`(?:dos(?:e|age|ing) )?${CHANGE} not (?:recommended|necessary|needed|required)`,
  String.raw`\b(?:did|does|do) not (?:[\w-]+ ){0,3}?(?:affect|alter|change|increase|decrease)[^.;]*`,
  String.raw`\bno (?:[\w-]+ ){0,2}?(?:significant|relevant|meaningful) (?:effect|change|interaction)s?[^.;]*`,
  // About who must not take the drug at all, not about the other drug.
  String.raw`\bcontraindicated in patients with (?!concomitant)[^.;]*`,
  // The one row we know of that a rule can't read: omeprazole's triple therapy warns about clarithromycin only.
  String.raw`\bconcomitant administration of clarithromycin with other drugs[^.]*`,
].join('|'), 'gi');

// "Do not give within 2 hours of …" is about timing the doses, not about never giving both.
const SPACING = /\bdo not (?:administer|take|give)[^.;]{0,60}?within (?:\d|1\d) hours?/gi;

/** Most serious first. */
export const RANK = ['contraindicated', 'avoid', 'serious', 'monitor', 'mention'];

/** The level of one sentence. `levels` is [regex source, flags, level], most serious first. */
export function levelOf(sentence, levels) {
  const text = sentence.replace(NOTHING_TO_DO, ' ').replace(SPACING, ' adjust the timing ');
  for (const [src, flags, level] of levels) if (new RegExp(src, flags).test(text)) return level;
  return 'mention';
}

/** Cuts a long sentence down to the part around the drug it is quoted for. */
function around(s, at, max) {
  if (s.length <= max) return s;
  const from = Math.max(0, Math.min(at - Math.floor(max / 3), s.length - max));
  return (from ? '…' : '') + s.slice(from, from + max).trim() + (from + max < s.length ? '…' : '');
}

/** A full opioid agonist is not what "mixed and partial agonist opioid analgesics" means. */
export const notThisClass = (cls) => (cls === 'Opioid Agonist' ? /(?:mixed|partial)[- ]agonist/i : undefined);

/**
 * The sentences that name `term`, the most serious first, and the level of the worst one.
 * Null when the text never names it.
 */
export function mentions(text, term, levels, { max = 2, minLength = 20, followUps = true, skip } = {}) {
  const re = new RegExp(`\\b${escapeRe(term)}\\b`, 'i');
  const found = [];
  for (const passage of passages(text)) {
    passage.forEach((sentence, i) => {
      // Skip table fragments from label Highlights such as "Risk of lithium toxicity (7.1) • Lithium:".
      if (sentence.length <= minLength || !re.test(sentence) || skip?.test(sentence)) return;
      let from = i, to = i + 1;
      // A list of examples belongs to the instruction written just before it.
      if (followUps && /^Examples/.test(sentence)) {
        // Back to the nearest one that asks for something.
        while (from && levelOf(passage[from], levels) === 'mention') from--;
        if (from < i) to = i + 1;
      }
      while (followUps && FOLLOW_UP.test(passage[to] || '')) to++;
      const said = passage.slice(from, to);
      const level = said.map((s) => levelOf(s, levels)).sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b))[0];
      const quote = said.join(' ');
      found.push({ level, quote: around(quote, quote.search(re), 420) });
    });
  }
  if (!found.length) return null;
  found.sort((a, b) => RANK.indexOf(a.level) - RANK.indexOf(b.level));
  return { level: found[0].level, excerpt: [...new Set(found.map((f) => f.quote))].slice(0, max) };
}
