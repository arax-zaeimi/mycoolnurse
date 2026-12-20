// /learn: illustrated guides, written by the AI on demand from official documents.
//
//   POST /learn        the guide, if it was made before; otherwise starts making it
//   POST /learn/poll   the guide once it is ready
//
// What can be asked for (body.kind):
//   ask    a question in the nurse's own words
//   drug   a medication: how it works, how to give it, what to watch
//   skill  a page of the picture atlas: a procedure or a piece of equipment
//   case   the question the nurse just answered in a live case
//
// Making one takes a minute, so it runs in the background like a case (deps.defer). A guide is
// the same for everyone who asks the same thing at the same depth, so it is saved and shared
// (cache.ts): the second nurse gets it at once, for free.
//
// Nothing is assumed: the AI only gets official documents, every claim must quote them
// (evidence.ts), and a second call checks each claim against its quote. What fails is dropped.
import { ok, err, parse, type Handler, type Deps } from '../http.js';
import { getSettings, engineOf, costOf, type Settings } from '../settings.js';
import { getKeys } from '../keys.js';
import { metered, BudgetError, BUDGET_CODES } from '../budget.js';
import { AiError } from '../ai/types.js';
import { askLimit } from './tutor.js';
import { caseTopic } from './sim.js';
import { keyOf, reused } from '../cache.js';
import { isOfficialUrl, fetchLabels, fetchTopic, readPage, labelPictures, type Doc, type Label } from '../sources.js';
import { pageById, pageByUrl, pageDoc, pagesForRoutes, webUrl } from '../learn/atlas.js';
import { LESSON_SCHEMA, CHECK_SCHEMA, ROUTE_SCHEMA, cleanLesson, claimsOf, tidy, factsIn, isRich, type Lesson } from '../learn/schema.js';
import { LESSON_SYSTEM, ROUTE_SYSTEM, CHECK_SYSTEM, MAX_ANGLE, lessonPrompt, routePrompt, checkPrompt, depthOf, type Depth } from '../learn/prompt.js';

const JOB_TTL = 900;
/** A job "running" for longer than this died with its function. */
const JOB_STALE_MS = 300_000;
// All documents together stay well under 100K tokens: beyond that the price per token goes up.
const MAX_DOCS = 6;
const DOCS_CHARS = 180_000;
const DOC_WAIT_MS = 9000;
/** Fewer proven facts than this is not a guide. */
const MIN_FACTS = 4;

/** What to explain, and where to look. Everything that shapes the guide is in here, so it is also its key. */
interface Topic {
  ask: string; context?: string;
  urls: string[]; drugs: string[]; pages: string[];
  /** Let the librarian (a short AI call) add documents. */
  route: boolean;
  depth: Depth; again: number;
}
interface Job { state: 'running' | 'error'; at: number; topic: Topic; who: string; error?: string }
interface SavedLesson { lesson: Lesson; usd: number }

const str = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const strs = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);
const isKey = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{40}$/.test(x);

const drugAsk = (d: string) => `The medication ${d}, as a nurse needs to know it at the bedside: how it works in the body, what it is for, how it is prepared and given step by step (with the equipment), dose ranges and rates, how fast it acts and wears off, what to monitor, serious adverse effects and how to recognise and respond to them, interactions, and who must not get it.`;
const skillAsk = (title: string) => `${title}: what it is for and when it is used, the equipment and its parts, how to set it up and do it step by step with every step shown, how to tell it is working, what can go wrong and how to troubleshoot it, and what to document.`;

async function topicOf(b: Record<string, unknown>, deps: Deps, caller: Parameters<Handler>[1]): Promise<Topic | string> {
  const base = { urls: [], drugs: [], pages: [], route: false, depth: depthOf(Number(b.level) || 2), again: Math.min(MAX_ANGLE, Math.max(0, Math.round(Number(b.again)) || 0)) };
  if (b.kind === 'drug') {
    const drug = str(b.drug, 60).toLowerCase();
    return drug.length < 3 ? 'drug' : { ...base, ask: drugAsk(drug), drugs: [drug] };
  }
  if (b.kind === 'skill') {
    const p = pageById(str(b.page, 80));
    return p ? { ...base, ask: skillAsk(p.title), pages: [p.id], route: true } : 'page';
  }
  if (b.kind === 'case') {
    const t = await caseTopic(deps, caller, b);
    return t ? { ...base, ...t, route: true } : 'case';
  }
  const q = str(b.q, 500);
  if (q.length < 3) return 'q';
  const title = str(b.title, 120), drug = str(b.drug, 60).toLowerCase();
  return { ...base, ask: q, ...(title ? { context: `The nurse was studying: ${title}` } : {}), urls: strs(b.urls).filter(isOfficialUrl).slice(0, 3), drugs: drug ? [drug] : [], route: true };
}

