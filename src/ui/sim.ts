// A live shift: AI-written patient cases that unfold one decision at a time, in the 3D ward.
//
// Each case: handover → several stages (new data, a question) → a debrief. The server writes
// every stage from what the nurse did before, grades, and moves the difficulty level (1 to 5)
// by how well and how fast they answered: fast, right answers bring harder cases.
import { UnitScene } from '../engine/unitScene';
import { setScene } from '../engine/gfx';
import type { Dept } from '../data/departments';
import { save, persist, recordBest } from '../core/store';
import { sfx, buzz } from '../core/fx';
import { el, $, actions, confetti, countUp } from './dom';
import { esc } from './html';
import {
  startCase, nextStage, sendAnswer, SimError, SIM_ERRORS,
  type Focus, type SimCase, type SimNext, type SimAnswer, type SimStage, type AnswerIn, type SimRow,
} from '../net/sim';
import { QuestionCard, feedbackHTML, quotesHTML, KIND_ICON } from './caseQuestion';
import { openFlag, flagButtonHTML } from './flag';
import { guardExit } from './exitGuard';
import { sideMode, onLayout } from './layout';
import { stageStrip } from './ecg';
import { wireVisuals, trendsHTML } from './visuals';
import { openGuide } from './guide';

export interface SimOpts {
  dept: Dept;
  focus: Focus;
  /** Standards cases: the province and its regulator pages. */
  province?: string;
  urls?: string[];
  label?: string;
  onExit: () => void;
}

const BED = 2;
const TIER_NAMES = ['Novice', 'Advanced beginner', 'Competent', 'Proficient', 'Expert'];
const tierName = (lv: number) => TIER_NAMES[Math.min(4, Math.max(0, Math.round(lv) - 1))];
const FOCUS_LABEL: Record<Focus, string> = { clinical: 'Clinical judgment', pharm: 'Pharmacology & calcs', ngn: 'NCLEX case study', standards: 'Practice standards' };

/** Where nurses start, before the level adapts to them. */
export const STARTS = [
  { level: 1.3, label: 'Nursing student or new grad', icon: '🎓' },
  { level: 2.2, label: '1 to 2 years of practice', icon: '🌱' },
  { level: 3, label: '3 to 5 years', icon: '🩺' },
  { level: 3.8, label: 'Experienced specialty nurse', icon: '⭐' },
  { level: 4.5, label: 'Expert, educator or charge nurse', icon: '🏆' },
];

