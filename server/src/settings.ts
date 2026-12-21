// Settings the admin controls from the dashboard. Stored in the database, cached briefly.
import type { Store } from './store.js';
import type { Effort, Provider, EngineChoice } from './ai/types.js';

export interface Price { input: number; output: number } // US$ per million tokens

/** What an AI call is for: each has its own spend line, daily cap and (some) model. */
export const FEATURES = ['tutor', 'guide', 'case', 'shift', 'moderation', 'admin', 'meds'] as const;
export type Feature = (typeof FEATURES)[number];
export const MOD_MODES = ['ai', 'words', 'off'] as const;
export type ModMode = (typeof MOD_MODES)[number];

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

  // ── Budget (US$, estimated from the prices above). 0 = no cap. ──
  /** All AI spend in a day (UTC) and in a calendar month. Past a cap, AI features pause until it resets. */
  budgetDailyUsd: number;
  budgetMonthlyUsd: number;
  /** At this share of a cap (%), the dashboard warns, and the saver model takes over if one is set. */
  budgetWarnPct: number;
  /** Cheaper model used for the tutor and cases once spend passes the warning line ('' = keep the usual ones). */
  saverModel: string;
  /** Daily cap per feature. */
  featureDailyUsd: Record<Feature, number>;
  /** Daily cap per signed-in nurse, and per guest device. */
  userDailyUsd: number;
  guestDailyUsd: number;

  // ── Models per job ('' = the case model) ──
  /** The shift director: pace, admissions and surprises. Short replies: a small model is enough. */
  shiftModel: string;
  /** The chat moderator: the cheapest model that can follow the policy. */
  modModel: string;

  // ── Features ──
  coopEnabled: boolean;
  chatEnabled: boolean;
  voiceEnabled: boolean;
  flagsEnabled: boolean;
  /** Nurses in one co-op shift, and co-op shifts running at once. */
  maxRoomSize: number;
  maxRooms: number;

  // ── Saved AI work ──
  /** Reuse guides and cases the AI already made, instead of paying for them again. */
  contentCache: boolean;
  /** A Med Squad card the AI drafted goes live by itself when every statement is proven and checked. Off: it waits for an admin. */
  medAutoPublish: boolean;
  /** How long they are kept, in days. */
  cacheDays: number;

  // ── Moderation ──
  modMode: ModMode;
  /** Strikes (within strikeDays) that ban a nurse from chat and co-op. The one before is the final warning. */
  strikesToBan: number;
  strikeDays: number;
  /** After the final warning, chat is paused this long. */
  muteMinutes: number;
  /** A ban also disables the account (signs them out everywhere). Otherwise it only closes chat and co-op. */
  banDisablesAccount: boolean;
  /** Extra words to refuse, on top of the built-in list. */
  blockWords: string[];

  // ── App ──
  /** Maintenance: the app says so, and AI features and co-op pause. Admins still get through. */
  maintenance: boolean;
  /** A banner on the app's home screen ('' = none). */
  announcement: string;
  /** How long log entries are kept, in days. */
  logRetentionDays: number;
  /** 'all' also logs every successful request (busier log); 'errors' logs problems, AI calls and admin actions. */
  logRequests: 'errors' | 'all';
  /** Where the admin console links to for the logs and traces (a Grafana address, '' = no link). */
  grafanaUrl: string;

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
  budgetDailyUsd: 5,
  budgetMonthlyUsd: 60,
  budgetWarnPct: 80,
  saverModel: '',
  featureDailyUsd: { tutor: 0, guide: 0, case: 0, shift: 0, moderation: 0.5, admin: 0, meds: 2 },
  userDailyUsd: 0.75,
  guestDailyUsd: 0.15,
  shiftModel: '',
  modModel: '',
  coopEnabled: true,
  chatEnabled: true,
  voiceEnabled: true,
  flagsEnabled: true,
  maxRoomSize: 4,
  maxRooms: 25,
  contentCache: true,
  /** A Med Squad card the AI drafted goes live by itself when every statement is proven and checked. Off: it waits for an admin. */
  medAutoPublish: false,
  cacheDays: 30,
  modMode: 'ai',
  strikesToBan: 3,
  strikeDays: 30,
  muteMinutes: 30,
  banDisablesAccount: false,
  blockWords: [],
  maintenance: false,
  announcement: '',
  logRetentionDays: 30,
  logRequests: 'errors',
  grafanaUrl: '',
};

const CACHE_MS = 30_000;
let cache: { at: number; s: Settings } | null = null;

export async function getSettings(store: Store): Promise<Settings> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.s;
  const saved = (await store.getSettings()) || {} as Partial<Settings>;
  const s = { ...DEFAULT_SETTINGS, ...saved, featureDailyUsd: { ...DEFAULT_SETTINGS.featureDailyUsd, ...(saved.featureDailyUsd || {}) } };
  cache = { at: Date.now(), s };
  return s;
}

export function clearSettingsCache() { cache = null; }

