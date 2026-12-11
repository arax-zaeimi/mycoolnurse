import * as THREE from 'three';

export interface SceneCtl {
  scene: THREE.Scene;
  camera: THREE.Camera;
  update(dt: number, t: number): void;
  resize(w: number, h: number): void;
  onTap?(ndc: THREE.Vector2): void;
  dispose?(): void;
  /** Realistic scenes render with filmic tone mapping; the cartoon scenes don't. */
  realistic?: { exposure: number };
}

const canvas = document.getElementById('gl') as HTMLCanvasElement;

export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(0x000000, 0);

// 4-step cel shading ramp: the "logo character" look.
const ramp = new Uint8Array([70, 150, 215, 255]);
const gradientMap = new THREE.DataTexture(ramp, ramp.length, 1, THREE.RedFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.generateMipmaps = false;
gradientMap.needsUpdate = true;

const toonCache = new Map<string, THREE.MeshToonMaterial>();
export function toon(color: number | string, opts?: THREE.MeshToonMaterialParameters): THREE.MeshToonMaterial {
  if (opts) return new THREE.MeshToonMaterial({ color, gradientMap, ...opts });
  const key = String(color);
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap });
    toonCache.set(key, m);
  }
  return m;
}

const outlineCache = new Map<number, THREE.ShaderMaterial>();
function outlineMat(thick: number) {
  let m = outlineCache.get(thick);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { thick: { value: thick }, color: { value: new THREE.Color(0x1b1446) } },
      vertexShader: 'uniform float thick; void main(){ vec3 p = position + normal * thick; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor = vec4(color, 1.0); }',
      side: THREE.BackSide,
    });
    outlineCache.set(thick, m);
  }
  return m;
}

/** Inverted-hull outline: bold ink line around a mesh. */
function addOutline<T extends THREE.Mesh>(mesh: T, thick = 0.03): T {
  const o = new THREE.Mesh(mesh.geometry, outlineMat(thick));
  o.castShadow = false;
  o.raycast = () => {};
  mesh.add(o);
  return mesh;
}

export function mesh(geo: THREE.BufferGeometry, color: number | string, outline = 0, shadow = true) {
  const m = new THREE.Mesh(geo, toon(color));
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  if (outline) addOutline(m, outline);
  return m;
}

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export const glowTexture = canvasTexture(128, 128, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});

function shapeTex(draw: (ctx: CanvasRenderingContext2D) => void) {
  return canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    draw(ctx);
  });
}

export const particleTex = {
  plus: shapeTex((c) => { c.fillRect(24, 8, 16, 48); c.fillRect(8, 24, 48, 16); }),
  heart: shapeTex((c) => {
    c.beginPath();
    c.moveTo(32, 56);
    c.bezierCurveTo(4, 36, 4, 10, 20, 10);
    c.bezierCurveTo(28, 10, 32, 18, 32, 20);
    c.bezierCurveTo(32, 18, 36, 10, 44, 10);
    c.bezierCurveTo(60, 10, 60, 36, 32, 56);
    c.fill();
  }),
  star: shapeTex((c) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 11 : 28;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    c.fill();
  }),
  puff: shapeTex((c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }),
};

// ── Render loop & scene switching ──
let current: SceneCtl | null = null;
export const tickers = new Set<(dt: number) => void>();

export function setScene(ctl: SceneCtl | null) {
  if (current === ctl) return;
  current?.dispose?.();
  current = ctl;
  renderer.toneMapping = ctl?.realistic ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  renderer.toneMappingExposure = ctl?.realistic?.exposure ?? 1;
  canvas.style.opacity = ctl ? '1' : '0';
  if (ctl) resize();
}

function resize() {
  const stage = canvas.parentElement!;
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h, false);
  current?.resize(w, h);
}
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(canvas.parentElement!);

let last = performance.now();
let time = 0;
function loop(now: number) {
  requestAnimationFrame(loop);
  const dt = Math.min(Math.max(0, (now - last) / 1000), 0.05);
  last = now;
  time += dt;
  tickers.forEach((f) => f(dt));
  if (current) {
    current.update(dt, time);
    renderer.render(current.scene, current.camera);
  }
}
requestAnimationFrame(loop);

canvas.addEventListener('pointerdown', (e) => {
  if (!current?.onTap) return;
  const r = canvas.getBoundingClientRect();
  current.onTap(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1));
});

export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
}
