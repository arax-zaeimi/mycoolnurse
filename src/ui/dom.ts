import { sfx } from '../core/fx';

export function el<T extends HTMLElement = HTMLElement>(html: string): T {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
}

export function $<T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T {
  return root.querySelector(sel) as T;
}

/** Delegated click handling via data-a="action" attributes. */
export function actions(root: HTMLElement, handlers: Record<string, (target: HTMLElement) => void>, quiet: string[] = []) {
  root.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-a]');
    if (!t || !root.contains(t) || t.hasAttribute('disabled')) return;
    const f = handlers[t.dataset.a!];
    if (f) {
      if (!quiet.includes(t.dataset.a!)) sfx.tap();
      f(t);
    }
  });
}

export function shuffle<T>(a: T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function countUp(node: HTMLElement, to: number, ms = 900, from = 0) {
  const t0 = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    node.textContent = Math.round(from + (to - from) * e).toLocaleString();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function confetti(host: HTMLElement, n = 60) {
  const colors = ['#ff5d8f', '#2ee6c5', '#ffd23f', '#8f7bff', '#4cc9ff', '#ffffff'];
  const layer = el('<div class="confetti"></div>');
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = `${Math.random() * 0.6}s`;
    p.style.animationDuration = `${1.6 + Math.random() * 1.4}s`;
    p.style.setProperty('--dx', `${(Math.random() - 0.5) * 160}px`);
    p.style.setProperty('--rot', `${Math.random() * 720}deg`);
    if (i % 3 === 0) p.style.borderRadius = '50%';
    layer.appendChild(p);
  }
  host.appendChild(layer);
  setTimeout(() => layer.remove(), 3600);
}
