// Client for the AI clinical simulation on the MyCoolNurse server. The server writes each
// case live, keeps the answer key, grades, and moves the difficulty level (1 to 5).
import { api, ApiError } from './api';
import { deviceId } from './tutor';
import type { Picture } from './learn';

export type Focus = 'clinical' | 'pharm' | 'ngn' | 'standards';
export type QType = 'single' | 'multi' | 'order' | 'calc' | 'free';
export type Flag = 'normal' | 'high' | 'low' | 'critical' | 'info';

export interface SimCase {
  id: string; title: string; setting: string; handover: string; planned: number; level: number; tier: string;
  patient: { name: string; age: number; sex: string; weightKg: number; allergies: string; codeStatus: string; background: string };
}
export interface SimRow { label: string; value: string; flag: Flag; kind?: string }
export interface SimStage {
  /** patientSays: what the patient tells the nurse now if spoken to ("" if they can't speak). */
  time: string; narrative: string; patientSays: string; status: { stability: number; trend: 'better' | 'same' | 'worse' };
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
  /** how: the reasoning as a chain. pictures: from the textbooks the case is grounded in. */
  whys: string[]; teaching: string; how: { label: string; text: string }[]; pictures: Picture[]; feedback: string; missed: string[]; evidence: Quote[];
}
export type AnswerIn = { choice?: number; choices?: number[]; order?: number[]; value?: number; text?: string };

/** `detail` is the AI engine's own error message, shown small so an admin can act on it. */
export class SimError extends Error { constructor(public code: string, public detail?: string) { super(code); } }

const POLL_MS = 2000;
const WAIT_MAX_MS = 6 * 60_000; // the server gives an AI job up to 5 minutes

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post<T>(path: string, body: Record<string, unknown>): Promise<T> {
  try {
    return await api<T>(path, { method: 'POST', body: { ...body, device: deviceId() }, timeout: 45000 });
  } catch (e) {
    throw e instanceof ApiError ? new SimError(e.code, e.detail) : new SimError('network');
  }
}

/** Slow AI work runs in the background on the server: it answers `pending`, and the app checks back. */
async function call<T>(path: string, body: Record<string, unknown>): Promise<T> {
  let r = await post<T | { pending: true; id?: string }>(path, body);
  const id = (body.id as string | undefined) ?? (r as { id?: string }).id;
  const until = Date.now() + WAIT_MAX_MS;
  while ((r as { pending?: boolean }).pending) {
    if (Date.now() > until) throw new SimError('ai_error', 'The AI took too long.');
    await wait(POLL_MS);
    try { r = await post<T | { pending: true }>('/sim/poll', { id }); }
    catch (e) { if ((e as SimError).code !== 'network') throw e; } // a dropped poll: keep waiting
  }
  return r as T;
}

/** `cast`: the patient must match the 3D character in the bed (a key the server knows, e.g. 'older-man'). */
export const startCase = (o: { unit: string; focus: Focus; level: number; province?: string; urls?: string[]; avoid?: string[]; cast?: string }) => call<SimCase>('/sim/start', o);
/** `twist`: something unexpected the ward's shift plan wants to happen in this stage (a key the server knows). */
export const nextStage = (id: string, twist?: string) => call<SimNext>('/sim/next', twist ? { id, twist } : { id });

export type Mood = 'quiet' | 'steady' | 'busy' | 'chaotic';
export interface ShiftPhase { minutes: number; mood: Mood; note: string; admit: boolean; twist: string; twistBed: number }
export interface ShiftPlan { huddle: string; phases: ShiftPhase[] }
/** The AI's plan for the next part of a ward shift: its pace, its admissions and its surprises. */
export const planShift = (o: { unit: string; level: number; part: number; after?: Mood }) => call<ShiftPlan>('/sim/shift', o);
export const sendAnswer = (id: string, answer: AnswerIn) => call<SimAnswer>('/sim/answer', { id, answer });
/** The nurse has reached this patient: the answer clock starts now (a stage can wait while they're busy elsewhere). */
export const markSeen = (id: string) => post<{ ok: true }>('/sim/seen', { id }).catch(() => {});

/** What to tell the nurse when a call fails. */
export const SIM_ERRORS: Record<string, string> = {
  off: 'Live cases are switched off on the server right now.',
  ai_unavailable: 'The AI engine isn\'t available right now (its key was rejected). Tell your admin.',
  ai_error: 'The AI couldn\'t write this step. Try again.',
  nothing_pending: 'This step got lost on the way. Try again.',
  rate_limited: 'That\'s a lot of cases in one minute. Take a breath and try again.',
  daily_limit: 'You\'ve reached today\'s case limit. Back tomorrow!',
  guest_daily_limit: 'Guests get a few cases a day. Sign in (Settings) for more.',
  case_gone: 'This case has expired. Start a new one.',
  network: 'No connection to the server. Check your internet and try again.',
  offline: 'You\'re offline. Live cases need the internet.',
};
