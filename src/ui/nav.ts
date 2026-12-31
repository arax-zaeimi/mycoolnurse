// Where the nurse is in the app. Every page has an address (#disease/heart-failure), so the phone's
// back gesture, the browser's back button, a reload and a shared link all do what people expect.
// The pages themselves are listed in routes.ts.
import { ui } from './router';
import { guarded, popQuietly, wasQuietPop } from './exitGuard';

/** What a page remembers about itself (a search, a filter). It stays in the history and never in the address. */
export type PageData = Record<string, unknown>;
type Show = (path: string, data: PageData) => void;

let show: Show = () => {};
let here = 'home';
let data: PageData = {};
let n = 0; // this page's place in the history
const watchers: ((path: string) => void)[] = [];
const scrolls = new Map<number, number>();
/** Screens without an address of their own (a lesson, a lobby), by their place in the history. */
const steps = new Map<number, () => void>();

const scroller = () => ui.querySelector<HTMLElement>('[data-scroll]');
const url = (path: string) => `${location.pathname}${location.search}#${path}`;
const onGuard = () => !!(history.state as { mcnGuard?: number } | null)?.mcnGuard;
const write = (how: 'pushState' | 'replaceState') => history[how]({ mcn: n, data }, '', url(here));

/** The page an address names. A broken one is the home page. */
export function pathOf(hash: string) {
  try { return decodeURIComponent(hash.replace(/^#\/?/, '')) || 'home'; } catch { return 'home'; }
}

/** Runs now and after every page change (the tab bar). */
export function onPage(f: (path: string) => void) { watchers.push(f); f(here); }

function render() {
  document.title = 'MyCoolNurse';
  const step = steps.get(n);
  if (step) step(); else show(here, data);
  watchers.forEach((f) => f(here));
}

function forward(path: string, d: PageData, step?: () => void) {
  const s = scroller();
  if (s) scrolls.set(n, s.scrollTop);
  n++;
  scrolls.delete(n);
  if (step) steps.set(n, step); else steps.delete(n);
  here = path;
  data = d;
  // A case that is just ending has its own entry on top (exitGuard.ts): take its place.
  write(onGuard() ? 'replaceState' : 'pushState');
  render();
}

/** Goes to a page. */
export const open = (path: string, d: PageData = {}) => forward(path, d);

/** Goes to a screen that has no address: back returns to the page it was opened from. */
export const openStep = (draw: () => void) => forward(here, data, draw);

/** Changes the page without a new step in the history. */
export function replace(path: string, d: PageData = {}) {
  here = path;
  data = d;
  steps.delete(n);
  if (onGuard()) popQuietly(() => write('replaceState')); else write('replaceState');
  render();
}

/** Gives this page a more exact address, without drawing it again. */
export function address(path: string) { here = path; write('replaceState'); }

/** The ← button: the page before, or `parent` when this page was opened from a link. */
export function back(parent = 'home') {
  if (n > 0 && !guarded()) history.back();
  else replace(parent);
}

/** Draws the page again (a setting changed, a case ended). */
export const refresh = () => render();

/** Keeps something with this page, for when the nurse comes back to it. */
export function remember(d: PageData) {
  data = { ...data, ...d };
  if (!onGuard()) write('replaceState');
}

// What lies over a page, topmost first: back closes it and stays on the page.
const SHEETS = ['.lightbox .lb-x', '.flag-ov .close', '.guide-ov [data-x]', '.nova-sheet.open .icon-btn[data-x]', '.overlay.open .close', '.overlay.open [data-a="close"]'];
function closeSheet(): boolean {
  const b = SHEETS.map((s) => document.querySelector<HTMLElement>(s)).find(Boolean);
  b?.click();
  return !!b;
}

/** Puts the page back where it was scrolled to. Some pages fill in a moment later, so it tries for a while. */
function restoreScroll(top: number, tries = 40) {
  const s = scroller();
  if (!top || (s && Math.abs(s.scrollTop - top) < 2)) return;
  if (s) s.scrollTop = top;
  if (tries) requestAnimationFrame(() => restoreScroll(top, tries - 1));
}

/** Starts at the address in the bar. `f` draws a page. */
export function start(f: Show) {
  show = f;
  window.addEventListener('popstate', (e) => {
    if (wasQuietPop()) { e.stopImmediatePropagation(); return; }
    if (guarded()) return;
    const st = e.state as { mcn?: number; data?: PageData; mcnGuard?: number } | null;
    // An entry left by a finished case (reached with the forward button): step over it.
    if (st?.mcnGuard) { popQuietly(); return; }
    if (closeSheet()) { write('pushState'); return; }
    const s = scroller();
    if (s) scrolls.set(n, s.scrollTop);
    here = pathOf(location.hash);
    data = st?.data || {};
    if (st?.mcn === undefined) { n++; steps.delete(n); write('replaceState'); render(); return; } // a typed address
    n = st.mcn;
    render();
    restoreScroll(scrolls.get(n) || 0);
  });
  const st = history.state as { mcn?: number; data?: PageData } | null;
  n = st?.mcn ?? 0;
  data = st?.data || {};
  here = pathOf(location.hash);
  write('replaceState');
  render();
}
