// /sim/*: AI-written clinical cases that change with the nurse's answers.
//
//   POST /sim/start   starts planning a new case
//   POST /sim/next    starts writing the next stage (or the debrief) from the answers so far
//   POST /sim/answer  grades the current question and moves the difficulty level
//   POST /sim/poll    the result of whatever the AI is working on for this case
//   POST /sim/seen    the nurse has reached the patient: the answer clock starts now (the 3D ward)
//   POST /sim/shift   starts planning the next part of a ward shift: its pace, admissions and surprises
//
// The AI can take longer than one web request may last (API Gateway stops at 30 s, and a
// reasoning model planning an expert case can take a minute). So the AI work runs as a
// background job (deps.defer: in AWS, the same function invoked asynchronously): start,
// next and written answers reply { pending: true } at once, and the app polls until the
// job is ready. Fixed-answer questions are graded here, in code, at once.
//
// The case lives on the server (see store.ts), with its answer keys.
import { randomUUID } from 'node:crypto';
import { ok, err, parse, day, type Handler, type Req, type Res, type Deps } from '../http.js';
import type { Caller } from '../auth.js';
import { getSettings, simEngineOf, shiftEngineOf, costOf, type Settings } from '../settings.js';
import { metered, BudgetError, BUDGET_CODES } from '../budget.js';
import { isMember, emit } from './rooms.js';
import { getKeys } from '../keys.js';
import { fetchLabel, readPage, isOfficialUrl, type Doc } from '../sources.js';
import { pageById, pageDoc, picture } from '../learn/atlas.js';
import { keyOf, reused } from '../cache.js';
import { AiError, type EngineChoice } from '../ai/types.js';
import { adapt, clampLevel, expectedSeconds, paceOf, pointsFor, tierOf, trendOf, type Pace } from '../sim/levels.js';
import { unitById, FOCUS, CASTS, MOODS, TWISTS, type Focus, type Mood } from '../sim/catalog.js';
import { SIM_SYSTEM, SHIFT_SYSTEM, planPrompt, stagePrompt, gradePrompt, shiftPrompt } from '../sim/prompt.js';
import {
  PLAN_SCHEMA, STAGE_SCHEMA, GRADE_SCHEMA, SHIFT_SCHEMA, cleanPlan, cleanShift, cleanStage, cleanGrade, shuffleQuestion, gradeFixed,
  describeAnswer, publicStage, verifyCites, type Plan, type Stage, type AnswerIn,
} from '../sim/schema.js';

const TTL_SEC = 6 * 3600;
const LABEL_CHARS = 14000; // per drug: keeps a case's documents to a few thousand tokens each
const PAGE_CHARS = 12000;
/** A stage with its full explanation needs room, whatever the setting says. */
const STAGE_TOKENS = 9000;
/** How long a background AI call may take. The function's own limit (infra) is 5 minutes. */
export const JOB_AI_TIMEOUT_MS = 240_000;
/** A job "running" for longer than this died with its function: report it as failed. */
const JOB_STALE_MS = 300_000;

interface Turn {
  stage: Stage;
  servedAt: number;
  evidence: { title: string; url: string; quote: string }[];
  answer?: string; score?: number; seconds?: number; pace?: Pace;
  /** Where this stage is saved for other nurses, if it is. */
  saved?: string;
  /** The clock was restarted by /sim/seen (allowed once per stage). */
  seen?: boolean;
}
type JobKind = 'plan' | 'stage' | 'grade' | 'shift';
interface Job {
  kind: JobKind; state: 'running' | 'ready' | 'error'; startedAt: number;
  avoid?: string[];
  /** stage: a key of TWISTS, from the ward's shift plan. */
  twist?: string;
  /** shift: which part of the shift, and how the last part ended. */
  part?: number; after?: Mood;
  /** grade: the written answer, and when it was sent (answer time stops then, not after grading). */
  text?: string; submittedAt?: number;
  result?: unknown; error?: string; detail?: string;
  /** Who asked for it: their daily AI cap pays for it ("u:<sub>" or "d:<device>"). */
  who?: string;
}
interface Sim {
  id: string; owner: string; unit: string; focus: Focus; province?: string; urls: string[];
  /** A key of CASTS: the patient must match the 3D character in the bed. */
  cast?: string;
  level: number; startLevel: number; points: number; plan: Plan | null; turns: Turn[]; done: boolean; createdAt: string;
  job: Job | null;
  /** Where this case is saved for other nurses, if it is. */
  from?: { pool: string; id: string };
  /** A co-op shift's patient: every nurse in the room may work it. */
  room?: string;
}

