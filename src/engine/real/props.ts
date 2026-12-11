// Hospital equipment and people, built procedurally to real-world sizes (metres).
// Each builder is the fallback for a model file of the same name in src/assets/real/models/.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M, pbr, surface, curtainTex, woodTex, labelTex } from './look';

export function part(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent?.add(m);
  return m;
}
const rbox = (w: number, h: number, d: number, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
const cyl = (r: number, h: number, seg = 16) => new THREE.CylinderGeometry(r, r, h, seg);

/** A canvas a prop draws on every frame (monitor, pump, cabinet screens). */
export interface Screen { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mesh: THREE.Mesh }
function screen(w: number, h: number, pw: number, ph: number): Screen {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  return { canvas, ctx, tex, mesh };
}

// ─────────────── Bed ───────────────
/** ICU-style bed, head toward -z. 2.15 m long, 1.0 m wide, mattress top at 0.72 m. */
export function makeBed() {
  const g = new THREE.Group();
  const frame = pbr(0x8d939b, 0.45, 0.6);
  const panel = pbr(0xe8eaec, 0.4);
  const trim = pbr(0x5d6873, 0.5);
  part(new THREE.BoxGeometry(0.86, 0.12, 1.9), frame, 0, 0.24, 0, g);
  for (const x of [-0.36, 0.36]) for (const z of [-0.85, 0.85]) {
    part(cyl(0.035, 0.18), frame, x, 0.15, z, g);
    const wheel = part(cyl(0.055, 0.04), M.rubber(), x, 0.055, z, g);
    wheel.rotation.z = Math.PI / 2;
  }
  part(new THREE.BoxGeometry(0.9, 0.06, 2.0), frame, 0, 0.5, 0, g);
  part(new THREE.BoxGeometry(0.2, 0.22, 1.2), trim, 0, 0.36, 0, g); // lift column cover
  const mattress = part(rbox(0.88, 0.16, 1.98, 0.06), M.mattress(), 0, 0.61, 0, g);
  mattress.name = 'mattress';
  part(rbox(0.9, 0.03, 1.96, 0.015), M.linen(), 0, 0.69, 0, g); // fitted sheet
  // Headboard and footboard
  part(rbox(0.98, 0.5, 0.05, 0.03), panel, 0, 0.85, -1.05, g);
  part(rbox(0.98, 0.06, 0.06, 0.03), trim, 0, 1.12, -1.05, g);
  const foot = part(rbox(0.98, 0.42, 0.05, 0.03), panel, 0, 0.78, 1.05, g);
  part(rbox(0.98, 0.06, 0.06, 0.03), trim, 0, 1.0, 1.05, g);
  // Split side rails (head pair up, foot pair down)
  for (const s of [-1, 1]) {
    const rail = part(rbox(0.04, 0.3, 0.75, 0.02), panel, s * 0.49, 0.86, -0.5, g);
    rail.add(part(new THREE.BoxGeometry(0.012, 0.09, 0.2), pbr(0x2f6fb0, 0.4), s * 0.022, 0.02, 0.05));
    part(rbox(0.04, 0.22, 0.7, 0.02), panel, s * 0.49, 0.62, 0.45, g);
  }
  // The chart on the footboard: a clipboard you can tap.
  const chart = part(new THREE.BoxGeometry(0.24, 0.32, 0.012), pbr(0x7b5a3a, 0.6), 0, 0.86, 1.09, g);
  part(new THREE.PlaneGeometry(0.21, 0.27), new THREE.MeshStandardMaterial({ map: labelTex(['CHART', 'Notes · Labs'], { w: 256, h: 320, accent: '#2f6fb0' }), roughness: 0.9 }), 0, -0.01, 0.007, chart);
  part(new THREE.BoxGeometry(0.08, 0.03, 0.02), M.steel(), 0, 0.15, 0.01, chart);
  void foot;
  return { root: g, chart };
}

// ─────────────── Patient ───────────────
const SKIN = ['#f1c7a8', '#e0ac87', '#c68b62', '#a26a45', '#7a4a2c', '#5a3520'];
const HAIR = ['#2a1c14', '#4a3224', '#7d7d7d', '#cfcfcf', '#1b1410', '#6b4a2e'];

/** A patient lying on their back under a blanket, head toward -z, for a bed whose mattress top is at 0.72 m. */
export function makePatient(seed: number) {
  const g = new THREE.Group();
  const skin = pbr(SKIN[seed % SKIN.length], 0.62);
  const hair = pbr(HAIR[(seed * 7) % HAIR.length], 0.85);
  const gown = new THREE.MeshStandardMaterial({ map: surface('gown', gownTex, [3, 3]), roughness: 0.95 });
  const top = 0.72;
  // Pillow and head
  part(rbox(0.6, 0.12, 0.36, 0.06), M.linen(), 0, top + 0.06, -0.78, g);
  const head = new THREE.Group();
  head.position.set(0, top + 0.2, -0.76);
  head.rotation.x = -1.25;
  g.add(head);
  const skull = part(new THREE.SphereGeometry(0.1, 32, 24), skin, 0, 0, 0, head);
  skull.scale.set(0.95, 1.18, 1.05);
  part(new THREE.SphereGeometry(0.03, 16, 12), skin, 0, -0.01, 0.105, head).scale.set(0.7, 1, 0.9); // nose
  for (const s of [-1, 1]) {
    part(new THREE.SphereGeometry(0.022, 12, 10), skin, s * 0.095, 0.0, 0, head).scale.set(0.5, 1.2, 0.9); // ears
    const lid = part(new THREE.SphereGeometry(0.016, 12, 8), pbr(0x3a2a22, 0.7), s * 0.036, 0.035, 0.092, head);
    lid.scale.set(1.3, 0.25, 0.5); // closed eyes
  }
  const hairCap = part(new THREE.SphereGeometry(0.105, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.012, -0.012, head);
  hairCap.scale.set(0.98, 1.2, 1.06);
  hairCap.rotation.x = -0.35;
  part(cyl(0.05, 0.1), skin, 0, -0.14, -0.02, head); // neck
  // Shoulders in a gown, then the blanket over the body and feet
  const shoulders = part(new THREE.CapsuleGeometry(0.11, 0.34, 6, 16), gown, 0, top + 0.1, -0.5, g);
  shoulders.rotation.z = Math.PI / 2;
  part(rbox(0.56, 0.2, 1.3, 0.09), M.blanket(), 0, top + 0.1, 0.18, g);
  for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.075, 16, 12), M.blanket(), s * 0.1, top + 0.17, 0.78, g).scale.set(0.8, 1, 1.2);
  part(rbox(0.86, 0.04, 1.25, 0.02), M.blanket(), 0, top + 0.02, 0.25, g); // the part tucked over the edges
  // Arms on top of the blanket; the right wrist wears the ID band.
  let band: THREE.Mesh | null = null;
  for (const s of [-1, 1]) {
    const upper = part(new THREE.CapsuleGeometry(0.045, 0.26, 6, 12), gown, s * 0.27, top + 0.15, -0.33, g);
    upper.rotation.x = Math.PI / 2;
    const fore = part(new THREE.CapsuleGeometry(0.038, 0.24, 6, 12), skin, s * 0.25, top + 0.22, -0.05, g);
    fore.rotation.x = Math.PI / 2;
    const hand = part(new THREE.SphereGeometry(0.045, 16, 12), skin, s * 0.24, top + 0.22, 0.13, g);
    hand.scale.set(0.8, 0.55, 1.3);
    if (s === 1) {
      band = part(new THREE.TorusGeometry(0.044, 0.012, 8, 24), pbr(0xf7f7f5, 0.5), s * 0.25, top + 0.22, 0.06, g);
      band.scale.set(1, 0.85, 1);
    }
  }
  return { root: g, band: band!, body: shoulders };
}

