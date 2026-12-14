// Co-op shifts, moderation, budgets, flags and the dashboard's operations pages.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../src/app.js';
import type { Req, Deps } from '../src/http.js';
import { MemoryStore } from '../src/store.js';
import { FakeUsers } from '../src/users.js';
import { clearSettingsCache } from '../src/settings.js';
import { mockAnswer, mockJson } from '../src/ai/mock.js';
import { runJob } from '../src/routes/sim.js';
import { connect } from '../src/routes/rooms.js';
import { badWord, normalise } from '../src/moderation.js';
import { flushMetrics } from '../src/obs.js';

process.env.DEV_AUTH = '1';
delete process.env.ANTHROPIC_API_KEY; delete process.env.OPENAI_API_KEY;
globalThis.fetch = (async () => new Response('nope', { status: 404 })) as typeof fetch;

type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let deps: Deps;
let pushed: { ids: string[]; msg: Body }[];
beforeEach(() => {
  pushed = [];
  deps = {
    store: new MemoryStore(), users: new FakeUsers(), answer: mockAnswer, json: mockJson, defer: (id) => runJob(deps, id),
    push: async (ids, payload) => { pushed.push({ ids, msg: JSON.parse(payload) }); return []; },
  };
  clearSettingsCache();
});
const req = (method: string, path: string, body?: unknown, auth?: string) => route({
  method, path: path.split('?')[0], query: Object.fromEntries(new URL('http://x' + path).searchParams),
  headers: auth ? { authorization: auth } : {}, body: body === undefined ? null : JSON.stringify(body), ip: '1.1.1.1',
} as Req, deps);
const post = (path: string, body: unknown, auth?: string) => req('POST', path, body, auth);
const get = (path: string, auth?: string) => req('GET', path, undefined, auth);
const SAM = 'Dev sam', ALEX = 'Dev alex', ADMIN = 'Dev boss:admin';
const settings = (patch: Body) => req('PUT', '/admin/settings', patch, ADMIN).then(() => clearSettingsCache());

async function room() {
  const c = await post('/room/create', { unit: 'icu', name: 'Sam Lee' }, SAM);
  assert.equal(c.status, 200, JSON.stringify(c.body));
  const r = c.body as Body;
  const j = await post('/room/join', { code: r.code, name: 'Alex' }, ALEX);
  assert.equal(j.status, 200, JSON.stringify(j.body));
  return r;
}

test('word filter: catches disguised swearing and slurs, leaves clinical words alone', () => {
  assert.equal(normalise('F.U.C.K this'), 'fuck this');
  assert.ok(badWord('what the fuuuuck'));
  assert.ok(badWord('sh1t'));
  assert.ok(badWord('you are a b i t c h'));
  assert.ok(badWord('kys'));
  for (const fine of ['finger prick glucose at 0400', 'spastic paralysis on the left', 'he overdosed on fentanyl', 'check the penis for priapism', 'psychomotor retardation', 'Scunthorpe', 'class assignment', 'Dick Smith in bed 2']) {
    assert.equal(badWord(fine), null, fine);
  }
  assert.ok(badWord('banana time', ['banana']));
});

test('co-op: create a room, a friend joins by code, both get initials and different scrubs', async () => {
  const r = await room();
  assert.match(r.code, /^[A-Z2-9]{6}$/);
  const s = await get(`/room/state?id=${r.id}`, ALEX);
  const members = (s.body as Body).members;
  assert.deepEqual(members.map((m: Body) => m.initials), ['SL', 'AL']);
  assert.notEqual(members[0].color, members[1].color);
  assert.equal((s.body as Body).host, 'sam');
  // Guests can't play co-op, strangers can't read the room, and a wrong code finds nothing.
  assert.equal((await post('/room/create', { unit: 'icu' })).status, 401);
  assert.equal((await get(`/room/state?id=${r.id}`, 'Dev eve')).status, 403);
  assert.equal((await post('/room/join', { code: 'ZZZZZZ' }, 'Dev eve')).status, 404);
});

