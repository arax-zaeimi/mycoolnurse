// The shape of an illustrated guide: what the AI returns, and the checks that turn it into
// what a nurse sees. Every row of every block carries a quote; see evidence.ts.
import { quoted, numbersHold, numbersIn, type TextDoc } from '../evidence.js';
import { picture, type Picture } from './atlas.js';

const str = { type: 'string' };
const int = { type: 'integer' };
const num = { type: 'number' };
const obj = (properties: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const arr = (items: unknown, description?: string) => ({ type: 'array', items, ...(description ? { description } : {}) });

export const KINDS = ['points', 'steps', 'flow', 'chart', 'table', 'ecg', 'calc', 'photos'] as const;
export type Kind = (typeof KINDS)[number];
/** The rhythms the app can draw (src/ui/ecg.ts). */
export const RHYTHMS = ['sinus', 'sinus_brady', 'sinus_tachy', 'afib', 'aflutter', 'svt', 'vt', 'vf', 'torsades', 'asystole', 'av1', 'mobitz1', 'mobitz2', 'av3', 'pvc', 'st_elevation', 'peaked_t'] as const;
export const FORMULAS = ['mcg_per_kg_per_min', 'mcg_per_min', 'per_hour', 'volume'] as const;

const source = { ...int, description: 'Number of the official document, from 1' };
const quote = { ...str, description: 'Exact words copied from that document (one sentence or part of one, 5 to 45 words) that prove the claim on their own' };

export const LESSON_SCHEMA = obj({
  title: { ...str, description: 'Short title, no numbers' },
  summary: obj({ text: { ...str, description: 'The one thing to remember, in one or two plain sentences' }, source, quote }),
  blocks: arr(obj({
    kind: { type: 'string', enum: KINDS },
    heading: { ...str, description: 'Short heading, no numbers' },
    rows: arr(obj({
      label: { ...str, description: '2 to 6 words: the name of this point, step, box, bar or table row' },
      text: { ...str, description: 'The explanation, in full sentences. "" for chart and table rows that need none.' },
      cells: arr(str, 'table only: one cell per column after the first'),
      low: { ...num, description: 'chart only: the value, or the start of the range' },
      high: { ...num, description: 'chart only: the end of the range (the same as low for a single value)' },
      picture: { ...str, description: 'The id of a listed picture that shows exactly this, or ""' },
      source, quote,
    })),
    columns: arr(str, 'table only: every column heading, the first one for the row labels'),
    unit: { ...str, description: 'chart only: the unit all rows share' },
    rhythm: { type: 'string', enum: ['none', ...RHYTHMS], description: 'ecg only' },
    pictures: arr(str, 'photos only: ids of listed pictures'),
    calc: { anyOf: [obj({
      formula: { type: 'string', enum: FORMULAS },
      dose: num, dose_unit: { ...str, description: 'e.g. mcg/kg/min, mcg/min, units/h, mg' },
      weight_kg: { ...num, description: 'An example weight; 0 if the formula needs none' },
      amount: { ...num, description: 'Drug in the bag, syringe or vial' }, amount_unit: { ...str, description: 'mg, mcg, units, g or mmol' }, volume_ml: num,
    }), { type: 'null' }] },
  })),
  quiz: arr(obj({ q: str, options: arr(str), correct: int, why: str, source, quote }), '2 or 3 quick checks with 3 or 4 options each'),
  missing: { ...str, description: 'What the nurse asked for that the documents do not cover, and which official source would; "" if nothing' },
});

export const CHECK_SCHEMA = obj({ unsupported: arr(int, 'Numbers of the claims that their quote does not fully support') });

export const ROUTE_SCHEMA = obj({
  drugs: arr(str, 'Up to 3 generic drug names the answer needs, as on an FDA label'),
  pages: arr(str, 'Up to 3 page ids from the list'),
  web: arr(str, 'Up to 2 ids from the list of official web pages'),
  topics: arr(str, 'Up to 2 health topics to look up: only the plain name of one condition or test, e.g. "sepsis" or "atrial fibrillation"'),
});

// ─── What the app gets ───
export interface Row { label: string; text: string; cells?: string[]; low?: number; high?: number; picture?: Picture; source: number; quote: string }
export interface Calc { formula: (typeof FORMULAS)[number]; dose: number; doseUnit: string; weightKg: number; amount: number; amountUnit: string; volumeMl: number; answer: number; answerUnit: string; lines: string[] }
export interface Block { kind: Kind; heading: string; rows: Row[]; columns?: string[]; unit?: string; rhythm?: string; pictures?: Picture[]; calc?: Calc; partial?: boolean }
export interface Quiz { q: string; options: string[]; correct: number; why: string; source: number; quote: string }
export interface Lesson {
  key: string; title: string; summary: { text: string; source: number; quote: string } | null; blocks: Block[]; quiz: Quiz[]; missing: string;
  sources: { title: string; url: string }[]; videos: { url: string; title: string; by: string }[];
  /** Pictures from the drug's own label (package, structure): shown as they are, without a description. */
  labelPictures: { drug: string; url: string }[];
  depth: string; at: string;
}

const s = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
const list = (x: unknown, max: number): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((v) => v && typeof v === 'object').slice(0, max) : []);
const strings = (x: unknown, max: number, len: number) => (Array.isArray(x) ? x.map((v) => s(v, len)).filter(Boolean).slice(0, max) : []);

