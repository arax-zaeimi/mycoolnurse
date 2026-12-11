// Local development server: the same API, with memory storage and pretend accounts.
//   ANTHROPIC_API_KEY=... OPENAI_API_KEY=... npm start    (real AI)
//   MOCK_LLM=1 npm start                                    (canned answers, no keys)
// Sign in as a test user with the header "Authorization: Dev <name>" or "Dev <name>:admin".
import http from 'node:http';
import { route } from './app.js';
import { MemoryStore } from './store.js';
import { FakeUsers } from './users.js';
import { answer } from './ai/engine.js';
import { mockAnswer, mockJson } from './ai/mock.js';
import { completeJson } from './ai/json.js';
import { runJob } from './routes/sim.js';
import type { Deps } from './http.js';

process.env.DEV_AUTH = '1';
const mock = process.env.MOCK_LLM === '1';
// Locally a case's AI job runs in this process, after the reply.
const deps: Deps = {
  store: new MemoryStore(), users: new FakeUsers(), answer: mock ? mockAnswer : answer, json: mock ? mockJson : completeJson,
  defer: async (id) => { setTimeout(() => void runJob(deps, id)); },
};
const port = Number(process.env.PORT || 8787);
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

http.createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  const cors: Record<string, string> = LOCAL_ORIGIN.test(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', Vary: 'Origin' }
    : {};
  let body = '';
  for await (const chunk of req) body += chunk;
  const url = new URL(req.url || '/', 'http://local');
  const out = await route({
    method: req.method || 'GET',
    path: url.pathname.replace(/\/+$/, '') || '/',
    query: Object.fromEntries(url.searchParams),
    headers: req.headers as Record<string, string>,
    body: body || null,
    ip: req.socket.remoteAddress || 'local',
  }, deps);
  res.writeHead(out.status, { ...(out.status === 204 ? {} : { 'Content-Type': 'application/json' }), ...cors, ...out.headers });
  res.end(out.status === 204 ? undefined : JSON.stringify(out.body));
}).listen(port, () => console.log(`MyCoolNurse API on http://localhost:${port}`));
