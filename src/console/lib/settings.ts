// The app's settings as the console edits them: one load, partial saves.
import { toast } from 'sonner';
import { api } from '@/net/api';
import { errText, useApi } from './use-api';

export type Provider = 'anthropic' | 'openai';
export type Effort = 'default' | 'low' | 'medium' | 'high';
export interface Price { input: number; output: number }
export const PROVIDERS: Record<Provider, string> = { anthropic: 'Claude (Anthropic)', openai: 'OpenAI' };
export const FEATURES = ['tutor', 'case', 'shift', 'moderation', 'admin', 'guide', 'meds'] as const;
export type Feature = (typeof FEATURES)[number];
export const FEATURE_LABEL: Record<Feature, string> = { tutor: 'Ask Nova', case: 'Live cases', shift: 'Shift director', moderation: 'Chat moderation', admin: 'Admin tests', guide: 'Illustrated guides', meds: 'Med Squad drafts' };
/** Chart colour per feature (theme variables, so light and dark both work). */
export const FEATURE_COLOR: Record<Feature, string> = Object.fromEntries(FEATURES.map((f, i) => [f, `var(--chart-${i + 1})`])) as Record<Feature, string>;

export interface Settings {
  tutorEnabled: boolean; provider: Provider; model: string; effort: Effort; maxTokens: number;
  perMinute: number; guestPerDay: number; userPerDay: number; prices: Record<string, Price>; updatedAt?: string; updatedBy?: string;
  simEnabled: boolean; simModel: string; simEffort: Effort; simMaxTokens: number; simGuestPerDay: number; simUserPerDay: number;
  budgetDailyUsd: number; budgetMonthlyUsd: number; budgetWarnPct: number; saverModel: string; featureDailyUsd: Record<Feature, number>;
  userDailyUsd: number; guestDailyUsd: number; shiftModel: string; modModel: string;
  coopEnabled: boolean; chatEnabled: boolean; voiceEnabled: boolean; flagsEnabled: boolean; maxRoomSize: number; maxRooms: number;
  modMode: 'ai' | 'words' | 'off'; strikesToBan: number; strikeDays: number; muteMinutes: number; banDisablesAccount: boolean; blockWords: string[];
  maintenance: boolean; announcement: string; logRetentionDays: number; logRequests: 'errors' | 'all'; grafanaUrl: string;
  contentCache: boolean; cacheDays: number; medAutoPublish: boolean;
}
export interface Overview { settings: Settings; keys: Record<Provider, boolean>; today: unknown[]; me: string }

/** The settings and which AI keys are set. */
export const useSettings = () => useApi<Overview>('/admin/overview');

/** Saves part of the settings and says so. Returns whether it worked. */
export async function saveSettings(body: Partial<Settings>, ok = 'Saved'): Promise<boolean> {
  try { await api('/admin/settings', { method: 'PUT', body }); toast.success(ok); return true; } catch (e) { toast.error(errText(e)); return false; }
}
