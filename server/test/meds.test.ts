import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../src/app.js';
import type { Req, Deps } from '../src/http.js';
import { MemoryStore } from '../src/store.js';
import { FakeUsers } from '../src/users.js';
import { clearSettingsCache } from '../src/settings.js';
import { mockAnswer, mockJson } from '../src/ai/mock.js';
import type { JsonFn } from '../src/ai/json.js';
import { runBackground } from '../src/jobs.js';
import { checkMed, seedMeds } from '../src/meds.js';

process.env.DEV_AUTH = '1';
delete process.env.ANTHROPIC_API_KEY; delete process.env.OPENAI_API_KEY;

// The official sites, as fixed pages: an FDA label for furosemide, the Canadian product list and one picture.
const SENT = (w: string) => Array.from({ length: 4 }, (_, i) => `${w} sentence number ${'abcd'[i]} says something a nurse must read before giving the drug to a patient.`).join(' ');
const SET_ID = 'abcdef12-3456-7890-abcd-ef1234567890';
globalThis.fetch = (async (url: string) => {
  const u = String(url);
  const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { 'content-type': 'application/json' } });
  if (u.includes('api.fda.gov')) {
    return u.includes('nothing') ? new Response('{}', { status: 404 }) : json({ results: [{
      set_id: SET_ID, effective_time: '20260101', openfda: { generic_name: ['FUROSEMIDE'], route: ['INTRAVENOUS'], product_type: ['HUMAN PRESCRIPTION DRUG LABEL'] },
      boxed_warning: [SENT('Boxed')], indications_and_usage: [SENT('Indications')], warnings: [SENT('Warnings')], drug_interactions: [SENT('Interactions')], clinical_pharmacology: [SENT('Pharmacology')],
    }] });
  }
  if (u.includes('activeingredient')) return json([{ drug_code: 1 }, { drug_code: 2 }]);
  if (u.includes('drugproduct')) return json([{ brand_name: u.includes('id=1') ? 'ANCEF 1GM/VIAL' : 'APO-CEFAZOLIN' }]);
  if (u.includes('/media.json')) return json({ data: { media: [{ mime_type: 'image/jpeg', url: 'https://dailymed.nlm.nih.gov/dailymed/image.cfm?name=a.jpg' }] } });
  return new Response('nope', { status: 404 });
}) as typeof fetch;

let deps: Deps;
let json: JsonFn;
beforeEach(() => {
  json = mockJson;
  deps = { store: new MemoryStore(), users: new FakeUsers(), answer: mockAnswer, json: (k, e, a) => json(k, e, a), defer: (id) => runBackground(deps, id) };
  clearSettingsCache();
});
const call = (method: string, path: string, body?: unknown, auth?: string) => route({
  method, path: path.split('?')[0], query: Object.fromEntries(new URL('http://x' + path).searchParams), headers: auth ? { authorization: auth } : {}, body: body === undefined ? null : JSON.stringify(body), ip: '1.1.1.1',
} as Req, deps);
const ADMIN = 'Dev boss:admin';

const card = (id = 'cefazolin') => ({
  id, name: 'Cefazolin', brand: 'Ancef', cls: 'Cephalosporin antibiotic', depts: ['er'], shape: 'vial', c1: '#7ad7c1', c2: '#2b8a7a', acc: '🛡️',
  nick: 'The Shield', says: 'Bacteria, meet your match.', power: 'Treats infections caused by susceptible bacteria.',
  watch: ['Ask about penicillin and cephalosporin allergy first'], hook: 'CEFazolin: first-generation CEPH.',
  quiz: { q: 'What do you ask before the first dose?', a: 'Allergy history', b: 'Shoe size' },
  sources: [{ name: 'FDA label (DailyMed)', url: 'https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=x' }],
});

test('the built-in cards pass the same checks', () => {
  for (const m of seedMeds()) assert.equal(checkMed(m, 'seed'), null, m.id);
});

