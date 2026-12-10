// GET / PUT /me/progress: a signed-in nurse's saved game, so it follows them across devices.
import { ok, err, parse, type Handler } from '../http.js';

const MAX_BYTES = 200_000;

export const getProgress: Handler = async (_req, caller, { store }) =>
  ok((await store.getProgress(caller!.sub)) || { save: null, updatedAt: null });

export const putProgress: Handler = async (req, caller, { store }) => {
  if ((req.body?.length || 0) > MAX_BYTES) return err(413, 'too_large');
  const b = parse<{ save?: unknown }>(req);
  if (!b?.save || typeof b.save !== 'object' || Array.isArray(b.save)) return err(400, 'bad_json');
  const p = { save: b.save as Record<string, unknown>, updatedAt: new Date().toISOString() };
  await store.putProgress(caller!.sub, p);
  return ok(p);
};
