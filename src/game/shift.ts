import { UnitScene } from '../engine/unitScene';
import { setScene, tickers } from '../engine/gfx';
import { CASES, MED, MEDS, PATIENTS, type Case } from '../data/meds';
import type { Dept } from '../data/departments';
import { save, persist, medProg } from '../core/store';
import { sfx, buzz } from '../core/fx';
import { buddyHTML, ROUTE_LABEL } from '../ui/buddy';
import { el, $, actions, shuffle, pick, clamp } from '../ui/dom';

export interface ShiftResult {
  dept: Dept;
  win: boolean;
  score: number;
  stars: number;
  correct: number;
  wrong: number;
  missed: number;
  bonus: number;
  bestCombo: number;
  stabilized: number;
  target: number;
  xp: number;
  log: { med: string; ok: boolean }[];
}

type Patient = (typeof PATIENTS)[number];
interface Slot {
  status: 'calm' | 'crisis' | 'stable';
  c?: Case;
  p?: Patient;
  opts?: string[];
  t: number;
  max: number;
  cool: number;
  bubble?: HTMLElement;
}

const TARGET = 10;

export function runShift(root: HTMLElement, dept: Dept, cb: { onDone: (r: ShiftResult) => void; onQuit: () => void; onRestart: () => void }) {
  const scene = new UnitScene(dept);
  setScene(scene);

  const view = el(`
  <section class="screen shift" style="--dept:${dept.color};--dept-d:${dept.dark}">
    <div class="hud-top">
      <button class="icon-btn" data-a="pause" aria-label="Pause">⏸</button>
      <div class="chaos" data-lv="0">
        <div class="chaos-row"><span>CHAOS</span><em class="chaos-face">😌</em><b class="chaos-pct">0%</b></div>
        <div class="chaos-bar"><i></i></div>
      </div>
      <div class="score-box"><b class="score-v">0</b><small>points</small></div>
    </div>
    <div class="hud-sub pass">
      <div class="goal"><span>🩺 Stabilized</span><b class="goal-v">0/${TARGET}</b><div class="goal-bar"><i></i></div></div>
      <div class="combo"><span>🔥</span>x<b>2</b></div>
    </div>
    <div class="bubbles pass"></div>
    <div class="floaters pass"></div>
    <div class="toasts pass"></div>
    <div class="freeze-banner">☕ Coffee break! Time frozen <b>6</b></div>
    <div class="hud-bottom">
      <button class="coffee-btn" data-a="coffee" aria-label="Coffee break"><span class="cup">☕</span><b class="coffee-n">1</b></button>
      <div class="hint">Get ready…</div>
      <div class="unit-chip">${dept.emoji} ${dept.id === 'hd' ? 'HD' : dept.id === 'mh' ? 'MH' : dept.name}</div>
    </div>
    <div class="sheet-wrap"><div class="sheet-dim"></div><div class="sheet"></div></div>
    <div class="overlay intro open">
      <div class="card pop">
        <div class="intro-badge" style="--c:${dept.color}">${dept.emoji}</div>
        <h2>${dept.name} · Night Shift</h2>
        <p class="lead">6 beds. Lots of alarms. One amazing nurse: you.</p>
        <ul class="rules">
          <li><span>🚨</span>Tap a flashing bed</li>
          <li><span>💊</span>Pick the right Med Buddy</li>
          <li><span>⚡</span>Nail the Safety Check for bonus points</li>
          <li><span>☕</span>Tap the coffee to freeze time</li>
          <li><span>🌪️</span>Stabilize ${TARGET} patients before CHAOS hits 100%</li>
        </ul>
        <button class="btn big" data-a="go">Clock in ⏱</button>
        <button class="link" data-a="quit">Back</button>
      </div>
    </div>
    <div class="overlay pause-ov">
      <div class="card pop">
        <h2>Paused ⏸</h2>
        <p class="lead">Take a breath. The patients will wait (just this once).</p>
        <button class="btn big teal" data-a="resume">Resume</button>
        <button class="btn violet" data-a="restart">Restart shift</button>
        <button class="link" data-a="quit">Quit to home</button>
      </div>
    </div>
    <div class="banner"></div>
  </section>`);
  root.appendChild(view);

  const q = <T extends HTMLElement = HTMLElement>(s: string) => $<T>(view, s);
  const hud = {
    chaos: q('.chaos'), chaosBar: q('.chaos-bar i'), chaosFace: q('.chaos-face'), chaosPct: q('.chaos-pct'),
    score: q('.score-v'), goal: q('.goal-v'), goalBar: q('.goal-bar i'), combo: q('.combo'), comboN: q('.combo b'),
    coffee: q<HTMLButtonElement>('.coffee-btn'), coffeeN: q('.coffee-n'), hint: q('.hint'),
    bubbles: q('.bubbles'), floaters: q('.floaters'), toasts: q('.toasts'), freeze: q('.freeze-banner'), freezeN: q('.freeze-banner b'),
    wrap: q('.sheet-wrap'), sheet: q('.sheet'), intro: q('.intro'), pause: q('.pause-ov'), banner: q('.banner'),
  };

  // ── State ──
  const slots: Slot[] = Array.from({ length: 6 }, () => ({ status: 'calm' as const, t: 0, max: 1, cool: 0 }));
  let running = false, paused = false, ended = false;
  let chaos = 0, score = 0, combo = 0, bestCombo = 0, stabilized = 0;
  let correct = 0, wrong = 0, missed = 0, bonus = 0;
  let coffee = 1, freeze = 0, elapsed = 0, spawnT = 0.8;
  let openIdx: number | null = null;
  let firstBubble = save.shifts === 0;
  const recent: string[] = [];
  const log: { med: string; ok: boolean }[] = [];
  const deckIds = MEDS.filter((m) => m.depts.includes(dept.id)).map((m) => m.id);
  const pt = { x: 0, y: 0 };

  // ── Helpers ──
  const toast = (msg: string, kind: 'good' | 'bad' | 'info' = 'info') => {
    const t = el(`<div class="toast ${kind}">${msg}</div>`);
    hud.toasts.appendChild(t);
    setTimeout(() => t.remove(), 2400);
  };
  const floatAt = (i: number, msg: string, kind: 'good' | 'bad') => {
    scene.anchor(i, pt);
    const f = el(`<div class="floater ${kind}" style="left:${pt.x}px;top:${pt.y}px">${msg}</div>`);
    hud.floaters.appendChild(f);
    setTimeout(() => f.remove(), 1500);
  };
  const removeBubble = (i: number) => {
    const b = slots[i].bubble;
    if (b) {
      b.classList.add('bye');
      setTimeout(() => b.remove(), 300);
      slots[i].bubble = undefined;
    }
  };

  function pickCase(): Case | null {
    const active = new Set(slots.filter((s) => s.status === 'crisis').map((s) => s.c!.med));
    let pool = CASES.filter((c) => c.dept === dept.id && !active.has(c.med) && !recent.includes(c.id));
    if (!pool.length) pool = CASES.filter((c) => c.dept === dept.id && !active.has(c.med));
    if (!pool.length) return null;
    // Spaced practice: weaker / unseen meds come up more often.
    const w = pool.map((c) => {
      const p = save.meds[c.med];
      return 1 + (5 - (p?.mastery ?? 0)) * 0.5 + (p?.seen ? 0 : 1.5);
    });
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }

  function spawn() {
    const free = slots.map((s, i) => i).filter((i) => slots[i].status === 'calm' && slots[i].cool <= 0 && i !== openIdx);
    if (!free.length) return;
    const c = pickCase();
    if (!c) return;
    const i = pick(free);
    const s = slots[i];
    const used = new Set(slots.map((x) => x.p?.name));
    s.c = c;
    s.p = pick(PATIENTS.filter((p) => !used.has(p.name)));
    s.opts = undefined;
    const progress = stabilized / TARGET;
    s.max = s.t = dept.caseTime - progress * 7;
    s.status = 'crisis';
    recent.push(c.id);
    if (recent.length > 4) recent.shift();
    scene.setStatus(i, 'crisis');
    const b = el(`<button class="bubble${firstBubble ? ' first' : ''}" data-a="bed" data-i="${i}">
      <svg viewBox="0 0 48 48"><circle class="trk" cx="24" cy="24" r="21"/><circle class="arc" cx="24" cy="24" r="21" pathLength="100"/></svg>
      <span class="ic">${c.icon}</span><b class="bed-n">${i + 1}</b>${firstBubble ? '<em>TAP!</em>' : ''}</button>`);
    firstBubble = false;
    hud.bubbles.appendChild(b);
    s.bubble = b;
    sfx.alarm();
    buzz(15);
  }

  function expire(i: number) {
    const s = slots[i];
    removeBubble(i);
    s.status = 'calm';
    s.cool = 5;
    missed++;
    combo = 0;
    chaos += 18;
    log.push({ med: s.c!.med, ok: false });
    const mp = medProg(s.c!.med);
    mp.seen++;
    scene.setStatus(i, 'calm');
    scene.burst(i, false);
    sfx.crash();
    buzz([80, 40, 80]);
    toast(`🚨 Bed ${i + 1} crashed: rapid response took over`, 'bad');
  }

  function buildOpts(c: Case) {
    const pool = deckIds.filter((id) => id !== c.med && !(c.notWith ?? []).includes(id));
    return shuffle([c.med, ...shuffle(pool).slice(0, 2)]);
  }

  // ── Case sheet ──
  function openCase(i: number) {
    if (!running || ended || paused) return;
    const s = slots[i];
    if (s.status !== 'crisis') {
      scene.walkTo(i);
      if (s.status === 'stable') floatAt(i, '💚', 'good');
      return;
    }
    openIdx = i;
    scene.walkTo(i);
    s.opts ??= buildOpts(s.c!);
    s.opts.forEach((id) => { medProg(id).seen++; });
    persist();
    s.bubble?.classList.add('active');
    renderCase(i);
    hud.wrap.classList.add('open');
    sfx.whoosh();
  }

  function closeSheet() {
    hud.wrap.classList.remove('open');
    if (openIdx !== null) slots[openIdx].bubble?.classList.remove('active');
    openIdx = null;
    if (stabilized >= TARGET && !ended) end(true);
  }

  function renderCase(i: number) {
    const s = slots[i];
    const c = s.c!;
    const p = s.p!;
    hud.sheet.innerHTML = `
      <div class="sheet-grab"></div>
      <div class="pt-row">
        <div class="pt-ava">${p.emoji}</div>
        <div class="pt-meta"><b>${p.name}, ${p.age}</b><small>Bed ${i + 1} · ${dept.name}</small></div>
        <button class="later" data-a="later">Later ↩</button>
      </div>
      <div class="case-head"><span class="case-ic">${c.icon}</span><h3>${c.title}</h3></div>
      <p class="case-story">${c.story}</p>
      <div class="vitals">${c.vitals.map((v) => `<span class="vital${v.bad ? ' bad' : ''}"><small>${v.k}</small>${v.v}</span>`).join('')}</div>
      <div class="pick-label">Pick your Med Buddy 👇</div>
      <div class="opts">${s.opts!.map((id, k) => {
        const m = MED[id];
        return `<button class="opt" data-a="pick" data-id="${id}" style="--c1:${m.c1};--c2:${m.c2};animation-delay:${k * 70}ms">
          ${buddyHTML(m, 's')}<b>${m.name}</b><small>${m.cls}</small></button>`;
      }).join('')}</div>`;
  }

  function answer(id: string) {
    if (openIdx === null) return;
    const i = openIdx;
    const s = slots[i];
    if (s.status !== 'crisis') return;
    const c = s.c!;
    const ok = id === c.med;
    removeBubble(i);
    log.push({ med: c.med, ok });
    const mp = medProg(c.med);
    if (ok) {
      const frac = s.t / s.max;
      combo++;
      bestCombo = Math.max(bestCombo, combo);
      const pts = Math.round((100 + frac * 60) * (1 + (combo - 1) * 0.25));
      score += pts;
      stabilized++;
      correct++;
      chaos = Math.max(0, chaos - 8);
      s.status = 'stable';
      s.cool = 6;
      scene.setStatus(i, 'stable');
      scene.burst(i, true);
      scene.nurse.setMood('cheer', 1.6);
      sfx.correct();
      buzz(25);
      mp.correct++;
      mp.mastery = Math.min(5, mp.mastery + 1);
      floatAt(i, `+${pts}`, 'good');
      if (combo >= 2) toast(`🔥 Combo x${combo}!`, 'good');
      if (combo > 0 && combo % 4 === 0) { coffee++; toast('☕ Combo reward: +1 coffee!', 'good'); }
      renderGood(c, pts);
    } else {
      wrong++;
      combo = 0;
      chaos += 12;
      s.status = 'calm';
      s.cool = 5;
      scene.setStatus(i, 'calm');
      scene.burst(i, false);
      scene.nurse.setMood('oops', 1.6);
      sfx.wrong();
      buzz([40, 60, 40]);
      mp.mastery = Math.max(0, mp.mastery - 1);
      renderBad(c, id);
    }
    persist();
  }

  function learnBlock(id: string) {
    const m = MED[id];
    return `<div class="learn">
      <div class="learn-row"><b>⚠️ Watch out</b><ul>${m.watch.map((w) => `<li>${w}</li>`).join('')}</ul></div>
      ${m.sidekick ? `<div class="learn-row"><b>🤝 Sidekick</b><p>${m.sidekick}</p></div>` : ''}
      <div class="learn-row hook"><b>🧠 Memory hook</b><p>${m.hook}</p></div>
    </div>`;
  }

  function renderGood(c: Case, pts: number) {
    const m = MED[c.med];
    const answers = shuffle([{ t: m.quiz.a, ok: 1 }, { t: m.quiz.b, ok: 0 }]);
    hud.sheet.innerHTML = `
      <div class="sheet-grab"></div>
      <div class="res-head good"><span class="res-badge">✅ Stabilized!</span><b class="res-pts">+${pts}</b></div>
      <div class="hero-row">
        ${buddyHTML(m, 'l', 'wow')}
        <div class="hero-txt">
          <small class="nick" style="--c1:${m.c1}">${m.nick}</small>
          <h3>${m.name}</h3>
          <div class="brand">${m.brand} · ${ROUTE_LABEL[m.shape]}</div>
          <div class="speech">“${m.says}”</div>
        </div>
      </div>
      <div class="power"><b>🦸 Superpower</b><p>${m.power}</p></div>
      <div class="quiz" data-med="${m.id}">
        <div class="quiz-q"><span class="quiz-tag">⚡ SAFETY CHECK <em>+50</em></span><p>${m.quiz.q}</p></div>
        <div class="quiz-opts">${answers.map((a) => `<button class="qopt" data-a="quiz" data-ok="${a.ok}">${a.t}</button>`).join('')}</div>
      </div>
      <div class="learn-slot"></div>
      <button class="btn teal wide" data-a="close">Back to the floor →</button>`;
  }

  function renderBad(c: Case, chosenId: string) {
    const m = MED[c.med];
    const x = MED[chosenId];
    hud.sheet.innerHTML = `
      <div class="sheet-grab"></div>
      <div class="res-head bad"><span class="res-badge">😅 Not quite!</span><small>Your charge nurse stepped in</small></div>
      <div class="cmp wrong">
        ${buddyHTML(x, 's', 'sad')}
        <div><small>You picked</small><b>${x.name} · ${x.nick}</b><p>${x.power}</p></div>
      </div>
      <div class="cmp right">
        ${buddyHTML(m, 's', 'wow')}
        <div><small>This patient needed</small><b>${m.name} · ${m.nick}</b><p>${m.power}</p></div>
      </div>
      ${learnBlock(m.id)}
      <button class="btn violet wide" data-a="close">Got it, back to the floor →</button>`;
  }

  function onQuiz(btn: HTMLElement) {
    const box = btn.closest<HTMLElement>('.quiz')!;
    if (box.classList.contains('done')) return;
    box.classList.add('done');
    const ok = btn.dataset.ok === '1';
    btn.classList.add(ok ? 'right' : 'wrongpick');
    box.querySelectorAll<HTMLElement>('.qopt').forEach((b) => { if (b.dataset.ok === '1') b.classList.add('right'); });
    if (ok) {
      bonus++;
      score += 50;
      chaos = Math.max(0, chaos - 4);
      sfx.star();
      buzz(15);
      toast('⚡ Safety Check nailed! +50', 'good');
    } else {
      sfx.wrong();
    }
    const slot = $(hud.sheet, '.learn-slot');
    const id = box.dataset.med;
    if (slot && id) slot.innerHTML = learnBlock(id);
  }

  // ── Coffee & pause ──
  function useCoffee() {
    if (!running || paused || ended || coffee <= 0 || freeze > 0) return;
    coffee--;
    freeze = 6;
    sfx.coffee();
    buzz(30);
    scene.nurse.setMood('cheer', 1.2);
  }

  function setPaused(p: boolean) {
    if (!running || ended) return;
    paused = p;
    hud.pause.classList.toggle('open', p);
  }

  function end(win: boolean) {
    if (ended) return;
    ended = true;
    running = false;
    hud.wrap.classList.remove('open');
    slots.forEach((_, i) => removeBubble(i));
    const acc = correct / Math.max(1, correct + wrong + missed);
    const stars = win ? 1 + (acc >= 0.7 ? 1 : 0) + (acc >= 0.9 && chaos < 60 ? 1 : 0) : 0;
    const xp = Math.round(score / 10) + (win ? 50 : 15) + bonus * 5;
    save.xp += xp;
    save.shifts++;
    save.best[dept.id] = Math.max(save.best[dept.id] ?? 0, stars);
    persist();
    scene.nurse.setMood(win ? 'cheer' : 'oops', 9);
    if (win) sfx.win(); else sfx.lose();
    buzz(win ? [30, 50, 30, 50, 60] : [200]);
    hud.banner.innerHTML = win ? '<b>SHIFT COMPLETE!</b><small>Every patient made it 💚</small>' : '<b>CODE CHAOS!</b><small>The unit got away from you…</small>';
    hud.banner.className = `banner show ${win ? 'win' : 'lose'}`;
    setTimeout(() => cb.onDone({ dept, win, score, stars, correct, wrong, missed, bonus, bestCombo, stabilized, target: TARGET, xp, log }), 2300);
  }

  // ── HUD ──
  let lastCoffee = -1;
  function renderHud() {
    const c = clamp(chaos, 0, 100);
    hud.chaosBar.style.width = `${c}%`;
    hud.chaosPct.textContent = `${Math.round(c)}%`;
    const lv = c < 30 ? 0 : c < 55 ? 1 : c < 80 ? 2 : 3;
    if (hud.chaos.dataset.lv !== String(lv)) {
      hud.chaos.dataset.lv = String(lv);
      hud.chaosFace.textContent = ['😌', '😬', '😰', '🔥'][lv];
    }
    hud.score.textContent = score.toLocaleString();
    hud.goal.textContent = `${Math.min(stabilized, TARGET)}/${TARGET}`;
    hud.goalBar.style.width = `${(Math.min(stabilized, TARGET) / TARGET) * 100}%`;
    hud.combo.classList.toggle('show', combo >= 2);
    hud.comboN.textContent = String(combo);
    if (coffee !== lastCoffee) {
      hud.coffeeN.textContent = String(coffee);
      lastCoffee = coffee;
    }
    hud.coffee.disabled = coffee <= 0 || freeze > 0;
    scene.coffeeReady = coffee > 0 && freeze <= 0;
    view.classList.toggle('frozen', freeze > 0);
    if (freeze > 0) hud.freezeN.textContent = String(Math.ceil(freeze));
    const active = slots.filter((s) => s.status === 'crisis').length;
    hud.hint.textContent = !running ? (ended ? '' : 'Get ready…') : active ? (active > 2 ? '🚨 Triage! Most urgent first' : 'Tap a flashing bed!') : 'All calm… for now 😌';
  }

  function placeBubbles() {
    slots.forEach((s, i) => {
      if (!s.bubble) return;
      scene.anchor(i, pt);
      s.bubble.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
      if (s.status === 'crisis') {
        const f = clamp(s.t / s.max, 0, 1);
        (s.bubble.querySelector('.arc') as SVGCircleElement).style.strokeDashoffset = String(100 - f * 100);
        s.bubble.dataset.u = f > 0.5 ? '0' : f > 0.25 ? '1' : '2';
      }
    });
  }

  // ── Main tick ──
  const tick = (dt: number) => {
    placeBubbles();
    if (!running || paused) { renderHud(); return; }
    if (freeze > 0) freeze -= dt;
    const k = freeze > 0 ? 0 : openIdx !== null ? 0.3 : 1;
    elapsed += dt;

    const active = slots.filter((s) => s.status === 'crisis').length;
    const progress = stabilized / TARGET;
    const maxC = Math.min(4, 1 + Math.floor(elapsed / 18) + (dept.diff >= 4 ? 1 : 0));
    spawnT -= dt * k;
    if (active === 0 && openIdx === null) spawnT = Math.min(spawnT, 1.0);
    if (spawnT <= 0) {
      if (active < maxC) spawn();
      spawnT = (9 - progress * 4.5) * (0.8 + Math.random() * 0.4) * (dept.diff >= 4 ? 0.85 : 1);
    }

    slots.forEach((s, i) => {
      if (s.cool > 0) s.cool -= dt;
      if (s.status === 'crisis' && i !== openIdx) {
        s.t -= dt * k;
        if (s.t <= 0) expire(i);
      } else if (s.status === 'stable' && s.cool <= 0) {
        s.status = 'calm';
        scene.setStatus(i, 'calm');
      }
    });

    chaos += active * 0.32 * dt * k;
    renderHud();
    if (chaos >= 100) end(false);
  };
  tickers.add(tick);

  const onVis = () => { if (document.hidden) setPaused(true); };
  document.addEventListener('visibilitychange', onVis);

  scene.onBedTap = (i) => openCase(i);
  scene.onMugTap = () => useCoffee();

  actions(view, {
    go: () => {
      hud.intro.classList.remove('open');
      hud.banner.innerHTML = '<b>GO!</b>';
      hud.banner.className = 'banner show go';
      sfx.levelup();
      setTimeout(() => { hud.banner.className = 'banner'; }, 900);
      running = true;
    },
    bed: (t) => openCase(Number(t.dataset.i)),
    pick: (t) => answer(t.dataset.id!),
    quiz: (t) => onQuiz(t),
    close: () => closeSheet(),
    later: () => closeSheet(),
    coffee: () => useCoffee(),
    pause: () => setPaused(true),
    resume: () => setPaused(false),
    restart: () => cb.onRestart(),
    quit: () => cb.onQuit(),
  }, ['pick', 'quiz', 'coffee']);

  renderHud();

  return () => {
    tickers.delete(tick);
    document.removeEventListener('visibilitychange', onVis);
    setScene(null);
  };
}
