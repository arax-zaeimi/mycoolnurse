// Settings the admin controls from the dashboard. Stored in the database, cached briefly.
import type { Store } from './store.js';
import type { Effort, Provider } from './llm.js';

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
  // Anthropic list prices (prompts up to 100K tokens for Haiku 5.5). OpenAI prices: add from your account's price list.
  prices: {
    'claude-haiku-5-5': { input: 0.10, output: 0.50 },
    'claude-sonnet-5-5': { input: 2, output: 10 },
    'claude-opus-5-5': { input: 4, output: 20 },
  },
};

let cache: { at: number; s: Settings } | null = null;

export async function getSettings(store: Store): Promise<Settings> {
  if (cache && Date.now() - cache.at < 30000) return cache.s;
  const s = { ...DEFAULT_SETTINGS, ...((await store.getSettings()) || {}) };
  cache = { at: Date.now(), s };
  return s;
}

export function clearSettingsCache() { cache = null; }

/** Checks an admin's settings update and returns the cleaned settings, or an error message. */
export function validateSettings(cur: Settings, patch: Partial<Settings>): Settings | string {
  const s: Settings = { ...cur, ...patch, prices: { ...cur.prices, ...(patch.prices || {}) } };
  if (s.provider !== 'anthropic' && s.provider !== 'openai') return 'provider must be anthropic or openai';
  if (typeof s.model !== 'string' || !/^[\w.\-:/]{2,80}$/.test(s.model)) return 'model id looks wrong';
  if (!['default', 'low', 'medium', 'high'].includes(s.effort)) return 'effort must be default, low, medium or high';
  for (const k of ['maxTokens', 'perMinute', 'guestPerDay', 'userPerDay'] as const) {
    if (!Number.isInteger(s[k]) || s[k] < 0 || s[k] > 100000) return `${k} must be a whole number`;
  }
  if (s.maxTokens < 256) return 'maxTokens must be at least 256';
  for (const [m, p] of Object.entries(s.prices)) {
    if (!(p.input >= 0 && p.output >= 0)) return `price for ${m} must be two non-negative numbers`;
  }
  return s;
}
