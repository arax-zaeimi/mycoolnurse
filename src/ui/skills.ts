// Skills & Equipment: the picture atlas as a place to learn. Browse real photos, diagrams and
// videos of procedures, devices and the body (works without the AI), and have any page turned
// into an illustrated guide for your level.
import { go } from './router';
import { el, $, actions } from './dom';
import { esc } from './html';
import { setScene } from '../engine/gfx';
import { loadAtlas, pictureOf, type AtlasPage } from '../net/learn';
import { photoHTML, videosHTML, wireVisuals } from './visuals';
import { openGuide, guideButtonHTML } from './guide';
import { askNova } from './tutor';
import { tutorOn } from '../net/tutor';
import { icon } from './icons';
import { link, loadBook, tile, topBar } from './book';
import { back, open, remember, type PageData } from './nav';
import { aboutPage } from './novaFab';
import { SYSTEM } from '../data/handbook/systems';

const GROUPS: [AtlasPage['group'], string][] = [['skills', 'Skills & equipment'], ['vitals', 'Vital signs'], ['body', 'The body']];

export function skills(start: PageData = {}) {
  go((root) => {
    setScene(null);
    let group = (start.group as AtlasPage['group']) || 'skills', q = String(start.q || '');
    const view = el(`
    <section class="screen hub calm learn skills">
      <h1 class="hb-title">Skills</h1>
      <label class="hb-search">${icon('search')}<input type="search" aria-label="Search skills" placeholder="Chest tube, IV, injection, heart…" value="${esc(q)}" autocomplete="off" /></label>
      <div class="seg">${GROUPS.map(([k, l]) => `<button class="${k === group ? 'on' : ''}" data-a="group" data-g="${k}">${l}</button>`).join('')}</div>
      <div class="sk-list scroll" data-list data-scroll><div class="g-wait"><div class="spin"></div></div></div>
    </section>`);
    root.appendChild(view);
    const list = $(view, '[data-list]');
    let pages: AtlasPage[] = [];
    const draw = () => {
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      const found = pages.filter((p) => {
        if (!words.length) return p.group === group;
        const text = `${p.title} ${p.chapter} ${p.figures.map((f) => f.caption).join(' ')}`.toLowerCase();
        return words.every((w) => text.includes(w));
      });
      const chapters = [...new Set(found.map((p) => p.chapter))];
      view.querySelector('.seg')!.classList.toggle('off', !!words.length);
      list.innerHTML = chapters.map((c) => `<h3 class="sec-h">${esc(c)}</h3><div class="sk-grid">${found.filter((p) => p.chapter === c).sort((a, b) => Number(!a.figures.length) - Number(!b.figures.length)).map((p) => `
        <button class="sk-card" data-a="page" data-id="${esc(p.id)}">${p.figures[0] ? `<img src="atlas/img/${esc(p.figures[0].id)}.webp" alt="" loading="lazy" />` : '<i>📄</i>'}
          <b>${esc(p.title)}</b><small>${[p.figures.length && `${p.figures.length} picture${p.figures.length > 1 ? 's' : ''}`, p.videos.length && `${p.videos.length} video${p.videos.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ') || 'Guide'}</small></button>`).join('')}</div>`).join('')
        || '<div class="empty"><b>Nothing found</b><small>Try another word, or ask Nova from any lesson.</small></div>';
      list.insertAdjacentHTML('beforeend', '<p class="nova-note">Pictures and text: Clinical Procedures for Safer Patient Care, Vital Sign Measurement Across the Lifespan and Concepts of Biology, BCcampus Open Education, CC BY 4.0. Pictures were resized.</p>');
    };
    void loadAtlas().then((p) => { pages = p; draw(); }).catch(() => { list.innerHTML = '<div class="empty"><b>Couldn\'t load the pictures</b><small>Check your connection.</small></div>'; });
    const input = $<HTMLInputElement>(view, 'input');
    input.addEventListener('input', () => { q = input.value.trim(); draw(); remember({ group, q }); });
    actions(view, {
      group: (b) => { group = b.dataset.g as AtlasPage['group']; q = input.value = ''; view.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('on', x === b)); draw(); list.scrollTop = 0; remember({ group, q }); },
      page: (b) => open(`skill/${b.dataset.id}`),
    });
  });
}

export function skillPage(id: string) {
  go((root) => {
    setScene(null);
    const view = el(`<section class="screen hub calm learn skills">${topBar(`<a class="hb-crumb" ${link('skills')}>${icon('bandage')}Skills</a>`)}<div class="sk-page scroll" data-scroll><div class="g-wait"><div class="spin"></div></div></div></section>`);
    root.appendChild(view);
    actions(view, { back: () => back('skills') });
    wireVisuals(view);
    loadAtlas().then((pages) => {
      const p = pages.find((x) => x.id === id);
      if (p) drawSkill(view, p);
      else $(view, '.sk-page').innerHTML = '<div class="empty"><b>This page doesn\'t exist</b><small>Go back and pick a skill from the list.</small></div>';
    }).catch(() => { $(view, '.sk-page').innerHTML = '<div class="empty"><b>Couldn\'t load the pictures</b><small>Check your connection.</small></div>'; });
    return () => aboutPage(null);
  });
}

function drawSkill(view: HTMLElement, p: AtlasPage) {
  // Pictures that belong to a step of the procedure keep the book's own words for that step.
  const seen = new Set<string>();
  const pics = p.figures.map((f) => {
    const step = f.step && !seen.has(f.step) ? f.step : '';
    if (f.step) seen.add(f.step);
    return `<li>${step ? `<p>${esc(step)}</p>` : ''}${photoHTML(pictureOf(p, f))}</li>`;
  }).join('');
  document.title = `${p.title} · MyCoolNurse`;
  $(view, '.sk-page').innerHTML = `
      <h1 class="hb-title">${esc(p.title)}</h1>
      <div data-ai hidden>
        ${guideButtonHTML('Teach me this, step by step', 'An illustrated guide for your level, from official sources')}
        <button class="tool-btn nova" data-a="nova"><span class="nova-orb sm"><i></i><i></i><i></i></span><span><b>Ask Nova about this</b><small>Your own question, answered with pictures</small></span><em>›</em></button>
      </div>
      ${p.videos.length ? `<h3 class="sec-h">Watch it done</h3>${videosHTML(p.videos)}` : ''}
      ${pics ? `<h3 class="sec-h">In pictures</h3><ul class="sk-pics">${pics}</ul>` : ''}
      <div data-used></div>
      <p class="nova-note">From <a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}, ${esc(p.book)} ↗</a>, BCcampus Open Education, CC BY 4.0 (pictures resized). Read the full page before you do a procedure, and follow your hospital's policy.</p>`;
  const nova = { title: p.title, urls: [p.url], suggestions: ['What can go wrong, and how do I spot it?', 'What equipment do I need?', 'What should I document?'] };
  aboutPage(nova);
  // The diseases whose nursing care uses this skill.
  void loadBook().then((b) => {
    const used = b.CONDITIONS.filter((c) => c.skills.includes(p.id));
    if (used.length) $(view, '[data-used]').innerHTML = `<h3 class="sec-h">Used in the care of</h3><div class="hb-rows">${used.map((c) => `<a class="hb-row" ${link(`disease/${c.id}`)}>${tile(SYSTEM[c.sys].icon, SYSTEM[c.sys].color)}<span><b>${esc(c.name)}</b></span>${icon('right')}</a>`).join('')}</div>`;
  }).catch(() => {});
  void tutorOn().then((on) => { $(view, '[data-ai]').hidden = !on; });
  actions(view, {
    guide: () => openGuide({ kind: 'skill', page: p.id }, p.title),
    nova: () => askNova(nova),
  });
}
