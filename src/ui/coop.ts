// Co-op shifts. There is one Start Shift: after picking a unit, the nurse plays solo or taps
// "Invite nurses", which opens a room (hostShift). Friends join with the invite link or a code
// (the join screen below), wait in the lobby while they pick their scrub colours, then the charge
// nurse (host) starts the shift and everyone goes into the same unit.
import { go } from './router';
import { openStep } from './nav';
import { el, $, actions } from './dom';
import { esc } from './html';
import { setScene } from '../engine/gfx';
import { icon } from './icons';
import { DEPTS, DEPT } from '../data/departments';
import { save, persist } from '../core/store';
import { sfx, buzz } from '../core/fx';
import { config, me, signIn } from '../net/api';
import { appStatus } from '../net/status';
import { createRoom, joinRoom, roomError, RoomLink, type RoomView, type RoomEvent } from '../net/room';
import { runWard } from './ward';
import { shareInvite } from './invite';

/** The scrub colours the server accepts (server/src/routes/rooms.ts COLORS). */
const COLORS: [string, string][] = [
  ['#19b5a5', 'Teal'], ['#3b6fe0', 'Royal blue'], ['#c2367a', 'Berry'],
  ['#7a4fd6', 'Purple'], ['#e8792b', 'Orange'], ['#3aa655', 'Green'],
];

const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

// ─────────────────────── WHO CAN PLAY CO-OP ───────────────────────
export interface Blocker { msg: string; signIn?: boolean }

/** Why co-op can't run right now, or null when it can. */
export async function coopBlocker(): Promise<Blocker | null> {
  const [c, st] = await Promise.all([config(), appStatus()]);
  if (!c) return { msg: 'Co-op shifts need the MyCoolNurse server, and this copy of the app runs offline.' };
  if (!me()) return { msg: 'Sign in to invite nurses or join their shifts. Your teammates see your first name only.', signIn: true };
  if (st?.maintenance) return { msg: 'MyCoolNurse is under maintenance. Back soon!' };
  if (st && !st.coop) return { msg: 'Co-op shifts are switched off right now. Try again later.' };
  return null;
}

// ─────────────────────── HOST ───────────────────────
/** Opens a co-op room on this unit and goes to its lobby. Returns why it couldn't, if it couldn't. */
export async function hostShift(unit: string, back: () => void): Promise<Blocker | null> {
  const b = await coopBlocker();
  if (b) return b;
  try { lobby(await createRoom({ unit, name: save.name || 'Nurse', level: save.simLevel || 2.2 }), back); return null; } catch (e) { return { msg: roomError(e) }; }
}

