// The realistic look: physically based materials, procedural surface textures, and optional
// art files that replace them. Drop files into src/assets/real/ (see docs/ASSETS.md):
//   textures/<name>.jpg|png|webp  e.g. floor.jpg replaces the procedural vinyl floor
//   models/<name>.glb             e.g. bed.glb replaces the procedural hospital bed
// Vite only bundles the files that exist, so nothing has to be registered anywhere.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

const TEX_FILES = import.meta.glob('../../assets/real/textures/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const MODEL_FILES = import.meta.glob('../../assets/real/models/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const baseName = (path: string) => path.split('/').pop()!.replace(/\.[^.]+$/, '');
const texUrl = new Map(Object.entries(TEX_FILES).map(([k, v]) => [baseName(k), v]));
const modelUrl = new Map(Object.entries(MODEL_FILES).map(([k, v]) => [baseName(k), v]));

export const hasArt = (name: string) => texUrl.has(name);
export const hasModel = (name: string) => modelUrl.has(name);

const loader = new THREE.TextureLoader();

/** An art file if there is one, else the procedural texture. Repeats are in metres. */
export function surface(name: string, fallback: () => THREE.Texture, repeat?: [number, number]): THREE.Texture {
  const url = texUrl.get(name);
  const t = url ? loader.load(url) : fallback();
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** A plain image from the art folder (e.g. a patient portrait), or null. */
export const artUrl = (name: string) => texUrl.get(name) ?? null;

const gltf = new GLTFLoader();
const modelCache = new Map<string, Promise<GLTF>>();

/**
 * Load models/<name>.glb when it exists. The model is scaled so its height (or, with fit 'length',
 * its front-to-back length) is `size` metres, stood on the floor and centred, so any exported
 * scale works. Models face +Z (toward the viewer) with Y up; a bed's or patient's head is at -Z.
 */
export async function model(name: string, size: number, fit: 'height' | 'length' = 'height'): Promise<{ root: THREE.Object3D; gltf: GLTF } | null> {
  const url = modelUrl.get(name);
  if (!url) return null;
  let p = modelCache.get(name);
  if (!p) { p = gltf.loadAsync(url); modelCache.set(name, p); }
  try {
    const g = await p;
    const root = g.scene.clone(true);
    const box = new THREE.Box3().setFromObject(root);
    const dims = box.getSize(new THREE.Vector3());
    const along = fit === 'length' ? dims.z : dims.y;
    const k = along > 0 ? size / along : 1;
    root.scale.setScalar(k);
    const c = box.getCenter(new THREE.Vector3());
    root.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    const wrap = new THREE.Group();
    wrap.add(root);
    wrap.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return { root: wrap, gltf: g };
  } catch (e) {
    console.warn(`models/${name}.glb could not be loaded; using the built-in one`, e);
    return null;
  }
}

// ── Materials ──
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function pbr(color: number | string, roughness = 0.6, metalness = 0, extra?: THREE.MeshStandardMaterialParameters) {
  const key = `${color}|${roughness}|${metalness}`;
  if (!extra) {
    const m = matCache.get(key);
    if (m) return m;
  }
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  if (!extra) matCache.set(key, m);
  return m;
}

export const M = {
  wallPaint: () => pbr(0xe9ebe6, 0.92),
  plastic: () => pbr(0xf1f2ee, 0.45),
  plasticGrey: () => pbr(0xc9ccd0, 0.5),
  darkPlastic: () => pbr(0x2b2f36, 0.5),
  steel: () => pbr(0xc7ccd2, 0.28, 0.9),
  chrome: () => pbr(0xe6e9ed, 0.12, 1),
  rubber: () => pbr(0x1d1f22, 0.85),
  mattress: () => pbr(0x2d5d8a, 0.7),
  linen: () => pbr(0xf4f5f2, 0.95),
  blanket: () => pbr(0xd9e4ec, 0.95),
  screen: () => pbr(0x05080b, 0.25, 0, { emissive: 0x000000 }),
  glass: () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.35 }),
  bagFluid: (c: string) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, transmission: 0.6, transparent: true, opacity: 0.75 }),
};

// ── Procedural textures (used until art files are dropped in) ──
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  return new THREE.CanvasTexture(c);
}

/** Seeded random so the textures look the same on every visit. */
function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