const AI_ERRORS = { no_key: 'off', key_rejected: 'ai_unavailable', failed: 'ai_error' } as const;
const PENDING = ok({ pending: true });

const ownerOf = (caller: Caller | null, device: unknown) => (caller ? `u:${caller.sub}` : `d:${typeof device === 'string' ? device.slice(0, 64) : ''}`);

/** Every AI job counts: per minute per nurse/device and per IP, and per day. Polls don't. */
async function limited(req: Req, caller: Caller | null, owner: string, s: Settings, store: Deps['store']): Promise<Res | null> {
  const minute = Math.floor(Date.now() / 60000);
  const who = caller ? owner : `${owner}:${req.ip}`;
  const [perMin, perIp, perDay] = await Promise.all([
    store.hit(`sim:${who}:m${minute}`, 120),
    store.hit(`sim:ip:${req.ip}:m${minute}`, 120),
    store.hit(`sim:${caller ? who : `ip:${req.ip}`}:d${day()}`, 2 * 86400),
  ]);
  if (perMin > 12 || perIp > 40) return err(429, 'rate_limited');
  if (perDay > (caller ? s.simUserPerDay : s.simGuestPerDay)) return err(429, caller ? 'daily_limit' : 'guest_daily_limit');
  return null;
}

async function ready(req: Req, caller: Caller | null, store: Deps['store']) {
  const s = await getSettings(store);
  const b = parse<Record<string, unknown>>(req) || {};
  return { s, b, owner: ownerOf(caller, b.device) };
}

async function load(deps: Deps, id: unknown, owner: string, caller: Caller | null): Promise<Sim | Res> {
  if (typeof id !== 'string' || !/^[\w-]{10,60}$/.test(id)) return err(400, 'invalid', { detail: 'case id' });
  const sim = await deps.store.getSim<Sim>(id);
  if (!sim) return err(404, 'case_gone');
  if (sim.room) {
    if (!caller || !(await isMember(deps, sim.room, caller.sub))) return err(404, 'case_gone');
  } else if (sim.owner !== owner) return err(404, 'case_gone');
  return sim;
}
const isSim = (x: Sim | Res): x is Sim => 'owner' in x;

/** Records a job and hands it to the background. */
async function launch(deps: Deps, sim: Sim, job: Omit<Job, 'state' | 'startedAt'>, who: string) {
  job.who = who;
  sim.job = { ...job, state: 'running', startedAt: Date.now() };
  await deps.store.putSim(sim.id, sim, TTL_SEC);
  await deps.defer(sim.id);
}

/** What the app gets for a case's job: still pending, the result, or why it failed. The result is handed over once. */
async function jobReply(store: Deps['store'], sim: Sim): Promise<Res | null> {
  const j = sim.job;
  if (!j) return null;
  if (j.state === 'running' && Date.now() - j.startedAt < JOB_STALE_MS) return PENDING;
  sim.job = null;
  // The answer clock starts now, when the app gets the stage, not when the AI finished it.
  const last = sim.turns[sim.turns.length - 1];
  if (j.state === 'ready' && j.kind === 'stage' && last) last.servedAt = Date.now();
  await store.putSim(sim.id, sim, TTL_SEC);
  if (j.state === 'ready') return ok(j.result);
  return err(502, j.error || 'ai_error', j.detail ? { detail: j.detail } : {});
}

// A slow site is skipped for this stage (pages are cached once read, so the next stage usually has it).
const DOC_WAIT_MS = 8000;
const inTime = <T>(p: Promise<T | null>) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), DOC_WAIT_MS))]);