const gownTex = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#bcd3e6';
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#5d86ad';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    x.beginPath();
    x.arc(16 + i * 32 + (j % 2) * 16, 16 + j * 32, 4, 0, Math.PI * 2);
    x.fill();
  }
  return new THREE.CanvasTexture(c);
};

// ─────────────── Monitor ───────────────
/** Wall-arm patient monitor with a live screen (drawn by the scene). */
export function makeMonitor() {
  const g = new THREE.Group();
  const housing = part(rbox(0.46, 0.36, 0.08, 0.025), pbr(0x3a3f47, 0.45), 0, 0, 0, g);
  const scr = screen(640, 480, 0.4, 0.3);
  scr.mesh.position.set(0, 0.005, 0.0405);
  housing.add(scr.mesh);
  part(rbox(0.46, 0.035, 0.07, 0.01), pbr(0x272b31, 0.5), 0, -0.2, 0.005, g); // control strip
  part(new THREE.SphereGeometry(0.012, 10, 8), pbr(0xff3b3b, 0.3, 0, { emissive: 0x000000 }), 0.19, 0.155, 0.045, g).name = 'alarmLed';
  // arm to the wall behind
  part(new THREE.BoxGeometry(0.08, 0.08, 0.06), M.darkPlastic(), 0, 0, -0.07, g);
  const arm = part(cyl(0.022, 0.42), M.steel(), 0, 0, -0.3, g);
  arm.rotation.x = Math.PI / 2;
  part(new THREE.BoxGeometry(0.12, 0.2, 0.04), M.darkPlastic(), 0, 0, -0.52, g);
  return { root: g, screen: scr, led: g.getObjectByName('alarmLed') as THREE.Mesh };
}

