// An illustrated guide: the blocks the AI wrote from official documents, with photos, diagrams,
// charts, videos and a short quiz. Every claim opens to show the exact line it came from.
import { el, $ } from './dom';
import { esc } from './html';
import { sfx, buzz } from '../core/fx';
import { save, persist } from '../core/store';
import { getGuide, forgetGuide, GuideError, GUIDE_ERRORS, type Guide, type GuideAsk, type Block, type Row } from '../net/learn';
import { photoHTML, flowHTML, rangeChart, tableHTML, calcHTML, videosHTML, wireVisuals } from './visuals';
import { ecgHTML } from './ecg';
import { openFlag, flagButtonHTML } from './flag';

const ICON: Record<Block['kind'], string> = { points: '📌', steps: '👣', flow: '🔗', chart: '📊', table: '🗂️', ecg: '📈', calc: '🧮', photos: '📷' };
/** The most other ways of explaining the server offers. */
const MAX_AGAIN = 3;
const QUIZ_XP = 5;

const proof = (g: Guide, r: { source: number; quote: string }) => {
  const s = g.sources[r.source];
  return `<details class="proof"><summary>Source ${r.source + 1}</summary><q>${esc(r.quote)}</q><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)} ↗</a></details>`;
};

const proofs = (g: Guide, rows: Row[]) => `<div class="proofs">${rows.map((r) => `<div><b>${esc(r.label)}</b>${proof(g, r)}</div>`).join('')}</div>`;

function blockHTML(g: Guide, b: Block) {
  const texts = (rows: Row[]) => rows.map((r) => `<li>${r.label ? `<b>${esc(r.label)}</b>` : ''}${r.text ? `<p>${esc(r.text)}</p>` : ''}${r.picture ? photoHTML(r.picture) : ''}${proof(g, r)}</li>`).join('');
  let body = '';
  if (b.kind === 'steps') body = `<ol class="psteps">${texts(b.rows)}</ol>${b.partial ? `<p class="g-warn">⚠️ Steps that couldn't be proven word for word were left out. For the full procedure, open the source: <a href="${esc(g.sources[b.rows[0].source].url)}" target="_blank" rel="noopener">${esc(g.sources[b.rows[0].source].title)} ↗</a></p>` : ''}`;
  else if (b.kind === 'flow') body = flowHTML(b.rows.map((r) => ({ label: r.label, text: r.text, extra: (r.picture ? photoHTML(r.picture) : '') + proof(g, r) })));
  else if (b.kind === 'chart') body = rangeChart(b.rows, b.unit!) + proofs(g, b.rows);
  else if (b.kind === 'table') body = tableHTML(b.columns!, b.rows) + proofs(g, b.rows);
  else if (b.kind === 'ecg') body = ecgHTML(b.rhythm!) + `<ul class="gpoints">${texts(b.rows)}</ul>`;
  else if (b.kind === 'calc') body = calcHTML(b.calc!) + `<ul class="gpoints">${texts(b.rows)}</ul>`;
  else body = (b.pictures?.length ? `<div class="pgrid">${b.pictures.map((p) => photoHTML(p)).join('')}</div>` : '') + (b.rows.length ? `<ul class="gpoints">${texts(b.rows)}</ul>` : '');
  return `<section class="gb gb-${b.kind}"><h3><span>${ICON[b.kind]}</span>${esc(b.heading)}</h3>${body}</section>`;
}

export function guideHTML(g: Guide) {
  return `<article class="guide">
    <h2>${esc(g.title)}</h2>
    ${g.summary ? `<div class="g-sum"><small>💡 The one thing to remember</small><p>${esc(g.summary.text)}</p>${proof(g, g.summary)}</div>` : ''}
    ${g.blocks.map((b) => blockHTML(g, b)).join('')}
    ${g.labelPictures.length ? `<section class="gb"><h3><span>📦</span>From the manufacturer's label</h3><div class="pgrid">${g.labelPictures.map((p) => `<figure class="photo"><button data-zoom="${esc(p.url)}" data-cap="${esc(p.drug)}" data-from="DailyMed, US National Library of Medicine" data-url="${esc(p.url)}" aria-label="Enlarge"><img src="${esc(p.url)}" alt="Picture filed with the ${esc(p.drug)}" loading="lazy" /></button><figcaption><span>${esc(p.drug)}</span></figcaption></figure>`).join('')}</div><p class="rc-note">Pictures one US manufacturer filed with its label. Canadian products look different: always read the label in your hand.</p></section>` : ''}
    ${g.videos.length ? `<section class="gb"><h3><span>🎬</span>Watch it done</h3>${videosHTML(g.videos)}</section>` : ''}
    ${g.quiz.length ? `<section class="gb g-quiz"><h3><span>⚡</span>Check yourself</h3>${g.quiz.map((q, i) => `<div class="gq" data-gq="${i}"><p>${esc(q.q)}</p>${q.options.map((o, k) => `<button data-opt="${k}">${esc(o)}</button>`).join('')}<div data-why></div></div>`).join('')}</section>` : ''}
    ${g.missing ? `<p class="g-miss"><b>Not covered by these sources</b>${esc(g.missing)}</p>` : ''}
    <details class="g-src"><summary>📖 Official sources (${g.sources.length})</summary><ol>${g.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)} ↗</a></li>`).join('')}</ol></details>
    <p class="nova-note">Written by AI from the sources above. Each statement was matched to its quote and checked a second time; anything unproven was left out. It can still be wrong. For learning only: follow your orders, the product monograph and your hospital's policies.</p>
  </article>`;
}

