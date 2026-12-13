// The MyCoolNurse API: one function from a request to a response. The Lambda handler
// (handler.ts) uses it in AWS, and the local server (local.ts) on a laptop.
import { ok, err, type Req, type Res, type Deps, type Handler } from './http.js';
import { callerFrom } from './auth.js';
import { ask } from './routes/tutor.js';
import { getProgress, putProgress } from './routes/progress.js';
import { publishedContent, listContent, saveContent, deleteContent } from './routes/content.js';
import * as admin from './routes/admin.js';
import * as sim from './routes/sim.js';

type Access = 'anyone' | 'nurse' | 'admin';
interface Route { method: string; path: string; access: Access; handler: Handler }

// A path ending in "/:arg" matches one more segment, passed to the handler (decoded).
const ROUTES: Route[] = [
  { method: 'GET', path: '/health', access: 'anyone', handler: async () => ok({ ok: true }) },
  { method: 'POST', path: '/ask', access: 'anyone', handler: ask },
  { method: 'GET', path: '/content', access: 'anyone', handler: publishedContent },
  { method: 'POST', path: '/sim/start', access: 'anyone', handler: sim.start },
  { method: 'POST', path: '/sim/next', access: 'anyone', handler: sim.next },
  { method: 'POST', path: '/sim/answer', access: 'anyone', handler: sim.answer },
  { method: 'POST', path: '/sim/poll', access: 'anyone', handler: sim.poll },
  { method: 'POST', path: '/sim/seen', access: 'anyone', handler: sim.seen },
  { method: 'POST', path: '/sim/shift', access: 'anyone', handler: sim.shift },
  { method: 'GET', path: '/me/progress', access: 'nurse', handler: getProgress },
  { method: 'PUT', path: '/me/progress', access: 'nurse', handler: putProgress },
  { method: 'GET', path: '/admin/overview', access: 'admin', handler: admin.overview },
  { method: 'PUT', path: '/admin/settings', access: 'admin', handler: admin.saveSettings },
  { method: 'GET', path: '/admin/models', access: 'admin', handler: admin.models },
  { method: 'POST', path: '/admin/compare', access: 'admin', handler: admin.compare },
  { method: 'GET', path: '/admin/usage', access: 'admin', handler: admin.usage },
  { method: 'GET', path: '/admin/users', access: 'admin', handler: admin.listUsers },
  { method: 'POST', path: '/admin/users/:arg', access: 'admin', handler: admin.updateUser },
  { method: 'GET', path: '/admin/content', access: 'admin', handler: listContent },
  { method: 'PUT', path: '/admin/content/:arg', access: 'admin', handler: saveContent },
  { method: 'DELETE', path: '/admin/content/:arg', access: 'admin', handler: deleteContent },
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
  if (!found) return err(404, 'not_found');
  const caller = await callerFrom(req.headers.authorization);
  if (caller === 'invalid') return err(401, 'invalid_token');
  const { access, handler } = found.route;
  if (access !== 'anyone' && !caller) return err(401, 'sign_in');
  if (access === 'admin' && !caller!.admin) return err(403, 'not_admin');

  try {
    return await handler(req, caller, deps, found.arg);
  } catch (e) {
    console.error('unhandled', e);
    return err(500, 'server_error');
  }
}
