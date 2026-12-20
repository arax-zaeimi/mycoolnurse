// Builds the picture atlas from openly licensed BCcampus textbooks (all CC BY 4.0), so guides
// can show real equipment and real steps.
//
//   1. On each book's page (opentextbc.ca/<book>), choose "Download this book" → EPUB,
//      and unzip it to <dir>/<book>/. (Use the download: don't crawl the site.)
//   2. npm install --no-save sharp        (only this script needs it)
//   3. node scripts/build-atlas.mjs <dir>
//
// Output: public/atlas/atlas.json (pages, pictures with their captions, videos) and
// public/atlas/img/*.webp for the app, and server/src/data/atlas-text.json, the text the AI
// must quote from. The app never invents a picture: the AI picks from this list by id.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CHAPTERS } from './atlas-chapters.mjs';
import { htmlToText } from '../server/src/sources.ts';

const DIR = process.argv[2];
if (!DIR) { console.error('Usage: node scripts/build-atlas.mjs <folder with the unzipped books>'); process.exit(1); }
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/atlas');
const MAX_W = 900;

const BOOKS = [
  { id: 'clinicalskills', title: 'Clinical Procedures for Safer Patient Care', group: 'skills' },
  { id: 'vitalsignmeasurement', title: 'Vital Sign Measurement Across the Lifespan, 2nd Canadian Edition', group: 'vitals' },
  { id: 'biology', title: 'Concepts of Biology, 1st Canadian Edition', group: 'body' },
];

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', deg: '°', hellip: '…', eacute: 'é' };
const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&(\w+);/g, (m, n) => NAMED[n] ?? m);
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/** Text with the book's own line breaks: list items run together are hard to read. */
const lines = (html) => html.split(/<\/(?:li|p|td|th|div|h\d)>|<br\s*\/?>|<[uo]l\b[^>]*>/i).map(text).filter(Boolean).join('\n');
const attr = (tag, n) => decode(tag.match(new RegExp(`\\b${n}="([^"]*)"`))?.[1] || '');
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** File names and editor leftovers are not captions. */
const junk = (s) => !s || s.length < 4 || /^(img|dsc|book.?pictures?|image|screen.?shot|untitled|picture|sept|oct|nov)[\W_\d]*/i.test(s) || /\.(jpe?g|png|gif)$/i.test(s);
const tidy = (s) => s.replace(/^(Figure|Fig\.?|Image)\s*[\d.]+[a-z]?[:.]?\s*/i, '').replace(/\[[^\]]*(description|licen[cs]e)[^\]]*\]/gi, '').trim().slice(0, 260);

function figuresOf(html) {
  const out = [];
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const src = decodeURIComponent(attr(m[0], 'src'));
    if (!/^assets\//.test(src) || /logo|icon|cc-by|licen[cs]e/i.test(src) || Number(attr(m[0], 'width') || 200) < 60) continue;
    // The caption follows its picture, before any other picture.
    const rest = html.slice(m.index + m[0].length);
    const next = rest.search(/<img\b/);
    const cap = rest.slice(0, next < 0 ? 1500 : Math.min(next, 1500)).match(/^(?:\s|<\/a>|<\/div>|<\/p>)*<(?:div|p|figcaption)[^>]*class="[^"]*wp-caption-text[^"]*"[^>]*>([\s\S]*?)<\/(?:div|p|figcaption)>/);
    const caption = tidy(cap ? text(cap[1]) : ''), alt = tidy(attr(m[0], 'alt'));
    // In a checklist the photo sits in the row of the step it shows.
    const rowStart = html.lastIndexOf('<tr', m.index), rowEnd = html.indexOf('</tr>', m.index);
    const step = rowStart > html.lastIndexOf('</tr>', m.index) && rowEnd > 0 ? lines(html.slice(rowStart, rowEnd)) : '';
    // Without words from the book nobody can say what a picture shows: leave it out.
    const label = !junk(caption) ? caption : !junk(alt) ? alt : '';
    if (!label || /©|copyright|permission|all rights/i.test(caption)) continue;
    out.push({ src, caption: label, ...(step ? { step } : {}) });
  }
  return out;
}

function videosOf(html) {
  const out = new Map();
  for (const m of html.matchAll(/<a\b[^>]*href="(https?:\/\/(?:barabus\.tru\.ca\/nursing\/|(?:www\.)?youtube\.com\/watch|youtu\.be\/)[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const t = text(m[2]);
    if (t.length > 3) out.set(decode(m[1]).replace(/^http:/, 'https:'), t);
  }
  return [...out].map(([url, title]) => ({ url, title, by: /tru\.ca/.test(url) ? 'Thompson Rivers University, School of Nursing' : 'YouTube' }));
}

await rm(OUT, { recursive: true, force: true });
await mkdir(path.join(OUT, 'img'), { recursive: true });
await mkdir(path.join(ROOT, 'server/src/data'), { recursive: true });

const pages = [], texts = {};
let bytes = 0;
for (const b of BOOKS) {
  // EPUB 2 books keep their chapters in OEBPS/, EPUB 3 books in EPUB/.
  let oebps = path.join(DIR, b.id, 'OEBPS');
  let files = await readdir(oebps).catch(() => null);
  if (!files) files = await readdir((oebps = path.join(DIR, b.id, 'EPUB'))).catch(() => null);
  if (!files) { console.warn(`${b.id}: not in ${DIR}, left out`); continue; }
  for (const [address, title, part] of CHAPTERS[b.id]) {
    const file = files.find((f) => f.replace(/^chapter-\d+-(slug-)?/, '') .replace(/\.x?html$/, '') === address);
    if (!file) { console.warn(`  no chapter ${address}`); continue; }
    const html = (await readFile(path.join(oebps, file), 'utf8')).replace(/^[\s\S]*?<body[^>]*>/, '');
    const id = slug(title).slice(0, 48).replace(/-$/, '');
    if (texts[id]) throw new Error(`two pages are called ${id}`);
    const figures = [];
    for (const f of figuresOf(html)) {
      const img = await readFile(path.join(oebps, f.src)).catch(() => null);
      if (!img) { console.warn('  no image', f.src); continue; }
      const r = await sharp(img).rotate().flatten({ background: '#ffffff' }).resize({ width: MAX_W, height: MAX_W, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
      if (r.info.width < 90 || r.info.height < 60) continue;
      const fid = `${id}.${figures.length + 1}`;
      await writeFile(path.join(OUT, 'img', `${fid}.webp`), r.data);
      bytes += r.data.length;
      figures.push({ id: fid, caption: f.caption, ...(f.step ? { step: f.step } : {}), w: r.info.width, h: r.info.height });
    }
    texts[id] = decode(htmlToText(html));
    pages.push({ id, title, chapter: part, group: b.group, book: b.title, url: `https://opentextbc.ca/${b.id}/chapter/${address}/`, figures, videos: videosOf(html) });
    console.log(`${id}: ${figures.length} pictures, ${pages.at(-1).videos.length} videos, ${texts[id].length} characters`);
  }
}
await writeFile(path.join(OUT, 'atlas.json'), JSON.stringify({ licence: 'CC BY 4.0', pages }) + '\n');
await writeFile(path.join(ROOT, 'server/src/data/atlas-text.json'), JSON.stringify(texts) + '\n');
console.log(`${pages.length} pages, ${pages.reduce((a, p) => a + p.figures.length, 0)} pictures (${(bytes / 1e6).toFixed(1)} MB), ${pages.reduce((a, p) => a + p.videos.length, 0)} videos`);
