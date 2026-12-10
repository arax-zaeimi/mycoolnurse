// Lessons and units the admin adds from the dashboard, merged into the built-in Academy.
import { api, config } from './api';
import { TRACKS, type Track, type Lesson } from '../data/academy';

interface Item { id: string; kind: 'lesson' | 'track'; trackId?: string; data: Record<string, unknown> }
let loaded: Promise<void> | null = null;

export function ensureContent(): Promise<void> {
  return (loaded ??= (async () => {
    if (!(await config())) return;
    const r = await api<{ items: Item[] }>('/content', { timeout: 4000 });
    for (const it of r.items.filter((i) => i.kind === 'track')) {
      const t = it.data as unknown as Track;
      const i = TRACKS.findIndex((x) => x.id === t.id);
      if (i >= 0) TRACKS[i] = { ...t, lessons: [...TRACKS[i].lessons, ...t.lessons.filter((l) => !TRACKS[i].lessons.some((x) => x.id === l.id))] };
      else TRACKS.push(t);
    }
    for (const it of r.items.filter((i) => i.kind === 'lesson')) {
      const t = TRACKS.find((x) => x.id === it.trackId);
      if (!t) continue;
      const l = it.data as unknown as Lesson;
      const i = t.lessons.findIndex((x) => x.id === l.id);
      if (i >= 0) t.lessons[i] = l; else t.lessons.push(l);
    }
  })().catch(() => { loaded = null; }));
}