const trim = (n: number) => String(Number(n.toPrecision(6)));
const TO_MCG: Record<string, number> = { mcg: 1, 'µg': 1, ug: 1, mg: 1000, g: 1_000_000 };

/** The worked example, calculated here: the AI sets it up, but never does the arithmetic. */
export function work(c: Record<string, unknown> | null | undefined): Calc | null {
  if (!c) return null;
  const dose = Number(c.dose), amount = Number(c.amount), vol = Number(c.volume_ml), kg = Number(c.weight_kg) || 0;
  const unit = s(c.amount_unit, 12).toLowerCase(), doseUnit = s(c.dose_unit, 20);
  const formula = c.formula as Calc['formula'];
  if (!FORMULAS.includes(formula) || ![dose, amount, vol].every((n) => Number.isFinite(n) && n > 0)) return null;
  const base = { formula, dose, doseUnit, weightKg: kg, amount, amountUnit: unit, volumeMl: vol };
  const per = (n: number, u: string) => `${trim(amount)} ${unit} in ${trim(vol)} mL = ${trim(n)} ${u}/mL`;
  if (formula === 'mcg_per_kg_per_min' || formula === 'mcg_per_min') {
    const f = TO_MCG[unit];
    const weighed = formula === 'mcg_per_kg_per_min';
    if (!f || (weighed && !(kg >= 0.5 && kg <= 250)) || flatUnit(doseUnit) !== (weighed ? 'mcg/kg/min' : 'mcg/min')) return null;
    const conc = (amount * f) / vol, perMin = dose * (weighed ? kg : 1), answer = (perMin * 60) / conc;
    return { ...base, weightKg: weighed ? kg : 0, answer: round(answer), answerUnit: 'mL/h', lines: [
      per(conc, 'mcg'),
      ...(weighed ? [`${trim(dose)} mcg/kg/min × ${trim(kg)} kg = ${trim(perMin)} mcg/min`] : []),
      `${trim(perMin)} mcg/min × 60 min = ${trim(perMin * 60)} mcg/h`,
      `${trim(perMin * 60)} mcg/h ÷ ${trim(conc)} mcg/mL = ${trim(round(answer))} mL/h`,
    ] };
  }
  const want = formula === 'per_hour' ? [`${unit}/h`, `${unit}/hr`, `${unit}/hour`] : [unit];
  if (!unit || !want.includes(flatUnit(doseUnit))) return null;
  const conc = amount / vol, answer = round(dose / conc);
  const out = formula === 'per_hour' ? 'mL/h' : 'mL';
  return { ...base, weightKg: 0, answer, answerUnit: out, lines: [per(conc, unit), `${trim(dose)} ${doseUnit} ÷ ${trim(conc)} ${unit}/mL = ${trim(answer)} ${out}`] };
}
const round = (n: number) => Math.round(n * 10) / 10 || Number(n.toPrecision(2));
const flatUnit = (u: string) => u.toLowerCase().replace(/µg|ug/g, 'mcg').replace(/\s+/g, '').replace('minute', 'min');

