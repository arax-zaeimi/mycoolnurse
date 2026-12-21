// Local development server: the same API, with memory storage and pretend accounts.
//   ANTHROPIC_API_KEY=... OPENAI_API_KEY=... npm start    (real AI)
//   MOCK_LLM=1 npm start                                    (canned answers, no keys)
// Sign in as a test user with the header "Authorization: Dev <name>" or "Dev <name>:admin".
// Co-op shifts' live feed is a WebSocket on the same port: ws://localhost:8787/ws?room=…&auth=…
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import { route } from './app.js';
import { MemoryStore } from './store.js';
import { FakeUsers } from './users.js';
import { answer } from './ai/engine.js';
import { mockAnswer, mockJson } from './ai/mock.js';
import { completeJson } from './ai/json.js';
import { runBackground } from './jobs.js';
import { connect, disconnect, announce } from './routes/rooms.js';
import { callerFrom } from './auth.js';
import { setupTelemetry, flushTelemetry } from './telemetry.js';
import type { Deps } from './http.js';

process.env.DEV_AUTH = '1';
const mock = process.env.MOCK_LLM === '1';
const sockets = new Map<string, WebSocket>();
// Locally an AI job runs in this process, after the reply.
const deps: Deps = {
  store: new MemoryStore(), users: new FakeUsers(), answer: mock ? mockAnswer : answer, json: mock ? mockJson : completeJson,
  defer: async (id) => { setTimeout(() => void runBackground(deps, id).finally(flushTelemetry)); },
  push: async (ids, payload) => {
    const gone: string[] = [];
    for (const id of ids) { const s = sockets.get(id); if (s && s.readyState === s.OPEN) s.send(payload); else gone.push(id); }
    return gone;
  },
};
const port = Number(process.env.PORT || 8787);
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/;

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  const cors: Record<string, string> = LOCAL_ORIGIN.test(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', Vary: 'Origin' }
    : {};
  let body = '';
  for await (const chunk of req) body += chunk;
  const url = new URL(req.url || '/', 'http://local');
  await setupTelemetry();
  const out = await route({
    method: req.method || 'GET',
    path: url.pathname.replace(/\/+$/, '') || '/',
    query: Object.fromEntries(url.searchParams),
    headers: req.headers as Record<string, string>,
    body: body || null,
    ip: req.socket.remoteAddress || 'local',
  }, deps);
  await flushTelemetry();
  res.writeHead(out.status, { ...(out.status === 204 ? {} : { 'Content-Type': 'application/json' }), ...cors, ...out.headers });
  res.end(out.status === 204 ? undefined : JSON.stringify(out.body));
});

// The live feed: the same connect / disconnect / hello steps as the AWS WebSocket API.
const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', async (sock, req) => {
  const q = new URL(req.url || '/', 'http://local').searchParams;
  const id = randomUUID();
  const caller = await callerFrom(q.get('auth') || undefined);
  if (!caller || caller === 'invalid' || !(await connect(deps, id, caller, q.get('room') || ''))) { sock.close(4001, 'not allowed'); return; }
  sockets.set(id, sock);
  sock.on('message', async (m) => {
    try { if ((JSON.parse(String(m)) as { action?: string }).action === 'hello') await announce(deps, q.get('room')!, caller.sub); } catch { /* ignore */ }
  });
  sock.on('close', () => { sockets.delete(id); void disconnect(deps, id); });
});

server.listen(port, () => console.log(`MyCoolNurse API on http://localhost:${port} (live feed ws://localhost:${port}/ws)`));
