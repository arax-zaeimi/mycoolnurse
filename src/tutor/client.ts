// Client for the Nova tutor on the MyCoolNurse server. The server holds the AI keys,
// fetches the official pages named here, and answers only from them, with citations.
// Set VITE_TUTOR_URL at build time to the server address to switch the tutor on.

export const TUTOR_URL: string = (import.meta.env.VITE_TUTOR_URL || '').replace(/\/$/, '');
export const tutorOn = () => !!TUTOR_URL;

export interface TutorSource { title: string; url: string; quotes: string[] }
export interface TutorAnswer { parts: { text: string; cites: number[] }[]; sources: TutorSource[]; refused?: boolean; truncated?: boolean }
export interface TutorAsk { q: string; urls?: string[]; drug?: string }

function deviceId() {
  const k = 'mycoolnurse.device';
  try {
    let id = localStorage.getItem(k);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(k, id); }
    return id;
  } catch { return 'anon'; }
}

export class TutorError extends Error { constructor(public code: string) { super(code); } }

export async function askTutor(a: TutorAsk): Promise<TutorAnswer> {
  if (!TUTOR_URL) throw new TutorError('off');
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 45000);
  try {
    const r = await fetch(`${TUTOR_URL}/ask`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...a, device: deviceId() }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new TutorError((data as { error?: string }).error || 'http_' + r.status);
    return data as TutorAnswer;
  } catch (e) {
    if (e instanceof TutorError) throw e;
    throw new TutorError(navigator.onLine ? 'network' : 'offline');
  } finally { clearTimeout(t); }
}
