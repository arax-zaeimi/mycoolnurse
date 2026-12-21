// The Med Squad's cards.
//   GET /meds: published cards and the built-in ids to hide, for the app.
//   GET / PUT / DELETE /admin/meds[/<id>]: every card, drafts and archived too, for admins.
import { ok, err, parse, type Handler, type Deps } from '../http.js';
import { log } from '../obs.js';
import {
  adminMeds, checkMed, cleanMed, deleteMed, getMed, publicMeds, saveMed, seedById, MED_ID, STATUSES,
  type Med, type MedRecord, type MedStatus,
} from '../meds.js';
import { getSettings, engineOf, costOf } from '../settings.js';
import { getKeys } from '../keys.js';
import { metered, BudgetError, BUDGET_CODES } from '../budget.js';
import { AiError } from '../ai/types.js';
import { fetchLabels, fetchBrands, labelPictures } from '../sources.js';
import { MED_SCHEMA, CHECK_SCHEMA, MED_SYSTEM, CHECK_SYSTEM, medPrompt, checkPrompt, claimsToCheck, proveDraft, assemble, type Drafted } from '../medgen.js';
import type { MedPicture } from '../../../src/data/meds.js';

export const publishedMeds: Handler = async (_req, _caller, { store }) =>
  ok(await publicMeds(store), { 'Cache-Control': 'public, max-age=60' });

export const listMeds: Handler = async (_req, _caller, { store }) => ok({ items: await adminMeds(store) });

interface SaveBody { v?: number; status?: string; med?: unknown; note?: string; reviewed?: boolean }

export const saveMedRoute: Handler = async (req, caller, { store }, id) => {
  const b = parse<SaveBody>(req);
  if (!b || !STATUSES.includes(b.status as MedStatus)) return err(400, 'invalid', { detail: `status must be ${STATUSES.join(', ')}` });
  const old = await getMed(store, id);
  const origin = old?.origin ?? (seedById(id) ? 'seed' : 'admin');
  const problem = checkMed(b.med, origin);
  if (problem) return err(400, 'invalid', { detail: problem });
  const card = b.med as Med;
  if (card.id !== id) return err(400, 'invalid', { detail: 'the card\'s id must match the id in the address' });
  const status = b.status as MedStatus;

  const now = new Date().toISOString();
  const rec: MedRecord = {
    ...cleanMed(card), status, origin, v: old?.v ?? 0, updatedAt: now, updatedBy: caller!.username,
    // Publishing is the admin's check against the sources, and it is recorded.
    ...(status === 'published' || b.reviewed ? { reviewedBy: caller!.username, reviewedAt: now } : old?.reviewedBy ? { reviewedBy: old.reviewedBy, reviewedAt: old.reviewedAt } : {}),
    ...(typeof b.note === 'string' && b.note.trim() ? { note: b.note.trim().slice(0, 500) } : {}),
    ...(old?.proof ? { proof: old.proof } : {}),
    ...(old?.proposal ? { proposal: old.proposal } : {}),
  };
  const saved = await saveMed(store, rec, Number.isInteger(b.v) ? (b.v as number) : old?.v ?? 0);
  if (!saved) return err(409, 'changed', { detail: 'Someone else saved this card first. Reload it and try again.' });

  await log(store, {
    level: 'info', kind: 'audit', who: 'u:' + caller!.sub,
    msg: `${caller!.username} ${old ? `saved med card "${card.name}"` : `added med card "${card.name}"`} as ${status}`,
    data: { id, status, was: old?.status ?? (seedById(id) ? 'built-in' : null) },
  });
  return ok(saved);
};

export const deleteMedRoute: Handler = async (_req, caller, { store }, id) => {
  const old = await getMed(store, id);
  if (!old) return err(404, 'not_found');
  await deleteMed(store, id);
  await log(store, {
    level: 'info', kind: 'audit', who: 'u:' + caller!.sub,
    msg: `${caller!.username} deleted med card "${old.name}"${seedById(id) ? ' (the built-in card is back)' : ''}`, data: { id },
  });
  return ok({ done: true });
};

// ── Drafting cards with the AI ──
//   POST /admin/meds-generate   { drugs: [{ name, id?, lib? }] }: starts one background job per drug
//   GET  /admin/meds-jobs       the latest jobs and how they ended
//   POST /admin/meds/<id>       { action: "apply" | "dismiss", v }: what to do with a newer draft of an existing card

