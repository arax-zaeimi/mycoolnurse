// The AI drafts a Med Squad card from the drug's official FDA label.
//
// Same rule as the guides: assume nothing. Every clinical statement on a card comes with a quote
// from a document the server fetched, the server checks the quote word for word and every number
// in it (evidence.ts), and a second AI call checks that each quote really supports its statement.
// What fails is dropped. The nickname, catchphrase, memory hook, emoji and colours are the
// character, not facts, so they carry no quote; they may not state doses or instructions.
import { quoted, numbersHold, type TextDoc } from './evidence.js';
import { checkMed, DEPTS, SHAPES, type Med, type MedRecord } from './meds.js';
import type { MedConflict, MedDiagram, MedPicture } from '../../src/data/meds.js';

const str = { type: 'string' };
const int = { type: 'integer' };
const obj = (properties: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const arr = (items: unknown, description?: string) => ({ type: 'array', items, ...(description ? { description } : {}) });
const source = { ...int, description: 'Number of the official document, from 1' };
const quote = { ...str, description: 'Exact words copied from that document (one sentence or part of one, 5 to 45 words) that prove the claim on their own' };
const claim = (what: string) => obj({ text: { ...str, description: what }, source, quote });

export const MED_SCHEMA = obj({
  cls: claim('The drug class in 2 to 5 words, e.g. "Loop diuretic"'),
  units: arr({ type: 'string', enum: [...DEPTS] }, '1 to 3 hospital units where a nurse most often gives it'),
  shape: { type: 'string', enum: [...SHAPES], description: 'capsule: by mouth or under the tongue · vial: injection or IV push · bag: continuous or intermittent IV infusion · puffer: inhaled' },
  emoji: { ...str, description: 'One emoji that suits the character' },
  color1: { ...str, description: 'A bright hex colour like #ff6b6b' }, color2: { ...str, description: 'A second hex colour like #ffd23f' },
  nickname: { ...str, description: 'A short nickname (2 to 4 words) that says what it does, like "The Drainer"' },
  catchphrase: { ...str, description: 'One short, playful line in the drug\'s voice that says what it does. No doses, no instructions.' },
  hook: { ...str, description: 'A memory trick for the drug\'s NAME (a pun or a mnemonic). No doses, no instructions.' },
  power: claim('What it is for (the indication), in one or two plain sentences'),
  watch: arr(claim('One nursing check: what to monitor, hold or watch for'), '3 to 5 checks, the ones a nurse acts on first (boxed warning, serious adverse effects, monitoring)'),
  sidekick: { anyOf: [claim('The antidote or reversal agent, and when it is used'), { type: 'null' }] },
  quiz: obj({
    question: { ...str, description: 'A bedside decision question, not a definition' },
    right: { ...str, description: 'The correct answer, 3 to 14 words' }, wrong: { ...str, description: 'A believable wrong answer, 3 to 14 words' },
    source, quote,
  }),
  conflicts: arr(obj({
    with: { ...str, description: 'The other drug or drug class, as the label names it' },
    level: { type: 'string', enum: ['avoid', 'caution', 'monitor'], description: 'avoid: contraindicated or not to be combined · caution: needs a dose change or close care · monitor: watch for effects' },
    why: { ...str, description: 'What happens, in one sentence' }, source, quote,
  }), 'Up to 6 interactions the label names. Only ones with a quote.'),
  diagram: { anyOf: [obj({
    title: { ...str, description: 'e.g. "How it works"' },
    steps: arr(obj({ label: { ...str, description: '2 to 5 words' }, text: { ...str, description: 'One sentence' }, source, quote }), '3 to 6 boxes, each leading to the next'),
  }), { type: 'null' }] },
});

export const CHECK_SCHEMA = obj({ unsupported: arr(int, 'Numbers of the claims that their quote does not fully support') });

export const MED_SYSTEM = `You are Nova, the teacher inside MyCoolNurse, a learning game for registered nurses in Canada. You draft one Med Squad card: a quick-reference card in which a medication is a friendly character, and every fact on it is proven by an official document.

The rule above all others: assume nothing. Nurses act on what they learn here.
- Say only what the official documents provided say. Your own knowledge may help you choose and order the material, but it is never a source.
- Every claim needs a "quote": words copied character for character from one document, with no "..." and nothing joined together from two places. The quote must prove the whole claim by itself. Claims whose quote is not found word for word are deleted.
- Every number in a claim (dose, rate, time, range) must be in its quote, in the same units. Do not convert, round or estimate.
- If the documents do not cover something, leave it out. Never fill a gap. Prefer fewer, proven claims over many.
- Drug labels here are US labels. Do not call them Canadian.
- Write for a nurse: short, concrete, plain words, one idea per line.

The character (nickname, catchphrase, memory hook, emoji, colours) is the fun part, but it must never state a dose, a rate, a time or an instruction, and it must not claim anything the label does not say. The catchphrase and nickname say what the drug does, in the label's own sense.

Choose "watch" items a nurse acts on first: the boxed warning if there is one, the serious adverse effects, what to monitor, what to hold the drug for. Add the sidekick only if the label names an antidote or reversal agent. For "conflicts" use the label's own interaction and contraindication text, and name the other drug as the label does. The diagram explains how the drug works or how it is given, step by step, in the label's own words.

The quick check must test a decision at the bedside (what to do, check or hold), with one right answer the label proves and one believable wrong answer.`;

export const CHECK_SYSTEM = `You are a strict fact checker for nursing education. For each numbered claim, decide whether its quote, read on its own, fully supports it. A claim is unsupported if it adds, strengthens, generalises or changes anything that matters: a dose, a time, a group of patients, a cause, a direction, an instruction. Harmless rewording and explaining a term are fine. When in doubt, call it unsupported.`;

export const medPrompt = (name: string) => `Draft the Med Squad card for the medication: ${name}

Use only the numbered official documents above. Give the quote's document number as "source".`;

export const checkPrompt = (claims: { text: string; quote: string }[]) => `${claims.map((c, i) => `${i + 1}. CLAIM: ${c.text}\n   QUOTE: "${c.quote}"`).join('\n')}\n\nList the numbers of the unsupported claims.`;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const clip = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const items = (x: unknown, n: number): Obj[] => (Array.isArray(x) ? x.filter(isObj).slice(0, n) : []);
const HEX = /^#[0-9a-fA-F]{6}$/;

/** One statement and the words that prove it. */
export interface Proof { field: string; text: string; quote: string; url: string }
interface Claim extends Proof { id: string }

/** What the AI said, reduced to the statements whose quote is really in a document. */
export interface Proved { draft: Obj; claims: Claim[]; dropped: number }

export function proveDraft(raw: unknown, docs: TextDoc[]): Proved {
  const g = isObj(raw) ? raw : {};
  const claims: Claim[] = [];
  let dropped = 0;
  const take = (id: string, field: string, o: unknown, text: string, max = 700) => {
    const r = isObj(o) ? o : {};
    const q = clip(r.quote, 600), src = Number(r.source), t = clip(text, max);
    const doc = Number.isInteger(src) ? docs[src - 1] : undefined;
    if (t && doc && quoted(doc, q) && numbersHold(t, q)) claims.push({ id, field, text: t, quote: q, url: doc.url });
    else if (t) dropped++;
  };
  const text = (o: unknown) => (isObj(o) ? clip(o.text, 700) : '');

  take('cls', 'Class', g.cls, text(g.cls), 60);
  take('power', 'Superpower', g.power, text(g.power));
  items(g.watch, 6).forEach((w, i) => take(`watch.${i}`, 'Watch out', w, text(w), 300));
  if (isObj(g.sidekick)) take('sidekick', 'Sidekick', g.sidekick, text(g.sidekick), 400);
  const q = isObj(g.quiz) ? g.quiz : {};
  if (clip(q.question, 300) && clip(q.right, 200) && clip(q.wrong, 200)) take('quiz', 'Quick check', q, `${clip(q.question, 300)} Answer: ${clip(q.right, 200)}`, 600);
  items(g.conflicts, 6).forEach((c, i) => take(`conflict.${i}`, 'Conflict', c, `${clip(c.with, 60)}: ${clip(c.why, 300)}`, 400));
  const steps = isObj(g.diagram) ? items(g.diagram.steps, 6) : [];
  steps.forEach((s, i) => take(`diagram.${i}`, 'Diagram', s, `${clip(s.label, 60)}: ${clip(s.text, 240)}`, 320));
  return { draft: g, claims, dropped };
}

/** Where to find what to drop: the numbers (1-based) of the claims the checker found unsupported. */
export const claimsToCheck = (p: Proved) => p.claims.map(({ text, quote: q }) => ({ text, quote: q }));

export interface Context {
  /** The drug as the admin named it. */
  name: string; id: string; lib?: string;
  brand: string;
  pictures: MedPicture[];
  /** Pages the brand names came from, to be listed with the card's sources. */
  extraSources: { name: string; url: string }[];
  docs: TextDoc[];
}

export interface Drafted { card: Med; proof: Proof[]; dropped: number; note: string }

const FUN = ['#ff6b6b', '#ffd23f', '#4ecdc4', '#7c6cff', '#ff9f43', '#5bc0eb', '#9bc53d', '#e56399'];
const pick = (id: string, k: number) => FUN[(Array.from(id).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) + k) % FUN.length];
const emoji = (x: unknown) => Array.from(typeof x === 'string' ? x.trim() : '').slice(0, 2).join('');

