// Co-op shifts: several nurses cover one unit together.
//
// A room is a shared shift. The server keeps who is in it and an ordered log of everything
// that happens (events), and pushes each event to every nurse at once over a WebSocket (with
// HTTP polling as the fallback). Patients are ordinary live cases owned by the room, so any
// nurse in it can assess and answer them; the answer key never leaves the server.
//
// The host's app runs the unit's director (when patients arrive, how fast they change, the
// surprises), exactly as in a solo shift, and sends its decisions as "dir" events. If the host
// leaves or drops off, the server hands the director to the next nurse who is online.
//
//   ROOM#<id> / S        the room: members, host, status (v counts changes)
//   ROOM#<id> / SEQ      the event counter
//   ROOM#<id> / E#<seq>  one event
//   ROOM#<id> / V#<seq>  a voice clip
//   ROOM#<id> / C#<conn> a live connection
//   CONN#<conn> / S      which room a connection belongs to (for disconnects)
//   ROOMCODE#<code> / S  invite code → room id
//   ROOMS / <id>         the list of rooms, for limits and the dashboard
import { randomUUID, randomInt } from 'node:crypto';
import { ok, err, parse, type Handler, type Deps, type Res } from '../http.js';
import type { Caller } from '../auth.js';
import { getSettings, type Settings } from '../settings.js';
import { unitById } from '../sim/catalog.js';
import { clampLevel } from '../sim/levels.js';
import { checkText, modRecord, standing } from '../moderation.js';
import { log } from '../obs.js';

export const ROOM_TTL = 12 * 3600;
const ONLINE_MS = 45_000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Scrub colours, in the order new nurses get them. */
export const COLORS = ['#19b5a5', '#3b6fe0', '#c2367a', '#7a4fd6', '#e8792b', '#3aa655'];
/** Quick-chat lines: one tap, no typing, no moderation needed. */
export const QUICK: Record<string, string> = {
  omw: 'On my way! 🏃', thanks: 'Thanks, legend 🙌', gotit: 'Got it 👍', cover: 'Can someone cover my patients? ☕',
  covering: 'I\'ve got your patients 💪', code: 'CODE BLUE! 🚨', help: 'I need a hand! 🙋', busy: 'Swamped here 😵',
  nice: 'Nice catch! 🎯', coffee: 'Coffee after this? ☕', brb: 'Back in a sec ⏱️', done: 'All settled here ✅',
};
const EMOJI = ['👍', '❤️', '😂', '😮', '🙏', '🔥', '💪', '🎉'];
const HELP_KINDS = ['hand', 'code', 'cover'] as const;
const MAX_VOICE_B64 = 160_000; // about 15 s of compressed speech
const MAX_DIR_BYTES = 60_000;

export interface Member { sub: string; name: string; initials: string; color: string; joinedAt: number; seenAt: number; left?: boolean }
export interface Room {
  v: number; id: string; code: string; unit: string; level: number;
  status: 'lobby' | 'running' | 'ended'; host: string; createdAt: number; startedAt?: number; endedAt?: number;
  members: Member[]; max: number; kicked: string[];
}
export interface RoomEvent { seq: number; at: number; from: string; type: string; [k: string]: unknown }

const pad = (n: number) => String(n).padStart(7, '0');
const str = (x: unknown, n: number) => (typeof x === 'string' ? x.trim().slice(0, n) : '');

export function initialsOf(name: string) {
  const parts = name.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'RN';
  const s = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2);
  return s.toUpperCase();
}

// ── Storage ──

export const getRoom = (deps: Deps, id: string) => deps.store.getItem<Room>('ROOM#' + id, 'S');

/** Changes a room safely: re-reads and retries if another request changed it first. */
async function change(deps: Deps, id: string, f: (r: Room) => Res | void): Promise<Room | Res> {
  for (let i = 0; i < 6; i++) {
    const cur = await getRoom(deps, id);
    if (!cur) return err(404, 'room_gone');
    const next = structuredClone(cur);
    const stop = f(next);
    if (stop) return stop;
    next.v = cur.v + 1;
    if (await deps.store.putItemIf('ROOM#' + id, 'S', next, cur.v, ROOM_TTL)) {
      await indexRoom(deps, next);
      return next;
    }
  }
  return err(409, 'busy');
}
const isRoom = (x: Room | Res): x is Room => 'members' in x;

