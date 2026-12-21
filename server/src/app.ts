// The MyCoolNurse API: one function from a request to a response. The Lambda handler
// (handler.ts) uses it in AWS, and the local server (local.ts) on a laptop.
//
// Every request is timed and counted per route (obs.ts); failures, slow requests and admin
// changes are written to the log the dashboard reads.
import { ok, err, type Req, type Res, type Deps, type Handler } from './http.js';
import { callerFrom } from './auth.js';
import { ask } from './routes/tutor.js';
import { getProgress, putProgress } from './routes/progress.js';
import { publishedContent, listContent, saveContent, deleteContent } from './routes/content.js';
import { learn, learnPoll } from './routes/learn.js';
import { publishedMeds, listMeds, saveMedRoute, deleteMedRoute, generateMeds, medJobs, medAction } from './routes/meds.js';
import * as admin from './routes/admin.js';
import * as sim from './routes/sim.js';
import * as rooms from './routes/rooms.js';
import * as flags from './routes/flags.js';
import * as ops from './routes/ops.js';
import { countRequest, flushMetrics, log, setRetention, SLOW_MS } from './obs.js';
import { getSettings } from './settings.js';
import { span, keepTrace } from './telemetry.js';
import { SpanStatusCode, type Span } from '@opentelemetry/api';

type Access = 'anyone' | 'nurse' | 'admin';
interface Route { method: string; path: string; access: Access; handler: Handler }

// A path ending in "/:arg" matches one more segment, passed to the handler (decoded).
const ROUTES: Route[] = [
  { method: 'GET', path: '/health', access: 'anyone', handler: async () => ok({ ok: true }) },
  { method: 'GET', path: '/status', access: 'anyone', handler: ops.status },
  { method: 'POST', path: '/log/client', access: 'anyone', handler: ops.clientLog },
  { method: 'POST', path: '/ask', access: 'anyone', handler: ask },
  { method: 'POST', path: '/learn', access: 'anyone', handler: learn },
  { method: 'POST', path: '/learn/poll', access: 'anyone', handler: learnPoll },
  { method: 'GET', path: '/content', access: 'anyone', handler: publishedContent },
  { method: 'GET', path: '/meds', access: 'anyone', handler: publishedMeds },
  { method: 'POST', path: '/sim/start', access: 'anyone', handler: sim.start },
  { method: 'POST', path: '/sim/next', access: 'anyone', handler: sim.next },
  { method: 'POST', path: '/sim/answer', access: 'anyone', handler: sim.answer },
  { method: 'POST', path: '/sim/poll', access: 'anyone', handler: sim.poll },
  { method: 'POST', path: '/sim/seen', access: 'anyone', handler: sim.seen },
  { method: 'POST', path: '/sim/shift', access: 'anyone', handler: sim.shift },
  { method: 'POST', path: '/flag', access: 'anyone', handler: flags.create },
  { method: 'GET', path: '/me/progress', access: 'nurse', handler: getProgress },
  { method: 'PUT', path: '/me/progress', access: 'nurse', handler: putProgress },
  { method: 'GET', path: '/me/flags', access: 'nurse', handler: flags.mine },
  { method: 'GET', path: '/me/standing', access: 'nurse', handler: ops.myStanding },
  { method: 'POST', path: '/room/create', access: 'nurse', handler: rooms.create },
  { method: 'POST', path: '/room/join', access: 'nurse', handler: rooms.join },
  { method: 'POST', path: '/room/leave', access: 'nurse', handler: rooms.leave },
  { method: 'POST', path: '/room/act', access: 'nurse', handler: rooms.act },
  { method: 'GET', path: '/room/state', access: 'nurse', handler: rooms.state },
  { method: 'GET', path: '/room/events', access: 'nurse', handler: rooms.events },
  { method: 'GET', path: '/room/voice', access: 'nurse', handler: rooms.voice },
  { method: 'GET', path: '/admin/overview', access: 'admin', handler: admin.overview },
  { method: 'GET', path: '/admin/health', access: 'admin', handler: ops.health },
  { method: 'GET', path: '/admin/metrics', access: 'admin', handler: ops.metrics },
  { method: 'GET', path: '/admin/logs', access: 'admin', handler: ops.logs },
  { method: 'GET', path: '/admin/spend', access: 'admin', handler: ops.spend },
  { method: 'PUT', path: '/admin/settings', access: 'admin', handler: admin.saveSettings },
  { method: 'GET', path: '/admin/models', access: 'admin', handler: admin.models },
  { method: 'POST', path: '/admin/compare', access: 'admin', handler: admin.compare },
  { method: 'GET', path: '/admin/usage', access: 'admin', handler: admin.usage },
  { method: 'GET', path: '/admin/users', access: 'admin', handler: admin.listUsers },
  { method: 'GET', path: '/admin/user', access: 'admin', handler: ops.user },
  { method: 'POST', path: '/admin/users/:arg', access: 'admin', handler: admin.updateUser },
  { method: 'GET', path: '/admin/content', access: 'admin', handler: listContent },
  { method: 'PUT', path: '/admin/content/:arg', access: 'admin', handler: saveContent },
  { method: 'DELETE', path: '/admin/content/:arg', access: 'admin', handler: deleteContent },
  { method: 'GET', path: '/admin/meds', access: 'admin', handler: listMeds },
  { method: 'PUT', path: '/admin/meds/:arg', access: 'admin', handler: saveMedRoute },
  { method: 'DELETE', path: '/admin/meds/:arg', access: 'admin', handler: deleteMedRoute },
  { method: 'POST', path: '/admin/meds/:arg', access: 'admin', handler: medAction },
  { method: 'POST', path: '/admin/meds-generate', access: 'admin', handler: generateMeds },
  { method: 'GET', path: '/admin/meds-jobs', access: 'admin', handler: medJobs },
  { method: 'GET', path: '/admin/flags', access: 'admin', handler: flags.list },
  { method: 'POST', path: '/admin/flags/:arg', access: 'admin', handler: flags.review },
  { method: 'GET', path: '/admin/moderation', access: 'admin', handler: ops.moderation },
  { method: 'POST', path: '/admin/moderation/:arg', access: 'admin', handler: ops.moderate },
  { method: 'POST', path: '/admin/reports/:arg', access: 'admin', handler: ops.closeReport },
  { method: 'POST', path: '/admin/modtest', access: 'admin', handler: ops.modTest },
  { method: 'GET', path: '/admin/rooms', access: 'admin', handler: rooms.adminList },
  { method: 'GET', path: '/admin/room', access: 'admin', handler: rooms.adminEvents },
  { method: 'POST', path: '/admin/rooms/:arg', access: 'admin', handler: rooms.adminRoom },
];

