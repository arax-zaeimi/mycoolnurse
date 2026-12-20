// POST /ask: the Nova tutor, for guests and signed-in nurses.
import { ok, err, parse, day, type Handler, type Req, type Res, type Deps } from '../http.js';
import type { Caller } from '../auth.js';
import { getSettings, engineOf, type Settings } from '../settings.js';
import { getKeys } from '../keys.js';
import { gatherDocs } from '../sources.js';
import { AiError } from '../ai/types.js';
import { metered, BudgetError, BUDGET_CODES } from '../budget.js';

interface AskBody { q?: string; urls?: unknown; drug?: unknown; device?: unknown }

/** App-facing error for each way the AI can fail. */
const AI_ERRORS = { no_key: 'off', key_rejected: 'ai_unavailable', failed: 'ai_error' } as const;

/**
 * Limits per minute per nurse (or device + IP for guests), per minute per IP, and per day.
 * `scope` keeps illustrated guides (routes/learn.ts) on their own counters.
 */
export async function askLimit(req: Req, caller: Caller | null, device: string, s: Settings, store: Deps['store'], scope = ''): Promise<Res | null> {
  const who = scope + (caller ? `u:${caller.sub}` : `d:${device}:${req.ip}`), ip = `${scope}ip:${req.ip}`;
  const minute = Math.floor(Date.now() / 60000);
  const [perMin, perIp, perDay] = await Promise.all([
    store.hit(`${who}:m${minute}`, 120),
    store.hit(`${ip}:m${minute}`, 120),
    store.hit(`${caller ? who : ip}:d${day()}`, 2 * 86400),
  ]);
  if (perMin > s.perMinute || perIp > s.perMinute * 4) return err(429, 'rate_limited');
  if (perDay > (caller ? s.userPerDay : s.guestPerDay)) return err(429, caller ? 'daily_limit' : 'guest_daily_limit');
  return null;
}

export const ask: Handler = async (req, caller, { store, answer }) => {
  const s = await getSettings(store);
  if (s.maintenance) return err(503, 'maintenance');
  if (!s.tutorEnabled) return err(503, 'off');
  const b = parse<AskBody>(req) || {};
  const q = typeof b.q === 'string' ? b.q.trim().slice(0, 500) : '';
  if (q.length < 3) return err(400, 'empty');

  const device = typeof b.device === 'string' ? b.device.slice(0, 64) : '';
  const stop = await askLimit(req, caller, device, s, store);
  if (stop) return stop;

  const urls = Array.isArray(b.urls) ? b.urls.filter((u): u is string => typeof u === 'string') : [];
  const docs = await gatherDocs(urls, typeof b.drug === 'string' ? b.drug : undefined);
  if (!docs.length) return err(502, 'no_sources');

  try {
    const keys = await getKeys();
    const a = await metered(store, s, { feature: 'tutor', who: caller ? `u:${caller.sub}` : `d:${device}`, engine: engineOf(s) }, (e) => answer(keys, e, docs, q));
    return ok({ parts: a.parts, sources: a.sources, refused: a.refused, truncated: a.truncated });
  } catch (e) {
    if (e instanceof BudgetError) return err(e.scope === 'maintenance' ? 503 : 429, BUDGET_CODES[e.scope]);
    const code = e instanceof AiError ? e.code : 'failed';
    console.error('ask failed:', code, (e as Error).message);
    return err(502, AI_ERRORS[code]);
  }
};
