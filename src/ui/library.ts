import { go } from './router';
import { openFlag, flagButtonHTML } from './flag';
import { el, $, actions } from './dom';
import { esc } from './html';
import { UNIT_LABEL } from '../data/departments';
import { setScene } from '../engine/gfx';
import { sfx, buzz } from '../core/fx';
import { MEDS } from '../data/meds';
import { medDetail } from './screens';
import { askNova } from './tutor';
import { openGuide, guideButtonHTML } from './guide';
import {
  loadIndex, loadDrug, loadCatalog,
  type DrugData, type IndexDrug, type CatDrug, type Catalog, type LibIndex,
} from '../library/data';
import { searchIndex, searchCatalog, norm } from '../library/search';
import { liveLookup, type LiveStep } from '../library/live';
import { checkPair, LEVEL_INFO, LEVEL_ORDER, type Side } from '../library/interactions';

type Back = () => void;


const UNIT_ORDER = ['icu', 'ccu', 'hd', 'er', 'mh', 'ms', 'ob', 'onc'];

/** A stable pair of colours per drug, so every drug has its own "pill". */
function hue(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}
const pillStyle = (id: string) => { const h = hue(id); return `--h1:hsl(${h} 85% 66%);--h2:hsl(${(h + 40) % 360} 80% 52%)`; };

const buddyFor = (libId: string) => MEDS.find((m) => (m.lib || m.id) === libId);

const skeleton = (n: number) => Array.from({ length: n }, (_, i) => `<div class="lib-card skel" style="--i:${i}"><i></i><span><b></b><small></small></span></div>`).join('');

