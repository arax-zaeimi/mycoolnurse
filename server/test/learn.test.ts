import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { route } from '../src/app.js';
import type { Req, Deps } from '../src/http.js';
import { MemoryStore } from '../src/store.js';
import { FakeUsers } from '../src/users.js';
import { clearSettingsCache, DEFAULT_SETTINGS } from '../src/settings.js';
import { mockAnswer, mockJson } from '../src/ai/mock.js';
import type { JsonAsk } from '../src/ai/json.js';
import { runBackground } from '../src/jobs.js';
import { quoted, numbersHold } from '../src/evidence.js';
import { rankLabels, isOfficialUrl, fetchTopic } from '../src/sources.js';
import { PAGES, pageDoc, picture, pagesForRoutes, WEB_IDS, webUrl } from '../src/learn/atlas.js';
import { cleanLesson, claimsOf, tidy, work } from '../src/learn/schema.js';

process.env.DEV_AUTH = '1';
delete process.env.ANTHROPIC_API_KEY; delete process.env.OPENAI_API_KEY;
globalThis.fetch = (async () => new Response('nope', { status: 404 })) as typeof fetch;

type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let deps: Deps, asked: string[];
beforeEach(() => {
  asked = [];
  deps = {
    store: new MemoryStore(), users: new FakeUsers(), answer: mockAnswer, defer: (id) => runBackground(deps, id),
    json: (k, e, a: JsonAsk) => { asked.push(a.name); return mockJson(k, e, a); },
  };
  clearSettingsCache();
});
const call = (path: string, body: unknown, auth?: string, method = 'POST') => route({
  method, path, query: {}, headers: auth ? { authorization: auth } : {}, body: JSON.stringify(body), ip: '1.1.1.1',
} as Req, deps);
async function guide(body: Body, auth?: string) {
  const r = await call('/learn', { device: 'd1', ...body }, auth);
  const b = r.body as Body;
  return b.pending ? call('/learn/poll', { key: b.key }, auth) : r;
}
const PAGE = 'chest-tube-drainage-systems';

test('evidence: a quote must be in the document word for word, and every number in the claim must be in the quote', () => {
  const d = { title: 't', url: 'u', text: 'The usual dose is 0.05 mcg/kg/min to 1,000 mcg. Clamp the tube only briefly.' };
  assert.ok(quoted(d, 'the usual dose is 0.05 mcg/kg/min'));
  assert.ok(!quoted(d, 'the usual dose is 0.5 mcg/kg/min'));
  assert.ok(!quoted(d, 'clamp the tube only'.slice(0, 8)));
  assert.ok(!quoted(undefined, 'the usual dose is 0.05'));
  assert.ok(numbersHold('Give up to 1000 mcg', 'to 1,000 mcg'));
  assert.ok(numbersHold('2 nurses check it', 'two nurses must check'));
  assert.ok(!numbersHold('Give 10 mg', 'give 1 mg'));
});

test('atlas: every picture has its file, its caption and an official page', () => {
  for (const p of PAGES) {
    assert.ok(p.url.startsWith('https://opentextbc.ca/'), p.id);
    assert.ok(pageDoc(p.id)!.text.length > 200, p.id);
    for (const f of p.figures) {
      assert.ok(f.caption && f.w > 0 && f.h > 0, f.id);
      assert.ok(existsSync(new URL(`../../public/atlas/img/${f.id}.webp`, import.meta.url)), f.id);
    }
  }
  assert.equal(picture('nope'), null);
  // Every way of giving a drug leads to a page that shows it.
  for (const r of ['INTRAVENOUS', 'SUBCUTANEOUS', 'INTRAMUSCULAR', 'ORAL', 'RESPIRATORY (INHALATION)', 'OPHTHALMIC', 'RECTAL', 'TOPICAL']) assert.ok(pagesForRoutes([r]).length, r);
});

test('labels: combinations and homeopathic products are not taken for the drug', () => {
  const label = (id: string, name: string, over = {}) => ({ set_id: id, effective_time: '20250101', openfda: { generic_name: [name], product_type: ['HUMAN PRESCRIPTION DRUG'] }, ...over });
  const r = rankLabels([
    label('mix', 'ACETYLCHOLINE, TAURINE, NOREPINEPHRINE (BITARTRATE), SEROTONIN'), label('hom', 'NOREPINEPHRINE', { purpose: ['Homeopathic'] }),
    label('old', 'NOREPINEPHRINE BITARTRATE'), label('good', 'NOREPINEPHRINE BITARTRATE', { clinical_pharmacology: ['x'] }),
  ], 'norepinephrine');
  assert.deepEqual(r.map((x) => x.set_id), ['good', 'old']);
});