// ─────────────── IV pole, pump and bag ───────────────
export function makeIVPole() {
  const g = new THREE.Group();
  const steel = M.steel();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = part(new THREE.BoxGeometry(0.03, 0.02, 0.3), steel, Math.sin(a) * 0.15, 0.08, Math.cos(a) * 0.15, g);
    leg.rotation.y = a;
    part(new THREE.SphereGeometry(0.025, 10, 8), M.rubber(), Math.sin(a) * 0.29, 0.03, Math.cos(a) * 0.29, g);
  }
  part(cyl(0.014, 2.0), steel, 0, 1.08, 0, g);
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const hook = part(new THREE.TorusGeometry(0.035, 0.005, 6, 12, Math.PI), steel, Math.sin(a) * 0.06, 2.05, Math.cos(a) * 0.06, g);
    hook.rotation.y = a;
  }
  return { root: g, hookY: 2.02 };
}

/** Large-volume infusion pump clamped to a pole, with a small screen. */
export function makePump() {
  const g = new THREE.Group();
  const body = part(rbox(0.2, 0.27, 0.14, 0.02), M.plastic(), 0, 0, 0, g);
  const scr = screen(320, 200, 0.15, 0.094);
  scr.mesh.position.set(0, 0.065, 0.0705);
  body.add(scr.mesh);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    part(new THREE.BoxGeometry(0.028, 0.018, 0.008), c === 3 ? pbr(r === 2 ? 0x2fae5a : 0x3c79c4, 0.5) : M.plasticGrey(), -0.06 + c * 0.04, -0.03 - r * 0.028, 0.07, g);
  }
  part(new THREE.BoxGeometry(0.06, 0.05, 0.08), M.darkPlastic(), -0.12, 0.05, 0, g); // pole clamp
  return { root: g, screen: scr };
}

/** A labelled IV bag that hangs from the pole, with tubing. */
export function makeBag(name: string, color: string) {
  const g = new THREE.Group();
  const bag = part(rbox(0.16, 0.24, 0.035, 0.03), M.bagFluid(color), 0, -0.14, 0, g);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.09), new THREE.MeshStandardMaterial({ map: labelTex([name.toUpperCase(), 'Check the label'], { w: 384, h: 288, accent: '#b8322f' }), roughness: 0.8 }));
  label.position.set(0, 0.01, 0.019);
  bag.add(label);
  part(new THREE.BoxGeometry(0.04, 0.03, 0.01), M.plastic(), 0, 0, 0, g);
  part(cyl(0.006, 0.08), M.glass(), 0, -0.3, 0, g); // drip chamber
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.34, 0), new THREE.Vector3(0.02, -0.6, 0.02), new THREE.Vector3(0, -0.85, 0.05),
  ]), 20, 0.003, 6), pbr(0xe8f1f4, 0.3, 0, { transparent: true, opacity: 0.7 }));
  g.add(tube);
  return g;
}

