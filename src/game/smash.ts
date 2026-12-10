import { STEMS, type Stem } from '../data/stems';
import { tickers } from '../engine/gfx';
import { save, persist } from '../core/store';
import { sfx, buzz } from '../core/fx';
import { el, $, actions, shuffle, pick, countUp, confetti } from '../ui/dom';

const DURATION = 45;

export function runSmash(root: HTMLElement, cb: { onHome: () => void; onAgain: () => void }) {
  const view = el(`
  <section class="screen smash">
    <div class="sm-top">
      <button class="icon-btn" data-a="home" aria-label="Close">✕</button>
      <div class="sm-timer"><i></i><b>${DURATION}</b></div>
      <div class="score-box"><b class="sm-score">0</b><small>points</small></div>
    </div>
    <div class="sm-title">⚡ SUFFIX SMASH</div>
    <div class="sm-stage">
      <div class="sm-combo">🔥 x<b>1</b></div>
      <div class="sm-pill"><div class="sm-name">…</div></div>
      <div class="sm-tip"></div>
    </div>
    <div class="sm-q">Which drug family?</div>
    <div class="sm-grid"></div>
    <div class="overlay sm-intro open">
      <div class="card pop">
        <div class="intro-badge" style="--c:#ffd23f">⚡</div>
        <h2>Suffix Smash</h2>
        <p class="lead">Drug names have family endings. Learn one suffix and you'll recognise dozens of drugs.</p>
        <div class="stem-chips">
          ${STEMS.slice(0, 3).map((s) => `<span class="stem-chip" style="--c:${s.color}"><b>${s.stem}</b> ${s.cls}</span>`).join('')}
        </div>
        <p class="small">${DURATION} seconds. Wrong answers cost 3 seconds. Chain answers for combos!</p>
        <button class="btn big sun" data-a="start">Smash it! ⚡</button>
      </div>
    </div>
    <div class="overlay sm-end"><div class="card pop end-card"></div></div>
  </section>`);
  root.appendChild(view);

  const q = (s: string) => $(view, s);
  const timerBar = q('.sm-timer i');
  const timerN = q('.sm-timer b');
  const scoreN = q('.sm-score');
  const comboBox = q('.sm-combo');
  const comboN = q('.sm-combo b');
  const pill = q('.sm-pill');
  const nameEl = q('.sm-name');
  const tip = q('.sm-tip');
  const grid = q('.sm-grid');

  let running = false;
  let time = DURATION;
  let score = 0;
  let combo = 0;
  let bestCombo = 0;
  let right = 0;
  let total = 0;
  let locked = false;
  let current: { stem: Stem; drug: string } | null = null;
  let last = '';
  const seen = new Map<string, { stem: Stem; ok: number; miss: number }>();

  function next() {
    const stem = pick(STEMS.filter((s) => s.id !== last));
    last = stem.id;
    const drug = pick(stem.drugs);
    current = { stem, drug };
    const opts = shuffle([stem, ...shuffle(STEMS.filter((s) => s.id !== stem.id)).slice(0, 3)]);
    nameEl.textContent = drug;
    pill.style.setProperty('--c', '#ffffff');
    pill.className = 'sm-pill in';
    tip.className = 'sm-tip';
    tip.innerHTML = '';
    grid.innerHTML = opts.map((s, k) => `<button class="sm-opt" data-a="ans" data-id="${s.id}" style="--c:${s.color};animation-delay:${k * 50}ms">${s.cls}</button>`).join('');
    locked = false;
  }

  function highlight(drug: string, stem: Stem) {
    for (const m of stem.match) {
      const i = drug.lastIndexOf(m);
      if (i >= 0) return `${drug.slice(0, i)}<mark>${drug.slice(i, i + m.length)}</mark>${drug.slice(i + m.length)}`;
    }
    return drug;
  }

  function answer(btn: HTMLElement) {
    if (!running || locked || !current) return;
    locked = true;
    total++;
    const { stem, drug } = current;
    const ok = btn.dataset.id === stem.id;
    const rec = seen.get(stem.id) ?? { stem, ok: 0, miss: 0 };
    seen.set(stem.id, rec);
    grid.querySelectorAll<HTMLElement>('.sm-opt').forEach((b) => {
      if (b.dataset.id === stem.id) b.classList.add('right');
      else if (b === btn) b.classList.add('wrongpick');
      else b.classList.add('dim');
    });
    nameEl.innerHTML = highlight(drug, stem);
    pill.style.setProperty('--c', stem.color);
    tip.innerHTML = `<b style="color:${stem.color}">${stem.stem}</b> = ${stem.cls}<small>${stem.tip}</small>`;
    tip.className = 'sm-tip show';
    if (ok) {
      right++;
      rec.ok++;
      combo++;
      bestCombo = Math.max(bestCombo, combo);
      const pts = Math.round(100 * (1 + Math.floor(combo / 3) * 0.5));
      score += pts;
      pill.className = 'sm-pill good';
      sfx.correct();
      buzz(15);
    } else {
      rec.miss++;
      combo = 0;
      time = Math.max(0, time - 3);
      pill.className = 'sm-pill bad';
      sfx.wrong();
      buzz([40, 40, 40]);
    }
    scoreN.textContent = score.toLocaleString();
    comboN.textContent = String(Math.max(1, combo));
    comboBox.classList.toggle('show', combo >= 2);
    setTimeout(() => { if (running) next(); }, ok ? 850 : 1500);
  }

  function finish() {
    running = false;
    const best = save.smashBest;
    const isBest = score > best;
    save.smashBest = Math.max(best, score);
    const xp = Math.round(score / 20);
    save.xp += xp;
    persist();
    sfx.win();
    const card = q('.end-card');
    const rows = [...seen.values()].sort((a, b) => b.miss - a.miss);
    card.innerHTML = `
      <div class="intro-badge" style="--c:#ffd23f">⏱</div>
      <h2>Time!</h2>
      ${isBest ? '<div class="new-best">🏆 NEW BEST!</div>' : ''}
      <div class="big-score" data-n>0</div>
      <div class="stat-row">
        <div><b>${right}/${total}</b><small>correct</small></div>
        <div><b>x${bestCombo}</b><small>best combo</small></div>
        <div><b>+${xp}</b><small>XP</small></div>
      </div>
      <div class="stem-review">${rows.map((r) => `<span class="stem-chip ${r.miss ? 'miss' : ''}" style="--c:${r.stem.color}"><b>${r.stem.stem}</b> ${r.stem.cls} ${r.miss ? '↺' : '✓'}</span>`).join('')}</div>
      <button class="btn big sun" data-a="again">Play again ⚡</button>
      <button class="link" data-a="home">Home</button>`;
    q('.sm-end').classList.add('open');
    countUp($(card, '[data-n]'), score);
    if (isBest) confetti(view);
  }

  const tick = (dt: number) => {
    if (!running) return;
    time -= dt;
    if (time <= 0) { time = 0; finish(); }
    timerBar.style.width = `${(time / DURATION) * 100}%`;
    timerN.textContent = String(Math.ceil(time));
    view.classList.toggle('hurry', time < 10);
  };
  tickers.add(tick);

  actions(view, {
    start: () => {
      q('.sm-intro').classList.remove('open');
      running = true;
      next();
    },
    ans: (t) => answer(t),
    again: () => cb.onAgain(),
    home: () => cb.onHome(),
  }, ['ans']);

  return () => { tickers.delete(tick); };
}
