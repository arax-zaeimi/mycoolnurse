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
import {
  startCase, nextStage, sendAnswer, markSeen, planShift, SimError, SIM_ERRORS,
  type Mood, type ShiftPhase, type ShiftPlan,
  type SimCase, type SimNext, type SimStage, type SimAnswer, type AnswerIn, type SimRow,
} from '../net/sim';

export interface WardOpts { dept: Dept; onExit: () => void }

type Phase = 'admitting' | 'handover' | 'active' | 'settling' | 'discharge' | 'error';
type Tab = 'look' | 'talk' | 'monitor' | 'pump' | 'decide';
type Where = Spot | { kind: 'moving'; to: Spot };

interface Case {
  bed: number;
  phase: Phase;
  c: SimCase | null;
  stage: SimStage | null;
  n: number;
  /** The next stage, being written while the nurse is elsewhere. */
  next: Promise<SimNext> | null;
  ready: SimNext | null;
  /** Shift time (s) when the next development may show. */
  dueAt: number;
  /** When the current alert started, for the waiting time over the bed. */
  alertAt: number;
  seen: boolean;
  card: QuestionCard | null;
  answered: { a: AnswerIn; r: SimAnswer } | null;
  history: { time: string; rows: SimRow[] }[];
  error: string;
  admittedAt: number;
  /** Who is in the bed (a key the server knows): the case's patient matches the character. */
  cast: string;
}

