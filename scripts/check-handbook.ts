// Opens every page the handbook quotes and looks for each quote, word for word:
//   npm run check:handbook            all pages
//   npm run check:handbook -- hf dka  only these keys of src/data/handbook/sources.ts
// Pages change: run it after editing the handbook, and now and then. It needs the internet, so it
// isn't part of `npm test` (which checks the label quotes and everything else offline).
import { SOURCES } from '../src/data/handbook/sources';
import { ALL_FACTS } from '../src/data/handbook/facts';
import { htmlToText, isOfficialUrl } from '../server/src/sources';
import { quoted } from '../server/src/evidence';

const only = process.argv.slice(2);
const keys = [...new Set(ALL_FACTS.map((f) => f.src))].filter((k) => !k.startsWith('fda:') && (!only.length || only.includes(k)));
let missing = 0;
const unread: string[] = [];

async function check(key: string) {
  const { url } = SOURCES[key];
  const r = await fetch(url, { signal: AbortSignal.timeout(25_000), headers: { 'User-Agent': 'Mozilla/5.0 (education reader)' } }).catch(() => null);
  if (!r?.ok || !isOfficialUrl(r.url)) { unread.push(`${key} (${r?.status || 'no answer'}) ${url}`); return; }
  // Footnote numbers sit inside sentences: drop them before reading the text.
  const doc = { title: key, url, text: htmlToText((await r.text()).replace(/<sup[\s\S]*?<\/sup>/gi, ' ')) };
  for (const f of ALL_FACTS.filter((x) => x.src === key && !quoted(doc, x.quote))) {
    missing++;
    console.log(`✗ ${f.where} / ${key}: “${f.quote}”`);
  }
}

// Two at a time, with a pause: these are public services, and the textbook site turns away a reader in a hurry.
const queue = [...keys];
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let k = queue.shift(); k; k = queue.shift()) { await check(k); await new Promise((r) => setTimeout(r, 800)); }
}));

unread.forEach((u) => console.log(`? couldn't open ${u}`));
console.log(`${ALL_FACTS.filter((f) => keys.includes(f.src)).length} quotes on ${keys.length} pages: ${missing} not found, ${unread.length} pages not opened.`);
process.exitCode = missing || unread.length ? 1 : 0;
