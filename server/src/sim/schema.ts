import { MOODS, TWISTS, type Mood } from './catalog.js';
import { quoted, type TextDoc } from '../evidence.js';

// The shapes the AI must return for a simulated case, and the checks the server runs on
// them. The answer key stays on the server: the app gets a stage without it, and gets the
// key only after the nurse has answered, so grading can't be peeked at or tampered with.

const str = { type: 'string' };
const int = { type: 'integer' };
const num = { type: 'number' };
const obj = (properties: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const arr = (items: unknown) => ({ type: 'array', items });
const nullable = (s: unknown) => ({ anyOf: [s, { type: 'null' }] });

export const NCJMM = ['Recognize cues', 'Analyze cues', 'Prioritize hypotheses', 'Generate solutions', 'Take action', 'Evaluate outcomes'] as const;
export const QTYPES = ['single', 'multi', 'order', 'calc', 'free'] as const;
export type QType = (typeof QTYPES)[number];
const FLAGS = ['normal', 'high', 'low', 'critical', 'info'] as const;
const KINDS = ['lab', 'abg', 'ecg', 'imaging', 'assessment', 'device', 'order', 'mar', 'note'] as const;

const evidence = arr(obj({ source: { ...int, description: 'Number of the official document, from 1' }, quote: { ...str, description: 'Short exact quote copied character for character from that document' } }));

export const PLAN_SCHEMA = obj({
  title: { ...str, description: 'Short case title shown to the nurse; must not give away the diagnosis' },
  patient: obj({ name: str, age: int, sex: str, weight_kg: num, allergies: str, code_status: str, background: { ...str, description: 'Relevant history and admitting diagnosis, 1 to 3 sentences' } }),
  setting: { ...str, description: 'Where and when, e.g. "ICU bed 4, night shift, 0300"' },
  handover: { ...str, description: 'The SBAR handover the nurse receives at the start, as the off-going nurse would say it' },
  hidden_course: { ...str, description: 'PRIVATE, never shown: the underlying problem, the planned complications and how the case can evolve' },
  drugs: { ...arr(str), description: 'Up to 5 generic drug names central to this case (US/Canadian generic names as on an FDA label)' },
  procedures: { ...arr(str), description: 'Up to 2 procedure page ids from the list given, or none' },
  stages_planned: { ...int, description: 'How many decision points the case should have' },
});

export const STAGE_SCHEMA = obj({
  time: { ...str, description: '24-hour clock time of this stage, e.g. "0315"' },
  narrative: { ...str, description: 'What happens now, as the nurse sees it at the bedside. At most 120 words.' },
  patient_says: { ...str, description: 'What the patient tells the nurse right now if the nurse talks to them: their own words, first person, 1 to 3 short sentences, with the cues a real patient would give (symptoms, worries, what they did). "" if they cannot speak.' },
  status: obj({ stability: { ...int, description: '0 = arresting, 100 = completely stable' }, trend: { type: 'string', enum: ['better', 'same', 'worse'] } }),
  vitals: arr(obj({ label: str, value: str, flag: { type: 'string', enum: FLAGS } })),
  data: { ...arr(obj({ kind: { type: 'string', enum: KINDS }, label: str, value: str, flag: { type: 'string', enum: FLAGS } })), description: 'New labs, ABG, rhythm, imaging, assessment findings, device readings, orders or MAR entries for this stage' },
  question: nullable(obj({
    type: { type: 'string', enum: QTYPES },
    prompt: str,
    ncjmm: { type: 'string', enum: NCJMM },
    options: { ...arr(obj({ text: str, why: { ...str, description: 'Why this option is right or wrong, for the debrief' } })), description: 'Answer choices for single, multi and order; empty for calc and free' },
    correct: { ...arr(int), description: 'single: [index]; multi: every correct index; order: indices in the correct order; calc and free: []' },
    calc: nullable(obj({ answer: num, unit: str, tolerance: { ...num, description: 'Accepted difference from the answer' } })),
    rubric: { ...str, description: 'free: what a complete answer must contain; otherwise ""' },
    teaching: { ...str, description: 'The full explanation, 5 to 8 sentences: the mechanism, why the answer works, what to watch next, the common mistake' },
    how: { ...arr(obj({ label: { ...str, description: '1 to 5 words' }, text: { ...str, description: 'One sentence' } })), description: 'The reasoning as a chain of 3 to 5 links, each leading to the next; for calc, the working' },
    pictures: { ...arr(str), description: 'Up to 3 ids of pictures listed in the documents that show exactly what the explanation is about; [] if none fits' },
    evidence,
    expected_seconds: { ...int, description: 'How long an expert nurse needs to answer' },
  })),
  debrief: nullable(obj({
    outcome: { ...str, description: 'What happened to the patient' },
    summary: { ...str, description: 'The underlying problem and the case\'s key decision points' },
    strengths: arr(str),
    gaps: arr(str),
    pearls: { ...arr(str), description: 'Advanced clinical pearls from this case' },
    evidence,
  })),
});

export const GRADE_SCHEMA = obj({
  score: { ...num, description: 'From 0 to 1: how much of the rubric the answer covers, and whether it is safe' },
  feedback: { ...str, description: 'Two or three sentences to the nurse about the answer' },
  missed: arr(str),
});

export const SHIFT_SCHEMA = obj({
  huddle: { ...str, description: 'What the charge nurse tells the nurse as this part of the shift starts: 1 or 2 short sentences, in their own voice, about the unit (not about a particular patient)' },
  phases: {
    ...arr(obj({
      minutes: { ...int, description: 'How long this phase lasts: 2 to 8 minutes of game time' },
      mood: { type: 'string', enum: MOODS },
      note: { ...str, description: 'What is going on in the unit now, in one short sentence the charge nurse might say, e.g. "Emergency is boarding three; expect an admission." No patient names.' },
      admit: { type: 'boolean', description: 'Whether a new patient may come to a free bed during this phase' },
      twist: { type: 'string', enum: ['none', ...Object.keys(TWISTS)], description: 'Something unexpected that happens to a patient in this phase, or "none"' },
      twist_bed: { ...int, description: 'The bed the twist happens to: 1 or 2 (ignored when twist is "none")' },
    })),
    description: '3 to 6 phases, in order',
  },
});

// ─── Types ───
export interface Cite { source: number; quote: string }
export interface Plan {
  title: string;
  patient: { name: string; age: number; sex: string; weight_kg: number; allergies: string; code_status: string; background: string };
  setting: string; handover: string; hidden_course: string; drugs: string[]; procedures: string[]; stages_planned: number;
}
export interface Row { label: string; value: string; flag: (typeof FLAGS)[number] }
export interface Question {
  type: QType; prompt: string; ncjmm: (typeof NCJMM)[number];
  options: { text: string; why: string }[]; correct: number[];
  calc: { answer: number; unit: string; tolerance: number } | null;
  rubric: string; teaching: string; how: { label: string; text: string }[]; pictures: string[]; evidence: Cite[]; expected_seconds: number;
}
export interface Debrief { outcome: string; summary: string; strengths: string[]; gaps: string[]; pearls: string[]; evidence: Cite[] }
export interface Stage {
  time: string; narrative: string; patientSays: string; status: { stability: number; trend: 'better' | 'same' | 'worse' };
  vitals: Row[]; data: (Row & { kind: (typeof KINDS)[number] })[];
  question: Question | null; debrief: Debrief | null;
}
export interface Grade { score: number; feedback: string; missed: string[] }

export interface ShiftPhase { minutes: number; mood: Mood; note: string; admit: boolean; twist: string; twistBed: number }
export interface Shift { huddle: string; phases: ShiftPhase[] }

// ─── Checks ───
const s = (x: unknown, max = 2000) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
const list = <T>(x: unknown, f: (v: unknown) => T | null, max = 20): T[] => (Array.isArray(x) ? x.map(f).filter((v): v is T => v !== null).slice(0, max) : []);
const pick = <T extends string>(x: unknown, allowed: readonly T[], dflt: T): T => (allowed.includes(x as T) ? (x as T) : dflt);
const cites = (x: unknown) => list(x, (c) => { const o = c as Cite; return Number.isInteger(o?.source) && s(o?.quote) ? { source: o.source, quote: s(o.quote, 400) } : null; }, 6);

export function cleanPlan(x: unknown): Plan | null {
  const p = x as Plan;
  if (!p || !s(p.title) || !p.patient || !s(p.handover)) return null;
  return {
    title: s(p.title, 120), setting: s(p.setting, 200), handover: s(p.handover, 1500), hidden_course: s(p.hidden_course, 1500),
    patient: {
      name: s(p.patient.name, 60) || 'Patient', age: Math.round(Number(p.patient.age)) || 50, sex: s(p.patient.sex, 20),
      weight_kg: Number(p.patient.weight_kg) || 70, allergies: s(p.patient.allergies, 200) || 'None known',
      code_status: s(p.patient.code_status, 80) || 'Full code', background: s(p.patient.background, 600),
    },
    drugs: list(p.drugs, (d) => s(d, 60).toLowerCase() || null, 5),
    procedures: list(p.procedures, (d) => s(d, 120) || null, 2),
    stages_planned: Math.min(8, Math.max(3, Math.round(Number(p.stages_planned)) || 5)),
  };
}

const row = (r: unknown): Row | null => { const o = r as Row; return s(o?.label) ? { label: s(o.label, 60), value: s(o.value, 300), flag: pick(o.flag, FLAGS, 'info') } : null; };

export function cleanStage(x: unknown): Stage | null {
  const g = x as Stage;
  if (!g || !s(g.narrative)) return null;
  const st = g.status || ({} as Stage['status']);
  const stage: Stage = {
    time: s(g.time, 10), narrative: s(g.narrative, 1500), patientSays: s((g as unknown as { patient_says?: unknown }).patient_says, 600),
    status: { stability: Math.min(100, Math.max(0, Math.round(Number(st.stability)))) || 0, trend: pick(st.trend, ['better', 'same', 'worse'] as const, 'same') },
    vitals: list(g.vitals, row, 12),
    data: list(g.data, (r) => { const o = row(r); return o ? { ...o, kind: pick((r as { kind: string }).kind, KINDS, 'note') } : null; }, 16),
    question: null, debrief: null,
  };
  const q = g.question;
  if (q && s(q.prompt)) {
    const type = pick(q.type, QTYPES, 'single');
    const options = list(q.options, (o) => { const v = o as Question['options'][number]; return s(v?.text) ? { text: s(v.text, 400), why: s(v.why, 800) } : null; }, 10);
    const correct = list(q.correct, (i) => (Number.isInteger(i) && (i as number) >= 0 && (i as number) < options.length ? (i as number) : null), 10);
    const calc = q.calc && Number.isFinite(Number(q.calc.answer)) ? { answer: Number(q.calc.answer), unit: s(q.calc.unit, 30), tolerance: Math.abs(Number(q.calc.tolerance)) || 0 } : null;
    const usable = type === 'calc' ? !!calc : type === 'free' ? !!s(q.rubric) : options.length >= 2 && correct.length >= 1 && (type !== 'single' || correct.length === 1) && (type !== 'order' || correct.length === options.length);
    if (usable) {
      stage.question = {
        type, prompt: s(q.prompt, 1200), ncjmm: pick(q.ncjmm, NCJMM, 'Take action'), options, correct: [...new Set(correct)].length === correct.length ? correct : [...new Set(correct)],
        calc, rubric: s(q.rubric, 1500), teaching: s(q.teaching, 2400),
        how: list(q.how, (h) => { const v = h as { label: string; text: string }; return s(v?.text) ? { label: s(v.label, 60), text: s(v.text, 300) } : null; }, 6),
        pictures: list(q.pictures, (p) => s(p, 120) || null, 3), evidence: cites(q.evidence), expected_seconds: Number(q.expected_seconds) || 60,
      };
    }
  }
  const d = g.debrief;
  if (d && s(d.summary)) {
    const strs = (v: unknown) => list(v, (t) => s(t, 400) || null, 8);
    stage.debrief = { outcome: s(d.outcome, 800), summary: s(d.summary, 1500), strengths: strs(d.strengths), gaps: strs(d.gaps), pearls: strs(d.pearls), evidence: cites(d.evidence) };
  }
  if (!stage.question && !stage.debrief) return null;
  return stage;
}

export function cleanGrade(x: unknown): Grade {
  const g = x as Grade;
  return { score: Math.min(1, Math.max(0, Number(g?.score) || 0)), feedback: s(g?.feedback, 800), missed: list(g?.missed, (t) => s(t, 300) || null, 6) };
}

// ─── Shuffling and grading ───

/** Puts the options in a random order (models tend to put the right answer first) and remaps the key. */
export function shuffleQuestion(q: Question, rnd = Math.random): Question {
  if (!q.options.length) return q;
  const order = q.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const newIndex = new Map(order.map((old, k) => [old, k]));
  return { ...q, options: order.map((old) => q.options[old]), correct: q.correct.map((c) => newIndex.get(c)!) };
}

export type AnswerIn = { choice?: number; choices?: number[]; order?: number[]; value?: number; text?: string };

/** Scores a non-free-text answer from 0 to 1, NCLEX-style (+/- scoring for select-all). */
export function gradeFixed(q: Question, a: AnswerIn): number {
  switch (q.type) {
    case 'single': return a.choice === q.correct[0] ? 1 : 0;
    case 'multi': {
      const picked = new Set((a.choices || []).filter((i) => Number.isInteger(i)));
      const right = new Set(q.correct);
      let tp = 0, fp = 0;
      for (const i of picked) (right.has(i) ? tp++ : fp++);
      return Math.max(0, (tp - fp) / right.size);
    }
    case 'order': {
      const o = a.order || [];
      if (o.length !== q.correct.length) return 0;
      return q.correct.filter((c, i) => o[i] === c).length / q.correct.length;
    }
    case 'calc': {
      const v = Number(a.value);
      if (!q.calc || !Number.isFinite(v)) return 0;
      const tol = Math.max(q.calc.tolerance, Math.abs(q.calc.answer) * 0.01, 1e-9);
      return Math.abs(v - q.calc.answer) <= tol ? 1 : 0;
    }
    default: return 0;
  }
}

/** What the nurse answered, in words, for the AI's record of the case. */
export function describeAnswer(q: Question, a: AnswerIn): string {
  const opt = (i: number) => `"${q.options[i]?.text ?? '?'}"`;
  switch (q.type) {
    case 'single': return opt(a.choice ?? -1);
    case 'multi': return (a.choices || []).map(opt).join(', ') || '(nothing selected)';
    case 'order': return (a.order || []).map(opt).join(' → ');
    case 'calc': return `${a.value} ${q.calc?.unit || ''}`.trim();
    default: return `"${(a.text || '').slice(0, 600)}"`;
  }
}

/** The stage as the app sees it before answering: no key, no rationale. */
export function publicStage(st: Stage) {
  const q = st.question;
  return {
    time: st.time, narrative: st.narrative, patientSays: st.patientSays || '', status: st.status, vitals: st.vitals, data: st.data,
    question: q ? { type: q.type, prompt: q.prompt, ncjmm: q.ncjmm, options: q.options.map((o) => o.text), unit: q.calc?.unit || '', expectedSeconds: q.expected_seconds } : null,
    debrief: st.debrief ? { outcome: st.debrief.outcome, summary: st.debrief.summary, strengths: st.debrief.strengths, gaps: st.debrief.gaps, pearls: st.debrief.pearls } : null,
  };
}

/** Keeps only quotes that really appear in the cited document, with its title and link. */
export function verifyCites(list: Cite[], docs: TextDoc[]) {
  return list.flatMap((c) => { const d = docs[c.source - 1]; return quoted(d, c.quote) ? [{ title: d.title, url: d.url, quote: c.quote }] : []; });
}

/** A shift plan the app can follow: known moods and twists only, sensible lengths. */
export function cleanShift(x: unknown): Shift | null {
  const g = x as { huddle?: unknown; phases?: unknown };
  const phases = list(g?.phases, (p) => {
    const o = p as Record<string, unknown>;
    if (!o || typeof o !== 'object') return null;
    const twist = typeof o.twist === 'string' && o.twist in TWISTS ? o.twist : 'none';
    return {
      minutes: Math.min(8, Math.max(2, Math.round(Number(o.minutes)) || 4)), mood: pick(o.mood, MOODS, 'steady'), note: s(o.note, 200),
      admit: o.admit === true, twist, twistBed: twist === 'none' ? 0 : Number(o.twist_bed) === 2 ? 2 : 1,
    };
  }, 6);
  return phases.length ? { huddle: s(g.huddle, 300), phases } : null;
}
