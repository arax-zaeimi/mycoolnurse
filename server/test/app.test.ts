import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../src/app.js';
import type { Req, Deps } from '../src/http.js';
import { MemoryStore } from '../src/store.js';
import { FakeUsers } from '../src/users.js';
import { clearSettingsCache } from '../src/settings.js';
import { answer } from '../src/ai/engine.js';
import { mockAnswer } from '../src/ai/mock.js';
import { completeJson } from '../src/ai/json.js';
import { AiError } from '../src/ai/types.js';

process.env.DEV_AUTH = '1';
delete process.env.ANTHROPIC_API_KEY; delete process.env.OPENAI_API_KEY;

// Official pages are fetched over the network; give the tests fixed pages instead.
// A URL with "moved" redirects to a site that is not on the official list.
const PAGE = '<html><title>Vent risks</title><main><p>' + 'Pneumonia is a serious risk of being on a ventilator. '.repeat(10) + '</p></main></html>';
globalThis.fetch = (async (url: string) => {
  const r = new Response(String(url).includes('nhlbi') ? PAGE : 'nope', { status: String(url).includes('nhlbi') ? 200 : 404 });
  if (String(url).includes('moved')) Object.defineProperty(r, 'url', { value: 'https://evil.example/page' });
  return r;
}) as typeof fetch;

const VENT = 'https://www.nhlbi.nih.gov/health/ventilator/risks';
let deps: Deps;
// Real engine by default: with no keys set it fails with "no key", which the app shows as "off".
beforeEach(() => { deps = { store: new MemoryStore(), users: new FakeUsers(), answer, json: completeJson, defer: async () => {} }; clearSettingsCache(); });
const call = (method: string, path: string, body?: unknown, auth?: string, ip = '1.1.1.1') => route({
  method, path, query: Object.fromEntries(new URL('http://x' + path).searchParams), headers: auth ? { authorization: auth } : {},
  body: body === undefined ? null : JSON.stringify(body), ip,
} as Req, deps).then((r) => r);

const lesson = (id: string, src = VENT) => ({
  id, title: 'Chest tubes', icon: '🫁', blurb: 'Drains and air leaks',
  steps: [{ k: 'card', icon: '🫁', title: 'What it is', body: 'A tube in the chest.', src },
    { k: 'mcq', q: 'Which?', opts: ['A', 'B'], a: 0, why: 'Because.', src }],
});

test('browser preflight checks succeed on every route, signed in or not', async () => {
  for (const p of ['/admin/overview', '/ask', '/me/progress', '/nope']) assert.equal((await call('OPTIONS', p)).status, 204);
});

test('guests and nurses cannot reach admin routes', async () => {
  assert.equal((await call('GET', '/admin/overview')).status, 401);
  assert.equal((await call('GET', '/admin/overview', undefined, 'Dev nurse')).status, 403);
  assert.equal((await call('GET', '/admin/overview', undefined, 'Dev boss:admin')).status, 200);
});

test('admin overview never returns API keys, only whether they are set', async () => {
  const r = await call('GET', '/admin/overview', undefined, 'Dev boss:admin');
  assert.deepEqual((r.body as { keys: unknown }).keys, { anthropic: false, openai: false });
  assert.ok(!JSON.stringify(r.body).includes('sk-'));
});

test('settings are validated and switch the engine', async () => {
  const bad = await call('PUT', '/admin/settings', { provider: 'gemini' }, 'Dev boss:admin');
  assert.equal(bad.status, 400);
  const good = await call('PUT', '/admin/settings', { provider: 'openai', model: 'gpt-6-luna', effort: 'default' }, 'Dev boss:admin');
  assert.equal(good.status, 200);
  const o = await call('GET', '/admin/overview', undefined, 'Dev boss:admin');
  assert.equal((o.body as { settings: { provider: string; model: string } }).settings.model, 'gpt-6-luna');
});

test('progress is saved per signed-in nurse and needs sign-in', async () => {
  assert.equal((await call('GET', '/me/progress')).status, 401);
  await call('PUT', '/me/progress', { save: { xp: 120, name: 'Sam' } }, 'Dev sam');
  const r = await call('GET', '/me/progress', undefined, 'Dev sam');
  assert.equal((r.body as { save: { xp: number } }).save.xp, 120);
  const other = await call('GET', '/me/progress', undefined, 'Dev alex');
  assert.equal((other.body as { save: unknown }).save, null);
});