// ─────────────── Unit equipment ───────────────
export function makeVentilator() {
  const g = new THREE.Group();
  part(new THREE.BoxGeometry(0.5, 0.06, 0.5), M.darkPlastic(), 0, 0.12, 0, g);
  for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) part(new THREE.SphereGeometry(0.04, 10, 8), M.rubber(), x, 0.04, z, g);
  part(cyl(0.03, 0.8), M.steel(), 0, 0.55, 0, g);
  part(rbox(0.38, 0.3, 0.28, 0.03), M.plastic(), 0, 1.05, 0, g);
  const scr = screen(400, 300, 0.32, 0.24);
  const head = part(rbox(0.36, 0.28, 0.04, 0.02), pbr(0x31363d, 0.4), 0, 1.38, 0.08, g);
  head.rotation.x = -0.25;
  scr.mesh.position.set(0, 0, 0.021);
  head.add(scr.mesh);
  for (const s of [-1, 1]) {
    const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.12, 1.0, 0.15), new THREE.Vector3(s * 0.25 + 0.4, 0.95, 0.4), new THREE.Vector3(0.8, 0.85, 0.35),
    ]), 24, 0.018, 8), pbr(0xdfe9f2, 0.35, 0, { transparent: true, opacity: 0.85 }));
    g.add(hose);
  }
  return { root: g, screen: scr };
}

export function makeDialysis() {
  const g = new THREE.Group();
  part(rbox(0.5, 1.35, 0.5, 0.04), M.plastic(), 0, 0.7, 0, g);
  const scr = screen(400, 300, 0.32, 0.24);
  const head = part(rbox(0.36, 0.28, 0.04, 0.02), pbr(0x31363d, 0.4), 0, 1.5, 0.12, g);
  head.rotation.x = -0.3;
  scr.mesh.position.set(0, 0, 0.021);
  head.add(scr.mesh);
  for (const [x, y] of [[-0.12, 1.0], [0.12, 1.0]]) {
    const p = part(cyl(0.07, 0.04, 24), M.plasticGrey(), x, y, 0.26, g);
    p.rotation.x = Math.PI / 2;
  }
  part(cyl(0.035, 0.32), pbr(0xdddddd, 0.3), 0.2, 0.72, 0.28, g); // dialyzer
  const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.12, 1.0, 0.3), new THREE.Vector3(0.1, 0.8, 0.5), new THREE.Vector3(0.6, 0.85, 0.5),
  ]), 24, 0.006, 6), pbr(0x9b1b1b, 0.35));
  g.add(line);
  return { root: g, screen: scr };
}

/** Wall-mounted alcohol-based hand sanitizer dispenser. */
export function makeSanitizer() {
  const g = new THREE.Group();
  part(rbox(0.12, 0.2, 0.09, 0.02), M.plastic(), 0, 0, 0, g);
  part(new THREE.BoxGeometry(0.06, 0.07, 0.005), pbr(0xb9e2ff, 0.1, 0, { transparent: true, opacity: 0.6 }), 0, 0.03, 0.046, g);
  part(rbox(0.1, 0.05, 0.03, 0.01), pbr(0x2e7bd6, 0.45), 0, -0.07, 0.05, g); // push bar
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshStandardMaterial({ map: labelTex(['Hand hygiene', 'Clean your hands'], { w: 320, h: 160, accent: '#2e7bd6' }) }));
  sign.position.set(0, 0.17, 0);
  g.add(sign);
  return g;
}