/** The official documents for a case: regulator pages, then drug labels, then procedure pages. */
async function docsFor(sim: Sim, plan: Plan): Promise<Doc[]> {
  const cut = (d: Doc | null, n: number) => (d ? { ...d, text: d.text.slice(0, n) } : null);
  const all = await Promise.all([
    ...sim.urls.map((u) => inTime(readPage(u).then((d) => cut(d, PAGE_CHARS)))),
    ...plan.drugs.map((g) => inTime(fetchLabel(g).then((d) => cut(d, LABEL_CHARS)))),
    ...plan.procedures.map((p) => Promise.resolve(pageDoc(p, PAGE_CHARS))),
  ]);
  return all.filter((d): d is Doc => !!d);
}

function caseView(sim: Sim, plan: Plan) {
  const p = plan.patient;
  return {
    id: sim.id, title: plan.title, setting: plan.setting, handover: plan.handover,
    patient: { name: p.name, age: p.age, sex: p.sex, weightKg: p.weight_kg, allergies: p.allergies, codeStatus: p.code_status, background: p.background },
    planned: plan.stages_planned, level: sim.level, tier: tierOf(sim.level).name,
  };
}

function summaryOf(sim: Sim) {
  const scored = sim.turns.filter((t) => t.score !== undefined);
  return {
    points: sim.points, questions: scored.length,
    accuracy: scored.length ? scored.reduce((a, t) => a + t.score!, 0) / scored.length : 0,
    startLevel: sim.startLevel, level: sim.level, tier: tierOf(sim.level).name,
    sources: [...new Map(sim.turns.flatMap((t) => t.evidence).map((e) => [e.url, { title: e.title, url: e.url }])).values()],
  };
}

/** Scores an answer, moves the level, and returns what the app shows after answering. */
function settle(sim: Sim, turn: Turn, a: AnswerIn, score: number, submittedAt: number, extra: { feedback?: string; missed?: string[] } = {}) {
  const q = turn.stage.question!;
  // Time on the question, measured here (less a little for the network); the app can't change it.
  const seconds = Math.max(1, (submittedAt - turn.servedAt) / 1000 - 1.5);
  const pace = paceOf(seconds, q.expected_seconds);
  const before = sim.level;
  sim.level = adapt(sim.level, score, pace);
  const points = pointsFor(score, before, pace);
  sim.points += points;
  // Ticked in another order, a select-all answer is still the same answer (it is part of a saved stage's key).
  const said = q.type === 'multi' ? { ...a, choices: [...new Set(a.choices || [])].sort((x, y) => (q.options[x]?.text ?? '').localeCompare(q.options[y]?.text ?? '')) } : a;
  Object.assign(turn, { answer: describeAnswer(q, said), score, seconds, pace });
  return {
    score, points, pace, seconds: Math.round(seconds), expectedSeconds: q.expected_seconds,
    levelBefore: before, level: sim.level, tier: tierOf(sim.level).name,
    correct: q.correct, calc: q.calc, rubric: q.type === 'free' ? q.rubric : undefined,
    whys: q.options.map((o) => o.why), teaching: q.teaching,
    how: q.how || [], pictures: (q.pictures || []).map(picture).filter((p) => !!p), feedback: extra.feedback || '', missed: extra.missed || [], evidence: turn.evidence,
  };
}

// ── Routes ──