function keyFor(s: Settings, t: Topic) {
  const e = engineOf(s);
  // "What is MAP?" and "what is map" are the same question.
  const same = (x = '') => x.toLowerCase().replace(/[^\p{L}\p{N}%./+-]+/gu, ' ').trim().replace(/[. ]+$/, '');
  return keyOf('lesson', e.provider, e.model, { ...t, ask: same(t.ask), context: same(t.context) });
}

export const learn: Handler = async (req, caller, deps) => {
  const { store } = deps;
  const s = await getSettings(store);
  if (s.maintenance) return err(503, 'maintenance');
  if (!s.tutorEnabled) return err(503, 'off');
  const b = parse<Record<string, unknown>>(req) || {};
  const topic = await topicOf(b, deps, caller);
  if (typeof topic === 'string') return err(400, 'invalid', { detail: topic });
  const key = keyFor(s, topic);

  const hit = s.contentCache ? await store.getItem<SavedLesson>('LESSON#' + key, 'S') : null;
  if (hit) {
    await reused(store, 'guide', hit.usd);
    return ok({ lesson: hit.lesson });
  }
  const job = await store.getItem<Job>('LESSONJOB#' + key, 'S');
  if (job?.state === 'running' && Date.now() - job.at < JOB_STALE_MS) return ok({ pending: true, key });
  // The sources didn't cover this a moment ago: asking again would cost money for the same answer.
  if (job?.error === 'not_covered') return err(404, 'not_covered');

  const device = str(b.device, 64);
  const stop = await askLimit(req, caller, device, s, store, 'guide:');
  if (stop) return stop;
  await store.delItem('LESSON#' + key, 'S'); // with reuse switched off, an old copy must not answer the poll
  await store.putItem('LESSONJOB#' + key, 'S', { state: 'running', at: Date.now(), topic, who: caller ? `u:${caller.sub}` : `d:${device}` } satisfies Job, JOB_TTL);
  await deps.defer('learn:' + key);
  return ok({ pending: true, key });
};

export const learnPoll: Handler = async (req, _caller, { store }) => {
  const key = parse<{ key?: unknown }>(req)?.key;
  if (!isKey(key)) return err(400, 'invalid', { detail: 'key' });
  const hit = await store.getItem<SavedLesson>('LESSON#' + key, 'S');
  if (hit) return ok({ lesson: hit.lesson });
  const job = await store.getItem<Job>('LESSONJOB#' + key, 'S');
  if (!job) return err(404, 'lesson_gone');
  if (job.state === 'error') return err(job.error === 'not_covered' ? 404 : 502, job.error || 'ai_error');
  return Date.now() - job.at < JOB_STALE_MS ? ok({ pending: true, key }) : err(502, 'ai_error');
};

// ── The background job ──

const inTime = <T>(p: Promise<T>, late: T) => Promise.race([p.catch(() => late), new Promise<T>((r) => setTimeout(() => r(late), DOC_WAIT_MS).unref())]);

/** The documents for a topic, most important first, and the labels among them. */
async function gather(t: Topic, more: { drugs: string[]; pages: string[]; web: string[]; topics: string[] }) {
  const drugs = [...new Set([...t.drugs, ...more.drugs])].slice(0, 3);
  const [own, labels, topics] = await Promise.all([
    Promise.all(t.urls.map((u) => inTime(readPage(u), null))),
    Promise.all(drugs.map((d) => inTime(fetchLabels(d), [] as Label[]))),
    Promise.all([...more.web.map((u) => inTime(readPage(u), null)), ...more.topics.map((x) => inTime(fetchTopic(x), null))]),
  ]);
  // A guide about one drug gets both its labels (IV and oral); a question about several gets one each.
  const used = labels.flatMap((l) => l.slice(0, drugs.length === 1 ? 2 : 1));
  const routes = t.drugs.length ? pagesForRoutes(used.flatMap((l) => l.routes)) : [];
  const pages = [...new Set([...t.pages, ...more.pages, ...routes])].map((id) => pageDoc(id, 30000));
  const docs: Doc[] = [];
  let room = DOCS_CHARS;
  for (const d of [...own, ...pages.slice(0, t.pages.length), ...used, ...pages.slice(t.pages.length), ...topics]) {
    if (!d || docs.length >= MAX_DOCS || room < 2000 || docs.some((x) => x.url === d.url)) continue;
    const text = d.text.slice(0, room);
    room -= text.length;
    docs.push({ title: d.title, url: d.url, text });
  }
  return { docs, labels: used.filter((l) => docs.some((d) => d.url === l.url)) };
}

