import { go } from './router';
import { el, $, actions, shuffle, confetti, countUp } from './dom';
import { setScene } from '../engine/gfx';
import { sfx, buzz } from '../core/fx';
import { save, persist } from '../core/store';
import { drug } from './library';
import { esc } from './html';
import { JURISDICTIONS, CNA_CODE, ISMP, REPORTING, STD_QUIZ, RETRIEVED, type Jurisdiction } from '../data/standards';
import { TEST_PLAN, CLIENT_NEEDS, EXAM_FACTS, NCJMM, PHARM_ACTIVITIES, CJ_CASES } from '../data/nclex';

type Back = () => void;
const J = Object.fromEntries(JURISDICTIONS.map((j) => [j.id, j]));

// ─────────────────────── STANDARDS HUB ───────────────────────
export function standards(back: Back, jid = 'on') {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen learn">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>Nursing standards</h2><span></span></header>
      <div class="learn-body scroll">
        <div class="hero-card std">
          <div class="maple">🍁</div>
          <b>Medication standards across Canada</b>
          <small>From each province's and territory's nursing regulator. Pick yours.</small>
          <button class="btn sun small" data-a="quiz">🎯 Standards Quiz · ${STD_QUIZ.length} scenarios</button>
        </div>
        <div class="prov scroll-x">${JURISDICTIONS.map((j) => `<button class="prov-b${j.id === jid ? ' on' : ''}" data-a="prov" data-id="${j.id}"><span>${j.flag}</span>${j.short}</button>`).join('')}</div>
        <div class="jur" data-jur></div>

        <h3 class="sec-h">🤝 ${esc(CNA_CODE.title)}</h3>
        <p class="pane-lead">${esc(CNA_CODE.note)}</p>
        <div class="values">${CNA_CODE.values.map((v, i) => `<div class="value" style="--i:${i}"><span>${i + 1}</span>${esc(v)}</div>`).join('')}</div>
        <a class="ext" href="${CNA_CODE.url}" target="_blank" rel="noopener">Read the Code (Canadian Nurses Association) ↗</a>

        <h3 class="sec-h">⚠️ High-alert medications</h3>
        <p class="pane-lead">${esc(ISMP.def)}</p>
        <div class="ha-grid">${ISMP.groups.map(([g, e], i) => `<div class="ha-c" style="--i:${i}"><b>${esc(g)}</b><small>${esc(e)}</small></div>`).join('')}</div>
        <a class="ext" href="${ISMP.url}" target="_blank" rel="noopener">${esc(ISMP.title)} ↗</a>

        <h3 class="sec-h">📣 ${esc(REPORTING.title)}</h3>
        <ul class="pts">${REPORTING.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        <a class="ext" href="${REPORTING.url}" target="_blank" rel="noopener">Health Canada: MedEffect Canada ↗</a>

        <p class="disclaimer">Paraphrased from each regulator's own documents, retrieved ${RETRIEVED}. Standards change: always open the source and follow your employer's policies. In Ontario, the Ontario Nurses' Association (ONA) is the union. Practice standards come from the regulator, the College of Nurses of Ontario.</p>
      </div>
    </section>`);
    root.appendChild(view);
    const box = $(view, '[data-jur]');
    const show = (id: string) => {
      box.innerHTML = jurHTML(J[id]);
      box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap');
    };
    show(jid);
    actions(view, {
      back,
      prov: (b) => {
        view.querySelectorAll('.prov-b').forEach((x) => x.classList.toggle('on', x === b));
        b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
        jid = b.dataset.id!;
        show(jid);
      },
      quiz: () => stdQuiz(() => standards(back, jid)),
    });
  });
}

function jurHTML(j: Jurisdiction) {
  return `
    <div class="jur-head"><span class="jur-flag">${j.flag}</span><div><b>${esc(j.name)}</b><a href="${esc(j.site)}" target="_blank" rel="noopener">${esc(j.regulator)} ↗</a></div></div>
    ${j.note ? `<div class="callout info"><p>${esc(j.note)}</p></div>` : ''}
    ${j.medTitle ? `<div class="doc-tag"><b>📘 ${esc(j.medTitle)}</b>${j.medDate ? `<small>${esc(j.medDate)}</small>` : ''}</div>` : ''}
    ${j.pillars?.length ? `<div class="pillars">${j.pillars.map((p, i) => `<span style="--i:${i}">${esc(p)}</span>`).join('')}</div>` : ''}
    <ol class="pts">${j.points.map((p, i) => `<li style="--i:${i}">${esc(p.t)} <a class="cite" href="${esc(j.docs[p.src]?.url)}" target="_blank" rel="noopener" title="${esc(j.docs[p.src]?.title)}">[${p.src + 1}]</a></li>`).join('')}</ol>
    <div class="docs">${j.docs.map((d, i) => `<a href="${esc(d.url)}" target="_blank" rel="noopener"><span>${i + 1}</span><b>${esc(d.title)}</b>${d.date ? `<small>${esc(d.date)}</small>` : ''}<i>↗</i></a>`).join('')}</div>`;
}

// ─────────────────────── STANDARDS QUIZ ───────────────────────
export function stdQuiz(back: Back) {
  const deck = shuffle(STD_QUIZ);
  let i = 0, right = 0;
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen learn quizzer">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>Standards Quiz</h2><span class="count-pill" data-n></span></header>
      <div class="qbar"><i></i></div>
      <div class="learn-body scroll" data-q></div>
    </section>`);
    root.appendChild(view);
    const q = $(view, '[data-q]');
    const draw = () => {
      $(view, '[data-n]').textContent = `${Math.min(i + 1, deck.length)}/${deck.length}`;
      $(view, '.qbar i').style.width = `${(i / deck.length) * 100}%`;
      if (i >= deck.length) return finish();
      const c = deck[i];
      const j = J[c.j];
      const opts = shuffle([{ t: c.a, ok: 1 }, ...c.wrong.map((t) => ({ t, ok: 0 }))]);
      q.innerHTML = `<div class="scen pop">
        <div class="scen-tag">${j.flag} ${esc(j.name)}</div>
        <p class="scen-q">${esc(c.q)}</p>
        <div class="sopts">${opts.map((o, k) => `<button class="sopt" data-a="ans" data-ok="${o.ok}" style="--i:${k}"><span>${'ABC'[k]}</span>${esc(o.t)}</button>`).join('')}</div>
        <div class="why" hidden><b></b><p>${esc(c.why)}</p><a href="${esc(j.docs[c.src]?.url)}" target="_blank" rel="noopener">📘 ${esc(j.docs[c.src]?.title)} ↗</a>
          <button class="btn teal wide" data-a="next">${i + 1 < deck.length ? 'Next scenario ›' : 'See results'}</button></div>
      </div>`;
    };
    const finish = () => {
      const xp = right * 10;
      save.xp += xp; persist();
      q.innerHTML = `<div class="done-card pop"><div class="trophy">${right >= 8 ? '🏆' : right >= 5 ? '🥈' : '📚'}</div>
        <b class="big-score" data-s>0</b><small>of ${deck.length} correct · +${xp} XP</small>
        <p class="lead">${right >= 8 ? 'Standards superstar! Your regulator would be proud.' : right >= 5 ? 'Solid! Review the ones you missed.' : 'Every pro started here. Read the sources and try again.'}</p>
        <div class="row"><button class="btn teal" data-a="again">↻ Again</button><button class="btn violet" data-a="back">Done</button></div></div>`;
      countUp($(q, '[data-s]'), right, 800);
      if (right >= 8) { sfx.levelup(); confetti(view, 70); }
    };
    draw();
    actions(view, {
      back,
      ans: (b) => {
        const box = b.closest<HTMLElement>('.scen')!;
        if (box.classList.contains('answered')) return;
        box.classList.add('answered');
        const ok = b.dataset.ok === '1';
        b.classList.add(ok ? 'right' : 'wrongpick');
        box.querySelectorAll<HTMLElement>('.sopt').forEach((o) => { if (o.dataset.ok === '1') o.classList.add('right'); });
        const why = $(box, '.why');
        $(why, 'b').textContent = ok ? '✓ Correct' : '✗ Not quite';
        why.classList.toggle('bad', !ok);
        why.hidden = false;
        if (ok) { right++; sfx.star(); buzz(12); } else { sfx.wrong(); buzz([30, 40, 30]); }
        setTimeout(() => why.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
      },
      next: () => { i++; draw(); q.scrollTop = 0; },
      again: () => stdQuiz(back),
    }, ['ans']);
  });
}

