// The co-op layer over the ward: who's on the shift and where, the chat (typed, one-tap and
// walkie-talkie voice), speech bubbles over the nurse who spoke, and calls for help that the
// others can answer by running over.
import { el, $, actions } from './dom';
import { esc } from './html';
import { sfx, buzz, playClip } from '../core/fx';
import { tickers } from '../engine/gfx';
import type { WardScene } from '../engine/wardScene';
import { RoomError, roomError, type RoomLink, type RoomEvent, type LinkState } from '../net/room';

export interface HudHooks {
  /** Send my nurse to this bed (running for a code). */
  goTo: (bed: number, run: boolean) => void;
  bedName: (bed: number) => string;
  /** Short status lines, as toasts in the ward. */
  toast: (msg: string) => void;
}

const QUICK: [string, string][] = [
  ['omw', '🏃 On my way'], ['help', '🙋 Need a hand'], ['thanks', '🙌 Thanks'], ['gotit', '👍 Got it'],
  ['cover', '☕ Cover me?'], ['covering', '💪 I\'ve got them'], ['busy', '😵 Swamped'], ['nice', '🎯 Nice catch'],
  ['brb', '⏱️ Back in a sec'], ['done', '✅ All settled'], ['coffee', '☕ Coffee after?'],
];
const HELP_TEXT = {
  hand: (who: string, bed: string) => `🙋 <b>${who}</b> needs a hand at <b>${bed}</b>`,
  code: (who: string, bed: string) => `🚨 <b>CODE BLUE · ${bed}</b><br><small>${who} is calling everyone</small>`,
  cover: (who: string) => `☕ <b>${who}</b> asks: can someone cover their patients?`,
} as const;
const MAX_VOICE_S = 15;

interface Say { el: HTMLElement; who: string; until: number }

export class CoopHud {
  private team: HTMLElement;
  private drawer: HTMLElement;
  private log: HTMLElement;
  private fab: HTMLElement;
  private bubbles: HTMLElement;
  private banners: HTMLElement;
  private says: Say[] = [];
  private unread = 0;
  private open = false;
  private where = new Map<string, string>();
  private stops: (() => void)[] = [];
  private rec: { mr: MediaRecorder; chunks: Blob[]; t0: number; timer: number; mime: string } | null = null;
  private helpEls = new Map<number, HTMLElement>();

  constructor(private view: HTMLElement, private link: RoomLink, private scene: WardScene, private hooks: HudHooks) {
    this.team = el('<div class="coop-team" aria-label="Your team"></div>');
    this.bubbles = el('<div class="coop-says" aria-hidden="true"></div>');
    this.banners = el('<div class="coop-banners" aria-live="assertive"></div>');
    this.fab = el(`<div class="coop-fab">
      <button class="cf-chat" data-a="chat" aria-label="Team chat">💬<i data-unread hidden>0</i></button>
      <button class="cf-ptt" data-a="ptt" aria-label="Hold to talk">🎙️</button>
    </div>`);
    this.drawer = el(`<div class="coop-drawer" hidden role="dialog" aria-label="Team chat">
      <header><b>Team chat</b><span class="cd-state" data-state></span><button class="icon-btn" data-a="close" aria-label="Close chat">✕</button></header>
      <div class="cd-log" data-log></div>
      <div class="cd-warn" data-warn hidden></div>
      <div class="cd-quick">${QUICK.map(([k, l]) => `<button class="chip" data-a="quick" data-k="${k}">${l}</button>`).join('')}</div>
      <form class="cd-say"><input maxlength="300" placeholder="Message your team…" enterkeyhint="send" autocomplete="off" /><button class="btn teal small" type="submit">Send</button></form>
    </div>`);
    view.append(this.team, this.bubbles, this.banners, this.fab, this.drawer);
    this.log = $(this.drawer, '[data-log]');

    actions(this.fab, { chat: () => this.toggle(true) });
    actions(this.drawer, {
      close: () => this.toggle(false),
      quick: (b) => this.send('quick', { key: b.dataset.k }),
      report: (b) => this.report(Number(b.dataset.seq)),
      play: (b) => this.play(Number(b.dataset.seq), String(b.dataset.from)),
    });
    $(this.drawer, 'form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $<HTMLInputElement>(this.drawer, 'input');
      const text = inp.value.trim();
      if (!text) return;
      inp.value = '';
      void this.send('chat', { text }, () => { inp.value = text; });
    });
    actions(this.banners, {
      respond: (b) => this.respond(Number(b.dataset.seq), Number(b.dataset.bed), b.dataset.kind!),
      dismiss: (b) => b.closest('.coop-banner')?.remove(),
    });
    this.wirePtt($(this.fab, '.cf-ptt'));

