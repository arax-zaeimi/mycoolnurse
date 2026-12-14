// Screen shapes. Wide screens (a laptop, a tablet or a phone held sideways) put the case
// panel on the right so the 3D unit gets the rest; tall screens keep it along the bottom.
// The same query is in src/styles/big.css: keep the two in step.
export const SIDE_QUERY = '(min-width: 1000px), (orientation: landscape) and (min-width: 640px)';
const side = matchMedia(SIDE_QUERY);
export const sideMode = () => side.matches;

/** Calls f when the screen turns or resizes. Returns a function that stops it. */
export function onLayout(f: () => void): () => void {
  let raf = 0;
  const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(f); };
  window.addEventListener('resize', run);
  side.addEventListener('change', run);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', run); side.removeEventListener('change', run); };
}
