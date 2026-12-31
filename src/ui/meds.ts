// Medications by category: 14 categories, then classes, then the drugs in each class. A nurse can
// also search, list the high-alert ones, or see what a unit uses.
import { go } from './router';
import { el, $, actions } from './dom';
import { esc } from './html';
import { icon, type IconName } from './icons';
import { applySources, factsHTML, failed, link, loadBook, proofHTML, sourcesButton, tile, toggleSources, topBar, wait } from './book';
import { drugPill } from './diseases';
import { searchBox } from './search';
import { back, remember, replace } from './nav';
import { setScene } from '../engine/gfx';
import { UNIT_LABEL } from '../data/departments';
import { MEDS } from '../data/meds';
import { loadCatalog, loadIndex, type IndexDrug } from '../library/data';
import { norm, searchCatalog } from '../library/search';

const UNITS = ['icu', 'ccu', 'hd', 'er', 'mh', 'ms', 'ob', 'onc'];

export const MED_LISTS: Record<string, { name: string; note: string; icon: IconName; color: string; has?: (d: IndexDrug) => boolean }> = {
  'high-alert': { name: 'High-alert medications', note: 'A mistake with one of these can cause serious harm. From ISMP Canada\'s 2024 list.', icon: 'alert', color: '#ffb020', has: (d) => d.ha },
  boxed: { name: 'Boxed warnings', note: 'The FDA label starts with a boxed warning, the strongest there is.', icon: 'boxed', color: '#ff8a8a', has: (d) => d.boxed },
  canada: { name: 'Every medication sold in Canada', note: 'From Health Canada\'s Drug Product Database. Details load when you open one.', icon: 'leaf', color: '#ff8a8a' },
};

// ─────────────────────── CATEGORIES ───────────────────────
export function medsHome(q?: string) {
  go((root) => {
    setScene(null);
    const view = el(`
    <section class="screen hub calm">
      <div class="scroll" data-scroll>
        <h1 class="hb-title">Medications</h1>
        <div data-search></div>
        <div data-rest>
          <div data-cats>${wait()}</div>
          <h3 class="hb-h">Safety</h3>
          <div class="hb-two">
            <a class="hb-card" ${link('check')}><span class="hb-ic" style="--c:var(--coral)">${icon('clash')}</span><span><b>Check two drugs</b><small>What the labels say about giving both</small></span></a>
            ${['high-alert', 'boxed'].map((k) => `<a class="hb-card" ${link(`meds/${k}`)}>${tile(MED_LISTS[k].icon as never, MED_LISTS[k].color)}<span><b>${MED_LISTS[k].name}</b><small data-n="${k}">&nbsp;</small></span></a>`).join('')}
            <a class="hb-card" ${link('meds/canada')}>${tile('leaf' as never, MED_LISTS.canada.color)}<span><b>All Canadian medications</b><small>Every product on the market</small></span></a>
          </div>
          <h3 class="hb-h">By unit</h3>
          <div class="hb-chips">${UNITS.map((u) => `<a class="hb-chip" ${link(`meds/unit/${u}`)}>${esc(UNIT_LABEL[u as never])}</a>`).join('')}</div>
          <div data-cards></div>
        </div>
      </div>
    </section>`);
    root.appendChild(view);
    const stop = searchBox($(view, '[data-search]'), $(view, '[data-rest]'), { q, first: 'meds', placeholder: 'Drug, brand or class' });
    loadBook().then((b) => {
      $(view, '[data-cats]').innerHTML = `<div class="hb-cats">${b.MED_CATS.map((c) => {
        const list = b.MED_CLASSES.filter((k) => k.cat === c.id);
        const n = new Set(list.flatMap((k) => k.drugs)).size;
        return `<a ${link(`meds/${c.id}`)} style="--c:${c.color}">${tile(c.icon, c.color)}<b>${esc(c.name)}</b><small>${n} medications</small></a>`;
      }).join('')}</div>`;
      // Cards the admin added for drugs that the library doesn't have.
      const extra = MEDS.filter((m) => !b.CLASS_OF[m.lib || m.id]);
      if (extra.length) $(view, '[data-cards]').innerHTML = `<h3 class="hb-h">More medication cards</h3><div class="hb-drugs">${extra.map((m) => drugPill(m.lib || m.id, m.name)).join('')}</div>`;
    }).catch(() => { $(view, '[data-cats]').innerHTML = failed('the categories'); });
    loadIndex().then((i) => {
      for (const k of ['high-alert', 'boxed']) $(view, `[data-n="${k}"]`).textContent = `${i.drugs.filter(MED_LISTS[k].has!).length} medications`;
    }).catch(() => {});
    return stop;
  });
}