// ─────────────────────── LIBRARY ───────────────────────
export function library(back: Back, opts: { q?: string; f?: string } = {}) {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen library">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>Drug Library</h2><span class="count-pill" data-count>…</span></header>
      <label class="search">
        <span class="s-ic">🔍</span>
        <input type="search" enterkeyhint="search" placeholder="Search a drug, brand or class" value="${esc(opts.q || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" />
        <button class="s-x" data-a="clear" aria-label="Clear">✕</button>
      </label>
      <div class="chips-row scroll-x" data-filters></div>
      <button class="tool-btn" data-a="checker"><span class="clash-ic"><i>💊</i><i>💊</i></span><span><b>Interaction checker</b><small>Any two drugs, checked against official labels</small></span><em>›</em></button>
      <div class="lib-list scroll" data-list>${skeleton(8)}</div>
    </section>`);
    root.appendChild(view);
    const input = $<HTMLInputElement>(view, 'input');
    const list = $(view, '[data-list]');
    let idx: LibIndex | null = null;
    let cat: Catalog | null = null;
    let skip = new Set<string>();
    let richId = new Map<string, string>();
    let filter = opts.f || 'all';

    const filtersHTML = (meta: LibIndex['meta']) => [
      ['all', 'All'], ['ca', '🍁 All Canada'], ['ha', '⚠️ High-alert'], ['boxed', '⬛ Boxed warning'],
      ...UNIT_ORDER.filter((u) => meta.units[u]).map((u) => [u, UNIT_LABEL[u]]),
    ].map(([k, l]) => `<button class="chip${k === filter ? ' on' : ''}" data-a="filter" data-k="${k}">${l}</button>`).join('');

    const card = (d: IndexDrug, i: number) => {
      const brand = d.brandsCA.find((b) => !norm(b).startsWith(norm(d.name).split(' ')[0])) || d.brandsUS[0] || '';
      return `<button class="lib-card" data-a="drug" data-id="${d.id}" style="--i:${Math.min(i, 14)};${pillStyle(d.id)}">
        <i class="pill"></i>
        <span class="lc-txt"><b>${esc(d.name)}</b><small>${esc(d.epc[0] || d.atc || '')}${brand ? ` · ${esc(brand)}` : ''}</small>
          <span class="lc-tags">${d.ha ? '<em class="t-ha">High-alert</em>' : ''}${d.boxed ? '<em class="t-bx">Boxed</em>' : ''}${d.nIx ? `<em class="t-ix">${d.nIx} interactions</em>` : ''}${buddyFor(d.id) ? '<em class="t-bd">Buddy</em>' : ''}</span></span>
        <em class="lc-go">›</em>
      </button>`;
    };

    const titleBrand = (b: string) => b.toLowerCase().replace(/(^|[\s\-/])([a-z])/g, (_m, a, c) => a + c.toUpperCase());
    const catCard = (d: CatDrug, i: number) => {
      const key = norm(d.n);
      const brand = d.b.find((b) => !norm(b).startsWith(key.split(' ')[0])) || '';
      const ctrl = d.s.find((s) => /Narcotic|Controlled|Targeted/.test(s));
      return `<button class="lib-card cat" data-a="cat" data-n="${esc(d.n)}" style="--i:${Math.min(i, 14)};${pillStyle(key)}">
        <i class="pill"></i>
        <span class="lc-txt"><b>${esc(d.n)}</b><small>${esc(d.a?.[1] || d.r.join(', '))}${brand ? ` · ${esc(titleBrand(brand))}` : ''}</small>
          <span class="lc-tags">${ctrl ? `<em class="t-ha">${esc(ctrl)}</em>` : ''}${d.s.includes('OTC') && d.s.length === 1 ? '<em class="t-otc">OTC</em>' : ''}<em class="t-ca">${d.c} Canadian product${d.c === 1 ? '' : 's'}</em></span></span>
        <em class="lc-go">${skip.has(key) ? '›' : '🌐'}</em>
      </button>`;
    };
    const catHead = (n: number) => `<h4 class="lib-sec"><span>🍁 More Canadian medications</span><small>${n} · details load live from official sources</small></h4>`;

    const liveCard = (q: string, strong: boolean) => `<button class="live-card${strong ? ' strong' : ''}" data-a="live">
      <span class="globe">🌐</span>
      <span><b>Search official sources for “${esc(q)}”</b><small>RxNorm · FDA label · Health Canada · MedlinePlus</small></span><em>›</em></button>`;

    const render = () => {
      if (!idx) return;
      const q = input.value.trim();
      if (filter === 'ca') {
        if (!cat) { list.innerHTML = skeleton(8); return; }
        const all = q ? searchCatalog(cat.drugs, q, new Set()) : [...cat.drugs].sort((a, b) => a.n.localeCompare(b.n));
        $(view, '[data-count]').textContent = String(all.length);
        list.innerHTML = (all.length ? `<h4 class="lib-sec"><span>🍁 Every medication marketed in Canada</span><small>${cat.meta.count.toLocaleString()} ingredient sets · ${cat.meta.products.toLocaleString()} products</small></h4>` : '')
          + all.slice(0, 150).map(catCard).join('')
          + (all.length > 150 ? `<p class="lib-foot">Showing 150 of ${all.length.toLocaleString()}. Type to narrow it down.</p>` : '')
          + (q && !all.length ? `<div class="empty"><b>Not marketed in Canada under that name</b><small>Try the live search across official sources.</small></div>${liveCard(q, true)}` : q ? liveCard(q, false) : '')
          + `<p class="lib-foot">${esc(cat.meta.source)}</p>`;
        list.scrollTop = 0;
        return;
      }
      let rows = searchIndex(idx.drugs, q);
      if (filter === 'ha') rows = rows.filter((d) => d.ha);
      else if (filter === 'boxed') rows = rows.filter((d) => d.boxed);
      else if (filter !== 'all') rows = rows.filter((d) => d.units.includes(filter));
      $(view, '[data-count]').textContent = String(rows.length);
      const more = q && cat && filter === 'all' ? searchCatalog(cat.drugs, q, skip) : [];
      const head = q && rows.length === 0 && more.length === 0 ? `<div class="empty"><b>Not in the library yet</b><small>Search the official databases live. Results open right here.</small></div>${liveCard(q, true)}` : '';
      if (more.length) $(view, '[data-count]').textContent = String(rows.length + more.length);
      list.innerHTML = head + (rows.length && more.length ? `<h4 class="lib-sec"><span>📘 In-depth guides</span><small>${rows.length}</small></h4>` : '')
        + rows.slice(0, 120).map(card).join('')
        + (more.length ? catHead(more.length) + more.slice(0, 60).map((d, i) => catCard(d, i + rows.length)).join('') : '')
        + (q && (rows.length || more.length) ? liveCard(q, false) : '')
        + (!q ? `<p class="lib-foot">${esc(idx.meta.count)} in-depth guides${cat ? ` + ${cat.meta.count.toLocaleString()} Canadian medications (search them, or tap 🍁 All Canada)` : ''} · built ${esc(idx.meta.built)}<br>Sources: FDA labels (openFDA), Health Canada DPD, ISMP Canada.</p>` : '');
      list.scrollTop = 0;
    };

    loadIndex().then((i) => {
      idx = i;
      skip = new Set(i.drugs.map((d) => norm(d.name)));
      richId = new Map(i.drugs.map((d) => [norm(d.name), d.id]));
      $(view, '[data-filters]').innerHTML = filtersHTML(i.meta);
      render();
      loadCatalog().then((c) => { cat = c; render(); }).catch(() => {});
    }).catch(() => { list.innerHTML = `<div class="empty"><b>Couldn't load the library</b><small>Check your connection and try again.</small></div>`; });

    let t = 0;
    input.addEventListener('input', () => { clearTimeout(t); t = window.setTimeout(render, 90); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        input.blur();
        const q = input.value.trim();
        if (q && idx && !searchIndex(idx.drugs, q).length && !(cat && searchCatalog(cat.drugs, q, skip).length)) live(q, self);
      }
    });
    const self = () => library(back, { q: input.value, f: filter });

    actions(view, {
      back,
      clear: () => { input.value = ''; render(); input.focus(); },
      filter: (b) => {
        filter = b.dataset.k!;
        view.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
        render();
      },
      drug: (b) => drug(b.dataset.id!, self),
      live: () => live(input.value.trim(), self),
      cat: (b) => { const id = richId.get(norm(b.dataset.n!)); if (id) drug(id, self); else live(b.dataset.n!, self); },
      checker: () => checker(self),
    });
    if (!opts.q) setTimeout(() => input.focus({ preventScroll: true }), 350);
  });
}