/** Automated dispensing cabinet: a tower of drawers and a touchscreen. */
export function makeCabinet() {
  const g = new THREE.Group();
  part(rbox(0.9, 1.3, 0.6, 0.03), pbr(0xd9dde2, 0.45), 0, 0.65, 0, g);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) {
    part(rbox(0.4, 0.2, 0.02, 0.01), M.plastic(), -0.21 + c * 0.42, 0.18 + r * 0.24, 0.305, g);
    part(new THREE.BoxGeometry(0.12, 0.015, 0.02), M.steel(), -0.21 + c * 0.42, 0.24 + r * 0.24, 0.32, g);
  }
  part(new THREE.BoxGeometry(0.06, 0.25, 0.06), M.darkPlastic(), 0, 1.42, 0, g);
  const scr = screen(512, 340, 0.42, 0.28);
  const head = part(rbox(0.46, 0.32, 0.04, 0.02), M.darkPlastic(), 0, 1.66, 0.04, g);
  head.rotation.x = -0.2;
  scr.mesh.position.set(0, 0, 0.021);
  head.add(scr.mesh);
  return { root: g, screen: scr };
}

/** Nurses' station: counter with a wood top, two computers and a chair. */
export function makeStation(width = 5) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: surface('wood', woodTex, [2, 1]), roughness: 0.55 });
  part(rbox(width, 1.05, 0.12, 0.02), pbr(0xdfe3e6, 0.6), 0, 0.525, -0.3, g); // front panel
  part(rbox(width + 0.1, 0.04, 0.32, 0.01), wood, 0, 1.12, -0.3, g); // transaction ledge
  part(rbox(width, 0.04, 0.75, 0.01), wood, 0, 0.76, 0.05, g); // desk
  for (const x of [-width / 2 + 0.1, width / 2 - 0.1]) part(new THREE.BoxGeometry(0.05, 0.74, 0.7), pbr(0xdfe3e6, 0.6), x, 0.37, 0.05, g);
  for (const x of [-1.1, 1.1]) {
    part(new THREE.BoxGeometry(0.03, 0.14, 0.03), M.darkPlastic(), x, 0.85, 0.25, g);
    const mon = part(rbox(0.56, 0.34, 0.03, 0.01), M.darkPlastic(), x, 1.06, 0.24, g);
    mon.rotation.y = Math.PI;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.3), new THREE.MeshBasicMaterial({ map: labelTex(['eMAR', 'Unit census'], { w: 256, h: 150, bg: '#eaf2fb', fg: '#24486e', accent: '#24486e' }), toneMapped: false }));
    s.position.set(0, 0, 0.016);
    mon.add(s);
    part(new THREE.BoxGeometry(0.42, 0.015, 0.14), M.darkPlastic(), x, 0.79, 0.48, g);
  }
  const chair = makeChair(0x2d3f57);
  chair.position.set(0.3, 0, 0.75);
  chair.rotation.y = Math.PI;
  g.add(chair);
  return g;
}

export function makeChair(color = 0x4b6b8a) {
  const g = new THREE.Group();
  const fabric = pbr(color, 0.9);
  part(rbox(0.5, 0.1, 0.5, 0.04), fabric, 0, 0.47, 0, g);
  part(rbox(0.48, 0.5, 0.08, 0.04), fabric, 0, 0.78, -0.22, g);
  part(cyl(0.025, 0.4), M.steel(), 0, 0.25, 0, g);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = part(new THREE.BoxGeometry(0.03, 0.025, 0.28), M.darkPlastic(), Math.sin(a) * 0.13, 0.05, Math.cos(a) * 0.13, g);
    leg.rotation.y = a;
  }
  return g;
}

/** Patient-room recliner for visitors. */
export function makeRecliner() {
  const g = new THREE.Group();
  const vinyl = pbr(0x5b7d8f, 0.55);
  part(rbox(0.7, 0.45, 0.75, 0.08), vinyl, 0, 0.3, 0, g);
  part(rbox(0.7, 0.7, 0.18, 0.08), vinyl, 0, 0.75, -0.3, g);
  for (const s of [-1, 1]) part(rbox(0.12, 0.2, 0.7, 0.05), vinyl, s * 0.35, 0.6, 0, g);
  return g;
}