export const start: Handler = async (req, caller, deps) => {
  const { s, b, owner } = await ready(req, caller, deps.store);
  if (s.maintenance) return err(503, 'maintenance');
  if (!s.simEnabled) return err(503, 'off');
  // A co-op shift's patient belongs to the room.
  const room = typeof b.room === 'string' ? b.room : '';
  if (room && (!caller || !(await isMember(deps, room, caller.sub)))) return err(403, 'not_in_room');
  const unit = unitById(String(b.unit || ''));
  const focus = String(b.focus || 'clinical') as Focus;
  if (!unit || !(focus in FOCUS)) return err(400, 'invalid', { detail: 'unit or focus' });
  const urls = (Array.isArray(b.urls) ? b.urls : []).filter((u): u is string => typeof u === 'string' && isOfficialUrl(u)).slice(0, 3);
  if (focus === 'standards' && !urls.length) return err(400, 'invalid', { detail: 'a standards case needs the regulator pages' });
  const province = typeof b.province === 'string' ? b.province.slice(0, 40) : undefined;
  const avoid = (Array.isArray(b.avoid) ? b.avoid : []).filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 80)).slice(0, 6);
  const level = clampLevel(Number(b.level) || 2);
  const cast = typeof b.cast === 'string' && b.cast in CASTS ? b.cast : undefined;
  const stop = await limited(req, caller, owner, s, deps.store);
  if (stop) return stop;
  const sim: Sim = {
    id: randomUUID(), owner: room ? 'room:' + room : owner, unit: unit.id, focus, province, urls, cast, level, startLevel: level, points: 0,
    plan: null, turns: [], done: false, createdAt: new Date().toISOString(), job: null, ...(room ? { room } : {}),
  };
  await launch(deps, sim, { kind: 'plan', avoid }, owner);
  return ok({ id: sim.id, pending: true });
};

export const next: Handler = async (req, caller, deps) => {
  const { s, b, owner } = await ready(req, caller, deps.store);
  const sim = await load(deps, b.id, owner, caller);
  if (!isSim(sim)) return sim;
  const busy = await jobReply(deps.store, sim);
  if (busy) return busy;
  if (!sim.plan) return err(409, 'not_planned');
  if (sim.done) return err(409, 'case_over');
  const last = sim.turns[sim.turns.length - 1];
  // Asked again before answering (a reload, a lost reply): the same stage, not a new one.
  if (last?.stage.question && last.answer === undefined) return ok({ stage: publicStage(last.stage), n: sim.turns.length, planned: sim.plan.stages_planned, level: sim.level, done: false });
  if (s.maintenance) return err(503, 'maintenance');
  if (!s.simEnabled) return err(503, 'off');
  const stop = await limited(req, caller, owner, s, deps.store);
  if (stop) return stop;
  const twist = typeof b.twist === 'string' && b.twist in TWISTS ? b.twist : undefined;
  await launch(deps, sim, { kind: 'stage', twist }, owner);
  return PENDING;
};

/**
 * The ward's pace, written by the AI: how the next part of the shift goes (quiet, steady,
 * busy, chaotic), when admissions may come, and the surprises. Polled like a case.
 */
export const shift: Handler = async (req, caller, deps) => {
  const { s, b, owner } = await ready(req, caller, deps.store);
  if (s.maintenance) return err(503, 'maintenance');
  if (!s.simEnabled) return err(503, 'off');
  const unit = unitById(String(b.unit || ''));
  if (!unit) return err(400, 'invalid', { detail: 'unit' });
  const level = clampLevel(Number(b.level) || 2);
  const after = MOODS.includes(b.after as Mood) ? (b.after as Mood) : undefined;
  const part = Math.min(50, Math.max(1, Math.round(Number(b.part)) || 1));
  const stop = await limited(req, caller, owner, s, deps.store);
  if (stop) return stop;
  const sim: Sim = {
    id: randomUUID(), owner, unit: unit.id, focus: 'clinical', urls: [], level, startLevel: level, points: 0,
    plan: null, turns: [], done: true, createdAt: new Date().toISOString(), job: null,
  };
  await launch(deps, sim, { kind: 'shift', part, after }, owner);
  return ok({ id: sim.id, pending: true });
};

export const answer: Handler = async (req, caller, deps) => {
  const { s, b, owner } = await ready(req, caller, deps.store);
  const sim = await load(deps, b.id, owner, caller);
  if (!isSim(sim)) return sim;
  if (sim.job?.state === 'running') return PENDING;
  const turn = sim.turns[sim.turns.length - 1];
  const q = turn?.stage.question;
  if (!q || turn.answer !== undefined) return err(409, 'nothing_to_answer');
  const a = (b.answer || {}) as AnswerIn;

  if (q.type === 'free') {
    const text = typeof a.text === 'string' ? a.text.trim().slice(0, 1200) : '';
    if (text.length < 3) return err(400, 'empty');
    const stop = await limited(req, caller, owner, s, deps.store);
    if (stop) return stop;
    await launch(deps, sim, { kind: 'grade', text, submittedAt: Date.now() }, owner);
    return PENDING;
  }
  const result = settle(sim, turn, a, gradeFixed(q, a), Date.now());
  await deps.store.putSim(sim.id, sim, TTL_SEC);
  await announce(deps, sim, owner, result, a);
  return ok(result);
};

