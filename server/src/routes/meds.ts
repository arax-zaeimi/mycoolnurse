// The Med Squad's cards.
//   GET /meds: published cards and the built-in ids to hide, for the app.
//   GET / PUT / DELETE /admin/meds[/<id>]: every card, drafts and archived too, for admins.
import { ok, err, parse, type Handler } from '../http.js';
import { log } from '../obs.js';
import {
  adminMeds, checkMed, cleanMed, deleteMed, getMed, publicMeds, saveMed, seedById, STATUSES,
  type Med, type MedRecord, type MedStatus,
} from '../meds.js';

export const publishedMeds: Handler = async (_req, _caller, { store }) =>
  ok(await publicMeds(store), { 'Cache-Control': 'public, max-age=60' });

export const listMeds: Handler = async (_req, _caller, { store }) => ok({ items: await adminMeds(store) });

interface SaveBody { v?: number; status?: string; med?: unknown; note?: string; reviewed?: boolean }

export const saveMedRoute: Handler = async (req, caller, { store }, id) => {
  const b = parse<SaveBody>(req);
  if (!b || !STATUSES.includes(b.status as MedStatus)) return err(400, 'invalid', { detail: `status must be ${STATUSES.join(', ')}` });
  const old = await getMed(store, id);
  const origin = old?.origin ?? (seedById(id) ? 'seed' : 'admin');
  const problem = checkMed(b.med, origin);
  if (problem) return err(400, 'invalid', { detail: problem });
  const card = b.med as Med;
  if (card.id !== id) return err(400, 'invalid', { detail: 'the card\'s id must match the id in the address' });
  const status = b.status as MedStatus;

  const now = new Date().toISOString();
  const rec: MedRecord = {
    ...cleanMed(card), status, origin, v: old?.v ?? 0, updatedAt: now, updatedBy: caller!.username,
    // Publishing is the admin's check against the sources, and it is recorded.
    ...(status === 'published' || b.reviewed ? { reviewedBy: caller!.username, reviewedAt: now } : old?.reviewedBy ? { reviewedBy: old.reviewedBy, reviewedAt: old.reviewedAt } : {}),
    ...(typeof b.note === 'string' && b.note.trim() ? { note: b.note.trim().slice(0, 500) } : {}),
  };
  const saved = await saveMed(store, rec, Number.isInteger(b.v) ? (b.v as number) : old?.v ?? 0);
  if (!saved) return err(409, 'changed', { detail: 'Someone else saved this card first. Reload it and try again.' });

  await log(store, {
    level: 'info', kind: 'audit', who: 'u:' + caller!.sub,
    msg: `${caller!.username} ${old ? `saved med card "${card.name}"` : `added med card "${card.name}"`} as ${status}`,
    data: { id, status, was: old?.status ?? (seedById(id) ? 'built-in' : null) },
  });
  return ok(saved);
};

export const deleteMedRoute: Handler = async (_req, caller, { store }, id) => {
  const old = await getMed(store, id);
  if (!old) return err(404, 'not_found');
  await deleteMed(store, id);
  await log(store, {
    level: 'info', kind: 'audit', who: 'u:' + caller!.sub,
    msg: `${caller!.username} deleted med card "${old.name}"${seedById(id) ? ' (the built-in card is back)' : ''}`, data: { id },
  });
  return ok({ done: true });
};
