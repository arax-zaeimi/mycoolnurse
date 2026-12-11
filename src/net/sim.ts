// Client for the AI clinical simulation on the MyCoolNurse server. The server writes each
// case live, keeps the answer key, grades, and moves the difficulty level (1 to 5).
import { api, ApiError } from './api';
import { deviceId } from './tutor';

export type Focus = 'clinical' | 'pharm' | 'ngn' | 'standards';
export type QType = 'single' | 'multi' | 'order' | 'calc' | 'free';
export type Flag = 'normal' | 'high' | 'low' | 'critical' | 'info';

export interface SimCase {
  id: string; title: string; setting: string; handover: string; planned: number; level: number; tier: string;
  patient: { name: string; age: number; sex: string; weightKg: number; allergies: string; codeStatus: string; background: string };
}
export interface SimRow { label: string; value: string; flag: Flag; kind?: string }
export interface SimStage {
  time: string; narrative: string; status: { stability: number; trend: 'better' | 'same' | 'worse' };
  vitals: SimRow[]; data: SimRow[];
  question: null | { type: QType; prompt: string; ncjmm: string; options: string[]; unit: string; expectedSeconds: number };
  debrief: null | { outcome: string; summary: string; strengths: string[]; gaps: string[]; pearls: string[] };
}
export interface Quote { title: string; url: string; quote: string }
export interface SimSummary { points: number; questions: number; accuracy: number; startLevel: number; level: number; tier: string; sources: { title: string; url: string }[] }
export interface SimNext { stage: SimStage; n: number; planned: number; level: number; done: boolean; evidence?: Quote[]; summary?: SimSummary }
export interface SimAnswer {
  score: number; points: number; pace: 'fast' | 'steady' | 'slow'; seconds: number; expectedSeconds: number;
  levelBefore: number; level: number; tier: string;
  correct: number[]; calc: { answer: number; unit: string; tolerance: number } | null; rubric?: string;
  whys: string[]; teaching: string; feedback: string; missed: string[]; evidence: Quote[];
}
export type AnswerIn = { choice?: number; choices?: number[]; order?: number[]; value?: number; text?: string };

export class SimError extends Error { constructor(public code: string) { super(code); } }

async function call<T>(path: string, body: Record<string, unknown>): Promise<T> {
  try {
    return await api<T>(path, { method: 'POST', body: { ...body, device: deviceId() }, timeout: 45000 });
  } catch (e) {
    throw new SimError(e instanceof ApiError ? e.code : 'network');
  }
}

export const startCase = (o: { unit: string; focus: Focus; level: number; province?: string; urls?: string[]; avoid?: string[] }) => call<SimCase>('/sim/start', o);
export const nextStage = (id: string) => call<SimNext>('/sim/next', { id });
export const sendAnswer = (id: string, answer: AnswerIn) => call<SimAnswer>('/sim/answer', { id, answer });

/** What to tell the nurse when a call fails. */
export const SIM_ERRORS: Record<string, string> = {
  off: 'Live cases are switched off on the server right now.',
  ai_unavailable: 'The AI engine isn\'t available right now (its key was rejected). Tell your admin.',
  ai_error: 'The AI couldn\'t write this step. Try again.',
  rate_limited: 'That\'s a lot of cases in one minute. Take a breath and try again.',
  daily_limit: 'You\'ve reached today\'s case limit. Back tomorrow!',
  guest_daily_limit: 'Guests get a few cases a day. Sign in (Settings) for more.',
  case_gone: 'This case has expired. Start a new one.',
  network: 'No connection to the server. Check your internet and try again.',
  offline: 'You\'re offline. Live cases need the internet.',
};