const JOBS = 'MEDJOB';
const JOB_TTL = 3 * 86400;
/** A job "running" for longer than this died with its function. */
const JOB_STALE_MS = 300_000;
const DOCS_CHARS = 150_000;
const NAME = /^[\p{L}\p{N} ,/.'-]{3,60}$/u;
const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const title = (n: string) => n.trim().replace(/(^|[\s/-])\p{L}/gu, (m) => m.toUpperCase());

export interface MedJob {
  /** The row's sort key. */
  sk: string; drug: string; medId: string; lib?: string;
  state: 'running' | 'done' | 'error';
  at: string; who: string; error?: string;
  /** done: what became of the draft */
  result?: 'new-draft' | 'published' | 'proposal'; usd?: number; note?: string;
}

export const generateMeds: Handler = async (req, caller, deps) => {
  const b = parse<{ drugs?: { name?: unknown; id?: unknown; lib?: unknown }[] }>(req);
  const list = Array.isArray(b?.drugs) ? b!.drugs : [];
  if (!list.length || list.length > 10) return err(400, 'invalid', { detail: 'name 1 to 10 drugs' });
  const started: MedJob[] = [], skipped: { drug: string; why: string }[] = [];
  const stamp = new Date().toISOString();
  for (const [i, d] of list.entries()) {
    const drug = typeof d.name === 'string' ? d.name.replace(/\s+/g, ' ').trim() : '';
    if (!NAME.test(drug)) { skipped.push({ drug, why: 'the name should be 3 to 60 letters, e.g. "furosemide"' }); continue; }
    const medId = typeof d.id === 'string' && d.id ? d.id : slug(drug);
    if (!MED_ID.test(medId)) { skipped.push({ drug, why: 'the id must be lowercase letters, numbers and dashes' }); continue; }
    const lib = typeof d.lib === 'string' && /^[a-z0-9-]{2,60}$/.test(d.lib) ? d.lib : undefined;
    const busy = (await deps.store.query<MedJob>(JOBS, { desc: true, limit: 40 })).some((r) => r.data.medId === medId && r.data.state === 'running' && Date.now() - Date.parse(r.data.at) < JOB_STALE_MS);
    if (busy) { skipped.push({ drug, why: 'a draft is already being written' }); continue; }
    const at = new Date(Date.parse(stamp) + i).toISOString();
    const job: MedJob = { sk: `${at}#${medId}`, drug, medId, ...(lib ? { lib } : {}), state: 'running', at, who: caller!.sub };
    await deps.store.putItem(JOBS, job.sk, job, JOB_TTL);
    await deps.defer('med:' + job.sk);
    started.push(job);
  }
  if (started.length) await log(deps.store, { level: 'info', kind: 'audit', who: 'u:' + caller!.sub, msg: `${caller!.username} asked the AI to draft: ${started.map((j) => j.drug).join(', ')}` });
  return ok({ started, skipped });
};

export const medJobs: Handler = async (_req, _caller, { store }) => {
  const rows = await store.query<MedJob>(JOBS, { desc: true, limit: 40 });
  // A job that has been "running" too long died with its function.
  return ok({ jobs: rows.map(({ data: j }) => (j.state === 'running' && Date.now() - Date.parse(j.at) > JOB_STALE_MS ? { ...j, state: 'error' as const, error: 'timed out' } : j)) });
};

export const medAction: Handler = async (req, caller, { store }, id) => {
  const b = parse<{ action?: string; v?: number }>(req);
  const old = await getMed(store, id);
  if (!old?.proposal) return err(404, 'not_found', { detail: 'there is no newer draft for this card' });
  if (b?.action !== 'apply' && b?.action !== 'dismiss') return err(400, 'invalid', { detail: 'action must be apply or dismiss' });
  const now = new Date().toISOString();
  const { proposal, ...rest } = old;
  const rec: MedRecord = b.action === 'apply'
    ? { ...rest, ...proposal.card, status: old.status, proof: proposal.proof, reviewedBy: caller!.username, reviewedAt: now, updatedAt: now, updatedBy: caller!.username }
    : { ...rest };
  const saved = await saveMed(store, rec, Number.isInteger(b.v) ? (b.v as number) : old.v);
  if (!saved) return err(409, 'changed', { detail: 'Someone else saved this card first. Reload it and try again.' });
  await log(store, { level: 'info', kind: 'audit', who: 'u:' + caller!.sub, msg: `${caller!.username} ${b.action === 'apply' ? 'applied' : 'dismissed'} the newer draft of "${old.name}"`, data: { id } });
  return ok(saved);
};

const inTime = <T>(p: Promise<T>, late: T) => Promise.race([p.catch(() => late), new Promise<T>((r) => setTimeout(() => r(late), 9000).unref())]);

/** The background job: label → draft → proof → second check → saved as a draft (or a proposal). */
export async function runMedJob(deps: Deps, sk: string): Promise<void> {
  const { store } = deps;
  const job = await store.getItem<MedJob>(JOBS, sk);
  if (!job || job.state !== 'running') return;
  const end = (patch: Partial<MedJob>) => store.putItem(JOBS, sk, { ...job, ...patch }, JOB_TTL);
  try {
    const s = await getSettings(store);
    const engine = engineOf(s);
    const keys = await getKeys();
    let usd = 0;
    const call = async (o: { name: string; schema: Record<string, unknown>; system: string; prompt: string; docs?: { title: string; url: string; text: string }[]; maxTokens: number; timeoutMs: number; effort?: typeof engine.effort }) => {
      const r = await metered(store, s, { feature: 'meds', who: 'u:' + job.who, admin: true, engine: { ...engine, effort: o.effort || engine.effort, maxTokens: o.maxTokens } },
        (e) => deps.json(keys, e, { name: o.name, schema: o.schema, system: o.system, docs: o.docs || [], prompt: o.prompt, timeoutMs: o.timeoutMs }));
      usd += costOf(s, r.model, r.usage.input, r.usage.output) ?? 0;
      return (r.data || {}) as Record<string, unknown>;
    };

    const [labels, brands] = await Promise.all([inTime(fetchLabels(job.drug), []), inTime(fetchBrands(job.drug), [])]);
    const docs: { title: string; url: string; text: string }[] = [];
    let room = DOCS_CHARS;
    for (const l of labels) { const text = l.text.slice(0, room); if (text.length < 500) continue; room -= text.length; docs.push({ title: l.title, url: l.url, text }); }
    if (!docs.length) return await end({ state: 'error', error: 'No FDA label was found for this name. Try the generic name.' });
    const first = labels[0];
    const pictures: MedPicture[] = (first?.setId ? await inTime(labelPictures(first.setId), []) : []).slice(0, 4).map((url, i) => ({
      url, caption: `Picture ${i + 1} from the ${job.drug} FDA label`, credit: 'FDA label on DailyMed, US National Library of Medicine', page: first.url,
    }));

    const draft = await call({
      name: 'med_card', schema: MED_SCHEMA, system: MED_SYSTEM, prompt: medPrompt(job.drug), docs, maxTokens: 8000, timeoutMs: 170_000,
      effort: engine.effort === 'low' ? 'medium' : engine.effort,
    });
    const proved = proveDraft(draft, docs);
    if (!proved.claims.length) return await end({ state: 'error', error: 'Nothing the AI wrote could be matched to the label.' });
    const c = await call({ name: 'med_check', schema: CHECK_SCHEMA, system: CHECK_SYSTEM, prompt: checkPrompt(claimsToCheck(proved)), maxTokens: 8000, timeoutMs: 60_000 });
    if (!Array.isArray(c.unsupported)) throw new AiError('failed', 'the fact check came back empty');
    const failed = new Set(c.unsupported.map((n) => proved.claims[Number(n) - 1]?.id).filter((x): x is string => !!x));

    const brand = brands.length ? brands.join(' · ') : 'Generic in Canada';
    const extraSources = brands.length ? [{ name: 'Health Canada Drug Product Database', url: `https://health-products.canada.ca/dpd-bdpp/search/fast-recherche?lang=eng&term=${encodeURIComponent(job.drug)}` }] : [];
    const made = assemble(proved, failed, { name: job.drug, id: job.medId, lib: job.lib, brand, pictures, extraSources, docs }, title(job.drug));
    if (typeof made === 'string') return await end({ state: 'error', error: made, usd });

    const result = await keep(deps, job, made, s.medAutoPublish);
    console.log(`med ${job.medId}: ${docs.length} documents, ${proved.claims.length} proven statements, ${failed.size} failed the check, ${made.dropped} left out, $${usd.toFixed(4)} → ${result}`);
    await end({ state: 'done', result, usd, ...(made.note ? { note: made.note } : {}) });
    await log(store, { level: 'info', kind: 'job', who: 'u:' + job.who, msg: `AI drafted med card "${made.card.name}" (${result})`, data: { id: job.medId, usd, dropped: made.dropped } });
  } catch (e) {
    if (e instanceof BudgetError) return end({ state: 'error', error: `Paused by the AI budget (${BUDGET_CODES[e.scope]}). Raise the caps under Budget to continue.` });
    const code = e instanceof AiError ? e.code : 'failed';
    console.error('med job failed:', code, (e as Error).message);
    await end({ state: 'error', error: { no_key: 'No AI key is set.', key_rejected: 'The AI provider rejected the key.', failed: `The AI call failed: ${(e as Error).message.slice(0, 160)}` }[code] });
  }
}

/** Saves a drafted card: a new draft, or a proposal on a card that already exists. */
async function keep(deps: Deps, job: MedJob, made: Drafted, auto: boolean): Promise<NonNullable<MedJob['result']>> {
  const { store } = deps;
  const now = new Date().toISOString();
  const old = await getMed(store, job.medId);
  const seed = seedById(job.medId);
  if (old || seed) {
    const base: MedRecord = old ?? { ...seed!, status: 'published', origin: 'seed', v: 0, updatedAt: '', updatedBy: '' };
    const saved = await saveMed(store, { ...base, proposal: { card: made.card, proof: made.proof, at: now, ...(made.note ? { note: made.note } : {}) } }, base.v);
    if (!saved) throw new AiError('failed', 'the card was changed while the draft was written; draft it again');
    return 'proposal';
  }
  // Every statement proven and checked: with auto-publish on, it goes live without waiting.
  const live = auto && made.dropped === 0;
  const rec: MedRecord = {
    ...made.card, status: live ? 'published' : 'draft', origin: 'ai', v: 0, updatedAt: now, updatedBy: 'AI draft', proof: made.proof,
    note: live ? 'Published automatically: every statement was proven by its quote and passed the second check.' : made.note || undefined,
  };
  if (!(await saveMed(store, rec, 0))) throw new AiError('failed', 'a card with this id was added while the draft was written');
  return live ? 'published' : 'new-draft';
}