export interface Draft { title: string; summary: Lesson['summary']; blocks: Block[]; quiz: Quiz[]; missing: string; dropped: number }

/** Keeps only what the documents prove, and only in shapes that still make sense afterwards. */
export function cleanLesson(x: unknown, docs: TextDoc[]): Draft {
  const g = (x || {}) as Record<string, unknown>;
  let dropped = 0;
  const proof = (o: Record<string, unknown>, claim: string) => {
    const src = Number(o.source), q = s(o.quote, 500);
    const ok = Number.isInteger(src) && quoted(docs[src - 1], q) && numbersHold(claim, q);
    if (!ok) dropped++;
    return ok ? { source: src - 1, quote: q } : null;
  };
  const sum = (g.summary || {}) as Record<string, unknown>;
  const sumText = s(sum.text, 500);
  const sumProof = sumText ? proof(sum, sumText) : null;

  const shown = new Set<string>();
  const pic = (id: unknown) => {
    const p = typeof id === 'string' ? picture(id) : null;
    // Only pictures from the pages this guide was given, and each one once.
    const same = p && `${p.caption}|${p.w}x${p.h}`; // books repeat a photo under two ids
    if (!p || shown.has(same!) || !docs.some((d) => d.url === p.url)) return undefined;
    shown.add(same!);
    return p;
  };

  const blocks: Block[] = [];
  for (const b of list(g.blocks, 12)) {
    let kind = b.kind as Kind;
    if (!KINDS.includes(kind)) continue;
    const raw = list(b.rows, 14);
    const unit = s(b.unit, 24);
    const cols = strings(b.columns, 5, 40);
    const rows: Row[] = [];
    for (const r of raw) {
      const label = s(r.label, 90), text = s(r.text, 700), cells = kind === 'table' ? (Array.isArray(r.cells) ? r.cells.map((c) => s(c, 260)).slice(0, 4) : []) : [];
      const low = Number(r.low), high = Number(r.high);
      const chart = kind === 'chart';
      if (!label && !text) continue;
      if (chart && !(Number.isFinite(low) && Number.isFinite(high) && high >= low && high > 0)) { dropped++; continue; }
      const p = proof(r, [label, text, ...cells, ...(chart ? [low, high] : [])].join(' \n '));
      if (!p) continue;
      const pict = kind === 'steps' || kind === 'points' || kind === 'flow' ? pic(r.picture) : undefined;
      rows.push({ label, text, ...p, ...(kind === 'table' ? { cells } : {}), ...(chart ? { low, high } : {}), ...(pict ? { picture: pict } : {}) });
    }
    const lost = raw.length - rows.length;
    // A heading may not slip in a number its rows don't prove.
    let heading = s(b.heading, 90);
    if (!numbersHold(heading, rows.map((r) => r.quote).join(' '))) heading = heading.replace(/\s*\(?[\d.,]+[^\s)]*\)?/g, '').trim();
    const out: Block = { kind, heading, rows };
    if (kind === 'photos') {
      out.pictures = (Array.isArray(b.pictures) ? b.pictures : []).map(pic).filter((p): p is Picture => !!p).slice(0, 8);
      if (!out.pictures.length) continue;
    } else if (kind === 'calc') {
      // The dose and the mix must come from the documents; only the patient's weight is made up.
      const c = work(b.calc as Record<string, unknown> | null);
      const have = new Set(rows.flatMap((r) => numbersIn(r.quote, true)));
      if (!c || ![c.dose, c.amount, c.volumeMl].every((n) => have.has(n))) { dropped++; continue; }
      out.calc = c;
    } else if (kind === 'ecg') {
      if (!rows.length || !RHYTHMS.includes(b.rhythm as never)) continue;
      out.rhythm = b.rhythm as string;
    } else if (kind === 'chart') {
      if (!rows.length || !unit || !rows.every((r) => numbersHold(unit, r.quote))) continue;
      out.unit = unit;
    } else if (kind === 'table') {
      if (rows.length < 2 || cols.length < 2 || rows.some((r) => r.cells!.length !== cols.length - 1)) continue;
      out.columns = cols;
    } else {
      if (!rows.length) continue;
      // A chain with a missing link would teach the wrong cause: show what's left as points.
      if (kind === 'flow' && (lost || rows.length < 3)) out.kind = kind = 'points';
      // A procedure with a step left out says so, and points to the full checklist.
      if (kind === 'steps' && lost) out.partial = true;
    }
    blocks.push(out);
  }

  const quiz: Quiz[] = [];
  for (const q of list(g.quiz, 4)) {
    const options = strings(q.options, 5, 240), correct = Number(q.correct), why = s(q.why, 500), text = s(q.q, 400);
    if (!text || options.length < 2 || !(correct in options)) continue;
    const p = proof(q, `${options[correct]} ${why}`);
    if (p) quiz.push({ q: text, options, correct, why, ...p });
  }
  return {
    title: s(g.title, 120) || 'Illustrated guide', missing: s(g.missing, 500), blocks, quiz, dropped,
    summary: sumProof ? { text: sumText, ...sumProof } : null,
  };
}

