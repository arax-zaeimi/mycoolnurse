// Academy lessons and units added from the admin dashboard.
//   GET /content: published items, for the app.
//   GET / PUT / DELETE /admin/content[/<id>]: every item, drafts too, for admins.
import { ok, err, parse, type Handler } from '../http.js';
import type { ContentItem } from '../store.js';
import { checkLesson, checkTrack } from '../validate.js';

const TRACK_ID = /^[a-z0-9-]{2,40}$/;

export const publishedContent: Handler = async (_req, _caller, { store }) => {
  const items = (await store.listContent()).filter((c) => c.published);
  const forApp = items.map(({ id, kind, trackId, published, data, updatedAt }) => ({ id, kind, trackId, published, data, updatedAt }));
  return ok({ items: forApp }, { 'Cache-Control': 'public, max-age=60' });
};

export const listContent: Handler = async (_req, _caller, { store }) => ok({ items: await store.listContent() });

export const saveContent: Handler = async (req, caller, { store }, id) => {
  const b = parse<{ kind?: string; trackId?: unknown; published?: boolean; data?: Record<string, unknown> }>(req);
  if (!b || (b.kind !== 'lesson' && b.kind !== 'track')) return err(400, 'invalid', { detail: 'kind must be lesson or track' });
  if (!b.data || `${b.kind}:${b.data.id}` !== id) return err(400, 'invalid', { detail: 'data.id must match the id in the address' });
  const problem = b.kind === 'lesson' ? checkLesson(b.data) : checkTrack(b.data);
  if (problem) return err(400, 'invalid', { detail: problem });
  const trackId = typeof b.trackId === 'string' ? b.trackId : '';
  if (b.kind === 'lesson' && !TRACK_ID.test(trackId)) return err(400, 'invalid', { detail: 'choose the unit this lesson belongs to' });

  const item: ContentItem = {
    id, kind: b.kind, trackId: b.kind === 'lesson' ? trackId : undefined, published: !!b.published,
    data: b.data, updatedAt: new Date().toISOString(), updatedBy: caller!.username,
  };
  await store.putContent(item);
  return ok(item);
};

export const deleteContent: Handler = async (_req, _caller, { store }, id) => {
  await store.deleteContent(id);
  return ok({ done: true });
};
