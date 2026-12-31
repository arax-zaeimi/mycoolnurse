// Leaving a case by accident loses it: the ← button, the phone's back gesture and the
// browser's back button all ask first, while there is something to lose.
import { el, actions } from './dom';

// How the guard shares the browser's history with the app's own pages (nav.ts).
let active = 0;
let ownPop = false;
let afterPop: (() => void) | undefined;
/** Whether a case is guarding its exit now: the back gesture is its business, not the page history's. */
export const guarded = () => active > 0;
/** Goes one entry back without that counting as the nurse pressing back, then runs `then`. */
export function popQuietly(then?: () => void) {
  if (then) afterPop = then;
  if (ownPop) return; // already on its way
  ownPop = true;
  history.back();
}
/** Whether the "back" that just happened was popQuietly. nav.ts asks once per popstate event. */
export function wasQuietPop() {
  if (!ownPop) return false;
  ownPop = false;
  const f = afterPop;
  afterPop = undefined;
  f?.();
  return true;
}

export interface ExitGuard {
  /** The ← button: asks, then leaves. Leaves at once when there's nothing to lose. */
  ask(): void;
  /** Stops guarding (the screen is closing). */
  dispose(): void;
}

/**
 * `hasProgress`: whether leaving now would lose something. `what` names it in the question
 * ("this shift", "this case").
 */
export function guardExit(host: HTMLElement, o: { hasProgress: () => boolean; onExit: () => void; what: string; lose: string }): ExitGuard {
  let open: HTMLElement | null = null;
  let left = false;
  let disposed = false;
  active++;
  // An extra history entry: the back gesture pops it, and we ask instead of leaving the app.
  const marker = { mcnGuard: Math.random() };
  history.pushState(marker, '');
  let pushed = true;

  function leave() {
    if (left) return;
    left = true;
    close();
    o.onExit();
  }

  function close() { open?.remove(); open = null; }

  function ask() {
    if (!o.hasProgress()) return leave();
    if (open) return;
    open = el(`
    <div class="overlay open exit-ov" role="dialog" aria-modal="true">
      <div class="card pop">
        <div class="intro-badge" style="--c:#ff8a5c">🚪</div>
        <h2>Leave ${o.what}?</h2>
        <p class="lead">${o.lose}</p>
        <button class="btn big teal wide" data-a="stay">Keep playing</button>
        <button class="btn coral wide" data-a="leave">Leave ${o.what}</button>
      </div>
    </div>`);
    host.appendChild(open);
    actions(open, { stay: close, leave });
    (open.querySelector('[data-a="stay"]') as HTMLElement).focus();
  }

  const onPop = () => {
    if (left) return;
    pushed = false;
    if (!o.hasProgress()) return leave();
    // Back again: stay, and ask. (Back once more from the question leaves the app's page as usual.)
    history.pushState(marker, '');
    pushed = true;
    if (open) close(); else ask();
  };
  const onUnload = (e: BeforeUnloadEvent) => { if (!left && o.hasProgress()) { e.preventDefault(); e.returnValue = ''; } };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) close(); };
  window.addEventListener('popstate', onPop);
  window.addEventListener('beforeunload', onUnload);
  window.addEventListener('keydown', onKey);

  return {
    ask,
    dispose() {
      if (disposed) return;
      disposed = true;
      active--;
      left = true;
      close();
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('keydown', onKey);
      // Take our history entry back off, so the next back press does what it normally would.
      if (pushed && history.state?.mcnGuard === marker.mcnGuard) popQuietly();
    },
  };
}
