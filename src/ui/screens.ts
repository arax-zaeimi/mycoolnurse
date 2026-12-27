import { go } from './router';
import { el, $, actions, pick } from './dom';
import { esc } from './html';
import { askNova } from './tutor';
import { askAnything } from './novaFab';
import { medExtrasHTML } from './medExtras';
import { quizHTML, answerQuiz } from './quiz';
import { buddyHTML, ROUTE_LABEL } from './buddy';
import { setScene, tapAt } from '../engine/gfx';
import { HomeScene } from '../engine/homeScene';
import { MEDS, MED } from '../data/meds';
import { DEPTS, DEPT, UNIT_LABEL } from '../data/departments';
import { save, persist, resetSave, levelInfo, isMet } from '../core/store';
import { sfx, buzz } from '../core/fx';
import { runSim, chooseStart } from './sim';
import type { Focus } from '../net/sim';
import { runSmash } from '../game/smash';
import { library, drug } from './library';
import { standards, nclex } from './learn';
import { academy } from './academy';
import { skills } from './skills';
import { openGuide, guideButtonHTML } from './guide';
import { config, me, signIn, signOut } from '../net/api';
import { syncState, onSync } from '../net/sync';
import { appStatus } from '../net/status';
import { myFlagsHTML } from './flag';
import { api } from '../net/api';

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
    scene.mood('wave', 1.6);
    const motd = medOfTheNight();
    const metCount = MEDS.filter((m) => isMet(m.id)).length;
    const view = el(`
    <section class="screen home">
      <header class="topbar">
        ${profileHTML()}
        <button class="icon-btn" data-a="settings" aria-label="Settings">⚙️</button>
      </header>
      <div class="stage-space"><div class="say">Hi${save.name ? ', ' + esc(save.name) : ''}! Ready for tonight? 💪</div></div>
      <div class="logo"><span class="l1">MyCool</span><span class="l2">Nurse<em>✚</em></span></div>
      <p class="tagline">Survive the shift. Master the meds.</p>
      <div class="home-side">
      <button class="motd" data-a="motd" style="--c1:${motd.c1}">
        ${buddyHTML(motd, 's')}
        <span><small>🌙 Tonight's buddy</small><b>${esc(motd.name)}</b><em>${esc(motd.nick)}</em></span>
        <i>›</i>
      </button>
      <div class="home-actions">
        <div class="banner" data-banner hidden></div>
        <button class="btn big" data-a="shift"><span class="play">▶</span> Start Shift</button>
        <button class="link join-link" data-a="coop">🎟️ Have a shift code? Join a friend</button>
        <div class="row">
          <button class="btn violet" data-a="squad">💊 Med Squad <span class="count-pill">${metCount}/${MEDS.length}</span></button>
          <button class="btn sun" data-a="smash">⚡ Suffix Smash</button>
        </div>
        <nav class="learn-tiles">
          <button class="learn-tile acd" data-a="academy"><span>🏥</span><b>Academy</b></button>
          <button class="learn-tile skl" data-a="skills"><span>🩹</span><b>Skills</b></button>
          <button class="learn-tile lib" data-a="library"><span>📚</span><b>Library</b></button>
          <button class="learn-tile std" data-a="standards"><span>🍁</span><b>Standards</b></button>
          <button class="learn-tile ncl" data-a="nclex"><span>🎓</span><b>NCLEX</b></button>
          <button class="learn-tile nov" data-a="nova"><span>💬</span><b>Ask Nova</b></button>
        </nav>
        <a class="credit" href="https://arax.zaeimi.dev/" target="_blank" rel="author noopener">Built by Arax Zaeimi</a>
      </div>
      </div>
    </section>`);
    root.appendChild(view);
    // The page scrolls on short screens: the mascot follows her slot, and taps on it reach her.
    const stage = $(view, '.stage-space');
    scene.frameTo(stage);
    stage.addEventListener('click', (e) => tapAt(e.clientX, e.clientY));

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
      // The co-op screens and the 3D unit load on first use, keeping the first screen fast.
      coop: () => void import('./coop').then((m) => m.coop(home)),
      squad: () => squad(),
      smash: () => smash(),
      settings: () => settings(view),
      motd: () => medDetail(view, motd.id, { force: true, back: home }),
      academy: () => academy(home),
      skills: () => skills(home),
      library: () => library(home),
      standards: () => standards(home),
      nclex: () => nclex(home),
      nova: () => askAnything(),
    });

    if (!save.name) onboarding(view);
    // The admin's announcement or maintenance notice.
    void appStatus().then((st) => {
      const b = view.querySelector<HTMLElement>('[data-banner]');
      if (!b || !st) return;
      const msg = st.maintenance ? '🛠️ MyCoolNurse is under maintenance: live cases are paused for a little while.' : st.announcement;
      if (!msg) return;
      b.textContent = msg;
      b.classList.toggle('warn', st.maintenance);
      b.hidden = false;
    });
    return () => { scene.onNurseTap = undefined; scene.frameTo(null); clearTimeout(sayTimer); };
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
const TIERS = ['Novice', 'Advanced beginner', 'Competent', 'Proficient', 'Expert'];
const tierOf = (lv: number) => TIERS[Math.min(4, Math.max(0, Math.round(lv) - 1))];