test('a card that is not built in needs an official source', () => {
  assert.equal(checkMed(card(), 'admin'), null);
  assert.match(checkMed({ ...card(), sources: [] }, 'admin')!, /official source/);
  assert.match(checkMed({ ...card(), sources: [{ name: 'Blog', url: 'https://blog.example/x' }] }, 'admin')!, /sources/);
  assert.match(checkMed({ ...card(), depts: ['moon'] }, 'admin')!, /units/);
  assert.match(checkMed({ ...card(), c1: 'red' }, 'admin')!, /colours/);
});

test('guests see only published cards, and admins see everything', async () => {
  assert.deepEqual((await call('GET', '/meds')).body, { items: [], hidden: [] });
  assert.equal((await call('PUT', '/admin/meds/cefazolin', { status: 'draft', med: card() })).status, 401);
  assert.equal((await call('PUT', '/admin/meds/cefazolin', { status: 'draft', med: card() }, 'Dev nurse')).status, 403);

  const draft = await call('PUT', '/admin/meds/cefazolin', { status: 'draft', med: card() }, ADMIN);
  assert.equal(draft.status, 200);
  assert.deepEqual((await call('GET', '/meds')).body, { items: [], hidden: [] });

  const rec = draft.body as { v: number };
  const live = await call('PUT', '/admin/meds/cefazolin', { status: 'published', v: rec.v, med: card() }, ADMIN);
  assert.equal(live.status, 200);
  const pub = (await call('GET', '/meds')).body as { items: { id: string; status?: string; v?: number }[] };
  assert.deepEqual(pub.items.map((m) => m.id), ['cefazolin']);
  assert.equal(pub.items[0].status, undefined, 'the app gets the card without its bookkeeping');

  const all = (await call('GET', '/admin/meds', undefined, ADMIN)).body as { items: { id: string; stored: boolean; reviewedBy?: string }[] };
  assert.equal(all.items.length, seedMeds().length + 1);
  assert.equal(all.items.find((m) => m.id === 'cefazolin')!.reviewedBy, 'boss', 'publishing records who checked it');
});

test('two admins cannot overwrite each other', async () => {
  const first = (await call('PUT', '/admin/meds/cefazolin', { status: 'draft', med: card() }, ADMIN)).body as { v: number };
  assert.equal((await call('PUT', '/admin/meds/cefazolin', { status: 'draft', v: first.v, med: { ...card(), nick: 'A' } }, ADMIN)).status, 200);
  const stale = await call('PUT', '/admin/meds/cefazolin', { status: 'draft', v: first.v, med: { ...card(), nick: 'B' } }, ADMIN);
  assert.equal(stale.status, 409);
});

test('hiding a built-in card tells the app to take it out, and deleting the change brings it back', async () => {
  const id = seedMeds()[0].id;
  const hide = await call('PUT', `/admin/meds/${id}`, { status: 'archived', med: seedMeds()[0] }, ADMIN);
  assert.equal(hide.status, 200);
  assert.deepEqual((await call('GET', '/meds')).body, { items: [], hidden: [id] });
  assert.equal((await call('DELETE', `/admin/meds/${id}`, undefined, ADMIN)).status, 200);
  assert.deepEqual((await call('GET', '/meds')).body, { items: [], hidden: [] });
  assert.equal((await call('DELETE', `/admin/meds/${id}`, undefined, ADMIN)).status, 404);
});

test('the id in the address must match the card, and bad cards are refused', async () => {
  assert.equal((await call('PUT', '/admin/meds/other', { status: 'draft', med: card() }, ADMIN)).status, 400);
  assert.equal((await call('PUT', '/admin/meds/cefazolin', { status: 'live', med: card() }, ADMIN)).status, 400);
  assert.equal((await call('PUT', '/admin/meds/cefazolin', { status: 'draft', med: { ...card(), watch: [] } }, ADMIN)).status, 400);
});