/** Gas and suction outlets on the wall above a bed. */
export function makeHeadwall() {
  const g = new THREE.Group();
  part(rbox(2.0, 0.28, 0.06, 0.02), pbr(0xd5dade, 0.5), 0, 0, 0, g);
  // oxygen flowmeter (green) and suction regulator with canister
  part(cyl(0.025, 0.1), pbr(0x2f9a4f, 0.4), -0.55, -0.05, 0.08, g);
  part(cyl(0.02, 0.12), M.glass(), -0.55, 0.05, 0.08, g);
  part(cyl(0.05, 0.16), pbr(0xeaf2f5, 0.2, 0, { transparent: true, opacity: 0.7 }), 0.55, -0.2, 0.1, g);
  part(cyl(0.03, 0.04), M.darkPlastic(), 0.55, 0.0, 0.08, g);
  for (let i = 0; i < 4; i++) part(new THREE.BoxGeometry(0.07, 0.1, 0.012), pbr(i % 2 ? 0xf0f0f0 : 0xd6453d, 0.5), -0.2 + i * 0.13, 0, 0.035, g);
  return g;
}

/** A pleated privacy curtain hanging from a ceiling track, along x from 0 to `len`. */
export function makeCurtain(len: number, height = 2.2) {
  const seg = Math.max(8, Math.round(len * 18));
  const geo = new THREE.PlaneGeometry(len, height, seg, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / len) * seg * Math.PI) * 0.045);
  geo.computeVertexNormals();
  const tex = surface('curtain', curtainTex, [Math.max(1, len / 1.2), 1]);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide }));
  m.position.set(len / 2, 2.8 - height / 2 - 0.05, 0);
  m.castShadow = true;
  m.receiveShadow = true;
  const g = new THREE.Group();
  g.add(m);
  part(new THREE.BoxGeometry(len, 0.03, 0.05), M.steel(), len / 2, 2.82, 0, g);
  return g;
}

export function makeSign(lines: string[], w = 0.6, h = 0.2, accent = '#2f6fb0') {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: labelTex(lines, { w: 600, h: 200, accent }), roughness: 0.7 }));
  m.receiveShadow = true;
  return m;
}

// ─────────────── The nurse (seen in over-the-shoulder view) ───────────────
export interface Avatar { root: THREE.Group; hand: THREE.Object3D; update(dt: number, speed: number): void }

