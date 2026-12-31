// What the handbook screens share: loading the book, links between pages, statements with their
// proof, and the pages a nurse opened last.
import { esc } from './html';
import { icon } from './icons';
import type { Fact, IconId } from '../data/handbook/types';

type Book = typeof import('../data/handbook');
let book: Promise<Book> | undefined;
/** The handbook loads on first use: it is large, and the first screen doesn't need it. */
export const loadBook = () => (book ??= import('../data/handbook').catch((e) => { book = undefined; throw e; }));

/** A link to a page of the app: `<a ${link('disease/asthma')}>`. */
export const link = (path: string) => `href="#${esc(encodeURI(path))}" data-go`;

export const tile = (name: IconId, color: string) => `<span class="hb-ic" style="--c:${color}">${icon(name)}</span>`;

/** The header of a page below a tab: back, the title, and room for one button. */
export const topBar = (title: string, right = '<span></span>') =>
  `<header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">${icon('left')}</button><h2>${title}</h2>${right}</header>`;

export const wait = () => `<div class="hb-wait" aria-label="Loading">${'<i></i>'.repeat(5)}</div>`;
export const failed = (what: string) => `<div class="empty"><b>Couldn't load ${what}</b><small>Check your connection and try again.</small></div>`;

// ── Statements and their proof ──

/** The exact words behind a statement, and where they are. Shown only when the nurse asks for sources. */
export function proofHTML(b: Book, quote: string, src: string) {
  const [, drug] = /^fda:(.+)$/.exec(src) || [];
  const s = b.SOURCES[src];
  const where = drug ? `<a ${link(`drug/${drug}`)}>FDA label: ${esc(drug.replace(/-/g, ' '))}</a>`
    : s ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}, ${esc(s.by)} ↗</a>` : '';
  return `<span class="proof">“${esc(quote)}” ${where}</span>`;
}

/** Statements as a list. `src` is where the words are when a statement doesn't say. */
export const factsHTML = (b: Book, list: readonly Fact[], src: string | ((f: Fact) => string)) =>
  `<ul class="facts-l">${list.map((f) => `<li>${esc(f[0])}${proofHTML(b, f[1], typeof src === 'string' ? f[2] || src : src(f))}</li>`).join('')}</ul>`;

let proof = false;
/** The Sources switch: one setting for all pages, until the app is closed. */
export const sourcesButton = () => `<button class="src-btn" data-a="sources" aria-pressed="${proof}">${icon('quote')}<span>Sources</span></button>`;
export const applySources = (view: HTMLElement) => view.classList.toggle('show-proof', proof);
export function toggleSources(view: HTMLElement) {
  proof = !proof;
  applySources(view);
  view.querySelectorAll('[data-a="sources"]').forEach((x) => x.setAttribute('aria-pressed', String(proof)));
}

// ── Opened lately ──

export interface Recent { path: string; name: string; color: string }
const KEY = 'mcn.recent';
export function recents(): Recent[] {
  try { return (JSON.parse(localStorage.getItem(KEY) || '[]') as Recent[]).filter((r) => r.path && r.name).slice(0, 6); } catch { return []; }
}
/** Remembers a page on this device only. */
export function visited(r: Recent) {
  try { localStorage.setItem(KEY, JSON.stringify([r, ...recents().filter((x) => x.path !== r.path)].slice(0, 6))); } catch { /* private mode */ }
}
export const forgetRecents = () => { try { localStorage.removeItem(KEY); } catch { /* private mode */ } };
