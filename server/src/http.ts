// The request and response shapes every route uses, so routes don't depend on AWS or Node.
import type { Store } from './store.js';
import type { Users } from './users.js';
import type { AnswerFn } from './ai/engine.js';
import type { JsonFn } from './ai/json.js';
import type { Caller } from './auth.js';

export interface Req {
  method: string;
  path: string;
  query: Record<string, string | undefined>;
  headers: Record<string, string | undefined>;
  body: string | null;
  ip: string;
}
export interface Res { status: number; body: unknown; headers?: Record<string, string> }

/** Everything a route needs from outside: storage, accounts and the AI engine (cited answers, and structured JSON). */
export interface Deps {
  store: Store; users: Users; answer: AnswerFn; json: JsonFn;
  /** Runs an AI job (jobs.ts) in the background, after the reply: a case's id, or "learn:<key>". */
  defer: (id: string) => Promise<void>;
  /** Sends a message to live connections (co-op shifts); returns those that are gone. Absent in tests. */
  push?: (connIds: string[], payload: string) => Promise<string[]>;
}

/** A route handler. `caller` is null for guests. */
export type Handler = (req: Req, caller: Caller | null, deps: Deps, arg: string) => Promise<Res>;

export const ok = (body: unknown, headers?: Record<string, string>): Res => ({ status: 200, body, headers });
export const err = (status: number, error: string, extra: Record<string, unknown> = {}): Res => ({ status, body: { error, ...extra } });

export function parse<T>(req: Req): T | null {
  try { return req.body ? (JSON.parse(req.body) as T) : null; } catch { return null; }
}

/** Today's date as yyyy-mm-dd (UTC), the key for daily limits and usage. */
export const day = (d = new Date()) => d.toISOString().slice(0, 10);
