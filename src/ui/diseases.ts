// The book of diseases. Every page has the same parts in the same order and the same colours:
// what it is, signs, nursing care, tests, medications, an example, and Nova for the rest.
import { go } from './router';
import { el, $, actions, shuffle } from './dom';
import { esc } from './html';
import { icon, type IconName } from './icons';
import { applySources, factsHTML, failed, link, loadBook, proofHTML, sourcesButton, tile, toggleSources, topBar, visited, wait } from './book';
import { bodyHTML, SPOT_NAME } from './body';
import { searchBox } from './search';
import { back, replace } from './nav';
import { askNova } from './tutor';
import { aboutPage } from './novaFab';
import { photoHTML, wireVisuals } from './visuals';
import { flagButtonHTML, openFlag } from './flag';
import { feedback } from '../core/fx';
import { setScene } from '../engine/gfx';
import { SYSTEMS, SYSTEM } from '../data/handbook/systems';
import type { Condition, Spot } from '../data/handbook/types';
import { loadIndex } from '../library/data';
import { loadAtlas, pictureOf } from '../net/learn';

type Book = Awaited<ReturnType<typeof loadBook>>;

// ─────────────────────── THE LIST ───────────────────────
export function diseases(sys = '', q?: string) {
  go((root) => {
    setScene(null);
    const only = SYSTEM[sys];
    const view = el(`
    <section class="screen hub calm">
      <div class="scroll" data-scroll>
        <h1 class="hb-title">Diseases</h1>
        <div data-search></div>
        <div data-rest>
          <nav class="hb-filter scroll-x" aria-label="Body systems"><button data-a="sys" data-id="" ${only ? '' : 'aria-current="true"'}>All</button>${SYSTEMS.map((s) => `<button data-a="sys" data-id="${s.id}" style="--c:${s.color}" ${s === only ? 'aria-current="true"' : ''}>${icon(s.icon)}${s.short}</button>`).join('')}</nav>
          <div class="hb-shelves" data-list>${wait()}</div>
        </div>
      </div>
    </section>`);
    root.appendChild(view);
    if (only) $(view, '.hb-filter [aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });
    const stop = searchBox($(view, '[data-search]'), $(view, '[data-rest]'), { q, first: 'diseases', placeholder: 'Disease or symptom' });
    actions(view, { sys: (b) => replace(b.dataset.id ? `diseases/${b.dataset.id}` : 'diseases') });
    const list = $(view, '[data-list]');
    loadBook().then((b) => {
      list.innerHTML = (only ? [only] : SYSTEMS).map((s) => `
        <section class="hb-shelf" style="--c:${s.color}">
          <header>${tile(s.icon, s.color)}<span><b>${esc(s.name)}</b><small>${esc(s.plain)}</small></span></header>
          <div class="hb-rows">${b.CONDITIONS.filter((c) => c.sys === s.id).map((c) => `<a class="hb-row" ${link(`disease/${c.id}`)}><span><b>${esc(c.name)}</b><small>${esc(c.what[0][0])}</small></span>${icon('right')}</a>`).join('')}</div>
        </section>`).join('') + '<p class="hb-note">For learning. It does not replace your orders, your references or your facility\'s policies.</p>';
    }).catch(() => { list.innerHTML = failed('the diseases'); });
    return stop;
  });
}

// ─────────────────────── ONE DISEASE ───────────────────────
export function disease(id: string) {
  go((root) => {
    setScene(null);
    const view = el(`<section class="screen hub calm hb-page">${topBar('', sourcesButton())}<div class="scroll" data-scroll>${wait()}</div></section>`);
    root.appendChild(view);
    actions(view, { back: () => back('diseases') });
    loadBook().then((b) => {
      if (!view.isConnected) return;
      const c = b.CONDITION[id];
      if (!c) { $(view, '[data-scroll]').innerHTML = '<div class="empty"><b>This page doesn\'t exist</b><small>Go back and pick a disease from the list.</small></div>'; return; }
      draw(view, b, c);
    }).catch(() => { $(view, '[data-scroll]').innerHTML = failed('this page'); });
    return () => aboutPage(null);
  });
}

const PARTS: [id: string, name: string, short: string, icon: IconName][] = [
  ['about', 'What it is', 'What', 'book'],
  ['signs', 'Signs and symptoms', 'Signs', 'steth'],
  ['care', 'Nursing care', 'Care', 'hand'],
  ['tests', 'Tests and procedures', 'Tests', 'flask'],
  ['meds', 'Medications', 'Meds', 'pill'],
  ['try', 'Think it through', 'Try it', 'bulb'],
];

/** Signs by the place they show, in the order of the page: the numbers on the body figure. */
function bySpot(c: Condition) {
  const spots = new Map<Spot, Condition['signs'][number][]>();
  for (const s of c.signs) spots.set(s[0], [...(spots.get(s[0]) || []), s]);
  // "Whole body" has no number on the figure, so it goes last and the numbers stay in a row.
  return [...spots].sort((a, b) => Number(a[0] === 'whole') - Number(b[0] === 'whole'));
}

function draw(view: HTMLElement, b: Book, c: Condition) {
  const sys = SYSTEM[c.sys];
  const src = c.src[0];
  const signs = bySpot(c);
  const e = c.example;
  document.title = `${c.name} · MyCoolNurse`;
  visited({ path: `disease/${c.id}`, name: c.name, color: sys.color });
  view.style.setProperty('--sys', sys.color);
  $(view, '.subbar h2').innerHTML = `<a class="hb-crumb" ${link(`diseases/${sys.id}`)}>${icon(sys.icon)}${esc(sys.name)}</a>`;

  const part = (id: string, body: string) => {
    const p = PARTS.find((x) => x[0] === id)!;
    return `<section class="hb-part p-${id}" id="p-${id}"><h2>${icon(p[3])}${p[1]}</h2>${body}</section>`;
  };
  const care = (name: string, ic: IconName, list: Condition['care']['watch']) => `<div class="hb-care"><h3>${icon(ic)}${name}</h3>${factsHTML(b, list, src)}</div>`;
  const questions = [`What do I assess first in ${low(c.name)}?`, `How do I explain ${low(c.name)} to a patient?`, 'What can go wrong, and how do I spot it early?'];

  $(view, '[data-scroll]').innerHTML = `
    <div class="hb-head"><h1>${esc(c.name)}</h1>${c.aka?.length ? `<p class="hb-aka">Also: ${esc(c.aka.slice(0, 3).join(', '))}</p>` : ''}</div>
    <nav class="hb-jump scroll-x" aria-label="On this page">${PARTS.map(([id, , short]) => `<button class="p-${id}" data-a="jump" data-id="${id}">${short}</button>`).join('')}</nav>
    ${part('about', `
      <div class="hb-about"><div>${c.what.map((f) => `<p class="hb-lead">${esc(f[0])}.${proofHTML(b, f[1], f[2] || src)}</p>`).join('')}</div><div data-picture ${c.picture ? 'class="soon-pic"' : ''}></div>
      <div class="hb-how-it"><h3>What happens in the body</h3>
      <ol class="hb-flow">${c.flow.map((f) => `<li><b>${esc(f[0])}</b><span>${esc(f[1])}${proofHTML(b, f[2], f[3] || src)}</span></li>`).join('')}</ol></div></div>`)}
    ${part('signs', `
      <div class="hb-signs">${bodyHTML(signs.map(([s]) => s))}
        <ol>${signs.map(([spot, list], i) => `<li data-sign="${i}" data-a="sign" data-i="${i}"><i>${spot === 'whole' ? icon('person') : i + 1}</i><div><h3>${SPOT_NAME[spot]}</h3>${factsHTML(b, list.map((s) => [s[1], s[2], s[3]] as const), src)}</div></li>`).join('')}</ol></div>
      <div class="hb-now"><h3>${icon('siren')}Get help now</h3>${factsHTML(b, c.urgent, src)}</div>`)}
    ${part('care', `
      <div class="hb-cares">${care('Watch', 'eye', c.care.watch)}${care('Do', 'check', c.care.act)}${care('Teach', 'chat', c.care.teach)}</div>
      <div data-skills></div>`)}
    ${part('tests', `<dl class="hb-tests">${c.tests.map((t) => `<div><dt>${esc(t[0])}</dt><dd>${esc(t[1])}${proofHTML(b, t[2], t[3] || src)}</dd></div>`).join('')}</dl>`)}
    ${part('meds', `
      ${c.meds.map((m) => {
        const k = b.CLASS[m.cls];
        const cat = b.MED_CAT[k.cat];
        return `<div class="hb-med" style="--c:${cat.color}"><h3><a ${link(`meds/${k.cat}/${k.id}`)}>${esc(m.name || k.name)}</a>${k.hint && !m.name ? `<small>${esc(k.hint)}</small>` : ''}</h3>
          <p>${esc(m.why[0])}${proofHTML(b, m.why[1], m.why[2] || src)}</p>
          <div class="hb-drugs" data-drugs="${b.drugsFor(m).join(' ')}"></div></div>`;
      }).join('')}
      ${c.medsNote ? `<p class="${c.meds.length ? 'hb-note' : ''}">${esc(c.medsNote[0])}.${proofHTML(b, c.medsNote[1], c.medsNote[2] || src)}</p>` : ''}
      ${c.meds.length ? '<p class="hb-note">Tap a medication for its use, checks, label and interactions.</p>' : ''}`)}
    ${part('try', `
      <div class="hb-try"><p class="who">${esc(e.who)}</p><b>${esc(e.q)}</b>
        <div class="opts-l">${shuffle([e.right, ...e.wrong]).map((o) => `<button data-a="answer" data-ok="${o === e.right ? 1 : 0}">${esc(o)}</button>`).join('')}</div>
        <p class="why" data-why hidden>${icon('check')}<span>${esc(e.why[0])}.${proofHTML(b, e.why[1], e.why[2] || src)}</span></p>
        <small>An example patient, not a real person.</small></div>`)}
    <section class="hb-ask"><span class="nova-orb"><i></i><i></i><i></i></span><h2>Still have a question?</h2><p>Nova answers from official sources, with pictures.</p>
      <div>${questions.map((q) => `<button data-a="ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}<button class="own" data-a="ask">${icon('chat')}Ask your own question</button></div></section>
    <footer class="hb-foot"><h3>Sources</h3><ul>${c.src.map((k) => b.SOURCES[k]).filter(Boolean).map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>, ${esc(s.by)}</li>`).join('')}</ul>
      <p>Shortened and reworded from these pages. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">About the CC BY 4.0 licence</a></p>
      <p>For learning. It does not replace your orders, your references or your facility's policies.</p>${flagButtonHTML('Something wrong on this page?')}</footer>`;
  applySources(view);
  wireVisuals(view);

  const nova = { title: c.name, urls: c.src.map((k) => b.SOURCES[k]?.url).filter(Boolean).slice(0, 3), suggestions: questions };
  aboutPage(nova);

  // Names of the medications, and pictures: they come from other files, a moment later.
  loadIndex().then((idx) => {
    const by = new Map(idx.drugs.map((d) => [d.id, d]));
    view.querySelectorAll<HTMLElement>('[data-drugs]').forEach((x) => { x.innerHTML = x.dataset.drugs!.split(' ').map((d) => drugPill(d, by.get(d)?.name, by.get(d)?.ha)).join(''); });
  }).catch(() => {});
  loadAtlas().then((pages) => {
    const pic = c.picture && pages.flatMap((p) => p.figures.map((f) => ({ p, f }))).find((x) => x.f.id === c.picture);
    const box = $(view, '[data-picture]');
    if (pic) box.innerHTML = photoHTML(pictureOf(pic.p, pic.f));
    box.classList.remove('soon-pic');
    const how = c.skills.map((s) => pages.find((p) => p.id === s)).filter((p) => !!p);
    if (how.length) $(view, '[data-skills]').innerHTML = `<h3 class="hb-how">See how it's done</h3><div class="hb-skills scroll-x">${how.map((p) => `<a ${link(`skill/${p.id}`)}>${p.figures[0] ? `<img src="atlas/img/${esc(p.figures[0].id)}.webp" alt="" loading="lazy" />` : `<span>${icon('bandage')}</span>`}<b>${esc(p.title)}</b></a>`).join('')}</div>`;
  }).catch(() => {});

  // The chips say which part is on screen.
  const page = $(view, '[data-scroll]');
  const jump = $(view, '.hb-jump');
  /** Where a part starts on screen once the chips are stuck to the top. */
  const under = () => page.getBoundingClientRect().top + jump.offsetHeight;
  const mark = () => {
    const line = under() + 40;
    const now = [...PARTS].reverse().find(([id]) => $(view, `#p-${id}`).getBoundingClientRect().top <= line)?.[0] || 'about';
    jump.querySelectorAll<HTMLElement>('button').forEach((x) => {
      const on = x.dataset.id === now;
      if (on === x.hasAttribute('aria-current')) return;
      if (!on) { x.removeAttribute('aria-current'); return; }
      x.setAttribute('aria-current', 'true');
      jump.scrollTo({ left: x.offsetLeft - jump.clientWidth / 2 + x.offsetWidth / 2, behavior: 'smooth' });
    });
  };
  page.addEventListener('scroll', mark, { passive: true });
  mark();

  const point = (i: string) => {
    view.querySelectorAll('[data-sign], [data-pin]').forEach((x) => x.classList.toggle('lit', (x as HTMLElement).dataset.sign === i || (x as HTMLElement).dataset.pin === i));
  };
  $(view, '.body-fig').addEventListener('click', (ev) => {
    const pin = (ev.target as HTMLElement).closest<HTMLElement>('[data-pin]')?.dataset.pin;
    if (!pin) return;
    point(pin);
    $(view, `[data-sign="${pin}"]`).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  actions(view, {
    sources: () => toggleSources(view),
    jump: (x) => page.scrollTo({ top: page.scrollTop + $(view, `#p-${x.dataset.id}`).getBoundingClientRect().top - under() - 8, behavior: 'smooth' }),
    sign: (x) => point(x.dataset.i!),
    answer: (x) => {
      const box = x.parentElement!;
      if (box.classList.contains('done')) return;
      box.classList.add('done');
      const ok = x.dataset.ok === '1';
      x.classList.add(ok ? 'right' : 'wrong');
      $(box, '[data-ok="1"]').classList.add('right');
      $(view, '[data-why]').hidden = false;
      feedback(ok);
    },
    ask: (x) => void askNova({ ...nova, ask: x.dataset.q }),
    flag: () => openFlag(view, { kind: 'lesson', ref: `disease:${c.id}`, title: `Disease page: ${c.name}` }),
  }, ['answer', 'sign']);
}

/** "Heart failure" inside a sentence. Names that start with a short form stay as they are. */
const low = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^(Parkinson|Alzheimer|Crohn|Cushing|Addison|Graves)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

export const drugPill = (id: string, name?: string, highAlert?: boolean) =>
  `<a class="hb-drug" ${link(`drug/${id}`)}>${esc(name || id.replace(/-/g, ' '))}${highAlert ? `<em title="High-alert medication (ISMP Canada)">${icon('alert')}</em>` : ''}</a>`;
