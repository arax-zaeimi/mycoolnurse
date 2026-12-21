import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../src/app.js';
import type { Req, Deps } from '../src/http.js';
import { MemoryStore } from '../src/store.js';
import { FakeUsers } from '../src/users.js';
import { clearSettingsCache } from '../src/settings.js';
import { answer } from '../src/ai/engine.js';
import { completeJson } from '../src/ai/json.js';
import { checkMed, seedMeds } from '../src/meds.js';

process.env.DEV_AUTH = '1';
delete process.env.ANTHROPIC_API_KEY; delete process.env.OPENAI_API_KEY;

let deps: Deps;
beforeEach(() => { deps = { store: new MemoryStore(), users: new FakeUsers(), answer, json: completeJson, defer: async () => {} }; clearSettingsCache(); });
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
