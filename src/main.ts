import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './style.css';
import './learn.css';
import './academy.css';
import { sfx } from './core/fx';
import { home } from './ui/screens';

// Unlock WebAudio on the first touch (mobile browsers require a gesture).
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });

// Block pinch / double-tap zoom on iOS for a native-app feel.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// Make sure Fredoka is ready before canvas textures (unit signs) draw with it.
const fontLoads = ['400', '600', '700'].map((w) => document.fonts.load(`${w} 32px Fredoka`).catch(() => []));
Promise.race([Promise.all(fontLoads), new Promise((r) => setTimeout(r, 1500))]).finally(() => home());
