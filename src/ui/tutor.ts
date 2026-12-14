// "Ask Nova": a bottom sheet where a nurse asks a question about the lesson or drug on screen.
// Nova (on the server) answers only from the official pages passed here, and shows its quotes.
import { el, $ } from './dom';
import { sfx, buzz } from '../core/fx';
import { esc } from './html';
import { askTutor, tutorOn, TutorError, type TutorAnswer } from '../net/tutor';
import { openFlag, flagButtonHTML } from './flag';

export interface NovaContext { title: string; urls?: string[]; drug?: string; suggestions?: string[] }

const ERR: Record<string, string> = {
  off: 'Nova is switched off right now.',
  daily_limit: 'You\'ve reached today\'s question limit. Nova will be back tomorrow.',
  guest_daily_limit: 'That\'s today\'s limit for guests. Sign in (Settings ⚙️) for more questions.',
  invalid_token: 'Your sign-in expired. Sign in again from Settings ⚙️.',
  ai_error: 'Nova had trouble answering. Try again in a moment.',
  ai_unavailable: 'Nova can\'t reach its AI service right now. Please try again later.',
  rate_limited: 'That\'s a lot of questions in a minute. Take a breath and try again shortly.',
  no_sources: 'Couldn\'t reach the official source pages just now. Try again in a moment.',
  busy: 'Nova is busy. Try again in a moment.',
  offline: 'You\'re offline. Nova needs a connection.',
  network: 'Couldn\'t reach Nova. Check your connection.',
};

function answerHTML(a: TutorAnswer) {
  const text = a.parts.map((p) => esc(p.text) + p.cites.map((c) => `<sup class="cite" data-c="${c}">${c + 1}</sup>`).join('')).join('')
    .replace(/\n- /g, '\n• ').split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  const sources = a.sources.map((s, i) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener"><span class="n">${i + 1}</span><b>${esc(s.title)} ↗</b></a>
    ${s.quotes.map((q) => `<blockquote>“${esc(q.trim())}”</blockquote>`).join('')}</li>`).join('');
  return `<div class="nova-ans pop">${text}</div>
    ${a.truncated ? '<p class="nova-note">The answer was cut short. Ask a narrower question for the rest.</p>' : ''}
    <h5>Official sources Nova used</h5><ol class="nova-src">${sources}</ol>
    <p class="nova-note">Nova is an AI study tutor. It answers only from the pages above, and can still make mistakes: check the quotes. Learning only, not clinical advice.</p>`;
}

export async function askNova(ctx: NovaContext) {
  const on = await tutorOn();
  document.querySelector('.nova-sheet')?.remove();
  const sheet = el(`
  <div class="nova-sheet" role="dialog" aria-label="Ask Nova">
    <div class="nova-scrim" data-x></div>
    <div class="nova-panel">
      <div class="nova-grab"></div>
      <header class="nova-h"><span class="nova-orb"><i></i><i></i><i></i></span><span><b>Ask Nova</b><small>${esc(ctx.title)}</small></span><button class="icon-btn" data-x aria-label="Close">✕</button></header>
      <div class="nova-body scroll">
        ${on ? `<p class="nova-lead">I answer only from official pages${ctx.drug ? ', including the FDA label' : ''}, and show you the exact lines I used.</p>
        <div class="nova-sugs">${(ctx.suggestions || []).map((s) => `<button class="chip" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
        <div data-out></div>`
        : `<div class="empty"><b>Nova isn't switched on yet</b><small>The AI tutor runs on the MyCoolNurse server, which keeps the AI keys private. It will switch on once the server is live.</small></div>`}
      </div>
      ${on ? `<form class="nova-form"><input type="text" maxlength="500" placeholder="Ask about this ${ctx.drug ? 'drug' : 'lesson'}…" enterkeyhint="send" autocomplete="off" /><button class="btn violet small" type="submit">Ask</button></form>` : ''}
    </div>
  </div>`);
  document.body.appendChild(sheet);
  requestAnimationFrame(() => sheet.classList.add('open'));
  const close = () => { sheet.classList.remove('open'); setTimeout(() => sheet.remove(), 320); };
  sheet.querySelectorAll('[data-x]').forEach((n) => n.addEventListener('click', close));
  if (!on) return;

  const out = $(sheet, '[data-out]');
  const input = $<HTMLInputElement>(sheet, 'input');
  let busy = false;
  const ask = async (q: string) => {
    q = q.trim();
    if (busy || q.length < 3) return;
    busy = true; sfx.pop();
    out.innerHTML = `<div class="nova-q">${esc(q)}</div><div class="nova-think"><i></i><i></i><i></i><span>Reading the official pages…</span></div>`;
    $(sheet, '.nova-sugs').hidden = true;
    try {
      const a = await askTutor({ q, urls: ctx.urls, drug: ctx.drug });
      out.innerHTML = `<div class="nova-q">${esc(q)}</div>${answerHTML(a)}${flagButtonHTML('Report this answer')}`;
      $(out, '[data-a="flag"]').addEventListener('click', () => openFlag(sheet, {
        kind: 'tutor', ref: ctx.drug || ctx.title, title: `Nova on ${ctx.title}: ${q.slice(0, 140)}`,
        snapshot: { q, answer: a.parts.map((p) => p.text).join(''), sources: a.sources.map((s) => s.url) },
      }));
      sfx.star(); buzz(10);
    } catch (e) {
      const code = e instanceof TutorError ? e.code : 'network';
      out.innerHTML = `<div class="nova-q">${esc(q)}</div><div class="callout info"><b>Hmm</b><p>${esc(ERR[code] || 'Something went wrong. Try again.')}</p></div>`;
      sfx.wrong();
    } finally { busy = false; input.value = ''; }
  };
  $(sheet, 'form').addEventListener('submit', (ev) => { ev.preventDefault(); input.blur(); ask(input.value); });
  sheet.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => b.addEventListener('click', () => ask(b.dataset.s!)));
  out.addEventListener('click', (ev) => {
    const c = (ev.target as HTMLElement).closest<HTMLElement>('.cite');
    if (!c) return;
    const li = sheet.querySelectorAll<HTMLElement>('.nova-src > li')[Number(c.dataset.c)];
    li?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    li?.classList.remove('flash'); void li?.offsetWidth; li?.classList.add('flash');
  });
}