// XP once per quiz question per visit.
const rewarded = new Set<string>();

function wireGuide(root: HTMLElement, g: Guide) {
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-opt]');
    const box = b?.closest<HTMLElement>('[data-gq]');
    if (!b || !box || box.classList.contains('answered')) return;
    const i = Number(box.dataset.gq), q = g.quiz[i], ok = Number(b.dataset.opt) === q.correct;
    box.classList.add('answered');
    box.querySelectorAll<HTMLElement>('[data-opt]').forEach((x) => { const k = Number(x.dataset.opt); x.classList.toggle('right', k === q.correct); x.classList.toggle('wrong', x === b && !ok); });
    const first = ok && !rewarded.has(g.key + i);
    if (first) { rewarded.add(g.key + i); save.xp += QUIZ_XP; persist(); }
    $(box, '[data-why]').innerHTML = `<div class="why${ok ? '' : ' bad'}"><b>${ok ? `✓ Yes${first ? ` · +${QUIZ_XP} XP` : ''}` : '✗ Not quite'}</b><p>${esc(q.why)}</p>${proof(g, q)}</div>`;
    if (ok) { sfx.correct(); buzz(15); } else sfx.wrong();
  });
}

const waitHTML = () => `<div class="g-wait"><div class="g-steps"><i>📚</i><i>🖼️</i><i>✏️</i><i>🔎</i></div><b>Making your illustrated guide…</b>
  <small>Reading the official documents, choosing pictures, drawing the charts, then checking every fact against its source. About a minute. Next time it opens at once.</small><small class="sim-secs" data-secs></small></div>`;

/**
 * Loads a guide into `host`: the waiting screen, the guide, or why it isn't there, with the buttons
 * for another explanation and for reporting a mistake. `onWait`: it has to be made first.
 */
export async function showGuide(host: HTMLElement, ask: GuideAsk, o: { flagHost?: HTMLElement; onWait?: () => void } = {}, again = 0): Promise<boolean> {
  const box = el('<div class="g-host"></div>');
  host.replaceChildren(box);
  box.innerHTML = '<div class="g-wait"><div class="spin"></div></div>';
  let tick = 0;
  try {
    const g = await getGuide(ask, again, () => {
      box.innerHTML = waitHTML();
      const t0 = Date.now();
      tick = window.setInterval(() => { const s = box.querySelector('[data-secs]'); if (!s?.isConnected) return clearInterval(tick); s.textContent = `${Math.round((Date.now() - t0) / 1000)} s`; }, 1000);
      o.onWait?.();
    });
    box.innerHTML = `${guideHTML(g)}<div class="g-end">${again < MAX_AGAIN ? '<button class="btn violet wide" data-again>🔄 Explain it another way</button>' : ''}${flagButtonHTML('Something wrong in this guide?')}</div>`;
    wireGuide(box, g);
    wireVisuals(box);
    box.querySelector('[data-again]')?.addEventListener('click', () => { sfx.tap(); host.closest('.g-scroll')?.scrollTo({ top: 0 }); void showGuide(host, ask, { flagHost: o.flagHost }, again + 1); });
    $(box, '[data-a="flag"]').addEventListener('click', (e) => {
      e.stopPropagation();
      openFlag(o.flagHost || document.body, { kind: 'lesson', ref: `guide:${g.key}`, title: `Illustrated guide: ${g.title}` });
      forgetGuide(g.key);
    });
    return true;
  } catch (e) {
    const code = e instanceof GuideError ? e.code : 'network';
    box.innerHTML = `<div class="callout info"><b>Hmm</b><p>${esc(GUIDE_ERRORS[code] || 'Something went wrong. Try again.')}</p></div>${code === 'not_covered' || code === 'off' ? '' : '<button class="btn teal wide" data-retry>Try again</button>'}`;
    box.querySelector('[data-retry]')?.addEventListener('click', () => void showGuide(host, ask, o, again));
    return false;
  } finally { clearInterval(tick); }
}

/** A guide over the current screen (a shift keeps running underneath). */
export function openGuide(ask: GuideAsk, title: string) {
  document.querySelector('.guide-ov')?.remove();
  const ov = el(`<div class="guide-ov" role="dialog" aria-label="Illustrated guide"><header><span class="nova-orb sm"><i></i><i></i><i></i></span><span><b>Illustrated guide</b><small>${esc(title)}</small></span><button class="icon-btn" data-x aria-label="Close">✕</button></header><div class="g-scroll scroll"><div data-g></div></div></div>`);
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('open'));
  $(ov, '[data-x]').addEventListener('click', () => { sfx.tap(); ov.classList.remove('open'); setTimeout(() => ov.remove(), 260); });
  void showGuide($(ov, '[data-g]'), ask, { flagHost: ov });
}

/** The button that opens one. Wire it with data-a="guide" (or your own action). */
export const guideButtonHTML = (label: string, small = 'Pictures, diagrams, steps and a quick quiz', action = 'guide') =>
  `<button class="guide-btn" data-a="${action}" type="button"><i>🖼️</i><span><b>${esc(label)}</b><small>${esc(small)}</small></span><em>›</em></button>`;