export const poll: Handler = async (req, caller, deps) => {
  const { b, owner } = await ready(req, caller, deps.store);
  const sim = await load(deps, b.id, owner, caller);
  if (!isSim(sim)) return sim;
  return (await jobReply(deps.store, sim)) || err(409, 'nothing_pending');
};

/**
 * In the 3D ward a stage can be ready while the nurse is busy with another patient. The app
 * says when the nurse reaches this one, and the answer clock starts then. Once per stage,
 * and only before answering, so it can't be used to rewind the clock.
 */
export const seen: Handler = async (req, caller, deps) => {
  const { b, owner } = await ready(req, caller, deps.store);
  const sim = await load(deps, b.id, owner, caller);
  if (!isSim(sim)) return sim;
  const last = sim.turns[sim.turns.length - 1];
  if (!last?.stage.question || last.answer !== undefined || last.seen || sim.job) return err(409, 'nothing_to_see');
  last.servedAt = Date.now();
  last.seen = true;
  await deps.store.putSim(sim.id, sim, TTL_SEC);
  return ok({ ok: true });
};

/** In a co-op shift, everyone hears how an answer went (the key stays here; they get it when they look). */
async function announce(deps: Deps, sim: Sim, who: string, r: ReturnType<typeof settle>, a: AnswerIn) {
  if (!sim.room) return;
  await emit(deps, sim.room, who.replace(/^u:/, ''), {
    type: 'answered', sim: sim.id, n: sim.turns.length, score: r.score, points: r.points, pace: r.pace, level: r.level,
    answer: a, result: r,
  }).catch((e) => console.error('room announce failed', (e as Error).message));
}

// ── Saved cases (cache.ts) ──
//
// A case is planned for a unit, a kind, a tier and a patient. Another nurse who asks for the same
// can get it, as long as they never had it. Its stages are saved by every choice that led to
// them, so the case still reacts to each nurse: a new path is written by the AI as before.

interface SavedPlan { plan: Plan; usd: number }
interface SavedStage { stage: Stage; evidence: Turn['evidence']; usd: number }

const poolOf = (sim: Sim, e: EngineChoice) => keyOf('plan', e.provider, e.model, sim.unit, sim.focus, tierOf(sim.level).n, sim.cast || '', sim.province || '', sim.urls);

/** A saved case this nurse never had, or null. */
async function savedPlan(deps: Deps, pool: string, who: string, avoid: string[]) {
  if (!who) return null;
  const [cases, had] = await Promise.all([deps.store.query<SavedPlan>('CASES#' + pool, { limit: 60 }), deps.store.query('SEEN#' + who, { limit: 1000 })]);
  const before = new Set(had.map((r) => r.sk));
  const fresh = cases.filter((c) => !before.has(c.sk) && !avoid.includes(c.data.plan.title));
  const c = fresh[Math.floor(Math.random() * fresh.length)];
  return c ? { id: c.sk, ...c.data } : null;
}

/** The key of the next stage: the case, where it stands, and every answer so far. Null once an answer was written freely. */
function stageKey(sim: Sim, trend: string, twist?: string): string | null {
  if (!sim.from || sim.turns.some((t) => !t.saved || t.stage.question?.type === 'free')) return null;
  const last = sim.turns[sim.turns.length - 1];
  return keyOf('stage', sim.from.id, tierOf(sim.level).n, trend, twist || '', last ? [last.saved, last.answer] : []);
}

/** A nurse reported a case as wrong: nobody else gets it. */
export async function dropCase(deps: Deps, id: string, turn: number) {
  const sim = await deps.store.getSim<Sim>(id);
  if (!sim?.from) return;
  const key = sim.turns[turn]?.saved;
  await Promise.all([deps.store.delItem('CASES#' + sim.from.pool, sim.from.id), key ? deps.store.delItem('STAGE#' + key, 'S') : null]);
}

