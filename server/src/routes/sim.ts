// /sim/*: AI-written clinical cases that change with the nurse's answers.
//
//   POST /sim/start   plans a new case and returns the patient and the handover
//   POST /sim/next    writes the next stage (or the debrief) from the answers so far
//   POST /sim/answer  grades the current question and moves the difficulty level
//
// The case lives on the server (see store.ts), with its answer keys. Grading of every
// fixed-answer question is done here, in code; the AI only grades written answers.
import { randomUUID } from 'node:crypto';
import { ok, err, parse, day, type Handler, type Req, type Res, type Deps } from '../http.js';
import type { Caller } from '../auth.js';
import { getSettings, simEngineOf, type Settings } from '../settings.js';
import { getKeys } from '../keys.js';
import { fetchLabel, fetchPage, isOfficialUrl, type Doc } from '../sources.js';
import { AiError } from '../ai/types.js';
import { adapt, clampLevel, expectedSeconds, paceOf, pointsFor, tierOf, trendOf, type Pace } from '../sim/levels.js';
import { unitById, PROCEDURES, FOCUS, type Focus } from '../sim/catalog.js';
import { SIM_SYSTEM, planPrompt, stagePrompt, gradePrompt } from '../sim/prompt.js';
import {
  PLAN_SCHEMA, STAGE_SCHEMA, GRADE_SCHEMA, cleanPlan, cleanStage, cleanGrade, shuffleQuestion, gradeFixed,
  describeAnswer, publicStage, verifyCites, type Plan, type Stage, type AnswerIn,
} from '../sim/schema.js';

const TTL_SEC = 6 * 3600;
const LABEL_CHARS = 14000; // per drug: keeps a case's documents to a few thousand tokens each
const PAGE_CHARS = 12000;

interface Turn {
  stage: Stage;
  servedAt: number;
  evidence: { title: string; url: string; quote: string }[];
  answer?: string; score?: number; seconds?: number; pace?: Pace;
}
interface Sim {
  id: string; owner: string; unit: string; focus: Focus; province?: string; urls: string[];
  level: number; startLevel: number; points: number; plan: Plan; turns: Turn[]; done: boolean; createdAt: string;
}

const AI_ERRORS = { no_key: 'off', key_rejected: 'ai_unavailable', failed: 'ai_error' } as const;
function aiFailed(e: unknown): Res {
  const code = e instanceof AiError ? e.code : 'failed';
  console.error('sim ai failed:', code, (e as Error).message);
  return err(502, AI_ERRORS[code]);
}

const ownerOf = (caller: Caller | null, device: unknown) => (caller ? `u:${caller.sub}` : `d:${typeof device === 'string' ? device.slice(0, 64) : ''}`);

/** Every AI call counts: per minute per nurse/device and per IP, and per day. */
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

async function load(store: Deps['store'], id: unknown, owner: string): Promise<Sim | Res> {
  if (typeof id !== 'string' || !/^[\w-]{10,60}$/.test(id)) return err(400, 'invalid', { detail: 'case id' });
  const sim = await store.getSim<Sim>(id);
  if (!sim || sim.owner !== owner) return err(404, 'case_gone');
  return sim;
}

// The API gives up after 30 s and the AI may take 25: a slow site is skipped for this stage
// (pages are cached once read, so the next stage usually has it).
const DOC_WAIT_MS = 4000;
const inTime = <T>(p: Promise<T | null>) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), DOC_WAIT_MS))]);

/** The official documents for a case: regulator pages, then drug labels, then procedure pages. */
async function docsFor(sim: Sim): Promise<Doc[]> {
  const cut = (d: Doc | null, n: number) => (d ? { ...d, text: d.text.slice(0, n) } : null);
  const all = await Promise.all([
    ...sim.urls.map((u) => inTime(fetchPage(u).then((d) => cut(d, PAGE_CHARS)))),
    ...sim.plan.drugs.map((g) => inTime(fetchLabel(g).then((d) => cut(d, LABEL_CHARS)))),
    ...sim.plan.procedures.flatMap((p) => (PROCEDURES[p] ? [inTime(fetchPage(PROCEDURES[p].url).then((d) => cut(d && { ...d, title: `${PROCEDURES[p].title} (Clinical Procedures for Safer Patient Care, BCcampus, CC BY 4.0)` }, PAGE_CHARS)))] : [])),
  ]);
  return all.filter((d): d is Doc => !!d);
}