/** Speckled sheet vinyl, the classic hospital floor. One tile = 1 m. */
export const vinylTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#c9cdc6';
  g.fillRect(0, 0, w, h);
  const r = rng(11);
  const cols = ['#b7bbb3', '#d9dcd5', '#a9ada6', '#e5e7e1', '#9ea7a0'];
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = cols[i % cols.length];
    g.globalAlpha = 0.35 + r() * 0.5;
    const s = 1 + r() * 2.5;
    g.fillRect(r() * w, r() * h, s, s);
  }
  g.globalAlpha = 0.06;
  for (let i = 0; i < 40; i++) {
    g.fillStyle = r() > 0.5 ? '#ffffff' : '#000000';
    g.beginPath();
    g.ellipse(r() * w, r() * h, 40 + r() * 120, 20 + r() * 60, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
});

/** Lay-in ceiling tiles, 0.6 m. */
export const ceilingTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f2f2ee';
  g.fillRect(0, 0, w, h);
  const r = rng(5);
  g.fillStyle = '#d8d8d2';
  for (let i = 0; i < 1500; i++) g.fillRect(r() * w, r() * h, 1.5, 1.5);
  g.strokeStyle = '#cfd1cc';
  g.lineWidth = 6;
  g.strokeRect(0, 0, w, h);
});

/** Painted drywall with a faint roller texture. */
export const wallTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e8eae4';
  g.fillRect(0, 0, w, h);
  const r = rng(3);
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.25)' : 'rgba(0,0,0,.04)';
    g.fillRect(r() * w, r() * h, 2, 2);
  }
});

/** Privacy curtain: a woven pastel check with a mesh band at the top. */
export const curtainTex = () => canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#9fc6c9';
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.35;
  for (let x = 0; x < w; x += 32) { g.fillStyle = '#d7ece6'; g.fillRect(x, 0, 12, h); }
  for (let y = 0; y < h; y += 32) { g.fillStyle = '#6d9fa6'; g.fillRect(0, y, w, 6); }
  g.globalAlpha = 1;
  // top mesh band
  g.fillStyle = '#f4f6f3';
  g.fillRect(0, 0, w, 70);
  g.strokeStyle = 'rgba(0,0,0,.18)';
  for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 70); g.stroke(); }
});

/** Light wood laminate for the station, cabinets and tables. */
export const woodTex = () => canvasTex(512, 256, (g, w, h) => {
  const r = rng(9);
  g.fillStyle = '#c69f73';
  g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    g.fillStyle = `rgba(90,55,25,${0.04 + 0.08 * Math.abs(Math.sin(y * 0.21 + Math.sin(y * 0.05) * 3))})`;
    g.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = 'rgba(80,50,20,.1)';
    g.fillRect(r() * w, r() * h, 30 + r() * 120, 1);
  }
});

/** The view out of the window at night: a city with lit windows. */
export const nightTex = () => canvasTex(1024, 512, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#060a1c');
  sky.addColorStop(1, '#1b2342');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const r = rng(21);
  for (let x = 0; x < w;) {
    const bw = 40 + r() * 90;
    const bh = 120 + r() * 280;
    g.fillStyle = `rgb(${12 + r() * 10},${16 + r() * 10},${30 + r() * 15})`;
    g.fillRect(x, h - bh, bw, bh);
    for (let yy = h - bh + 10; yy < h - 8; yy += 14) {
      for (let xx = x + 6; xx < x + bw - 8; xx += 12) {
        if (r() < 0.32) { g.fillStyle = r() < 0.8 ? '#ffd98a' : '#bfe3ff'; g.globalAlpha = 0.5 + r() * 0.5; g.fillRect(xx, yy, 6, 8); g.globalAlpha = 1; }
      }
    }
    x += bw + 4;
  }
});

/** A flat label (drug name, bed sign): white card with dark text. */
export function labelTex(lines: string[], opts: { w?: number; h?: number; bg?: string; fg?: string; accent?: string } = {}) {
  const { w = 512, h = 256, bg = '#ffffff', fg = '#14202b', accent } = opts;
  const t = canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (accent) { g.fillStyle = accent; g.fillRect(0, 0, w, h * 0.16); }
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((ln, i) => {
      const size = i === 0 ? h * 0.22 : h * 0.13;
      g.font = `${i === 0 ? 700 : 500} ${size}px system-ui, sans-serif`;
      const y = h * (accent ? 0.2 : 0) + ((i + 0.6) * (h * (accent ? 0.8 : 1))) / (n + 0.3);
      g.fillText(ln, w / 2, y, w * 0.92);
    });
  });
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
