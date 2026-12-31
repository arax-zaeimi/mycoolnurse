// Settings, over the current page: name, sound, case level, account, and the nurse's own reports.
import { el, $, actions } from './dom';
import { esc } from './html';
import { chooseStart } from './sim';
import { tierOf } from './practice';
import { forgetRecents } from './book';
import { refresh } from './nav';
import { myFlagsHTML } from './flag';
import { save, persist, resetSave } from '../core/store';
import { api, config, me, signIn, signOut } from '../net/api';
import { syncState, onSync } from '../net/sync';

export function settings(host: HTMLElement) {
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
    refresh();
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
      forgetRecents();
      refresh();
    },
  });
}
