// Illustrated guides from the MyCoolNurse server (written on demand, proven against official
// documents) and the picture atlas they draw on (public/atlas, openly licensed textbooks).
import { api, ApiError } from './api';
import { deviceId } from './tutor';
import { save } from '../core/store';

export interface Picture { id: string; caption: string; w: number; h: number; title: string; book: string; url: string }
export interface Row { label: string; text: string; cells?: string[]; low?: number; high?: number; picture?: Picture; source: number; quote: string }
export interface Calc { formula: string; dose: number; doseUnit: string; weightKg: number; amount: number; amountUnit: string; volumeMl: number; answer: number; answerUnit: string; lines: string[] }
export interface Block { kind: 'points' | 'steps' | 'flow' | 'chart' | 'table' | 'ecg' | 'calc' | 'photos'; heading: string; rows: Row[]; columns?: string[]; unit?: string; rhythm?: string; pictures?: Picture[]; calc?: Calc; partial?: boolean }
export interface GuideQuiz { q: string; options: string[]; correct: number; why: string; source: number; quote: string }
export interface Video { url: string; title: string; by: string }
export interface Guide {
  key: string; title: string; summary: { text: string; source: number; quote: string } | null; blocks: Block[]; quiz: GuideQuiz[]; missing: string;
  sources: { title: string; url: string }[]; videos: Video[]; labelPictures: { drug: string; url: string }[]; depth: string; at: string;
}

/** What to explain. The server finds the official documents for it. */
export type GuideAsk =
  | { kind: 'ask'; q: string; title?: string; urls?: string[]; drug?: string }
  | { kind: 'drug'; drug: string }
  | { kind: 'skill'; page: string }
  | { kind: 'case'; simId: string; turn: number };

export class GuideError extends Error { constructor(public code: string) { super(code); } }

const POLL_MS = 2500;
const WAIT_MAX_MS = 5.5 * 60_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Guides opened in this visit: going back to one is instant.
const opened = new Map<string, Promise<Guide>>();

async function post<T>(path: string, body: Record<string, unknown>): Promise<T> {
  try { return await api<T>(path, { method: 'POST', body: { ...body, device: deviceId() }, timeout: 45000 }); }
  catch (e) { throw new GuideError(e instanceof ApiError ? e.code : 'network'); }
}

/** `onWait` is called if the guide has to be made first (about a minute); a saved one comes at once. */
export function getGuide(ask: GuideAsk, again = 0, onWait?: () => void): Promise<Guide> {
  const body = { ...ask, again, level: save.simLevel || 2 };
  const id = JSON.stringify(body);
  const before = opened.get(id);
  if (before) { onWait?.(); return before; }
  const run = (async () => {
    type Reply = { lesson?: Guide; pending?: boolean; key?: string };
    let r = await post<Reply>('/learn', body);
    if (r.lesson) return r.lesson;
    onWait?.();
    const key = r.key, until = Date.now() + WAIT_MAX_MS;
    while (!r.lesson) {
      if (Date.now() > until) throw new GuideError('ai_error');
      await wait(POLL_MS);
      try { r = await post<Reply>('/learn/poll', { key }); }
      catch (e) { if ((e as GuideError).code !== 'network') throw e; } // a dropped poll: keep waiting
    }
    return r.lesson;
  })();
  opened.set(id, run);
  run.catch(() => opened.delete(id));
  return run;
}

/** A guide reported as wrong is not shown again. */
export function forgetGuide(key: string) {
  for (const [id, p] of opened) void p.then((g) => { if (g.key === key) opened.delete(id); }).catch(() => {});
}

export const GUIDE_ERRORS: Record<string, string> = {
  off: 'Illustrated guides are switched off right now.',
  maintenance: 'MyCoolNurse is under maintenance. Try again in a little while.',
  budget: 'The AI is resting: today\'s budget is used up. Guides that were already made still open.',
  daily_limit: 'You\'ve reached today\'s limit for new guides. Saved ones still open.',
  guest_daily_limit: 'That\'s today\'s limit for guests. Sign in (Settings ⚙️) for more.',
  rate_limited: 'That\'s a lot at once. Try again in a minute.',
  not_covered: 'The official sources I can read don\'t cover this well enough, and I won\'t guess. Try a narrower question, or check your hospital\'s policy or the product monograph.',
  no_sources: 'I couldn\'t reach an official source for this just now. Try again in a moment, or ask it another way.',
  ai_unavailable: 'The AI service isn\'t available right now. Try again later.',
  ai_error: 'I couldn\'t finish this guide. Try again in a moment.',
  network: 'Couldn\'t reach the server. Check your connection.',
  offline: 'You\'re offline. New guides need a connection.',
};

// ── The picture atlas ──
export interface Figure { id: string; caption: string; step?: string; w: number; h: number }
export interface AtlasPage { id: string; title: string; chapter: string; group: 'skills' | 'vitals' | 'body'; book: string; url: string; figures: Figure[]; videos: Video[] }
let atlas: Promise<AtlasPage[]> | null = null;
export function loadAtlas(): Promise<AtlasPage[]> {
  atlas ??= fetch('atlas/atlas.json').then((r) => { if (!r.ok) throw new Error('atlas'); return r.json(); }).then((a: { pages: AtlasPage[] }) => a.pages);
  atlas.catch(() => { atlas = null; });
  return atlas;
}
export const pictureOf = (p: AtlasPage, f: Figure): Picture => ({ id: f.id, caption: f.caption, w: f.w, h: f.h, title: p.title, book: p.book, url: p.url });
