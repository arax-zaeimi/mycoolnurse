export const ui = document.getElementById('ui')!;

type Render = (root: HTMLElement) => void | (() => void);
let cleanup: (() => void) | null = null;

export function go(render: Render) {
  cleanup?.();
  cleanup = null;
  ui.replaceChildren();
  const r = render(ui);
  if (typeof r === 'function') cleanup = r;
}
