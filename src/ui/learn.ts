import { go } from './router';
import { el, $, actions } from './dom';
import { setScene } from '../engine/gfx';
import { esc } from './html';
import { icon } from './icons';
import { JURISDICTIONS, CNA_CODE, ISMP, REPORTING, RETRIEVED, type Jurisdiction } from '../data/standards';
import { TEST_PLAN, CLIENT_NEEDS, EXAM_FACTS, NCJMM, PHARM_ACTIVITIES } from '../data/nclex';
import { DEPT } from '../data/departments';
import { runSim } from './sim';
import { refresh, remember } from './nav';

type Back = () => void;
const J = Object.fromEntries(JURISDICTIONS.map((j) => [j.id, j]));

// ─────────────────────── STANDARDS HUB ───────────────────────
export function standards(back: Back, jid = 'on') {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen hub calm learn">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">${icon('left')}</button><h2>Nursing standards</h2><span></span></header>
      <div class="learn-body scroll" data-scroll>
        <div class="hero-card std">
          <div class="maple">🍁</div>
          <b>Medication standards across Canada</b>
          <small>From each province's and territory's nursing regulator. Pick yours.</small>
          <button class="btn sun small" data-a="quiz">🎯 Live standards case for <span data-provname></span></button>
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
      $(view, '[data-provname]').textContent = J[id].name;
      box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap');
    };
    show(jid);
    actions(view, {
      back,
      prov: (b) => {
        view.querySelectorAll('.prov-b').forEach((x) => x.classList.toggle('on', x === b));
        b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
        jid = b.dataset.id!;
        remember({ j: jid });
        show(jid);
      },
      quiz: () => standardsCase(J[jid], refresh),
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

// ─────────────────────── LIVE STANDARDS CASE ───────────────────────
/**
 * An AI-written case on medication practice, grounded in this province's regulator pages.
 * The server reads web pages, not PDFs, so PDF-only documents can't back a quote.
 */
function standardsCase(j: Jurisdiction, back: Back) {
  const urls = j.docs.map((d) => d.url).filter((u) => !/\.pdf($|\?)/i.test(u)).slice(0, 3);
  go((root) => runSim(root, { dept: DEPT.ms, focus: 'standards', province: j.name, urls: urls.length ? urls : [j.site], label: `${j.flag} ${j.name}`, onExit: back }));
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
    <section class="screen hub calm learn">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">${icon('left')}</button><h2>NCLEX Lab</h2><span></span></header>
      <div class="learn-body scroll" data-scroll>
        <div class="hero-card nclex"><div class="maple">🎓</div><b>${esc(TEST_PLAN.title)}</b><small>${esc(TEST_PLAN.by)} · ${esc(TEST_PLAN.effective)}</small>
          <a class="ext" href="${TEST_PLAN.url}" target="_blank" rel="noopener">Open the official test plan (PDF) ↗</a></div>

        <h3 class="sec-h">🩺 Clinical judgment case studies</h3>
        <p class="pane-lead">Six steps, one client, the way the NCLEX tests clinical judgment. Each case is written live by AI for your level, with select-all, ordering and single-answer items. Pick a setting:</p>
        <div class="cj-list">${NGN_UNITS.map((u, i) => `<button class="cj-card" data-a="cj" data-id="${u}" style="--i:${i}"><span class="cj-ic">${DEPT[u].emoji}</span><span><b>${esc(DEPT[u].full)}</b><small>6 steps · new case every time</small></span><em>›</em></button>`).join('')}</div>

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
      cj: (b) => ngnCase(b.dataset.id!, refresh),
      seg: (b) => focus(Number(b.dataset.i)),
    }, ['seg']);
  });
}

// ─────────────────────── LIVE CASE STUDY ───────────────────────
const NGN_UNITS = ['ms', 'er', 'icu', 'ccu', 'ob', 'peds', 'mh', 'onc'];
function ngnCase(unit: string, back: Back) {
  go((root) => runSim(root, { dept: DEPT[unit], focus: 'ngn', onExit: back }));
}