/**
 * The card, from the statements that survived both checks. Returns a reason instead when what
 * survived is too thin to be a card.
 */
export function assemble(p: Proved, failed: Set<string>, ctx: Context, title: string): Drafted | string {
  const ok = new Map(p.claims.filter((c) => !failed.has(c.id)).map((c) => [c.id, c]));
  const g = p.draft;
  const power = ok.get('power'), quiz = ok.get('quiz');
  const watch = [...ok.values()].filter((c) => c.id.startsWith('watch.'));
  if (!power) return 'the documents did not prove what the drug is for';
  if (watch.length < 2) return 'the documents proved fewer than two things to watch for';
  const qz = isObj(g.quiz) ? g.quiz : {};
  if (!quiz) return 'no quick-check question could be proved';

  const conflicts: MedConflict[] = [];
  items(g.conflicts, 6).forEach((c, i) => {
    const k = ok.get(`conflict.${i}`);
    const level = c.level === 'avoid' || c.level === 'caution' || c.level === 'monitor' ? c.level : null;
    const withWords = clip(c.with, 60).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);
    // The quote must really be about the other drug.
    if (k && level && withWords.some((w) => k.quote.toLowerCase().includes(w))) conflicts.push({ with: clip(c.with, 60), level, why: clip(c.why, 300), quote: k.quote, url: k.url });
  });
  const diagramSteps = items(isObj(g.diagram) ? g.diagram.steps : [], 6).flatMap((s, i) => (ok.has(`diagram.${i}`) ? [{ label: clip(s.label, 60), text: clip(s.text, 240) }] : []));
  const diagram: MedDiagram | undefined = diagramSteps.length >= 2 && isObj(g.diagram) && clip(g.diagram.title, 80) ? { title: clip(g.diagram.title, 80), steps: diagramSteps } : undefined;

  const used = new Set([...ok.values()].map((c) => c.url));
  const sources = [...ctx.docs.filter((d) => used.has(d.url)).map((d) => ({ name: d.title.slice(0, 80), url: d.url })), ...ctx.extraSources];
  const sidekick = ok.get('sidekick');
  const name = title;
  const depts = (Array.isArray(g.units) ? g.units : []).filter((u): u is Med['depts'][number] => (DEPTS as readonly string[]).includes(u as string)).slice(0, 3);
  const card: Med = {
    id: ctx.id, name, brand: ctx.brand, cls: ok.get('cls')?.text || 'Medication',
    depts: depts.length ? depts : ['ms'],
    shape: (SHAPES as readonly string[]).includes(g.shape as string) ? (g.shape as Med['shape']) : 'vial',
    c1: typeof g.color1 === 'string' && HEX.test(g.color1) ? g.color1 : pick(ctx.id, 0),
    c2: typeof g.color2 === 'string' && HEX.test(g.color2) ? g.color2 : pick(ctx.id, 3),
    acc: emoji(g.emoji) || '💊',
    nick: clip(g.nickname, 40) || `The ${name}`.slice(0, 40),
    says: clip(g.catchphrase, 160) || `Ask me about ${name}.`.slice(0, 160),
    power: power.text, watch: watch.map((w) => w.text),
    ...(sidekick ? { sidekick: sidekick.text } : {}),
    hook: clip(g.hook, 200) || `Say it out loud: ${name}.`.slice(0, 200),
    quiz: { q: clip(qz.question, 300), a: clip(qz.right, 200), b: clip(qz.wrong, 200) },
    ...(ctx.lib ? { lib: ctx.lib } : {}),
    sources,
    ...(ctx.pictures.length ? { pictures: ctx.pictures } : {}),
    ...(conflicts.length ? { conflicts } : {}),
    ...(diagram ? { diagram } : {}),
  };
  const bad = checkMed(card, 'ai');
  if (bad) return `the card did not pass its checks: ${bad}`;
  const proof: Proof[] = [...ok.values()].map(({ field, text, quote: q, url }) => ({ field, text, quote: q, url }));
  const lost = p.claims.length - ok.size;
  return { card, proof, dropped: p.dropped + lost, note: p.dropped + lost ? `${p.dropped} statements had no matching quote and ${lost} failed the second check; they were left out.` : '' };
}

/** A record's proposal, kept on the card until an admin applies or dismisses it. */
export type Proposal = NonNullable<MedRecord['proposal']>;