/** What an illustrated guide needs to explain a question of a case. Only once it is answered: the guide gives the answer away. */
export async function caseTopic(deps: Deps, caller: Caller | null, b: Record<string, unknown>) {
  const sim = await load(deps, b.simId, ownerOf(caller, b.device), caller);
  if (!isSim(sim) || !sim.plan) return null;
  const t = sim.turns[Number.isInteger(b.turn) ? Number(b.turn) : sim.turns.length - 1];
  const q = t?.stage.question;
  if (!q || t.answer === undefined) return null;
  const answer = q.calc ? `${q.calc.answer} ${q.calc.unit}` : q.type === 'free' ? q.rubric : q.correct.map((i) => q.options[i].text).join('; ');
  const context = [t.stage.narrative, ...t.stage.vitals.map((v) => `${v.label}: ${v.value}`), ...t.stage.data.map((d) => `${d.label}: ${d.value}`), `The question: ${q.prompt}`, `The right answer: ${answer}`, `What it teaches: ${q.teaching}`].join('\n').slice(0, 6000);
  return {
    ask: `The knowledge behind this clinical question, so that the nurse understands why and gets it right next time: ${q.prompt}`.slice(0, 1400),
    context, urls: sim.urls,
    drugs: sim.plan.drugs.filter((d) => context.toLowerCase().includes(d.split(' ')[0])).slice(0, 2),
    pages: sim.plan.procedures.slice(0, 1),
  };
}

// ── The background job ──

