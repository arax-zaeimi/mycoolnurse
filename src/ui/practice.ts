// Practice: the game side of the app, in one place. Live shifts, short lessons and quick games.
import { go } from './router';
import { el, $, actions } from './dom';
import { esc } from './html';
import { icon, type IconName } from './icons';
import { link } from './book';
import { back, refresh, replace } from './nav';
import { runSim } from './sim';
import { setScene } from '../engine/gfx';
import { DEPTS, DEPT } from '../data/departments';
import { MEDS } from '../data/meds';
import { save, levelInfo } from '../core/store';
import { sfx } from '../core/fx';
import { signIn } from '../net/api';
import type { Focus } from '../net/sim';
import { runSmash } from '../game/smash';

const stars = (n: number, max = 3) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('');

// ─────────────────────── THE TAB ───────────────────────
export function practice() {
  go((root) => {
    setScene(null);
    const lv = levelInfo(save.xp);
    const tonight = MEDS[Math.floor(Date.now() / 86400000) % MEDS.length];
    const card = (path: string, ic: IconName, color: string, name: string, small: string) =>
      `<a class="hb-card wide" ${link(path)}><span class="hb-ic" style="--c:${color}">${icon(ic)}</span><span><b>${esc(name)}</b><small>${esc(small)}</small></span>${icon('right')}</a>`;
    root.appendChild(el(`
    <section class="screen hub calm">
      <div class="scroll" data-scroll>
        <h1 class="hb-title">Practice</h1>
        <div class="hb-level"><b>${esc(save.name || 'Nurse')}</b><span>Level ${lv.level} · ${esc(lv.title)}</span><div class="xp"><i style="width:${Math.round(lv.pct * 100)}%"></i></div></div>
        <a class="hb-start" ${link('units')}><span>${icon('play')}</span><span><b>Start a shift</b><small>Live patients that change with your decisions. Solo or with friends.</small></span>${icon('right')}</a>
        <a class="hb-join" ${link('join')}>${icon('users')}Have a shift code? Join a friend</a>
        <h3 class="hb-h">Learn a unit</h3>
        ${card('academy', 'school', '#8f7bff', 'Unit Academy', 'Short lessons and a first-shift challenge')}
        <h3 class="hb-h">Five-minute games</h3>
        <div class="hb-list">
          ${card('smash', 'bolt', '#ffd23f', 'Suffix Smash', 'Drug names by their endings')}
          ${card(`drug/${tonight.lib || tonight.id}`, 'moon', '#8fa6ff', `Tonight: ${tonight.name}`, 'One medication, with a quick check')}
        </div>
        <h3 class="hb-h">Exam and standards</h3>
        <div class="hb-list">
          ${card('nclex', 'cap', '#ffc145', 'NCLEX Lab', 'Case studies and what the exam covers')}
          ${card('standards', 'leaf', '#ff8a8a', 'Nursing standards', 'By province, from each regulator')}
        </div>
      </div>
    </section>`));
  });
}

// ─────────────────────── UNITS ───────────────────────
const TIERS = ['Novice', 'Advanced beginner', 'Competent', 'Proficient', 'Expert'];
export const tierOf = (lv: number) => TIERS[Math.min(4, Math.max(0, Math.round(lv) - 1))];

/** Pick a unit, then play it solo or with friends. */
export function units(focus: Focus = 'clinical') {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen depts calm">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">${icon('left')}</button><h2>Pick your unit</h2><span></span></header>
      <p class="sub-lead">Every patient is written live by AI and changes with your decisions. ${save.simLevel ? `Your level: <b>${save.simLevel.toFixed(1)} · ${tierOf(save.simLevel)}</b>` : 'The difficulty adapts to you.'}</p>
      <div class="seg">
        <button class="${focus === 'clinical' ? 'on' : ''}" data-a="focus" data-f="clinical">🧠 Clinical judgment</button>
        <button class="${focus === 'pharm' ? 'on' : ''}" data-a="focus" data-f="pharm">💊 Pharmacology & calcs</button>
      </div>
      <div class="dept-list scroll" data-scroll>
        ${DEPTS.map((d, k) => `<button class="dept-card" data-a="dept" data-id="${d.id}" style="--c:${d.color};--d:${d.dark};animation-delay:${k * 50}ms">
            <div class="dc-blob">${d.emoji}</div>
            <div class="dc-txt"><b>${d.name}</b><small>${d.full}</small><p>${d.tag}</p></div>
            <div class="dc-side"><div class="rating">${stars(save.best[d.id] ?? 0)}</div><span class="go">GO ›</span></div>
          </button>`).join('')}
      </div>
    </section>`);
    root.appendChild(view);
    // Clinical shifts can be played with friends: ask first. Pharmacology shifts are solo only.
    actions(view, { back: () => back('practice'), dept: (t) => (focus === 'clinical' ? startSheet(view, t.dataset.id!) : shift(t.dataset.id!, focus)), focus: (t) => replace('units', { focus: t.dataset.f }) });
  });
}

/** After picking a unit: play it solo, or invite nurses (a co-op room with you as charge nurse). */
function startSheet(host: HTMLElement, deptId: string) {
  const d = DEPT[deptId];
  const ov = el(`
  <div class="overlay open start-sheet">
    <div class="card pop">
      <div class="intro-badge" style="--c:${d.color}">${d.emoji}</div>
      <h2>${esc(d.name)} shift</h2>
      <p class="lead">Play it solo, or invite nurses to cover the unit with you: more beds, and teammates to call when things go wrong.</p>
      <button class="btn big teal" data-a="solo">▶ Start shift</button>
      <button class="btn coop-btn" data-a="invite">👥 Invite nurses</button>
      <p class="coop-err" data-err hidden></p>
      <button class="link" data-a="close">Not now</button>
    </div>
  </div>`);
  host.appendChild(ov);
  const close = () => ov.remove();
  ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  let busy = false;
  actions(ov, {
    solo: () => shift(deptId, 'clinical'),
    close,
    signin: () => signIn(),
    invite: async (t) => {
      if (busy) return;
      busy = true;
      t.classList.add('busy');
      const m = await import('./coop');
      const b = await m.hostShift(deptId, () => back('units'));
      busy = false;
      t.classList.remove('busy');
      if (!b) return;
      sfx.wrong();
      const err = $(ov, '[data-err]');
      err.textContent = b.msg;
      err.hidden = false;
      // Signing in reloads the page; the nurse picks the unit again afterwards.
      if (b.signIn) t.outerHTML = '<button class="btn violet" data-a="signin">Sign in or create account</button>';
    },
  });
}

// ─────────────────────── SHIFT (live AI cases) ───────────────────────
function shift(deptId: string, focus: Focus = 'clinical') {
  // Clinical shifts play in the realistic 3D unit; `?ward=classic` keeps the one-patient view.
  const classic = focus !== 'clinical' || new URLSearchParams(location.search).get('ward') === 'classic';
  const o = { dept: DEPT[deptId], focus, onExit: refresh };
  if (classic) go((root) => runSim(root, o));
  else void import('./ward').then((m) => go((root) => m.runWard(root, o)));
}

// ─────────────────────── SMASH ───────────────────────
export function smash() {
  go((root) => {
    setScene(null);
    return runSmash(root, { onHome: () => back('practice'), onAgain: refresh });
  });
}
