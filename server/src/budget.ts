// AI spend: every AI call goes through here. Before the call, the caps are checked (the day's
// and the month's total, the feature's daily cap, and the nurse's or device's daily cap); after
// it, the cost is added up and the call is logged.
//
//   SPEND#<yyyy-mm-dd> / ALL | <feature> | u:<who>   micro-dollars, calls, tokens, failures
//   SPEND#<yyyy-mm>    / ALL                          the month's total
//
// Costs are estimates from the prices on the AI engine page. A model with no price there counts
// as free, so the dashboard warns about any model in use without a price.
import type { Store } from './store.js';
import { day } from './http.js';
import { costOf, type Feature, type Settings } from './settings.js';
import { log } from './obs.js';
import { span } from './telemetry.js';
import type { EngineChoice } from './ai/types.js';

const MICRO = 1e6;
const month = (d = new Date()) => d.toISOString().slice(0, 7);

/** Thrown when a cap is reached: the app shows "the AI is resting" until it resets. */
export class BudgetError extends Error {
  constructor(public scope: 'daily' | 'monthly' | 'feature' | 'user' | 'guest' | 'maintenance') { super('budget_' + scope); }
}

export interface SpendNow { day: number; month: number; feature: number; who: number }

export async function spendNow(store: Store, feature: Feature, who: string): Promise<SpendNow> {
  const d = day(), m = month();
  const [a, b, c, u] = await Promise.all([
    store.bump('SPEND#' + d, 'ALL', {}).catch(() => ({} as Record<string, number>)),
    store.bump('SPEND#' + m, 'ALL', {}).catch(() => ({} as Record<string, number>)),
    store.bump('SPEND#' + d, feature, {}).catch(() => ({} as Record<string, number>)),
    who ? store.bump('SPEND#' + d, 'u:' + who, {}).catch(() => ({} as Record<string, number>)) : Promise.resolve({} as Record<string, number>),
  ]);
  return { day: (a.usd || 0) / MICRO, month: (b.usd || 0) / MICRO, feature: (c.usd || 0) / MICRO, who: (u.usd || 0) / MICRO };
}

/** Over the warning line of the daily or monthly budget (the saver model takes over there). */
export const pastWarning = (s: Settings, n: SpendNow) =>
  (s.budgetDailyUsd > 0 && n.day >= s.budgetDailyUsd * s.budgetWarnPct / 100) ||
  (s.budgetMonthlyUsd > 0 && n.month >= s.budgetMonthlyUsd * s.budgetWarnPct / 100);

/**
 * Checks the caps before an AI call. `who` is "u:<sub>" for a signed-in nurse, "d:<device>" for a
 * guest, or "" for the server's own work. `personal: false` skips the per-person caps: for admin calls
 * (the model comparison), and for the later calls of work that has already been started and paid for.
 */
export async function checkBudget(store: Store, s: Settings, feature: Feature, who: string, admin = false, personal = !admin): Promise<SpendNow> {
  const n = await spendNow(store, feature, who);
  if (s.maintenance && !admin) throw new BudgetError('maintenance');
  if (s.budgetMonthlyUsd > 0 && n.month >= s.budgetMonthlyUsd) throw new BudgetError('monthly');
  if (s.budgetDailyUsd > 0 && n.day >= s.budgetDailyUsd) throw new BudgetError('daily');
  if (s.featureDailyUsd[feature] > 0 && n.feature >= s.featureDailyUsd[feature]) throw new BudgetError('feature');
  if (personal && who.startsWith('u:') && s.userDailyUsd > 0 && n.who >= s.userDailyUsd) throw new BudgetError('user');
  if (personal && who.startsWith('d:') && s.guestDailyUsd > 0 && n.who >= s.guestDailyUsd) throw new BudgetError('guest');
  return n;
}

/** The engine to use: the usual one, or the saver model once spend is past the warning line. */
export function withSaver(s: Settings, e: EngineChoice, n: SpendNow, feature: Feature): EngineChoice {
  if (!s.saverModel || feature === 'admin' || feature === 'moderation' || !pastWarning(s, n)) return e;
  return { ...e, model: s.saverModel };
}

export interface CallRecord {
  feature: Feature; who: string; provider: string; model: string;
  input: number; output: number; ms: number; ok: boolean; error?: string; detail?: string;
}