test('the worked example is calculated by the server', () => {
  const c = work({ formula: 'mcg_per_kg_per_min', dose: 0.1, dose_unit: 'mcg/kg/min', weight_kg: 80, amount: 4, amount_unit: 'mg', volume_ml: 250 })!;
  assert.equal(c.answer, 30); // 16 mcg/mL; 8 mcg/min = 480 mcg/h
  assert.equal(work({ formula: 'per_hour', dose: 1000, dose_unit: 'units/h', weight_kg: 0, amount: 25000, amount_unit: 'units', volume_ml: 250 })!.answer, 10);
  assert.equal(work({ formula: 'volume', dose: 5, dose_unit: 'mg', weight_kg: 0, amount: 10, amount_unit: 'mg', volume_ml: 1 })!.answer, 0.5);
  // Units that don't fit the formula are refused, not guessed.
  assert.equal(work({ formula: 'mcg_per_min', dose: 5, dose_unit: 'mg/h', weight_kg: 0, amount: 4, amount_unit: 'mg', volume_ml: 250 }), null);
  assert.equal(work({ formula: 'volume', dose: 5, dose_unit: 'mcg', weight_kg: 0, amount: 10, amount_unit: 'mg', volume_ml: 1 }), null);
});

const doc = { title: 'Label', url: 'https://x', text: 'Add 4 mg to 250 mL of dextrose. Start at 8 mcg per minute. First the vessel narrows. Then the pressure rises. Then the kidneys get more blood. Check the site every hour.' };
const row = (text: string, quote: string, over = {}) => ({ label: '', text, cells: [], low: 0, high: 0, picture: '', source: 1, quote, ...over });
const block = (kind: string, rows: unknown[], over = {}) => ({ kind, heading: 'H', rows, columns: [], unit: '', rhythm: 'none', pictures: [], calc: null, ...over });
const lesson = (blocks: unknown[]) => cleanLesson({ title: 'T', summary: { text: 'Check the site.', source: 1, quote: 'Check the site every hour' }, blocks, quiz: [], missing: '' }, [doc]);

test('a guide keeps only what the documents prove', () => {
  const d = lesson([
    block('points', [row('Check the site every hour.', 'Check the site every hour'), row('Check it every 2 hours.', 'Check the site every hour'), row('Made up.', 'this is in no document at all')]),
    block('flow', [row('Narrows.', 'First the vessel narrows'), row('Rises.', 'Then the pressure rises'), row('Lost link.', 'and then something happens')]),
    block('steps', [row('Mix it.', 'Add 4 mg to 250 mL of dextrose'), row('Lost.', 'not a real quote here')]),
    block('chart', [row('Starting rate.', 'Start at 8 mcg per minute', { low: 8, high: 8 }), row('Highest rate.', 'Start at 8 mcg per minute', { low: 8, high: 80 })], { unit: 'mcg/min' }),
    block('photos', [], { pictures: ['chest-tube-drainage-systems.1'] }), // not a page this guide was given
  ]);
  assert.equal(d.blocks[0].rows.length, 1);
  assert.equal(d.blocks[1].kind, 'points'); // a chain with a missing link is no longer shown as cause and effect
  assert.equal(d.blocks[2].partial, true); // a procedure with a missing step says so
  assert.equal(d.blocks[3].rows.length, 1);
  assert.equal(d.blocks.length, 4);
});

test('a worked example needs its dose and mix in the documents, and goes when the fact check rejects them', () => {
  const calc = { formula: 'mcg_per_min', dose: 8, dose_unit: 'mcg/min', weight_kg: 0, amount: 4, amount_unit: 'mg', volume_ml: 250 };
  const rows = [row('Mix.', 'Add 4 mg to 250 mL of dextrose'), row('Start.', 'Start at 8 mcg per minute')];
  const d = lesson([block('calc', rows, { calc })]);
  assert.equal(d.blocks[0].calc!.answer, 30);
  assert.equal(lesson([block('calc', rows, { calc: { ...calc, dose: 9 } })]).blocks.length, 0);
  claimsOf(d).find((c) => /Start/.test(c.text))!.fail();
  assert.equal(tidy(d).blocks.length, 0);
});

