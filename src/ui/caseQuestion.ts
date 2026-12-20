// The question card of a live case and its feedback: shared by the classic shift (sim.ts)
// and the 3D ward (ward.ts). The server grades; this only collects the answer and shows
// the result with the rationale and the official quotes.
import { el, $, actions } from './dom';
import { esc } from './html';
import { flowHTML, photoHTML } from './visuals';
import { guideButtonHTML } from './guide';
import type { SimStage, SimAnswer, AnswerIn, Quote } from '../net/sim';

type Q = NonNullable<SimStage['question']>;

export const KIND_ICON: Record<string, string> = { lab: '🧪', abg: '🫧', ecg: '📈', imaging: '🩻', assessment: '🩺', device: '🖥️', order: '📝', mar: '💊', note: '🗒️' };
const TYPE_LABEL: Record<string, string> = { single: 'Choose the best answer', multi: 'Select all that apply', order: 'Put in priority order (first at the top)', calc: 'Calculate', free: 'Write your answer' };

/** A question with its inputs. Calls `onSubmit` with the answer; the caller sends it. */
export class QuestionCard {
  el: HTMLElement;
  private order: number[];
  private picked = new Set<number>();
  private shownAt = performance.now();
  private clock: number;

  /** `onPick`: told what the nurse has picked so far (co-op shifts show it to teammates as a suggestion). */
  constructor(private q: Q, private onSubmit: (a: AnswerIn) => void, private onPick?: (picked: number[]) => void) {
    this.order = q.options.map((_, i) => i);
    this.el = el(`
      <div class="qbox" data-q>
        <div class="qtag"><span>${esc(q.ncjmm)}</span><em data-clock>0 s</em></div>
        <p class="qp">${esc(q.prompt)}</p>
        <small class="qtype">${TYPE_LABEL[q.type]}</small>
        <div class="qmarks" data-marks hidden></div>
        <div class="qin">${this.inputHTML()}</div>
        <button class="btn sun wide" data-a="submit" disabled>Submit</button>
      </div>`);
    this.clock = window.setInterval(() => {
      const t = $(this.el, '[data-clock]');
      if (!t?.isConnected) return this.stop();
      t.textContent = `${Math.round((performance.now() - this.shownAt) / 1000)} s`;
    }, 1000);
    actions(this.el, {
      submit: () => { this.stop(); this.onSubmit(this.collect()); },
      opt: (b) => this.pick(Number(b.dataset.i)),
      up: (b) => this.move(Number(b.dataset.k), -1),
      down: (b) => this.move(Number(b.dataset.k), 1),
    }, ['opt']);
    this.el.addEventListener('input', () => this.canSubmit());
    this.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as HTMLElement).matches('[data-calc]')) $<HTMLButtonElement>(this.el, '[data-a="submit"]').click(); });
    this.canSubmit();
  }

  stop() { clearInterval(this.clock); }

  /** While the answer is on its way: locked, with a message on the button. */
  sending(on: boolean) {
    this.el.classList.toggle('sent', on);
    const b = $<HTMLButtonElement>(this.el, '[data-a="submit"]');
    b.disabled = on;
    b.textContent = on ? (this.q.type === 'free' ? 'Grading your answer…' : 'Checking…') : 'Submit';
  }

  private inputHTML() {
    const q = this.q;
    if (q.type === 'single' || q.type === 'multi') {
      return q.options.map((t, i) => `<button class="sopt${q.type === 'multi' ? ' multi' : ''}" data-a="opt" data-i="${i}"><span>${q.type === 'multi' ? '☐' : 'ABCDEFGH'[i]}</span>${esc(t)}</button>`).join('');
    }
    if (q.type === 'order') {
      const o = this.order;
      return `<ol class="ord">${o.map((i, k) => `<li><span class="on">${k + 1}</span><p>${esc(q.options[i])}</p><span class="mv"><button data-a="up" data-k="${k}" aria-label="Move up" ${k ? '' : 'disabled'}>▲</button><button data-a="down" data-k="${k}" aria-label="Move down" ${k < o.length - 1 ? '' : 'disabled'}>▼</button></span></li>`).join('')}</ol>`;
    }
    if (q.type === 'calc') return `<label class="calc"><input data-calc type="text" inputmode="decimal" placeholder="Your answer" autocomplete="off" /><b>${esc(q.unit)}</b></label>`;
    return `<textarea data-free rows="5" maxlength="1200" placeholder="Write it as you would say or chart it…"></textarea>`;
  }

  private pick(i: number) {
    const q = this.q;
    if (q.type === 'single') this.picked = new Set([i]);
    else if (this.picked.has(i)) this.picked.delete(i); else this.picked.add(i);
    this.el.querySelectorAll<HTMLElement>('.sopt').forEach((x) => {
      const on = this.picked.has(Number(x.dataset.i));
      x.classList.toggle('on', on);
      if (q.type === 'multi') x.querySelector('span')!.textContent = on ? '☑' : '☐';
    });
    this.canSubmit();
    this.onPick?.([...this.picked]);
  }

  /** Teammates' picks, shown as their initials on the options (co-op). */
  setMarks(marks: { initials: string; color: string; picked: number[] }[]) {
    this.el.querySelectorAll('.sopt .mk').forEach((x) => x.remove());
    for (const m of marks) {
      for (const i of m.picked) {
        const opt = this.el.querySelector(`.sopt[data-i="${i}"]`);
        opt?.insertAdjacentHTML('beforeend', `<em class="mk" style="--c:${m.color}" title="A teammate's pick">${esc(m.initials)}</em>`);
      }
    }
    const box = $(this.el, '[data-marks]');
    const who = marks.filter((m) => m.picked.length);
    box.hidden = !who.length;
    box.innerHTML = who.length ? `💡 ${who.map((m) => `<em class="mk" style="--c:${m.color}">${esc(m.initials)}</em>`).join('')} ${who.length > 1 ? 'are' : 'is'} looking at this too: their picks are marked.` : '';
  }

  private move(k: number, d: number) {
    const o = this.order, j = k + d;
    if (j < 0 || j >= o.length) return;
    [o[k], o[j]] = [o[j], o[k]];
    $(this.el, '.qin').innerHTML = this.inputHTML();
  }

  private canSubmit() {
    const q = this.q;
    const b = $<HTMLButtonElement>(this.el, '[data-a="submit"]');
    const ready = q.type === 'single' || q.type === 'multi' ? this.picked.size > 0
      : q.type === 'calc' ? Number.isFinite(parseFloat(($<HTMLInputElement>(this.el, '[data-calc]')?.value || '').replace(',', '.')))
      : q.type === 'free' ? ($<HTMLTextAreaElement>(this.el, '[data-free]')?.value.trim().length || 0) > 10
      : true;
    b.disabled = !ready;
  }

  private collect(): AnswerIn {
    switch (this.q.type) {
      case 'single': return { choice: [...this.picked][0] };
      case 'multi': return { choices: [...this.picked] };
      case 'order': return { order: this.order };
      case 'calc': return { value: parseFloat($<HTMLInputElement>(this.el, '[data-calc]').value.replace(',', '.')) };
      default: return { text: $<HTMLTextAreaElement>(this.el, '[data-free]').value.trim() };
    }
  }
}