test('changes to cards go to the audit log', async () => {
  await call('PUT', '/admin/meds/cefazolin', { status: 'draft', med: card() }, ADMIN);
  const logs = (await call('GET', `/admin/logs?date=${new Date().toISOString().slice(0, 10)}&kind=audit`, undefined, ADMIN)).body as { entries: { msg: string }[] };
  assert.ok(logs.entries.some((e) => /Cefazolin/.test(e.msg)));
});

type Job = { state: string; result?: string; error?: string; note?: string; drug: string };
const jobs = async () => ((await call('GET', '/admin/meds-jobs', undefined, ADMIN)).body as { jobs: Job[] }).jobs;
const rows = async () => ((await call('GET', '/admin/meds', undefined, ADMIN)).body as { items: Record<string, any>[] }).items; // eslint-disable-line @typescript-eslint/no-explicit-any
const draft = (drugs: unknown) => call('POST', '/admin/meds-generate', { drugs }, ADMIN);

test('only admins can ask the AI to draft cards, and names are checked', async () => {
  assert.equal((await call('POST', '/admin/meds-generate', { drugs: [{ name: 'cefazolin' }] }, 'Dev nurse')).status, 403);
  assert.equal((await draft([])).status, 400);
  const r = (await draft([{ name: 'x' }, { name: 'cefazolin', id: 'Bad Id' }])).body as { started: unknown[]; skipped: unknown[] };
  assert.equal(r.started.length, 0);
  assert.equal(r.skipped.length, 2);
});