test('a guide: made once, then free for everyone at that depth; another angle or depth is a new one', async () => {
  const l = ((await guide({ kind: 'skill', page: PAGE, level: 2 })).body as Body).lesson;
  assert.deepEqual(asked, ['learn_route', 'lesson', 'learn_check']);
  assert.ok(l.blocks.some((b: Body) => b.kind === 'steps' && b.rows[0].picture.caption));
  assert.ok(!JSON.stringify(l).includes('made up and must be dropped'));
  assert.ok(l.sources[0].url.includes('opentextbc.ca'));

  const again = await call('/learn', { kind: 'skill', page: PAGE, level: 1, device: 'd2' });
  assert.equal((again.body as Body).lesson.key, l.key);
  assert.equal(asked.length, 3);
  await guide({ kind: 'skill', page: PAGE, level: 2, again: 1 });
  await guide({ kind: 'skill', page: PAGE, level: 5 });
  assert.equal(asked.length, 9);

  const spend = (await call('/admin/spend', undefined, 'Dev boss:admin', 'GET')).body as Body;
  assert.equal(spend.saved[0].kind, 'guide');
  assert.equal(spend.saved[0].n, 1);
  assert.ok(spend.saved[0].usd > 0);
});

test('asking in other capitals or punctuation finds the same guide; with reuse off it is made again', async () => {
  await guide({ kind: 'ask', q: 'How does a chest drain work?' });
  await guide({ kind: 'ask', q: 'how does a chest drain work' });
  assert.equal(asked.length, 3);
  await call('/admin/settings', { contentCache: false }, 'Dev boss:admin', 'PUT');
  await guide({ kind: 'ask', q: 'how does a chest drain work' });
  assert.equal(asked.length, 6);
});

test('claims the fact check rejects are removed, and a guide with too little left is not shown', async () => {
  deps.json = async (k, e, a) => (a.name === 'learn_check' ? { ...(await mockJson(k, e, a)), data: { unsupported: Array.from({ length: 60 }, (_, i) => i + 1) } } : mockJson(k, e, a));
  const r = await guide({ kind: 'skill', page: PAGE });
  assert.equal(r.status, 404);
  assert.equal((r.body as Body).error, 'not_covered');
  // Not paid for again a moment later.
  deps.json = async () => { throw new Error('should not be called'); };
  assert.equal(((await call('/learn', { kind: 'skill', page: PAGE, device: 'd1' })).body as Body).error, 'not_covered');
});

test('a guide that could not be checked is not shown', async () => {
  deps.json = async (k, e, a) => { if (a.name === 'learn_check') throw new Error('timeout'); return mockJson(k, e, a); };
  assert.equal((await guide({ kind: 'skill', page: PAGE })).status, 502);
});

test('reporting a guide as wrong takes it out of use and keeps a copy for the reviewer', async () => {
  const l = ((await guide({ kind: 'skill', page: PAGE })).body as Body).lesson;
  await call('/flag', { kind: 'lesson', ref: 'guide:' + l.key, title: l.title, reason: 'typo', device: 'd1' });
  await guide({ kind: 'skill', page: PAGE });
  assert.equal(asked.length, 3);
  await call('/flag', { kind: 'lesson', ref: 'guide:' + l.key, title: l.title, reason: 'wrong', device: 'd1' });
  await guide({ kind: 'skill', page: PAGE });
  assert.equal(asked.length, 6);
  const flags = ((await call('/admin/flags', undefined, 'Dev boss:admin', 'GET')).body as Body).flags;
  assert.ok(flags.some((f: Body) => f.caseCopy?.guide?.key === l.key));
});

test('bad requests are refused, and guides have a daily limit', async () => {
  assert.equal((await call('/learn', { kind: 'skill', page: 'nope' })).status, 400);
  assert.equal((await call('/learn', { kind: 'ask', q: 'x' })).status, 400);
  assert.equal((await call('/learn', { kind: 'case', simId: 'nope-nope-nope' })).status, 400);
  assert.equal((await call('/learn/poll', { key: '../x' })).status, 400);
  await call('/admin/settings', { guestPerDay: 1 }, 'Dev boss:admin', 'PUT');
  await guide({ kind: 'skill', page: PAGE });
  assert.equal(((await call('/learn', { kind: 'ask', q: 'something else', device: 'd1' })).body as Body).error, 'guest_daily_limit');
  assert.equal((await call('/learn', { kind: 'skill', page: PAGE, device: 'd1' })).status, 200); // a saved guide is always free
});

// ── Saved cases ──

