// One medication: its class and category from the handbook, then the official label, the Canadian
// products and the interactions. Also the live lookup and the two-drug checker.
import { go } from './router';
import { openFlag, flagButtonHTML } from './flag';
import { el, $, actions } from './dom';
import { esc } from './html';
import { icon } from './icons';
import { applySources, factsHTML, link, loadBook, proofHTML, sourcesButton, tile, toggleSources, topBar, visited, wait } from './book';
import { buddyHTML } from './buddy';
import { medExtrasHTML } from './medExtras';
import { quizHTML, answerQuiz } from './quiz';
import { aboutPage } from './novaFab';
import { askNova } from './tutor';
import { openGuide, guideButtonHTML } from './guide';
import { address, open, replace } from './nav';
import { SYSTEM } from '../data/handbook/systems';
import { UNIT_LABEL } from '../data/departments';
import { MEDS, type Med } from '../data/meds';
import { setScene } from '../engine/gfx';
import { sfx, buzz, feedback } from '../core/fx';
import { loadIndex, loadDrug, type DrugData, type IndexDrug } from '../library/data';
import { searchIndex, norm } from '../library/search';
import { liveLookup, type LiveStep } from '../library/live';
import { checkPair, LEVEL_INFO, LEVEL_ORDER, type Side } from '../library/interactions';

type Back = () => void;
type Book = Awaited<ReturnType<typeof loadBook>>;

/** The Med Squad card of a drug, if it has one. */
const buddyFor = (libId: string) => MEDS.find((m) => (m.lib || m.id) === libId);

// ─────────────────────── DRUG PAGE ───────────────────────
export function drug(id: string, back: Back) {
  go((root) => {
    setScene(null);
    const view = el(`<section class="screen hub calm hb-page drugpage">${topBar('', sourcesButton())}<div class="dp-body scroll" data-scroll>${wait()}</div></section>`);
    root.appendChild(view);
    actions(view, { back });
    Promise.all([loadDrug(id).catch(() => null), loadIndex().catch(() => null), loadBook().catch(() => null)]).then(([d, idx, b]) => {
      const card = buddyFor(id);
      if (!d && !card) { $(view, '.dp-body').innerHTML = '<div class="empty"><b>Couldn\'t open this medication</b><small>Check your connection, or search for it by name.</small></div>'; return; }
      const names = new Map((idx?.drugs || []).map((x) => [x.id, x.name]));
      d?.interactions.forEach((i) => { i.withName ??= names.get(i.with); });
      // A card that the admin added can be about a drug the library doesn't have: the card is the page.
      if (d) renderDrug(view, d, b); else renderCard(view, card!);
    });
    return () => aboutPage(null);
  });
}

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

/** The page of a card without a library drug behind it. */
function renderCard(view: HTMLElement, m: Med) {
  document.title = `${m.name} · MyCoolNurse`;
  const nova = { title: m.name, drug: m.name.toLowerCase(), urls: (m.sources || []).map((s) => s.url).slice(0, 3), suggestions: questionsFor(m.name) };
  aboutPage(nova);
  $(view, '.subbar h2').innerHTML = `<a class="hb-crumb" ${link('meds')}>${icon('pill')}Medications</a>`;
  $(view, '.dp-body').innerHTML = `<div class="hb-head dp">${buddyHTML(m, 's')}<div><h1>${esc(m.name)}</h1><p class="hb-aka">${esc(m.brand)} · ${esc(m.cls)}</p></div></div>${cardHTML(m)}${rememberHTML(m)}
    <div class="dp-ask"><button data-a="nova"><span class="nova-orb sm"><i></i><i></i><i></i></span>Ask Nova about ${esc(m.name)}</button></div><div class="dp-flag">${flagButtonHTML('Something wrong on this page?')}</div>`;
  actions(view, { nova: () => askNova(nova), quiz: quizAnswer, flag: () => openFlag(view, { kind: 'drug', ref: m.id, title: `Medication card: ${m.name}` }) }, ['quiz']);
}

const questionsFor = (name: string) => [`What should I check before giving ${name}?`, 'What are the serious side effects?', `How do I explain ${name} to a patient?`];
const quizAnswer = (t: HTMLElement) => { const ok = answerQuiz(t); if (ok !== null) feedback(ok); };