test('co-op: chat reaches everyone live, the log replays it, and only the host directs', async () => {
  const r = await room();
  await connect(deps, 'conn-sam', { sub: 'sam', username: 'sam', admin: false }, r.id);
  await connect(deps, 'conn-alex', { sub: 'alex', username: 'alex', admin: false }, r.id);
  const said = await post('/room/act', { id: r.id, type: 'chat', text: 'Bed 2 looks rough, can you check?' }, ALEX);
  assert.equal(said.status, 200);
  const live = pushed.find((p) => p.msg.e?.type === 'chat');
  assert.ok(live && live.ids.includes('conn-sam') && live.ids.includes('conn-alex'));
  await post('/room/act', { id: r.id, type: 'quick', key: 'omw' }, SAM);
  await post('/room/act', { id: r.id, type: 'help', kind: 'code', bed: 1 }, ALEX);
  const ev = (await get(`/room/events?id=${r.id}&after=0`, SAM)).body as Body;
  assert.deepEqual(ev.events.map((e: Body) => e.type), ['join', 'join', 'chat', 'quick', 'help']);
  assert.equal(ev.events[4].kind, 'code');
  // Catching up from the middle.
  const later = (await get(`/room/events?id=${r.id}&after=3`, SAM)).body as Body;
  assert.deepEqual(later.events.map((e: Body) => e.seq), [4, 5]);
  assert.equal((await post('/room/act', { id: r.id, type: 'dir', dir: { op: 'admit', bed: 0 } }, ALEX)).status, 403);
  assert.equal((await post('/room/act', { id: r.id, type: 'dir', dir: { op: 'admit', bed: 0 } }, SAM)).status, 200);
});

test('co-op: when the host leaves, the director passes to the next nurse', async () => {
  const r = await room();
  await post('/room/leave', { id: r.id }, SAM);
  const s = (await get(`/room/state?id=${r.id}`, ALEX)).body as Body;
  assert.equal(s.host, 'alex');
  assert.deepEqual(s.members.map((m: Body) => m.sub), ['alex']);
});

test('co-op: a room\'s patients are shared, and everyone hears how an answer went', async () => {
  const r = await room();
  const st = await post('/sim/start', { unit: 'icu', focus: 'clinical', level: 2, room: r.id }, SAM);
  const id = (st.body as Body).id;
  assert.equal((await post('/sim/poll', { id }, SAM)).status, 200);
  // Alex (not the one who admitted the patient) can work the case; an outsider can't.
  await post('/sim/next', { id }, ALEX);
  const stage = await post('/sim/poll', { id }, ALEX);
  assert.equal(stage.status, 200, JSON.stringify(stage.body));
  assert.equal((await post('/sim/next', { id }, 'Dev eve')).status, 404);
  const a = await post('/sim/answer', { id, answer: { choice: 0 } }, ALEX);
  assert.equal(a.status, 200);
  const ev = (await get(`/room/events?id=${r.id}&after=0`, SAM)).body as Body;
  const answered = ev.events.find((e: Body) => e.type === 'answered');
  assert.equal(answered.from, 'alex');
  assert.equal(answered.sim, id);
  assert.ok(typeof answered.points === 'number');
  // A solo case can't be joined into by a room member.
  assert.equal((await post('/sim/start', { unit: 'icu', focus: 'clinical', room: r.id }, 'Dev eve')).status, 403);
});

test('moderation: a bad message is refused, warned, then muted, then banned from co-op', async () => {
  const r = await room();
  const bad = () => post('/room/act', { id: r.id, type: 'chat', text: 'you are such a b1tch' }, ALEX);
  const one = await bad();
  assert.equal(one.status, 422);
  assert.match((one.body as Body).warning, /Warning 1 of 2/);
  const two = await bad();
  assert.match((two.body as Body).warning, /Final warning/);
  // Muted after the final warning.
  const muted = await post('/room/act', { id: r.id, type: 'chat', text: 'sorry' }, ALEX);
  assert.equal((muted.body as Body).error, 'muted');
  // The admin lifts the mute; the next bad one bans.
  await post('/admin/moderation/alex', { action: 'unmute' }, ADMIN);
  const three = await bad();
  assert.match((three.body as Body).warning, /banned/);
  assert.equal((await post('/room/create', { unit: 'icu' }, ALEX)).status, 403);
  const standing = (await get('/me/standing', ALEX)).body as Body;
  assert.equal(standing.banned, true);
  // Nothing refused ever reached the room.
  const ev = (await get(`/room/events?id=${r.id}&after=0`, SAM)).body as Body;
  assert.ok(!ev.events.some((e: Body) => e.type === 'chat'));
  const mod = (await get('/admin/moderation', ADMIN)).body as Body;
  assert.equal(mod.nurses[0].banned, true);
  await post('/admin/moderation/alex', { action: 'unban' }, ADMIN);
  assert.equal(((await get('/me/standing', ALEX)).body as Body).banned, false);
});

test('moderation: the AI catches what the word list misses; clinical talk goes through', async () => {
  const r = await room();
  assert.equal((await post('/room/act', { id: r.id, type: 'chat', text: 'Starting the naloxone, he overdosed on fentanyl' }, SAM)).status, 200);
  const hate = await post('/room/act', { id: r.id, type: 'chat', text: 'i hate all of those people [mock-block]' }, SAM);
  assert.equal(hate.status, 422);
  // Names are checked too.
  const c = await post('/room/create', { unit: 'er', name: 'sh1t head' }, 'Dev max');
  assert.equal(c.status, 422);
});