// ─────────────────────── DRUG PAGE ───────────────────────
export function drug(id: string, back: Back) {
  go((root) => {
    setScene(null);
    const view = el(`<section class="screen drugpage"><header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>Drug</h2><span></span></header>
      <div class="dp-body scroll">${heroSkeleton()}</div></section>`);
    root.appendChild(view);
    actions(view, { back });
    Promise.all([loadDrug(id), loadIndex().catch(() => null)]).then(([d, idx]) => {
      const names = new Map((idx?.drugs || []).map((x) => [x.id, x.name]));
      d.interactions.forEach((i) => { i.withName ??= names.get(i.with); });
      renderDrug(view, d, back);
    }).catch(() => {
      $(view, '.dp-body').innerHTML = `<div class="empty"><b>Couldn't open this drug</b><small>Check your connection.</small></div>`;
    });
  });
}

const heroSkeleton = () => `<div class="dp-hero skel"><i class="pill big"></i><b></b><small></small></div><div class="skel-lines">${'<i></i>'.repeat(6)}</div>`;

function para(text: string) {
  // Labels run section numbers together. Break before "2.1 Title", bullets and new sentences that start lists.
  return esc(text)
    .replace(/\s(\d{1,2}\.\d{1,2}\s+[A-Z])/g, '\n\n$1')
    .replace(/\s•\s/g, '\n• ')
    .split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
}

const HEADINGS = /^\s*(\d+\s+)?(BOXED WARNING|INDICATIONS (AND|&) USAGE|CONTRAINDICATIONS|DOSAGE FORMS (AND|&) STRENGTHS|DOSAGE AND ADMINISTRATION)\s*:?\s*/i;

function excerptOf(text: string, n = 420) {
  // Overview cards drop the section heading and the "[see …]" cross-references, which point into the full label.
  let t = text.replace(HEADINGS, '').replace(/\s*\[\s*see [^\]]*\]/gi, '').replace(/\s+([.,;:])/g, '$1').replace(/\s+/g, ' ').trim();
  // Labels repeat the boxed warning (Highlights + full text): keep the first copy.
  const again = t.indexOf(' WARNING:', 20);
  if (/^WARNING:/i.test(t) && again > 0) t = t.slice(0, again).trim();
  // Indications and other sections also repeat their opening (Highlights, then full text).
  const head = t.slice(0, 48);
  const rep = head.length === 48 ? t.indexOf(head, 48) : -1;
  if (rep > 0) t = t.slice(0, rep).trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const end = cut.lastIndexOf('. ');
  return (end > n * 0.5 ? cut.slice(0, end + 1) : cut) + ' …';
}