function caseView(sim: Sim) {
  const p = sim.plan.patient;
  return {
    id: sim.id, title: sim.plan.title, setting: sim.plan.setting, handover: sim.plan.handover,
    patient: { name: p.name, age: p.age, sex: p.sex, weightKg: p.weight_kg, allergies: p.allergies, codeStatus: p.code_status, background: p.background },
    planned: sim.plan.stages_planned, level: sim.level, tier: tierOf(sim.level).name,
  };
}

export const start: Handler = async (req, caller, { store, json }) => {
  const { s, b, owner } = await ready(req, caller, store);
  if (!s.simEnabled) return err(503, 'off');
  const unit = unitById(String(b.unit || ''));
  const focus = String(b.focus || 'clinical') as Focus;
  if (!unit || !(focus in FOCUS)) return err(400, 'invalid', { detail: 'unit or focus' });
  const urls = (Array.isArray(b.urls) ? b.urls : []).filter((u): u is string => typeof u === 'string' && isOfficialUrl(u)).slice(0, 3);
  if (focus === 'standards' && !urls.length) return err(400, 'invalid', { detail: 'a standards case needs the regulator pages' });
  const province = typeof b.province === 'string' ? b.province.slice(0, 40) : undefined;
  const avoid = (Array.isArray(b.avoid) ? b.avoid : []).filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 80)).slice(0, 6);
  const level = clampLevel(Number(b.level) || 2);
  const stop = await limited(req, caller, owner, s, store);
  if (stop) return stop;

  try {
    const r = await json(await getKeys(), simEngineOf(s), {
      name: 'sim_plan', schema: PLAN_SCHEMA, system: SIM_SYSTEM, docs: [], prompt: planPrompt({ unit, focus, level, province, avoid }),
    });
    await store.addUsage(day(), r.provider, r.model, r.usage.input, r.usage.output);
    const plan = cleanPlan(r.data);
    if (!plan) return err(502, 'ai_error');
    if (focus === 'ngn') plan.stages_planned = 6;
    const sim: Sim = {
      id: randomUUID(), owner, unit: unit.id, focus, province, urls, level, startLevel: level, points: 0,
      plan, turns: [], done: false, createdAt: new Date().toISOString(),
    };
    await store.putSim(sim.id, sim, TTL_SEC);
    return ok(caseView(sim));
  } catch (e) { return aiFailed(e); }
};

export const next: Handler = async (req, caller, { store, json }) => {
  const { s, b, owner } = await ready(req, caller, store);
  const sim = await load(store, b.id, owner);
  if (!('plan' in sim)) return sim;
  if (sim.done) return err(409, 'case_over');
  const last = sim.turns[sim.turns.length - 1];
  // Asked again before answering (a reload, a lost reply): the same stage, not a new one.
  if (last?.stage.question && last.answer === undefined) return ok({ stage: publicStage(last.stage), n: sim.turns.length, planned: sim.plan.stages_planned, level: sim.level, done: false });
  if (!s.simEnabled) return err(503, 'off');
  const stop = await limited(req, caller, owner, s, store);
  if (stop) return stop;

  const unit = unitById(sim.unit)!;
  const docs = await docsFor(sim);
  const answered = sim.turns.filter((t) => t.score !== undefined).map((t) => ({ score: t.score!, pace: t.pace || 'steady' as Pace }));
  const mustEnd = answered.length >= sim.plan.stages_planned;
  try {
    const r = await json(await getKeys(), simEngineOf(s), {
      name: 'sim_stage', schema: STAGE_SCHEMA, system: SIM_SYSTEM, docs,
      prompt: stagePrompt({ unit, focus: sim.focus, plan: sim.plan, level: sim.level, trend: trendOf(answered), turns: sim.turns, mustEnd }),
    });
    await store.addUsage(day(), r.provider, r.model, r.usage.input, r.usage.output);
    const stage = cleanStage(r.data);
    if (!stage) return err(502, 'ai_error');
    // A case ends with a debrief: past the planned points a question is dropped,
    // and a debrief arriving early ends the case there.
    if (mustEnd && stage.debrief) stage.question = null;
    if (stage.question) stage.question = { ...shuffleQuestion(stage.question), expected_seconds: expectedSeconds(stage.question.expected_seconds) };
    if (stage.question) stage.debrief = null;
    const evidence = verifyCites(stage.question?.evidence || stage.debrief?.evidence || [], docs);
    sim.turns.push({ stage, servedAt: Date.now(), evidence });
    sim.done = !stage.question;
    await store.putSim(sim.id, sim, TTL_SEC);
    return ok({
      stage: publicStage(stage), n: sim.turns.length, planned: sim.plan.stages_planned, level: sim.level, done: sim.done,
      ...(sim.done ? { evidence, summary: summaryOf(sim) } : {}),
    });
  } catch (e) { return aiFailed(e); }
};

