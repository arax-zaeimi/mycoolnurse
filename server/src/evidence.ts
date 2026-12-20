// The proof behind AI-written content. The AI may only say what an official text says, so every
// claim comes with a quote, and the server checks: the quote really is in the text, and every
// number in the claim is in the quote. What fails is dropped, never shown.

export interface TextDoc { title: string; url: string; text: string }

/**
 * Text reduced to what matters for "is this the same sentence": lower case, no layout, no
 * punctuation. Decimal points, %, / and comparison signs stay, because they change a dose.
 */
export const flat = (t: string) => t.toLowerCase()
  .replace(/[μµ]/g, 'u').replace(/(\d),(?=\d{3}\b)/g, '$1')
  .replace(/\.(?!\d)/g, ' ').replace(/[^\p{L}\p{N}.%/<>≥≤=+°]+/gu, ' ').replace(/\s+/g, ' ').trim();

const flatDocs = new WeakMap<TextDoc, string>();
function flatDoc(d: TextDoc) {
  let f = flatDocs.get(d);
  if (f === undefined) flatDocs.set(d, (f = ` ${flat(d.text)} `));
  return f;
}

/** Whether the quote appears, word for word, in the document. */
export function quoted(d: TextDoc | undefined, quote: string): boolean {
  const q = flat(quote);
  return !!d && q.length >= 12 && flatDoc(d).includes(` ${q} `);
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** Every number in a text, as numbers ("1,000" is 1000). `words`: also "two" → 2. */
export function numbersIn(t: string, words = false): number[] {
  const out = (t.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?|\.\d+/g) || []).map(Number);
  if (words) for (const w of t.toLowerCase().match(/[a-z]+/g) || []) { const n = WORDS.indexOf(w); if (n >= 0) out.push(n); }
  return out;
}

/** Whether every number in the claim is in the quote too. A changed or added number is never let through. */
export function numbersHold(claim: string, quote: string): boolean {
  const have = new Set(numbersIn(quote, true));
  return numbersIn(claim).every((n) => have.has(n));
}
