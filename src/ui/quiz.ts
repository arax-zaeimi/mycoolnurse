// The two-answer safety check every Med Buddy carries. It appears on the buddy's card and
// after stabilising a patient in a shift.
import type { Med } from '../data/meds';
import { shuffle } from './dom';
import { esc } from './html';

/** The quiz, with answer buttons as data-a="quiz" actions. `tag` is the label above the question. */
export function quizHTML(m: Med, tag: string, extraClass = '') {
  const answers = shuffle([{ t: m.quiz.a, ok: 1 }, { t: m.quiz.b, ok: 0 }]);
  return `<div class="quiz ${extraClass}" data-med="${m.id}">
    <div class="quiz-q"><span class="quiz-tag">${tag}</span><p>${esc(m.quiz.q)}</p></div>
    <div class="quiz-opts">${answers.map((a) => `<button class="qopt" data-a="quiz" data-ok="${a.ok}">${esc(a.t)}</button>`).join('')}</div>
  </div>`;
}

/** Marks the tapped answer and reveals the right one. Returns whether it was right, or null if already answered. */
export function answerQuiz(btn: HTMLElement): boolean | null {
  const box = btn.closest<HTMLElement>('.quiz')!;
  if (box.classList.contains('done')) return null;
  box.classList.add('done');
  const ok = btn.dataset.ok === '1';
  btn.classList.add(ok ? 'right' : 'wrongpick');
  box.querySelectorAll<HTMLElement>('.qopt[data-ok="1"]').forEach((b) => b.classList.add('right'));
  return ok;
}