// ─────────────────────── NCLEX LAB ───────────────────────
export function nclex(back: Back) {
  go((root) => {
    setScene(null);
    const R = 54, C = 2 * Math.PI * R;
    let acc = 0;
    const arcs = CLIENT_NEEDS.map((c, i) => {
      const len = (c.pct / 100) * C;
      const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${c.color}" stroke-width="22" stroke-dasharray="0 ${C}" data-len="${len - 1.5}" data-off="${-acc}" stroke-dashoffset="${-acc}" style="transition-delay:${i * 90}ms" data-i="${i}"/>`;
      acc += len;
      return s;
    }).join('');
    const view = el(`
    <section class="screen learn">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>NCLEX Lab</h2><span></span></header>
      <div class="learn-body scroll">
        <div class="hero-card nclex"><div class="maple">🎓</div><b>${esc(TEST_PLAN.title)}</b><small>${esc(TEST_PLAN.by)} · ${esc(TEST_PLAN.effective)}</small>
          <a class="ext" href="${TEST_PLAN.url}" target="_blank" rel="noopener">Open the official test plan (PDF) ↗</a></div>

        <h3 class="sec-h">🩺 Clinical judgment case studies</h3>
        <p class="pane-lead">Six steps, one client, the way the NCLEX tests clinical judgment. Every answer cites its source.</p>
        <div class="cj-list">${CJ_CASES.map((c, i) => `<button class="cj-card" data-a="cj" data-id="${c.id}" style="--i:${i}"><span class="cj-ic">${c.icon}</span><span><b>${esc(c.title)}</b><small>6 steps · ${esc(c.drug)}</small></span><em>${save.best['cj:' + c.id] ? '★'.repeat(save.best['cj:' + c.id]) : '›'}</em></button>`).join('')}</div>

        <h3 class="sec-h">📊 What the exam covers</h3>
        <div class="donut-wrap">
          <svg viewBox="0 0 140 140" class="donut">${arcs}<text x="70" y="66" text-anchor="middle" class="d-big" data-dt>16%</text><text x="70" y="84" text-anchor="middle" class="d-sm" data-ds>Pharmacology</text></svg>
          <ul class="legend">${CLIENT_NEEDS.map((c, i) => `<li data-a="seg" data-i="${i}" style="--c:${c.color}"><i></i><span>${esc(c.name)}</span><b>${c.pct}%</b></li>`).join('')}</ul>
        </div>
        <p class="pane-lead">Chart figures are from the test plan. Ranges per category: ${CLIENT_NEEDS.map((c) => `${esc(c.name)} ${c.range}`).join(' · ')}.</p>

        <h3 class="sec-h">🧠 The six clinical judgment steps (NCJMM)</h3>
        <div class="ladder">${NCJMM.map((s, i) => `<div class="rung" style="--i:${i}"><span>${s.icon}</span><div><b>${i + 1}. ${esc(s.k)}</b><small>${esc(s.t)}</small></div></div>`).join('')}</div>

        <h3 class="sec-h">💊 Pharmacological and parenteral therapies</h3>
        <p class="pane-lead">What the test plan says entry-level RNs do with medications. Each one links to practice in this app.</p>
        <ul class="act">${PHARM_ACTIVITIES.map((a, i) => `<li style="--i:${i}">${esc(a)}</li>`).join('')}</ul>

        <h3 class="sec-h">⏱️ How the exam works</h3>
        <ul class="pts">${EXAM_FACTS.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        <p class="disclaimer">Summarized from NCSBN's ${esc(TEST_PLAN.title)}. NCLEX® and NCLEX-RN® are registered trademarks of NCSBN, and this app isn't affiliated with or endorsed by NCSBN. Check your regulator for current registration requirements.</p>
      </div>
    </section>`);
    root.appendChild(view);
    // Animate the donut in.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      view.querySelectorAll<SVGCircleElement>('.donut circle').forEach((c) => c.setAttribute('stroke-dasharray', `${c.dataset.len} ${C}`));
    }));
    const focus = (i: number) => {
      view.querySelectorAll<SVGCircleElement>('.donut circle').forEach((c) => c.classList.toggle('dim', Number(c.dataset.i) !== i));
      view.querySelectorAll('.legend li').forEach((l, k) => l.classList.toggle('on', k === i));
      $(view, '[data-dt]').textContent = `${CLIENT_NEEDS[i].pct}%`;
      $(view, '[data-ds]').textContent = CLIENT_NEEDS[i].short;
    };
    setTimeout(() => focus(5), 1300);
    actions(view, {
      back,
      cj: (b) => cjCase(b.dataset.id!, () => nclex(back)),
      seg: (b) => focus(Number(b.dataset.i)),
    }, ['seg']);
  });
}