    this.stops.push(link.onEvent((e, replay) => this.onEvent(e, replay)));
    this.stops.push(link.onPresence(() => this.drawTeam()));
    this.stops.push(link.onState((s) => this.drawState(s)));
    this.drawState(link.state);
    this.drawTeam();
    tickers.add(this.tick);
  }

  // ── Team strip ──

  drawTeam() {
    const r = this.link.room;
    this.team.innerHTML = r.members.map((m) => `<div class="ct-m${m.sub === this.link.me ? ' me' : ''}${m.online ? '' : ' off'}" style="--c:${m.color}" title="${esc(m.name)}">
      <span class="ct-av">${esc(m.initials)}${m.sub === r.host ? '<em title="Charge nurse">👑</em>' : ''}</span>
      <small>${esc(m.sub === this.link.me ? 'You' : m.name.split(' ')[0])}<i>${esc(this.where.get(m.sub) || '')}</i></small></div>`).join('')
      + `<span class="ct-link" data-link></span>`;
    this.drawState(this.link.state);
  }

  private drawState(s: LinkState) {
    const label = { live: '● Live', polling: '◐ Syncing', offline: '○ Offline' }[s];
    const a = this.team.querySelector('[data-link]');
    if (a) { a.textContent = label; a.className = `ct-link ${s}`; }
    const b = this.drawer.querySelector('[data-state]');
    if (b) b.textContent = label;
  }

  /** Where a teammate is, for the strip ("Bed 2", "Station"). */
  setWhere(sub: string, label: string) { this.where.set(sub, label); this.drawTeam(); }

  // ── Chat ──

  private toggle(open: boolean) {
    this.open = open;
    this.drawer.hidden = !open;
    if (open) {
      this.unread = 0;
      this.drawUnread();
      this.log.scrollTop = this.log.scrollHeight;
      // On a phone the keyboard would cover the ward anyway; on a computer, go straight to typing.
      if (matchMedia('(pointer: fine)').matches) $<HTMLInputElement>(this.drawer, 'input').focus();
    }
  }

  private drawUnread() {
    const u = $(this.fab, '[data-unread]');
    u.hidden = !this.unread;
    u.textContent = String(Math.min(99, this.unread));
  }

  private async send(type: string, body: Record<string, unknown>, undo?: () => void) {
    try {
      await this.link.act(type, body);
      $(this.drawer, '[data-warn]').hidden = true;
    } catch (e) {
      undo?.();
      const w = $(this.drawer, '[data-warn]');
      w.hidden = false;
      w.textContent = roomError(e);
      if (e instanceof RoomError && (e.code === 'refused' || e.code === 'banned' || e.code === 'muted')) {
        undo = undefined;
        $<HTMLInputElement>(this.drawer, 'input').value = '';
        sfx.wrong();
        buzz([60, 40, 60]);
        if (e.code === 'banned') this.lockChat('You can\'t chat: banned for breaking the community rules.');
      }
    }
  }

  private lockChat(why: string) {
    const inp = $<HTMLInputElement>(this.drawer, 'input');
    inp.disabled = true;
    inp.placeholder = why;
    this.drawer.querySelectorAll<HTMLButtonElement>('.cd-quick button, .cd-say button').forEach((b) => { b.disabled = true; });
    $<HTMLButtonElement>(this.fab, '.cf-ptt').disabled = true;
  }

  private async report(seq: number) {
    if (!confirm('Report this message to the moderators?')) return;
    try { await this.link.act('report', { ref: seq }); this.hooks.toast('Thanks. A moderator will look at it.'); }
    catch (e) { this.hooks.toast(roomError(e)); }
  }

  private line(e: RoomEvent, html: string, cls = '') {
    const m = this.link.member(e.from);
    const mine = e.from === this.link.me;
    const row = el(`<div class="cd-msg ${cls}${mine ? ' mine' : ''}" style="--c:${m?.color || '#888'}">
      <span class="ct-av sm">${esc(m?.initials || '··')}</span>
      <div><b>${esc(mine ? 'You' : m?.name || 'Nurse')}</b>${html}</div>
      ${!mine && (e.type === 'chat' || e.type === 'voice') ? `<button class="cd-rep" data-a="report" data-seq="${e.seq}" aria-label="Report this message">⚑</button>` : ''}
    </div>`);
    this.addRow(row);
  }

  private system(html: string) { this.addRow(el(`<div class="cd-sys">${html}</div>`)); }

  private addRow(row: HTMLElement) {
    const stick = this.log.scrollTop + this.log.clientHeight >= this.log.scrollHeight - 30;
    this.log.appendChild(row);
    while (this.log.children.length > 200) this.log.firstElementChild!.remove();
    if (stick) this.log.scrollTop = this.log.scrollHeight;
  }

  // ── Speech bubbles over the nurse who spoke ──

  private say(sub: string, html: string, ms = 4500) {
    const who = sub === this.link.me ? 'me' : sub;
    // One bubble per nurse: a new line replaces the old.
    this.says = this.says.filter((s) => { if (s.who === who) { s.el.remove(); return false; } return true; });
    const m = this.link.member(sub);
    const b = el(`<div class="coop-say" style="--c:${m?.color || '#fff'}">${html}</div>`);
    this.bubbles.appendChild(b);
    this.says.push({ el: b, who, until: performance.now() + ms });
  }

  private tick = () => {
    const now = performance.now();
    this.says = this.says.filter((s) => {
      if (now > s.until) { s.el.remove(); return false; }
      const a = this.scene.nurseAnchor(s.who);
      if (!a || !a.visible) { s.el.style.opacity = '0'; return true; }
      s.el.style.opacity = '1';
      const half = s.el.offsetWidth / 2 + 6;
      const x = Math.min(Math.max(a.x, half), this.view.clientWidth - half);
      s.el.style.transform = `translate(${x}px, ${Math.max(a.y, 90)}px) translate(-50%, -100%)`;
      return true;
    });
  };

  // ── Walkie-talkie ──

  private wirePtt(btn: HTMLElement) {
    const start = (ev: PointerEvent) => { ev.preventDefault(); btn.setPointerCapture?.(ev.pointerId); void this.startRec(btn); };
    const stop = () => this.stopRec(btn);
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private async startRec(btn: HTMLElement) {
    if (this.rec) return;
    if (typeof MediaRecorder === 'undefined') { this.hooks.toast('Voice messages need a newer browser.'); return; }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { this.hooks.toast('🎙️ Allow the microphone to send voice messages.'); return; }
    // AAC in MP4 plays everywhere (iPhone too); Chrome and Edge fall back to Opus in WebM.
    const mime = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const mr = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 24000 });
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.start(250);
    sfx.radio();
    buzz(15);
    btn.classList.add('rec');
    const t0 = performance.now();
    const timer = window.setTimeout(() => this.stopRec(btn), MAX_VOICE_S * 1000);
    this.rec = { mr, chunks, t0, timer, mime: mr.mimeType || mime || 'audio/webm' };
  }

  private stopRec(btn: HTMLElement) {
    const r = this.rec;
    if (!r) return;
    this.rec = null;
    clearTimeout(r.timer);
    btn.classList.remove('rec');
    const secs = (performance.now() - r.t0) / 1000;
    r.mr.onstop = async () => {
      r.mr.stream.getTracks().forEach((t) => t.stop());
      if (secs < 0.5) { this.hooks.toast('🎙️ Hold the button while you talk.'); return; }
      const blob = new Blob(r.chunks, { type: r.mime });
      const b64 = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(blob); });
      sfx.radio();
      try { await this.link.act('voice', { audio: b64, mime: r.mime.split(';')[0], secs }); }
      catch (e) { this.hooks.toast(roomError(e)); }
    };
    r.mr.stop();
  }

  private async play(seq: number, from: string) {
    const c = await this.link.clip(seq);
    if (!c) return;
    this.say(from, '🔊 <span class="vu"><i></i><i></i><i></i><i></i></span>', 6000);
    sfx.radio();
    await playClip(c.audio, c.mime);
  }

  // ── Calls for help ──

  private banner(e: RoomEvent, who: string) {
    const kind = String(e.kind) as keyof typeof HELP_TEXT;
    const bed = Number(e.bed) || 0;
    const text = kind === 'cover' ? HELP_TEXT.cover(esc(who)) : HELP_TEXT[kind](esc(who), esc(this.hooks.bedName(bed)));
    const b = el(`<div class="coop-banner ${kind}" style="--c:${this.link.member(e.from)?.color || '#fff'}">
      <p>${text}</p><div class="row"><button class="btn ${kind === 'code' ? 'coral' : 'teal'} small" data-a="respond" data-seq="${e.seq}" data-bed="${bed}" data-kind="${kind}">${kind === 'cover' ? '💪 I\'ve got them' : kind === 'code' ? '🏃 Running!' : '🏃 On my way'}</button><button class="btn small" data-a="dismiss">✕</button></div>
      <small data-who></small></div>`);
    this.banners.prepend(b);
    this.helpEls.set(e.seq, b);
    while (this.banners.children.length > 3) this.banners.lastElementChild!.remove();
    setTimeout(() => { b.remove(); this.helpEls.delete(e.seq); }, kind === 'code' ? 45000 : 25000);
  }

  private async respond(seq: number, bed: number, kind: string) {
    this.helpEls.get(seq)?.remove();
    try { await this.link.act('respond', { ref: seq, bed }); } catch (e) { this.hooks.toast(roomError(e)); }
    if (kind !== 'cover') this.hooks.goTo(bed, kind === 'code');
  }

  /** Calls for help from this nurse. */
  async callHelp(kind: 'hand' | 'code' | 'cover', bed: number) {
    try {
      await this.link.act('help', { kind, bed });
      this.hooks.toast(kind === 'code' ? '🚨 Code called. Your team is coming.' : kind === 'cover' ? '☕ Asked the team to cover you.' : '🙋 Asked the team for a hand.');
    } catch (e) { this.hooks.toast(roomError(e)); }
  }

  // ── Events ──

  private onEvent(e: RoomEvent, replay: boolean) {
    const m = this.link.member(e.from);
    const name = e.from === this.link.me ? 'You' : m?.name || 'A nurse';
    const fresh = !replay && Date.now() - e.at < 60_000;
    const other = e.from !== this.link.me;
    switch (e.type) {
      case 'chat':
      case 'quick':
        this.line(e, `<p>${esc(String(e.text))}</p>`, e.type);
        if (fresh) {
          this.say(e.from, esc(String(e.text)));
          if (other) { sfx.chat(); if (!this.open) { this.unread++; this.drawUnread(); } }
        }
        break;
      case 'voice':
        this.line(e, `<button class="cd-play" data-a="play" data-seq="${e.seq}" data-from="${esc(e.from)}">▶ Voice · ${Math.round(Number(e.secs) || 1)} s</button>`, 'voice');
        if (fresh && other) { if (!this.open) { this.unread++; this.drawUnread(); } void this.play(e.seq, e.from); }
        break;
      case 'help': {
        const kind = String(e.kind);
        this.system(kind === 'code' ? `🚨 ${esc(name)} called a code at ${esc(this.hooks.bedName(Number(e.bed)))}` : kind === 'cover' ? `☕ ${esc(name)} asked for cover` : `🙋 ${esc(name)} asked for a hand at ${esc(this.hooks.bedName(Number(e.bed)))}`);
        if (fresh) {
          this.say(e.from, kind === 'code' ? '🚨 CODE BLUE!' : kind === 'cover' ? '☕ Cover me?' : '🙋 Need a hand!');
          if (other) {
            this.banner(e, name);
            if (kind === 'code') { sfx.code(); buzz([200, 100, 200, 100, 400]); this.flash(); } else { sfx.help(); buzz([80, 60, 80]); }
          }
        }
        break;
      }
      case 'respond': {
        const ref = Number(e.ref);
        const b = this.helpEls.get(ref);
        const w = b?.querySelector('[data-who]');
        if (w) w.textContent = `${w.textContent ? w.textContent + ', ' : ''}${name} ${name === 'You' ? 'are' : 'is'} on the way`;
        this.system(`🏃 ${esc(name)} ${name === 'You' ? 'are' : 'is'} responding`);
        if (fresh) this.say(e.from, '🏃 On my way!', 3000);
        break;
      }
      case 'join':
        this.system(`👋 ${esc(String(e.name))} joined the shift`);
        if (fresh && other) { sfx.join(); this.hooks.toast(`👋 ${String(e.name)} joined the shift`); }
        this.drawTeam();
        break;
      case 'leave':
      case 'kick':
        this.system(`🚪 ${esc(e.type === 'kick' ? 'A nurse was removed from' : `${name} left`)} the shift`);
        this.drawTeam();
        break;
      case 'host':
        this.system(`👑 ${esc(e.sub === this.link.me ? 'You are' : `${String(e.name)} is`)} now the charge nurse`);
        if (fresh && e.sub === this.link.me) this.hooks.toast('👑 You\'re the charge nurse now: you run the unit.');
        this.drawTeam();
        break;
      case 'color': this.drawTeam(); break;
      case 'admin':
        this.system(`📢 <b>Admin:</b> ${esc(String(e.text))}`);
        if (fresh) this.hooks.toast(`📢 ${String(e.text)}`);
        break;
    }
  }

  private flash() {
    const f = el('<div class="coop-flash"></div>');
    this.view.appendChild(f);
    setTimeout(() => f.remove(), 1600);
  }

  dispose() {
    tickers.delete(this.tick);
    this.stops.forEach((f) => f());
    if (this.rec) { this.rec.mr.stream.getTracks().forEach((t) => t.stop()); clearTimeout(this.rec.timer); }
    this.team.remove(); this.bubbles.remove(); this.banners.remove(); this.fab.remove(); this.drawer.remove();
  }
}