function match(method: string, path: string): { route: Route; arg: string } | null {
  for (const route of ROUTES) {
    if (route.method !== method) continue;
    if (route.path === path) return { route, arg: '' };
    const prefix = route.path.replace(/:arg$/, '');
    const rest = path.slice(prefix.length);
    if (route.path.endsWith(':arg') && path.startsWith(prefix) && rest && !rest.includes('/')) {
      try { return { route, arg: decodeURIComponent(rest) }; } catch { return null; }
    }
  }
  return null;
}

export async function route(req: Req, deps: Deps): Promise<Res> {
  // A browser's CORS preflight. In AWS the HTTP API passes it to the function and adds
  // the CORS headers to whatever comes back, so it must succeed before any sign-in check.
  if (req.method === 'OPTIONS') return { status: 204, body: null };
  const found = match(req.method, req.path);
  const name = found ? `${found.route.method} ${found.route.path}` : 'unknown';
  return span(name, { 'http.request.method': req.method, 'http.route': name }, (sp) => timed(req, deps, found, name, sp));
}

async function timed(req: Req, deps: Deps, found: ReturnType<typeof match>, name: string, sp: Span): Promise<Res> {
  const t0 = Date.now();
  let res: Res;
  let who: string | undefined;
  let thrown: unknown;
  try {
    res = await handle(req, deps, found, (w) => { who = w; });
  } catch (e) {
    thrown = e;
    res = err(500, 'server_error');
  }
  const ms = Date.now() - t0;
  countRequest(name, res.status, ms);
  sp.setAttribute('http.response.status_code', res.status);
  if (res.status >= 500) sp.setStatus({ code: SpanStatusCode.ERROR });
  if (thrown) sp.recordException(thrown as Error);
  if (res.status >= 500 || ms >= SLOW_MS) keepTrace(sp);
  try {
    const s = await getSettings(deps.store);
    setRetention(s.logRetentionDays);
    const problem = res.status >= 500 || ms >= SLOW_MS;
    if (problem || (s.logRequests === 'all' && res.status < 500)) {
      const code = (res.body as { error?: string } | null)?.error;
      await log(deps.store, {
        level: res.status >= 500 ? 'error' : ms >= SLOW_MS ? 'warn' : 'info', kind: 'request', route: name, ms, who,
        msg: `${name} → ${res.status}${code ? ` ${code}` : ''}${ms >= SLOW_MS ? ` (slow: ${ms} ms)` : ''}`,
        ...(thrown ? { data: { error: String((thrown as Error)?.stack || thrown).slice(0, 1500) } } : {}),
      });
    }
    await flushMetrics(deps.store);
  } catch (e) { console.error('metrics', (e as Error).message); }
  return res;
}

async function handle(req: Req, deps: Deps, found: ReturnType<typeof match>, setWho: (w: string) => void): Promise<Res> {
  if (!found) return err(404, 'not_found');
  const caller = await callerFrom(req.headers.authorization);
  if (caller === 'invalid') return err(401, 'invalid_token');
  if (caller) setWho('u:' + caller.sub);
  const { access, handler } = found.route;
  if (access !== 'anyone' && !caller) return err(401, 'sign_in');
  if (access === 'admin' && !caller!.admin) {
    await log(deps.store, { level: 'warn', kind: 'auth', who: 'u:' + caller!.sub, msg: `${caller!.username} tried an admin page: ${req.method} ${req.path}` });
    return err(403, 'not_admin');
  }
  try {
    return await handler(req, caller, deps, found.arg);
  } catch (e) {
    console.error('unhandled', e);
    throw e;
  }
}
