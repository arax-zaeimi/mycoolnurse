// Settings the admin controls from the dashboard. Stored in the database, cached briefly.
import type { Store } from './store.js';
import type { Effort, Provider, EngineChoice } from './ai/types.js';

export interface Price { input: number; output: number } // US$ per million tokens
export interface Settings {
  tutorEnabled: boolean;
  provider: Provider;
  model: string;
  effort: Effort;
  maxTokens: number;
  /** Questions per minute per device, and per day for guests and for signed-in nurses. */
  perMinute: number;
  guestPerDay: number;
  userPerDay: number;
  /** The clinical simulation: on or off, its own model ('' = the same as Nova), effort and reply size. */
  simEnabled: boolean;
  simModel: string;
  simEffort: Effort;
  simMaxTokens: number;
  /** AI calls per day for simulated cases (a case takes about 6 to 10). */
  simGuestPerDay: number;
  simUserPerDay: number;
  /** Price per model, for the cost column on the usage page. Edit to match your provider's price list. */
  prices: Record<string, Price>;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  tutorEnabled: true,
  provider: 'anthropic',
  model: 'claude-haiku-5-5',
  effort: 'low',
  maxTokens: 2000,
  perMinute: 6,
  guestPerDay: 20,
  userPerDay: 60,
  simEnabled: true,
  simModel: '',
  simEffort: 'low',
  simMaxTokens: 6000,
  simGuestPerDay: 40,
  simUserPerDay: 300,
  // Anthropic list prices (prompts up to 100K tokens for Haiku 5.5). OpenAI prices: add from your account's price list.
  prices: {
    'claude-haiku-5-5': { input: 0.10, output: 0.50 },
    'claude-sonnet-5-5': { input: 2, output: 10 },
    'claude-opus-5-5': { input: 4, output: 20 },
  },
};

const CACHE_MS = 30_000;
let cache: { at: number; s: Settings } | null = null;

export async function getSettings(store: Store): Promise<Settings> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.s;
  const s = { ...DEFAULT_SETTINGS, ...((await store.getSettings()) || {}) };
  cache = { at: Date.now(), s };
  return s;
}

export function clearSettingsCache() { cache = null; }

/** Checks an admin's settings update and returns the cleaned settings, or an error message. */
export function validateSettings(cur: Settings, patch: Partial<Settings> | Record<string, unknown>): Settings | string {
  const p = patch as Partial<Settings>;
  const s: Settings = { ...cur, ...p, prices: { ...cur.prices, ...(p.prices || {}) } };
  if (typeof s.tutorEnabled !== 'boolean') return 'tutorEnabled must be true or false';
  if (typeof s.simEnabled !== 'boolean') return 'simEnabled must be true or false';
  if (typeof s.simModel !== 'string' || (s.simModel && !/^[\w.\-:/]{2,80}$/.test(s.simModel))) return 'simulation model id looks wrong';
  if (!['default', 'low', 'medium', 'high'].includes(s.simEffort)) return 'simEffort must be default, low, medium or high';
  if (s.provider !== 'anthropic' && s.provider !== 'openai') return 'provider must be anthropic or openai';
  if (typeof s.model !== 'string' || !/^[\w.\-:/]{2,80}$/.test(s.model)) return 'model id looks wrong';
  if (!['default', 'low', 'medium', 'high'].includes(s.effort)) return 'effort must be default, low, medium or high';
  for (const k of ['maxTokens', 'perMinute', 'guestPerDay', 'userPerDay', 'simMaxTokens', 'simGuestPerDay', 'simUserPerDay'] as const) {
    if (!Number.isInteger(s[k]) || s[k] < 0 || s[k] > 100000) return `${k} must be a whole number`;
  }
  if (s.maxTokens < 256) return 'maxTokens must be at least 256';
  if (s.simMaxTokens < 2000) return 'simMaxTokens must be at least 2000';
  for (const [m, p] of Object.entries(s.prices)) {
    if (!(p.input >= 0 && p.output >= 0)) return `price for ${m} must be two non-negative numbers`;
  }
  return s;
}

/** The engine Nova uses, from the settings. */
export const engineOf = (s: Settings): EngineChoice => ({ provider: s.provider, model: s.model, effort: s.effort, maxTokens: s.maxTokens });

/** The engine for simulated cases: Nova's provider, with its own model if the admin set one. */
export const simEngineOf = (s: Settings): EngineChoice => ({ provider: s.provider, model: s.simModel || s.model, effort: s.simEffort, maxTokens: s.simMaxTokens });

/** Estimated US$ cost of a call, or null when the admin hasn't entered a price for the model. */
export function costOf(s: Settings, model: string, input: number, output: number): number | null {
  const p = s.prices[model];
  return p ? (input * p.input + output * p.output) / 1e6 : null;
}
