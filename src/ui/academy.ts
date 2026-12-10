// Unit Academy: learn a new unit (ICU, Cardiology) through short interactive lessons,
// a drug-class game built from the Drug Library, and a timed "first shift" challenge.
import { go } from './router';
import { el, $, actions, shuffle, confetti, countUp } from './dom';
import { setScene } from '../engine/gfx';
import { sfx, buzz } from '../core/fx';
import { save, persist } from '../core/store';
import { esc, drug } from './library';
import { askNova } from './tutor';
import { loadIndex, type IndexDrug } from '../library/api';
import { ensureContent } from '../net/content';
import { TRACKS, ACAD_SOURCES, trackById, type Track, type Lesson, type Step } from '../data/academy';

type Back = () => void;
type QStep = Exclude<Step, { k: 'card' }>;

const lessonStars = (l: Lesson) => save.best['acad:' + l.id] ?? -1;
const trackDone = (t: Track) => t.lessons.filter((l) => lessonStars(l) >= 0).length;
// A step's source is a key into ACAD_SOURCES (built-in lessons) or a full URL (admin-added lessons).
const srcOf = (k: string) => ACAD_SOURCES[k] || (/^https:\/\//.test(k) ? { org: new URL(k).hostname.replace(/^www\./, ''), title: 'Official source', url: k } : undefined);
const srcChip = (k: string) => {
  const s = srcOf(k);
  return s ? `<a class="src-chip" href="${esc(s.url)}" target="_blank" rel="noopener"><i>📎</i><span><b>${esc(s.org)}</b> · ${esc(s.title)}</span>↗</a>` : '';
};
const ring = (done: number, total: number, color: string) => {
  const r = 22, c = 2 * Math.PI * r, k = total ? done / total : 0;
  return `<svg class="ring" viewBox="0 0 54 54"><circle cx="27" cy="27" r="${r}" class="ring-bg"/><circle cx="27" cy="27" r="${r}" class="ring-fg" style="stroke:${color};--len:${c};--off:${c * (1 - k)}"/><text x="27" y="31">${done}/${total}</text></svg>`;
};

// ─────────────────────── HUB ───────────────────────
export function academy(back: Back) {
  // Admin-added lessons load first (briefly; the built-in ones work offline).
  Promise.race([ensureContent(), new Promise((r) => setTimeout(r, 2500))]).finally(() => academyNow(back));
}

function academyNow(back: Back) {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen learn acad">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>Unit Academy</h2><span></span></header>
      <div class="learn-body scroll">
        <div class="hero-card acad-hero">
          <div class="acad-orbit"><span>🫁</span><span>🫀</span><span>💉</span><span>📈</span></div>
          <b>Moving to a new unit?</b>
          <small>Bite-size lessons, procedure drills and a first-shift challenge. Every fact links to its official source.</small>
        </div>
        <div class="tracks">${TRACKS.map((t, i) => `
          <button class="track-card" data-a="track" data-id="${t.id}" style="--tc:${t.color};--i:${i}">
            <span class="tc-ic">${t.icon}</span>
            <span class="tc-txt"><b>${esc(t.full)}</b><small>${esc(t.tagline)}</small>
              <span class="tc-meta">${t.lessons.length} lessons · ${t.meds.reduce((n, g) => n + g.ids.length, 0)} drugs · first-shift challenge</span></span>
            ${ring(trackDone(t), t.lessons.length, t.color)}
          </button>`).join('')}
        </div>
        <p class="lib-foot">More units are coming. Lessons are written from NHLBI (NIH), CDC, CACCN and NCSBN pages, and drug games from FDA labels and Health Canada.</p>
      </div>
    </section>`);
    root.appendChild(view);
    view.querySelectorAll<SVGCircleElement>('.ring-fg').forEach((c) => requestAnimationFrame(() => c.classList.add('go')));
    actions(view, { back, track: (b) => track(b.dataset.id!, () => academy(back)) });
  });
}

// ─────────────────────── TRACK ───────────────────────
export function track(id: string, back: Back) {
  const t = trackById(id)!;
  go((root) => {
    setScene(null);
    const nextIdx = Math.max(0, t.lessons.findIndex((l) => lessonStars(l) < 0));
    const shiftBest = save.best['shift:' + t.id] ?? -1;
    const dripBest = save.best['drip:' + t.id] ?? -1;
    const view = el(`
    <section class="screen learn acad" style="--tc:${t.color}">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>${t.icon} ${esc(t.name)}</h2><span></span></header>
      <div class="learn-body scroll">
        <div class="track-hero"><span class="th-ic">${t.icon}</span><b>${esc(t.full)}</b><small>${esc(t.tagline)}</small>${ring(trackDone(t), t.lessons.length, '#fff')}</div>
        <details class="bridge" ${trackDone(t) ? '' : 'open'}><summary>🧭 ${esc(t.bridge.title)}<i></i></summary><ul>${t.bridge.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></details>

        <h3 class="sec-h">📚 Lessons</h3>
        <div class="path">${t.lessons.map((l, i) => {
          const st = lessonStars(l);
          const cls = st >= 0 ? 'done' : i === nextIdx ? 'next' : '';
          return `<button class="node ${cls}" data-a="lesson" data-id="${l.id}" style="--i:${i}">
            <span class="node-ic">${l.icon}</span>
            <span class="node-txt"><b>${esc(l.title)}</b><small>${esc(l.blurb)} · ${l.steps.length} steps</small></span>
            <span class="node-st">${st >= 0 ? '⭐'.repeat(st) || '✓' : i === nextIdx ? '<em>Start</em>' : '›'}</span>
          </button>`;
        }).join('')}</div>

        <h3 class="sec-h">💉 Drip room</h3>
        <button class="tool-btn game" data-a="drip"><span class="big-ic">🎯</span><span><b>Class match</b><small>Name the drug class from the FDA label, against the clock${dripBest >= 0 ? ` · best ${dripBest}` : ''}</small></span><em>›</em></button>
        <div class="medgroups">${t.meds.map((g) => `<div class="mg"><h5>${g.icon} ${esc(g.name)}</h5><div class="chips-wrap">${g.ids.map((m) => `<button class="chip" data-a="med" data-id="${m}">${esc(m.replace(/-/g, ' '))}</button>`).join('')}</div></div>`).join('')}</div>

        <h3 class="sec-h">🚨 First shift</h3>
        <button class="shift-card" data-a="shift"><span class="clock">07:00</span><span><b>Survive your first ${esc(t.name)} shift</b><small>10 rapid calls from every lesson · 3 lives${shiftBest >= 0 ? ` · best ${'⭐'.repeat(shiftBest) || '0 ⭐'}` : ''}</small></span><em>›</em></button>
        <button class="tool-btn nova" data-a="nova"><span class="nova-orb sm"><i></i><i></i><i></i></span><span><b>Ask Nova about ${esc(t.name)}</b><small>AI tutor that answers from the lesson sources</small></span><em>›</em></button>
      </div>
    </section>`);
    root.appendChild(view);
    view.querySelectorAll<SVGCircleElement>('.ring-fg').forEach((c) => requestAnimationFrame(() => c.classList.add('go')));
    const self = () => track(id, back);
    actions(view, {
      back,
      lesson: (b) => lesson(t, t.lessons.find((l) => l.id === b.dataset.id)!, self),
      med: (b) => drug(b.dataset.id!, self),
      drip: () => dripMatch(t, self),
      shift: () => firstShift(t, self),
      nova: () => askNova({
        title: t.full, urls: [...new Set(t.lessons.flatMap((l) => l.steps.map((s) => srcOf(s.src)?.url)).filter((u): u is string => !!u))].slice(0, 3),
        suggestions: t.id === 'icu' ? ['What are the risks of being on a ventilator?', 'What are the signs of sepsis?', 'How is ARDS treated?'] : ['What happens after a cardiac cath?', 'What does ventricular fibrillation do?', 'What should I teach after a pacemaker?'],
      }),
    });
  });
}

// ─────────────────────── QUESTION WIDGETS ───────────────────────
// Each renders a question and calls done(correct) once the nurse has answered.
function renderQ(host: HTMLElement, s: QStep, done: (ok: boolean) => void, opts: { compact?: boolean } = {}) {
  const why = (ok: boolean) => `<div class="why${ok ? '' : ' bad'}" ${opts.compact ? 'data-compact' : ''}><b>${ok ? '✓ Nice' : '✗ Not quite'}</b><p>${esc(s.why)}</p>${srcChip(s.src)}</div>`;

  if (s.k === 'mcq') {
    const o = shuffle(s.opts.map((t, i) => ({ t, ok: i === s.a })));
    host.innerHTML = `<div class="scen pop"><div class="scen-tag">🩺 Nursing call</div><p class="scen-q">${esc(s.q)}</p>
      <div class="sopts">${o.map((x, k) => `<button class="sopt" data-ok="${x.ok ? 1 : 0}" style="--i:${k}"><span>${'ABCD'[k]}</span>${esc(x.t)}</button>`).join('')}</div><div data-why></div></div>`;
    const box = $(host, '.scen');
    box.querySelectorAll<HTMLElement>('.sopt').forEach((b) => b.addEventListener('click', () => {
      if (box.classList.contains('answered')) return;
      box.classList.add('answered');
      const ok = b.dataset.ok === '1';
      b.classList.add(ok ? 'right' : 'wrongpick');
      box.querySelectorAll<HTMLElement>('.sopt').forEach((x) => { if (x.dataset.ok === '1') x.classList.add('right'); });
      $(box, '[data-why]').innerHTML = why(ok);
      ok ? (sfx.correct(), buzz(12)) : (sfx.wrong(), buzz([30, 40, 30]));
      done(ok);
    }));
    return;
  }

  if (s.k === 'order') {
    const items = shuffle(s.items.map((t, i) => ({ t, i })));
    const picked: number[] = [];
    host.innerHTML = `<div class="scen pop order"><div class="scen-tag">🔢 Put in order</div><p class="scen-q">${esc(s.q)}</p>
      <ol class="slots">${s.items.map((_, k) => `<li data-slot="${k}"><span>${k + 1}</span><em>Tap a step below</em></li>`).join('')}</ol>
      <div class="pool">${items.map((x, k) => `<button class="pchip" data-i="${x.i}" style="--i:${k}">${esc(x.t)}</button>`).join('')}</div>
      <div class="row-btns"><button class="btn ghost small" data-undo>↶ Undo</button><button class="btn teal small" data-check disabled>Check order</button></div><div data-why></div></div>`;
    const box = $(host, '.scen');
    const slots = [...box.querySelectorAll<HTMLElement>('[data-slot]')];
    const check = $<HTMLButtonElement>(box, '[data-check]');
    const paint = () => {
      slots.forEach((sl, k) => {
        const i = picked[k];
        sl.classList.toggle('filled', i !== undefined);
        $(sl, 'em').textContent = i !== undefined ? s.items[i] : 'Tap a step below';
      });
      box.querySelectorAll<HTMLElement>('.pchip').forEach((c) => c.classList.toggle('used', picked.includes(Number(c.dataset.i))));
      check.disabled = picked.length !== s.items.length;
    };
    box.querySelectorAll<HTMLElement>('.pchip').forEach((c) => c.addEventListener('click', () => {
      if (box.classList.contains('answered') || c.classList.contains('used')) return;
      picked.push(Number(c.dataset.i)); sfx.tick(); paint();
      slots[picked.length - 1]?.classList.add('land');
    }));
    $(box, '[data-undo]').addEventListener('click', () => { if (!box.classList.contains('answered')) { picked.pop(); paint(); } });
    check.addEventListener('click', () => {
      if (box.classList.contains('answered')) return;
      box.classList.add('answered');
      const ok = picked.every((i, k) => i === k);
      slots.forEach((sl, k) => { sl.classList.add(picked[k] === k ? 'right' : 'wrong'); if (picked[k] !== k) $(sl, 'em').innerHTML = `${esc(s.items[k])}`; });
      $(box, '[data-why]').innerHTML = why(ok);
      ok ? (sfx.correct(), buzz(12)) : (sfx.wrong(), buzz([30, 40, 30]));
      done(ok);
    });
    return;
  }

  // sort: one item at a time, tap the bin it belongs in.
  const queue = shuffle(s.items);
  let n = 0, wrong = 0;
  host.innerHTML = `<div class="scen pop sort"><div class="scen-tag">🗂️ Sort it</div><p class="scen-q">${esc(s.q)}</p>
    <div class="deck"><div class="card-now" data-card></div><small class="deck-n" data-n></small></div>
    <div class="bins">${s.bins.map((b, k) => `<button class="bin b${k}" data-b="${k}"><b>${esc(b)}</b><span class="bin-in" data-in="${k}"></span></button>`).join('')}</div><div data-why></div></div>`;
  const box = $(host, '.scen');
  const card = $(box, '[data-card]');
  const show = () => {
    if (n >= queue.length) {
      box.classList.add('answered');
      card.innerHTML = wrong ? `<span class="tally bad">${queue.length - wrong}/${queue.length} sorted right</span>` : `<span class="tally">All ${queue.length} sorted right!</span>`;
      $(box, '[data-n]').textContent = '';
      $(box, '[data-why]').innerHTML = why(wrong === 0);
      wrong === 0 ? (sfx.correct(), buzz(12)) : sfx.star();
      done(wrong === 0);
      return;
    }
    card.innerHTML = `<span class="item-card">${esc(queue[n][0])}</span>`;
    $(box, '[data-n]').textContent = `${n + 1} of ${queue.length}`;
  };
  box.querySelectorAll<HTMLElement>('.bin').forEach((b) => b.addEventListener('click', () => {
    if (box.classList.contains('answered')) return;
    const k = Number(b.dataset.b), [text, right] = queue[n];
    const ok = k === right;
    const chip = el(`<i class="${ok ? 'ok' : 'no'}">${esc(text)}</i>`);
    $(box, `[data-in="${right}"]`).appendChild(chip);
    b.classList.remove('hit', 'miss'); void b.offsetWidth; b.classList.add(ok ? 'hit' : 'miss');
    if (ok) { sfx.tick(); buzz(8); } else { wrong++; sfx.wrong(); buzz([20, 30, 20]); }
    n++; show();
  }));
  show();
}

// ─────────────────────── LESSON ───────────────────────
export function lesson(t: Track, l: Lesson, back: Back) {
  let i = 0, qs = 0, right = 0;
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen learn acad lessonv" style="--tc:${t.color}">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">✕</button><div class="lprog"><i data-bar></i></div><button class="icon-btn nova-btn" data-a="nova" aria-label="Ask Nova"><span class="nova-orb sm"><i></i><i></i><i></i></span></button></header>
      <div class="learn-body scroll" data-stage></div>
    </section>`);
    root.appendChild(view);
    const stage = $(view, '[data-stage]');
    const bar = $(view, '[data-bar]');

    const next = () => { i++; draw(); stage.scrollTop = 0; };
    const draw = () => {
      bar.style.width = `${(i / l.steps.length) * 100}%`;
      if (i >= l.steps.length) return finish();
      const s = l.steps[i];
      if (s.k === 'card') {
        stage.innerHTML = `<article class="lcard pop" style="--i:0">
          <div class="lc-ic">${s.icon}</div><h3>${esc(s.title)}</h3>
          ${s.body ? `<p>${esc(s.body)}</p>` : ''}
          ${s.points ? `<ul>${s.points.map((p, k) => `<li style="--i:${k}">${esc(p)}</li>`).join('')}</ul>` : ''}
          ${srcChip(s.src)}
        </article><button class="btn teal wide go-next" data-a="next">Got it ›</button>`;
        return;
      }
      stage.innerHTML = `<div data-q></div><button class="btn teal wide go-next" data-a="next" hidden>Continue ›</button>`;
      renderQ($(stage, '[data-q]'), s, (ok) => {
        qs++; if (ok) right++;
        const b = $<HTMLButtonElement>(stage, '.go-next'); b.hidden = false;
        setTimeout(() => b.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
      });
    };
    const finish = () => {
      const stars = qs === 0 ? 3 : right === qs ? 3 : right / qs >= 0.6 ? 2 : right > 0 ? 1 : 0;
      const first = lessonStars(l) < 0;
      save.best['acad:' + l.id] = Math.max(lessonStars(l), stars);
      const xp = 20 + right * 10;
      save.xp += xp; persist();
      const idx = t.lessons.indexOf(l), nextL = t.lessons[idx + 1];
      stage.innerHTML = `<div class="done-card pop"><div class="trophy">${'⭐'.repeat(stars) || '📚'}</div>
        <b class="big-score">${right}/${qs}</b><small>${esc(l.title)} · +<span data-xp>0</span> XP${first ? ' · lesson unlocked' : ''}</small>
        <p class="lead">${stars === 3 ? 'Nailed it. You\'re ready for this on the floor.' : 'Good start. Read the whys, then run it again for 3 stars.'}</p>
        ${nextL ? `<button class="btn violet wide" data-a="nextl">Next: ${nextL.icon} ${esc(nextL.title)} ›</button>` : `<button class="btn violet wide" data-a="shift">🚨 Take the first-shift challenge</button>`}
        <div class="row"><button class="btn teal" data-a="again">↻ Again</button><button class="btn coral" data-a="back">Done</button></div></div>`;
      countUp($(stage, '[data-xp]'), xp, 700);
      if (stars === 3) { sfx.levelup(); confetti(view, 70); } else sfx.star();
    };
    draw();
    actions(view, {
      back, next,
      again: () => lesson(t, l, back),
      nextl: () => lesson(t, t.lessons[t.lessons.indexOf(l) + 1], back),
      shift: () => firstShift(t, back),
      nova: () => askNova({
        title: l.title,
        urls: [...new Set(l.steps.map((s) => srcOf(s.src)?.url).filter((u): u is string => !!u))].slice(0, 3),
        suggestions: l.steps.filter((s): s is Extract<Step, { k: 'card' }> => s.k === 'card').slice(0, 3).map((s) => `Explain: ${s.title.toLowerCase()}`),
      }),
    });
  });
}

