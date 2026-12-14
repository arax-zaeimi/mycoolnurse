// "Something's wrong here": a nurse reports content that is wrong, unsafe, unclear or out of
// date. It goes to the admin's review queue, where a clinician checks it; the nurse sees the
// outcome later in Settings → My reports.
import { el, $, actions } from './dom';
import { esc } from './html';
import { api, ApiError, me } from '../net/api';
import { deviceId } from '../net/tutor';
import { save } from '../core/store';
import { sfx } from '../core/fx';

export interface FlagTarget {
  /** question | stage | debrief | drug | lesson | tutor | standards | other */
  kind: string;
  /** A stable reference: the drug id, the lesson id, the case id… */
  ref: string;
  /** What the nurse is looking at, in a few words. */
  title: string;
  /** A live case: the server keeps a copy of the stage with its answer key. */
  simId?: string;
  turn?: number;
  /** Anything else that helps the reviewer see what the nurse saw. */
  snapshot?: unknown;
}

const REASONS: [string, string][] = [
  ['wrong', '❌ It\'s wrong'], ['unsafe', '⚠️ Unsafe advice'], ['unclear', '🤔 Doesn\'t make sense'],
  ['outdated', '📅 Out of date'], ['typo', '✏️ Typo'], ['other', '💬 Something else'],
];

/** The small button that opens the form (wire it with data-a="flag"). */
export const flagButtonHTML = (label = 'Report a problem') => `<button class="flag-btn" data-a="flag" type="button">⚑ ${label}</button>`;

export function openFlag(host: HTMLElement, t: FlagTarget) {
  let reason = '';
  const ov = el(`
  <div class="overlay open flag-ov" role="dialog" aria-modal="true" aria-label="Report a problem">
    <div class="card pop">
      <button class="close" data-a="close" aria-label="Close">✕</button>
      <h2>⚑ Report a problem</h2>
      <p class="flag-what">${esc(t.title)}</p>
      <div class="flag-reasons">${REASONS.map(([k, l]) => `<button class="chip" data-a="reason" data-r="${k}">${l}</button>`).join('')}</div>
      <label class="field"><span>What's wrong? (a source helps: the monograph, your regulator…)</span>
        <textarea rows="4" maxlength="1000" placeholder="e.g. The label says the maximum is…"></textarea></label>
      <p class="flag-note">A clinical reviewer checks every report. Don't include real patient details.</p>
      <p class="flag-err" data-err hidden></p>
      <button class="btn teal wide" data-a="send" disabled>Send report</button>
    </div>
  </div>`);
  host.appendChild(ov);
  const box = $<HTMLTextAreaElement>(ov, 'textarea');
  const send = $<HTMLButtonElement>(ov, '[data-a="send"]');
  const ready = () => { send.disabled = !reason || (reason === 'other' && box.value.trim().length < 5); };
  box.addEventListener('input', ready);
  const close = () => ov.remove();
  actions(ov, {
    close,
    reason: (b) => {
      reason = b.dataset.r!;
      ov.querySelectorAll('.flag-reasons .chip').forEach((c) => c.classList.toggle('on', c === b));
      ready();
      box.focus();
    },
    send: async () => {
      send.disabled = true;
      send.textContent = 'Sending…';
      try {
        await api('/flag', { method: 'POST', body: { ...t, reason, comment: box.value.trim(), device: deviceId(), name: save.name } });
        sfx.correct();
        $(ov, '.card').innerHTML = `<div class="flag-done"><div class="big-ic">🙏</div><h2>Thank you!</h2>
          <p>A clinical reviewer will check this.${me() ? ' You\'ll see what happened in Settings → My reports.' : ''}</p>
          <button class="btn teal wide" data-a="close">Done</button></div>`;
      } catch (e) {
        const code = e instanceof ApiError ? e.code : 'network';
        const err = $(ov, '[data-err]');
        err.hidden = false;
        err.textContent = code === 'rate_limited' ? 'That\'s a lot of reports today. Thank you! Try again tomorrow.' : code === 'off' ? 'Reports are switched off right now.' : 'Couldn\'t send it. Check your connection and try again.';
        send.disabled = false;
        send.textContent = 'Send report';
      }
    },
  });
}

/** Settings → My reports: what became of each. */
export async function myFlagsHTML(): Promise<string> {
  if (!me()) return '';
  try {
    const r = await api<{ flags: { title: string; status: string; note?: string; at: string }[] }>('/me/flags');
    if (!r.flags.length) return '';
    const LABEL: Record<string, string> = { new: '⏳ Waiting', reviewing: '🔍 Being reviewed', confirmed: '✅ Confirmed: thank you!', fixed: '🛠️ Fixed', rejected: '💬 Checked: it\'s correct' };
    return `<details class="my-flags"><summary>⚑ My reports (${r.flags.length})</summary>${r.flags.map((f) => `<div class="mf"><b>${esc(f.title)}</b><span>${LABEL[f.status] || f.status}</span>${f.note ? `<small>${esc(f.note)}</small>` : ''}</div>`).join('')}</details>`;
  } catch { return ''; }
}
