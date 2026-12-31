// Every page of the app and its address. Screens that few people open load on first use.
import { ui } from './router';
import * as nav from './nav';
import { sfx } from '../core/fx';
import { home } from './home';
import { diseases, disease } from './diseases';
import { medsHome, medCategory, medList, MED_LISTS } from './meds';
import { drug, live, checker } from './library';
import { skills, skillPage } from './skills';
import { practice, units, smash } from './practice';
import { standards, nclex } from './learn';
import { academy, track } from './academy';
import type { Focus } from '../net/sim';

const text = (v: unknown) => (typeof v === 'string' ? v : undefined);

export function show(path: string, data: nav.PageData) {
  const [page, id = '', sub = ''] = path.split('/');
  switch (page) {
    case 'diseases': return diseases(id, text(data.q));
    case 'disease': return disease(id);
    case 'meds': return !id ? medsHome(text(data.q)) : id in MED_LISTS || id === 'unit' ? medList(id, sub, text(data.q)) : medCategory(id, sub);
    case 'drug': return drug(id, () => nav.back('meds'));
    case 'live': return live(path.slice(5), () => nav.back('meds'));
    case 'check': return checker(() => nav.back('meds'), id, sub);
    case 'skills': return skills(data);
    case 'skill': return skillPage(id);
    case 'practice': return practice();
    case 'units': return units((text(data.focus) as Focus) || 'clinical');
    case 'join': return void import('./coop').then((m) => m.coop(() => nav.back('practice'), id.toUpperCase()));
    case 'smash': return smash();
    case 'academy': return id ? track(id, () => nav.back('academy')) : academy(() => nav.back('practice'));
    case 'standards': return standards(() => nav.back('practice'), text(data.j));
    case 'nclex': return nclex(() => nav.back('practice'));
    default: return home(text(data.q));
  }
}

/** Links between pages (book.ts `link`), anywhere in the app. */
export function wireLinks() {
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-go]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    sfx.tap();
    const path = nav.pathOf(a.getAttribute('href')!);
    // Tapping the tab you are on goes to the top of its first page.
    if (a.dataset.tab && path === nav.pathOf(location.hash)) { ui.querySelector('[data-scroll]')?.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    nav.open(path);
  });
}