async function indexRoom(deps: Deps, r: Room) {
  const here = r.members.filter((m) => !m.left);
  if (r.status === 'ended') return deps.store.delItem('ROOMS', r.id);
  await deps.store.putItem('ROOMS', r.id, {
    id: r.id, code: r.code, unit: r.unit, status: r.status, createdAt: r.createdAt, startedAt: r.startedAt,
    host: r.members.find((m) => m.sub === r.host)?.name || '', members: here.map((m) => m.name),
  }, ROOM_TTL);
}

/** Adds an event to the room's log and pushes it to everyone connected. `extra` goes only in the push (e.g. a voice clip). */
export async function emit(deps: Deps, roomId: string, from: string, ev: Record<string, unknown>, extra?: Record<string, unknown>): Promise<RoomEvent> {
  const { n } = await deps.store.bump('ROOM#' + roomId, 'SEQ', { n: 1 }, ROOM_TTL);
  const e = { seq: n, at: Date.now(), from, ...ev } as RoomEvent;
  await deps.store.putItem('ROOM#' + roomId, 'E#' + pad(n), e, ROOM_TTL);
  await broadcast(deps, roomId, { kind: 'ev', e: extra ? { ...e, ...extra } : e });
  return e;
}

async function broadcast(deps: Deps, roomId: string, msg: unknown) {
  if (!deps.push) return;
  const conns = await deps.store.query<{ sub: string }>('ROOM#' + roomId, { prefix: 'C#' });
  if (!conns.length) return;
  const gone = await deps.push(conns.map((c) => c.sk.slice(2)), JSON.stringify(msg)).catch(() => [] as string[]);
  await Promise.all(gone.map((id) => Promise.all([deps.store.delItem('ROOM#' + roomId, 'C#' + id), deps.store.delItem('CONN#' + id, 'S')])));
}

async function onlineSubs(deps: Deps, r: Room): Promise<Set<string>> {
  const conns = await deps.store.query<{ sub: string }>('ROOM#' + r.id, { prefix: 'C#' });
  const on = new Set(conns.map((c) => c.data.sub));
  for (const m of r.members) if (!m.left && Date.now() - m.seenAt < ONLINE_MS) on.add(m.sub);
  return on;
}

/** Whether this nurse is (still) in the room. Used by the live cases the room owns. */
export async function isMember(deps: Deps, roomId: string, sub: string) {
  const r = await getRoom(deps, roomId);
  return !!r && r.status !== 'ended' && r.members.some((m) => m.sub === sub && !m.left);
}

/** If the host has gone quiet, the director moves to the longest-standing nurse who is online. */
async function keepHost(deps: Deps, r: Room): Promise<Room> {
  if (r.status === 'ended') return r;
  const on = await onlineSubs(deps, r);
  const host = r.members.find((m) => m.sub === r.host);
  if (host && !host.left && on.has(host.sub)) return r;
  const heir = r.members.filter((m) => !m.left && on.has(m.sub)).sort((a, b) => a.joinedAt - b.joinedAt)[0];
  if (!heir) return r;
  const next = await change(deps, r.id, (x) => { if (x.host === r.host) x.host = heir.sub; });
  if (!isRoom(next)) return r;
  if (next.host === heir.sub && r.host !== heir.sub) await emit(deps, r.id, 'server', { type: 'host', sub: heir.sub, name: heir.name });
  return next;
}

function view(r: Room, on: Set<string>, lastSeq: number) {
  return {
    id: r.id, code: r.code, unit: r.unit, level: r.level, status: r.status, host: r.host, max: r.max, lastSeq,
    createdAt: r.createdAt, startedAt: r.startedAt,
    members: r.members.filter((m) => !m.left).map((m) => ({ sub: m.sub, name: m.name, initials: m.initials, color: m.color, online: on.has(m.sub) })),
  };
}

async function lastSeqOf(deps: Deps, id: string) {
  const c = await deps.store.bump('ROOM#' + id, 'SEQ', {});
  return c.n || 0;
}