function renderDrug(view: HTMLElement, d: DrugData, back: Back) {
  const boxed = section(d, 'boxed_warning');
  const buddy = d.live ? null : buddyFor(d.id);
  const classes = [...new Set([...d.classes.epc, ...d.classes.atc])].slice(0, 4);
  const ixCount = d.interactions.length;
  $(view, '.subbar h2').innerHTML = d.live ? '<span class="live-badge">LIVE</span> Official sources' : 'Drug Library';

  const tabs: [string, string][] = [['ov', 'Overview'], ['label', 'Label'], ['ca', '🍁 Canada'], ['ix', `Interactions${ixCount ? ` · ${ixCount}` : ''}`], ['src', 'Sources']];
  const body = $(view, '.dp-body');
  body.innerHTML = `
    <div class="dp-hero" style="${pillStyle(d.id)}">
      <div class="pill-orbit"><i class="pill big"></i><s></s><s></s><s></s></div>
      <h1>${esc(d.name)}</h1>
      ${classes.length ? `<div class="dp-cls">${classes.map((c) => `<span>${esc(c)}</span>`).join('')}</div>` : ''}
      <div class="dp-badges">
        ${d.highAlert ? `<em class="b-ha">⚠️ ISMP high-alert</em>` : ''}
        ${boxed ? '<em class="b-bx">⬛ Boxed warning</em>' : ''}
        ${d.canada ? `<em class="b-ca">🍁 ${d.canada.products} Canadian ${d.live ? 'listing' : 'product'}${d.canada.products === 1 ? '' : 's'}</em>` : '<em class="b-no">Not marketed in Canada (DPD)</em>'}
        ${d.units.map((u) => `<em class="b-u">${UNIT_LABEL[u] || u}</em>`).join('')}
      </div>
      ${d.suggestion ? `<p class="dp-sugg">Did you mean <button data-a="sugg" data-q="${esc(d.suggestion)}">${esc(d.suggestion)}</button>?</p>` : ''}
      ${d.us ? guideButtonHTML('See how it works and how to give it', 'Mechanism, preparation, rates, monitoring: illustrated') : ''}
      ${d.us || d.canada ? `<button class="nova-link" data-a="nova"><span class="nova-orb sm"><i></i><i></i><i></i></span><span>Ask <b>Nova</b> about ${esc(d.name)}</span><i>›</i></button>` : ''}
      ${buddy ? `<button class="buddy-link" data-a="buddy" data-id="${buddy.id}" style="--c1:${buddy.c1}"><span>${buddy.acc}</span><span>Meet <b>${esc(buddy.nick)}</b>, its Med Buddy</span><i>›</i></button>` : ''}
    </div>
    <nav class="seg" role="tablist">${tabs.map(([k, l], i) => `<button class="seg-b${i ? '' : ' on'}" data-a="tab" data-k="${k}" role="tab">${l}</button>`).join('')}<i class="seg-ink"></i></nav>
    <div class="dp-panes">
      <div class="pane on" data-p="ov">${overviewPane(d)}</div>
      <div class="pane" data-p="label">${labelPane(d)}</div>
      <div class="pane" data-p="ca">${canadaPane(d)}</div>
      <div class="pane" data-p="ix">${ixPane(d)}</div>
      <div class="pane" data-p="src">${sourcesPane(d)}</div>
    </div>
    <div class="dp-flag">${flagButtonHTML('Something wrong on this page?')}</div>`;

  // Tab ink that slides under the active tab.
  const ink = $(view, '.seg-ink');
  const place = (b: HTMLElement) => { ink.style.width = `${b.offsetWidth}px`; ink.style.transform = `translateX(${b.offsetLeft}px)`; };
  requestAnimationFrame(() => place($(view, '.seg-b.on')));

  const find = view.querySelector<HTMLInputElement>('[data-find]');
  if (find) {
    const original = new Map<HTMLElement, string>();
    view.querySelectorAll<HTMLElement>('.acc-b > div').forEach((n) => original.set(n, n.innerHTML));
    let ft = 0;
    find.addEventListener('input', () => {
      clearTimeout(ft);
      ft = window.setTimeout(() => {
        const q = find.value.trim();
        const re = q.length > 1 ? new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi') : null;
        let first: HTMLElement | null = null;
        original.forEach((html, n) => {
          const det = n.closest('details')!;
          if (!re) { n.innerHTML = html; return; }
          // Only highlight text, never inside tags.
          const marked = html.replace(/>([^<]+)</g, (_m, t: string) => `>${t.replace(re, '<mark>$1</mark>')}<`);
          n.innerHTML = marked;
          const hit = marked !== html;
          det.open = hit;
          det.classList.toggle('hit', hit);
          if (hit && !first) first = det;
        });
        (first as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 220);
    });
  }

  actions(view, {
    flag: () => openFlag(view, { kind: 'drug', ref: d.id, title: `Drug page: ${d.name} (${view.querySelector<HTMLElement>('.seg-b.on')?.textContent?.trim() || 'Overview'} tab)` }),
    guide: () => openGuide({ kind: 'drug', drug: d.us?.generic || d.name }, d.name),
    nova: () => askNova({ title: d.name, drug: d.us?.generic || d.name, suggestions: ['What is it used for?', 'What should I monitor?', 'What are the boxed warnings?'] }),
    back,
    tab: (b) => {
      // Keep the tab bar where it is, and start the new pane at its top.
      const seg = $(view, '.seg');
      if (body.scrollTop > seg.offsetTop) body.scrollTop = seg.offsetTop;
      view.querySelectorAll('.seg-b').forEach((x) => x.classList.toggle('on', x === b));
      view.querySelectorAll<HTMLElement>('.pane').forEach((p) => p.classList.toggle('on', p.dataset.p === b.dataset.k));
      place(b);
      b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    },
    buddy: (b) => medDetail(view, b.dataset.id!, { force: true }),
    ixdrug: (b) => drug(b.dataset.id!, () => drug(d.id, back)),
    check: () => checker(() => drug(d.id, back), { a: { name: d.name, id: d.live ? undefined : d.id } }),
    sugg: (b) => live(b.dataset.q!, back),
  });
}

const section = (d: DrugData, k: string) => d.us?.sections.find((s) => s.k === k);

/** Overview tab: warnings first, then what it's for, plain language, and quick facts. */
function overviewPane(d: DrugData) {
  const ind = section(d, 'indications_and_usage');
  const boxed = section(d, 'boxed_warning');
  const contra = section(d, 'contraindications');
  const forms = section(d, 'dosage_forms_and_strengths');
  return `
      ${d.note ? `<div class="callout info"><b>Note</b><p>${esc(d.note)}</p></div>` : ''}
      ${boxed ? `<div class="callout boxed"><b>⬛ Boxed warning</b><p>${esc(excerptOf(boxed.text, 600))}</p></div>` : ''}
      ${d.highAlert ? `<div class="callout ha"><b>⚠️ High-alert: ${esc(d.highAlert.category)}</b><p>${esc(d.highAlert.why)}</p><small>ISMP Canada, Canadian High-Alert Medication List (2024)</small></div>` : ''}
      ${ind ? `<div class="block"><h4>🎯 What it's for</h4><p>${esc(excerptOf(ind.text, 700))}</p></div>` : ''}
      ${d.medline ? `<div class="block"><h4>💬 In plain language</h4><p>${esc(excerptOf(d.medline.summary, 500))}</p><a href="${esc(d.medline.url)}" target="_blank" rel="noopener">MedlinePlus: ${esc(d.medline.title)} ↗</a></div>` : ''}
      ${contra ? `<div class="block"><h4>⛔ Contraindications</h4><p>${esc(excerptOf(contra.text, 500))}</p></div>` : ''}
      ${forms ? `<div class="block"><h4>💊 Forms & strengths (US label)</h4><p>${esc(excerptOf(forms.text, 360))}</p></div>` : ''}
      <div class="facts">
        ${d.us?.brands.length ? `<div><small>US brands</small><b>${esc(d.us.brands.slice(0, 4).join(', '))}</b></div>` : ''}
        ${d.canada?.brands.length ? `<div><small>Canadian products</small><b>${esc(d.canada.brands.slice(0, 4).join(', '))}</b></div>` : ''}
        ${d.canada?.schedules.length ? `<div><small>Canadian schedule</small><b>${esc(d.canada.schedules.join(', '))}</b></div>` : ''}
        ${d.us?.route.length ? `<div><small>Label routes</small><b>${esc(d.us.route.map((r) => r.toLowerCase()).join(', '))}</b></div>` : ''}
      </div>
      ${!d.us && !d.canada && !d.medline ? '<div class="empty"><b>No official data found</b></div>' : ''}`;
}

/** Label tab: the full US prescribing information, searchable. */
function labelPane(d: DrugData) {
  return `
      ${d.us ? `<p class="pane-lead">The official US prescribing information${d.us.manufacturer ? ` (${esc(d.us.manufacturer)})` : ''}. Canadian product monographs can differ: see the Canada tab.</p>
      <label class="search small"><span class="s-ic">🔎</span><input type="search" data-find placeholder="Find in label (e.g. renal, pregnancy)" autocomplete="off" /></label>
      <div class="acc">${d.us.sections.map((s, i) => `<details class="acc-i" ${i < 1 ? 'open' : ''}><summary>${esc(s.label)}<i></i></summary><div class="acc-b"><div>${para(s.text)}</div></div></details>`).join('')}</div>
      ${d.us.setId ? `<a class="ext" href="https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${esc(d.us.setId)}" target="_blank" rel="noopener">Read the full label on DailyMed ↗</a>` : ''}`
      : '<div class="empty"><b>No FDA label</b><small>This medication has no US label in openFDA. Use the Canadian product monograph (Canada tab).</small></div>'}`;
}

function sourcesPane(d: DrugData) {
  return `
      <ul class="src-list">${d.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener"><b>${esc(s.name)} ↗</b>${s.note ? `<small>${esc(s.note)}</small>` : ''}</a></li>`).join('')}
        ${d.highAlert ? '<li><a href="https://ismpcanada.ca/wp-content/uploads/ISMP-Canada-High-Alert-Med-List-2024-11x17-1.pdf" target="_blank" rel="noopener"><b>ISMP Canada High-Alert Medication List (2024) ↗</b></a></li>' : ''}</ul>
      <p class="disclaimer">Text comes from official sources and is shown as published, shortened where marked “…”. It is for learning, not a clinical reference: follow your orders, your Canadian product monograph, your pharmacist and your facility's policies.</p>`;
}

function canadaPane(d: DrugData) {
  const c = d.canada;
  if (!c) return `<div class="empty"><b>No marketed Canadian product found</b><small>${d.live ? 'The Health Canada Drug Product Database API returned no match for this name.' : 'Not found in the Health Canada Drug Product Database marketed-products extract.'}</small></div>`;
  return `
    <div class="ca-head"><div class="ca-num"><b>${c.products}</b><small>${d.live ? 'listings in the DPD' : 'marketed products'}</small></div>
      <div class="ca-meta">${c.atc ? `<span><small>ATC</small>${esc(c.atc.code)} · ${esc(c.atc.name)}</span>` : ''}
        ${c.schedules.length ? `<span><small>Schedule</small>${esc(c.schedules.join(', '))}</span>` : ''}</div></div>
    ${c.routes.length ? `<div class="block"><h4>Routes</h4><div class="tags">${c.routes.map((r) => `<span>${esc(r)}</span>`).join('')}</div></div>` : ''}
    ${c.forms.length ? `<div class="block"><h4>Forms</h4><div class="tags">${c.forms.map((r) => `<span>${esc(r)}</span>`).join('')}</div></div>` : ''}
    <div class="block"><h4>Products and DINs</h4>
      <div class="din-list">${c.sample.map((p, i) => `<div class="din" style="--i:${i}"><div><b>${esc(p.brand)}</b><small>${esc(p.company)}</small></div>
        <div class="din-r"><code>DIN ${esc(p.din)}</code><small>${esc([p.strength, p.form, p.route].filter(Boolean).join(' · '))}${p.status ? ` · ${esc(p.status)}` : ''}</small></div></div>`).join('')}</div>
      ${c.products > c.sample.length ? `<p class="pane-lead">Showing ${c.sample.length} of ${c.products}.</p>` : ''}
    </div>
    <a class="ext" href="https://health-products.canada.ca/dpd-bdpp/search/fast-recherche?lang=eng&term=${encodeURIComponent(d.name)}" target="_blank" rel="noopener">Open in Health Canada's Drug Product Database (product monographs) ↗</a>`;
}

function ixPane(d: DrugData) {
  const rows = [...d.interactions].sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
  const legend = `<div class="ix-legend">${LEVEL_ORDER.map((l) => `<span style="--c:${LEVEL_INFO[l].color}">${LEVEL_INFO[l].icon} ${LEVEL_INFO[l].label}</span>`).join('')}</div>`;
  const checkBtn = `<button class="btn teal wide check-btn" data-a="check">⚔️ Check against another drug</button>`;
  if (!rows.length) {
    const ixs = d.us?.sections.find((s) => s.k === 'drug_interactions');
    return checkBtn + (ixs ? `<div class="block"><h4>Drug interactions (label)</h4>${para(ixs.text)}</div>` : '<div class="empty"><b>No interactions listed here</b><small>Use the checker. It reads the official labels live.</small></div>');
  }
  return `${checkBtn}
    <p class="pane-lead">Pairs found inside this drug's FDA label, matched against the ${d.live ? '' : 'other '}medications in this library. The severity tag comes from the label's own wording.</p>
    ${legend}
    <div class="ix-list">${rows.map((r, i) => `<div class="ix" style="--i:${Math.min(i, 12)};--c:${LEVEL_INFO[r.level].color}">
      <div class="ix-h"><span class="ix-lv">${LEVEL_INFO[r.level].icon}</span>
        <button class="ix-name" data-a="ixdrug" data-id="${esc(r.with)}">${esc(r.withName || titleOf(r.with))} ›</button>
        <em>${esc(LEVEL_INFO[r.level].label)}</em></div>
      ${r.via === 'class' ? `<small class="ix-via">Matched by class: “${esc(r.term)}”${r.cls ? ` (${esc(r.cls)})` : ''}</small>` : ''}
      ${r.excerpt.map((e) => `<blockquote>${esc(e)}</blockquote>`).join('')}
    </div>`).join('')}</div>`;
}

const titleOf = (id: string) => id.replace(/-/g, ' ').replace(/\b([a-z])/g, (m) => m.toUpperCase());

// ─────────────────────── LIVE SEARCH ───────────────────────
export function live(term: string, back: Back) {
  if (!term) return;
  go((root) => {
    setScene(null);
    const steps: [LiveStep, string, string][] = [
      ['rxnorm', 'RxNorm', 'Normalizing the name (U.S. National Library of Medicine)'],
      ['fda', 'FDA label', 'Official prescribing information (openFDA)'],
      ['canada', 'Health Canada', 'Drug Product Database: DINs and products'],
      ['medline', 'MedlinePlus', 'Plain-language summary (NLM)'],
    ];
    const view = el(`
    <section class="screen drugpage">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2><span class="live-badge">LIVE</span> Searching</h2><span></span></header>
      <div class="dp-body scroll">
        <div class="radar"><i></i><i></i><i></i><b>🌐</b></div>
        <p class="live-q">Looking up <b>“${esc(term)}”</b> in official databases…</p>
        <ul class="live-steps">${steps.map(([k, n, s], i) => `<li data-s="${k}" style="--i:${i}"><span class="ls-dot"></span><div><b>${n}</b><small>${s}</small></div><em></em></li>`).join('')}</ul>
      </div>
    </section>`);
    root.appendChild(view);
    actions(view, { back });
    if (!navigator.onLine) {
      $(view, '.dp-body').innerHTML = `<div class="empty"><b>You're offline</b><small>Live search needs an internet connection. Drugs you've already opened in the library still work offline.</small></div>`;
      return;
    }
    let alive = true;
    liveLookup(term, (s, ok) => {
      if (!alive) return;
      const li = view.querySelector<HTMLElement>(`[data-s="${s}"]`);
      if (li) { li.classList.add(ok ? 'ok' : 'none'); $(li, 'em').textContent = ok ? 'Found' : 'No match'; }
      if (ok) sfx.tap();
    }).then((d) => {
      if (!alive) return;
      setTimeout(() => {
        if (!alive) return;
        if (!d) {
          $(view, '.dp-body').innerHTML = `<div class="empty big"><b>Nothing official found for “${esc(term)}”</b><small>Check the spelling, or try the generic name. Brand names differ between Canada and the US.</small></div>`;
          sfx.wrong();
          return;
        }
        sfx.star(); buzz(12);
        renderDrug(view, d, back);
      }, 450);
    }).catch(() => {
      if (alive) $(view, '.dp-body').innerHTML = `<div class="empty"><b>Live search failed</b><small>One of the official services didn't respond. Try again in a moment.</small></div>`;
    });
    return () => { alive = false; };
  });
}

// ─────────────────────── INTERACTION CHECKER ───────────────────────
export function checker(back: Back, pre: { a?: Side; b?: Side } = {}) {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen checker">
      <header class="subbar"><button class="icon-btn" data-a="back" aria-label="Back">←</button><h2>Interaction checker</h2><span></span></header>
      <p class="sub-lead">Pick two medications. I read both official FDA labels live and pull out every sentence where one mentions the other or its class.</p>
      <div class="vs">
        <div class="slot" data-slot="a"><input placeholder="First drug" value="${esc(pre.a?.name || '')}" autocomplete="off" spellcheck="false" /><div class="sugg"></div></div>
        <div class="vs-mid"><span>VS</span></div>
        <div class="slot" data-slot="b"><input placeholder="Second drug" value="${esc(pre.b?.name || '')}" autocomplete="off" spellcheck="false" /><div class="sugg"></div></div>
      </div>
      <button class="btn big coral" data-a="go">⚔️ Check interaction</button>
      <div class="ix-out scroll"></div>
    </section>`);
    root.appendChild(view);
    const sides: Record<'a' | 'b', Side | null> = { a: pre.a || null, b: pre.b || null };
    let drugs: IndexDrug[] = [];
    loadIndex().then((i) => { drugs = i.drugs; }).catch(() => {});

    view.querySelectorAll<HTMLElement>('.slot').forEach((slot) => {
      const k = slot.dataset.slot as 'a' | 'b';
      const input = $<HTMLInputElement>(slot, 'input');
      const box = $(slot, '.sugg');
      input.addEventListener('input', () => {
        sides[k] = input.value.trim() ? { name: input.value.trim() } : null;
        const hits = input.value.trim() ? searchIndex(drugs, input.value).slice(0, 5) : [];
        box.innerHTML = hits.map((d) => `<button data-a="pick" data-k="${k}" data-id="${d.id}" data-n="${esc(d.name)}">${esc(d.name)}<small>${esc(d.epc[0] || d.atc || '')}</small></button>`).join('');
        slot.classList.toggle('open', hits.length > 0);
      });
      input.addEventListener('blur', () => setTimeout(() => slot.classList.remove('open'), 180));
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { input.blur(); $(view, '[data-a="go"]').click(); } });
    });
    if (pre.a && !pre.b) setTimeout(() => view.querySelector<HTMLInputElement>('[data-slot="b"] input')?.focus(), 400);

    const out = $(view, '.ix-out');
    let busy = false;
    actions(view, {
      back,
      pick: (b) => {
        const k = b.dataset.k as 'a' | 'b';
        sides[k] = { name: b.dataset.n!, id: b.dataset.id };
        const slot = view.querySelector<HTMLElement>(`[data-slot="${k}"]`)!;
        $<HTMLInputElement>(slot, 'input').value = b.dataset.n!;
        slot.classList.remove('open');
        slot.classList.add('set');
      },
      go: async () => {
        if (busy) return;
        const a = sides.a, b = sides.b;
        if (!a || !b) { buzz(20); view.querySelectorAll('.slot').forEach((s) => { if (!$<HTMLInputElement>(s, 'input').value) { s.classList.remove('shake'); void (s as HTMLElement).offsetWidth; s.classList.add('shake'); } }); return; }
        // Match typed names to library entries when possible.
        for (const s of [a, b]) if (!s.id) { const m = drugs.find((d) => norm(d.name) === norm(s.name)); if (m) s.id = m.id; }
        busy = true;
        out.innerHTML = `<div class="clash"><i class="cp l">${esc(a.name)}</i><i class="spark"></i><i class="cp r">${esc(b.name)}</i></div><p class="live-q">Reading both labels…</p>`;
        sfx.tap();
        try {
          const [r] = await Promise.all([checkPair(a, b), new Promise((ok) => setTimeout(ok, 1100))]);
          showResult(out, a, b, r);
          const top = r.findings[0]?.level;
          if (!top) sfx.star();
          else { buzz([20, 40, 20]); if (top === 'mention' || top === 'monitor') sfx.pop(); else sfx.wrong(); }
        } catch {
          out.innerHTML = `<div class="empty"><b>Couldn't reach the official label service</b><small>Check your connection and try again.</small></div>`;
        }
        busy = false;
      },
      open: (b) => drug(b.dataset.id!, () => checker(back, { a: sides.a || undefined, b: sides.b || undefined })),
    }, ['pick']);
    if (pre.a && pre.b) setTimeout(() => $(view, '[data-a="go"]').click(), 300);
  });
}