/** A nurse in scrubs, 1.68 m tall, with a simple walk cycle. */
export function makeNurse(): Avatar {
  const root = new THREE.Group();
  const scrubs = pbr(0x1f4e79, 0.85);
  const skin = pbr(0xd9a07a, 0.6);
  const hips = new THREE.Group();
  hips.position.y = 0.9;
  root.add(hips);
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.x = s * 0.1;
    hips.add(leg);
    part(new THREE.CapsuleGeometry(0.075, 0.68, 6, 12), scrubs, 0, -0.42, 0, leg);
    part(rbox(0.11, 0.08, 0.27, 0.035), pbr(0xf2f2f2, 0.5), 0, -0.86, 0.05, leg); // shoes
    legs.push(leg);
  }
  const torso = part(rbox(0.38, 0.52, 0.22, 0.09), scrubs, 0, 0.3, 0, hips);
  part(new THREE.BoxGeometry(0.1, 0.08, 0.01), pbr(0x9fc1df, 0.6), 0.1, 0.38, 0.112, hips); // chest pocket
  part(new THREE.BoxGeometry(0.05, 0.07, 0.006), pbr(0xffffff, 0.4), -0.1, 0.4, 0.115, hips); // badge
  const steth = part(new THREE.TorusGeometry(0.11, 0.008, 6, 24, Math.PI * 1.2), M.darkPlastic(), 0, 0.5, 0.04, hips);
  steth.rotation.set(Math.PI / 2.4, 0, Math.PI * 1.4);
  part(cyl(0.045, 0.1), skin, 0, 0.6, 0, hips); // neck
  const head = part(new THREE.SphereGeometry(0.105, 32, 24), skin, 0, 0.74, 0.01, hips);
  head.scale.set(0.92, 1.15, 1.02);
  const hair = part(new THREE.SphereGeometry(0.11, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), pbr(0x2b1d16, 0.85), 0, 0.76, -0.01, hips);
  hair.scale.set(0.98, 1.15, 1.06);
  part(new THREE.SphereGeometry(0.05, 16, 12), pbr(0x2b1d16, 0.85), 0, 0.78, -0.12, hips); // bun
  const arms: THREE.Group[] = [];
  let hand: THREE.Object3D = hips;
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.24, 0.5, 0);
    hips.add(arm);
    part(new THREE.CapsuleGeometry(0.05, 0.2, 6, 12), scrubs, 0, -0.12, 0, arm);
    part(new THREE.CapsuleGeometry(0.04, 0.26, 6, 12), skin, 0, -0.4, 0, arm);
    const h = part(new THREE.SphereGeometry(0.045, 12, 10), skin, 0, -0.58, 0.01, arm);
    h.scale.set(0.8, 1.2, 0.6);
    if (s === 1) hand = h;
    arms.push(arm);
  }
  void torso;
  let phase = 0;
  return {
    root,
    hand,
    update(dt, speed) {
      phase += dt * speed * 5.2;
      const a = Math.sin(phase) * Math.min(1, speed / 1.2) * 0.5;
      legs[0].rotation.x = a;
      legs[1].rotation.x = -a;
      arms[0].rotation.x = -a * 0.8;
      arms[1].rotation.x = a * 0.8;
      hips.position.y = 0.9 + Math.abs(Math.cos(phase)) * 0.02 * Math.min(1, speed);
    },
  };
}

// ─────────────── Medications in hand ───────────────
/** A med package shaped by route: bag (infusion), vial (injection), cup (by mouth) or inhaler. */
export function makeMedItem(shape: 'capsule' | 'vial' | 'bag' | 'puffer', name: string, color: string) {
  const g = new THREE.Group();
  const lbl = (..._size: number[]) => new THREE.MeshStandardMaterial({ map: labelTex([name, 'Check label'], { w: 384, h: 192, accent: color }), roughness: 0.7 });
  if (shape === 'bag') {
    const b = part(rbox(0.14, 0.2, 0.03, 0.025), M.bagFluid(color), 0, 0, 0, g);
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.07), lbl(0.11, 0.07));
    l.position.z = 0.016;
    b.add(l);
  } else if (shape === 'vial') {
    part(cyl(0.022, 0.06, 20), M.glass(), 0, 0, 0, g);
    part(cyl(0.02, 0.035, 20), M.bagFluid(color), 0, -0.01, 0, g);
    part(cyl(0.016, 0.014, 16), pbr(color, 0.4), 0, 0.037, 0, g);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.03, 20, 1, true), lbl(0.14, 0.03));
    g.add(l);
  } else if (shape === 'puffer') {
    part(rbox(0.04, 0.09, 0.03, 0.012), pbr(color, 0.45), 0, 0, 0, g);
    part(rbox(0.04, 0.03, 0.05, 0.01), pbr(0xeeeeee, 0.45), 0, -0.05, 0.02, g);
  } else {
    // a medication cup
    const cup = part(new THREE.CylinderGeometry(0.025, 0.02, 0.035, 20, 1, true), pbr(0xffffff, 0.3, 0, { transparent: true, opacity: 0.8, side: THREE.DoubleSide }), 0, 0, 0, g);
    part(new THREE.CapsuleGeometry(0.005, 0.012, 4, 8), pbr(color, 0.4), 0, -0.01, 0, cup).rotation.z = 1.2;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.035), lbl(0.07, 0.035));
    l.position.set(0, -0.04, 0.03);
    g.add(l);
  }
  return g;
}