export function depts(focus: Focus = 'clinical') {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen depts">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>Pick your unit</h2><span></span></header>
      <p class="sub-lead">Every patient is written live by AI and changes with your decisions. ${save.simLevel ? `Your level: <b>${save.simLevel.toFixed(1)} · ${tierOf(save.simLevel)}</b>` : 'The difficulty adapts to you.'}</p>
      <div class="seg">
        <button class="${focus === 'clinical' ? 'on' : ''}" data-a="focus" data-f="clinical">🧠 Clinical judgment</button>
        <button class="${focus === 'pharm' ? 'on' : ''}" data-a="focus" data-f="pharm">💊 Pharmacology & calcs</button>
      </div>
      <div class="dept-list scroll">
        ${DEPTS.map((d, k) => `<button class="dept-card" data-a="dept" data-id="${d.id}" style="--c:${d.color};--d:${d.dark};animation-delay:${k * 50}ms">
            <div class="dc-blob">${d.emoji}</div>
            <div class="dc-txt"><b>${d.name}</b><small>${d.full}</small><p>${d.tag}</p></div>
            <div class="dc-side"><div class="rating">${stars(save.best[d.id] ?? 0)}</div><span class="go">GO ›</span></div>
          </button>`).join('')}
      </div>
    </section>`);
    root.appendChild(view);
    // Clinical shifts can be played with friends: ask first. Pharmacology shifts are solo only.
    actions(view, { back: () => home(), dept: (t) => (focus === 'clinical' ? startSheet(view, t.dataset.id!) : shift(t.dataset.id!, focus)), focus: (t) => depts(t.dataset.f as Focus) });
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
      const b = await m.hostShift(deptId, home);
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
export function shift(deptId: string, focus: Focus = 'clinical') {
  // Clinical shifts play in the realistic 3D unit; `?ward=classic` keeps the one-patient view.
  const classic = focus !== 'clinical' || new URLSearchParams(location.search).get('ward') === 'classic';
  const o = { dept: DEPT[deptId], focus, onExit: () => home() };
  if (classic) go((root) => runSim(root, o));
  else void import('./ward').then((m) => go((root) => m.runWard(root, o)));
}

// ─────────────────────── SMASH ───────────────────────
export function smash() {
  go((root) => {
    setScene(null);
    return runSmash(root, { onHome: () => home(), onAgain: () => smash() });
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
      <p class="sub-lead">Quick-reference cards. Each opens the full official label.</p>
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
          <b>${ok ? esc(m.name) : '???'}</b>
          <small>${ok ? esc(m.nick) : 'Meet on shift'}</small>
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
      <small class="nick">${esc(m.nick)}</small>
      <h2>${esc(m.name)}</h2>
      <div class="brand">${esc(m.brand)} · ${esc(m.cls)}</div>
      <div class="chips"><span>${ROUTE_LABEL[m.shape]}</span>${m.depts.map((d) => `<span>${DEPT[d].emoji} ${UNIT_LABEL[d]}</span>`).join('')}</div>
      <div class="speech">“${esc(m.says)}”</div>
      <div class="mc-sec"><h4>🦸 Superpower</h4><p>${esc(m.power)}</p></div>
      <div class="mc-sec"><h4>⚠️ Watch out</h4><ul>${m.watch.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>
      ${m.sidekick ? `<div class="mc-sec"><h4>🤝 Sidekick</h4><p>${esc(m.sidekick)}</p></div>` : ''}
      <div class="mc-sec hook"><h4>🧠 Memory hook</h4><p>${esc(m.hook)}</p></div>
      ${medExtrasHTML(m)}
      ${quizHTML(m, '⚡ QUICK CHECK', 'mini')}
      ${guideButtonHTML(`Teach me ${m.name}`, 'Illustrated: how it works, how to give it, what to watch')}
      <button class="btn violet wide nova-ask" data-a="nova" type="button">💬 Ask Nova about ${esc(m.name)}</button>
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
    guide: () => openGuide({ kind: 'drug', drug: m.lib || m.id }, m.name),
    nova: () => askNova({
      title: m.name, drug: m.name.toLowerCase(), urls: (m.sources || []).map((s) => s.url).slice(0, 3),
      suggestions: ['What should I check before giving it?', 'What are the serious side effects?', `What is the difference between ${m.name} and similar drugs?`],
    }),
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
      </div>
      <div class="lv-set"><span>🩺 Case level<b>${save.simLevel ? `${save.simLevel.toFixed(1)} · ${tierOf(save.simLevel)}` : 'not set yet'}</b></span><button class="btn small" data-a="lv">Change</button></div>
      <div class="acct" data-acct hidden></div>
      <div data-mine></div>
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
         <div class="row">${u.admin ? '<a class="btn violet small" href="console.html">🛠️ Admin</a>' : ''}<button class="btn small acct-out" data-a="out">Sign out</button></div>`
      : `<p class="acct-lead">Sign in to keep your progress on every device and get more Ask Nova questions.</p><button class="btn violet wide small" data-a="in">Sign in or create account</button>`;
  };
  let stopWatching = () => {};
  config().then((c) => { if (c) { acct.hidden = false; drawAcct(); stopWatching = onSync(drawAcct); } });
  // A signed-in nurse's reports and their standing in chat (strikes count down after 30 days).
  if (me()) {
    void Promise.all([
      myFlagsHTML(),
      api<{ strikes: number; limit: number; banned: boolean; mutedUntil: string | null }>('/me/standing').catch(() => null),
    ]).then(([flags, st]) => {
      const box = ov.querySelector<HTMLElement>('[data-mine]');
      if (!box) return;
      const standing = !st ? '' : st.banned
        ? '<p class="standing bad">⛔ Your account is banned from chat and co-op shifts.</p>'
        : st.strikes ? `<p class="standing warn">⚠️ Community warnings: <b>${st.strikes} of ${st.limit}</b>. Reaching ${st.limit} means a ban.${st.mutedUntil ? ` Chat paused until ${new Date(st.mutedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : ''}</p>` : '';
      box.innerHTML = standing + flags;
    });
  }
  const close = () => {
    stopWatching();
    save.name = input.value.trim().slice(0, 16) || save.name || 'Nova';
    persist();
    home();
  };
  actions(ov, {
    close,
    t: (t) => {
      const k = t.dataset.k as 'sound' | 'haptics';
      save[k] = !save[k];
      t.classList.toggle('on', save[k]);
      persist();
    },
    lv: () => chooseStart(ov, (lv) => { save.simLevel = lv; persist(); ov.remove(); settings(host); }),
    in: () => { signIn(); },
    out: () => { signOut(); },
    reset: (t) => {
      if (!armed) { armed = true; t.textContent = 'Tap again to erase everything'; return; }
      resetSave();
      home();
    },
  });
}
