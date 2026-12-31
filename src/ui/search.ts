// The one search of the app: diseases (also by symptom), medications and skills in one list.
// Home, Diseases and Meds show the same box, so there is one thing to learn.
import { el, $ } from './dom';
import { esc } from './html';
import { icon } from './icons';
import { loadBook, link, tile } from './book';
import { remember } from './nav';
import { askNova } from './tutor';
import { SYSTEM } from '../data/handbook/systems';
import { findDiseases, findClasses, findDrugs, findSkills } from '../data/handbook/find';
import { loadIndex, loadCatalog, type Catalog, type LibIndex } from '../library/data';
import { norm, searchCatalog } from '../library/search';
import { loadAtlas, type AtlasPage } from '../net/learn';

const SHOWN = 5;

interface Row { path: string; name: string; small?: string; art: string }
const rowHTML = (r: Row) => `<a class="hb-row" ${link(r.path)}>${r.art}<span><b>${esc(r.name)}</b>${r.small ? `<small>${esc(r.small)}</small>` : ''}</span>${icon('right')}</a>`;
const group = (name: string, rows: Row[]) => (!rows.length ? '' : `<section class="hb-found"><h3>${name}</h3><div class="hb-rows">${rows.slice(0, SHOWN).map(rowHTML).join('')}${rows.length > SHOWN
  ? `<details><summary>Show ${rows.length - SHOWN} more</summary>${rows.slice(SHOWN, 60).map(rowHTML).join('')}</details>` : ''}</div></section>`);

/** Puts the search box into `box`. While the nurse searches, the answers take the place of `rest`. */
export function searchBox(box: HTMLElement, rest: HTMLElement, o: { q?: string; first: 'diseases' | 'meds'; placeholder: string }) {
  box.replaceChildren(el(`<label class="hb-search">${icon('search')}<input type="search" enterkeyhint="search" placeholder="${esc(o.placeholder)}" value="${esc(o.q || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Search diseases, symptoms, medications and skills" /><button type="button" data-x aria-label="Clear the search">${icon('x')}</button></label>`), el('<div class="hb-results" hidden></div>'));
  const input = $<HTMLInputElement>(box, 'input');
  const out = $(box, '.hb-results');
  let book: Awaited<ReturnType<typeof loadBook>> | null = null;
  let index: LibIndex | null = null;
  let catalog: Catalog | null = null;
  let atlas: AtlasPage[] = [];
  let loading = false;

  const draw = () => {
    const q = input.value.trim();
    out.hidden = !q;
    rest.hidden = !!q;
    if (!q) return;
    if (!book || !index) { out.innerHTML = '<p class="hb-note">Searching…</p>'; return; }
    const b = book;
    const diseases: Row[] = findDiseases(b.CONDITIONS, q).map(({ c, sign }) => ({ path: `disease/${c.id}`, name: c.name, small: sign ? `Sign: ${sign}` : c.what[0][0], art: tile(SYSTEM[c.sys].icon, SYSTEM[c.sys].color) }));
    const pill = (id: string) => { const cat = b.MED_CAT[b.CLASS_OF[id]?.cat]; return cat ? tile(cat.icon, cat.color) : `<span class="hb-ic">${icon('pill')}</span>`; };
    const classes: Row[] = findClasses(b.MED_CLASSES, q).map((c) => ({ path: `meds/${c.cat}/${c.id}`, name: c.name, small: c.hint, art: tile(b.MED_CAT[c.cat].icon, b.MED_CAT[c.cat].color) }));
    const drugs: Row[] = findDrugs(index.drugs, q).map((d) => ({ path: `drug/${d.id}`, name: d.name, small: b.CLASS_OF[d.id]?.name, art: pill(d.id) }));
    const known = new Set(index.drugs.map((d) => norm(d.name)));
    const more: Row[] = catalog ? searchCatalog(catalog.drugs, q, known).map((d) => ({ path: `live/${d.n}`, name: d.n, small: d.a?.[1] || d.r.join(', '), art: `<span class="hb-ic">${icon('leaf')}</span>` })) : [];
    const skills: Row[] = findSkills(atlas, q).map((p) => ({ path: `skill/${p.id}`, name: p.title, small: p.chapter, art: p.figures[0] ? `<img class="hb-thumb" src="atlas/img/${esc(p.figures[0].id)}.webp" alt="" loading="lazy" />` : `<span class="hb-ic">${icon('bandage')}</span>` }));
    const parts = [group('Diseases', diseases), group('Medication classes', classes) + group('Medications', drugs)];
    const found = diseases.length + classes.length + drugs.length + more.length + skills.length;
    out.innerHTML = `${found ? '' : '<div class="empty"><b>Nothing with that name here</b><small>Check the spelling, or try one of these.</small></div>'}
      ${(o.first === 'meds' ? parts.reverse() : parts).join('')}${group('Skills', skills)}${group('More medications sold in Canada', more)}
      <div class="hb-rows hb-else">
        <button class="hb-row" data-ask>${'<span class="nova-orb sm"><i></i><i></i><i></i></span>'}<span><b>Ask Nova about “${esc(q)}”</b><small>An answer from official sources, with pictures</small></span>${icon('right')}</button>
        <a class="hb-row" ${link(`live/${q}`)}><span class="hb-ic">${icon('globe')}</span><span><b>Look up “${esc(q)}” as a medication</b><small>Health Canada, FDA label, RxNorm, MedlinePlus</small></span>${icon('right')}</a>
      </div>`;
  };

  const load = () => {
    if (loading) return;
    loading = true;
    Promise.all([loadBook(), loadIndex()]).then(([b, i]) => {
      book = b; index = i; draw();
      void loadCatalog().then((c) => { catalog = c; draw(); }).catch(() => {});
      void loadAtlas().then((a) => { atlas = a; draw(); }).catch(() => {});
    }).catch(() => { loading = false; out.innerHTML = '<div class="empty"><b>Couldn\'t load the search</b><small>Check your connection and type again.</small></div>'; });
  };

  let t = 0;
  const changed = () => { load(); draw(); clearTimeout(t); t = window.setTimeout(() => remember({ q: input.value.trim() }), 300); };
  input.addEventListener('focus', load);
  input.addEventListener('input', changed);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && input.value) { input.value = ''; changed(); }
    if (e.key !== 'Enter') return;
    const first = out.querySelector<HTMLAnchorElement>('.hb-found a');
    input.blur();
    if (first) { remember({ q: input.value.trim() }); first.click(); }
  });
  box.addEventListener('click', (e) => {
    const b = e.target as HTMLElement;
    if (b.closest('[data-x]')) { e.preventDefault(); input.value = ''; changed(); input.focus(); }
    if (b.closest('a[data-go]')) { clearTimeout(t); remember({ q: input.value.trim() }); }
    if (b.closest('[data-ask]')) void askNova({ title: 'Any nursing question', q: input.value.trim() });
  }, true);
  if (o.q) { load(); draw(); }
  return () => clearTimeout(t);
}