export async function runLesson(deps: Deps, key: string): Promise<void> {
  const { store } = deps;
  const job = await store.getItem<Job>('LESSONJOB#' + key, 'S');
  if (!job || job.state !== 'running') return;
  const t = job.topic;
  const fail = (error: string) => store.putItem('LESSONJOB#' + key, 'S', { ...job, state: 'error', error } satisfies Job, JOB_TTL);
  try {
    const s = await getSettings(store);
    const engine = engineOf(s);
    const keys = await getKeys();
    let usd = 0, usual = true, started = false;
    const call = async (o: { name: string; schema: Record<string, unknown>; system: string; prompt: string; docs?: Doc[]; maxTokens: number; timeoutMs: number; effort?: typeof engine.effort }) => {
      // The nurse's own cap decides whether a guide starts. Once started it is finished: stopping before
      // the fact check would charge for a guide nobody gets. The overall caps still apply to every call.
      const personal = !started;
      started = true;
      const r = await metered(store, s, { feature: 'guide', who: job.who, personal, engine: { ...engine, effort: o.effort || engine.effort, maxTokens: o.maxTokens } },
        (e) => deps.json(keys, e, { name: o.name, schema: o.schema, system: o.system, docs: o.docs || [], prompt: o.prompt, timeoutMs: o.timeoutMs }));
      usd += costOf(s, r.model, r.usage.input, r.usage.output) ?? 0;
      usual &&= r.model === engine.model;
      return (r.data || {}) as Record<string, unknown>;
    };

    let more = { drugs: [] as string[], pages: [] as string[], web: [] as string[], topics: [] as string[] };
    if (t.route) {
      const r = await call({ name: 'learn_route', schema: ROUTE_SCHEMA, system: ROUTE_SYSTEM, prompt: routePrompt(t.ask, t.context), maxTokens: 3000, timeoutMs: 40_000 });
      more = { drugs: strs(r.drugs).slice(0, 3).map((d) => d.toLowerCase()), pages: strs(r.pages).filter((p) => pageById(p)).slice(0, 3), web: strs(r.web).flatMap((x) => webUrl(x) || []).slice(0, 2), topics: strs(r.topics).slice(0, 2) };
    }
    const { docs, labels } = await gather(t, more);
    if (!docs.length) return await fail('no_sources');

    // Teaching well takes some thought: "low" effort is raised for the guide itself.
    const draft = cleanLesson(await call({
      name: 'lesson', schema: LESSON_SCHEMA, system: LESSON_SYSTEM, prompt: lessonPrompt(t), docs, maxTokens: 16000, timeoutMs: 170_000,
      effort: engine.effort === 'low' ? 'medium' : engine.effort,
    }), docs);
    const claims = claimsOf(draft);
    if (claims.length) {
      const c = await call({ name: 'learn_check', schema: CHECK_SCHEMA, system: CHECK_SYSTEM, prompt: checkPrompt(claims), maxTokens: 8000, timeoutMs: 60_000 });
      if (!Array.isArray(c.unsupported)) throw new AiError('failed', 'the fact check came back empty');
      const failed = new Set(c.unsupported.map((n) => claims[Number(n) - 1]).filter((x) => !!x));
      for (const x of failed) x.fail();
      tidy(draft);
      console.log(`guide ${key.slice(0, 8)}: ${docs.length} documents, ${claims.length} proven claims, ${draft.dropped} without proof, ${failed.size} failed the check, $${usd.toFixed(4)}`);
    }
    if (factsIn(draft) < MIN_FACTS) return await fail('not_covered');

    const videos = docs.flatMap((d) => pageByUrl(d.url)?.videos || []).slice(0, 4);
    const pictures = await Promise.all(labels.slice(0, 2).map(async (l) => (await inTime(labelPictures(l.setId), [])).map((url) => ({ drug: l.title.replace(/ \(US label.*$/, ''), url }))));
    const lesson: Lesson = {
      key, title: draft.title, summary: draft.summary, blocks: draft.blocks, quiz: draft.quiz, missing: draft.missing,
      sources: docs.map(({ title, url }) => ({ title, url })), videos, labelPictures: pictures.flat().slice(0, 6), depth: t.depth, at: new Date().toISOString(),
    };
    // A thin guide, or one by the saver model, is only kept long enough to be read.
    const keep = s.contentCache && usual && isRich(draft) ? s.cacheDays * 86400 : 3600;
    await store.putItem('LESSON#' + key, 'S', { lesson, usd } satisfies SavedLesson, keep);
    await store.delItem('LESSONJOB#' + key, 'S');
  } catch (e) {
    if (e instanceof BudgetError) return fail(BUDGET_CODES[e.scope]);
    const code = e instanceof AiError ? e.code : 'failed';
    console.error('guide failed:', code, (e as Error).message);
    await fail({ no_key: 'off', key_rejected: 'ai_unavailable', failed: 'ai_error' }[code]);
  }
}

/** A nurse reported a guide as wrong: it is not served again. Returns the copy for the reviewer. */
export async function dropLesson(deps: Deps, key: string): Promise<Lesson | null> {
  const hit = isKey(key) ? await deps.store.getItem<SavedLesson>('LESSON#' + key, 'S') : null;
  if (hit) await deps.store.delItem('LESSON#' + key, 'S');
  return hit?.lesson || null;
}
