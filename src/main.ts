import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './styles/game.css';
import './styles/learn.css';
import './styles/academy.css';
import './styles/sim.css';
import './styles/ward.css';
import './styles/coop.css';
import './styles/lesson.css';
import './styles/med.css';
import './styles/big.css'; // tablets, laptops, phones held sideways
import './styles/handbook.css'; // last: the calm look of everything to read
import { sfx } from './core/fx';
import * as nav from './ui/nav';
import { show, wireLinks } from './ui/routes';
import { mountTabs } from './ui/tabs';
import { completeSignIn } from './net/api';
import { startSync } from './net/sync';
import { ensureMeds } from './net/meds';
import { mountNovaFab } from './ui/novaFab';
import { watchErrors, reportLoad } from './net/status';

watchErrors();

// Unlock WebAudio on the first touch (mobile browsers require a gesture).
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });

// Block pinch / double-tap zoom on iOS for a native-app feel.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// Make sure Fredoka is ready before canvas textures (unit signs) draw with it.
const fontLoads = ['400', '600', '700'].map((w) => document.fonts.load(`${w} 32px Fredoka`).catch(() => []));
// Finish a sign-in redirect if there is one, and pull a signed-in nurse's progress, before
// the first screen (never waiting more than 2.5 s; guests and offline play start at once).
const signedIn = completeSignIn().catch(() => false).then(() => startSync()).catch(() => {});
Promise.all([
  Promise.race([Promise.all(fontLoads), new Promise((r) => setTimeout(r, 1500))]),
  Promise.race([signedIn, new Promise((r) => setTimeout(r, 2500))]),
  // The Med Squad's cards: the built-in ones are there if the server is slow.
  Promise.race([ensureMeds(), new Promise((r) => setTimeout(r, 2500))]),
]).finally(() => {
  // An invite link (#join=CODE) opens the co-op screen with the code filled in.
  // An invite opened before signing in comes back from sessionStorage.
  const code = /^#join=([A-Za-z0-9]{4,8})$/.exec(location.hash)?.[1] || sessionStorage.getItem('mcn.join');
  sessionStorage.removeItem('mcn.join');
  if (code) history.replaceState(null, '', `${location.pathname}${location.search}#join/${code}`);
  wireLinks();
  nav.start(show);
  mountTabs(document.getElementById('stage')!);
  mountNovaFab();
  requestAnimationFrame(() => reportLoad());
});