// ─────────────────────── FIRST SHIFT ───────────────────────
export function firstShift(t: Track, back: Back) {
  const pool = shuffle(t.lessons.flatMap((l) => l.steps.filter((s): s is QStep => s.k !== 'card'))).slice(0, 10);
  let n = 0, right = 0, lives = 3;
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen learn acad shiftv" style="--tc:${t.color}">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">✕</button><div class="shift-hud"><span class="clock" data-clock>07:00</span><span class="lives" data-lives></span></div><span class="count-pill" data-score>0</span></header>
      <div class="learn-body scroll" data-stage></div>
    </section>`);
    root.appendChild(view);
    const stage = $(view, '[data-stage]');
    const hud = () => {
      const h = 7 + Math.round((n / pool.length) * 12);
      $(view, '[data-clock]').textContent = `${String(h).padStart(2, '0')}:00`;
      $(view, '[data-lives]').innerHTML = [0, 1, 2].map((k) => `<i class="${k < lives ? '' : 'lost'}">❤️</i>`).join('');
      $(view, '[data-score]').textContent = String(right);
    };
    const draw = () => {
      hud();
      if (n >= pool.length || lives <= 0) return finish();
      stage.innerHTML = `<div class="call-banner pop"><span class="siren"></span>Call ${n + 1} of ${pool.length}</div><div data-q></div><button class="btn teal wide go-next" data-a="next" hidden>Next call ›</button>`;
      renderQ($(stage, '[data-q]'), pool[n], (ok) => {
        if (ok) right++; else { lives--; view.classList.remove('hurt'); void view.offsetWidth; view.classList.add('hurt'); }
        hud();
        const b = $<HTMLButtonElement>(stage, '.go-next'); b.hidden = false;
        if (lives <= 0) b.textContent = 'End of shift ›';
        setTimeout(() => b.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
      }, { compact: true });
    };
    const finish = () => {
      const survived = lives > 0;
      const stars = !survived ? 0 : right >= 9 ? 3 : right >= 7 ? 2 : 1;
      save.best['shift:' + t.id] = Math.max(save.best['shift:' + t.id] ?? -1, stars);
      const xp = right * 12 + (survived ? 30 : 0);
      save.xp += xp; persist();
      stage.innerHTML = `<div class="done-card pop"><div class="trophy">${survived ? '⭐'.repeat(stars) : '☕'}</div>
        <b class="big-score">${right}/${pool.length}</b>
        <small>${survived ? `Shift survived · ${lives} ${lives === 1 ? 'life' : 'lives'} left` : 'Rough shift: out of lives'} · +${xp} XP</small>
        <p class="lead">${stars === 3 ? `You could precept the next new ${esc(t.name)} nurse.` : survived ? 'Solid. Review the lessons you missed and go again.' : 'Every great nurse had a first shift like this. Review and try again.'}</p>
        <div class="row"><button class="btn teal" data-a="again">↻ New shift</button><button class="btn coral" data-a="back">Done</button></div></div>`;
      if (stars === 3) { sfx.win(); confetti(view, 90); } else if (survived) sfx.star(); else sfx.lose();
    };
    draw();
    actions(view, {
      back,
      next: () => { n++; draw(); stage.scrollTop = 0; },
      again: () => firstShift(t, back),
    });
  });
}

// ─────────────────────── DRIP ROOM: CLASS MATCH ───────────────────────
// Built from the Drug Library index: each drug's class is its FDA Established Pharmacologic Class.
export function dripMatch(t: Track, back: Back) {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen learn acad dripv" style="--tc:${t.color}">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">✕</button><h2>🎯 Class match</h2><span class="count-pill" data-score>0</span></header>
      <div class="timer"><i data-timer></i></div>
      <div class="learn-body scroll" data-stage><div class="skel-lines"><i></i><i></i><i></i></div></div>
    </section>`);
    root.appendChild(view);
    const stage = $(view, '[data-stage]');
    let timer = 0, score = 0, streak = 0, round = 0;
    const ROUNDS = 10, SECS = 12;
    const stop = () => cancelAnimationFrame(timer);
    actions(view, { back: () => { stop(); back(); }, again: () => dripMatch(t, back), label: (b) => { stop(); drug(b.dataset.id!, () => dripMatch(t, back)); } });

    loadIndex().then((idx) => {
      const ids = new Set(t.meds.flatMap((g) => g.ids));
      const pool = idx.drugs.filter((d) => ids.has(d.id) && d.epc.length);
      const qs = shuffle(pool).slice(0, ROUNDS);
      const classes = [...new Set(pool.map((d) => d.epc[0]))];
      const play = () => {
        stop();
        if (round >= qs.length) return end();
        const d: IndexDrug = qs[round];
        const right = d.epc[0];
        const opts = shuffle([right, ...shuffle(classes.filter((c) => !d.epc.includes(c))).slice(0, 3)]);
        stage.innerHTML = `<div class="drip-q pop"><div class="bag"><i class="fluid"></i><b>${esc(d.name)}</b></div>
          <p class="scen-q">Which FDA class is it?</p>
          <div class="sopts">${opts.map((o, k) => `<button class="sopt" data-ok="${o === right ? 1 : 0}" style="--i:${k}"><span>${'ABCD'[k]}</span>${esc(o)}</button>`).join('')}</div>
          <div data-why></div></div>`;
        const box = $(stage, '.drip-q');
        const t0 = performance.now();
        const bar = $(view, '[data-timer]');
        const answer = (b: HTMLElement | null) => {
          if (box.classList.contains('answered')) return;
          stop(); box.classList.add('answered', 'scen');
          const ok = !!b && b.dataset.ok === '1';
          b?.classList.add(ok ? 'right' : 'wrongpick');
          box.querySelectorAll<HTMLElement>('.sopt').forEach((x) => { if (x.dataset.ok === '1') x.classList.add('right'); });
          const left = Math.max(0, SECS - (performance.now() - t0) / 1000);
          if (ok) { streak++; score += 100 + Math.round(left * 10) + (streak > 1 ? streak * 20 : 0); sfx.correct(); buzz(10); } else { streak = 0; sfx.wrong(); buzz([30, 40, 30]); }
          $(view, '[data-score]').textContent = String(score);
          $(box, '[data-why]').innerHTML = `<div class="why${ok ? '' : ' bad'}"><b>${!b ? '⏰ Time!' : ok ? `✓ ${streak > 1 ? `${streak} in a row!` : 'Right'}` : '✗ Not quite'}</b>
            <p>${esc(d.name)}: ${esc(d.epc.join(', '))} (FDA Established Pharmacologic Class).</p>
            <div class="row"><button class="btn ghost small" data-a="label" data-id="${d.id}">📖 Open label</button><button class="btn teal small" data-go>${round + 1 < qs.length ? 'Next ›' : 'Results ›'}</button></div></div>`;
          $(box, '[data-go]').addEventListener('click', () => { round++; play(); });
        };
        box.querySelectorAll<HTMLElement>('.sopt').forEach((b) => b.addEventListener('click', () => answer(b)));
        const tick = (now: number) => {
          const k = Math.min(1, (now - t0) / (SECS * 1000));
          bar.style.transform = `scaleX(${1 - k})`;
          bar.classList.toggle('low', k > 0.7);
          if (k >= 1) answer(null); else timer = requestAnimationFrame(tick);
        };
        timer = requestAnimationFrame(tick);
      };
      const end = () => {
        const best = Math.max(save.best['drip:' + t.id] ?? 0, score);
        const isBest = score > (save.best['drip:' + t.id] ?? 0);
        save.best['drip:' + t.id] = best;
        save.xp += Math.round(score / 20); persist();
        stage.innerHTML = `<div class="done-card pop"><div class="trophy">${isBest ? '🏆' : '💉'}</div><b class="big-score" data-s>0</b>
          <small>${isBest ? 'New best!' : `Best ${best}`} · +${Math.round(score / 20)} XP</small>
          <p class="lead">Classes come from each drug's FDA label. Tap any drug in the Drip room to read it.</p>
          <div class="row"><button class="btn teal" data-a="again">↻ Again</button><button class="btn coral" data-a="back">Done</button></div></div>`;
        countUp($(stage, '[data-s]'), score, 900);
        if (isBest) { sfx.win(); confetti(view, 70); } else sfx.star();
      };
      play();
    }).catch(() => { stage.innerHTML = `<div class="empty"><b>Couldn't load the Drug Library</b><small>Check your connection.</small></div>`; });
  });
}
