// Ward Round: walk the unit as the nurse. Read the monitor and the chart, clean your hands, get
// the med from the cabinet, check the wristband, give it (hang and start it on the pump when it's
// an infusion), and clean your hands again on the way out. Rules live in round.ts.
import * as THREE from 'three';
import { setScene, tickers } from '../engine/gfx';
import { WardScene, type Hotspot, type ViewMode } from '../engine/real/wardScene';
import { artUrl } from '../engine/real/look';
import { MED, MEDS } from '../data/meds';
import type { Dept } from '../data/departments';
import { save, persist, medProg } from '../core/store';
import { sfx, buzz } from '../core/fx';
import { el, $, actions } from '../ui/dom';
import { esc } from '../ui/html';
import { answerQuiz } from '../ui/quiz';
import { ROUTE_LABEL } from '../ui/buddy';
import { rightPickSheet, wrongPickSheet, learnBlock } from './shiftSheets';
import {
  buildRound, splitVitals, heartRate, medOptions, enterBay, handHygiene, checkBand, give, leaveBay,
  bayPoints, roundStars, POINTS, type Bay,
} from './round';
import type { ShiftResult } from './shift';

const VIEW_KEY = 'mycoolnurse.wardView';

/** The monitor alarms only for its own out-of-range values (labs and scores are on the chart). */
const monitorAlarm = (b: Bay) => Object.values(splitVitals(b.c).monitor).some((x) => x?.bad);

interface Held { med: string; bed: number; mrn: string }

