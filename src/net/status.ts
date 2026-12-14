// The app's side of operations: what the server allows right now (maintenance, the banner,
// which features are on), and reporting the app's own errors and load time to the admin.
import { api, config } from './api';
import { deviceId } from './tutor';

export interface AppStatus {
  maintenance: boolean; announcement: string;
  tutor: boolean; cases: boolean; coop: boolean; chat: boolean; voice: boolean; flags: boolean; maxRoomSize: number;
}

let cached: { at: number; p: Promise<AppStatus | null> } | null = null;

/** The server's switches, fetched at most every 30 s. Null when there is no server. */
export function appStatus(): Promise<AppStatus | null> {
  if (cached && Date.now() - cached.at < 30_000) return cached.p;
  const p = config().then((c) => (c ? api<AppStatus>('/status', { timeout: 6000 }) : null)).catch(() => null);
  cached = { at: Date.now(), p };
  return p;
}

const BUILD = import.meta.env.MODE;
let sent = 0;

function report(body: Record<string, unknown>) {
  // At most 10 reports a session: one broken screen must not flood the log.
  if (sent++ > 10) return;
  void config().then((c) => {
    if (!c) return;
    const payload = JSON.stringify({ ...body, device: deviceId(), build: BUILD, url: location.pathname + location.hash, screen: `${innerWidth}x${innerHeight}` });
    // sendBeacon survives the page closing; fall back to fetch where it's missing.
    const url = c.apiUrl + '/log/client';
    if (!(navigator.sendBeacon?.(url, new Blob([payload], { type: 'text/plain' })))) {
      void fetch(url, { method: 'POST', body: payload, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
    }
  });
}

/** Sends uncaught errors and the load time to the server's log (shown on the admin dashboard). */
export function watchErrors() {
  window.addEventListener('error', (e) => {
    if (!e.message || /ResizeObserver loop/.test(e.message)) return;
    report({ kind: 'error', msg: e.message, stack: (e.error as Error)?.stack || `${e.filename}:${e.lineno}` });
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason as Error | undefined;
    if (r?.name === 'AbortError') return;
    report({ kind: 'error', msg: 'Unhandled: ' + String(r?.message || r), stack: r?.stack || '' });
  });
}

/** How long the app took to become usable, once per visit. */
export function reportLoad(what = 'load') {
  const ms = Math.round(performance.now());
  sent--; // load times don't count against the error budget
  report({ kind: 'perf', what, ms });
}
