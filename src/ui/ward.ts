// A shift in the realistic 3D unit. Patients are admitted during the shift, not all at the
// start, and each one's case runs on its own: while the nurse works with one patient, the
// other's next development is written in the background and shows up later as an alert.
// The nurse walks (or runs, in a crisis) to the bed, looks, talks to the patient, reads the
// monitor and the pump, checks the chart at the station, and then decides.
//
// Every case is an ordinary live case on the server (start → stages → debrief). The ward
// decides when each one moves on: see `director`. Its pace comes from the AI too: a shift
// plan (quiet, steady, busy, chaotic stretches, when admissions come, and surprises such as
// a fall or a pump alarm), asked for again as each part of the shift runs out.
//
// Co-op: several nurses share the unit (more beds, one per two nurses). Every change to the
// unit is an operation (`Op`): solo, it applies at once; in co-op it goes through the room's
// event log and applies on every nurse's screen in the same order, so the wards stay the same.
// The charge nurse's (host's) app runs the director; anyone can assess, answer, discharge,
// call for help and run to help. Joining late replays the log.
import { WardScene, type Pick, type Spot } from '../engine/wardScene';
import { setScene, tickers } from '../engine/gfx';
import { pumpReadings, type ChartLine } from '../engine/devices';
import { TOYS, TOY_CASTS, patientModel } from '../engine/models';
import type { Dept } from '../data/departments';
import { save, persist, recordBest } from '../core/store';
import { sfx, buzz } from '../core/fx';
import { el, $, actions, confetti } from './dom';
import { esc } from './html';
import { QuestionCard, feedbackHTML, KIND_ICON } from './caseQuestion';
import { chooseStart } from './sim';
import { guardExit } from './exitGuard';
import { openFlag, flagButtonHTML } from './flag';
import { stageStrip } from './ecg';
import { wireVisuals, trendsHTML } from './visuals';
import { openGuide } from './guide';
import { CoopHud } from './coopHud';
import { shareInvite } from './invite';
import { sideMode, onLayout } from './layout';
import type { RoomLink, RoomEvent } from '../net/room';
import {
  startCase, nextStage, sendAnswer, markSeen, planShift, SimError, SIM_ERRORS,
  type Mood, type ShiftPhase, type ShiftPlan,
  type SimCase, type SimNext, type SimStage, type SimAnswer, type AnswerIn, type SimRow,
} from '../net/sim';

export interface WardOpts { dept: Dept; onExit: () => void; link?: RoomLink }

type Phase = 'admitting' | 'handover' | 'active' | 'settling' | 'discharge' | 'error';
type Tab = 'look' | 'talk' | 'monitor' | 'pump' | 'decide';
type Where = Spot | { kind: 'moving'; to: Spot };

interface Case {
  bed: number;
  phase: Phase;
  c: SimCase | null;
  stage: SimStage | null;
  n: number;
  /** The next stage, being written while the nurse is elsewhere (the director's app only). */
  next: Promise<SimNext> | null;
  ready: SimNext | null;
  /** Shift time (s) when the next development may show. */
  dueAt: number;
  /** When the current alert started, for the waiting time over the bed. */
  alertAt: number;
  seen: boolean;
  card: QuestionCard | null;
  answered: { a: AnswerIn; r: SimAnswer; by: string } | null;
  history: { time: string; rows: SimRow[] }[];
  error: string;
  admittedAt: number;
  /** Who is in the bed (a key the server knows): the case's patient matches the character. */
  cast: string;
  stars?: number;
  /** Co-op: the nurse who took this patient on, and teammates' picks on the open question. */
  primary?: string;
  marks: Map<string, number[]>;
  /** The director has asked for this development to be shown (co-op: until the room echoes it). */
  presentSent?: boolean;
}

/** Everything that changes the unit. Director ops come from the host; bed ops from anyone; answers from the server. */
type Op =
  | { op: 'phase'; mood: Mood; note: string; huddle: string }
  | { op: 'admit'; bed: number; cast: string }
  | { op: 'case'; bed: number; c: SimCase }
  | { op: 'ready'; bed: number; r: SimNext }
  | { op: 'present'; bed: number }
  | { op: 'error'; bed: number; error: string };

const TIER_NAMES = ['Novice', 'Advanced beginner', 'Competent', 'Proficient', 'Expert'];
const tierName = (lv: number) => TIER_NAMES[Math.min(4, Math.max(0, Math.round(lv) - 1))];
const CHART_KINDS = new Set(['lab', 'abg', 'imaging', 'order', 'mar', 'note']);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** How each mood paces the ward: seconds until a patient's next development, and between admissions. */
const PACE: Record<Mood, { develop: [number, number]; admitGap: number; icon: string; name: string }> = {
  quiet: { develop: [45, 80], admitGap: 120, icon: '🌙', name: 'Quiet' },
  steady: { develop: [20, 40], admitGap: 50, icon: '🙂', name: 'Steady' },
  busy: { develop: [10, 22], admitGap: 25, icon: '🏃', name: 'Busy' },
  chaotic: { develop: [5, 12], admitGap: 10, icon: '🔥', name: 'Chaotic' },
};
const TWIST_KEYS = ['deterioration', 'new_symptom', 'device_alarm', 'fall', 'family', 'critical_result', 'med_reaction', 'confusion', 'new_order'];