export function runSim(root: HTMLElement, o: SimOpts) {
  const scene = new UnitScene(o.dept);
  setScene(scene);
  const view = el(`
  <section class="screen sim" style="--dept:${o.dept.color};--dept-d:${o.dept.dark}">
    <div class="sim-hud">
      <button class="icon-btn" data-a="exit" aria-label="End shift">←</button>
      <div class="sim-lv"><small data-tier></small><div class="lv-bar"><i data-lvbar></i></div></div>
      <div class="score-box"><b data-pts>0</b><small>points</small></div>
    </div>
    <div class="sim-panel"><div class="sim-body" data-body></div></div>
  </section>`);
  root.appendChild(view);
  const body = $(view, '[data-body]');
  const panel = $(view, '.sim-panel');
  // Wide screens: the case is a column on the right (big.css); the unit centres beside it.
  const layout = () => {
    const side = sideMode();
    scene.margins.right = side ? panel.offsetWidth : 0;
    scene.margins.bottom = side ? 40 : 120;
    scene.resize(view.clientWidth || window.innerWidth, view.clientHeight || window.innerHeight);
  };
  requestAnimationFrame(layout);
  const stopLayout = onLayout(layout);

  let level = save.simLevel || 2.2;
  let shiftPoints = 0, cases = 0;
  let c: SimCase | null = null;
  let stage: SimStage | null = null;
  let n = 0;
  let history: { time: string; rows: SimRow[] }[] = []; // vital signs per stage, for the trends
  let card: QuestionCard | null = null;
  let pending: Promise<SimNext> | null = null; // the next stage, fetched while the nurse reads the feedback

  const hud = () => {
    $(view, '[data-tier]').textContent = `Level ${level.toFixed(1)} · ${tierName(level)}`;
    $(view, '[data-lvbar]').style.width = `${((level - 1) / 4) * 100}%`;
    $(view, '[data-pts]').textContent = shiftPoints.toLocaleString();
  };
  const top = () => { body.scrollTop = 0; panel.scrollTop = 0; };
  const bedState = (stability: number) => scene.setStatus(BED, stability < 45 ? 'crisis' : stability >= 75 ? 'stable' : 'calm');

  function loading(msg: string) {
    body.innerHTML = `<div class="sim-wait"><div class="spin"></div><b>${esc(msg)}</b><small>Nova is writing this case for your level. Expert cases on a large model can take a minute or two.</small><small class="sim-secs"></small></div>`;
    const t0 = Date.now(), el = body.querySelector<HTMLElement>('.sim-secs')!;
    const tick = setInterval(() => { if (!el.isConnected) return clearInterval(tick); const s = Math.round((Date.now() - t0) / 1000); if (s >= 5) el.textContent = `${s} s`; }, 1000);
  }
  function failed(e: unknown, retry: () => void) {
    const code = e instanceof SimError ? e.code : 'network';
    body.innerHTML = `<div class="sim-wait"><div class="big-ic">⚠️</div><b>${esc(SIM_ERRORS[code] || 'Something went wrong.')}</b>
      ${e instanceof SimError && e.detail ? `<small class="sim-detail">${esc(e.detail)}</small>` : ''}
      <div class="row"><button class="btn teal" data-a="retry">Try again</button><button class="btn violet" data-a="exit">Leave</button></div></div>`;
    retryFn = retry;
  }
  let retryFn = () => {};
  // A case under way (started, not yet debriefed) is lost by leaving: ask first.
  const guard = guardExit(view, {
    hasProgress: () => !!c && !stage?.debrief, onExit: o.onExit, what: 'this case',
    lose: 'The case you\'re in will be lost and can\'t be picked up again. Points you\'ve already earned are kept.',
  });

  // ── A new patient ──
  async function newCase() {
    c = null; stage = null; n = 0; pending = null; history = [];
    scene.setStatus(BED, 'crisis');
    sfx.alarm();
    loading('A new patient is arriving…');
    try {
      c = await startCase({ unit: o.dept.id, focus: o.focus, level, province: o.province, urls: o.urls, avoid: save.simRecent });
      save.simRecent = [c.title, ...save.simRecent.filter((t) => t !== c!.title)].slice(0, 5);
      persist();
      intro();
    } catch (e) { failed(e, newCase); }
  }

  function intro() {
    const p = c!.patient;
    scene.walkTo(BED);
    body.innerHTML = `
      <div class="sim-tag">${esc(FOCUS_LABEL[o.focus])}${o.label ? ' · ' + esc(o.label) : ''} · ${esc(c!.tier)}</div>
      <h2 class="sim-title">${esc(c!.title)}</h2>
      <p class="sim-setting">${esc(c!.setting)}</p>
      <div class="pt-card">
        <div class="pt-top"><b>${esc(p.name)}</b><span>${p.age} · ${esc(p.sex)} · ${p.weightKg} kg</span></div>
        <div class="pt-flags"><span class="allergy">⚠️ ${esc(p.allergies)}</span><span>${esc(p.codeStatus)}</span></div>
        <p>${esc(p.background)}</p>
      </div>
      <div class="handover"><small>📞 Handover</small><p>${esc(c!.handover)}</p></div>
      <button class="btn big teal wide" data-a="take">Take the patient ›</button>`;
    top();
    // Start writing stage 1 while the nurse reads the handover.
    pending = nextStage(c!.id);
    pending.catch(() => {});
  }

  async function showNext() {
    loading('Your patient…');
    try {
      const r = await (pending || nextStage(c!.id));
      pending = null;
      n = r.n;
      stage = r.stage;
      if (!r.done) history.push({ time: stage.time, rows: stage.vitals });
      if (r.done) return debrief(r);
      drawStage();
    } catch (e) { pending = null; failed(e, showNext); }
  }

  // ── A stage: what's happening, the data, the question ──
  function rows(list: SimRow[]) {
    return list.map((d) => `<div class="drow f-${d.flag}"><span class="dk">${KIND_ICON[d.kind || ''] || '•'}</span><b>${esc(d.label)}</b><span class="dv">${esc(d.value)}</span></div>`).join('');
  }
  function stageHead(s: SimStage) {
    const st = s.status.stability;
    const arrow = s.status.trend === 'better' ? '↗' : s.status.trend === 'worse' ? '↘' : '→';
    return `<div class="stage-head"><span class="clock">🕒 ${esc(s.time)}</span><span class="step">Decision ${n} of ~${c!.planned}</span>
        <div class="stab" title="Patient stability"><i style="width:${st}%;--h:${Math.round(st * 1.2)}"></i><em>${st} ${arrow}</em></div></div>`;
  }

  function drawStage() {
    const s = stage!;
    bedState(s.status.stability);
    if (s.status.trend === 'worse') { sfx.alarm(); buzz(20); }
    body.innerHTML = `
      ${stageHead(s)}
      <p class="narr">${esc(s.narrative)}</p>
      ${s.vitals.length ? `<div class="vgrid">${s.vitals.map((v) => `<div class="vt f-${v.flag}"><small>${esc(v.label)}</small><b>${esc(v.value)}</b></div>`).join('')}</div>` : ''}
      ${stageStrip(s.data, s.vitals)}
      ${s.data.length ? `<div class="dlist">${rows(s.data)}</div>` : ''}
      ${history.length > 1 ? `<details class="pt-mini"><summary>📈 Trends so far</summary>${trendsHTML(history)}</details>` : ''}
      <details class="pt-mini"><summary>📋 ${esc(c!.patient.name)}: chart & handover</summary><p>${esc(c!.patient.background)}</p><p><b>Allergies:</b> ${esc(c!.patient.allergies)} · ${esc(c!.patient.codeStatus)} · ${c!.patient.weightKg} kg</p><p>${esc(c!.handover)}</p></details>
`;
    card?.stop();
    card = new QuestionCard(s.question!, submit);
    body.appendChild(card.el);
    body.insertAdjacentHTML('beforeend', flagButtonHTML('Something wrong with this question?'));
    top();
  }

  async function submit(a: AnswerIn) {
    card!.sending(true);
    try {
      const r = await sendAnswer(c!.id, a);
      // The next stage starts being written now, while the nurse reads the rationale.
      pending = nextStage(c!.id);
      pending.catch(() => {});
      feedback(a, r);
    } catch (e) {
      card!.sending(false);
      const code = e instanceof SimError ? e.code : 'network';
      if (code === 'case_gone') return failed(e, newCase);
      toast(SIM_ERRORS[code] || 'Couldn\'t send that. Try again.');
    }
  }

  function feedback(a: AnswerIn, r: SimAnswer) {
    const q = stage!.question!;
    level = r.level;
    save.simLevel = level;
    shiftPoints += r.points;
    hud();
    persist();
    if (r.score >= 0.99) { sfx.correct(); buzz(25); scene.nurse.setMood('cheer', 1.4); } else if (r.score >= 0.5) sfx.star(); else { sfx.wrong(); buzz([40, 60, 40]); scene.nurse.setMood('oops', 1.4); }
    $(view, '[data-q]').outerHTML = feedbackHTML(q, a, r);
    body.querySelector('.flag-btn')?.remove();
    body.insertAdjacentHTML('beforeend', flagButtonHTML('Something wrong in this explanation?'));
    setTimeout(() => $(view, '.fbox')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }

  // ── The end of a case ──
  function debrief(r: SimNext) {
    const d = r.stage.debrief!;
    const sum = r.summary!;
    bedState(r.stage.status.stability);
    level = sum.level;
    save.simLevel = level;
    cases++;
    const acc = Math.round(sum.accuracy * 100);
    const stars = sum.accuracy >= 0.9 ? 3 : sum.accuracy >= 0.7 ? 2 : sum.accuracy >= 0.4 ? 1 : 0;
    const xp = Math.round(sum.points / 8) + 20;
    save.xp += xp;
    save.shifts++;
    save.simCases++;
    recordBest('unitShift', o.dept.id, stars);
    persist();
    hud();
    if (stars === 3) { sfx.win(); confetti(view, 70); } else sfx.levelup();
    scene.nurse.setMood(stars >= 2 ? 'cheer' : 'oops', 4);
    const li = (xs: string[]) => xs.map((x) => `<li>${esc(x)}</li>`).join('');
    body.innerHTML = `
      ${stageHead(r.stage)}
      <div class="debrief">
        <div class="res-stars">${[0, 1, 2].map((i) => `<span class="st" style="animation-delay:${0.2 + i * 0.2}s">${i < stars ? '★' : '☆'}</span>`).join('')}</div>
        <h2 class="sim-title">${esc(c!.title)}</h2>
        <div class="stat-grid">
          <div><b data-n>0</b><small>points</small></div>
          <div><b>${acc}%</b><small>accuracy</small></div>
          <div><b>${sum.startLevel.toFixed(1)} → ${sum.level.toFixed(1)}</b><small>level</small></div>
          <div><b>+${xp}</b><small>XP</small></div>
        </div>
        <div class="teach"><small>🏥 Outcome</small><p>${esc(d.outcome)}</p></div>
        <div class="teach"><small>🔍 What was going on</small><p>${esc(d.summary)}</p></div>
        ${d.strengths.length ? `<div class="dsec good"><small>💪 You did well</small><ul>${li(d.strengths)}</ul></div>` : ''}
        ${d.gaps.length ? `<div class="dsec gap"><small>🎯 To sharpen</small><ul>${li(d.gaps)}</ul></div>` : ''}
        ${d.pearls.length ? `<div class="dsec pearl"><small>💎 Clinical pearls</small><ul>${li(d.pearls)}</ul></div>` : ''}
        ${history.length > 1 ? `<div class="teach"><small>📈 The patient's trends</small>${trendsHTML(history)}</div>` : ''}
        ${r.evidence?.length ? quotesHTML(r.evidence) : ''}
        ${sum.sources.length ? `<div class="srcs list"><small>Official sources used in this case</small>${sum.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener"><span>${esc(s.title)} ↗</span></a>`).join('')}</div>` : ''}
        ${flagButtonHTML('Something wrong in this debrief?')}
        <p class="disclaimer">AI-written case for learning. Real patients: follow your orders, the product monograph, your regulator's standards and your hospital's policies.</p>
        <button class="btn big teal wide" data-a="again">Next patient ›</button>
        <button class="btn violet wide" data-a="exit">End shift (${cases} ${cases === 1 ? 'patient' : 'patients'}, ${shiftPoints.toLocaleString()} pts)</button>
      </div>`;
    countUp($(body, '[data-n]'), sum.points, 900);
    top();
  }

  function toast(msg: string) {
    const t = el(`<div class="toast-solo">${esc(msg)}</div>`);
    view.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  // ── Input ──
  wireVisuals(view);
  actions(view, {
    exit: () => guard.ask(),
    retry: () => retryFn(),
    take: () => showNext(),
    continue: () => showNext(),
    again: () => newCase(),
    guide: () => { if (c && stage) openGuide({ kind: 'case', simId: c.id, turn: Math.max(0, n - 1) }, c.title); },
    flag: () => {
      if (!c || !stage) return;
      const q = stage.question;
      openFlag(view, { kind: stage.debrief ? 'debrief' : 'question', ref: c.id, title: `${o.dept.name}: ${c.title}${q ? ` · ${q.prompt.slice(0, 120)}` : ''}`, simId: c.id, turn: Math.max(0, n - 1), snapshot: { stage } });
    },
  });

  if (!save.simLevel) chooseStart(view, (lv) => { level = lv; save.simLevel = lv; persist(); hud(); newCase(); }, o.onExit);
  else { hud(); newCase(); }

  return () => { guard.dispose(); card?.stop(); stopLayout(); setScene(null); };
}

/** First live case: where to start. The level adapts from there. */
export function chooseStart(host: HTMLElement, done: (level: number) => void, cancel?: () => void) {
  const ov = el(`
  <div class="overlay open start-ov">
    <div class="card pop">
      <div class="intro-badge" style="--c:#2ee6c5">🩺</div>
      <h2>Where should we start?</h2>
      <p class="lead">Cases are written live by AI for your level. Answer well and fast and they get harder, all the way to expert ICU-level complexity. Struggle, and the cues get clearer.</p>
      <div class="starts">${STARTS.map((s) => `<button class="start-b" data-a="lv" data-lv="${s.level}"><span>${s.icon}</span><b>${esc(s.label)}</b><small>${tierName(s.level)}</small></button>`).join('')}</div>
      ${cancel ? '<button class="link" data-a="cancel">Back</button>' : ''}
    </div>
  </div>`);
  host.appendChild(ov);
  actions(ov, {
    lv: (b) => { ov.remove(); done(Number(b.dataset.lv)); },
    cancel: () => { ov.remove(); cancel?.(); },
  });
}