/** Every claim with its quote, for the second opinion (the fact check), and a way to remove the ones that fail it. */
export function claimsOf(d: Draft) {
  const claims: { text: string; quote: string; fail: () => void }[] = [];
  if (d.summary) claims.push({ text: d.summary.text, quote: d.summary.quote, fail: () => { d.summary = null; } });
  for (const b of d.blocks) for (const r of b.rows) {
    const table = r.cells?.map((c, i) => `${b.columns![i + 1]}: ${c}`).join('; ');
    const bar = r.low !== undefined ? `${r.low === r.high ? r.low : `${r.low} to ${r.high}`} ${b.unit}` : '';
    claims.push({
      text: [b.heading && `(${b.heading})`, r.label && r.label + ':', r.text, table, bar].filter(Boolean).join(' '), quote: r.quote,
      fail: () => {
        b.rows = b.rows.filter((x) => x !== r);
        if (b.kind === 'steps') b.partial = true;
        if (b.kind === 'flow') b.kind = 'points';
      },
    });
  }
  for (const q of d.quiz) claims.push({ text: `Question: ${q.q} Answer: ${q.options[q.correct]}. ${q.why}`, quote: q.quote, fail: () => { d.quiz = d.quiz.filter((x) => x !== q); } });
  return claims;
}

/** After the fact check: blocks that lost what they stood on go too. */
export function tidy(d: Draft): Draft {
  d.blocks = d.blocks.filter((b) => {
    if (b.kind === 'photos') return true;
    if (b.kind === 'table') return b.rows.length >= 2;
    if (b.kind === 'calc') { const have = new Set(b.rows.flatMap((r) => numbersIn(r.quote, true))); return [b.calc!.dose, b.calc!.amount, b.calc!.volumeMl].every((n) => have.has(n)); }
    return b.rows.length > 0;
  });
  return d;
}

/** How much proven content a guide has: too little isn't worth showing, or saving. */
export const factsIn = (d: Draft) => d.blocks.reduce((n, b) => n + b.rows.length, 0);
export const isRich = (d: Draft) => factsIn(d) >= 8 && d.blocks.some((b) => b.kind !== 'points' || b.rows.some((r) => r.picture));