/** What the Med Squad card says about this one drug. */
const cardHTML = (m: Med) => `<section class="hb-part p-care"><h2>${icon('hand')}At the bedside</h2><p>${esc(m.power)}</p>
  <ul class="facts-l">${m.watch.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>${m.sidekick ? `<p class="dp-side"><b>Antidote or rescue</b>${esc(m.sidekick)}</p>` : ''}</section>`;
const rememberHTML = (m: Med) => `<section class="hb-part p-try"><h2>${icon('bulb')}Remember it</h2><div class="dp-hook">${buddyHTML(m, 's')}<div><b>${esc(m.nick)}</b><p>${esc(m.hook)}</p></div></div>${quizHTML(m, 'Quick check', 'mini')}${medExtrasHTML(m)}</section>`;

/** The drug's class and the diseases it is used for: the handbook's part of the page. */
function handbookHTML(b: Book, id: string) {
  const k = b.CLASS_OF[id];
  if (!k) return '';
  const uses = b.usesOf(id);
  const proof = (f: Parameters<typeof b.labelOf>[1]) => `fda:${b.labelOf(k, f)}`;
  return `<section class="hb-part p-meds"><h2>${icon('pill')}${esc(k.name)}</h2>${k.hint ? `<small class="hint">${esc(k.hint)}</small>` : ''}
      ${k.what ? `<p>${esc(k.what[0])}${proofHTML(b, k.what[1], proof(k.what))}</p>` : ''}${k.note ? `<p class="hb-note">${esc(k.note)}</p>` : ''}
      ${k.check.length ? `<h3>Check</h3>${factsHTML(b, k.check, proof)}` : ''}
      ${k.drugs.length > 1 ? `<a class="hb-more" ${link(`meds/${k.cat}/${k.id}`)}>Others in this class${icon('right')}</a>` : ''}</section>
    ${uses.length ? `<section class="hb-part p-about"><h2>${icon('book')}Used for</h2><div class="hb-rows">${uses.map(({ c, why }) => `<a class="hb-row" ${link(`disease/${c.id}`)}>${tile(SYSTEM[c.sys].icon, SYSTEM[c.sys].color)}<span><b>${esc(c.name)}</b><small>${esc(why[0])}</small></span>${icon('right')}</a>`).join('')}</div></section>` : ''}`;
}

function renderDrug(view: HTMLElement, d: DrugData, b: Book | null) {
  const boxed = section(d, 'boxed_warning');
  const card = d.live ? undefined : buddyFor(d.id);
  const cat = b?.MED_CAT[b.CLASS_OF[d.id]?.cat];
  // "TEVA-Furosemide" says nothing new: only brand names of their own.
  const own = norm(d.name).split(' ')[0];
  const brands = [...new Set([...(d.canada?.brands || []), ...(d.us?.brands || [])])].filter((x) => !norm(x).includes(own)).slice(0, 3);
  const nova = { title: d.name, drug: d.us?.generic || d.name, suggestions: questionsFor(d.name) };
  document.title = `${d.name} · MyCoolNurse`;
  aboutPage(nova);
  if (!d.live) visited({ path: `drug/${d.id}`, name: d.name, color: cat?.color || '#b4bcf0' });
  view.style.setProperty('--sys', cat?.color || '#4cc9ff');
  $(view, '.subbar h2').innerHTML = d.live ? '<span class="live-badge">LIVE</span> Official sources'
    : cat ? `<a class="hb-crumb" ${link(`meds/${cat.id}`)}>${icon(cat.icon)}${esc(cat.name)}</a>` : `<a class="hb-crumb" ${link('meds')}>${icon('pill')}Medications</a>`;

  const tabs: [string, string][] = [['ov', 'Overview'], ['label', 'Label'], ['ca', 'Canada'], ['ix', 'Interactions'], ['src', 'Sources']];
  const body = $(view, '.dp-body');
  body.innerHTML = `
    <div class="hb-head dp">
      ${card ? buddyHTML(card, 's') : cat ? tile(cat.icon, cat.color) : `<span class="hb-ic">${icon('pill')}</span>`}
      <div><h1>${esc(d.name)}</h1>${brands.length ? `<p class="hb-aka">${esc(brands.join(', '))}</p>` : ''}</div>
    </div>
    <div class="dp-badges">
      ${d.highAlert ? '<em class="b-ha">High-alert</em>' : ''}
      ${boxed ? '<em class="b-bx">Boxed warning</em>' : ''}
      ${d.canada ? `<em class="b-ca">${d.canada.products} Canadian ${d.live ? 'listing' : 'product'}${d.canada.products === 1 ? '' : 's'}</em>` : '<em class="b-no">Not marketed in Canada</em>'}
      ${d.units.map((u) => `<em class="b-u">${UNIT_LABEL[u] || u}</em>`).join('')}
    </div>
    ${d.suggestion ? `<p class="dp-sugg">Did you mean <button data-a="sugg" data-q="${esc(d.suggestion)}">${esc(d.suggestion)}</button>?</p>` : ''}
    <nav class="seg" role="tablist">${tabs.map(([k, l], i) => `<button class="seg-b${i ? '' : ' on'}" data-a="tab" data-k="${k}" role="tab">${l}</button>`).join('')}<i class="seg-ink"></i></nav>
    <div class="dp-panes">
      <div class="pane on" data-p="ov">${overviewPane(d, b, card)}</div>
      <div class="pane" data-p="label">${labelPane(d)}</div>
      <div class="pane" data-p="ca">${canadaPane(d)}</div>
      <div class="pane" data-p="ix">${ixPane(d)}</div>
      <div class="pane" data-p="src">${sourcesPane(d)}</div>
    </div>
    <div class="dp-flag">${flagButtonHTML('Something wrong on this page?')}</div>`;
  applySources(view);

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
    nova: () => askNova(nova),
    sources: () => toggleSources(view),
    quiz: quizAnswer,
    tab: (b) => {
      // Keep the tab bar where it is, and start the new pane at its top.
      const seg = $(view, '.seg');
      if (body.scrollTop > seg.offsetTop) body.scrollTop = seg.offsetTop;
      view.querySelectorAll('.seg-b').forEach((x) => x.classList.toggle('on', x === b));
      view.querySelectorAll<HTMLElement>('.pane').forEach((p) => p.classList.toggle('on', p.dataset.p === b.dataset.k));
      place(b);
      b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    },
    ixdrug: (x) => open(`drug/${x.dataset.id}`),
    check: () => open(`check/${d.live ? d.name : d.id}`),
    sugg: (x) => replace(`live/${x.dataset.q}`),
  }, ['quiz']);
}