test('content must cite official sites, and only published content is public', async () => {
  const bad = await call('PUT', '/admin/content/lesson:chest', { kind: 'lesson', trackId: 'icu', data: lesson('chest', 'https://example.com/blog') }, 'Dev boss:admin');
  assert.equal(bad.status, 400);
  assert.match(String((bad.body as { detail: string }).detail), /official site/);
  const draft = await call('PUT', '/admin/content/lesson:chest', { kind: 'lesson', trackId: 'icu', published: false, data: lesson('chest') }, 'Dev boss:admin');
  assert.equal(draft.status, 200);
  assert.equal(((await call('GET', '/content')).body as { items: unknown[] }).items.length, 0);
  await call('PUT', '/admin/content/lesson:chest', { kind: 'lesson', trackId: 'icu', published: true, data: lesson('chest') }, 'Dev boss:admin');
  const pub = (await call('GET', '/content')).body as { items: { id: string; updatedBy?: string }[] };
  assert.equal(pub.items[0].id, 'lesson:chest');
  assert.equal(pub.items[0].updatedBy, undefined);
});

test('ask: checks input, refuses unofficial pages, rate limits, and reports a missing key as off', async () => {
  assert.equal((await call('POST', '/ask', { q: 'x' })).status, 400);
  assert.equal(((await call('POST', '/ask', { q: 'what is it', urls: ['https://evil.example/'] })).body as { error: string }).error, 'no_sources');
  const r = await call('POST', '/ask', { q: 'what are the risks', urls: [VENT], device: 'd1' });
  assert.equal((r.body as { error: string }).error, 'off');
  let last = 0;
  for (let i = 0; i < 8; i++) last = (await call('POST', '/ask', { q: 'again please', urls: ['https://evil.example/'], device: 'd2' }, undefined, '2.2.2.2')).status;
  assert.equal(last, 429);
});

test('admins cannot lock themselves out', async () => {
  const r = await call('POST', '/admin/users/boss', { admin: false }, 'Dev boss:admin');
  assert.equal(r.status, 400);
  const ok = await call('POST', '/admin/users/dev-nurse', { enabled: false }, 'Dev boss:admin');
  assert.equal(ok.status, 200);
  const list = (await call('GET', '/admin/users', undefined, 'Dev boss:admin')).body as { users: { username: string; enabled: boolean }[] };
  assert.equal(list.users.find((u) => u.username === 'dev-nurse')!.enabled, false);
});

test('ask returns the cited answer, without engine details, and counts usage', async () => {
  deps.answer = mockAnswer;
  const r = await call('POST', '/ask', { q: 'what are the risks', urls: [VENT], device: 'd1' });
  assert.equal(r.status, 200);
  const body = r.body as { parts: { cites: number[] }[]; sources: { url: string; quotes: string[] }[]; model?: string; usage?: unknown };
  assert.equal(body.sources[0].url, VENT);
  assert.ok(body.sources[0].quotes[0].includes('Pneumonia'));
  assert.equal(body.model, undefined);
  assert.equal(body.usage, undefined);
  const u = (await call('GET', '/admin/usage', undefined, 'Dev boss:admin')).body as { rows: { questions: number }[] };
  assert.equal(u.rows[0].questions, 1);
});

test('a rejected AI key is reported as its own error, not a generic failure', async () => {
  deps.answer = async () => { throw new AiError('key_rejected', 'anthropic rejected the API key'); };
  const r = await call('POST', '/ask', { q: 'what are the risks', urls: [VENT], device: 'd1' });
  assert.equal((r.body as { error: string }).error, 'ai_unavailable');
});

test('official pages that redirect to another site are not read', async () => {
  const r = await call('POST', '/ask', { q: 'what are the risks', urls: ['https://www.nhlbi.nih.gov/moved'], device: 'd1' });
  assert.equal((r.body as { error: string }).error, 'no_sources');
});

test('routes: unknown paths are 404, and content ids must match their kind', async () => {
  assert.equal((await call('GET', '/admin/nope', undefined, 'Dev boss:admin')).status, 404);
  assert.equal((await call('POST', '/health')).status, 404);
  const wrongKind = await call('PUT', '/admin/content/track:chest', { kind: 'lesson', trackId: 'icu', data: lesson('chest') }, 'Dev boss:admin');
  assert.equal(wrongKind.status, 400);
});