/** 'good' | 'part' | 'bad', and its heading. */
export const verdictOf = (score: number) => (score >= 0.99 ? ['good', '✓ Spot on'] : score >= 0.5 ? ['part', '◐ Partly right'] : ['bad', '✗ Not this time']) as [string, string];

/** The graded answer: the options marked, the rationale and the take-away. Ends with a Continue button (data-a="continue");
 * data-a="guide" opens the illustrated guide about the question. */
export function feedbackHTML(q: Q, a: AnswerIn, r: SimAnswer, continueLabel = 'Continue ›') {
  const verdict = verdictOf(r.score);
  const mine = new Set(a.choices ?? (a.choice !== undefined ? [a.choice] : []));
  const opts = q.type === 'order'
    ? `<ol class="ord done">${r.correct.map((i, k) => `<li class="${(a.order || [])[k] === i ? 'ok' : 'no'}"><span class="on">${k + 1}</span><p>${esc(q.options[i])}<small>${esc(r.whys[i] || '')}</small></p></li>`).join('')}</ol>
       <small class="note">The correct order. Green: where you had it right.</small>`
    : q.options.length ? q.options.map((t, i) => {
      const right = r.correct.includes(i), chose = mine.has(i);
      return `<div class="fopt ${right ? 'right' : ''} ${chose && !right ? 'wrongpick' : ''} ${chose ? 'chose' : ''}"><b>${right ? '✓' : chose ? '✗' : '·'} ${esc(t)}${chose ? ' <em class="you">your pick</em>' : right && q.type === 'multi' ? ' <em class="you miss">missed</em>' : ''}</b><small>${esc(r.whys[i] || '')}</small></div>`;
    }).join('') : '';
  const calc = q.type === 'calc' && r.calc ? `<div class="fopt right"><b>✓ ${r.calc.answer} ${esc(r.calc.unit)}</b><small>You answered ${a.value} ${esc(r.calc.unit)}.</small></div>` : '';
  const free = q.type === 'free' ? `<div class="fopt chose"><b>Your answer</b><small>${esc(a.text || '')}</small></div>
    ${r.feedback ? `<p class="fb">${esc(r.feedback)}</p>` : ''}${r.missed.length ? `<ul class="missed">${r.missed.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
    ${r.rubric ? `<details class="rubric"><summary>What a complete answer covers</summary><p>${esc(r.rubric)}</p></details>` : ''}` : '';
  const lvMove = r.level > r.levelBefore ? `<span class="up">▲ Level ${r.level.toFixed(1)}: harder cases ahead</span>` : r.level < r.levelBefore ? `<span class="down">▼ Level ${r.level.toFixed(1)}: clearer cues next</span>` : `<span>Level ${r.level.toFixed(1)}</span>`;
  return `
    <div class="fbox ${verdict[0]}">
      <div class="fhead"><b>${verdict[1]}</b><span class="pts">+${r.points}</span></div>
      <div class="fmeta"><span>⏱ ${r.seconds} s ${r.pace === 'fast' ? '· fast ⚡' : r.pace === 'slow' ? '· slow' : ''}</span>${lvMove}</div>
      <p class="qp small">${esc(q.prompt)}</p>
      ${opts}${calc}${free}
      ${r.how.length > 1 ? `<div class="teach"><small>${q.type === 'calc' ? '🧮 Step by step' : '🔗 How it fits together'}</small>${flowHTML(r.how)}</div>` : ''}
      ${r.teaching ? `<div class="teach"><small>🧠 Why it matters</small><p>${esc(r.teaching)}</p></div>` : ''}
      ${r.pictures.length ? `<div class="teach"><small>📷 See it</small><div class="pgrid">${r.pictures.map((p) => photoHTML(p)).join('')}</div></div>` : ''}
      ${guideButtonHTML('Teach me this properly')}
      ${quotesHTML(r.evidence)}
      <button class="btn teal wide" data-a="continue">${continueLabel}</button>
    </div>`;
}

export function quotesHTML(list: Quote[]) {
  if (!list.length) return `<p class="src-none">No official quote backs this rationale: it was written by the AI. Check it against the product monograph, your regulator's standards and your hospital policy.</p>`;
  return `<div class="srcs"><small>📖 From the official sources</small>${list.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener"><q>${esc(x.quote)}</q><span>${esc(x.title)} ↗</span></a>`).join('')}</div>`;
}