test('budget: past the daily cap, AI features pause and say why', async () => {
  // A price high enough that one case plan uses up the cap.
  await settings({ budgetDailyUsd: 0.001, prices: { 'claude-haiku-5-5': { input: 100, output: 100 } } });
  const first = await post('/sim/start', { unit: 'icu', focus: 'clinical' }, SAM);
  assert.equal((await post('/sim/poll', { id: (first.body as Body).id }, SAM)).status, 200);
  const second = await post('/sim/start', { unit: 'icu', focus: 'clinical' }, SAM);
  const p = await post('/sim/poll', { id: (second.body as Body).id }, SAM);
  assert.equal((p.body as Body).error, 'budget');
  const h = (await get('/admin/health', ADMIN)).body as Body;
  assert.ok(h.spend.today > 0.001);
  assert.equal(h.spend.byFeature.find((f: Body) => f.feature === 'case').calls, 1);
});

test('budget: a per-nurse daily cap stops one nurse, not the others', async () => {
  await settings({ userDailyUsd: 0.0001, prices: { 'claude-haiku-5-5': { input: 1, output: 1 } } });
  await post('/sim/start', { unit: 'icu', focus: 'clinical' }, SAM);
  const again = await post('/sim/start', { unit: 'icu', focus: 'clinical' }, SAM);
  assert.equal(((await post('/sim/poll', { id: (again.body as Body).id }, SAM)).body as Body).error, 'daily_limit');
  const other = await post('/sim/start', { unit: 'icu', focus: 'clinical' }, ALEX);
  assert.equal((await post('/sim/poll', { id: (other.body as Body).id }, ALEX)).status, 200);
});

test('maintenance: the app is told, and AI and co-op pause for nurses', async () => {
  await settings({ maintenance: true, announcement: 'Back at 6' });
  const st = (await get('/status')).body as Body;
  assert.equal(st.maintenance, true);
  assert.equal(st.announcement, 'Back at 6');
  assert.equal((await post('/sim/start', { unit: 'icu', focus: 'clinical' }, SAM)).status, 503);
  assert.equal((await post('/room/create', { unit: 'icu' }, SAM)).status, 503);
});

test('flags: a nurse reports a case question with its key kept, and hears back', async () => {
  const st = await post('/sim/start', { unit: 'icu', focus: 'clinical' }, SAM);
  const id = (st.body as Body).id;
  await post('/sim/poll', { id }, SAM);
  await post('/sim/next', { id }, SAM);
  await post('/sim/poll', { id }, SAM);
  const f = await post('/flag', { kind: 'question', reason: 'wrong', title: 'Option B is also right', comment: 'Per the label…', simId: id }, SAM);
  assert.equal(f.status, 200);
  const list = (await get('/admin/flags', ADMIN)).body as Body;
  assert.equal(list.counts.new, 1);
  const flag = list.flags[0];
  assert.ok(flag.caseCopy.turn.stage.question.correct, 'the answer key is kept for the reviewer');
  await post('/admin/flags/' + encodeURIComponent(flag.id), { status: 'confirmed', note: 'Fixed the rationale' }, ADMIN);
  const mine = (await get('/me/flags', SAM)).body as Body;
  assert.equal(mine.flags[0].status, 'confirmed');
  assert.equal(mine.flags[0].note, 'Fixed the rationale');
});

test('logs and metrics: requests are counted, failures and admin changes are logged', async () => {
  await get('/health');
  await get('/nope');
  await settings({ announcement: 'hello' });
  await post('/log/client', { msg: 'TypeError: x is undefined', stack: 'at ward.ts:12' });
  await flushMetrics(deps.store, true);
  const m = (await get('/admin/metrics?days=1', ADMIN)).body as Body;
  assert.ok(m.rows.some((r: Body) => r.route === 'GET /health' && r.n >= 1));
  assert.ok(m.rows.some((r: Body) => r.route === 'unknown' && r.e4 >= 1));
  const audit = (await get('/admin/logs?kind=audit', ADMIN)).body as Body;
  assert.match(audit.entries[0].msg, /changed announcement/);
  const client = (await get('/admin/logs?kind=client', ADMIN)).body as Body;
  assert.match(client.entries[0].msg, /TypeError/);
  // Nurses can't read any of it.
  assert.equal((await get('/admin/logs', SAM)).status, 403);
});
