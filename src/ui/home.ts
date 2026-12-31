// The first screen: one search, the body systems, and the pages opened last. Playing a shift is
// one card further down: a nurse who came to look something up shouldn't have to pass the game.
import { go } from './router';
import { el, $, actions, pick } from './dom';
import { esc } from './html';
import { icon } from './icons';
import { link, recents, tile } from './book';
import { searchBox } from './search';
import { settings } from './settings';
import { refresh } from './nav';
import { setScene, tapAt } from '../engine/gfx';
import { HomeScene } from '../engine/homeScene';
import { SYSTEMS } from '../data/handbook/systems';
import { save, persist } from '../core/store';
import { sfx, buzz } from '../core/fx';
import { appStatus } from '../net/status';

let scene: HomeScene | null = null;

const SAYINGS = [
  'You\'re doing amazing 💚',
  'Coffee is basically a vital sign ☕',
  'Did you eat? Like, real food?',
  'Hydrate. Then chart. Then hydrate again.',
  'Every shift you show up, lives change.',
  'Bathroom break? You\'ve earned it.',
];

const hello = () => {
  const h = new Date().getHours();
  return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export function home(q?: string) {
  go((root) => {
    const s = (scene ??= new HomeScene());
    setScene(s);
    s.mood('wave', 1.6);
    const last = recents();
    const view = el(`
    <section class="screen hub calm hb-home">
      <div class="scroll" data-scroll>
        <header class="hb-top"><span class="hb-logo">MyCool<b>Nurse</b></span><button class="icon-btn" data-a="settings" aria-label="Settings">${icon('settings')}</button></header>
        <div class="banner" data-banner hidden></div>
        <div class="hb-hello"><div class="hb-nova" data-nova></div><p class="hb-say" data-say>${hello()}${save.name ? `, ${esc(save.name)}` : ''}. What do you need?</p></div>
        <div data-search></div>
        <div data-rest>
          ${last.length ? `<h3 class="hb-h">Opened last</h3><div class="hb-chips">${last.map((r) => `<a class="hb-chip" ${link(r.path)} style="--c:${esc(r.color)}"><i></i>${esc(r.name)}</a>`).join('')}</div>` : ''}
          <h3 class="hb-h">Diseases by body system</h3>
          <div class="hb-sys">${SYSTEMS.map((x) => `<a ${link(`diseases/${x.id}`)}>${tile(x.icon, x.color)}<b>${x.short}</b></a>`).join('')}</div>
          <h3 class="hb-h">Medications</h3>
          <div class="hb-two">
            <a class="hb-card" ${link('meds')}><span class="hb-ic">${icon('pill')}</span><span><b>By category</b><small>What each class does and what to check</small></span></a>
            <a class="hb-card" ${link('check')}><span class="hb-ic">${icon('clash')}</span><span><b>Check two drugs</b><small>What the labels say about giving both</small></span></a>
          </div>
          <h3 class="hb-h">When you feel like it</h3>
          <a class="hb-card wide" ${link('practice')}><span class="hb-ic" style="--c:var(--teal)">${icon('play')}</span><span><b>Practice a shift</b><small>Live patients, short lessons and quick games</small></span>${icon('right')}</a>
          <a class="credit" href="https://arax.zaeimi.dev/" target="_blank" rel="author noopener">Built by Arax Zaeimi</a>
        </div>
      </div>
    </section>`);
    root.appendChild(view);

    // Nova is drawn on the canvas behind the page, inside this box.
    const nova = $(view, '[data-nova]');
    s.frameTo(nova);
    nova.addEventListener('click', (e) => tapAt(e.clientX, e.clientY));
    s.onNurseTap = () => { sfx.pop(); buzz(10); $(view, '[data-say]').textContent = pick(SAYINGS); };

    const stop = searchBox($(view, '[data-search]'), $(view, '[data-rest]'), { q, first: 'diseases', placeholder: 'Disease, symptom, drug or skill' });
    actions(view, { settings: () => settings(view) });
    if (!save.name) onboarding(view);
    // The admin's announcement or maintenance notice.
    void appStatus().then((st) => {
      const msg = st?.maintenance ? '🛠️ MyCoolNurse is under maintenance: live cases are paused for a little while.' : st?.announcement;
      const b = view.querySelector<HTMLElement>('[data-banner]');
      if (!b || !msg) return;
      b.textContent = msg;
      b.classList.toggle('warn', !!st!.maintenance);
      b.hidden = false;
    });
    return () => { stop(); s.onNurseTap = undefined; s.frameTo(null); };
  });
}

function onboarding(host: HTMLElement) {
  const ov = el(`
  <div class="overlay open onboard">
    <div class="card pop">
      <h2>Hi, I'm Nova</h2>
      <p class="lead">Look up a disease, a medication or a skill in seconds. Everything comes from official sources. When you feel like it, practice a shift with me.</p>
      <label class="field"><span>What should I call you?</span>
        <input maxlength="16" placeholder="Your name" autocomplete="off" /></label>
      <button class="btn big teal" data-a="ok">Start</button>
    </div>
  </div>`);
  host.appendChild(ov);
  const input = $<HTMLInputElement>(ov, 'input');
  const ok = () => {
    save.name = input.value.trim().slice(0, 16) || 'Nurse';
    persist();
    refresh();
  };
  actions(ov, { ok });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
}
