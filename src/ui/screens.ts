import { go } from './router';
import { el, $, actions, countUp, confetti, pick } from './dom';
import { esc } from './html';
import { quizHTML, answerQuiz } from './quiz';
import { buddyHTML, ROUTE_LABEL } from './buddy';
import { setScene } from '../engine/gfx';
import { HomeScene } from '../engine/homeScene';
import { MEDS, MED } from '../data/meds';
import { DEPTS, DEPT, COMING_SOON, UNIT_LABEL } from '../data/departments';
import { save, persist, resetSave, levelInfo, isMet } from '../core/store';
import { sfx, buzz } from '../core/fx';
import { runShift, type ShiftResult } from '../game/shift';
import { SAFETY_SOURCES } from '../game/round';
import { runSmash } from '../game/smash';
import { library, drug } from './library';
import { standards, nclex } from './learn';
import { academy } from './academy';
import { config, me, signIn, signOut } from '../net/api';
import { syncState, onSync } from '../net/sync';

let homeScene: HomeScene | null = null;
const hs = () => (homeScene ??= new HomeScene());

const SAYINGS = [
  'You\'re doing amazing, superstar! 💖',
  'Coffee is basically a vital sign ☕',
  'Did you eat? Like, real food? 🍕',
  'Hydrate. Then chart. Then hydrate again 💧',
  'Heroes wear scrubs, not capes 🦸',
  'Every shift you show up, lives change 💚',
  'Bathroom break? You\'ve earned it 🚽',
  'Let\'s learn a buddy or two tonight! 💊',
];


const stars = (n: number, max = 3) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('');

function profileHTML() {
  const lv = levelInfo(save.xp);
  return `<div class="profile">
    <div class="p-ava"><span>${lv.level}</span></div>
    <div class="p-txt"><b>Nurse ${esc(save.name || 'Nova')}</b><small>${lv.title}</small>
      <div class="xp"><i style="width:${Math.round(lv.pct * 100)}%"></i></div></div>
  </div>`;
}

function medOfTheNight() {
  const day = Math.floor(Date.now() / 86400000);
  return MEDS[day % MEDS.length];
}

// ─────────────────────── HOME ───────────────────────
export function home() {
  go((root) => {
    const scene = hs();
    setScene(scene);
    scene.setFrame(1.25, 10.8);
    scene.mood('wave', 1.6);
    const motd = medOfTheNight();
    const metCount = MEDS.filter((m) => isMet(m.id)).length;
    const view = el(`
    <section class="screen home">
      <header class="topbar">
        ${profileHTML()}
        <button class="icon-btn" data-a="settings" aria-label="Settings">⚙️</button>
      </header>
      <div class="stage-space pass"><div class="say">Hi${save.name ? ', ' + esc(save.name) : ''}! Ready for tonight? 💪</div></div>
      <div class="logo"><span class="l1">MyCool</span><span class="l2">Nurse<em>✚</em></span></div>
      <p class="tagline">Survive the shift. Master the meds.</p>
      <button class="motd" data-a="motd" style="--c1:${motd.c1}">
        ${buddyHTML(motd, 's')}
        <span><small>🌙 Tonight's buddy</small><b>${motd.name}</b><em>${motd.nick}</em></span>
        <i>›</i>
      </button>
      <div class="home-actions">
        <button class="btn big" data-a="shift"><span class="play">▶</span> Start Shift</button>
        <div class="row">
          <button class="btn violet" data-a="squad">💊 Med Squad <span class="count-pill">${metCount}/${MEDS.length}</span></button>
          <button class="btn sun" data-a="smash">⚡ Suffix Smash</button>
        </div>
        <nav class="learn-row">
          <button class="learn-tile acd" data-a="academy"><span>🏥</span><b>Academy</b></button>
          <button class="learn-tile lib" data-a="library"><span>📚</span><b>Library</b></button>
          <button class="learn-tile std" data-a="standards"><span>🍁</span><b>Standards</b></button>
          <button class="learn-tile ncl" data-a="nclex"><span>🎓</span><b>NCLEX</b></button>
        </nav>
      </div>
    </section>`);
    root.appendChild(view);

    const say = $(view, '.say');
    let sayTimer = 0;
    const speak = (txt: string) => {
      say.textContent = txt;
      say.classList.remove('show');
      void say.offsetWidth;
      say.classList.add('show');
      clearTimeout(sayTimer);
      sayTimer = window.setTimeout(() => say.classList.remove('show'), 3200);
    };
    setTimeout(() => say.classList.add('show'), 400);
    sayTimer = window.setTimeout(() => say.classList.remove('show'), 3600);
    scene.onNurseTap = () => { sfx.pop(); buzz(10); speak(pick(SAYINGS)); };

    actions(view, {
      shift: () => depts(),
      squad: () => squad(),
      smash: () => smash(),
      settings: () => settings(view),
      motd: () => medDetail(view, motd.id, { force: true, back: home }),
      academy: () => academy(home),
      library: () => library(home),
      standards: () => standards(home),
      nclex: () => nclex(home),
    });

    if (!save.name) onboarding(view);
    return () => { scene.onNurseTap = undefined; clearTimeout(sayTimer); };
  });
}