/** Does the AI work a case is waiting for, and records the result (or the error) on the case. */
export async function runJob(deps: Deps, id: string): Promise<void> {
  const sim = await deps.store.getSim<Sim>(id);
  const job = sim?.job;
  if (!sim || !job || job.state !== 'running') return;
  try {
    const s = await getSettings(deps.store);
    const engine = job.kind === 'shift' ? shiftEngineOf(s) : simEngineOf(s);
    const keys = await getKeys();
    const unit = unitById(sim.unit)!;
    const who = job.who || (sim.owner.startsWith('room:') ? '' : sim.owner);
    // What the calls cost, and whether the usual model made them (the saver model's work is not saved).
    let usd = 0, usual = true;
    const call = async (name: string, schema: Record<string, unknown>, prompt: string, docs: Doc[] = [], maxTokens = engine.maxTokens, system = SIM_SYSTEM) => {
      const r = await metered(deps.store, s, { feature: job.kind === 'shift' ? 'shift' : 'case', who, engine: { ...engine, maxTokens } },
        (e) => deps.json(keys, e, { name, schema, system, docs, prompt, timeoutMs: JOB_AI_TIMEOUT_MS }));
      usd += costOf(s, r.model, r.usage.input, r.usage.output) ?? 0;
      usual &&= r.model === engine.model;
      return r.data;
    };

    if (job.kind === 'shift') {
      const plan = cleanShift(await call('sim_shift', SHIFT_SCHEMA, shiftPrompt({ unit, level: sim.level, after: job.after, part: job.part || 1 }), [], Math.min(engine.maxTokens, 4000), SHIFT_SYSTEM));
      if (!plan) throw new AiError('failed', 'the shift plan came back empty');
      job.result = plan;
    } else if (job.kind === 'plan') {
      const pool = poolOf(sim, engine);
      const old = s.contentCache ? await savedPlan(deps, pool, who, job.avoid || []) : null;
      const plan = old?.plan || cleanPlan(await call('sim_plan', PLAN_SCHEMA, planPrompt({ unit, focus: sim.focus, level: sim.level, province: sim.province, avoid: job.avoid || [], cast: sim.cast ? CASTS[sim.cast] : undefined })));
      if (!plan) throw new AiError('failed', 'the plan came back incomplete');
      if (sim.focus === 'ngn') plan.stages_planned = 6;
      plan.procedures = plan.procedures.filter((p) => pageById(p));
      if (old) {
        sim.from = { pool, id: old.id };
        await reused(deps.store, 'case', old.usd);
      } else if (s.contentCache && usual) {
        sim.from = { pool, id: randomUUID() };
        await deps.store.putItem('CASES#' + pool, sim.from.id, { plan, usd } satisfies SavedPlan, s.cacheDays * 86400);
      }
      if (sim.from && who) await deps.store.putItem('SEEN#' + who, sim.from.id, { at: Date.now() }, 400 * 86400);
      sim.plan = plan;
      job.result = caseView(sim, plan);
    } else if (job.kind === 'stage') {
      const plan = sim.plan!;
      const answered = sim.turns.filter((t) => t.score !== undefined).map((t) => ({ score: t.score!, pace: t.pace || 'steady' as Pace }));
      const mustEnd = answered.length >= plan.stages_planned;
      const trend = trendOf(answered);
      // A debrief reviews this nurse's own decisions: it is never shared.
      const key = s.contentCache && !mustEnd ? stageKey(sim, trend, job.twist) : null;
      const old = key ? await deps.store.getItem<SavedStage>('STAGE#' + key, 'S') : null;
      let stage: Stage | null, evidence: Turn['evidence'];
      if (old) {
        ({ stage, evidence } = old);
        await reused(deps.store, 'case', old.usd);
      } else {
        const docs = await docsFor(sim, plan);
        stage = cleanStage(await call('sim_stage', STAGE_SCHEMA, stagePrompt({ unit, focus: sim.focus, plan, level: sim.level, trend, turns: sim.turns, mustEnd, twist: job.twist }), docs, Math.max(engine.maxTokens, STAGE_TOKENS)));
        if (!stage) throw new AiError('failed', 'the stage came back incomplete');
        // Only pictures from this case's own documents.
        if (stage.question) stage.question.pictures = stage.question.pictures.filter((id) => docs.some((d) => d.url === picture(id)?.url));
        evidence = verifyCites(stage.question?.evidence || stage.debrief?.evidence || [], docs);
        if (key && usual && stage.question) await deps.store.putItem('STAGE#' + key, 'S', { stage, evidence, usd } satisfies SavedStage, s.cacheDays * 86400);
      }
      // A case ends with a debrief: past the planned points a question is dropped,
      // and a debrief arriving early ends the case there.
      if (mustEnd && stage.debrief) stage.question = null;
      if (stage.question) stage.question = { ...shuffleQuestion(stage.question), expected_seconds: expectedSeconds(stage.question.expected_seconds) };
      if (stage.question) stage.debrief = null;
      // The answer clock starts when the nurse can see the stage, not when it was asked for.
      sim.turns.push({ stage, servedAt: Number.MAX_SAFE_INTEGER, evidence, ...(key && usual && stage.question ? { saved: key } : {}) });
      sim.done = !stage.question;
      job.result = {
        stage: publicStage(stage), n: sim.turns.length, planned: plan.stages_planned, level: sim.level, done: sim.done,
        ...(sim.done ? { evidence, summary: summaryOf(sim) } : {}),
      };
    } else {
      const turn = sim.turns[sim.turns.length - 1];
      const g = cleanGrade(await call('sim_grade', GRADE_SCHEMA, gradePrompt({ stage: turn.stage, text: job.text || '' }), [], Math.min(engine.maxTokens, 4000)));
      const r = settle(sim, turn, { text: job.text }, g.score, job.submittedAt || Date.now(), g);
      job.result = r;
      await announce(deps, sim, job.who || '', r, { text: job.text });
    }
    job.state = 'ready';
  } catch (e) {
    if (e instanceof BudgetError) {
      job.state = 'error';
      job.error = BUDGET_CODES[e.scope];
      await deps.store.putSim(sim.id, sim, TTL_SEC);
      return;
    }
    const code = e instanceof AiError ? e.code : 'failed';
    console.error('sim job failed:', job.kind, code, (e as Error).message);
    job.state = 'error';
    job.error = AI_ERRORS[code];
    // The engine's own message helps an admin fix the settings. Not for key problems: those
    // messages can echo part of the key, and players don't need them.
    if (code === 'failed') job.detail = String((e as Error).message || '').replace(/sk-[\w*-]+/g, 'sk-…').slice(0, 300);
  }
  await deps.store.putSim(sim.id, sim, TTL_SEC);
}