// ─────────────────────── CASE STUDY ───────────────────────
export function cjCase(id: string, back: Back) {
  const c = CJ_CASES.find((x) => x.id === id)!;
  let step = 0, right = 0;
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen learn quizzer">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>${c.icon} Case study</h2><span></span></header>
      <div class="steps">${NCJMM.map((s, i) => `<i data-st="${i}" title="${esc(s.k)}"><span>${s.icon}</span></i>`).join('')}</div>
      <div class="learn-body scroll" data-q></div>
    </section>`);
    root.appendChild(view);
    const q = $(view, '[data-q]');
    const chart = `<div class="chart"><b>${esc(c.title)}</b><p>${esc(c.story)}</p><div class="vitals">${c.data.map((v) => `<div class="vital${v.bad ? ' bad' : ''}"><small>${esc(v.k)}</small><b>${esc(v.v)}</b></div>`).join('')}</div></div>`;
    const draw = () => {
      view.querySelectorAll<HTMLElement>('.steps i').forEach((n, k) => { n.classList.toggle('now', k === step); n.classList.toggle('past', k < step); });
      if (step >= c.steps.length) return finish();
      const s = c.steps[step];
      const opts = shuffle([{ t: s.a, ok: 1 }, ...s.wrong.map((t) => ({ t, ok: 0 }))]);
      q.innerHTML = `${step === 0 ? chart : `<details class="chart-mini"><summary>📋 Client chart</summary>${chart}</details>`}
        <div class="scen pop"><div class="scen-tag">${NCJMM[s.step].icon} Step ${s.step + 1} · ${esc(NCJMM[s.step].k)}</div>
        <p class="scen-q">${esc(s.q)}</p>
        <div class="sopts">${opts.map((o, k) => `<button class="sopt" data-a="ans" data-ok="${o.ok}" style="--i:${k}"><span>${'ABC'[k]}</span>${esc(o.t)}</button>`).join('')}</div>
        <div class="why" hidden><b></b><p>${esc(s.why)}</p><small class="src-tag">Source: ${esc(s.src)}</small>
        <button class="btn teal wide" data-a="next">${step + 1 < c.steps.length ? 'Next step ›' : 'Finish case'}</button></div></div>`;
    };
    const finish = () => {
      const stars = right === 6 ? 3 : right >= 4 ? 2 : right >= 2 ? 1 : 0;
      const key = 'cj:' + c.id;
      save.best[key] = Math.max(save.best[key] ?? 0, stars);
      save.xp += right * 15; persist();
      q.innerHTML = `<div class="done-card pop"><div class="trophy">${'⭐'.repeat(stars) || '📚'}</div>
        <b class="big-score">${right}/6</b><small>clinical judgment steps · +${right * 15} XP</small>
        <p class="lead">${stars === 3 ? 'Flawless clinical judgment!' : 'Read the why on each step, then run it again.'}</p>
        <button class="btn violet wide" data-a="label">📖 Open the ${esc(c.drug)} label</button>
        <div class="row"><button class="btn teal" data-a="again">↻ Again</button><button class="btn coral" data-a="back">Done</button></div></div>`;
      if (stars === 3) { sfx.levelup(); confetti(view, 70); } else sfx.star();
    };
    draw();
    actions(view, {
      back,
      ans: (b) => {
        const box = b.closest<HTMLElement>('.scen')!;
        if (box.classList.contains('answered')) return;
        box.classList.add('answered');
        const ok = b.dataset.ok === '1';
        b.classList.add(ok ? 'right' : 'wrongpick');
        box.querySelectorAll<HTMLElement>('.sopt').forEach((o) => { if (o.dataset.ok === '1') o.classList.add('right'); });
        const why = $(box, '.why');
        $(why, 'b').textContent = ok ? '✓ Sound judgment' : '✗ Rethink this one';
        why.classList.toggle('bad', !ok);
        why.hidden = false;
        if (ok) { right++; sfx.star(); buzz(12); } else { sfx.wrong(); buzz([30, 40, 30]); }
        setTimeout(() => why.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
      },
      next: () => { step++; draw(); q.scrollTop = 0; },
      again: () => cjCase(id, back),
      label: () => drug(c.drug, () => cjCase(id, back)),
    }, ['ans']);
  });
}
