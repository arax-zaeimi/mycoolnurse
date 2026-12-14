// A co-op shift's connection to the server.
//
// Actions go out as ordinary requests (POST /room/act). Events come back in order: live over
// a WebSocket when it can connect, otherwise by polling. Each event has a sequence number, so
// a gap (a dropped message, a reconnect, a phone that slept) is filled from the server's log
// before anything later is shown. Joining late replays the whole log.
import { api, config, authHeader, ApiError } from './api';

export interface Member { sub: string; name: string; initials: string; color: string; online: boolean }
export interface RoomView {
  id: string; code: string; unit: string; level: number; status: 'lobby' | 'running' | 'ended'; host: string; max: number; lastSeq: number;
  createdAt: number; startedAt?: number; members: Member[];
}
export interface RoomEvent { seq: number; at: number; from: string; type: string; [k: string]: unknown }
export type LinkState = 'live' | 'polling' | 'offline';

/** What a refused chat message (or a mute or ban) comes back with. */
export class RoomError extends Error {
  constructor(public code: string, public warning = '', public until?: string) { super(code); }
}

const call = async <T>(path: string, init?: { method?: string; body?: unknown }) => {
  try { return await api<T>(path, { ...init, timeout: 15000 }); } catch (e) {
    if (e instanceof ApiError) throw new RoomError(e.code, String(e.body.warning || ''), e.body.until as string | undefined);
    throw e;
  }
};

export const createRoom = (o: { unit: string; name: string; level: number }) => call<RoomView>('/room/create', { method: 'POST', body: o });
export const joinRoom = (code: string, name: string) => call<RoomView>('/room/join', { method: 'POST', body: { code, name } });
export const roomState = (id: string) => call<RoomView>(`/room/state?id=${encodeURIComponent(id)}`);

export const ROOM_ERRORS: Record<string, string> = {
  sign_in: 'Sign in (Settings) to play co-op shifts with friends.',
  no_room: 'No shift with that code. Check the letters and try again.',
  room_full: 'That shift is full.',
  room_gone: 'That shift has ended.',
  kicked: 'The host removed you from that shift.',
  coop_off: 'Co-op shifts are switched off right now.',
  rooms_full: 'Too many shifts are running right now. Try again in a little while.',
  maintenance: 'MyCoolNurse is under maintenance. Back soon!',
  banned: 'You\'re banned from chat and co-op shifts for breaking the community rules.',
  muted: 'Your chat is paused for a little while after a warning.',
  rate_limited: 'Whoa, slow down a little!',
  chat_off: 'Chat is switched off right now.',
  voice_off: 'Voice messages are switched off right now.',
  not_host: 'Only the charge nurse (host) can do that.',
  network: 'No connection to the server.',
  offline: 'You\'re offline.',
};
export const roomError = (e: unknown) => (e instanceof RoomError ? e.warning || ROOM_ERRORS[e.code] || e.code : e instanceof ApiError ? ROOM_ERRORS[e.code] || e.code : 'Something went wrong.');

export class RoomLink {
  room: RoomView;
  /** The last event applied, in order. */
  seq = 0;
  state: LinkState = 'offline';
  private ws: WebSocket | null = null;
  private pending = new Map<number, RoomEvent>();
  private fetching = false;
  private closed = false;
  private pollTimer = 0;
  private pingTimer = 0;
  private retry = 0;
  private listeners = new Set<(e: RoomEvent, replay: boolean) => void>();
  private presence = new Set<(sub: string, online: boolean) => void>();
  private states = new Set<(s: LinkState) => void>();
  /** Events that arrive with an attachment the log doesn't keep (a voice clip's audio). */
  private extras = new Map<number, Record<string, unknown>>();

  constructor(room: RoomView, public me: string) { this.room = room; }

  get isHost() { return this.room.host === this.me; }
  member(sub: string) { return this.room.members.find((m) => m.sub === sub); }

  onEvent(f: (e: RoomEvent, replay: boolean) => void) { this.listeners.add(f); return () => this.listeners.delete(f); }
  onPresence(f: (sub: string, online: boolean) => void) { this.presence.add(f); return () => this.presence.delete(f); }
  onState(f: (s: LinkState) => void) { this.states.add(f); return () => this.states.delete(f); }

  /** Catches up on the log (all of it when joining), then goes live. */
  async start() {
    await this.catchUp(true);
    void this.connect();
    // A request every 20 s: keeps this nurse "here", and lets the server pass the director on if the host vanished.
    this.pingTimer = window.setInterval(() => { if (!document.hidden) void this.act('ping').catch(() => {}); }, 20_000);
    document.addEventListener('visibilitychange', this.onVisible);
  }

  private onVisible = () => {
    // A phone back from sleep: its socket may be dead without knowing it.
    if (!document.hidden && !this.closed) { void this.catchUp(); if (!this.ws || this.ws.readyState !== WebSocket.OPEN) void this.connect(); }
  };

  private setState(s: LinkState) {
    if (this.state === s) return;
    this.state = s;
    for (const f of this.states) f(s);
  }

