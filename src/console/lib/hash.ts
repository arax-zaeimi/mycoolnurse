import { useEffect, useState } from 'react';

/** The page and optional argument in the address: #meds, #logs?kind=audit. */
export function useHash(): [string, string, (h: string) => void] {
  const read = () => { const [p, a = ''] = (location.hash.slice(1) || 'overview').split('?'); return [p, a] as const; };
  const [[page, arg], set] = useState(read);
  useEffect(() => {
    const on = () => set(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return [page, arg, (h) => { location.hash = h; }];
}