const BEDS = 2;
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
function localPlan(level: number): ShiftPlan {
  const moods: Mood[] = level < 2 ? ['quiet', 'steady', 'steady', 'busy'] : level < 3.5 ? ['quiet', 'steady', 'busy', 'busy', 'chaotic'] : ['steady', 'busy', 'chaotic', 'chaotic', 'quiet'];
  const phases = Array.from({ length: 4 }, (): ShiftPhase => {
    const mood = moods[Math.floor(Math.random() * moods.length)];
    const twist = Math.random() < (mood === 'quiet' ? 0.15 : mood === 'chaotic' ? 0.7 : 0.35) ? TWIST_KEYS[Math.floor(Math.random() * TWIST_KEYS.length)] : 'none';
    return { minutes: Math.round(rand(2, 6)), mood, note: '', admit: mood !== 'quiet' || Math.random() < 0.3, twist, twistBed: Math.random() < 0.5 ? 1 : 2 };
  });
  return { huddle: '', phases };
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function runWard(root: HTMLElement, o: WardOpts) {
  const scene = new WardScene();
  setScene(scene);
  const view = el(`
  <section class="screen sim ward" style="--dept:${o.dept.color};--dept-d:${o.dept.dark}">
    <div class="sim-hud">
      <button class="icon-btn" data-a="exit" aria-label="End shift">←</button>
      <div class="sim-lv"><small data-tier></small><div class="lv-bar"><i data-lvbar></i></div></div>
      <div class="score-box"><b data-pts>0</b><small>points</small></div>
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

  let level = save.simLevel || 2.2;
  let points = 0, finished = 0;
  let t = 0;                       // shift time, seconds
  let where: Where = { kind: 'home' };
  let tab: Tab = 'look';
  let chartBed = 0;
  let lastAdmit = -999;
  let started = false;
  let fatal = '';
  const cases: (Case | null)[] = Array(BEDS).fill(null);
  // The shift plan: phases still to come, the one running, and surprises waiting for a bed.
  const queue: { phase: ShiftPhase; huddle: string }[] = [];
  let phase: ShiftPhase | null = null;
  let phaseEnd = 0, part = 0, planRetryAt = 0;
  let planning: Promise<ShiftPlan> | null = null;
  const twists: (string | null)[] = Array(BEDS).fill(null);
  const mood = (): Mood => phase?.mood ?? 'steady';
  const moodEl = $(view, '[data-mood]');

  // Leaving loses the patients in the beds: ask first (the ← button and the back gesture).
  const guard = guardExit(view, {
    hasProgress: () => cases.some((k) => !!k?.c && k.phase !== 'discharge'), onExit: o.onExit, what: 'this shift',
    lose: 'Your patients and the decisions in progress will be lost, and the cases can\'t be picked up again. Points you\'ve already earned are kept.',
  });

  // ── HUD, panel size, bubbles ──

  const hud = () => {
    $(view, '[data-tier]').textContent = `Level ${level.toFixed(1)} · ${tierName(level)}`;
    $(view, '[data-lvbar]').style.width = `${((level - 1) / 4) * 100}%`;
    $(view, '[data-pts]').textContent = points.toLocaleString();
  };
  /** The panel's height (fraction of the screen); the 3D view centres above it. */
  function setPanel(f: number) {
    panel.style.top = `${Math.round((1 - f) * 100)}%`;
    scene.panel = f;
    scene.top = Math.min(0.25, hudBottom() / (view.clientHeight || window.innerHeight));
    scene.resize(view.clientWidth || window.innerWidth, view.clientHeight || window.innerHeight);
  }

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
        if (k.seen) return k.answered ? null : ['wait', `⏳ Waiting for your decision · ${mmss(wait)}`];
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
      // A bed off the side of the screen: its alert sticks to that edge, pointing the way.
      const label = a.offscreen < 0 ? `◀ Bed ${i + 1}: ${info[1]}` : a.offscreen > 0 ? `Bed ${i + 1}: ${info[1]} ▶` : info[1];
      if (b.textContent !== label) b.textContent = label;
      // Keep the bubble on screen and below the top bar.
      const half = b.offsetWidth / 2 + 8;
      const x = Math.min(Math.max(a.x, half), view.clientWidth - half);
      // Edge alerts get their own row each, so two never cover each other.
      const y = a.offscreen ? hudBottom() + b.offsetHeight + 60 + i * (b.offsetHeight + 8) : Math.max(a.y, hudBottom() + b.offsetHeight + 10);
      b.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }
  };
  const hudEl = $(view, '.sim-hud');
  const hudBottom = () => hudEl.offsetTop + hudEl.offsetHeight;
  tickers.add(tick);

  // ── Moving around ──

  const atBed = (i: number) => where.kind === 'bed' && where.bed === i;
  const urgent = (i: number) => { const k = cases[i]; return !!k && k.phase === 'active' && !k.seen && !!k.stage && k.stage.status.stability < 45; };

  async function go(spot: Spot) {
    if (where.kind !== 'moving' && sameSpot(where, spot)) return render();
    const run = spot.kind === 'bed' && urgent(spot.bed);
    where = { kind: 'moving', to: spot };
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

  // ── Admissions, and the cases moving on (the director) ──

  /** A different character from whoever is in the other bed. */
  function pickCast() {
    if (!TOYS) return 'older-man';
    const taken = new Set(cases.map((c) => c?.cast));
    const free = TOY_CASTS.filter((c) => !taken.has(c));
    return free[Math.floor(Math.random() * free.length)];
  }

  async function admit(i: number) {
    const cast = pickCast();
    const k: Case = {
      bed: i, phase: 'admitting', c: null, stage: null, n: 0, next: null, ready: null, dueAt: 0, alertAt: t,
      seen: false, card: null, answered: null, history: [], error: '', admittedAt: t, cast,
    };
    cases[i] = k;
    lastAdmit = t;
    scene.setPatient(i, true, patientModel(cast));
    scene.setStatus(i, 'waiting');
    refresh(i);
    try {
      k.c = await startCase({ unit: o.dept.id, focus: 'clinical', level, avoid: save.simRecent, cast });
      if (cases[i] !== k) return;
      save.simRecent = [k.c.title, ...save.simRecent.filter((x) => x !== k.c!.title)].slice(0, 5);
      persist();
      k.phase = 'handover';
      k.alertAt = t;
      fetchNext(k);
      sfx.alarm();
      toast(`🆕 Bed ${i + 1}: new admission. Report is ready.`);
      updateChart();
      refresh(i);
    } catch (e) {
      const code = e instanceof SimError ? e.code : 'network';
      // Nothing can work without the server: say so once, plainly.
      if (['off', 'ai_unavailable', 'network', 'offline', 'daily_limit', 'guest_daily_limit'].includes(code) && !cases.some((c) => c && c !== k && c.c)) {
        fatal = SIM_ERRORS[code] + (e instanceof SimError && e.detail ? `<small class="sim-detail">${esc(e.detail)}</small>` : '');
      }
      k.phase = 'error';
      k.error = SIM_ERRORS[code] || 'Something went wrong.';
      refresh(i);
    }
  }

  function fetchNext(k: Case) {
    // A surprise from the shift plan, waiting for this bed, happens in this development.
    const twist = twists[k.bed] ?? undefined;
    twists[k.bed] = null;
    const p = nextStage(k.c!.id, twist);
    k.next = p;
    k.ready = null;
    p.then((r) => { if (k.next === p) { k.ready = r; k.next = null; } })
      .catch((e) => { if (k.next !== p) return; k.next = null; k.phase = 'error'; k.error = SIM_ERRORS[e instanceof SimError ? e.code : 'network'] || 'Something went wrong.'; refresh(k.bed); });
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
      if (crisis || r.stage.status.trend === 'worse') { sfx.alarm(); buzz(30); }
      if (!atBed(k.bed)) toast(crisis ? `🚨 Bed ${k.bed + 1}: the monitor is alarming!` : `⚠️ Bed ${k.bed + 1}: ${k.c!.patient.name.split(' ')[0]} needs you.`);
      else { see(k); tab = 'look'; }
    }
    updateChart();
    refresh(k.bed);
  }

  // ── The shift plan (the AI's, or a local one if that fails) ──

  function requestPlan() {
    if (planning || t < planRetryAt || fatal) return;
    part++;
    const p = planShift({ unit: o.dept.id, level, part, after: phase?.mood });
    planning = p;
    p.then((r) => queuePlan(r))
      .catch(() => { planRetryAt = t + 90; if (!queue.length) queuePlan(localPlan(level)); })
      .finally(() => { if (planning === p) planning = null; });
  }
  function queuePlan(r: ShiftPlan) {
    r.phases.forEach((ph, i) => queue.push({ phase: ph, huddle: i === 0 ? r.huddle : '' }));
    if (!phase) nextPhase();
  }

  function nextPhase() {
    const item = queue.shift();
    if (!item) return;
    const before = mood();
    phase = item.phase;
    phaseEnd = t + phase.minutes * 60;
    const pace = PACE[phase.mood];
    moodEl.hidden = false;
    moodEl.className = `ward-mood m-${phase.mood}`;
    moodEl.textContent = `${pace.icon} ${pace.name}`;
    const say = item.huddle || phase.note;
    if (say && started) toast(`📋 Charge nurse: ${say}`);
    // A faster pace brings what is settling forward.
    if (pace.develop[1] < PACE[before].develop[1]) {
      for (const k of cases) if (k?.phase === 'settling') k.dueAt = Math.min(k.dueAt, t + rand(...pace.develop));
    }
    // The surprise goes to its bed, or to whoever is in the other one.
    if (phase.twist !== 'none') {
      const want = phase.twistBed - 1;
      const bed = cases[want]?.c ? want : cases.findIndex((k) => !!k?.c);
      if (bed >= 0) twists[bed] = phase.twist;
    }
    if (queue.length <= 1) requestPlan();
    if (where.kind === 'home') render();
  }

  /** Runs every second: moves the shift plan on, and brings in developments and admissions as the pace allows. */
  function director() {
    t += 1;
    if (phase && t >= phaseEnd) { if (queue.length) nextPhase(); else requestPlan(); }
    if (!phase && !planning) requestPlan();
    for (const k of cases) {
      if (k?.phase === 'settling' && k.ready && t >= k.dueAt) present(k, k.ready);
    }
    const free = cases.findIndex((k) => !k);
    if (free < 0 || fatal) return;
    const busy = cases.filter(Boolean) as Case[];
    // The first patient arrives at once (and an empty unit gets one once the bed is clean).
    if (!busy.length) { if (t - lastAdmit >= 25) admit(free); return; }
    const crisis = busy.some((k) => k.phase === 'active' && k.stage && k.stage.status.stability < 45);
    const admitting = busy.some((k) => k.phase === 'admitting');
    const settled = busy.every((k) => k.seen || k.answered || k.phase === 'settling');
    // Quiet and steady stretches wait until the nurse has got going and nothing is on fire;
    // busy and chaotic ones send patients up regardless, as a real shift does.
    const calm = mood() === 'quiet' || mood() === 'steady';
    const allowed = phase ? phase.admit : true;
    if (!admitting && allowed && t - lastAdmit >= PACE[mood()].admitGap && (!calm || (!crisis && settled))) admit(free);
  }
  const directorTimer = window.setInterval(() => { if (started) director(); }, 1000);

  // ── Answering ──

  async function submit(k: Case, a: AnswerIn) {
    k.card!.sending(true);
    try {
      const r = await sendAnswer(k.c!.id, a);
      k.answered = { a, r };
      level = r.level;
      save.simLevel = level;
      points += r.points;
      hud();
      persist();
      if (r.score >= 0.99) { sfx.correct(); buzz(25); scene.nurse.setMood('cheer', 1.4); } else if (r.score >= 0.5) sfx.star(); else { sfx.wrong(); buzz([40, 60, 40]); scene.nurse.setMood('oops', 1.4); }
      // The case moves on in the background; the next development shows after a while.
      k.phase = 'settling';
      k.dueAt = t + rand(...PACE[mood()].develop);
      fetchNext(k);
      scene.setStatus(k.bed, 'calm');
      if (atBed(k.bed)) render();
    } catch (e) {
      k.card!.sending(false);
      toast(SIM_ERRORS[e instanceof SimError ? e.code : 'network'] || 'Couldn\'t send that. Try again.');
    }
  }

  function finishCase(k: Case, r: SimNext) {
    const sum = r.summary!;
    level = sum.level;
    save.simLevel = level;
    const stars = sum.accuracy >= 0.9 ? 3 : sum.accuracy >= 0.7 ? 2 : sum.accuracy >= 0.4 ? 1 : 0;
    save.xp += Math.round(sum.points / 8) + 20;
    save.shifts++;
    save.simCases++;
    recordBest('unitShift', o.dept.id, stars);
    persist();
    hud();
    finished++;
    k.answered = null;
    (k as Case & { stars?: number }).stars = stars;
  }

  function discharge(i: number) {
    cases[i]?.card?.stop();
    cases[i] = null;
    scene.setPatient(i, false);
    scene.setStatus(i, 'empty');
    lastAdmit = Math.max(lastAdmit, t - 15); // the bed is cleaned before the next admission
    updateChart();
    go({ kind: 'home' });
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
    if (where.kind === 'bed' && where.bed !== i) return;
    const k = cases[i];
    if (atBed(i) && tab === 'decide' && k?.card && !k.answered) return;
    render();
  }

  function render() {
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

  function census(i: number) {
    const k = cases[i];
    if (!k) return `<div class="census empty"><b>Bed ${i + 1}</b><span>Empty${t - lastAdmit < 40 ? ' · being cleaned' : ''}</span></div>`;
    const p = k.c?.patient;
    const st = k.stage?.status;
    const info = bubbleFor(k);
    return `<button class="census ${info?.[0] || ''}" data-a="gobed" data-bed="${i}">
      <b>Bed ${i + 1}</b>
      <span>${p ? `${esc(p.name)} · ${p.age}` : 'Admission on its way…'}</span>
      ${st ? `<div class="stab mini"><i style="width:${st.stability}%;--h:${Math.round(st.stability * 1.2)}"></i></div>` : ''}
      <em>${info ? esc(info[1].replace(/ · \d+:\d+$/, '')) : k.phase === 'settling' ? '🙂 Settled for now' : ''}</em>
    </button>`;
  }

  function renderUnit() {
    scene.setView({ kind: 'overview' });
    setPanel(0.36);
    body.innerHTML = `
      <div class="ward-head"><b>${esc(o.dept.full)}</b><small>${phase?.note ? `📋 ${esc(phase.note)}` : 'Tap a bed, or a patient below. Alerts show over the beds.'}</small></div>
      <div class="census-list">${cases.map((_, i) => census(i)).join('')}</div>
      <button class="btn violet wide" data-a="station">🖥️ Go to the station (charts)</button>`;
  }

  function renderBed(i: number) {
    const k = cases[i];
    if (!k) { setPanel(0.3); body.innerHTML = `<div class="ward-head"><b>Bed ${i + 1}</b><small>The bed is empty and being cleaned.</small></div><button class="btn violet wide" data-a="unit">‹ Back to the unit</button>`; return; }
    if (k.phase === 'admitting') { setPanel(0.3); body.innerHTML = `<div class="sim-wait"><div class="spin"></div><b>The patient is being brought up…</b><small>Report will be ready in a moment.</small></div><button class="btn violet wide" data-a="unit">‹ Back to the unit</button>`; return; }
    if (k.phase === 'error') {
      setPanel(0.36);
      body.innerHTML = `<div class="sim-wait"><div class="big-ic">⚠️</div><b>${esc(k.error)}</b><div class="row"><button class="btn teal" data-a="retrybed" data-bed="${i}">Try again</button><button class="btn violet" data-a="unit">Back</button></div></div>`;
      return;
    }
    const c = k.c!, p = c.patient;
    const head = `
      <div class="pt-strip">
        <div><b>${esc(p.name)}</b><span>${p.age} · ${esc(p.sex)} · ${p.weightKg} kg · Bed ${i + 1}</span></div>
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
        <button class="btn big teal wide" data-a="assess" data-bed="${i}">${k.ready ? 'Go in and assess ›' : '<span class="spin sm"></span> Getting the patient settled…'}</button>
        <button class="btn violet wide" data-a="unit">‹ Back to the unit</button>`;
      if (!k.ready) k.next?.then(() => { if (atBed(i) && cases[i] === k && k.phase === 'handover') render(); });
      return;
    }
    if (k.phase === 'discharge') return renderDebrief(k);
    if (k.phase === 'settling') {
      setPanel(0.55);
      const a = k.answered;
      if (a && k.stage?.question) {
        body.innerHTML = `${head}${feedbackHTML(k.stage.question, a.a, a.r, 'Done here ›')}`;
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
      tb.innerHTML = s.vitals.length ? `<div class="vgrid">${s.vitals.map((v) => `<div class="vt f-${v.flag}"><small>${esc(v.label)}</small><b>${esc(v.value)}</b></div>`).join('')}</div>` : '<p class="narr">No new readings on the monitor.</p>';
    } else if (tab === 'pump') {
      const pr = pumpReadings(s.data);
      tb.innerHTML = pr.length ? `<div class="dlist">${rows(pr)}</div>` : '<p class="narr">Nothing is infusing right now.</p>';
    } else {
      if (!s.question) { tb.innerHTML = '<p class="narr">Nothing to decide right now.</p>'; return; }
      k.card ??= new QuestionCard(s.question, (a) => submit(k, a));
      tb.appendChild(k.card.el);
    }
  }

  function renderDebrief(k: Case) {
    setPanel(0.62);
    const s = k.stage!, d = s.debrief!;
    const stars = (k as Case & { stars?: number }).stars ?? 0;
    const li = (xs: string[]) => xs.map((x) => `<li>${esc(x)}</li>`).join('');
    body.innerHTML = `
      <div class="debrief">
        <div class="res-stars">${[0, 1, 2].map((i) => `<span class="st" style="animation-delay:${0.2 + i * 0.2}s">${i < stars ? '★' : '☆'}</span>`).join('')}</div>
        <h2 class="sim-title">${esc(k.c!.title)}</h2>
        <div class="teach"><small>🏥 Outcome</small><p>${esc(d.outcome)}</p></div>
        <div class="teach"><small>🔍 What was going on</small><p>${esc(d.summary)}</p></div>
        ${d.strengths.length ? `<div class="dsec good"><small>💪 You did well</small><ul>${li(d.strengths)}</ul></div>` : ''}
        ${d.gaps.length ? `<div class="dsec gap"><small>🎯 To sharpen</small><ul>${li(d.gaps)}</ul></div>` : ''}
        ${d.pearls.length ? `<div class="dsec pearl"><small>💎 Clinical pearls</small><ul>${li(d.pearls)}</ul></div>` : ''}
        <p class="disclaimer">AI-written case for learning. Real patients: follow your orders, the product monograph, your regulator's standards and your hospital's policies.</p>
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
      <div class="ward-tabs">${list.map((i) => `<button class="${i === chartBed ? 'on' : ''}" data-a="chartbed" data-bed="${i}">Bed ${i + 1} · ${esc(cases[i]!.c!.patient.name.split(' ').slice(-1)[0])}</button>`).join('')}</div>
      <div class="pt-card">
        <div class="pt-top"><b>${esc(p.name)}</b><span>${p.age} · ${esc(p.sex)} · ${p.weightKg} kg</span></div>
        <div class="pt-flags"><span class="allergy">⚠️ ${esc(p.allergies)}</span><span>${esc(p.codeStatus)}</span></div>
        <p>${esc(p.background)}</p>
      </div>
      <details class="pt-mini"><summary>📞 Admission report</summary><p>${esc(k.c.handover)}</p></details>
      <div class="chart-sec"><small>🧪 Results, orders, MAR & notes</small>
        ${entries.length ? `<div class="dlist">${entries.map((d) => `<div class="drow f-${d.flag}"><span class="dk">${KIND_ICON[d.kind || ''] || '•'}</span><b>${esc(d.label)}</b><span class="dv">${esc(d.value)}</span><em class="dt">${esc(d.time)}</em></div>`).join('')}</div>` : '<p class="narr">Nothing charted yet.</p>'}
      </div>
      ${vitalsLog.length ? `<div class="chart-sec"><small>📈 Vital signs flowsheet</small>${vitalsLog.map((h) => `<div class="flow"><em>${esc(h.time)}</em>${h.rows.map((v) => `<span class="f-${v.flag}">${esc(v.label)} <b>${esc(v.value)}</b></span>`).join('')}</div>`).join('')}</div>` : ''}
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

  function picked(p: Pick) {
    if (fatal) return;
    if (p.kind === 'station') return go({ kind: 'station' });
    const i = p.bed;
    if (!atBed(i)) return go({ kind: 'bed', bed: i });
    // Already at this bed: tapping the monitor or the pump looks at it.
    const k = cases[i];
    if (k?.phase === 'active') { tab = p.kind === 'monitor' ? 'monitor' : p.kind === 'pump' ? 'pump' : 'look'; render(); }
  }
  scene.onPick = picked;

  actions(view, {
    exit: () => guard.ask(),
    mood: () => { if (phase) toast(`${PACE[phase.mood].icon} ${PACE[phase.mood].name}${phase.note ? `: ${phase.note}` : ''}`); },
    gobed: (b) => go({ kind: 'bed', bed: Number(b.dataset.bed) }),
    unit: () => { if (where.kind === 'station' || where.kind === 'bed') { where = { kind: 'home' }; renderUnit(); } },
    station: () => go({ kind: 'station' }),
    chartbed: (b) => { chartBed = Number(b.dataset.bed); renderStation(); },
    tab: (b) => { tab = b.dataset.tab as Tab; render(); panel.scrollTop = 0; },
    assess: (b) => {
      const k = cases[Number(b.dataset.bed)];
      if (!k?.ready) return;
      present(k, k.ready);
    },
    continue: () => { if (where.kind === 'bed') { const k = cases[where.bed]; if (k) k.answered = null; where = { kind: 'home' }; renderUnit(); } },
    discharge: (b) => discharge(Number(b.dataset.bed)),
    retrybed: (b) => { const i = Number(b.dataset.bed); const k = cases[i]; if (k?.c) { k.phase = 'settling'; k.dueAt = t; fetchNext(k); render(); } else { cases[i] = null; admit(i); render(); } },
    retryall: () => { fatal = ''; cases.fill(null); for (let i = 0; i < BEDS; i++) scene.setPatient(i, false); lastAdmit = -999; render(); },
  });

  function begin() {
    started = true;
    requestPlan();
    hud();
    render();
    toast('Your shift starts. A patient is being admitted to Bed 1.');
    director();
  }
  if (!save.simLevel) chooseStart(view, (lv) => { level = lv; save.simLevel = lv; persist(); begin(); }, o.onExit);
  else begin();

  return () => {
    guard.dispose();
    clearInterval(directorTimer);
    tickers.delete(tick);
    cases.forEach((k) => k?.card?.stop());
    setScene(null);
  };
}