/** Adds a finished (or failed) call to the spend counters and the log. Never throws. */
export async function recordCall(store: Store, s: Settings, c: CallRecord): Promise<number> {
  const usd = costOf(s, c.model, c.input, c.output) ?? 0;
  const micro = Math.round(usd * MICRO);
  const add = { usd: micro, calls: 1, input: c.input, output: c.output, fail: c.ok ? 0 : 1, ms: Math.round(c.ms) };
  const d = day(), m = month();
  const ttlDay = 400 * 86400;
  try {
    await Promise.all([
      store.bump('SPEND#' + d, 'ALL', add, ttlDay),
      store.bump('SPEND#' + m, 'ALL', add, 800 * 86400),
      store.bump('SPEND#' + d, c.feature, add, ttlDay),
      c.who ? store.bump('SPEND#' + d, 'u:' + c.who, add, ttlDay) : null,
      c.ok ? store.addUsage(d, c.provider, c.model, c.input, c.output) : null,
    ]);
  } catch (e) { console.error('spend write failed', (e as Error).message); }
  await log(store, {
    level: c.ok ? 'info' : 'error', kind: 'ai', who: c.who || undefined, ms: Math.round(c.ms),
    msg: c.ok ? `${c.feature}: ${c.model} · ${c.input}+${c.output} tokens · $${usd.toFixed(4)}` : `${c.feature}: ${c.model} failed: ${c.error || 'error'}`,
    data: { feature: c.feature, provider: c.provider, model: c.model, input: c.input, output: c.output, usd, ...(c.detail ? { detail: c.detail } : {}) },
  });
  return usd;
}

export interface SpendRow { date: string; key: string; usd: number; calls: number; input: number; output: number; fail: number; ms: number }

/** Spend per day and line (ALL, each feature, and each nurse "u:..."), for the dashboard. */
export async function readSpend(store: Store, dates: string[]): Promise<SpendRow[]> {
  const all = await Promise.all(dates.map(async (date) => (await store.counters('SPEND#' + date)).map((r) => ({
    date, key: r.sk, usd: (r.usd || 0) / MICRO, calls: r.calls || 0, input: r.input || 0, output: r.output || 0, fail: r.fail || 0, ms: r.ms || 0,
  }))));
  return all.flat();
}

export async function monthSpend(store: Store, m = month()): Promise<number> {
  const r = await store.bump('SPEND#' + m, 'ALL', {}).catch(() => ({} as Record<string, number>));
  return (r.usd || 0) / MICRO;
}

/** What the app tells a nurse when the AI is paused by a cap. */
export const BUDGET_CODES: Record<BudgetError['scope'], string> = {
  daily: 'budget', monthly: 'budget', feature: 'budget', user: 'daily_limit', guest: 'guest_daily_limit', maintenance: 'maintenance',
};

/**
 * Runs one AI call under the budget: checks the caps, picks the saver model if spend is high,
 * and records the cost (or the failure). The call gets the engine to use.
 */
export async function metered<T extends { provider: string; model: string; usage: { input: number; output: number }; ms: number }>(
  store: Store, s: Settings, o: { feature: Feature; who: string; engine: EngineChoice; admin?: boolean; personal?: boolean },
  run: (e: EngineChoice) => Promise<T>,
): Promise<T> {
  const n = await checkBudget(store, s, o.feature, o.who, o.admin, o.personal);
  const e = withSaver(s, o.engine, n, o.feature);
  const t0 = Date.now();
  try {
    const r = await span(`ai ${o.feature}`, { 'mcn.feature': o.feature, 'gen_ai.provider.name': e.provider, 'gen_ai.request.model': e.model }, async (sp) => {
      const out = await run(e);
      sp.setAttributes({ 'gen_ai.response.model': out.model, 'gen_ai.usage.input_tokens': out.usage.input, 'gen_ai.usage.output_tokens': out.usage.output });
      return out;
    });
    await recordCall(store, s, { feature: o.feature, who: o.who, provider: r.provider, model: r.model, input: r.usage.input, output: r.usage.output, ms: r.ms, ok: true });
    return r;
  } catch (x) {
    const err = x as Error & { code?: string };
    await recordCall(store, s, {
      feature: o.feature, who: o.who, provider: e.provider, model: e.model, input: 0, output: 0, ms: Date.now() - t0, ok: false,
      error: err.code || 'failed', detail: String(err.message || '').replace(/sk-[\w*-]+/g, 'sk-…').slice(0, 300),
    });
    throw x;
  }
}