/** When the AI's shift plan can't be had: a plan made here, so the ward still has its ups and downs. */
function localPlan(level: number, beds: number): ShiftPlan {
  const moods: Mood[] = level < 2 ? ['quiet', 'steady', 'steady', 'busy'] : level < 3.5 ? ['quiet', 'steady', 'busy', 'busy', 'chaotic'] : ['steady', 'busy', 'chaotic', 'chaotic', 'quiet'];
  const phases = Array.from({ length: 4 }, (): ShiftPhase => {
    const mood = moods[Math.floor(Math.random() * moods.length)];
    const twist = Math.random() < (mood === 'quiet' ? 0.15 : mood === 'chaotic' ? 0.7 : 0.35) ? TWIST_KEYS[Math.floor(Math.random() * TWIST_KEYS.length)] : 'none';
    return { minutes: Math.round(rand(2, 6)), mood, note: '', admit: mood !== 'quiet' || Math.random() < 0.3, twist, twistBed: 1 + Math.floor(Math.random() * beds) };
  });
  return { huddle: '', phases };
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const spotCode = (s: Spot) => (s.kind === 'bed' ? `bed:${s.bed}` : s.kind);
const spotOf = (code: string): Spot => (code.startsWith('bed:') ? { kind: 'bed', bed: Number(code.slice(4)) } : code === 'station' ? { kind: 'station' } : { kind: 'home' });

export function runWard(root: HTMLElement, o: WardOpts) {
  const link = o.link;
  const coop = !!link;
  const me = link?.me ?? 'me';
  const myMember = () => link?.member(me);
  /** Co-op: two beds per nurse the room can hold, up to eight. Solo: two. */
  const BEDS = coop ? Math.min(8, Math.max(2, link!.room.max * 2)) : 2;
  /** Beds open now: two per nurse on the shift (a bed in use stays open). */
  const openBeds = () => (coop ? Math.min(BEDS, Math.max(2, link!.room.members.length * 2)) : BEDS);
  const host = () => !link || link.isHost;
  const scene = new WardScene(BEDS, myMember()?.color);
  setScene(scene);
  const view = el(`
  <section class="screen sim ward${coop ? ' coop' : ''}" style="--dept:${o.dept.color};--dept-d:${o.dept.dark}">
    <div class="sim-hud">
      <button class="icon-btn" data-a="exit" aria-label="${coop ? 'Leave the shift' : 'End shift'}">←</button>
      <div class="sim-lv"><small data-tier></small><div class="lv-bar"><i data-lvbar></i></div></div>
      <div class="score-box"><b data-pts>0</b><small>${coop ? 'you · team <span data-team>0</span>' : 'points'}</small></div>
    </div>
    <button class="ward-mood" data-a="mood" data-mood hidden></button>
    <div class="ward-bubbles" data-bubbles></div>
    <div class="ward-toasts" data-toasts></div>
    <div class="sim-panel ward-panel" data-panel><div class="sim-body" data-body></div></div>
  </section>`);
  root.appendChild(view);
  const body = $(view, '[data-body]');
  const panel = $(view, '[data-panel]');
  const bubbles = $(view, '[data-bubbles]');
  const toasts = $(view, '[data-toasts]');

  let level = (coop ? link!.room.level : 0) || save.simLevel || 2.2;
  let points = 0, teamPoints = 0, finished = 0;
  let t = 0;                       // shift time, seconds
  let where: Where = { kind: 'home' };
  let tab: Tab = 'look';
  let chartBed = 0;
  let lastAdmit = -999;
  let started = false;
  let replaying = false;
  let fatal = '';
  const cases: (Case | null)[] = Array(BEDS).fill(null);
  // The shift plan: phases still to come, the one running, and surprises waiting for a bed (the director's app only).
  const queue: { phase: ShiftPhase; huddle: string }[] = [];
  let phase: ShiftPhase | null = null;
  let shownMood: Mood = 'steady', shownNote = '';
  let phaseEnd = 0, part = 0, planRetryAt = 0;
  let planning: Promise<ShiftPlan> | null = null;
  const twists: (string | null)[] = Array(BEDS).fill(null);
  const mood = (): Mood => (host() ? phase?.mood ?? shownMood : shownMood);
  const moodEl = $(view, '[data-mood]');
  // Co-op scoreboard: per nurse, from the room's events.
  const stats = new Map<string, { points: number; answers: number; right: number; responds: number; covers: number; calls: number; fastest: number }>();
  const stat = (sub: string) => { let s = stats.get(sub); if (!s) stats.set(sub, (s = { points: 0, answers: 0, right: 0, responds: 0, covers: 0, calls: 0, fastest: Infinity })); return s; };
  const helpAt = new Map<number, number>();
  const lastSpot = new Map<string, Spot>();

  // Leaving loses the patients in the beds: ask first (the ← button and the back gesture).
  const guard = guardExit(view, {
    hasProgress: () => coop || cases.some((k) => !!k?.c && k.phase !== 'discharge'),
    onExit: () => { void leave(); },
    what: coop ? 'the co-op shift' : 'this shift',
    lose: coop
      ? (link!.isHost && link!.room.members.length > 1 ? 'The charge nurse role passes to a teammate, and the shift goes on without you.' : 'Your teammates keep the shift going. You can rejoin with the code.')
      : 'Your patients and the decisions in progress will be lost, and the cases can\'t be picked up again. Points you\'ve already earned are kept.',
  });

  // ── Co-op overlay ──
  const hud = coop ? new CoopHud(view, link!, scene, {
    goTo: (bed, run) => go({ kind: 'bed', bed }, run),
    bedName: (bed) => `Bed ${bed + 1}`,
    toast: (m) => toast(m),
  }) : null;
  if (coop) {
    const mine = myMember();
    if (mine) scene.setMe(mine.color, mine.initials);
    for (const m of link!.room.members) if (m.sub !== me) scene.addMate(m.sub, m.color, m.initials);
  }

  // ── HUD, panel size, bubbles ──

  const drawHud = () => {
    $(view, '[data-tier]').textContent = `Level ${level.toFixed(1)} · ${tierName(level)}`;
    $(view, '[data-lvbar]').style.width = `${((level - 1) / 4) * 100}%`;
    $(view, '[data-pts]').textContent = points.toLocaleString();
    const tp = view.querySelector('[data-team]');
    if (tp) tp.textContent = teamPoints.toLocaleString();
  };
  /**
   * The panel's height (fraction of the screen); the 3D view centres above it. On wide
   * screens the panel is a column on the right instead (big.css) and the view centres beside it.
   */
  let panelF = 0.36;
  function setPanel(f: number) {
    panelF = f;
    const side = sideMode();
    const w = view.clientWidth || window.innerWidth;
    panel.style.top = side ? '' : `${Math.round((1 - f) * 100)}%`;
    view.style.setProperty('--pf', String(side ? 0 : f));
    // Co-op overlays sit just under the top bar, however tall it wraps.
    { const hb = $(view, '.sim-hud'); view.style.setProperty('--hud-b', `${hb.offsetTop + hb.offsetHeight}px`); }
    scene.panel = side ? 0 : f;
    scene.side = side ? panel.offsetWidth / w : 0;
    scene.top = Math.min(0.25, hudBottom() / (view.clientHeight || window.innerHeight));
    scene.resize(w, view.clientHeight || window.innerHeight);
  }
  const stopLayout = onLayout(() => setPanel(panelF));

  const bubbleEls = Array.from({ length: BEDS }, (_, i) => {
    const b = el(`<button class="ward-bubble" data-a="gobed" data-bed="${i}"></button>`);
    bubbles.appendChild(b);
    return b;
  });
  function bubbleFor(k: Case | null): [string, string] | null {
    if (!k) return null;
    const wait = Math.max(0, t - k.alertAt);
    switch (k.phase) {
      case 'admitting': return ['info', '🛏️ Admission coming'];
      case 'handover': return ['new', `🆕 New patient · ${mmss(wait)}`];
      case 'active':
        if (k.seen) return k.answered ? null : ['wait', `⏳ Waiting for a decision · ${mmss(wait)}`];
        return k.stage && k.stage.status.stability < 45 ? ['crisis', `🚨 ${mmss(wait)}`] : ['wait', `⚠️ Needs you · ${mmss(wait)}`];
      case 'discharge': return ['done', '✅ Ready for discharge'];
      case 'error': return ['crisis', '⚠️ Tap to retry'];
      default: return null;
    }
  }
  const tick = () => {
    for (let i = 0; i < BEDS; i++) {
      const b = bubbleEls[i], k = cases[i], info = bubbleFor(k);
      const at = where.kind === 'bed' && where.bed === i;
      if (!info || at) { b.hidden = true; continue; }
      const a = scene.anchor(i);
      b.hidden = !a.visible;
      b.className = `ward-bubble ${info[0]}${a.offscreen ? ' edge' : ''}`;
      const owner = k?.primary && coop ? link!.member(k.primary) : null;
      b.style.setProperty('--owner', owner?.color || 'transparent');
      // A bed off the side of the screen: its alert sticks to that edge, pointing the way.
      const label = a.offscreen < 0 ? `◀ Bed ${i + 1}: ${info[1]}` : a.offscreen > 0 ? `Bed ${i + 1}: ${info[1]} ▶` : info[1];
      if (b.textContent !== label) b.textContent = label;
      // Keep the bubble on screen and below the top bar.
      const half = b.offsetWidth / 2 + 8;
      // Kept clear of the side panel on wide screens.
      const x = Math.min(Math.max(a.x, half), view.clientWidth * (1 - scene.side) - half);
      // Edge alerts get their own row each, so two never cover each other.
      const y = a.offscreen ? hudBottom() + b.offsetHeight + 60 + (i % 4) * (b.offsetHeight + 8) : Math.max(a.y, hudBottom() + b.offsetHeight + 10);
      b.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }
  };
  const hudEl = $(view, '.sim-hud');
  const hudBottom = () => hudEl.offsetTop + hudEl.offsetHeight + (coop ? 46 : 0);
  tickers.add(tick);

  // ── Moving around ──

  const atBed = (i: number) => where.kind === 'bed' && where.bed === i;
  const urgent = (i: number) => { const k = cases[i]; return !!k && k.phase === 'active' && !k.seen && !!k.stage && k.stage.status.stability < 45; };

  async function go(spot: Spot, runOverride?: boolean) {
    if (where.kind !== 'moving' && sameSpot(where, spot)) return render();
    const run = runOverride ?? (spot.kind === 'bed' && urgent(spot.bed));
    where = { kind: 'moving', to: spot };
    if (coop) void link!.act('move', { spot: spotCode(spot), run }).catch(() => {});
    scene.setView({ kind: 'overview' });
    render();
    await scene.walkTo(spot, run);
    if (where.kind !== 'moving' || !sameSpot(where.to, spot)) return; // sent somewhere else on the way
    where = spot;
    if (spot.kind === 'bed') arriveAtBed(spot.bed);
    else if (spot.kind === 'station') { scene.setView({ kind: 'station' }); render(); }
    else render();
  }
  const sameSpot = (a: Spot, b: Spot) => a.kind === b.kind && (a.kind !== 'bed' || (b.kind === 'bed' && a.bed === b.bed));

  function arriveAtBed(i: number) {
    scene.setView({ kind: 'bed', bed: i });
    const k = cases[i];
    if (k?.phase === 'active') see(k);
    tab = 'look';
    render();
  }

  /** The nurse is with the patient: the stage counts as seen, and its answer clock starts. */
  function see(k: Case) {
    if (k.seen || !k.c || !k.stage) return;
    k.seen = true;
    if (k.stage.question) markSeen(k.c.id);
    scene.setStatus(k.bed, statusOf(k));
  }

  const statusOf = (k: Case) => !k.stage ? 'waiting' : k.stage.status.stability < 45 ? 'crisis' : k.seen ? 'calm' : 'waiting';

  // ── Operations: the one way the unit changes ──

  /** A director op: applied at once solo; in co-op sent to the room and applied when it comes back. */
  function dispatch(op: Op) {
    if (!coop) return apply(op);
    void link!.act('dir', { dir: op }).catch((e) => console.warn('director op not sent', op.op, e));
  }

  /** A bed op any nurse may make (assess after report, discharge). */
  function bedOp(op: 'assess' | 'discharge', bed: number) {
    if (!coop) return op === 'assess' ? assess(bed, me) : discharge(bed);
    void link!.act('bed', { op, bed, n: cases[bed]?.n || 0 }).catch((e) => toast(String((e as Error).message || e)));
  }

  function apply(op: Op) {
    switch (op.op) {
      case 'phase': {
        const before = shownMood;
        shownMood = op.mood;
        shownNote = op.note;
        const pace = PACE[op.mood];
        moodEl.hidden = false;
        moodEl.className = `ward-mood m-${op.mood}`;
        moodEl.textContent = `${pace.icon} ${pace.name}`;
        const say = op.huddle || op.note;
        if (say && started && !replaying) toast(`📋 Charge nurse: ${say}`);
        // A faster pace brings what is settling forward.
        if (host() && pace.develop[1] < PACE[before].develop[1]) {
          for (const k of cases) if (k?.phase === 'settling') k.dueAt = Math.min(k.dueAt, t + rand(...pace.develop));
        }
        if (where.kind === 'home') render();
        break;
      }
      case 'admit': {
        const k: Case = {
          bed: op.bed, phase: 'admitting', c: null, stage: null, n: 0, next: null, ready: null, dueAt: 0, alertAt: t,
          seen: false, card: null, answered: null, history: [], error: '', admittedAt: t, cast: op.cast, marks: new Map(),
        };
        cases[op.bed] = k;
        lastAdmit = t;
        scene.setPatient(op.bed, true, patientModel(op.cast));
        scene.setStatus(op.bed, 'waiting');
        refresh(op.bed);
        break;
      }
      case 'case': {
        const k = cases[op.bed];
        if (!k) return;
        k.c = op.c;
        k.phase = 'handover';
        k.alertAt = t;
        if (!replaying) { sfx.alarm(); toast(`🆕 Bed ${op.bed + 1}: new admission. Report is ready.`); }
        updateChart();
        refresh(op.bed);
        break;
      }
      case 'ready': {
        const k = cases[op.bed];
        if (!k?.c) return;
        k.ready = op.r;
        k.next = null;
        k.presentSent = false;
        if (k.phase === 'handover' && atBed(op.bed)) render();
        break;
      }
      case 'present': {
        const k = cases[op.bed];
        if (k?.ready) present(k, k.ready);
        break;
      }
      case 'error': {
        const k = cases[op.bed];
        if (!k) return;
        k.phase = 'error';
        k.error = op.error;
        refresh(op.bed);
        break;
      }
    }
  }

  /** After report: the first development reaches the bedside, and whoever went in takes the patient on. */
  function assess(bed: number, by: string) {
    const k = cases[bed];
    if (!k?.ready || k.phase !== 'handover') return;
    k.primary ??= by;
    present(k, k.ready);
  }

  // ── Admissions, and the cases moving on (the director: the host's app) ──

  /** A different character from whoever is in the other beds. */
  function pickCast() {
    if (!TOYS) return 'older-man';
    const taken = new Set(cases.map((c) => c?.cast));
    const free = TOY_CASTS.filter((c) => !taken.has(c));
    const pool = free.length ? free : [...TOY_CASTS];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function admit(i: number) {
    const cast = pickCast();
    lastAdmit = t;
    dispatch({ op: 'admit', bed: i, cast });
    void writeCase(i, cast);
  }

  /** Asks the server for the patient's case (the host's app), then announces it. */
  async function writeCase(i: number, cast: string) {
    try {
      const c = await startCase({ unit: o.dept.id, focus: 'clinical', level, avoid: save.simRecent, cast, ...(coop ? { room: link!.room.id } : {}) });
      save.simRecent = [c.title, ...save.simRecent.filter((x) => x !== c.title)].slice(0, 5);
      persist();
      dispatch({ op: 'case', bed: i, c });
      // Solo applies at once; in co-op the case arrives with the event, but the first stage can start now.
      fetchNext(i, c.id);
    } catch (e) {
      const code = e instanceof SimError ? e.code : 'network';
      // Nothing can work without the server: say so once, plainly.
      if (['off', 'ai_unavailable', 'network', 'offline', 'daily_limit', 'guest_daily_limit', 'budget', 'maintenance'].includes(code) && !cases.some((c) => c && c.bed !== i && c.c)) {
        fatal = (SIM_ERRORS[code] || 'Something went wrong.') + (e instanceof SimError && e.detail ? `<small class="sim-detail">${esc(e.detail)}</small>` : '');
        render();
      }
      dispatch({ op: 'error', bed: i, error: SIM_ERRORS[code] || 'Something went wrong.' });
    }
  }

  /** Starts writing the next development (the host's app); it is announced when ready. */
  function fetchNext(bed: number, simId?: string) {
    const k = cases[bed];
    const id = simId ?? k?.c?.id;
    if (!id) return;
    // A surprise from the shift plan, waiting for this bed, happens in this development.
    const twist = twists[bed] ?? undefined;
    twists[bed] = null;
    const p = nextStage(id, twist);
    if (k) { k.next = p; k.ready = null; }
    p.then((r) => {
      const cur = cases[bed];
      if (!cur || (cur.c && cur.c.id !== id)) return;
      cur.next = null;
      dispatch({ op: 'ready', bed, r });
    }).catch((e) => {
      const cur = cases[bed];
      if (cur) cur.next = null;
      dispatch({ op: 'error', bed, error: SIM_ERRORS[e instanceof SimError ? e.code : 'network'] || 'Something went wrong.' });
    });
  }

  /** The next development reaches the bedside: a new stage, or the end of the case. */
  function present(k: Case, r: SimNext) {
    k.ready = null;
    k.stage = r.stage;
    k.n = r.n;
    k.seen = false;
    k.card?.stop();
    k.card = null;
    k.answered = null;
    k.marks.clear();
    k.alertAt = t;
    k.history.push({ time: r.stage.time, rows: [...r.stage.vitals, ...r.stage.data] });
    scene.setDevices(k.bed, r.stage.vitals, r.stage.data, pumpReadings(r.stage.data));
    if (r.done) {
      k.phase = 'discharge';
      finishCase(k, r);
      scene.setStatus(k.bed, 'calm');
    } else {
      k.phase = 'active';
      const crisis = r.stage.status.stability < 45;
      scene.setStatus(k.bed, crisis ? 'crisis' : 'waiting');
      if (!replaying) {
        if (crisis || r.stage.status.trend === 'worse') { sfx.alarm(); buzz(30); }
        if (!atBed(k.bed)) toast(crisis ? `🚨 Bed ${k.bed + 1}: the monitor is alarming!` : `⚠️ Bed ${k.bed + 1}: ${k.c!.patient.name.split(' ')[0]} needs you.`);
      }
      if (atBed(k.bed)) { see(k); tab = 'look'; }
    }
    updateChart();
    refresh(k.bed);
  }

  // ── The shift plan (the AI's, or a local one if that fails) ──

  function requestPlan() {
    if (planning || t < planRetryAt || fatal || !host()) return;
    part++;
    const p = planShift({ unit: o.dept.id, level, part, after: phase?.mood });
    planning = p;
    p.then((r) => queuePlan(r))
      .catch(() => { planRetryAt = t + 90; if (!queue.length) queuePlan(localPlan(level, openBeds())); })
      .finally(() => { if (planning === p) planning = null; });
  }
  function queuePlan(r: ShiftPlan) {
    r.phases.forEach((ph, i) => queue.push({ phase: ph, huddle: i === 0 ? r.huddle : '' }));
    if (!phase) nextPhase();
  }

  function nextPhase() {
    const item = queue.shift();
    if (!item) return;
    phase = item.phase;
    phaseEnd = t + phase.minutes * 60;
    dispatch({ op: 'phase', mood: phase.mood, note: phase.note, huddle: item.huddle });
    // The surprise goes to its bed, or to whoever is in another one.
    if (phase.twist !== 'none') {
      const want = phase.twistBed - 1;
      const filled = cases.map((k, i) => (k?.c ? i : -1)).filter((i) => i >= 0);
      const bed = cases[want]?.c ? want : filled[Math.floor(Math.random() * filled.length)] ?? -1;
      if (bed >= 0) twists[bed] = phase.twist;
    }
    if (queue.length <= 1) requestPlan();
  }

  /** Runs every second: moves the shift plan on, and brings in developments and admissions as the pace allows. */
  function director() {
    t += 1;
    if (!host()) return;
    if (phase && t >= phaseEnd) { if (queue.length) nextPhase(); else requestPlan(); }
    if (!phase && !planning) requestPlan();
    for (const k of cases) {
      if (k?.phase === 'settling' && k.ready && t >= k.dueAt && !k.presentSent) { k.presentSent = coop; dispatch({ op: 'present', bed: k.bed }); }
      // An admission the last charge nurse's app never finished: write it again.
      if (k?.phase === 'admitting' && !k.c && t - k.admittedAt > 75) { k.admittedAt = t; void writeCase(k.bed, k.cast); }
    }
    const free = cases.findIndex((k, i) => !k && i < openBeds());
    if (free < 0 || fatal) return;
    const busy = cases.filter(Boolean) as Case[];
    // The first patient arrives at once (and an empty unit gets one once the bed is clean).
    if (!busy.length) { if (t - lastAdmit >= 25) admit(free); return; }
    const crisis = busy.some((k) => k.phase === 'active' && k.stage && k.stage.status.stability < 45);
    const admitting = busy.some((k) => k.phase === 'admitting');
    const settled = busy.every((k) => k.seen || k.answered || k.phase === 'settling');
    // Quiet and steady stretches wait until the nurses have got going and nothing is on fire;
    // busy and chaotic ones send patients up regardless, as a real shift does. A bigger team gets them faster.
    const calm = mood() === 'quiet' || mood() === 'steady';
    const allowed = phase ? phase.admit : true;
    const gap = PACE[mood()].admitGap / (coop ? Math.max(1, link!.room.members.length * 0.75) : 1);
    if (!admitting && allowed && t - lastAdmit >= gap && (!calm || (!crisis && settled))) admit(free);
  }
  const directorTimer = window.setInterval(() => { if (started) director(); }, 1000);

  /** This app has just become the director (the host left, or the shift was rejoined): pick up the threads. */
  function takeOver() {
    if (!host()) return;
    for (const k of cases) {
      if (!k) continue;
      if (k.phase === 'admitting' && !k.c) k.admittedAt = t - 70;
      else if ((k.phase === 'handover' || k.phase === 'settling') && !k.ready && !k.next && k.c) { k.dueAt = t + 3; fetchNext(k.bed); }
    }
    if (!phase) requestPlan();
  }

  // ── Answering ──

  async function submit(k: Case, a: AnswerIn) {
    k.card!.sending(true);
    try {
      const r = await sendAnswer(k.c!.id, a);
      answered(k.bed, k.n, a, r, me);
    } catch (e) {
      k.card!.sending(false);
      const code = e instanceof SimError ? e.code : 'network';
      // In co-op someone else may have answered first: their answer shows instead.
      toast(code === 'nothing_to_answer' ? 'A teammate already answered this one.' : SIM_ERRORS[code] || 'Couldn\'t send that. Try again.');
    }
  }

  /** An answer came back (mine at once; a teammate's through the room). */
  function answered(bed: number, n: number, a: AnswerIn, r: SimAnswer, by: string) {
    const k = cases[bed];
    if (!k || k.n !== n || k.answered || k.phase !== 'active') return;
    k.answered = { a, r, by };
    k.card?.stop();
    const mine = by === me;
    if (coop) {
      const s = stat(by);
      s.points += r.points; s.answers++; if (r.score >= 0.99) s.right++;
      if (k.primary && k.primary !== by) s.covers++;
      teamPoints += r.points;
    }
    if (mine) {
      level = r.level;
      save.simLevel = level;
      points += r.points;
      persist();
      if (!replaying) { if (r.score >= 0.99) { sfx.correct(); buzz(25); scene.nurse.setMood('cheer', 1.4); } else if (r.score >= 0.5) sfx.star(); else { sfx.wrong(); buzz([40, 60, 40]); scene.nurse.setMood('oops', 1.4); } }
    } else if (!replaying) {
      level = r.level;
      const who = link?.member(by)?.name.split(' ')[0] || 'A teammate';
      toast(`${r.score >= 0.99 ? '✅' : r.score >= 0.5 ? '◐' : '❌'} ${who} answered at Bed ${bed + 1}: +${r.points}`);
    }
    drawHud();
    // The case moves on in the background; the next development shows after a while.
    k.phase = 'settling';
    if (host() && !replaying) { k.dueAt = t + rand(...PACE[mood()].develop); fetchNext(bed); }
    scene.setStatus(bed, 'calm');
    if (atBed(bed)) render();
  }

  function finishCase(k: Case, r: SimNext) {
    const sum = r.summary!;
    level = sum.level;
    const stars = sum.accuracy >= 0.9 ? 3 : sum.accuracy >= 0.7 ? 2 : sum.accuracy >= 0.4 ? 1 : 0;
    k.stars = stars;
    finished++;
    k.answered = null;
    if (replaying) return;
    save.simLevel = level;
    save.xp += Math.round(sum.points / 8) + 20;
    save.shifts++;
    save.simCases++;
    recordBest('unitShift', o.dept.id, stars);
    persist();
    drawHud();
  }

  function discharge(i: number) {
    cases[i]?.card?.stop();
    cases[i] = null;
    scene.setPatient(i, false);
    scene.setStatus(i, 'empty');
    lastAdmit = Math.max(lastAdmit, t - 15); // the bed is cleaned before the next admission
    updateChart();
    if (atBed(i)) void go({ kind: 'home' });
    else if (where.kind !== 'moving') render();
  }

  // ── Co-op: the room's events ──

  function onRoomEvent(e: RoomEvent, replay: boolean) {
    replaying = replay;
    try {
      switch (e.type) {
        case 'dir': apply(e.dir as Op); break;
        case 'bed': {
          const bed = Number(e.bed);
          if (e.op === 'assess') assess(bed, e.from);
          else if (e.op === 'discharge' && cases[bed]?.phase === 'discharge') discharge(bed);
          break;
        }
        case 'answered': {
          const bed = cases.findIndex((k) => k?.c?.id === e.sim);
          if (bed >= 0) answered(bed, Number(e.n), e.answer as AnswerIn, e.result as SimAnswer, e.from);
          break;
        }
        case 'suggest': {
          const k = cases[Number(e.bed)];
          if (!k || e.from === me || k.c?.id !== e.sim) break;
          k.marks.set(e.from, (e.choice as number[]) || []);
          drawMarks(k);
          break;
        }
        case 'move':
          if (e.from !== me) {
            const spot = spotOf(String(e.spot));
            lastSpot.set(e.from, spot);
            if (!replay) scene.walkMate(e.from, spot, e.run === true);
            hud?.setWhere(e.from, spot.kind === 'bed' ? `Bed ${spot.bed + 1}` : spot.kind === 'station' ? 'Station' : '');
          }
          break;
        case 'join':
          if (e.sub !== me) scene.addMate(String(e.sub), String(e.color), String(e.initials));
          if (!replay) render();
          break;
        case 'leave':
          scene.removeMate(String(e.sub));
          break;
        case 'kick':
          if (e.sub === me && !replay) { toast('The charge nurse removed you from this shift.'); setTimeout(() => close(), 1500); }
          scene.removeMate(String(e.sub));
          break;
        case 'color':
          if (e.sub === me) { const m = myMember(); if (m) scene.setMe(String(e.color), m.initials); }
          else { const m = link!.member(String(e.sub)); if (m) scene.setMate(m.sub, m.color, m.initials); }
          break;
        case 'help': stat(e.from).calls++; helpAt.set(e.seq, e.at); break;
        case 'respond': {
          const s = stat(e.from);
          s.responds++;
          const t0 = helpAt.get(Number(e.ref));
          if (t0) s.fastest = Math.min(s.fastest, (e.at - t0) / 1000);
          break;
        }
        case 'host':
          drawHud();
          if (e.sub === me && !replay) takeOver();
          break;
        case 'end':
          if (!replay) showReport(e.by === 'admin');
          break;
      }
    } finally { replaying = false; }
  }

  function drawMarks(k: Case) {
    if (!k.card || !coop) return;
    k.card.setMarks([...k.marks.entries()].map(([sub, picked]) => {
      const m = link!.member(sub);
      return { initials: m?.initials || '··', color: m?.color || '#888', picked };
    }));
  }

  /** The end-of-shift report: the team's score and who shone. */
  function showReport(byAdmin = false) {
    const rows = [...stats.entries()].map(([sub, s]) => ({ sub, ...s, m: link!.member(sub) })).filter((r) => r.m);
    const best = <K extends keyof typeof rows[number]>(key: K, low = false) => {
      const list = rows.filter((r) => Number(r[key]) > 0 && Number.isFinite(Number(r[key])));
      list.sort((a, b) => (low ? Number(a[key]) - Number(b[key]) : Number(b[key]) - Number(a[key])));
      return list[0];
    };
    const awards: [string, string, typeof rows[number] | undefined, string][] = [
      ['🏆', 'MVP', best('points'), 'most points'],
      ['🎯', 'Sharpshooter', best('right'), 'most spot-on answers'],
      ['🦸', 'Code hero', best('responds'), 'answered the most calls for help'],
      ['🤝', 'Best backup', best('covers'), 'covered teammates\' patients'],
      ['⚡', 'Quickest responder', best('fastest', true), 'fastest to answer a call'],
    ];
    const ov = el(`<div class="overlay open coop-report"><div class="card pop">
      <h2>${byAdmin ? 'The shift was closed' : 'Shift report'} 🏥</h2>
      <div class="cr-team"><b>${teamPoints.toLocaleString()}</b><small>team points · ${finished} patients discharged</small></div>
      <div class="cr-awards">${awards.filter((a) => a[2]).map(([ic, name, r, why]) => `<div class="cr-aw" style="--c:${r!.m!.color}"><span>${ic}</span><div><b>${name}</b><small>${esc(r!.m!.name)} · ${why}</small></div></div>`).join('') || '<p class="muted">Short shift! Play longer for awards.</p>'}</div>
      <table class="cr-tbl"><tr><th></th><th>Points</th><th>Answers</th><th>Helped</th></tr>${rows.sort((a, b) => b.points - a.points).map((r) => `<tr><td><span class="ct-av sm" style="--c:${r.m!.color}">${esc(r.m!.initials)}</span> ${esc(r.m!.name)}</td><td>${r.points}</td><td>${r.right}/${r.answers}</td><td>${r.responds}</td></tr>`).join('')}</table>
      <button class="btn teal wide" data-a="done">Back home</button>
    </div></div>`);
    view.appendChild(ov);
    if (rows.some((r) => r.sub === me) && best('points')?.sub === me) confetti(view, 80);
    actions(ov, { done: () => close() });
  }

  // ── The chart on the workstation screen ──

  function updateChart() {
    const lines: ChartLine[] = [];
    cases.forEach((k, i) => {
      if (!k?.c) return;
      const p = k.c.patient;
      lines.push({ bed: `Bed ${i + 1}`, who: `${p.name}, ${p.age} ${p.sex[0]?.toUpperCase() || ''}`, note: `${p.allergies} · ${p.codeStatus}`, alert: !!k.stage && k.stage.status.stability < 45 });
    });
    scene.setChart(lines);
  }

  // ── The panel ──

  /** Re-renders the panel if it shows this bed (or the unit). Leaves a half-typed answer alone. */
  function refresh(i: number) {
    if (replaying) return;
    if (where.kind === 'bed' && where.bed !== i) return;
    const k = cases[i];
    if (atBed(i) && tab === 'decide' && k?.card && !k.answered) return;
    render();
  }

  function render() {
    if (replaying) return;
    if (fatal) return renderFatal();
    if (where.kind === 'moving') return renderMoving(where.to);
    if (where.kind === 'bed') return renderBed(where.bed);
    if (where.kind === 'station') return renderStation();
    renderUnit();
  }

  function renderFatal() {
    setPanel(0.42);
    body.innerHTML = `<div class="sim-wait"><div class="big-ic">⚠️</div><b>${fatal}</b>
      <small>Shifts need the MyCoolNurse server for their live cases.</small>
      <div class="row"><button class="btn teal" data-a="retryall">Try again</button><button class="btn violet" data-a="exit">Leave</button></div></div>`;
  }

  function renderMoving(to: Spot) {
    setPanel(0.2);
    const name = to.kind === 'bed' ? `Bed ${to.bed + 1}` : to.kind === 'station' ? 'the station' : 'the unit';
    body.innerHTML = `<div class="ward-moving">${to.kind === 'bed' && urgent(to.bed) ? '🏃 Running' : '🚶 Walking'} to ${name}…</div>`;
  }

  const ownerChip = (k: Case) => {
    if (!coop || !k.primary) return '';
    const m = link!.member(k.primary);
    return m ? `<span class="ct-av sm" style="--c:${m.color}" title="${esc(m.name)}'s patient">${esc(m.initials)}</span>` : '';
  };

  function census(i: number) {
    const k = cases[i];
    if (i >= openBeds() && !k) return `<div class="census empty closed"><b>Bed ${i + 1}</b><span>Closed · opens when more nurses join</span></div>`;
    if (!k) return `<div class="census empty"><b>Bed ${i + 1}</b><span>Empty${t - lastAdmit < 40 ? ' · being cleaned' : ''}</span></div>`;
    const p = k.c?.patient;
    const st = k.stage?.status;
    const info = bubbleFor(k);
    return `<button class="census ${info?.[0] || ''}" data-a="gobed" data-bed="${i}">
      <b>Bed ${i + 1}</b>
      <span>${p ? `${esc(p.name)} · ${p.age}` : 'Admission on its way…'} ${ownerChip(k)}</span>
      ${st ? `<div class="stab mini"><i style="width:${st.stability}%;--h:${Math.round(st.stability * 1.2)}"></i></div>` : ''}
      <em>${info ? esc(info[1].replace(/ · \d+:\d+$/, '')) : k.phase === 'settling' ? '🙂 Settled for now' : ''}</em>
    </button>`;
  }

  function renderUnit() {
    scene.setView({ kind: 'overview' });
    setPanel(coop ? 0.42 : 0.36);
    const note = shownNote || phase?.note;
    body.innerHTML = `
      <div class="ward-head"><b>${esc(o.dept.full)}</b><small>${note ? `📋 ${esc(note)}` : 'Tap a bed, or a patient below. Alerts show over the beds.'}</small></div>
      ${coop ? `<div class="coop-code">Shift code <b>${esc(link!.room.code)}</b> · ${link!.room.members.length} nurse${link!.room.members.length > 1 ? 's' : ''}${host() ? ' · 👑 you run the unit' : ''}
        <span class="row"><button class="btn small teal" data-a="invite">➕ Invite</button><button class="btn small violet" data-a="cover">☕ Cover me</button>${host() ? '<button class="btn small coral" data-a="endall">🏁 End shift</button>' : ''}</span></div>` : ''}
      <div class="census-list">${cases.map((_, i) => census(i)).join('')}</div>
      <button class="btn violet wide" data-a="station">🖥️ Go to the station (charts)</button>`;
  }

  /** Co-op: calling the team to this bed. */
  const helpRow = (i: number, crisis: boolean) => coop ? `<div class="help-row">
      <button class="btn small" data-a="hand" data-bed="${i}">🙋 Need a hand</button>
      <button class="btn small ${crisis ? 'coral pulse' : ''}" data-a="code" data-bed="${i}">🚨 Code blue</button></div>` : '';

  function renderBed(i: number) {
    const k = cases[i];
    if (!k) { setPanel(0.3); body.innerHTML = `<div class="ward-head"><b>Bed ${i + 1}</b><small>${i >= openBeds() ? 'This bed is closed until more nurses join.' : 'The bed is empty and being cleaned.'}</small></div><button class="btn violet wide" data-a="unit">‹ Back to the unit</button>`; return; }
    if (k.phase === 'admitting') { setPanel(0.3); body.innerHTML = `<div class="sim-wait"><div class="spin"></div><b>The patient is being brought up…</b><small>Report will be ready in a moment.</small></div><button class="btn violet wide" data-a="unit">‹ Back to the unit</button>`; return; }
    if (k.phase === 'error') {
      setPanel(0.36);
      body.innerHTML = `<div class="sim-wait"><div class="big-ic">⚠️</div><b>${esc(k.error)}</b><div class="row">${host() ? `<button class="btn teal" data-a="retrybed" data-bed="${i}">Try again</button>` : '<small>The charge nurse\'s app can try again.</small>'}<button class="btn violet" data-a="unit">Back</button></div></div>`;
      return;
    }
    const c = k.c!, p = c.patient;
    const head = `
      <div class="pt-strip">
        <div><b>${esc(p.name)} ${ownerChip(k)}</b><span>${p.age} · ${esc(p.sex)} · ${p.weightKg} kg · Bed ${i + 1}</span></div>
        <span class="allergy">⚠️ ${esc(p.allergies)}</span>
      </div>`;
    if (k.phase === 'handover') {
      setPanel(0.55);
      body.innerHTML = `${head}
        <div class="sim-tag">${esc(c.tier)}</div>
        <h2 class="sim-title">${esc(c.title)}</h2>
        <p class="sim-setting">${esc(c.setting)} · ${esc(p.codeStatus)}</p>
        <div class="pt-card"><p>${esc(p.background)}</p></div>
        <div class="handover"><small>📞 Report from the previous nurse</small><p>${esc(c.handover)}</p></div>
        <button class="btn big teal wide" data-a="assess" data-bed="${i}" ${k.ready ? '' : 'disabled'}>${k.ready ? (coop && !k.primary ? 'Take this patient & assess ›' : 'Go in and assess ›') : '<span class="spin sm"></span> Getting the patient settled…'}</button>
        <button class="btn violet wide" data-a="unit">‹ Back to the unit</button>`;
      if (!k.ready) k.next?.then(() => { if (atBed(i) && cases[i] === k && k.phase === 'handover') render(); });
      return;
    }
    if (k.phase === 'discharge') return renderDebrief(k);
    if (k.phase === 'settling') {
      setPanel(0.55);
      const a = k.answered;
      if (a && k.stage?.question) {
        const by = coop && a.by !== me ? `<p class="answered-by">${esc(link!.member(a.by)?.name || 'A teammate')} answered this one.</p>` : '';
        body.innerHTML = `${head}${by}${feedbackHTML(k.stage.question, a.a, a.r, 'Done here ›')}${flagButtonHTML()}`;
      } else {
        body.innerHTML = `${head}<div class="ward-head"><b>Settled for now</b><small>${esc(p.name.split(' ')[0])} is resting. You'll get an alert if anything changes.</small></div>
          <button class="btn violet wide" data-a="unit">‹ Back to the unit</button>`;
      }
      return;
    }
    // Active: what the nurse can do at the bedside.
    const s = k.stage!;
    const tabs: [Tab, string][] = [['look', '👀<br>Look'], ['talk', '🗣️<br>Talk'], ['monitor', '🖥️<br>Monitor'], ['pump', '💧<br>Pump'], ['decide', '✅<br>Decide']];
    setPanel(tab === 'decide' ? 0.62 : 0.5);
    scene.setView(tab === 'monitor' ? { kind: 'monitor', bed: i } : tab === 'pump' ? { kind: 'pump', bed: i } : { kind: 'bed', bed: i });
    scene.setPatientState(i, tab === 'talk' && s.patientSays ? 'talking' : s.status.stability < 45 ? 'distress' : 'calm');
    const arrow = s.status.trend === 'better' ? '↗' : s.status.trend === 'worse' ? '↘' : '→';
    body.innerHTML = `${head}
      <div class="stage-head"><span class="clock">🕒 ${esc(s.time)}</span><span class="step">Decision ${k.n} of ~${c.planned}</span>
        <div class="stab" title="Patient stability"><i style="width:${s.status.stability}%;--h:${Math.round(s.status.stability * 1.2)}"></i><em>${s.status.stability} ${arrow}</em></div></div>
      ${helpRow(i, s.status.stability < 45)}
      <div class="ward-tabs">${tabs.map(([id, label]) => `<button class="${tab === id ? 'on' : ''}" data-a="tab" data-tab="${id}">${label}</button>`).join('')}</div>
      <div class="ward-tab" data-tabbody></div>`;
    const tb = $(body, '[data-tabbody]');
    const rows = (list: SimRow[]) => list.map((d) => `<div class="drow f-${d.flag}"><span class="dk">${KIND_ICON[d.kind || ''] || '•'}</span><b>${esc(d.label)}</b><span class="dv">${esc(d.value)}</span></div>`).join('');
    if (tab === 'look') {
      const seenHere = s.data.filter((d) => d.kind === 'assessment' || d.kind === 'ecg');
      tb.innerHTML = `<p class="narr">${esc(s.narrative)}</p>${seenHere.length ? `<div class="dlist">${rows(seenHere)}</div>` : ''}
        <small class="hint">Labs, medications, orders and notes are on the chart at the station.</small>`;
    } else if (tab === 'talk') {
      tb.innerHTML = s.patientSays
        ? `<div class="speech"><span>${esc(p.name.split(' ')[0])}</span><p>“${esc(s.patientSays)}”</p></div>`
        : `<p class="narr">${esc(p.name.split(' ')[0])} can't answer you right now.</p>`;
    } else if (tab === 'monitor') {
      const strip = stageStrip(s.data, s.vitals), trends = trendsHTML(k.history);
      tb.innerHTML = s.vitals.length ? `${strip}<div class="vgrid">${s.vitals.map((v) => `<div class="vt f-${v.flag}"><small>${esc(v.label)}</small><b>${esc(v.value)}</b></div>`).join('')}</div>${trends}` : strip || '<p class="narr">No new readings on the monitor.</p>';
    } else if (tab === 'pump') {
      const pr = pumpReadings(s.data);
      tb.innerHTML = pr.length ? `<div class="dlist">${rows(pr)}</div>` : '<p class="narr">Nothing is infusing right now.</p>';
    } else {
      if (!s.question) { tb.innerHTML = '<p class="narr">Nothing to decide right now.</p>'; return; }
      // Co-op: what I pick shows on my teammates' screens as a suggestion.
      let sendTimer = 0;
      const onPick = coop && (s.question.type === 'single' || s.question.type === 'multi')
        ? (picked: number[]) => { clearTimeout(sendTimer); sendTimer = window.setTimeout(() => void link!.act('suggest', { bed: i, sim: c.id, choice: picked }).catch(() => {}), 350); }
        : undefined;
      k.card ??= new QuestionCard(s.question, (a) => submit(k, a), onPick);
      tb.appendChild(k.card.el);
      drawMarks(k);
      tb.insertAdjacentHTML('beforeend', flagButtonHTML('Something wrong with this question?'));
    }
  }

  function renderDebrief(k: Case) {
    setPanel(0.62);
    const s = k.stage!, d = s.debrief!;
    const stars = k.stars ?? 0;
    const li = (xs: string[]) => xs.map((x) => `<li>${esc(x)}</li>`).join('');
    body.innerHTML = `
      <div class="debrief">
        <div class="res-stars">${[0, 1, 2].map((i) => `<span class="st" style="animation-delay:${0.2 + i * 0.2}s">${i < stars ? '★' : '☆'}</span>`).join('')}</div>
        <h2 class="sim-title">${esc(k.c!.title)}</h2>
        <div class="teach"><small>🏥 Outcome</small><p>${esc(d.outcome)}</p></div>
        <div class="teach"><small>🔍 What was going on</small><p>${esc(d.summary)}</p></div>
        ${d.strengths.length ? `<div class="dsec good"><small>💪 ${coop ? 'The team' : 'You'} did well</small><ul>${li(d.strengths)}</ul></div>` : ''}
        ${d.gaps.length ? `<div class="dsec gap"><small>🎯 To sharpen</small><ul>${li(d.gaps)}</ul></div>` : ''}
        ${d.pearls.length ? `<div class="dsec pearl"><small>💎 Clinical pearls</small><ul>${li(d.pearls)}</ul></div>` : ''}
        ${k.history.length > 1 ? `<div class="teach"><small>📈 The patient's trends</small>${trendsHTML(k.history)}</div>` : ''}
        <p class="disclaimer">AI-written case for learning. Real patients: follow your orders, the product monograph, your regulator's standards and your hospital's policies.</p>
        ${flagButtonHTML('Something wrong in this debrief?')}
        <button class="btn big teal wide" data-a="discharge" data-bed="${k.bed}">Discharge & free the bed ›</button>
      </div>`;
    if (stars === 3) confetti(view, 60);
  }

  function renderStation() {
    setPanel(0.55);
    const list = cases.map((k, i) => (k?.c ? i : -1)).filter((i) => i >= 0);
    if (!list.includes(chartBed)) chartBed = list[0] ?? 0;
    const k = cases[chartBed];
    if (!k?.c) {
      body.innerHTML = `<div class="ward-head"><b>eChart</b><small>No patients assigned yet.</small></div><button class="btn violet wide" data-a="unit">‹ Back to the unit</button>`;
      return;
    }
    const p = k.c.patient;
    const entries = k.history.flatMap((h) => h.rows.filter((r) => CHART_KINDS.has(r.kind || '')).map((r) => ({ ...r, time: h.time }))).reverse();
    const vitalsLog = k.history.map((h) => ({ time: h.time, rows: h.rows.filter((r) => !r.kind) })).filter((h) => h.rows.length).reverse();
    body.innerHTML = `
      <div class="ward-tabs scrollx">${list.map((i) => `<button class="${i === chartBed ? 'on' : ''}" data-a="chartbed" data-bed="${i}">Bed ${i + 1} · ${esc(cases[i]!.c!.patient.name.split(' ').slice(-1)[0])}</button>`).join('')}</div>
      <div class="pt-card">
        <div class="pt-top"><b>${esc(p.name)}</b><span>${p.age} · ${esc(p.sex)} · ${p.weightKg} kg</span></div>
        <div class="pt-flags"><span class="allergy">⚠️ ${esc(p.allergies)}</span><span>${esc(p.codeStatus)}</span></div>
        <p>${esc(p.background)}</p>
      </div>
      <details class="pt-mini"><summary>📞 Admission report</summary><p>${esc(k.c.handover)}</p></details>
      <div class="chart-sec"><small>🧪 Results, orders, MAR & notes</small>
        ${entries.length ? `<div class="dlist">${entries.map((d) => `<div class="drow f-${d.flag}"><span class="dk">${KIND_ICON[d.kind || ''] || '•'}</span><b>${esc(d.label)}</b><span class="dv">${esc(d.value)}</span><em class="dt">${esc(d.time)}</em></div>`).join('')}</div>` : '<p class="narr">Nothing charted yet.</p>'}
      </div>
      ${vitalsLog.length ? `<div class="chart-sec"><small>📈 Vital signs flowsheet</small>${trendsHTML(k.history)}${vitalsLog.map((h) => `<div class="flow"><em>${esc(h.time)}</em>${h.rows.map((v) => `<span class="f-${v.flag}">${esc(v.label)} <b>${esc(v.value)}</b></span>`).join('')}</div>`).join('')}</div>` : ''}
      <button class="btn violet wide" data-a="unit">‹ Back to the unit</button>`;
  }

  /** Messages stack, so a charge nurse's note and an alarm don't cover each other. */
  function toast(msg: string) {
    const x = el(`<div class="ward-toast">${esc(msg)}</div>`);
    toasts.appendChild(x);
    while (toasts.children.length > 3) toasts.firstElementChild!.remove();
    setTimeout(() => x.remove(), 3200 + Math.min(3000, msg.length * 30));
  }

  // ── Input ──
  wireVisuals(view);

  function picked(p: Pick) {
    if (fatal) return;
    if (p.kind === 'station') return void go({ kind: 'station' });
    const i = p.bed;
    if (!atBed(i)) return void go({ kind: 'bed', bed: i });
    // Already at this bed: tapping the monitor or the pump looks at it.
    const k = cases[i];
    if (k?.phase === 'active') { tab = p.kind === 'monitor' ? 'monitor' : p.kind === 'pump' ? 'pump' : 'look'; render(); }
  }
  scene.onPick = picked;

  /** What the nurse is looking at, for a report about it. */
  function flagTarget() {
    const k = where.kind === 'bed' ? cases[where.bed] : null;
    if (!k?.c || !k.stage) return null;
    const kind = k.phase === 'discharge' ? 'debrief' : 'question';
    return { kind, ref: k.c.id, title: `${o.dept.name}: ${k.c.title}${k.stage.question ? ` · ${k.stage.question.prompt.slice(0, 120)}` : ''}`, simId: k.c.id, turn: k.n - 1, snapshot: { stage: k.stage, answered: k.answered } };
  }

  actions(view, {
    exit: () => guard.ask(),
    mood: () => toast(`${PACE[mood()].icon} ${PACE[mood()].name}${shownNote ? `: ${shownNote}` : ''}`),
    gobed: (b) => void go({ kind: 'bed', bed: Number(b.dataset.bed) }),
    unit: () => { if (where.kind === 'station' || where.kind === 'bed') { where = { kind: 'home' }; if (coop) void link!.act('move', { spot: 'home' }).catch(() => {}); renderUnit(); } },
    station: () => void go({ kind: 'station' }),
    chartbed: (b) => { chartBed = Number(b.dataset.bed); renderStation(); },
    tab: (b) => { tab = b.dataset.tab as Tab; render(); panel.scrollTop = 0; },
    assess: (b) => bedOp('assess', Number(b.dataset.bed)),
    continue: () => { if (where.kind === 'bed') { where = { kind: 'home' }; renderUnit(); } },
    discharge: (b) => bedOp('discharge', Number(b.dataset.bed)),
    retrybed: (b) => {
      const i = Number(b.dataset.bed);
      const k = cases[i];
      if (k?.c) { k.phase = 'settling'; k.dueAt = t; fetchNext(i); render(); }
      else { cases[i] = null; admit(i); render(); }
    },
    retryall: () => { fatal = ''; for (let i = 0; i < BEDS; i++) { cases[i] = null; scene.setPatient(i, false); } lastAdmit = -999; render(); },
    flag: () => { const f = flagTarget(); if (f) openFlag(view, f); },
    guide: () => { const k = where.kind === 'bed' ? cases[where.bed] : null; if (k?.c) openGuide({ kind: 'case', simId: k.c.id, turn: k.n - 1 }, k.c.title); },
    hand: (b) => void hud?.callHelp('hand', Number(b.dataset.bed)),
    code: (b) => void hud?.callHelp('code', Number(b.dataset.bed)),
    cover: () => void hud?.callHelp('cover', 0),
    invite: () => void shareInvite(link!.room.code, toast),
    endall: () => {
      if (!confirm('End the shift for everyone? You\'ll all see the shift report.')) return;
      const summary = { team: teamPoints, discharged: finished };
      void link!.act('end', { summary }).catch((e) => toast(String((e as Error).message)));
    },
  });

  async function leave() {
    if (coop) {
      if (link!.isHost && link!.room.members.length <= 1) await link!.act('end', {}).catch(() => {});
      await link!.leave();
    }
    o.onExit();
  }
  function close() { link?.close(); o.onExit(); }

  function begin() {
    started = true;
    requestPlan();
    drawHud();
    render();
    if (!coop) toast('Your shift starts. A patient is being admitted to Bed 1.');
    else toast(host() ? '👑 You\'re the charge nurse: the unit\'s pace runs from your app.' : `🏥 You're on the shift with ${link!.room.members.filter((m) => m.sub !== me).map((m) => m.name.split(' ')[0]).join(', ') || 'your team'}.`);
    director();
  }

  if (coop) {
    // Catch up on everything that happened before this nurse arrived, then play.
    link!.onEvent(onRoomEvent);
    render();
    void link!.start().then(() => {
      for (const m of link!.room.members) if (m.sub !== me) scene.addMate(m.sub, m.color, m.initials);
      // Teammates go to where they were when this nurse arrived.
      for (const [sub, spot] of lastSpot) scene.walkMate(sub, spot);
      begin();
      takeOver();
      updateChart();
      render();
    }).catch(() => { toast('Couldn\'t reach the shift. Check your connection.'); });
  } else if (!save.simLevel) chooseStart(view, (lv) => { level = lv; save.simLevel = lv; persist(); begin(); }, o.onExit);
  else begin();

  return () => {
    guard.dispose();
    clearInterval(directorTimer);
    tickers.delete(tick);
    cases.forEach((k) => k?.card?.stop());
    hud?.dispose();
    link?.close();
    stopLayout();
    setScene(null);
  };
}