test('the AI drafts a card from the label: only proven statements stay, and it waits as a draft', async () => {
  const r = (await draft([{ name: 'cefazolin' }])).body as { started: unknown[] };
  assert.equal(r.started.length, 1);
  const [job] = await jobs();
  assert.equal(job.state, 'done', job.error);
  assert.equal(job.result, 'new-draft');
  assert.match(job.note || '', /1 statements had no matching quote/);

  const card = (await rows()).find((m) => m.id === 'cefazolin-2' || m.origin === 'ai')!;
  assert.equal(card.status, 'draft');
  assert.equal(card.origin, 'ai');
  assert.equal(card.watch.length, 2, 'the made-up watch-out was dropped');
  assert.deepEqual(card.depts, ['icu'], 'unknown units are dropped');
  assert.match(card.c2, /^#[0-9a-f]{6}$/i, 'a bad colour is replaced');
  assert.equal(card.brand, 'Ancef', 'brands come from Health Canada, without the maker-prefixed generic');
  assert.equal(card.pictures.length, 1);
  assert.equal(card.conflicts[0].level, 'caution');
  assert.ok(card.sources.some((x: { url: string }) => x.url.includes('dailymed')) && card.sources.some((x: { url: string }) => x.url.includes('health-products.canada.ca')));
  assert.ok(card.proof.length >= 5 && card.proof.every((p: { quote: string }) => p.quote.length > 12), 'each statement keeps its proof');
  assert.deepEqual(((await call('GET', '/meds')).body as { items: unknown[] }).items, [], 'nurses do not see drafts');
  // The draft is valid: an admin can publish it as it is.
  const live = await call('PUT', `/admin/meds/${card.id}`, { status: 'published', v: card.v, med: card }, ADMIN);
  assert.equal(live.status, 200);
  assert.equal(((await call('GET', '/meds')).body as { items: { id: string }[] }).items.length, 1);
});

test('a statement the second check rejects is left out of the card', async () => {
  json = async (k, e, a) => (a.name === 'med_check' ? { ...(await mockJson(k, e, a)), data: { unsupported: [6] } } : mockJson(k, e, a));
  await draft([{ name: 'cefazolin' }]);
  const [job] = await jobs();
  assert.equal(job.state, 'done', job.error);
  const card = (await rows()).find((m) => m.origin === 'ai')!;
  assert.equal(card.conflicts, undefined, 'the conflict that failed the check is gone');
  assert.equal(card.watch.length, 2, 'the rest stays');
  assert.match(job.note || '', /1 failed the second check/);
});

test('a card cannot be left with fewer than two things to watch for', async () => {
  json = async (k, e, a) => (a.name === 'med_check' ? { ...(await mockJson(k, e, a)), data: { unsupported: [3] } } : mockJson(k, e, a));
  await draft([{ name: 'cefazolin' }]);
  const [job] = await jobs();
  assert.equal(job.state, 'error');
  assert.match(job.error!, /fewer than two/);
  assert.equal((await rows()).filter((m) => m.origin === 'ai').length, 0);
});

test('a name with no FDA label ends with a clear message', async () => {
  await draft([{ name: 'nothing at all' }]);
  const [job] = await jobs();
  assert.equal(job.state, 'error');
  assert.match(job.error!, /No FDA label/);
});

test('with auto-publish on, only a card with nothing left out goes live', async () => {
  await call('PUT', '/admin/settings', { medAutoPublish: true }, ADMIN);
  await draft([{ name: 'cefazolin' }]);
  assert.equal((await jobs())[0].result, 'new-draft', 'a statement was left out, so an admin must look');
  await call('DELETE', `/admin/meds/${(await rows()).find((m) => m.origin === 'ai')!.id}`, undefined, ADMIN);

  json = async (k, e, a) => {
    const r = await mockJson(k, e, a);
    if (a.name === 'med_card') (r.data as { watch: unknown[] }).watch.pop();
    return r;
  };
  await draft([{ name: 'cefazolin' }]);
  assert.equal((await jobs())[0].result, 'published');
  assert.equal(((await call('GET', '/meds')).body as { items: unknown[] }).items.length, 1);
});

test('drafting a card that already exists makes a proposal an admin applies or dismisses', async () => {
  await draft([{ name: 'furosemide', id: 'furosemide' }]); // a built-in card
  const [job] = await jobs();
  assert.equal(job.result, 'proposal', job.error);
  let card = (await rows()).find((m) => m.id === 'furosemide')!;
  assert.equal(card.status, 'published');
  assert.ok(card.proposal && card.nick !== card.proposal.card.nick);
  assert.equal(((await call('GET', '/meds')).body as { items: { nick: string }[] }).items[0].nick, card.nick, 'nurses still get the old card');

  const old = card.nick;
  assert.equal((await call('POST', '/admin/meds/furosemide', { action: 'dismiss', v: card.v }, ADMIN)).status, 200);
  card = (await rows()).find((m) => m.id === 'furosemide')!;
  assert.ok(!card.proposal && card.nick === old);

  await draft([{ name: 'furosemide', id: 'furosemide' }]);
  card = (await rows()).find((m) => m.id === 'furosemide')!;
  const applied = await call('POST', '/admin/meds/furosemide', { action: 'apply', v: card.v }, ADMIN);
  assert.equal(applied.status, 200);
  card = (await rows()).find((m) => m.id === 'furosemide')!;
  assert.equal(card.nick, 'The Tester');
  assert.equal(card.status, 'published');
  assert.ok(!card.proposal && card.reviewedBy === 'boss');
  assert.equal((await call('POST', '/admin/meds/furosemide', { action: 'apply' }, ADMIN)).status, 404, 'nothing left to apply');
});

test('the AI spend for cards has its own line and cap', async () => {
  await draft([{ name: 'cefazolin' }]);
  const spend = ((await call('GET', '/admin/health', undefined, ADMIN)).body as { spend: { byFeature: { feature: string; calls: number; cap: number }[] } }).spend;
  const meds = spend.byFeature.find((f) => f.feature === 'meds')!;
  assert.equal(meds.calls, 2, 'the draft and its check');
  assert.equal(meds.cap, 2);
});