async function sim(path: string, body: Body, auth?: string) {
  const r = await call(path, body, auth);
  return (r.body as Body).pending ? call('/sim/poll', { id: body.id ?? (r.body as Body).id, device: body.device }, auth) : r;
}
const RIGHT = 'Titrate the vasopressor to the ordered MAP';
async function play(device: string, answer = RIGHT) {
  const c = (await sim('/sim/start', { unit: 'icu', device, level: 3 })).body as Body;
  const n = (await sim('/sim/next', { id: c.id, device })).body as Body;
  const a = (await call('/sim/answer', { id: c.id, device, answer: { choice: n.stage.question.options.indexOf(answer) } })).body as Body;
  await sim('/sim/next', { id: c.id, device });
  return { c, a };
}

test('a case is reused for another nurse along the same path, never for the same nurse, and new choices get a new stage', async () => {
  const { a } = await play('d1');
  assert.deepEqual(asked, ['sim_plan', 'sim_stage', 'sim_stage']);
  assert.ok(a.how.length >= 3);
  assert.ok(a.pictures[0].caption);
  asked.length = 0;
  await play('d2');
  assert.deepEqual(asked, []);
  await play('d3', 'Recheck in an hour');
  assert.deepEqual(asked, ['sim_stage']); // same patient, but the case reacts to the other answer
  asked.length = 0;
  await play('d1');
  assert.deepEqual(asked, ['sim_plan', 'sim_stage', 'sim_stage']);
});

test('a case reported as wrong is not given to anyone else', async () => {
  const { c } = await play('d1');
  await call('/flag', { kind: 'question', simId: c.id, turn: 0, title: 'x', reason: 'unsafe', device: 'd1' });
  asked.length = 0;
  await play('d2');
  assert.deepEqual(asked, ['sim_plan', 'sim_stage', 'sim_stage']);
});

test('a guide about a case question is only for after it is answered', async () => {
  const c = (await sim('/sim/start', { unit: 'icu', device: 'd1' })).body as Body;
  const n = (await sim('/sim/next', { id: c.id, device: 'd1' })).body as Body;
  assert.equal((await call('/learn', { kind: 'case', simId: c.id, turn: 0, device: 'd1' })).status, 400);
  await call('/sim/answer', { id: c.id, device: 'd1', answer: { choice: n.stage.question.options.indexOf(RIGHT) } });
  assert.equal((await call('/learn', { kind: 'case', simId: c.id, turn: 0, device: 'someone-else' })).status, 400);
  assert.ok(((await guide({ kind: 'case', simId: c.id, turn: 0 })).body as Body).lesson.blocks.length);
});

test("a guest's daily cap stops the next guide, never one that has started", async () => {
  await deps.store.putSettings({ ...DEFAULT_SETTINGS, guestDailyUsd: 0.0001, prices: { 'claude-haiku-5-5': { input: 1, output: 1 } } });
  clearSettingsCache();
  const first = await guide({ kind: 'skill', page: PAGE });
  assert.ok((first.body as Body).lesson, JSON.stringify(first.body));
  assert.ok(asked.includes('learn_check'));
  assert.equal(((await guide({ kind: 'ask', q: 'What is a chest tube for?' })).body as Body).error, 'guest_daily_limit');
});

test('official web pages are all on allowed sites, and unknown ids are refused', () => {
  for (const id of WEB_IDS) assert.ok(isOfficialUrl(webUrl(id)!), id);
  // The handbook's textbooks, and only that site of the publisher.
  assert.ok(isOfficialUrl('https://wtcs.pressbooks.pub/healthalts/chapter/5-7-heart-failure/'));
  assert.ok(!isOfficialUrl('https://other.pressbooks.pub/healthalts/'));
  assert.equal(webUrl('not-a-page'), undefined);
  assert.equal(webUrl('constructor'), undefined);
});

test('a long health topic falls back to its shorter name', async () => {
  const before = globalThis.fetch, terms: string[] = [];
  globalThis.fetch = (async (u: string) => {
    const term = new URL(u).searchParams.get('term')!; terms.push(term);
    return new Response(term === 'atrial fibrillation' ? `<document rank="0" url="https://medlineplus.gov/atrialfibrillation.html"><content name="title">Atrial Fibrillation</content><content name="FullSummary">${'An irregular heartbeat. '.repeat(20)}</content></document>` : '<list></list>');
  }) as typeof fetch;
  try { assert.match((await fetchTopic('atrial fibrillation on telemetry'))!.title, /^Atrial Fibrillation/); } finally { globalThis.fetch = before; }
  assert.deepEqual(terms, ['atrial fibrillation on telemetry', 'atrial fibrillation on', 'atrial fibrillation']);
});