// ─────────────────────── ONE CATEGORY ───────────────────────
export function medCategory(id: string, openClass = '') {
  go((root) => {
    setScene(null);
    const view = el(`<section class="screen hub calm hb-page">${topBar('', sourcesButton())}<div class="scroll" data-scroll>${wait()}</div></section>`);
    root.appendChild(view);
    actions(view, { back: () => back('meds'), sources: () => toggleSources(view) });
    applySources(view);
    const page = $(view, '[data-scroll]');
    Promise.all([loadBook(), loadIndex()]).then(([b, idx]) => {
      const cat = b.MED_CAT[id];
      if (!cat) { page.innerHTML = '<div class="empty"><b>This category doesn\'t exist</b><small>Go back and pick one from the list.</small></div>'; return; }
      document.title = `${cat.name} · MyCoolNurse`;
      view.style.setProperty('--sys', cat.color);
      $(view, '.subbar h2').innerHTML = `<a class="hb-crumb" ${link('meds')}>${icon('pill')}Medications</a>`;
      const by = new Map(idx.drugs.map((d) => [d.id, d]));
      page.innerHTML = `<div class="hb-head">${tile(cat.icon, cat.color)}<h1>${esc(cat.name)}</h1></div>
        <div class="hb-classes">${b.MED_CLASSES.filter((k) => k.cat === id).map((k) => `
          <section class="hb-class${k.id === openClass ? ' lit' : ''}" id="k-${k.id}">
            <h2>${esc(k.name)}</h2>${k.hint ? `<small class="hint">${esc(k.hint)}</small>` : ''}
            ${k.what ? `<p>${esc(k.what[0])}${proofHTML(b, k.what[1], `fda:${b.labelOf(k, k.what)}`)}</p>` : ''}${k.note ? `<p class="hb-note">${esc(k.note)}</p>` : ''}
            <div class="hb-drugs">${k.drugs.map((d) => drugPill(d, by.get(d)?.name, by.get(d)?.ha)).join('')}</div>
            ${k.check.length ? `<details ${k.id === openClass ? 'open' : ''}><summary>${icon('eye')}What to check</summary>${factsHTML(b, k.check, (f) => `fda:${b.labelOf(k, f)}`)}</details>` : ''}
          </section>`).join('')}</div>
        <p class="hb-note"><em class="hb-ha">${icon('alert')}</em> High-alert medication (ISMP Canada). Facts come from the FDA label of a drug in each class; a Canadian product monograph can differ.</p>`;
      if (openClass) requestAnimationFrame(() => view.querySelector(`#k-${CSS.escape(openClass)}`)?.scrollIntoView({ block: 'start' }));
    }).catch(() => { page.innerHTML = failed('this category'); });
  });
}

// ─────────────────────── LISTS ───────────────────────
/** High-alert, boxed warnings, or what a unit uses, by category; or everything sold in Canada, A to Z. */
export function medList(kind: string, unit = '', q = '') {
  go((root) => {
    setScene(null);
    const o = kind === 'unit' ? { name: `Used in ${UNIT_LABEL[unit as never] || unit}`, note: '', icon: 'pill' as IconName, color: '#2ee6c5', has: (d: IndexDrug) => d.units.includes(unit) } : MED_LISTS[kind];
    const view = el(`<section class="screen hub calm hb-page">${topBar(`<a class="hb-crumb" ${link('meds')}>${icon('pill')}Medications</a>`)}
      <div class="scroll" data-scroll><div class="hb-head"><h1>${esc(o.name)}</h1></div>${o.note ? `<p class="hb-lead">${esc(o.note)}</p>` : ''}
      ${kind === 'unit' ? `<nav class="hb-filter scroll-x" aria-label="Units">${UNITS.map((u) => `<button data-a="unit" data-id="${u}" ${u === unit ? 'aria-current="true"' : ''}>${esc(UNIT_LABEL[u as never])}</button>`).join('')}</nav>` : ''}
      <div data-list>${wait()}</div></div></section>`);
    root.appendChild(view);
    actions(view, { back: () => back('meds'), unit: (b) => replace(`meds/unit/${b.dataset.id}`) });
    const list = $(view, '[data-list]');
    if (kind === 'canada') return canada(list, q);
    Promise.all([loadBook(), loadIndex()]).then(([b, idx]) => {
      const drugs = idx.drugs.filter(o.has!);
      list.innerHTML = b.MED_CATS.map((c) => {
        const own = drugs.filter((d) => b.CLASS_OF[d.id]?.cat === c.id).sort((x, y) => x.name.localeCompare(y.name));
        return own.length ? `<section class="hb-shelf" style="--c:${c.color}"><header>${tile(c.icon, c.color)}<span><b>${esc(c.name)}</b></span></header>
          <div class="hb-drugs">${own.map((d) => drugPill(d.id, d.name, d.ha && kind !== 'high-alert')).join('')}</div></section>` : '';
      }).join('');
    }).catch(() => { list.innerHTML = failed('this list'); });
  });
}

function canada(list: HTMLElement, q0: string) {
  Promise.all([loadCatalog(), loadIndex()]).then(([cat, idx]) => {
    const ours = new Map(idx.drugs.map((d) => [norm(d.name), d.id]));
    const sorted = [...cat.drugs].sort((a, b) => a.n.localeCompare(b.n));
    list.innerHTML = `<label class="hb-search">${icon('search')}<input type="search" placeholder="Search ${cat.meta.count.toLocaleString()} medications" value="${esc(q0)}" autocomplete="off" spellcheck="false" aria-label="Search Canadian medications" /></label><div class="hb-rows" data-rows></div><p class="hb-note">${esc(cat.meta.source)}</p>`;
    const input = $<HTMLInputElement>(list, 'input');
    const draw = () => {
      const q = input.value.trim();
      const all = q ? searchCatalog(cat.drugs, q, new Set()) : sorted;
      $(list, '[data-rows]').innerHTML = all.slice(0, 100).map((d) => {
        const id = ours.get(norm(d.n));
        return `<a class="hb-row" ${link(id ? `drug/${id}` : `live/${d.n}`)}><span><b>${esc(d.n)}</b><small>${esc(d.a?.[1] || d.r.join(', '))} · ${d.c} product${d.c === 1 ? '' : 's'}</small></span>${icon('right')}</a>`;
      }).join('') + (all.length > 100 ? `<p class="hb-note">Showing 100 of ${all.length.toLocaleString()}. Type to narrow it down.</p>` : all.length ? '' : '<div class="empty"><b>Not sold in Canada under that name</b></div>');
      remember({ q });
    };
    input.addEventListener('input', draw);
    draw();
  }).catch(() => { list.innerHTML = failed('the list'); });
}
