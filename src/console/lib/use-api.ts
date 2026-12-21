import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/net/api';

export function errText(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.detail) return e.detail;
    const known: Record<string, string> = {
      network: 'Could not reach the server.', offline: 'You are offline.', not_admin: 'This account is not an admin.',
      sign_in: 'Please sign in again.', invalid_token: 'Your sign-in expired. Sign in again.', changed: 'Someone else changed this first. Reload and try again.',
    };
    return known[e.code] || `Something went wrong (${e.code}).`;
  }
  return (e as Error)?.message || 'Something went wrong.';
}

/** Loads a path from the API, and again when `reload` is called or the path changes. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const seq = useRef(0);
  const reload = useCallback(async (quiet = false) => {
    if (!path) return;
    const mine = ++seq.current;
    if (!quiet) setLoading(true);
    try {
      const r = await api<T>(path);
      if (mine === seq.current) { setData(r); setError(null); }
    } catch (e) {
      if (mine === seq.current) setError(errText(e));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [path]);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

/** Runs `fn` every `ms` while `on` (and the tab is visible). */
export function useInterval(fn: () => void, ms: number, on = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => { if (!document.hidden) ref.current(); }, ms);
    return () => clearInterval(t);
  }, [ms, on]);
}

export const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (!iso || Number.isNaN(s)) return '';
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};
