import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './styles/game.css';
import './styles/learn.css';
import './styles/academy.css';
import './styles/sim.css';
import './styles/ward.css';
import { sfx } from './core/fx';
import { home } from './ui/screens';
import { completeSignIn } from './net/api';
import { startSync } from './net/sync';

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
]).finally(() => home());
