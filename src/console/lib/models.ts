import { useEffect, useState } from 'react';
import { api } from '@/net/api';
import { errText } from './use-api';
import type { Provider } from './settings';

const cache: Partial<Record<Provider, string[]>> = {};

/** The model ids a provider's key can use, listed once per page load. */
export function useModels(p: Provider, enabled = true) {
  const [models, setModels] = useState<string[] | null>(cache[p] || null);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!enabled) return;
    if (cache[p]) { setModels(cache[p]!); return; }
    let live = true;
    setNote('Loading models…');
    api<{ models: string[] }>(`/admin/models?provider=${p}`)
      .then((r) => { cache[p] = r.models; if (live) { setModels(r.models); setNote(''); } })
      .catch((e) => { if (live) { setModels([]); setNote("Couldn't list models: " + errText(e)); } });
    return () => { live = false; };
  }, [p, enabled]);
  const status = note || (models ? (models.length ? `${models.length} models available with this key` : 'No key for this provider yet') : '');
  return { models: models || [], status };
}