// ── Checks shared by the routes ──

async function canPlay(deps: Deps, s: Settings, caller: Caller): Promise<Res | null> {
  if (s.maintenance) return err(503, 'maintenance');
  if (!s.coopEnabled) return err(503, 'coop_off');
  const st = standing(await modRecord(deps, caller.sub), s);
  if (!st.ok) return err(403, st.code, st.until ? { until: st.until } : {});
  return null;
}

/** A display name for the room: checked like a chat message. */
async function nameFor(deps: Deps, s: Settings, caller: Caller, raw: unknown): Promise<string | Res> {
  const name = str(raw, 24).replace(/\s+/g, ' ') || 'Nurse';
  if (name === 'Nurse') return name;
  const c = await checkText(deps, s, caller, name, 'name');
  if (!c.ok) return err(422, c.code, { warning: c.warning, strikes: c.strikes, limit: c.limit });
  return c.text;
}

async function newCode(deps: Deps): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    if (!(await deps.store.getItem('ROOMCODE#' + code, 'S'))) return code;
  }
  throw new Error('no free room code');
}

async function limit(deps: Deps, caller: Caller, what: string, perMin: number): Promise<Res | null> {
  const n = await deps.store.hit(`room:${what}:${caller.sub}:m${Math.floor(Date.now() / 60000)}`, 120);
  return n > perMin ? err(429, 'rate_limited') : null;
}

// ── Routes ──

export const create: Handler = async (req, caller, deps) => {
  const s = await getSettings(deps.store);
  const stop = await canPlay(deps, s, caller!);
  if (stop) return stop;
  const b = parse<Record<string, unknown>>(req) || {};
  const unit = unitById(String(b.unit || ''));
  if (!unit) return err(400, 'invalid', { detail: 'unit' });
  const busy = await limit(deps, caller!, 'create', 4);
  if (busy) return busy;
  const open = (await deps.store.query<{ status: string }>('ROOMS')).length;
  if (open >= s.maxRooms) return err(503, 'rooms_full');
  const name = await nameFor(deps, s, caller!, b.name);
  if (typeof name !== 'string') return name;
  const now = Date.now();
  const room: Room = {
    v: 1, id: randomUUID(), code: await newCode(deps), unit: unit.id, level: clampLevel(Number(b.level) || 2),
    status: 'lobby', host: caller!.sub, createdAt: now, max: s.maxRoomSize, kicked: [],
    members: [{ sub: caller!.sub, name, initials: initialsOf(name), color: COLORS[0], joinedAt: now, seenAt: now }],
  };
  await deps.store.putItemIf('ROOM#' + room.id, 'S', room, 0, ROOM_TTL);
  await deps.store.putItem('ROOMCODE#' + room.code, 'S', { id: room.id }, ROOM_TTL);
  await indexRoom(deps, room);
  await emit(deps, room.id, caller!.sub, { type: 'join', sub: caller!.sub, name, initials: room.members[0].initials, color: COLORS[0] });
  await log(deps.store, { level: 'info', kind: 'room', who: 'u:' + caller!.sub, msg: `${name} opened a co-op ${unit.id} shift (${room.code})`, data: { room: room.id } });
  return ok(view(room, new Set([caller!.sub]), await lastSeqOf(deps, room.id)));
};

