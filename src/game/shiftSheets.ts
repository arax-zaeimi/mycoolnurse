// The bottom sheet in a shift: a patient's case, then what happened after the nurse picked a
// Med Buddy. Pure templates: shift.ts owns the state and wires up the buttons.
import { MED, type Case, type Patient } from '../data/meds';
import type { Dept } from '../data/departments';
import { buddyHTML, ROUTE_LABEL } from '../ui/buddy';
import { quizHTML } from '../ui/quiz';

export function caseSheet(bed: number, dept: Dept, c: Case, p: Patient, options: string[]) {
  return `
    <div class="sheet-grab"></div>
    <div class="pt-row">
      <div class="pt-ava">${p.emoji}</div>
      <div class="pt-meta"><b>${p.name}, ${p.age}</b><small>Bed ${bed + 1} · ${dept.name}</small></div>
      <button class="later" data-a="later">Later ↩</button>
    </div>
    <div class="case-head"><span class="case-ic">${c.icon}</span><h3>${c.title}</h3></div>
    <p class="case-story">${c.story}</p>
    <div class="vitals">${c.vitals.map((v) => `<span class="vital${v.bad ? ' bad' : ''}"><small>${v.k}</small>${v.v}</span>`).join('')}</div>
    <div class="pick-label">Pick your Med Buddy 👇</div>
    <div class="opts">${options.map((id, k) => {
      const m = MED[id];
      return `<button class="opt" data-a="pick" data-id="${id}" style="--c1:${m.c1};--c2:${m.c2};animation-delay:${k * 70}ms">
        ${buddyHTML(m, 's')}<b>${m.name}</b><small>${m.cls}</small></button>`;
    }).join('')}</div>`;
}

/** The nursing points for a med: shown after a wrong pick, or after the safety check. */
export function learnBlock(id: string) {
  const m = MED[id];
  return `<div class="learn">
    <div class="learn-row"><b>⚠️ Watch out</b><ul>${m.watch.map((w) => `<li>${w}</li>`).join('')}</ul></div>
    ${m.sidekick ? `<div class="learn-row"><b>🤝 Sidekick</b><p>${m.sidekick}</p></div>` : ''}
    <div class="learn-row hook"><b>🧠 Memory hook</b><p>${m.hook}</p></div>
  </div>`;
}

export function rightPickSheet(c: Case, points: number, safetyBonus: number) {
  const m = MED[c.med];
  return `
    <div class="sheet-grab"></div>
    <div class="res-head good"><span class="res-badge">✅ Stabilized!</span><b class="res-pts">+${points}</b></div>
    <div class="hero-row">
      ${buddyHTML(m, 'l', 'wow')}
      <div class="hero-txt">
        <small class="nick" style="--c1:${m.c1}">${m.nick}</small>
        <h3>${m.name}</h3>
        <div class="brand">${m.brand} · ${ROUTE_LABEL[m.shape]}</div>
        <div class="speech">“${m.says}”</div>
      </div>
    </div>
    <div class="power"><b>🦸 Superpower</b><p>${m.power}</p></div>
    ${quizHTML(m, `⚡ SAFETY CHECK <em>+${safetyBonus}</em>`)}
    <div class="learn-slot"></div>
    <button class="btn teal wide" data-a="close">Back to the floor →</button>`;
}

export function wrongPickSheet(c: Case, chosenId: string) {
  const m = MED[c.med];
  const x = MED[chosenId];
  return `
    <div class="sheet-grab"></div>
    <div class="res-head bad"><span class="res-badge">😅 Not quite!</span><small>Your charge nurse stepped in</small></div>
    <div class="cmp wrong">
      ${buddyHTML(x, 's', 'sad')}
      <div><small>You picked</small><b>${x.name} · ${x.nick}</b><p>${x.power}</p></div>
    </div>
    <div class="cmp right">
      ${buddyHTML(m, 's', 'wow')}
      <div><small>This patient needed</small><b>${m.name} · ${m.nick}</b><p>${m.power}</p></div>
    </div>
    ${learnBlock(m.id)}
    <button class="btn violet wide" data-a="close">Got it, back to the floor →</button>`;
}