export function runWard(root: HTMLElement, dept: Dept, cb: { onDone: (r: ShiftResult) => void; onQuit: () => void; onRestart: () => void }) {
  const bays = buildRound(dept.id);
  const unitMeds = MEDS.filter((m) => m.depts.includes(dept.id)).map((m) => m.id);
  const scene = new WardScene(dept, bays.map((b) => {
    const v = splitVitals(b.c);
    return { name: `${b.p.name}`, values: v.monitor, hr: heartRate(b.c), alarm: monitorAlarm(b) };
  }));
  scene.setMode((localStorage.getItem(VIEW_KEY) as ViewMode) || 'eyes');
  setScene(scene);
  if (import.meta.env.DEV) Object.assign(window, { __ward: scene, __round: bays }); // for scripted checks

  const view = el(`
  <section class="screen ward" style="--dept:${dept.color}">
    <div class="ward-touch"></div>
    <div class="ward-top">
      <button class="icon-btn" data-a="pause" aria-label="Pause">⏸</button>
      <button class="ward-tasks" data-a="tasks"><b>${dept.emoji} ${dept.name} round</b><span class="ward-prog"></span></button>
      <button class="icon-btn view-btn" data-a="view" aria-label="Switch view"></button>
    </div>
    <div class="ward-list"></div>
    <div class="ward-toasts"></div>
    <div class="ward-held"></div>
    <div class="ward-aim"></div>
    <div class="crosshair"></div>
    <div class="stick"><i></i></div>
    <div class="sheet-wrap"><div class="sheet-dim" data-a="closeSheet"></div><div class="sheet"></div></div>
    <div class="overlay intro open">
      <div class="card pop ward-intro">
        <div class="intro-badge" style="--c:${dept.color}">🩺</div>
        <h2>${dept.name} · Ward round</h2>
        <p class="lead">${bays.length} patients need their meds. Walk the unit as the nurse.</p>
        <ul class="rules">
          <li><span>🕹️</span>Left thumb walks, drag anywhere to look. Or tap something to walk to it</li>
          <li><span>📟</span>Read the monitor and the chart</li>
          <li><span>🧴</span>Clean your hands before you touch a patient, and after</li>
          <li><span>🗄️</span>Get the med from the cabinet by the doors</li>
          <li><span>🔖</span>Check the wristband against the label, then give it</li>
        </ul>
        <button class="btn big" data-a="go">Start the round</button>
        <button class="link" data-a="quit">Back</button>
      </div>
    </div>
    <div class="overlay pause-ov">
      <div class="card pop">
        <h2>Paused</h2>
        <button class="btn big teal" data-a="resume">Resume</button>
        <button class="btn violet" data-a="restart">Restart round</button>
        <button class="link" data-a="quit">Quit to home</button>
      </div>
    </div>
  </section>`);
  root.appendChild(view);
  const q = <T extends HTMLElement = HTMLElement>(s: string) => $<T>(view, s);
  const ui = {
    touch: q('.ward-touch'), list: q('.ward-list'), prog: q('.ward-prog'), toasts: q('.ward-toasts'), held: q('.ward-held'),
    aim: q('.ward-aim'), stick: q('.stick'), knob: q('.stick i'), wrap: q('.sheet-wrap'), sheet: q('.sheet'),
    intro: q('.intro'), pause: q('.pause-ov'), viewBtn: q('.view-btn'),
  };

  let held: Held | null = null;
  let running = false;
  let sheetBay: number | null = null;
  let quizBonus = 0;
  const log: { med: string; ok: boolean }[] = [];
  const toast = (msg: string, kind: 'good' | 'bad' | 'info' = 'info') => {
    const t = el(`<div class="toast ${kind}">${msg}</div>`);
    ui.toasts.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  };

  // ── Sheets ──
  function openSheet(html: string, bay: number | null = null) {
    ui.sheet.innerHTML = `<div class="sheet-grab"></div>${html}`;
    ui.wrap.classList.add('open');
    sheetBay = bay;
    scene.setMove(0, 0);
  }
  function closeSheet() {
    ui.wrap.classList.remove('open');
    scene.endFocus();
    sheetBay = null;
    renderHud();
    if (bays.every((b) => b.steps.given)) finish();
  }

  const who = (b: Bay) => `<div class="pt-row"><div class="pt-ava">${portrait(b)}</div><div class="pt-meta"><b>${esc(b.p.name)}, ${b.p.age}</b><small>Bed ${b.bed + 1} · MRN ${b.mrn}</small></div></div>`;
  const portrait = (b: Bay) => {
    const url = artUrl(`patient-${b.p.name.toLowerCase()}`);
    return url ? `<img src="${url}" alt="">` : b.p.emoji;
  };
  const heldLabel = (h: Held) => `${MED[h.med].name} · ${esc(bays[h.bed].p.name)} (Bed ${h.bed + 1}) · MRN ${h.mrn}`;

  function use(h: Hotspot) {
    if (!running) return;
    const b = h.bay !== null ? bays[h.bay] : null;
    switch (h.kind) {
      case 'sanitizer': {
        if (!b) return;
        handHygiene(b, bays);
        sfx.whoosh();
        buzz(20);
        toast('🧴 Hands cleaned', 'good');
        break;
      }
      case 'monitor': {
        if (!b) return;
        b.steps.monitor = true;
        scene.focusOn(h);
        const v = splitVitals(b.c);
        const vals = Object.entries(v.monitor).map(([k, x]) => `<span class="vital${x!.bad ? ' bad' : ''}"><small>${k}</small>${x!.v}</span>`).join('');
        openSheet(`${who(b)}
          <div class="case-head"><span class="case-ic">📟</span><h3>Monitor</h3></div>
          ${vals ? `<div class="vitals">${vals}</div>` : '<p class="lead">This case gives no monitor values. Check the chart.</p>'}
          <p class="small">The monitor shows only the values in this case; "--" means the case doesn't give one.</p>
          <div class="row">
            ${monitorAlarm(b) && !b.steps.given ? '<button class="btn sun" data-a="silence">🔕 Silence alarm</button>' : ''}
            <button class="btn teal" data-a="closeSheet">Done</button>
          </div>`, b.bed);
        break;
      }
      case 'chart': {
        if (!b) return;
        b.steps.chart = true;
        scene.focusOn(h);
        const v = splitVitals(b.c);
        openSheet(`${who(b)}
          <div class="case-head"><span class="case-ic">${b.c.icon}</span><h3>${b.c.title}</h3></div>
          <p class="case-story">${b.c.story}</p>
          ${v.chart.length ? `<div class="vitals">${v.chart.map((x) => `<span class="vital${x.bad ? ' bad' : ''}"><small>${x.k}</small>${x.v}</span>`).join('')}</div>` : ''}
          <p class="small">Which med does this patient need? Get it from the medication cabinet by the doors.</p>
          <button class="btn teal wide" data-a="closeSheet">Done</button>`, b.bed);
        break;
      }
      case 'cabinet': {
        scene.focusOn(h);
        openSheet(`<div class="case-head"><span class="case-ic">🗄️</span><h3>Medication cabinet</h3></div>
          ${held ? `<p class="lead">You're holding ${heldLabel(held)}.</p><button class="btn violet wide" data-a="putBack">Put it back</button>` : `
          <p class="lead">Which patient are you getting a med for?</p>
          <div class="ward-pts">${bays.map((x) => `<button class="ward-pt${x.steps.given ? ' done' : ''}" data-a="cabPt" data-i="${x.bed}" ${x.steps.given ? 'disabled' : ''}>
            <span>${portrait(x)}</span><b>Bed ${x.bed + 1} · ${esc(x.p.name)}</b><small>${x.steps.given ? 'Done' : x.c.title}</small></button>`).join('')}</div>`}
          <button class="link" data-a="closeSheet">Close</button>`);
        break;
      }
      case 'band': {
        if (!b) return;
        scene.focusOn(h);
        let verdict = '<p class="lead">Pick up the med from the cabinet first, then check it against this band.</p>';
        if (held) {
          for (const o of bays) if (o !== b) o.clean = false;
          const r = checkBand(b, held.mrn);
          if (r.note) toast(`🧴 ${r.note}`, 'bad');
          verdict = r.match
            ? '<div class="res-head good"><span class="res-badge">✅ Matches the label</span></div>'
            : `<div class="res-head bad"><span class="res-badge">⛔ Doesn't match</span><small>The label says ${esc(bays[held.bed].p.name)}, MRN ${held.mrn}</small></div>`;
        }
        openSheet(`<div class="band-card"><small>Patient ID band</small><b>${esc(b.p.name.toUpperCase())}</b><span>MRN ${b.mrn} · Age ${b.p.age}</span></div>
          ${verdict}
          <button class="btn teal wide" data-a="closeSheet">Done</button>`, b.bed);
        break;
      }
      case 'patient': {
        if (!b) return;
        if (b.steps.given) { openSheet(`${who(b)}<p class="lead">You gave ${MED[b.gave!].name}. Reassess as ordered.</p><button class="btn teal wide" data-a="closeSheet">OK</button>`, b.bed); break; }
        if (!held) {
          openSheet(`${who(b)}<p class="lead">${esc(b.p.name)} needs a med. Read the chart and the monitor, then get it from the cabinet.</p><button class="btn teal wide" data-a="closeSheet">OK</button>`, b.bed);
          break;
        }
        const m = MED[held.med];
        if (m.shape === 'bag') {
          openSheet(`${who(b)}<p class="lead">${m.name} is an infusion: hang it on the IV pump by the head of the bed.</p><button class="btn teal wide" data-a="closeSheet">OK</button>`, b.bed);
          break;
        }
        openSheet(`${who(b)}
          <p class="lead">Holding: <b>${heldLabel(held)}</b></p>
          <button class="btn big wide" data-a="give">Give ${m.name} · ${ROUTE_LABEL[m.shape]}</button>
          <button class="link" data-a="closeSheet">Not yet</button>`, b.bed);
        break;
      }
      case 'pump': {
        if (!b) return;
        scene.focusOn(h);
        const ps = scene.pumpState(b.bed);
        if (b.steps.given || ps.running) {
          openSheet(`<div class="case-head"><span class="case-ic">💧</span><h3>IV pump</h3></div><p class="lead">${ps.drug ? `${esc(ps.drug)} is infusing.` : 'Nothing is running on this pump.'}</p><button class="btn teal wide" data-a="closeSheet">Done</button>`, b.bed);
        } else if (held && MED[held.med].shape === 'bag') {
          openSheet(`<div class="case-head"><span class="case-ic">💧</span><h3>IV pump</h3></div>
            <p class="lead">Holding: <b>${heldLabel(held)}</b></p>
            <p class="small">Rate and dose come from the prescriber's order and your unit's protocol. The game doesn't set them.</p>
            <button class="btn big wide" data-a="hang">Hang the bag and start the infusion</button>
            <button class="link" data-a="closeSheet">Not yet</button>`, b.bed);
        } else {
          openSheet(`<div class="case-head"><span class="case-ic">💧</span><h3>IV pump</h3></div><p class="lead">No infusion is hung. Infusions come from the medication cabinet.</p><button class="btn teal wide" data-a="closeSheet">Done</button>`, b.bed);
        }
        break;
      }
      case 'machine': {
        scene.focusOn(h);
        openSheet(`<div class="case-head"><span class="case-ic">⚙️</span><h3>${h.label}</h3></div>
          <p class="lead">Settings come from the order. This round doesn't change them.</p>
          <button class="btn teal wide" data-a="closeSheet">Done</button>`, h.bay);
        break;
      }
    }
    renderHud();
  }

  function cabinetPatient(i: number) {
    const b = bays[i];
    const opts = medOptions(b, unitMeds);
    ui.sheet.innerHTML = `<div class="sheet-grab"></div>${who(b)}
      <p class="lead">Drawer for Bed ${i + 1}. Which one did you decide on?</p>
      <div class="opts">${opts.map((id) => {
        const m = MED[id];
        return `<button class="opt" data-a="take" data-id="${id}" data-i="${i}" style="--c1:${m.c1};--c2:${m.c2}"><b>${m.name}</b><small>${m.cls}</small><small>${ROUTE_LABEL[m.shape]}</small></button>`;
      }).join('')}</div>
      <button class="link" data-a="closeSheet">Close</button>`;
  }

  function take(id: string, i: number) {
    held = { med: id, bed: i, mrn: bays[i].mrn };
    medProg(id).seen++;
    persist();
    const m = MED[id];
    scene.hold({ shape: m.shape, name: m.name, color: m.c1 });
    sfx.pop();
    closeSheet();
    toast(`Got ${m.name} for Bed ${i + 1}. ${m.shape === 'bag' ? 'Hang it on that bed\'s pump.' : 'Take it to the bedside.'}`);
  }

  function administer(b: Bay) {
    if (!held) return;
    const h = held;
    for (const o of bays) if (o !== b) o.clean = false;
    const r = give(b, h.med, h.mrn);
    r.notes.forEach((n) => toast(`⚠️ ${n}`, 'bad'));
    log.push({ med: b.c.med, ok: r.ok });
    const mp = medProg(b.c.med);
    if (r.ok) {
      mp.correct++;
      mp.mastery = Math.min(5, mp.mastery + 1);
      sfx.correct();
      buzz(25);
    } else {
      mp.mastery = Math.max(0, mp.mastery - 1);
      sfx.wrong();
      buzz([40, 60, 40]);
    }
    persist();
    scene.setMonitor(b.bed, { given: true });
    held = null;
    scene.hold(null);
    const notes = b.notes.length ? `<div class="ward-notes"><b>Safety notes</b><ul>${b.notes.map((n) => `<li>${n}</li>`).join('')}</ul></div>` : '';
    const sheet = r.ok ? rightPickSheet(b.c, bayPoints(b), POINTS.safety) : wrongPickSheet(b.c, h.med);
    ui.sheet.innerHTML = sheet.replace('<div class="sheet-grab"></div>', `<div class="sheet-grab"></div>${notes}`)
      .replace(/Back to the floor →|Got it, back to the floor →/, 'Clean your hands, then the next patient →');
    ui.wrap.classList.add('open');
    sheetBay = b.bed;
    renderHud();
  }

  // ── HUD ──
  function renderHud() {
    const done = bays.filter((b) => b.steps.given).length;
    ui.prog.textContent = `${done}/${bays.length} given`;
    ui.list.innerHTML = bays.map((b) => {
      const s = b.steps;
      const ic = (on: boolean, t: string, label: string) => `<i class="${on ? 'on' : ''}" title="${label}">${t}</i>`;
      return `<div class="wl-row${s.given ? ' done' : ''}"><b>${b.bed + 1}</b><span>${esc(b.p.name)}</span>
        ${ic(s.monitor, '📟', 'Monitor')}${ic(s.chart, '📋', 'Chart')}${ic(s.handsIn, '🧴', 'Hands before')}${ic(s.band, '🔖', 'Wristband')}${ic(s.given, '💊', 'Given')}${ic(s.handsOut, '🧴', 'Hands after')}</div>`;
    }).join('');
    ui.held.innerHTML = held ? `<span>${MED[held.med].acc} ${heldLabel(held)}</span>` : '';
    ui.held.classList.toggle('show', !!held);
    const mode = scene.mode;
    ui.viewBtn.textContent = mode === 'eyes' ? '🎥' : '👁️';
    ui.viewBtn.setAttribute('aria-label', mode === 'eyes' ? 'Over-the-shoulder view' : "Nurse's eye view");
    view.classList.toggle('eyes', mode === 'eyes');
  }

  let lastAim: Hotspot | null = null;
  const tick = () => {
    if (!running || ui.wrap.classList.contains('open')) { ui.aim.classList.remove('show'); return; }
    const a = scene.aimed();
    if (a !== lastAim) {
      lastAim = a;
      ui.aim.innerHTML = a ? `<button data-a="aimUse">Tap: ${a.label}${a.bay !== null && a.kind !== 'patient' ? ` · Bed ${a.bay + 1}` : ''}</button>` : '';
      ui.aim.classList.toggle('show', !!a);
    }
  };
  tickers.add(tick);

  scene.onUse = use;
  scene.onBayChange = (from, to) => {
    if (from !== null) {
      const n = leaveBay(bays[from]);
      if (n) toast(`🧴 ${n}`, 'bad');
    }
    if (to !== null) {
      enterBay(bays[to]);
      if (!bays[to].steps.given) toast(`Bed ${to + 1} · ${esc(bays[to].p.name)}. Hand sanitizer is at the entrance.`);
    }
    renderHud();
  };

  // ── Touch: a joystick on the left, drag to look, tap to use or walk ──
  const stickR = 46;
  let stickId: number | null = null;
  const stickO = { x: 0, y: 0 };
  const looks = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>();
  ui.touch.addEventListener('pointerdown', (e) => {
    if (!running) return;
    ui.touch.setPointerCapture(e.pointerId);
    const r = ui.touch.getBoundingClientRect();
    const leftZone = e.pointerType !== 'mouse' && e.clientX - r.left < r.width * 0.42 && e.clientY - r.top > r.height * 0.55;
    if (leftZone && stickId === null) {
      stickId = e.pointerId;
      stickO.x = e.clientX;
      stickO.y = e.clientY;
      ui.stick.style.left = `${e.clientX - r.left}px`;
      ui.stick.style.top = `${e.clientY - r.top}px`;
      ui.stick.classList.add('on');
      ui.knob.style.transform = '';
      return;
    }
    looks.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
  });
  ui.touch.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) {
      let dx = e.clientX - stickO.x, dy = e.clientY - stickO.y;
      const l = Math.hypot(dx, dy);
      if (l > stickR) { dx = (dx / l) * stickR; dy = (dy / l) * stickR; }
      ui.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      scene.setMove(dx / stickR, -dy / stickR);
      return;
    }
    const p = looks.get(e.pointerId);
    if (!p) return;
    scene.look(e.clientX - p.x, e.clientY - p.y);
    p.x = e.clientX;
    p.y = e.clientY;
  });
  const up = (e: PointerEvent) => {
    if (e.pointerId === stickId) {
      stickId = null;
      ui.stick.classList.remove('on');
      scene.setMove(0, 0);
      return;
    }
    const p = looks.get(e.pointerId);
    looks.delete(e.pointerId);
    if (!p || e.type === 'pointercancel') return;
    const moved = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
    if (moved < 10 && performance.now() - p.t < 450) {
      const r = ui.touch.getBoundingClientRect();
      scene.tap(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1));
    }
  };
  ui.touch.addEventListener('pointerup', up);
  ui.touch.addEventListener('pointercancel', up);

  // Keyboard on a computer: WASD or arrows to walk, Q/E to turn, V to switch view.
  const keys = new Set<string>();
  const applyKeys = () => {
    const f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    const s = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
    scene.setMove(s, f);
  };
  let turn = 0;
  const onKey = (e: KeyboardEvent) => {
    if (!running || ui.wrap.classList.contains('open') || (e.target as HTMLElement).tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.type === 'keydown') {
      if (k === 'v') { toggleView(); return; }
      if (k === 'e' || k === ' ' || k === 'enter') { if (lastAim) scene.goUse(lastAim); return; }
      keys.add(k);
    } else keys.delete(k);
    turn = (keys.has('arrowleft') || keys.has('q') ? 1 : 0) - (keys.has('arrowright') ? 1 : 0);
    applyKeys();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  const turnTick = (dt: number) => { if (turn) scene.look(-turn * dt * 260, 0); };
  tickers.add(turnTick);

  function toggleView() {
    const m: ViewMode = scene.mode === 'eyes' ? 'follow' : 'eyes';
    scene.setMode(m);
    localStorage.setItem(VIEW_KEY, m);
    if (held) { const h = MED[held.med]; scene.hold({ shape: h.shape, name: h.name, color: h.c1 }); }
    toast(m === 'eyes' ? "👁️ Nurse's eye view" : '🎥 Over-the-shoulder view');
    renderHud();
  }

  function finish() {
    if (!running) return;
    running = false;
    const stars = roundStars(bays);
    const correct = bays.filter((b) => b.ok).length;
    const score = bays.reduce((a, b) => a + bayPoints(b), 0) + quizBonus * POINTS.safety;
    const xp = Math.round(score / 10) + 30 + quizBonus * 5;
    save.xp += xp;
    save.shifts++;
    const key = `ward:${dept.id}`;
    save.best[key] = Math.max(save.best[key] ?? 0, stars);
    persist();
    const notes = bays.flatMap((b) => b.notes.map((n) => `Bed ${b.bed + 1}: ${n}`));
    setTimeout(() => cb.onDone({
      dept, win: true, score, stars, correct, wrong: bays.length - correct, missed: 0, bonus: quizBonus, bestCombo: 0,
      stabilized: correct, target: bays.length, xp, log, mode: 'ward', notes,
    }), 600);
  }

  actions(view, {
    go: () => { ui.intro.classList.remove('open'); running = true; sfx.levelup(); renderHud(); },
    tasks: () => view.classList.toggle('list-open'),
    view: () => toggleView(),
    aimUse: () => { if (lastAim) scene.goUse(lastAim); },
    closeSheet: () => closeSheet(),
    silence: () => {
      if (sheetBay !== null) scene.setMonitor(sheetBay, { silenced: true });
      toast('🔕 Alarm silenced. The patient still needs you.');
      closeSheet();
    },
    cabPt: (t) => cabinetPatient(Number(t.dataset.i)),
    take: (t) => take(t.dataset.id!, Number(t.dataset.i)),
    putBack: () => { held = null; scene.hold(null); closeSheet(); },
    give: () => { if (sheetBay !== null) administer(bays[sheetBay]); },
    hang: () => {
      if (sheetBay === null || !held) return;
      const b = bays[sheetBay];
      const m = MED[held.med];
      scene.hangBag(b.bed, m.name, m.c1);
      scene.startPump(b.bed);
      administer(b);
    },
    quiz: (t) => {
      const ok = answerQuiz(t);
      if (ok === null) return;
      if (ok) { quizBonus++; sfx.star(); toast(`⚡ Safety Check nailed! +${POINTS.safety}`, 'good'); } else sfx.wrong();
      const slot = $(ui.sheet, '.learn-slot');
      const id = t.closest<HTMLElement>('.quiz')!.dataset.med;
      if (slot && id) slot.innerHTML = learnBlock(id);
    },
    close: () => closeSheet(),
    pause: () => { if (running) ui.pause.classList.add('open'); },
    resume: () => ui.pause.classList.remove('open'),
    restart: () => cb.onRestart(),
    quit: () => cb.onQuit(),
  }, ['quiz']);

  renderHud();

  return () => {
    tickers.delete(tick);
    tickers.delete(turnTick);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    setScene(null);
  };
}