function showResult(out: HTMLElement, a: Side, b: Side, r: Awaited<ReturnType<typeof checkPair>>) {
  const top = r.findings[0]?.level;
  const info = top ? LEVEL_INFO[top] : null;
  out.innerHTML = `
    <div class="verdict ${top ? 'hit' : 'clear'}" style="--c:${info?.color || '#3ddc84'}">
      <span class="v-ic">${info?.icon || '✓'}</span>
      <div><b>${info ? info.label : 'Not mentioned in either label'}</b>
      <small>${esc(a.name)} + ${esc(b.name)}${r.live ? ' · read live from FDA labels' : ' · from the library'}</small></div>
    </div>
    ${r.findings.map((f, i) => `<div class="ix" style="--i:${i};--c:${LEVEL_INFO[f.level].color}">
      <div class="ix-h"><span class="ix-lv">${LEVEL_INFO[f.level].icon}</span><b class="ix-name">The ${esc(f.from)} label says</b><em>${esc(LEVEL_INFO[f.level].label)}</em></div>
      <small class="ix-via">${f.via === 'class' ? `Matched ${esc(f.about)} by its class: “${esc(f.term)}”${f.cls ? ` (${esc(f.cls)})` : ''}` : `Mentions “${esc(f.term)}”`}</small>
      ${f.excerpt.map((e) => `<blockquote>${esc(e)}</blockquote>`).join('')}
      ${f.source ? `<a class="ext" href="${esc(f.source)}" target="_blank" rel="noopener">Open the source label ↗</a>` : ''}
    </div>`).join('')}
    ${!r.findings.length ? `<div class="callout info"><b>No mention isn't proof of safety</b><p>${!r.read.a || !r.read.b ? 'One of the labels couldn\'t be read. ' : ''}Neither label mentions the other drug or its class. Interactions can still exist: check with your pharmacist and a full drug-interaction reference.</p></div>` : ''}
    <div class="row">${a.id ? `<button class="btn small violet" data-a="open" data-id="${esc(a.id)}">${esc(a.name)} ›</button>` : ''}${b.id ? `<button class="btn small violet" data-a="open" data-id="${esc(b.id)}">${esc(b.name)} ›</button>` : ''}</div>
    <p class="disclaimer">Severity tags are worked out from the label's own wording (e.g. “contraindicated”, “avoid”, “monitor”). They're a study aid and don't replace a clinical interaction reference.</p>`;
}