export const join: Handler = async (req, caller, deps) => {
  const s = await getSettings(deps.store);
  const stop = await canPlay(deps, s, caller!);
  if (stop) return stop;
  const b = parse<Record<string, unknown>>(req) || {};
  const code = str(b.code, 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const busy = await limit(deps, caller!, 'join', 10);
  if (busy) return busy;
  const ref = code.length === 6 ? await deps.store.getItem<{ id: string }>('ROOMCODE#' + code, 'S') : null;
  if (!ref) return err(404, 'no_room');
  const name = await nameFor(deps, s, caller!, b.name);
  if (typeof name !== 'string') return name;
  let fresh = false, color = '';
  const r = await change(deps, ref.id, (x) => {
    if (x.status === 'ended') return err(410, 'room_gone');
    if (x.kicked.includes(caller!.sub)) return err(403, 'kicked');
    const me = x.members.find((m) => m.sub === caller!.sub);
    const here = x.members.filter((m) => !m.left);
    if (!me || me.left) {
      if (here.length >= x.max) return err(409, 'room_full');
      const used = new Set(here.map((m) => m.color));
      color = COLORS.find((c) => !used.has(c)) || COLORS[here.length % COLORS.length];
      fresh = true;
    }
    const now = Date.now();
    if (me) Object.assign(me, { left: false, name, initials: initialsOf(name), seenAt: now, ...(fresh ? { color } : {}) });
    else x.members.push({ sub: caller!.sub, name, initials: initialsOf(name), color, joinedAt: now, seenAt: now });
  });
  if (!isRoom(r)) return r;
  const m = r.members.find((x) => x.sub === caller!.sub)!;
  if (fresh) await emit(deps, r.id, caller!.sub, { type: 'join', sub: m.sub, name: m.name, initials: m.initials, color: m.color });
  return ok(view(r, await onlineSubs(deps, r), await lastSeqOf(deps, r.id)));
};

export const leave: Handler = async (req, caller, deps) => {
  const b = parse<{ id?: string }>(req) || {};
  const id = str(b.id, 60);
  let host = '';
  const r = await change(deps, id, (x) => {
    const me = x.members.find((m) => m.sub === caller!.sub && !m.left);
    if (!me) return err(404, 'not_in_room');
    me.left = true;
    const left = x.members.filter((m) => !m.left);
    if (!left.length) { x.status = 'ended'; x.endedAt = Date.now(); }
    else if (x.host === caller!.sub) { x.host = left.sort((a, c) => a.joinedAt - c.joinedAt)[0].sub; host = x.host; }
  });
  if (!isRoom(r)) return r;
  await emit(deps, id, caller!.sub, { type: 'leave', sub: caller!.sub });
  if (host) { const h = r.members.find((m) => m.sub === host)!; await emit(deps, id, 'server', { type: 'host', sub: host, name: h.name }); }
  if (r.status === 'ended') await deps.store.delItem('ROOMCODE#' + r.code, 'S');
  return ok({ left: true });
};

async function memberRoom(deps: Deps, caller: Caller, id: unknown): Promise<Room | Res> {
  if (typeof id !== 'string' || !/^[\w-]{10,60}$/.test(id)) return err(400, 'invalid', { detail: 'room id' });
  const r = await getRoom(deps, id);
  if (!r) return err(404, 'room_gone');
  const me = r.members.find((m) => m.sub === caller.sub && !m.left);
  if (!me) return err(403, 'not_in_room');
  return r;
}

/** Notes that a nurse is here (polling counts as presence), at most every 15 s. */
async function touch(deps: Deps, r: Room, sub: string): Promise<Room> {
  const me = r.members.find((m) => m.sub === sub)!;
  if (Date.now() - me.seenAt < 15_000) return r;
  const next = await change(deps, r.id, (x) => { const m = x.members.find((y) => y.sub === sub); if (m) m.seenAt = Date.now(); });
  return isRoom(next) ? next : r;
}

export const state: Handler = async (req, caller, deps) => {
  let r = await memberRoom(deps, caller!, req.query.id);
  if (!isRoom(r)) return r;
  r = await keepHost(deps, await touch(deps, r, caller!.sub));
  return ok(view(r, await onlineSubs(deps, r), await lastSeqOf(deps, r.id)));
};

/** Events after a sequence number: how a nurse catches up after joining or a dropped connection. */
export const events: Handler = async (req, caller, deps) => {
  let r = await memberRoom(deps, caller!, req.query.id);
  if (!isRoom(r)) return r;
  r = await keepHost(deps, await touch(deps, r, caller!.sub));
  const after = Math.max(0, Number(req.query.after) || 0);
  const rows = await deps.store.query<RoomEvent>('ROOM#' + r.id, { after: 'E#' + pad(after), prefix: 'E#', limit: 1000 });
  return ok({ events: rows.map((x) => x.data), host: r.host, status: r.status });
};

export const voice: Handler = async (req, caller, deps) => {
  const r = await memberRoom(deps, caller!, req.query.id);
  if (!isRoom(r)) return r;
  const clip = await deps.store.getItem<{ audio: string; mime: string }>('ROOM#' + r.id, 'V#' + pad(Number(req.query.clip) || 0));
  return clip ? ok(clip) : err(404, 'not_found');
};

/** Everything a nurse does in the room. */
export const act: Handler = async (req, caller, deps) => {
  if ((req.body?.length || 0) > MAX_VOICE_B64 + 4000) return err(413, 'too_large');
  const b = parse<Record<string, unknown>>(req) || {};
  let r = await memberRoom(deps, caller!, b.id);
  if (!isRoom(r)) return r;
  const s = await getSettings(deps.store);
  const sub = caller!.sub;
  const type = str(b.type, 20);
  r = await touch(deps, r, sub);
  if (r.status === 'ended' && type !== 'react') return err(410, 'room_gone');

  const say = async (ev: Record<string, unknown>, extra?: Record<string, unknown>) => ok({ seq: (await emit(deps, r.id, sub, ev, extra)).seq });

  switch (type) {
    case 'chat': {
      if (!s.chatEnabled) return err(503, 'chat_off');
      const busy = await limit(deps, caller!, 'chat', 20);
      if (busy) return busy;
      const text = str(b.text, 300);
      if (!text) return err(400, 'empty');
      const c = await checkText(deps, s, caller!, text, `room ${r.code}`);
      if (!c.ok) return err(422, c.code, { warning: c.warning, strikes: c.strikes, limit: c.limit, until: c.until });
      return say({ type: 'chat', text: c.text });
    }
    case 'quick': {
      const key = str(b.key, 20);
      if (!(key in QUICK)) return err(400, 'invalid');
      const busy = await limit(deps, caller!, 'chat', 30);
      if (busy) return busy;
      return say({ type: 'quick', key, text: QUICK[key] });
    }
    case 'react': {
      const emoji = str(b.emoji, 8);
      if (!EMOJI.includes(emoji)) return err(400, 'invalid');
      const busy = await limit(deps, caller!, 'react', 30);
      if (busy) return busy;
      return say({ type: 'react', emoji, ref: Number(b.ref) || 0 });
    }
    case 'voice': {
      if (!s.voiceEnabled || !s.chatEnabled) return err(503, 'voice_off');
      const st = standing(await modRecord(deps, sub), s);
      if (!st.ok) return err(403, st.code, st.until ? { until: st.until } : {});
      const busy = await limit(deps, caller!, 'voice', 8);
      if (busy) return busy;
      const audio = typeof b.audio === 'string' ? b.audio : '';
      const mime = str(b.mime, 60);
      const secs = Math.min(15, Math.max(0.3, Number(b.secs) || 0));
      if (!audio || audio.length > MAX_VOICE_B64 || !/^[A-Za-z0-9+/=]+$/.test(audio) || !/^audio\/(webm|mp4|ogg|aac|mpeg)/.test(mime)) return err(400, 'invalid', { detail: 'audio' });
      const ev = await emit(deps, r.id, sub, { type: 'voice', secs, mime }, { audio });
      await deps.store.putItem('ROOM#' + r.id, 'V#' + pad(ev.seq), { audio, mime, from: sub, at: Date.now() }, ROOM_TTL);
      return ok({ seq: ev.seq });
    }
    case 'help': {
      const kind = str(b.kind, 10) as (typeof HELP_KINDS)[number];
      if (!HELP_KINDS.includes(kind)) return err(400, 'invalid');
      const busy = await limit(deps, caller!, 'help', 12);
      if (busy) return busy;
      return say({ type: 'help', kind, bed: Math.max(0, Math.min(7, Number(b.bed) || 0)) });
    }
    case 'respond': return say({ type: 'respond', ref: Number(b.ref) || 0, bed: Math.max(0, Math.min(7, Number(b.bed) || 0)) });
    case 'bed': {
      // What any nurse may do at a bed: go in after report, take the patient on, discharge.
      const op = str(b.op, 12);
      if (!['assess', 'take', 'discharge'].includes(op)) return err(400, 'invalid');
      const busy = await limit(deps, caller!, 'bed', 60);
      if (busy) return busy;
      return say({ type: 'bed', op, bed: Math.max(0, Math.min(7, Number(b.bed) || 0)), n: Number(b.n) || 0 });
    }
    case 'resolve': return say({ type: 'resolve', ref: Number(b.ref) || 0 });
    case 'move': {
      const spot = str(b.spot, 12);
      if (!/^(home|station|bed:[0-7])$/.test(spot)) return err(400, 'invalid');
      const busy = await limit(deps, caller!, 'move', 90);
      if (busy) return busy;
      return say({ type: 'move', spot, run: b.run === true });
    }
    case 'suggest': {
      const busy = await limit(deps, caller!, 'suggest', 30);
      if (busy) return busy;
      const choice = JSON.stringify(b.choice ?? null);
      if (choice.length > 300) return err(400, 'invalid');
      return say({ type: 'suggest', bed: Math.max(0, Math.min(7, Number(b.bed) || 0)), sim: str(b.sim, 60), choice: JSON.parse(choice) });
    }
    case 'color': {
      const color = str(b.color, 10);
      if (!COLORS.includes(color)) return err(400, 'invalid');
      const next = await change(deps, r.id, (x) => {
        if (x.members.some((m) => !m.left && m.sub !== sub && m.color === color)) return err(409, 'color_taken');
        x.members.find((m) => m.sub === sub)!.color = color;
      });
      if (!isRoom(next)) return next;
      return say({ type: 'color', sub, color });
    }
    case 'dir': {
      // The director's decisions: only the host makes them.
      if (r.host !== sub) return err(403, 'not_host');
      const payload = b.dir;
      const text = JSON.stringify(payload ?? null);
      if (!payload || typeof payload !== 'object' || text.length > MAX_DIR_BYTES) return err(400, 'invalid');
      const busy = await limit(deps, caller!, 'dir', 300);
      if (busy) return busy;
      return say({ type: 'dir', dir: payload });
    }
    case 'start': {
      if (r.host !== sub) return err(403, 'not_host');
      const next = await change(deps, r.id, (x) => { if (x.status === 'lobby') { x.status = 'running'; x.startedAt = Date.now(); } });
      if (!isRoom(next)) return next;
      await log(deps.store, { level: 'info', kind: 'room', who: 'u:' + sub, msg: `Co-op shift ${r.code} started with ${next.members.filter((m) => !m.left).length} nurses`, data: { room: r.id } });
      return say({ type: 'start' });
    }
    case 'end': {
      if (r.host !== sub) return err(403, 'not_host');
      const next = await change(deps, r.id, (x) => { x.status = 'ended'; x.endedAt = Date.now(); });
      if (!isRoom(next)) return next;
      await deps.store.delItem('ROOMCODE#' + r.code, 'S');
      return say({ type: 'end', summary: b.summary && JSON.stringify(b.summary).length < 8000 ? b.summary : null });
    }
    case 'kick': {
      if (r.host !== sub) return err(403, 'not_host');
      const who = str(b.sub, 80);
      if (who === sub) return err(400, 'invalid');
      const next = await change(deps, r.id, (x) => {
        const m = x.members.find((y) => y.sub === who && !y.left);
        if (!m) return err(404, 'not_in_room');
        m.left = true;
        x.kicked.push(who);
      });
      if (!isRoom(next)) return next;
      return say({ type: 'kick', sub: who });
    }
    case 'report': {
      // A nurse reports another's message or voice clip: it goes to the moderation queue.
      const seq = Number(b.ref) || 0;
      const e = await deps.store.getItem<RoomEvent>('ROOM#' + r.id, 'E#' + pad(seq));
      if (!e || e.from === sub) return err(400, 'invalid');
      const busy = await limit(deps, caller!, 'report', 6);
      if (busy) return busy;
      const clip = e.type === 'voice' ? await deps.store.getItem<{ audio: string; mime: string }>('ROOM#' + r.id, 'V#' + pad(seq)) : null;
      const offender = r.members.find((m) => m.sub === e.from);
      const at = new Date().toISOString();
      await deps.store.putItem('REPORT', `${at}#${randomUUID().slice(0, 8)}`, {
        at, room: r.id, code: r.code, seq, type: e.type, text: e.text, clip, from: e.from, fromName: offender?.name, by: sub,
        byName: r.members.find((m) => m.sub === sub)?.name, reason: str(b.reason, 200), status: 'new',
      }, 30 * 86400);
      await log(deps.store, { level: 'warn', kind: 'moderation', who: 'u:' + sub, msg: `Report: ${e.type} from ${offender?.name || e.from} in ${r.code}`, data: { room: r.id, seq } });
      return ok({ reported: true });
    }
    case 'ping': {
      const fresh = await keepHost(deps, r);
      return ok({ host: fresh.host, lastSeq: await lastSeqOf(deps, r.id) });
    }
    default: return err(400, 'invalid', { detail: 'type' });
  }
};

// ── Live connections (WebSocket) ──

/** A nurse's app connected to the room's live feed. */
export async function connect(deps: Deps, connId: string, caller: Caller, roomId: string): Promise<boolean> {
  const r = await getRoom(deps, roomId);
  if (!r || r.status === 'ended' || !r.members.some((m) => m.sub === caller.sub && !m.left)) return false;
  await deps.store.putItem('ROOM#' + roomId, 'C#' + connId, { sub: caller.sub, at: Date.now() }, ROOM_TTL);
  await deps.store.putItem('CONN#' + connId, 'S', { room: roomId, sub: caller.sub }, ROOM_TTL);
  return true;
}

export async function disconnect(deps: Deps, connId: string) {
  const c = await deps.store.getItem<{ room: string; sub: string }>('CONN#' + connId, 'S');
  if (!c) return;
  await Promise.all([deps.store.delItem('ROOM#' + c.room, 'C#' + connId), deps.store.delItem('CONN#' + connId, 'S')]);
  const r = await getRoom(deps, c.room);
  if (r && r.status !== 'ended') {
    const still = (await deps.store.query<{ sub: string }>('ROOM#' + c.room, { prefix: 'C#' })).some((x) => x.data.sub === c.sub);
    if (!still) await broadcast(deps, c.room, { kind: 'presence', sub: c.sub, online: false });
  }
}

/** Tells the others a nurse's app is connected (sent once the connection is open). */
export async function announce(deps: Deps, roomId: string, sub: string) {
  await broadcast(deps, roomId, { kind: 'presence', sub, online: true });
}

// ── Dashboard ──

export const adminList: Handler = async (_req, _caller, deps) => {
  const rows = await deps.store.query<Record<string, unknown>>('ROOMS');
  return ok({ rooms: rows.map((x) => x.data).sort((a, b) => Number(b.createdAt) - Number(a.createdAt)) });
};

export const adminRoom: Handler = async (req, caller, deps, id) => {
  const b = parse<{ close?: boolean; say?: string }>(req) || {};
  const r = await getRoom(deps, id);
  if (!r) return err(404, 'room_gone');
  if (b.say) {
    await emit(deps, id, 'admin', { type: 'admin', text: str(b.say, 200) });
  }
  if (b.close) {
    const next = await change(deps, id, (x) => { x.status = 'ended'; x.endedAt = Date.now(); });
    if (!isRoom(next)) return next;
    await deps.store.delItem('ROOMCODE#' + r.code, 'S');
    await emit(deps, id, 'admin', { type: 'end', by: 'admin' });
  }
  await log(deps.store, { level: 'info', kind: 'audit', who: 'u:' + caller!.sub, msg: `${caller!.username} ${b.close ? 'closed' : 'messaged'} co-op room ${r.code}`, data: { room: id, say: b.say } });
  return ok({ done: true });
};

export const adminEvents: Handler = async (req, _caller, deps) => {
  const id = str(req.query.id, 60);
  const rows = await deps.store.query<RoomEvent>('ROOM#' + id, { prefix: 'E#', desc: true, limit: 300 });
  const r = await getRoom(deps, id);
  return ok({ room: r, events: rows.map((x) => x.data).filter((e) => e.type !== 'move') });
};