/** Checks an admin's settings update and returns the cleaned settings, or an error message. */
export function validateSettings(cur: Settings, patch: Partial<Settings> | Record<string, unknown>): Settings | string {
  const p = patch as Partial<Settings>;
  const s: Settings = { ...cur, ...p, prices: { ...cur.prices, ...(p.prices || {}) }, featureDailyUsd: { ...cur.featureDailyUsd, ...(p.featureDailyUsd || {}) } };
  // A price set to null removes that model's line.
  for (const [m, v] of Object.entries(s.prices)) if (v === null) delete s.prices[m];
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
  const money = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 100000;
  for (const k of ['budgetDailyUsd', 'budgetMonthlyUsd', 'userDailyUsd', 'guestDailyUsd'] as const) if (!money(s[k])) return `${k} must be an amount of dollars (0 = no cap)`;
  for (const f of FEATURES) if (!money(s.featureDailyUsd[f])) return `daily cap for ${f} must be an amount of dollars (0 = no cap)`;
  for (const k of Object.keys(s.featureDailyUsd)) if (!FEATURES.includes(k as Feature)) delete s.featureDailyUsd[k as Feature];
  if (!Number.isInteger(s.budgetWarnPct) || s.budgetWarnPct < 10 || s.budgetWarnPct > 100) return 'budgetWarnPct must be 10 to 100';
  for (const k of ['saverModel', 'shiftModel', 'modModel'] as const) {
    if (typeof s[k] !== 'string' || (s[k] && !/^[\w.\-:/]{2,80}$/.test(s[k]))) return `${k} looks wrong`;
  }
  for (const k of ['coopEnabled', 'chatEnabled', 'voiceEnabled', 'flagsEnabled', 'banDisablesAccount', 'maintenance', 'contentCache', 'medAutoPublish'] as const) {
    if (typeof s[k] !== 'boolean') return `${k} must be true or false`;
  }
  if (!Number.isInteger(s.maxRoomSize) || s.maxRoomSize < 2 || s.maxRoomSize > 6) return 'maxRoomSize must be 2 to 6';
  if (!Number.isInteger(s.maxRooms) || s.maxRooms < 0 || s.maxRooms > 1000) return 'maxRooms must be 0 to 1000';
  if (!Number.isInteger(s.cacheDays) || s.cacheDays < 1 || s.cacheDays > 365) return 'cacheDays must be 1 to 365';
  if (!MOD_MODES.includes(s.modMode)) return 'modMode must be ai, words or off';
  if (!Number.isInteger(s.strikesToBan) || s.strikesToBan < 1 || s.strikesToBan > 20) return 'strikesToBan must be 1 to 20';
  if (!Number.isInteger(s.strikeDays) || s.strikeDays < 1 || s.strikeDays > 365) return 'strikeDays must be 1 to 365';
  if (!Number.isInteger(s.muteMinutes) || s.muteMinutes < 0 || s.muteMinutes > 10080) return 'muteMinutes must be 0 to 10080';
  if (!Array.isArray(s.blockWords) || s.blockWords.length > 500 || s.blockWords.some((w) => typeof w !== 'string' || w.length > 60)) return 'blockWords must be a list of words';
  s.blockWords = [...new Set(s.blockWords.map((w) => w.trim().toLowerCase()).filter(Boolean))];
  if (typeof s.announcement !== 'string' || s.announcement.length > 300) return 'announcement must be at most 300 characters';
  if (!Number.isInteger(s.logRetentionDays) || s.logRetentionDays < 1 || s.logRetentionDays > 365) return 'logRetentionDays must be 1 to 365';
  if (s.logRequests !== 'errors' && s.logRequests !== 'all') return 'logRequests must be errors or all';
  if (typeof s.grafanaUrl !== 'string') return 'grafanaUrl must be a web address';
  s.grafanaUrl = s.grafanaUrl.trim();
  if (s.grafanaUrl) {
    let u: URL | null = null;
    try { u = new URL(s.grafanaUrl); } catch { /* not an address */ }
    if (!u || u.protocol !== 'https:' || u.username || u.password || s.grafanaUrl.length > 200) return 'grafanaUrl must be an https address without a password';
    s.grafanaUrl = u.origin + u.pathname.replace(/\/+$/, '');
  }
  return s;
}

/** The engine Nova uses, from the settings. */
export const engineOf = (s: Settings): EngineChoice => ({ provider: s.provider, model: s.model, effort: s.effort, maxTokens: s.maxTokens });

/** The engine for simulated cases: Nova's provider, with its own model if the admin set one. */
export const simEngineOf = (s: Settings): EngineChoice => ({ provider: s.provider, model: s.simModel || s.model, effort: s.simEffort, maxTokens: s.simMaxTokens });

/** The engine for the shift director: its own model if set, else the case model, with short replies. */
export const shiftEngineOf = (s: Settings): EngineChoice => ({ ...simEngineOf(s), model: s.shiftModel || s.simModel || s.model, maxTokens: Math.min(s.simMaxTokens, 4000) });

/** The chat moderator: its own (cheap) model if set, else Nova's, with low effort and a tiny reply. */
export const modEngineOf = (s: Settings): EngineChoice => ({ provider: s.provider, model: s.modModel || s.model, effort: 'low', maxTokens: 400 });

/** Estimated US$ cost of a call, or null when the admin hasn't entered a price for the model. */
export function costOf(s: Settings, model: string, input: number, output: number): number | null {
  const p = s.prices[model];
  return p ? (input * p.input + output * p.output) / 1e6 : null;
}
