// A small "Ask Nova" button that stays on screen, so a nurse can ask a question at any moment,
// not only from a lesson or a drug page. It hides itself while a live case, a card, a guide or
// Nova's own sheet is open (see .nova-fab in med.css). The home screen has its own Ask Nova tile.
import { tutorOn } from '../net/tutor';
import { askNova } from './tutor';

/** Nova's sheet with no lesson behind it: the question is the nurse's own, and Nova finds the official pages. */
export const askAnything = () => askNova({
  title: 'Any nursing question',
  suggestions: ['What do I check before giving heparin?', 'How does a loop diuretic work?', 'How do I read a 12-lead ECG?'],
});

let mounted = false;

export function mountNovaFab() {
  if (mounted) return;
  void tutorOn().then((on) => {
    if (!on || mounted) return;
    mounted = true;
    const b = document.createElement('button');
    b.className = 'nova-fab';
    b.type = 'button';
    b.setAttribute('aria-label', 'Ask Nova a question');
    b.innerHTML = '<span class="nova-orb sm"><i></i><i></i><i></i></span><b>Ask Nova</b>';
    b.addEventListener('click', askAnything);
    document.body.appendChild(b);
  });
}
