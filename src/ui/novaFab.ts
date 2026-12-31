// The Ask Nova button: always in the same corner, and it knows the page it is on. It hides itself
// during a live case and under a card, a guide or Nova's own sheet (see .nova-fab in med.css).
import { tutorOn } from '../net/tutor';
import { askNova, type NovaContext } from './tutor';

/** With no page behind it, the question is the nurse's own and Nova finds the official pages. */
const ANYTHING: NovaContext = {
  title: 'Any nursing question',
  suggestions: ['What do I check before giving heparin?', 'How does a loop diuretic work?', 'How do I read a 12-lead ECG?'],
};

let page: NovaContext | null = null;
/** Tells Nova what the nurse is reading. A page takes it back (null) when it closes. */
export const aboutPage = (ctx: NovaContext | null) => { page = ctx; };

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
    b.addEventListener('click', () => void askNova(page || ANYTHING));
    document.body.appendChild(b);
  });
}
