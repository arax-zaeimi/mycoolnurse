// The five places of the app, always in the same spot: at the bottom on a phone, on the left on a
// wide screen. Hidden during a case, a game or a lesson (handbook.css shows it on .hub screens).
import { el } from './dom';
import { icon, type IconName } from './icons';
import { link } from './book';
import { onPage } from './nav';

const TABS: [path: string, name: string, icon: IconName, pages: string[]][] = [
  ['home', 'Home', 'home', ['home']],
  ['diseases', 'Diseases', 'book', ['diseases', 'disease']],
  ['meds', 'Meds', 'pill', ['meds', 'drug', 'check', 'live']],
  ['skills', 'Skills', 'bandage', ['skills', 'skill']],
  ['practice', 'Practice', 'play', ['practice', 'units', 'academy', 'standards', 'nclex', 'smash', 'join']],
];

export function mountTabs(host: HTMLElement) {
  const bar = el(`<nav class="tabs-bar" aria-label="Main">${TABS.map(([p, name, i]) => `<a ${link(p)} data-tab="${p}">${icon(i)}<span>${name}</span></a>`).join('')}</nav>`);
  host.appendChild(bar);
  onPage((path) => {
    const page = path.split('/')[0];
    TABS.forEach(([p, , , pages]) => {
      const a = bar.querySelector(`[data-tab="${p}"]`)!;
      if (pages.includes(page)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  });
}