const section = (d: DrugData, k: string) => d.us?.sections.find((s) => s.k === k);

/** Overview tab: warnings first, then what a nurse needs at the bedside, then the label in short. */
function overviewPane(d: DrugData, b: Book | null, card?: Med) {
  const ind = section(d, 'indications_and_usage');
  const boxed = section(d, 'boxed_warning');
  const contra = section(d, 'contraindications');
  const forms = section(d, 'dosage_forms_and_strengths');
  const more = (title: string, text: string, extra = '') => `<details class="acc-i"><summary>${title}<i></i></summary><div class="acc-b"><p>${esc(text)}</p>${extra}</div></details>`;
  return `
      ${d.note ? `<div class="callout info"><b>Note</b><p>${esc(d.note)}</p></div>` : ''}
      ${boxed ? `<div class="callout boxed"><b>Boxed warning</b><p>${esc(excerptOf(boxed.text, 600))}</p></div>` : ''}
      ${d.highAlert ? `<div class="callout ha"><b>High-alert: ${esc(d.highAlert.category)}</b><p>${esc(d.highAlert.why)}</p><small>ISMP Canada, Canadian High-Alert Medication List (2024)</small></div>` : ''}
      ${b ? handbookHTML(b, d.id) : ''}
      ${card ? cardHTML(card) : ''}
      ${d.us || d.canada ? `<div class="dp-ask"><button data-a="nova"><span class="nova-orb sm"><i></i><i></i><i></i></span>Ask Nova about ${esc(d.name)}</button>${d.us ? guideButtonHTML('See how it works and how to give it', 'Illustrated, step by step') : ''}</div>` : ''}
      ${card ? rememberHTML(card) : ''}
      <h3 class="hb-h">From the label</h3>
      <div class="acc">
        ${ind ? more('What it is approved for', excerptOf(ind.text, 700)) : ''}
        ${d.medline ? more('In plain language', excerptOf(d.medline.summary, 500), `<a class="ext" href="${esc(d.medline.url)}" target="_blank" rel="noopener">MedlinePlus: ${esc(d.medline.title)} ↗</a>`) : ''}
        ${contra ? more('When not to give it', excerptOf(contra.text, 500)) : ''}
        ${forms ? more('Forms and strengths (US label)', excerptOf(forms.text, 360)) : ''}
      </div>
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
  const checkBtn = `<button class="btn teal wide check-btn" data-a="check">Check against another drug</button>`;
  if (!rows.length) {
    const ixs = d.us?.sections.find((s) => s.k === 'drug_interactions');
    return checkBtn + (ixs ? `<div class="block"><h4>Drug interactions (label)</h4>${para(ixs.text)}</div>` : '<div class="empty"><b>No interactions listed here</b><small>Use the checker. It reads the official labels live.</small></div>');
  }
  return `${checkBtn}
    <p class="pane-lead">${rows.length} pairs found inside this drug's FDA label, matched against the ${d.live ? '' : 'other '}medications in this library. The severity tag comes from the label's own wording.</p>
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
  if (!term) return back();
  go((root) => {
    setScene(null);
    const steps: [LiveStep, string, string][] = [
      ['rxnorm', 'RxNorm', 'Normalizing the name (U.S. National Library of Medicine)'],
      ['fda', 'FDA label', 'Official prescribing information (openFDA)'],
      ['canada', 'Health Canada', 'Drug Product Database: DINs and products'],
      ['medline', 'MedlinePlus', 'Plain-language summary (NLM)'],
    ];
    const view = el(`
    <section class="screen hub calm hb-page drugpage">
      ${topBar('<span class="live-badge">LIVE</span> Searching', sourcesButton())}
      <div class="dp-body scroll" data-scroll>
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
        renderDrug(view, d, null);
      }, 450);
    }).catch(() => {
      if (alive) $(view, '.dp-body').innerHTML = `<div class="empty"><b>Live search failed</b><small>One of the official services didn't respond. Try again in a moment.</small></div>`;
    });
    return () => { alive = false; aboutPage(null); };
  });
}

