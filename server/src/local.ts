// Local development server: the same API, with memory storage and fake accounts.
//   ANTHROPIC_API_KEY=... OPENAI_API_KEY=... npm start
// Sign in as a test user with the header "Authorization: Dev <name>" or "Dev <name>:admin".
import http from 'node:http';
import { route } from './app.js';
import { MemoryStore } from './store.js';
import { FakeUsers } from './users.js';

process.env.DEV_AUTH = '1';
const deps = { store: new MemoryStore(), users: new FakeUsers() };
const port = Number(process.env.PORT || 8787);

http.createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  const cors: Record<string, string> = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', Vary: 'Origin' } : {};
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  let body = '';
  for await (const c of req) body += c;
  const url = new URL(req.url || '/', 'http://local');
  const out = await route({
    method: req.method || 'GET', path: url.pathname.replace(/\/+$/, '') || '/',
    query: Object.fromEntries(url.searchParams), headers: req.headers as Record<string, string>, body: body || null, ip: req.socket.remoteAddress || 'local',
  }, deps);
  res.writeHead(out.status, { 'Content-Type': 'application/json', ...cors, ...out.headers });
  res.end(JSON.stringify(out.body));
}).listen(port, () => console.log(`MyCoolNurse API on http://localhost:${port}`));