  private async connect() {
    const c = await config();
    const auth = await authHeader();
    if (!c?.wsUrl || !auth || this.closed) { this.startPolling(); return; }
    try {
      const ws = new WebSocket(`${c.wsUrl}?${new URLSearchParams({ room: this.room.id, auth })}`);
      this.ws = ws;
      const giveUp = window.setTimeout(() => { if (ws.readyState !== WebSocket.OPEN) this.startPolling(); }, 4000);
      ws.onopen = () => {
        clearTimeout(giveUp);
        this.retry = 0;
        this.setState('live');
        this.stopPolling(true);
        ws.send(JSON.stringify({ action: 'hello' }));
        void this.catchUp();
      };
      ws.onmessage = (m) => this.onMessage(String(m.data));
      ws.onclose = () => {
        clearTimeout(giveUp);
        if (this.ws !== ws || this.closed) return;
        this.ws = null;
        this.startPolling();
        // Reconnect with back-off (API Gateway also closes idle sockets after 10 minutes, and all after 2 hours).
        const wait = Math.min(15000, 1000 * 2 ** this.retry++);
        window.setTimeout(() => { if (!this.closed && !this.ws) void this.connect(); }, wait);
      };
      ws.onerror = () => { /* onclose follows */ };
    } catch { this.startPolling(); }
  }

  private onMessage(raw: string) {
    let m: { kind: string; e?: RoomEvent; sub?: string; online?: boolean };
    try { m = JSON.parse(raw); } catch { return; }
    if (m.kind === 'presence' && m.sub) {
      const mem = this.member(m.sub);
      if (mem) mem.online = !!m.online;
      for (const f of this.presence) f(m.sub, !!m.online);
    }
    if (m.kind === 'ev' && m.e) this.take([m.e], false);
  }

  private startPolling() {
    this.setState(navigator.onLine ? 'polling' : 'offline');
    if (this.pollTimer) return;
    const tick = async () => {
      if (this.closed) return;
      await this.catchUp().catch(() => this.setState('offline'));
      if (this.state !== 'live') this.setState(navigator.onLine ? 'polling' : 'offline');
      this.pollTimer = window.setTimeout(tick, document.hidden ? 5000 : 1500);
    };
    this.pollTimer = window.setTimeout(tick, 300);
  }

  private stopPolling(live: boolean) {
    clearTimeout(this.pollTimer);
    this.pollTimer = 0;
    // Even when live, a slow safety net catches anything a push missed.
    if (live) {
      const safety = async () => {
        if (this.closed || this.state !== 'live') return;
        await this.catchUp().catch(() => {});
        this.pollTimer = window.setTimeout(safety, 20_000);
      };
      this.pollTimer = window.setTimeout(safety, 20_000);
    }
  }

  /** Fetches everything after the last applied event. */
  async catchUp(first = false) {
    if (this.fetching) return;
    this.fetching = true;
    try {
      const r = await call<{ events: RoomEvent[]; host: string; status: RoomView['status'] }>(`/room/events?id=${encodeURIComponent(this.room.id)}&after=${this.seq}`);
      this.room.host = r.host;
      this.take(r.events, first);
    } finally { this.fetching = false; }
  }

  /** Applies events strictly in order; holds later ones until the gap is filled. */
  private take(list: RoomEvent[], replay: boolean) {
    for (const e of list) {
      if (e.seq <= this.seq) continue;
      if (e.type === 'voice' && e.audio) this.extras.set(e.seq, { audio: e.audio });
      this.pending.set(e.seq, e);
    }
    let applied = false;
    while (this.pending.has(this.seq + 1)) {
      const e = this.pending.get(this.seq + 1)!;
      this.pending.delete(this.seq + 1);
      this.seq = e.seq;
      this.apply(e);
      for (const f of this.listeners) { try { f(e, replay); } catch (x) { console.error('room event', e.type, x); } }
      applied = true;
    }
    // Something is missing in between: fetch it.
    if (this.pending.size && !applied) void this.catchUp();
  }

  /** Keeps the member list current from the events themselves. */
  private apply(e: RoomEvent) {
    const r = this.room;
    if (e.type === 'join') {
      const m = { sub: String(e.sub), name: String(e.name), initials: String(e.initials), color: String(e.color), online: true };
      const i = r.members.findIndex((x) => x.sub === m.sub);
      if (i >= 0) r.members[i] = { ...r.members[i], ...m }; else r.members.push(m);
    }
    if (e.type === 'leave' || e.type === 'kick') r.members = r.members.filter((m) => m.sub !== e.sub);
    if (e.type === 'host') r.host = String(e.sub);
    if (e.type === 'color') { const m = this.member(String(e.sub)); if (m) m.color = String(e.color); }
    if (e.type === 'start') r.status = 'running';
    if (e.type === 'end') r.status = 'ended';
  }

  /** The audio of a voice message: from the live push if it came that way, else from the server. */
  async clip(seq: number): Promise<{ audio: string; mime: string } | null> {
    const x = this.extras.get(seq);
    if (x?.audio) return { audio: String(x.audio), mime: '' };
    try { return await call<{ audio: string; mime: string }>(`/room/voice?id=${encodeURIComponent(this.room.id)}&clip=${seq}`); } catch { return null; }
  }

  act<T = { seq: number }>(type: string, body: Record<string, unknown> = {}) {
    return call<T>('/room/act', { method: 'POST', body: { id: this.room.id, type, ...body } });
  }

  async leave() {
    try { await call('/room/leave', { method: 'POST', body: { id: this.room.id } }); } catch { /* gone anyway */ }
    this.close();
  }

  close() {
    this.closed = true;
    clearTimeout(this.pollTimer);
    clearInterval(this.pingTimer);
    document.removeEventListener('visibilitychange', this.onVisible);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
    this.listeners.clear();
  }
}

/** The invite link for a room code: opens the app straight into the join screen. */
export const inviteUrl = (code: string) => `${location.origin}${location.pathname}#join=${code}`;