// ─────────────────────── JOIN ───────────────────────
/** The join screen: type a friend's shift code. `code` comes from an invite link. */
export function coop(back: () => void, code = '') {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen calm coop-entry">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">${icon('left')}</button><h2>Join a shift</h2><span></span></header>
      <div class="scroll coop-body" data-body><div class="coop-wait"><span class="spin"></span></div></div>
    </section>`);
    root.appendChild(view);
    const body = $(view, '[data-body]');
    let busy = false;

    const blocked = (msg: string, signInBtn = false) => {
      body.innerHTML = `<div class="coop-blocked card">
        <div class="intro-badge" style="--c:#8f7bff">👥</div>
        <p>${esc(msg)}</p>
        ${signInBtn ? '<button class="btn violet big wide" data-a="in">Sign in or create account</button>' : ''}
      </div>`;
    };

    const draw = () => {
      body.innerHTML = `
      <p class="sub-lead">Cover a unit together, like a real shift: more beds, surprises, and teammates to call when things go wrong. 👩‍⚕️👨‍⚕️</p>
      <div class="coop-card join">
        <h3>🎟️ Your friend's shift code</h3>
        <div class="code-row">
          <input class="code-in" data-code maxlength="8" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" value="${esc(code)}" aria-label="Shift code" />
          <button class="btn teal" data-a="join">Join</button>
        </div>
        <p class="coop-err" data-err hidden></p>
      </div>
      <p class="hint">Want to run your own? Tap <b>Start a shift</b>, pick a unit, then <b>Invite nurses</b>.</p>`;
      const input = $<HTMLInputElement>(body, '[data-code]');
      input.addEventListener('input', () => { input.value = cleanCode(input.value); });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') $(body, '[data-a="join"]').click(); });
      if (code) $(body, '[data-a="join"]').click();
    };

    const fail = (e: unknown) => {
      busy = false;
      sfx.wrong();
      const box = body.querySelector<HTMLElement>('[data-err]');
      if (box) { box.textContent = roomError(e); box.hidden = false; } else blocked(roomError(e));
    };

    actions(view, {
      back,
      // Signing in reloads the page: remember the invite so it opens again afterwards.
      in: () => { if (code) sessionStorage.setItem('mcn.join', code); signIn(); },
      join: async () => {
        if (busy) return;
        const c = cleanCode($<HTMLInputElement>(body, '[data-code]').value);
        if (c.length < 4) { fail(new Error('')); $(body, '[data-err]').textContent = 'Type the code your friend sent you.'; return; }
        busy = true;
        try { lobby(await joinRoom(c, save.name || 'Nurse'), back); } catch (e) { fail(e); }
      },
    });

    void coopBlocker().then((b) => (b ? blocked(b.msg, b.signIn) : draw()));
  });
}

// ─────────────────────── LOBBY ───────────────────────
function lobby(room: RoomView, back: () => void) {
  const sub = me()!.sub;
  if (room.status === 'running') return enter(room, sub, back);
  openStep(() => go((root) => {
    setScene(null);
    const link = new RoomLink(room, sub);
    const dept = DEPT[room.unit];
    const view = el(`
    <section class="screen calm coop-lobby" style="--dept:${dept?.color || '#2ee6c5'};--dept-d:${dept?.dark || '#13807a'}">
      <header class="subbar"><button class="icon-btn" data-a="leave" aria-label="Leave">${icon('left')}</button><h2>${dept ? `${dept.emoji} ${esc(dept.name)}` : 'Co-op shift'}</h2><span class="link-dot" data-link title="Connection"></span></header>
      <div class="scroll coop-body">
        <div class="lobby-code">
          <small>Shift code</small>
          <b data-a="copy" title="Copy">${esc(room.code)}</b>
          <button class="btn sun wide" data-a="invite">📨 Invite friends</button>
        </div>
        <div class="coop-card">
          <h3>On this shift <span class="count-pill" data-count></span></h3>
          <ul class="lobby-team" data-team></ul>
        </div>
        <div class="coop-card">
          <h3>Your scrubs</h3>
          <div class="scrubs" data-scrubs></div>
        </div>
        <div class="lobby-chat" data-chat aria-live="polite"></div>
        <div class="lobby-foot" data-foot></div>
      </div>
      <div class="ward-toasts" data-toasts></div>
    </section>`);
    root.appendChild(view);
    const toastBox = $(view, '[data-toasts]');
    const toast = (m: string) => {
      const t = el(`<div class="ward-toast">${esc(m)}</div>`);
      toastBox.appendChild(t);
      setTimeout(() => t.remove(), 3600);
    };
    const chat = $(view, '[data-chat]');
    let entered = false, gone = false;

    const draw = () => {
      const r = link.room;
      const mine = link.member(sub);
      $(view, '[data-count]').textContent = `${r.members.length}/${r.max}`;
      $(view, '[data-team]').innerHTML = r.members.map((m) => `<li style="--mc:${m.color}">
          <span class="mk">${esc(m.initials)}</span><b>${esc(m.name)}${m.sub === sub ? ' <small>(you)</small>' : ''}</b>
          ${m.sub === r.host ? '<em>👑 charge</em>' : ''}${link.isHost && m.sub !== sub ? `<button class="mini" data-a="kick" data-sub="${esc(m.sub)}" aria-label="Remove ${esc(m.name)}">✕</button>` : ''}
        </li>`).join('') + Array.from({ length: Math.max(0, r.max - r.members.length) }, () => '<li class="empty"><span class="mk">?</span><b>Waiting for a friend…</b></li>').join('');
      const taken = new Set(r.members.filter((m) => m.sub !== sub).map((m) => m.color));
      $(view, '[data-scrubs]').innerHTML = COLORS.map(([c, n]) => `<button class="scrub${mine?.color === c ? ' on' : ''}" data-a="color" data-c="${c}" style="--sc:${c}" ${taken.has(c) ? 'disabled' : ''} aria-label="${n}${taken.has(c) ? ' (taken)' : ''}"><i></i></button>`).join('');
      $(view, '[data-foot]').innerHTML = link.isHost
        ? `<button class="btn big teal wide" data-a="start">▶ Start the shift${r.members.length < 2 ? ' (friends can join later)' : ''}</button>`
        : `<p class="hint"><span class="spin sm"></span> Waiting for the charge nurse to start the shift…</p>`;
    };
    const line = (who: string, text: string, color = '#888') => {
      chat.appendChild(el(`<p><b style="color:${color}">${esc(who)}</b> ${esc(text)}</p>`));
      while (chat.children.length > 6) chat.firstElementChild!.remove();
    };

    const onEvent = (e: RoomEvent, replay: boolean) => {
      const m = link.member(e.from);
      if (e.type === 'join' && !replay && e.sub !== sub) { sfx.join(); buzz(15); line('✚', `${String(e.name)} joined the shift!`, String(e.color)); }
      if (e.type === 'leave' && !replay) line('👋', 'A nurse left the lobby.');
      if (e.type === 'kick' && e.sub === sub) { gone = true; link.close(); return void back(); }
      if ((e.type === 'chat' || e.type === 'quick') && m) line(m.name, String(e.text || ''), m.color);
      if (e.type === 'start') { entered = true; link.close(); return void enter(link.room, sub, back); }
      if (e.type === 'end') { gone = true; link.close(); return void back(); }
      draw();
    };
    link.onEvent(onEvent);
    link.onPresence(() => draw());
    link.onState((s) => { const d = view.querySelector<HTMLElement>('[data-link]'); if (d) { d.className = `link-dot ${s}`; d.title = s; } });
    draw();
    void link.start().catch(() => toast('Couldn\'t reach the shift. Check your connection.'));

    actions(view, {
      leave: async () => { gone = true; link.close(); await new RoomLink(link.room, sub).leave(); back(); },
      invite: () => void shareInvite(room.code, toast),
      copy: () => { void navigator.clipboard?.writeText(room.code).then(() => toast('Code copied')); },
      color: async (t) => {
        const c = t.dataset.c!;
        const m = link.member(sub);
        if (!m || m.color === c) return;
        try { await link.act('color', { color: c }); } catch (e) { toast(roomError(e)); }
      },
      kick: async (t) => { try { await link.act('kick', { sub: t.dataset.sub }); } catch (e) { toast(roomError(e)); } },
      start: async (t) => {
        t.setAttribute('disabled', '');
        try { await link.act('start'); sfx.levelup(); } catch (e) { t.removeAttribute('disabled'); toast(roomError(e)); }
      },
    });

    return () => {
      if (entered) return;
      link.close();
      // Left with the back gesture: tell the others.
      if (!gone) void new RoomLink(link.room, sub).leave();
    };
  }));
}

/** Into the unit: a fresh link replays the whole log, so the ward sees everything from the start. */
function enter(room: RoomView, sub: string, back: () => void) {
  const dept = DEPT[room.unit] || DEPTS[0];
  save.simLevel ||= room.level;
  persist();
  go((root) => runWard(root, { dept, link: new RoomLink(room, sub), onExit: back }));
}