function summaryOf(sim: Sim) {
  const scored = sim.turns.filter((t) => t.score !== undefined);
  return {
    points: sim.points, questions: scored.length,
    accuracy: scored.length ? scored.reduce((a, t) => a + t.score!, 0) / scored.length : 0,
    startLevel: sim.startLevel, level: sim.level, tier: tierOf(sim.level).name,
    sources: [...new Map(sim.turns.flatMap((t) => t.evidence).map((e) => [e.url, { title: e.title, url: e.url }])).values()],
  };
}

export const answer: Handler = async (req, caller, { store, json }) => {
  const { s, b, owner } = await ready(req, caller, store);
  const sim = await load(store, b.id, owner);
  if (!('plan' in sim)) return sim;
  const turn = sim.turns[sim.turns.length - 1];
  const q = turn?.stage.question;
  if (!q || turn.answer !== undefined) return err(409, 'nothing_to_answer');
  const a = (b.answer || {}) as AnswerIn;

  let score: number, feedback = '', missed: string[] = [];
  if (q.type === 'free') {
    const text = typeof a.text === 'string' ? a.text.trim().slice(0, 1200) : '';
    if (text.length < 3) return err(400, 'empty');
    const stop = await limited(req, caller, owner, s, store);
    if (stop) return stop;
    try {
      const r = await json(await getKeys(), { ...simEngineOf(s), maxTokens: 2000 }, { name: 'sim_grade', schema: GRADE_SCHEMA, system: SIM_SYSTEM, docs: [], prompt: gradePrompt({ stage: turn.stage, text }) });
      await store.addUsage(day(), r.provider, r.model, r.usage.input, r.usage.output);
      ({ score, feedback, missed } = cleanGrade(r.data));
    } catch (e) { return aiFailed(e); }
    a.text = text;
  } else {
    score = gradeFixed(q, a);
  }

  // Time on the question, measured here (less a little for the network); the app can't change it.
  const seconds = Math.max(1, (Date.now() - turn.servedAt) / 1000 - 1.5);
  const pace = paceOf(seconds, q.expected_seconds);
  const before = sim.level;
  sim.level = adapt(sim.level, score, pace);
  const points = pointsFor(score, before, pace);
  sim.points += points;
  Object.assign(turn, { answer: describeAnswer(q, a), score, seconds, pace });
  await store.putSim(sim.id, sim, TTL_SEC);

  return ok({
    score, points, pace, seconds: Math.round(seconds), expectedSeconds: q.expected_seconds,
    levelBefore: before, level: sim.level, tier: tierOf(sim.level).name,
    correct: q.correct, calc: q.calc, rubric: q.type === 'free' ? q.rubric : undefined,
    whys: q.options.map((o) => o.why), teaching: q.teaching, feedback, missed, evidence: turn.evidence,
  });
};