// ─────────────────────── INTERACTION CHECKER ───────────────────────
/** `a` and `b`: Drug Library ids, or plain names. With both, the answer comes at once. */
export function checker(back: Back, a = '', b = '') {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen hub calm checker">
      ${topBar('Check two drugs')}
      <p class="sub-lead">Pick two medications. You get every sentence of their FDA labels where one mentions the other or its class.</p>
      <div class="vs">
        <div class="slot" data-slot="a"><input placeholder="First drug" value="" autocomplete="off" spellcheck="false" /><div class="sugg"></div></div>
        <div class="vs-mid"><span>+</span></div>
        <div class="slot" data-slot="b"><input placeholder="Second drug" value="" autocomplete="off" spellcheck="false" /><div class="sugg"></div></div>
      </div>
      <button class="btn big teal" data-a="go">Check</button>
      <div class="ix-out scroll" data-scroll></div>
    </section>`);
    root.appendChild(view);
    const sides: Record<'a' | 'b', Side | null> = { a: null, b: null };
    let drugs: IndexDrug[] = [];
    const ready = loadIndex().then((i) => { drugs = i.drugs; }).catch(() => {}).then(() => {
      for (const [k, v] of [['a', a], ['b', b]] as const) {
        if (!v || sides[k]) continue;
        const d = drugs.find((x) => x.id === v);
        sides[k] = d ? { name: d.name, id: d.id } : { name: v };
        $<HTMLInputElement>(view, `[data-slot="${k}"] input`).value = sides[k]!.name;
      }
    });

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
    void ready.then(() => {
      if (a && b) $(view, '[data-a="go"]').click();
      else if (a) view.querySelector<HTMLInputElement>('[data-slot="b"] input')?.focus({ preventScroll: true });
    });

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
        // The pair is part of the address, so coming back from a drug page shows the answer again.
        address(`check/${a.id || a.name}/${b.id || b.name}`);
        out.innerHTML = `<div class="clash"><i class="cp l">${esc(a.name)}</i><i class="spark"></i><i class="cp r">${esc(b.name)}</i></div><p class="live-q">Reading both labels…</p>`;
        sfx.tap();
        try {
          const [r] = await Promise.all([checkPair(a, b), new Promise((ok) => setTimeout(ok, 400))]);
          showResult(out, a, b, r);
          const top = r.findings[0]?.level;
          if (!top) sfx.star();
          else { buzz([20, 40, 20]); if (top === 'mention' || top === 'monitor') sfx.pop(); else sfx.wrong(); }
        } catch {
          out.innerHTML = `<div class="empty"><b>Couldn't reach the official label service</b><small>Check your connection and try again.</small></div>`;
        }
        busy = false;
      },
      open: (x) => open(`drug/${x.dataset.id}`),
    }, ['pick']);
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