function onboarding(host: HTMLElement) {
  const ov = el(`
  <div class="overlay open onboard">
    <div class="card pop">
      <div class="intro-badge" style="--c:#2ee6c5">👋</div>
      <h2>Hey hero!</h2>
      <p class="lead">I'm <b>Nova</b>, your shift buddy. We'll survive wild nights and make medications your best friends. No boring flashcards, promise.</p>
      <label class="field"><span>What should your patients call you?</span>
        <input maxlength="16" placeholder="Your name" autocomplete="off" /></label>
      <button class="btn big teal" data-a="ok">Let's go! ✚</button>
    </div>
  </div>`);
  host.appendChild(ov);
  const input = $<HTMLInputElement>(ov, 'input');
  actions(ov, {
    ok: () => {
      save.name = input.value.trim().slice(0, 16) || 'Nova';
      persist();
      sfx.levelup();
      home();
    },
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') $(ov, '[data-a="ok"]').click(); });
}

// ─────────────────────── DEPARTMENTS ───────────────────────
export function depts() {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen depts">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>Pick your unit</h2><span></span></header>
      <p class="sub-lead">Where are you working tonight?</p>
      <div class="dept-list scroll">
        ${DEPTS.map((d, k) => {
          const n = MEDS.filter((m) => m.depts.includes(d.id)).length;
          return `<button class="dept-card" data-a="dept" data-id="${d.id}" style="--c:${d.color};--d:${d.dark};animation-delay:${k * 70}ms">
            <div class="dc-blob">${d.emoji}</div>
            <div class="dc-txt"><b>${d.name}</b><small>${d.full}</small><p>${d.tag}</p>
              <div class="dc-meta"><span>💊 ${n} buddies</span><span>Chaos ${'🌶️'.repeat(d.diff)}</span></div></div>
            <div class="dc-side"><div class="rating">${stars(save.best[d.id] ?? 0)}</div><span class="go">GO ›</span></div>
          </button>`;
        }).join('')}
        <div class="soon-title">Coming soon</div>
        <div class="soon-grid">${COMING_SOON.map((c) => `<div class="soon"><span>${c.emoji}</span>${c.name}<i>🔒</i></div>`).join('')}</div>
      </div>
    </section>`);
    root.appendChild(view);
    actions(view, {
      back: () => home(),
      dept: (t) => chooseMode(view, t.dataset.id!),
    });
  });
}

/** Two ways to play a unit: the fast arcade shift, or the realistic walk-around round. */
function chooseMode(host: HTMLElement, deptId: string) {
  const d = DEPT[deptId];
  const ov = el(`
  <div class="overlay open mode-pick">
    <div class="card pop">
      <button class="close" data-a="x" aria-label="Close">✕</button>
      <div class="intro-badge" style="--c:${d.color}">${d.emoji}</div>
      <h2>${d.name}</h2>
      <button class="mode-card" data-a="ward"><span>🩺</span><b>Ward round <em>3D</em></b><small>Walk the unit through the nurse's eyes: read the monitors, clean your hands, check wristbands, give the meds.</small></button>
      <button class="mode-card" data-a="arcade"><span>⚡</span><b>Arcade shift</b><small>Tap the alarming beds and pick the right Med Buddy before chaos hits 100%.</small></button>
    </div>
  </div>`);
  host.appendChild(ov);
  actions(ov, { x: () => ov.remove(), ward: () => ward(deptId), arcade: () => shift(deptId) });
}

// ─────────────────────── WARD ROUND ───────────────────────
export function ward(deptId: string) {
  // The 3D ward is its own download, fetched the first time someone opens it.
  void import('../game/ward').then(({ runWard }) => go((root) => runWard(root, DEPT[deptId], {
    onDone: (r) => results(r),
    onQuit: () => home(),
    onRestart: () => ward(deptId),
  })));
}

// ─────────────────────── SHIFT ───────────────────────
export function shift(deptId: string) {
  go((root) => runShift(root, DEPT[deptId], {
    onDone: (r) => results(r),
    onQuit: () => home(),
    onRestart: () => shift(deptId),
  }));
}

// ─────────────────────── SMASH ───────────────────────
export function smash() {
  go((root) => {
    setScene(null);
    return runSmash(root, { onHome: () => home(), onAgain: () => smash() });
  });
}

// ─────────────────────── RESULTS ───────────────────────
function wardNotes(notes: string[]) {
  return `<div class="ward-notes">
    <b>${notes.length ? 'Safety steps to work on' : '✅ Every safety step done'}</b>
    ${notes.length ? `<ul>${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    <small>From ${SAFETY_SOURCES.map((x) => `<a href="${x.url}" target="_blank" rel="noopener">${esc(x.title)}</a>`).join(' and ')}.</small>
  </div>`;
}

export function results(r: ShiftResult) {
  go((root) => {
    const scene = hs();
    setScene(scene);
    scene.setFrame(3.3, 18);
    scene.mood(r.win ? 'cheer' : 'oops', 999);
    const before = levelInfo(save.xp - r.xp);
    const after = levelInfo(save.xp);
    const acc = Math.round((r.correct / Math.max(1, r.correct + r.wrong + r.missed)) * 100);
    const isWard = r.mode === 'ward';
    const meds = new Map<string, boolean>();
    r.log.forEach((l) => meds.set(l.med, (meds.get(l.med) ?? true) && l.ok));
    const view = el(`
    <section class="screen results ${r.win ? 'win' : 'lose'}">
      <div class="res-title"><small>${r.dept.emoji} ${r.dept.name} ${isWard ? 'ward round' : 'night shift'}</small><b>${isWard ? 'Round complete!' : r.win ? 'Shift complete!' : 'Code chaos!'}</b></div>
      <div class="stage-space pass"></div>
      <div class="res-card pop">
        <div class="res-stars">${[0, 1, 2].map((i) => `<span class="st" style="animation-delay:${0.3 + i * 0.25}s">${i < r.stars ? '★' : '☆'}</span>`).join('')}</div>
        <div class="big-score" data-n>0</div>
        <div class="stat-grid">
          <div><b>${r.stabilized}/${r.target}</b><small>${isWard ? 'right meds' : 'stabilized'}</small></div>
          <div><b>${acc}%</b><small>accuracy</small></div>
          ${isWard ? `<div><b>${r.notes?.length ?? 0}</b><small>safety misses</small></div>` : `<div><b>x${r.bestCombo}</b><small>best combo</small></div>`}
          <div><b>${r.bonus}</b><small>safety checks</small></div>
        </div>
        <div class="xp-block">
          <div class="xp-head"><b>Lv ${after.level} · ${after.title}</b><span>+${r.xp} XP</span></div>
          <div class="xp big"><i style="width:${before.level === after.level ? Math.round(before.pct * 100) : 0}%"></i></div>
        </div>
        ${meds.size ? `<div class="met-title">Buddies on this shift</div>
        <div class="met">${[...meds].map(([id, ok]) => `<button class="met-chip ${ok ? 'ok' : 'miss'}" data-a="med" data-id="${id}" style="--c1:${MED[id].c1}">${MED[id].acc} ${MED[id].name} <i>${ok ? '✓' : '↺'}</i></button>`).join('')}</div>` : ''}
        ${isWard ? wardNotes(r.notes ?? []) : ''}
        ${!r.win ? '<p class="tip">💡 Tip: tap the glowing coffee mug ☕ to freeze time when things get wild.</p>' : ''}
        <div class="row">
          <button class="btn teal" data-a="again">↻ Again</button>
          <button class="btn violet" data-a="home">Home</button>
        </div>
      </div>
    </section>`);
    root.appendChild(view);
    countUp($(view, '[data-n]'), r.score, 1200);
    setTimeout(() => {
      $(view, '.xp.big i').style.width = `${Math.round(after.pct * 100)}%`;
      if (after.level > before.level) {
        sfx.levelup();
        confetti(view, 80);
        const lu = el(`<div class="level-up">LEVEL UP! <b>Lv ${after.level}</b><small>${after.title}</small></div>`);
        view.appendChild(lu);
        setTimeout(() => lu.remove(), 2600);
      }
    }, 700);
    if (r.stars) {
      for (let i = 0; i < r.stars; i++) setTimeout(() => sfx.star(), 350 + i * 250);
      if (r.stars === 3) setTimeout(() => confetti(view), 900);
    }
    actions(view, {
      again: () => (isWard ? ward(r.dept.id) : shift(r.dept.id)),
      home: () => home(),
      med: (t) => medDetail(view, t.dataset.id!, { force: true, back: home }),
    });
  });
}

// ─────────────────────── MED SQUAD ───────────────────────
export function squad(filter = 'all') {
  go((root) => {
    setScene(null);
    const met = MEDS.filter((m) => isMet(m.id)).length;
    const view = el(`
    <section class="screen squad">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>Med Squad</h2><span class="count-pill">${met}/${MEDS.length}</span></header>
      <p class="sub-lead">Meet buddies on shift to unlock their full profile.</p>
      <div class="tabs">${['all', ...DEPTS.map((d) => d.id)].map((id) => `<button class="tab${id === filter ? ' on' : ''}" data-a="tab" data-id="${id}">${id === 'all' ? 'All' : UNIT_LABEL[id]}</button>`).join('')}</div>
      <div class="squad-grid scroll"></div>
    </section>`);
    root.appendChild(view);
    const grid = $(view, '.squad-grid');
    const render = (f: string) => {
      const list = MEDS.filter((m) => f === 'all' || m.depts.includes(f as never));
      grid.innerHTML = list.map((m, k) => {
        const ok = isMet(m.id);
        const mastery = save.meds[m.id]?.mastery ?? 0;
        return `<button class="sq-card${ok ? '' : ' locked'}" data-a="med" data-id="${m.id}" style="--c1:${m.c1};--c2:${m.c2};animation-delay:${k * 35}ms">
          ${buddyHTML(m, 'm', 'happy', !ok)}
          <b>${ok ? m.name : '???'}</b>
          <small>${ok ? m.nick : 'Meet on shift'}</small>
          <div class="mastery">${stars(mastery, 5)}</div>
        </button>`;
      }).join('');
    };
    let tab = filter;
    render(tab);
    actions(view, {
      back: () => home(),
      tab: (t) => {
        tab = t.dataset.id!;
        view.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
        render(tab);
      },
      med: (t) => {
        const id = t.dataset.id!;
        if (!isMet(id)) {
          const m = MED[id];
          t.classList.remove('shake');
          void t.offsetWidth;
          t.classList.add('shake');
          buzz(20);
          toastIn(view, `🔒 Meet this buddy on a ${m.depts.map((d) => UNIT_LABEL[d]).join(' / ')} shift`);
          return;
        }
        medDetail(view, id, { back: () => squad(tab) });
      },
    });
  });
}

function toastIn(host: HTMLElement, msg: string) {
  const t = el(`<div class="toast-solo">${msg}</div>`);
  host.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

/**
 * A Med Buddy's card, over the current screen. `back` is where the drug page's Back button
 * returns to; without it (when opened from a drug page) the label button just closes the card.
 */
export function medDetail(host: HTMLElement, id: string, opts: { force?: boolean; back?: () => void } = {}) {
  const m = MED[id];
  if (!opts.force && !isMet(id)) return;
  const mastery = save.meds[id]?.mastery ?? 0;
  const ov = el(`
  <div class="overlay open med-ov">
    <div class="med-card pop" style="--c1:${m.c1};--c2:${m.c2}">
      <button class="close" data-a="close" aria-label="Close">✕</button>
      <div class="mc-hero">${buddyHTML(m, 'xl', 'wow')}</div>
      <small class="nick">${m.nick}</small>
      <h2>${m.name}</h2>
      <div class="brand">${m.brand} · ${m.cls}</div>
      <div class="chips"><span>${ROUTE_LABEL[m.shape]}</span>${m.depts.map((d) => `<span>${DEPT[d].emoji} ${UNIT_LABEL[d]}</span>`).join('')}</div>
      <div class="speech">“${m.says}”</div>
      <div class="mc-sec"><h4>🦸 Superpower</h4><p>${m.power}</p></div>
      <div class="mc-sec"><h4>⚠️ Watch out</h4><ul>${m.watch.map((w) => `<li>${w}</li>`).join('')}</ul></div>
      ${m.sidekick ? `<div class="mc-sec"><h4>🤝 Sidekick</h4><p>${m.sidekick}</p></div>` : ''}
      <div class="mc-sec hook"><h4>🧠 Memory hook</h4><p>${m.hook}</p></div>
      ${quizHTML(m, '⚡ QUICK CHECK', 'mini')}
      <button class="btn violet wide label-btn" data-a="label">📖 Official label · Canadian products · interactions</button>
      <div class="mc-mastery"><span>Mastery</span><div class="mastery">${stars(mastery, 5)}</div></div>
    </div>
  </div>`);
  host.appendChild(ov);
  sfx.pop();
  const close = () => { ov.classList.add('closing'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  actions(ov, {
    close,
    label: () => (opts.back ? drug(m.lib || m.id, opts.back) : close()),
    quiz: (t) => {
      const ok = answerQuiz(t);
      if (ok === null) return;
      if (ok) { sfx.star(); buzz(15); } else sfx.wrong();
    },
  }, ['quiz']);
}

// ─────────────────────── SETTINGS ───────────────────────
function settings(host: HTMLElement) {
  const ov = el(`
  <div class="overlay open settings-ov">
    <div class="card pop">
      <button class="close" data-a="close" aria-label="Close">✕</button>
      <h2>Settings</h2>
      <label class="field"><span>Your name</span><input maxlength="16" value="${esc(save.name)}" /></label>
      <div class="toggles">
        <button class="toggle${save.sound ? ' on' : ''}" data-a="t" data-k="sound"><span>🔊 Sound</span><i></i></button>
        <button class="toggle${save.haptics ? ' on' : ''}" data-a="t" data-k="haptics"><span>📳 Vibration</span><i></i></button>
        <button class="toggle${save.unlockAll ? ' on' : ''}" data-a="t" data-k="unlockAll"><span>🔓 Unlock all buddies (demo)</span><i></i></button>
      </div>
      <div class="acct" data-acct hidden></div>
      <button class="btn coral small" data-a="reset">Reset progress</button>
      <p class="disclaimer">MyCoolNurse is a learning game, not a clinical reference. Always follow your orders, drug references and facility protocols.</p>
      <button class="btn teal wide" data-a="close">Done</button>
    </div>
  </div>`);
  host.appendChild(ov);
  const input = $<HTMLInputElement>(ov, 'input');
  let armed = false;
  const acct = $(ov, '[data-acct]');
  const SYNC = { guest: '', syncing: '⏳ Syncing…', synced: '✓ Progress saved to your account', error: '⚠️ Couldn\'t sync. Will retry.' };
  const drawAcct = () => {
    const u = me();
    acct.innerHTML = u
      ? `<div class="acct-row"><span class="acct-av">${esc((u.email[0] || '?').toUpperCase())}</span><span><b>${esc(u.email)}</b><small>${SYNC[syncState()]}</small></span></div>
         <div class="row">${u.admin ? '<a class="btn violet small" href="admin.html">🛠️ Admin</a>' : ''}<button class="btn small acct-out" data-a="out">Sign out</button></div>`
      : `<p class="acct-lead">Sign in to keep your progress on every device and get more Ask Nova questions.</p><button class="btn violet wide small" data-a="in">Sign in or create account</button>`;
  };
  let stopWatching = () => {};
  config().then((c) => { if (c) { acct.hidden = false; drawAcct(); stopWatching = onSync(drawAcct); } });
  const close = () => {
    stopWatching();
    save.name = input.value.trim().slice(0, 16) || save.name || 'Nova';
    persist();
    home();
  };
  actions(ov, {
    close,
    t: (t) => {
      const k = t.dataset.k as 'sound' | 'haptics' | 'unlockAll';
      save[k] = !save[k];
      t.classList.toggle('on', save[k]);
      persist();
    },
    in: () => { signIn(); },
    out: () => { signOut(); },
    reset: (t) => {
      if (!armed) { armed = true; t.textContent = 'Tap again to erase everything'; return; }
      resetSave();
      home();
    },
  });
}
