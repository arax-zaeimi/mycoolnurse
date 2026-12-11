// Client for the Nova tutor on the MyCoolNurse server. The server holds the AI keys,
// fetches the official pages named here, and answers only from them, with quotes.
import { api, config, ApiError } from './api';

export interface TutorSource { title: string; url: string; quotes: string[] }
export interface TutorAnswer { parts: { text: string; cites: number[] }[]; sources: TutorSource[]; refused?: boolean; truncated?: boolean }
export interface TutorAsk { q: string; urls?: string[]; drug?: string }

export const tutorOn = async () => !!(await config());

export function deviceId() {
  const k = 'mycoolnurse.device';
  try {
    let id = localStorage.getItem(k);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(k, id); }
    return id;
  } catch { return 'anon'; }
}

export class TutorError extends Error { constructor(public code: string) { super(code); } }

export async function askTutor(a: TutorAsk): Promise<TutorAnswer> {
  try {
    return await api<TutorAnswer>('/ask', { method: 'POST', body: { ...a, device: deviceId() }, timeout: 60000 });
  } catch (e) {
    throw new TutorError(e instanceof ApiError ? e.code : 'network');
  }
}
