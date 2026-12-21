import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { route } from '../src/app.js';
import type { Deps, Req } from '../src/http.js';
import { MemoryStore } from '../src/store.js';
import { FakeUsers } from '../src/users.js';
import { mockAnswer, mockJson } from '../src/ai/mock.js';
import { readLogs, log } from '../src/obs.js';
import { day } from '../src/http.js';
import { clearSettingsCache } from '../src/settings.js';
import { configure, flushTelemetry, parseEndpoint, span, keepTrace } from '../src/telemetry.js';

process.env.DEV_AUTH = '1';

// A stand-in for Grafana: remembers what is posted to it.
interface Got { path: string; auth?: string; body: any }
const got: Got[] = [];
let server: http.Server;
before(async () => {
  server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      let body: any = null;
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* not JSON */ }
      got.push({ path: req.url || '', auth: req.headers.authorization, body });
      res.setHeader('content-type', 'application/json');
      res.end('{}');
    });
  }).listen(0);
  await new Promise((r) => server.once('listening', r));
  configure({ endpoint: `http://localhost:${(server.address() as AddressInfo).port}/otlp/`, auth: 'Basic dGVzdDp0ZXN0' });
});
after(() => { server.close(); });

const spansSent = () => got.filter((g) => g.path.endsWith('/v1/traces')).flatMap((g) => g.body.resourceSpans.flatMap((r: any) => r.scopeSpans.flatMap((s: any) => s.spans)));
const logsSent = () => got.filter((g) => g.path.endsWith('/v1/logs')).flatMap((g) => g.body.resourceLogs.flatMap((r: any) => r.scopeLogs.flatMap((s: any) => s.logRecords)));
const req = (path: string, headers: Record<string, string> = {}): Req => ({ method: 'GET', path, query: {}, headers, body: null, ip: '1.1.1.1' });
const mk = (store = new MemoryStore()): Deps => ({ store, users: new FakeUsers(), answer: mockAnswer, json: mockJson, defer: async () => {} });

test('endpoints: https, or http on this computer; nothing else', () => {
  assert.equal(parseEndpoint('https://otlp-gateway-prod-us-east-0.grafana.net/otlp/'), 'https://otlp-gateway-prod-us-east-0.grafana.net/otlp');
  assert.equal(parseEndpoint('http://localhost:4318'), 'http://localhost:4318');
  assert.equal(parseEndpoint('http://example.com/otlp'), null);
  assert.equal(parseEndpoint('https://user:pw@example.com/otlp'), null);
  assert.equal(parseEndpoint('javascript:alert(1)'), null);
  assert.equal(parseEndpoint(undefined), null);
});

test('an ordinary request is not sent when the chance is 0, and is when it is 1', async () => {
  got.length = 0;
  process.env.TRACE_SAMPLE = '0';
  await route(req('/health'), mk());
  await flushTelemetry();
  assert.equal(spansSent().length, 0);

  process.env.TRACE_SAMPLE = '1';
  await route(req('/health'), mk());
  await flushTelemetry();
  const s = spansSent();
  assert.equal(s.length, 1);
  assert.equal(s[0].name, 'GET /health');
  assert.ok(got.every((g) => g.auth === 'Basic dGVzdDp0ZXN0'), 'the auth header goes with every post');
  assert.ok(got.every((g) => g.path.startsWith('/otlp/v1/')), 'the base address has no double slash');
});

test('a failed request keeps its trace, and its log entry names the trace', async () => {
  got.length = 0;
  process.env.TRACE_SAMPLE = '0';
  clearSettingsCache();
  const store = new MemoryStore();
  const d = mk(store);
  store.getProgress = async () => { throw new Error('table down'); };
  const r = await route(req('/me/progress', { authorization: 'Dev nurse1' }), d);
  assert.equal(r.status, 500);
  await flushTelemetry();
  const s = spansSent();
  assert.equal(s.length, 1, 'kept although the chance is 0');
  assert.equal(s[0].status.code, 2, 'marked as an error');
  assert.ok(s[0].events?.some((e: any) => e.name === 'exception'));

  const { entries } = await readLogs(store, { date: day(new Date()) });
  const e = entries.find((x) => x.kind === 'request');
  assert.ok(e, 'the failure is in the log');
  assert.equal(e!.trace, s[0].traceId, 'the log entry carries the trace id');
  const sent = logsSent().find((l) => String(l.body?.stringValue).includes('/me/progress'));
  assert.ok(sent, 'the log entry also went to the endpoint');
  assert.equal(sent.traceId, s[0].traceId, 'and the endpoint can join it to the trace');
});

test('a warning in a request keeps the trace; a note does not', async () => {
  got.length = 0;
  process.env.TRACE_SAMPLE = '0';
  const store = new MemoryStore();
  await span('quiet', {}, async () => { await log(store, { level: 'info', kind: 'audit', msg: 'note' }); });
  await span('noisy', {}, async () => { await log(store, { level: 'warn', kind: 'audit', msg: 'careful' }); });
  await span('marked', {}, async () => { keepTrace(); });
  await flushTelemetry();
  assert.deepEqual(spansSent().map((s: any) => s.name).sort(), ['marked', 'noisy']);
});

test('child spans travel with their request', async () => {
  got.length = 0;
  process.env.TRACE_SAMPLE = '1';
  await span('outer', {}, async () => { await span('inner', { a: 1 }, async () => {}); });
  await flushTelemetry();
  const s = spansSent();
  assert.deepEqual(s.map((x: any) => x.name).sort(), ['inner', 'outer']);
  assert.equal(s[0].traceId, s[1].traceId);
});

test('an address that is not https is ignored', async () => {
  // Already set up above, so this only shows that a bad address changes nothing.
  configure({ endpoint: 'ftp://nope' });
  await flushTelemetry();
});

test('the admin log says whether Grafana is receiving, and takes only a safe link to it', async () => {
  clearSettingsCache();
  const d = mk();
  const admin = { authorization: 'Dev boss:admin' };
  const put = (body: unknown) => route({ method: 'PUT', path: '/admin/settings', query: {}, headers: admin, body: JSON.stringify(body), ip: '1.1.1.1' }, d);
  assert.equal((await put({ grafanaUrl: 'http://grafana.example.com' })).status, 400);
  assert.equal((await put({ grafanaUrl: 'https://me:pw@grafana.example.com' })).status, 400);
  assert.equal((await put({ grafanaUrl: 'javascript:alert(1)' })).status, 400);
  assert.equal((await put({ grafanaUrl: ' https://acme.grafana.net/ ' })).status, 200);
  clearSettingsCache();
  const r = await route(req('/admin/logs', admin), d);
  assert.deepEqual((r.body as any).grafana, { sending: true, url: 'https://acme.grafana.net' });
});
