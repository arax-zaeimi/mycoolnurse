import * as THREE from 'three';
import { SceneCtl, mesh, toon, glowTexture, particleTex, canvasTexture, disposeTree } from './gfx';
import { makeNurse } from './modelNurse';
import type { Dept } from '../data/departments';

export type BedStatus = 'calm' | 'crisis' | 'stable';

interface Bed {
  g: THREE.Group;
  x: number;
  z: number;
  side: 1 | -1;
  ringMat: THREE.MeshBasicMaterial;
  head: THREE.Group;
  smile: THREE.Mesh;
  frown: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  beacon: THREE.Mesh;
  screen: THREE.Mesh;
  status: BedStatus;
  statusT: number;
  anchor: THREE.Vector3;
}

interface Particle { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; grow: number }

const BED_POS: [number, number][] = [[-1.6, -4.3], [1.6, -4.3], [-1.6, -0.8], [1.6, -0.8], [-1.6, 2.7], [1.6, 2.7]];
const SKINS = [0xffd7b5, 0xf1c27d, 0xc68642, 0x8d5524, 0xffcda8, 0xe0ac69];
const HAIRS = [0xdfe0ea, 0x3b2a1a, 0x8a5a2b, 0x1d1d1d, 0xb8b8c8, 0x5b3a1e];

// ── Live ECG monitor screens (canvas textures) ──
class Ecg {
  c = document.createElement('canvas');
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  x = 0;
  py = 64;
  ph = 0;
  constructor(public alarm: boolean) {
    this.c.width = 256;
    this.c.height = 128;
    this.ctx = this.c.getContext('2d')!;
    this.ctx.fillStyle = alarm ? '#2a0612' : '#04141f';
    this.ctx.fillRect(0, 0, 256, 128);
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
  }
  private y(p: number) {
    if (this.alarm) return Math.sin(p * Math.PI * 2) * 0.85;
    if (p < 0.1) return 0;
    if (p < 0.18) return Math.sin(((p - 0.1) / 0.08) * Math.PI) * 0.12;
    if (p < 0.24) return 0;
    if (p < 0.26) return -((p - 0.24) / 0.02) * 0.15;
    if (p < 0.29) return -0.15 + ((p - 0.26) / 0.03) * 1.15;
    if (p < 0.32) return 1 - ((p - 0.29) / 0.03) * 1.35;
    if (p < 0.35) return -0.35 + ((p - 0.32) / 0.03) * 0.35;
    if (p < 0.48) return 0;
    if (p < 0.62) return Math.sin(((p - 0.48) / 0.14) * Math.PI) * 0.28;
    return 0;
  }
  step(dt: number) {
    const ctx = this.ctx;
    const px = Math.max(1, Math.round(dt * 110));
    const bps = this.alarm ? 2.8 : 1.25;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = this.alarm ? '#ff4d6d' : '#3dff9e';
    for (let i = 0; i < px; i++) {
      this.ph = (this.ph + bps / 110) % 1;
      const ny = 64 - this.y(this.ph) * 46;
      ctx.fillStyle = this.alarm ? '#2a0612' : '#04141f';
      ctx.fillRect(this.x + 1, 0, 10, 128);
      ctx.beginPath();
      ctx.moveTo(this.x, this.py);
      ctx.lineTo(this.x + 1, ny);
      ctx.stroke();
      this.py = ny;
      this.x++;
      if (this.x >= 256) { this.x = 0; }
    }
    this.tex.needsUpdate = true;
  }
}

export class UnitScene implements SceneCtl {
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-5, 5, 10, -10, 0.1, 100);
  nurse = makeNurse();
  beds: Bed[] = [];
  /** Pixels kept clear of the unit: the HUD above, the case panel below or (wide screens) to the right. */
  margins = { top: 150, bottom: 120, right: 0 };
  onBedTap?: (i: number) => void;
  onMugTap?: () => void;
  private w = 400;
  private h = 800;
  private target = new THREE.Vector3(0, 0, 0.2);
  private offset = new THREE.Vector3(1.3, 12, 8.2);
  private ray = new THREE.Raycaster();
  private walk: { to: THREE.Vector3; face: number; cb?: () => void } | null = null;
  private particles: Particle[] = [];
  private ecgN = new Ecg(false);
  private ecgA = new Ecg(true);
  private screenN: THREE.MeshBasicMaterial;
  private screenA: THREE.MeshBasicMaterial;
  private mug!: THREE.Group;
  private mugGlow!: THREE.Mesh;
  private steam: THREE.Sprite[] = [];
  private owned: THREE.Texture[] = [];
  coffeeReady = true;
  private tmp = new THREE.Vector3();

  constructor(private dept: Dept) {
    this.screenN = new THREE.MeshBasicMaterial({ map: this.ecgN.tex, toneMapped: false });
    this.screenA = new THREE.MeshBasicMaterial({ map: this.ecgA.tex, toneMapped: false });
    this.owned.push(this.ecgN.tex, this.ecgA.tex);
    this.buildRoom();
    BED_POS.forEach(([x, z], i) => this.buildBed(i, x, z));
    this.buildStation();
    this.nurse.root.scale.setScalar(0.8);
    this.nurse.root.position.set(0, 0, 4.5);
    this.nurse.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    this.scene.add(this.nurse.root);
  }

  // ───────────────── Building the ward ─────────────────
  private buildRoom() {
    const s = this.scene;
    const d = this.dept;
    s.add(new THREE.HemisphereLight(0xe6ecff, 0x40307a, 1.7));
    const sun = new THREE.DirectionalLight(0xfff4e0, 2.3);
    sun.position.set(5, 14, 7);
    sun.target.position.set(0, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -9; sc.right = 9; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 40;
    sun.shadow.bias = -0.0008;
    s.add(sun, sun.target);

    // Floor tiles
    const floorTex = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = d.floor;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(0, 0, w / 2, h / 2);
      ctx.fillRect(w / 2, h / 2, w / 2, h / 2);
      ctx.strokeStyle = 'rgba(27,20,70,.10)';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, w, h);
      ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(4, 7);
    this.owned.push(floorTex);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.3, 13.8), toon(0xffffff, { map: floorTex }));
    floor.position.set(-0.05, -0.15, -0.1);
    floor.receiveShadow = true;
    s.add(floor);
    // Floor edge (gives a "diorama" base)
    const base = mesh(new THREE.BoxGeometry(8.6, 0.5, 14), 0x232a6e, 0, false);
    base.position.set(-0.05, -0.42, -0.1);
    s.add(base);
    // Aisle wayfinding stripe
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 11.5), new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.55 }));
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(0, 0.012, -0.6);
    s.add(stripe);

    // Back wall
    const wallCol = 0x2f3580;
    const back = mesh(new THREE.BoxGeometry(8.4, 3.3, 0.3), wallCol, 0, false);
    back.position.set(-0.05, 1.65, -6.85);
    back.receiveShadow = true;
    s.add(back);
    const trim = mesh(new THREE.BoxGeometry(8.4, 0.28, 0.34), d.color, 0, false);
    trim.position.set(-0.05, 0.14, -6.85);
    s.add(trim);
    // Left wall
    const left = mesh(new THREE.BoxGeometry(0.3, 3.3, 13.8), 0x3a41a0, 0, false);
    left.position.set(-4.1, 1.65, -0.1);
    left.receiveShadow = true;
    s.add(left);
    const trimL = mesh(new THREE.BoxGeometry(0.34, 0.28, 13.8), d.color, 0, false);
    trimL.position.set(-4.1, 0.14, -0.1);
    s.add(trimL);

    // Night windows
    const night = canvasTexture(256, 160, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0c1040');
      g.addColorStop(1, '#5a3fa8');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.6})`;
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h * 0.7, Math.random() * 1.8 + 0.4, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(w * 0.75, h * 0.3, 20, 0, 7); ctx.fill();
      ctx.fillStyle = '#0c1040';
      ctx.beginPath(); ctx.arc(w * 0.75 + 9, h * 0.3 - 5, 18, 0, 7); ctx.fill();
      // city silhouette
      ctx.fillStyle = '#1a1450';
      for (let x = 0; x < w; x += 22) {
        const bh = 20 + ((x * 37) % 45);
        ctx.fillRect(x, h - bh, 18, bh);
        ctx.fillStyle = '#ffd23f';
        if (x % 44 === 0) ctx.fillRect(x + 5, h - bh + 8, 4, 4);
        ctx.fillStyle = '#1a1450';
      }
    });
    this.owned.push(night);
    for (const wx of [-2.6, 2.5]) {
      const frame = mesh(new THREE.BoxGeometry(2.1, 1.45, 0.1), 0xeef1ff, 0, false);
      frame.position.set(wx, 1.95, -6.68);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.25), new THREE.MeshBasicMaterial({ map: night, toneMapped: false }));
      glass.position.set(wx, 1.95, -6.62);
      const mull = mesh(new THREE.BoxGeometry(0.06, 1.25, 0.04), 0xeef1ff, 0, false);
      mull.position.set(wx, 1.95, -6.6);
      s.add(frame, glass, mull);
    }
    // Unit sign
    const sign = canvasTexture(512, 160, (ctx, w, h) => {
      ctx.fillStyle = d.color;
      roundRect(ctx, 6, 6, w - 12, h - 12, 40);
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#1b1446';
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '700 76px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const SIGN: Record<string, string> = { hd: 'DIALYSIS', mh: 'MENTAL HEALTH' };
      const label = SIGN[d.id] ?? d.name;
      if (label.length > 9) ctx.font = ctx.font.replace(/\d+px/, (px) => `${Math.round(parseInt(px) * 9 / label.length * 1.15)}px`);
      ctx.fillText(label, w / 2, h / 2 + 4);
    });
    this.owned.push(sign);
    const signM = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.6), new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false }));
    signM.position.set(0, 2.75, -6.68);
    s.add(signM);
    // Clock on left wall
    const clock = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 28), 0xffffff, 0.02, false);
    clock.rotation.z = Math.PI / 2;
    clock.position.set(-3.92, 2.25, -3);
    const handA = mesh(new THREE.BoxGeometry(0.02, 0.3, 0.05), 0x1b1446, 0, false);
    handA.position.set(-3.87, 2.33, -3);
    const handB = mesh(new THREE.BoxGeometry(0.02, 0.05, 0.22), 0xff5d8f, 0, false);
    handB.position.set(-3.87, 2.25, -2.92);
    s.add(clock, handA, handB);
    // Hand sanitizer station
    const san = mesh(new THREE.BoxGeometry(0.12, 0.4, 0.26), 0xffffff, 0.015, false);
    san.position.set(-3.9, 1.3, 1.2);
    const sanDrop = mesh(new THREE.BoxGeometry(0.13, 0.12, 0.2), d.color, 0, false);
    sanDrop.position.set(-3.88, 1.38, 1.2);
    s.add(san, sanDrop);
  }

  private buildBed(i: number, x: number, z: number) {
    const d = this.dept;
    const side = (x < 0 ? -1 : 1) as 1 | -1;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.userData.bed = i;
    const L = 0.022;

    const frame = mesh(new THREE.BoxGeometry(1.35, 0.26, 2.5), 0xdfe5ff, L);
    frame.position.y = 0.5;
    g.add(frame);
    for (const [lx, lz] of [[-0.55, -1.1], [0.55, -1.1], [-0.55, 1.1], [0.55, 1.1]]) {
      const leg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), 0x8a93c8, 0, true);
      leg.position.set(lx, 0.2, lz);
      g.add(leg);
    }
    const mattress = mesh(new THREE.BoxGeometry(1.22, 0.2, 2.36), 0xffffff, 0);
    mattress.position.y = 0.73;
    g.add(mattress);
    const headboard = mesh(new THREE.BoxGeometry(1.35, 0.8, 0.12), d.dark, L);
    headboard.position.set(0, 0.85, -1.22);
    const footboard = mesh(new THREE.BoxGeometry(1.35, 0.48, 0.1), d.dark, L);
    footboard.position.set(0, 0.72, 1.22);
    g.add(headboard, footboard);
    // Blanket + body lump
    const blanket = mesh(new THREE.BoxGeometry(1.27, 0.12, 1.5), d.color, 0);
    blanket.position.set(0, 0.88, 0.42);
    const fold = mesh(new THREE.BoxGeometry(1.29, 0.06, 0.2), 0xffffff, 0);
    fold.position.set(0, 0.95, -0.28);
    const lump = mesh(new THREE.SphereGeometry(0.5, 18, 12), d.color, 0);
    lump.scale.set(0.8, 0.34, 1.3);
    lump.position.set(0, 0.92, 0.3);
    const pillow = mesh(new THREE.SphereGeometry(0.5, 18, 12), 0xffffff, L);
    pillow.scale.set(0.9, 0.24, 0.5);
    pillow.position.set(0, 0.9, -0.85);
    g.add(blanket, fold, lump, pillow);

    // Patient head (face tilted toward the camera)
    const head = new THREE.Group();
    head.position.set(0, 1.13, -0.72);
    head.rotation.x = -0.9;
    const skin = SKINS[i % SKINS.length];
    const skull = mesh(new THREE.SphereGeometry(0.3, 22, 16), skin, 0.02);
    const hairCap = mesh(new THREE.SphereGeometry(0.32, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), HAIRS[(i * 7) % HAIRS.length], 0.02);
    hairCap.rotation.x = -0.9;
    head.add(skull, hairCap);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), toon(0x1b1446));
      eye.scale.set(0.9, 1.2, 0.5);
      eye.position.set(sx * 0.1, 0.04, 0.275);
      head.add(eye);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 14, Math.PI), toon(0x1b1446));
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.08, 0.28);
    const frown = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 14, Math.PI), toon(0x1b1446));
    frown.position.set(0, -0.13, 0.275);
    frown.visible = false;
    head.add(smile, frown);
    g.add(head);

    // Alarm beacon
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3355, toneMapped: false });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), beaconMat);
    beacon.position.set(side * 0.55, 1.33, -1.22);
    beacon.visible = false;
    g.add(beacon);

    // Monitor on a pole at the head, outer side
    const pole = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 8), 0x9aa3d6, 0);
    pole.position.set(side * 1.0, 0.95, -1.0);
    const mon = mesh(new THREE.BoxGeometry(0.8, 0.56, 0.12), 0x1d2250, L);
    mon.position.set(side * 1.0, 2.0, -1.0);
    mon.rotation.y = -side * 0.2;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.44), this.screenN);
    screen.position.set(0, 0, 0.065);
    mon.add(screen);
    g.add(pole, mon);

    this.buildProp(g, side);

    // Floor glow ring
    const ringMat = new THREE.MeshBasicMaterial({ map: glowTexture, color: 0xff3355, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.9), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    g.add(ring);

    g.traverse((o) => { if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material !== ringMat) o.castShadow = true; });
    this.scene.add(g);
    this.beds.push({
      g, x, z, side, ringMat, head, smile, frown, beacon, beaconMat, screen,
      status: 'calm', statusT: 0, anchor: new THREE.Vector3(x, 2.55, z - 0.3),
    });
  }

  private buildProp(g: THREE.Group, side: number) {
    const L = 0.02;
    const px = side * 1.12;
    const tube = (pts: [number, number, number][], color: number) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([a, b, c]) => new THREE.Vector3(a, b, c)));
      g.add(mesh(new THREE.TubeGeometry(curve, 24, 0.025, 6), color, 0, false));
    };
    switch (this.dept.prop) {
      case 'vent': {
        const box = mesh(new THREE.BoxGeometry(0.5, 0.95, 0.5), 0xf3f5ff, L);
        box.position.set(px, 0.48, 0.35);
        const scr = mesh(new THREE.BoxGeometry(0.36, 0.22, 0.02), 0x4cc9ff, 0, false);
        scr.position.set(px, 0.75, 0.61);
        const bellows = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.35, 14), 0x9ad8ff, L);
        bellows.position.set(px, 1.12, 0.35);
        bellows.userData.breathe = true;
        g.add(box, scr, bellows);
        tube([[px, 1.0, 0.1], [side * 0.8, 1.35, -0.3], [side * 0.25, 1.25, -0.62]], 0x9ad8ff);
        break;
      }
      case 'cart': {
        const box = mesh(new THREE.BoxGeometry(0.55, 0.9, 0.5), 0xff5d6c, L);
        box.position.set(px, 0.45, 0.4);
        for (let k = 0; k < 3; k++) {
          const dr = mesh(new THREE.BoxGeometry(0.46, 0.04, 0.02), 0xb3283f, 0, false);
          dr.position.set(px, 0.25 + k * 0.24, 0.66);
          g.add(dr);
        }
        const defib = mesh(new THREE.BoxGeometry(0.48, 0.2, 0.36), 0xffd23f, L);
        defib.position.set(px, 1.0, 0.4);
        const bolt = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.12), 0x1b1446, 0, false);
        bolt.position.set(px, 1.11, 0.4);
        g.add(box, defib, bolt);
        break;
      }
      case 'dialysis': {
        const box = mesh(new THREE.BoxGeometry(0.6, 1.5, 0.5), 0xf3f5ff, L);
        box.position.set(px, 0.75, 0.3);
        const scr = mesh(new THREE.BoxGeometry(0.42, 0.28, 0.02), 0x8f7bff, 0, false);
        scr.position.set(px, 1.25, 0.56);
        g.add(box, scr);
        for (const [k, c] of [[-1, 0xff5d6c], [1, 0x4cc9ff]] as [number, number][]) {
          const pump = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16), 0x8a93c8, 0.015, false);
          pump.rotation.x = Math.PI / 2;
          pump.position.set(px + k * 0.14, 0.85, 0.57);
          pump.userData.spin = true;
          g.add(pump);
          tube([[px + k * 0.14, 0.85, 0.6], [side * 0.95, 1.0, 0.4 + k * 0.1], [side * 0.45, 0.98, 0.1 + k * 0.08]], c);
        }
        break;
      }
      case 'calm': {
        // Comfort corner: armchair, potted plant and a warm reading lamp.
        const seat = mesh(new THREE.BoxGeometry(0.55, 0.22, 0.5), 0x2ec4b6, L);
        seat.position.set(px, 0.32, 0.4);
        const back = mesh(new THREE.BoxGeometry(0.55, 0.5, 0.12), 0x2ec4b6, L);
        back.position.set(px, 0.6, 0.62);
        const cushion = mesh(new THREE.BoxGeometry(0.42, 0.08, 0.36), 0xfff3b0, 0.012);
        cushion.position.set(px, 0.46, 0.38);
        const pot = mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.24, 14), 0xe76f51, L);
        pot.position.set(px, 0.12, -0.05);
        g.add(seat, back, cushion, pot);
        for (let k = 0; k < 5; k++) {
          const leaf = mesh(new THREE.ConeGeometry(0.07, 0.42, 8), 0x52b788, 0.012);
          const a = (k / 5) * Math.PI * 2;
          leaf.position.set(px + Math.cos(a) * 0.06, 0.42, -0.05 + Math.sin(a) * 0.06);
          leaf.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
          leaf.userData.sway = k;
          g.add(leaf);
        }
        const lampPole = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), 0x9aa3d6, 0);
        lampPole.position.set(px + side * 0.32, 0.75, 0.7);
        const shade = mesh(new THREE.ConeGeometry(0.18, 0.2, 16, 1, true), 0xffd166, L);
        shade.position.set(px + side * 0.32, 1.55, 0.7);
        g.add(lampPole, shade);
        break;
      }
      case 'iv': {
        const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8), 0x9aa3d6, 0);
        pole.position.set(px, 1.05, 0.35);
        const bag = mesh(new THREE.BoxGeometry(0.26, 0.38, 0.08), 0xbfe9ff, L);
        bag.position.set(px, 1.95, 0.35);
        const fluid = mesh(new THREE.BoxGeometry(0.22, 0.2, 0.085), 0x4cc9ff, 0, false);
        fluid.position.set(px, 1.86, 0.35);
        g.add(pole, bag, fluid);
        tube([[px, 1.75, 0.35], [side * 0.95, 1.3, 0.2], [side * 0.45, 0.98, 0.05]], 0xdff4ff);
        break;
      }
    }
  }

  private buildStation() {
    const s = this.scene;
    const d = this.dept;
    const L = 0.022;
    const g = new THREE.Group();
    g.position.set(0, 0, 5.7);
    const desk = mesh(new THREE.BoxGeometry(3.8, 0.9, 0.8), d.color, L);
    desk.position.y = 0.45;
    const top = mesh(new THREE.BoxGeometry(3.95, 0.08, 0.95), 0xffffff, L);
    top.position.y = 0.94;
    g.add(desk, top);
    const comp = mesh(new THREE.BoxGeometry(0.75, 0.48, 0.06), 0x1d2250, L);
    comp.position.set(-1.0, 1.32, -0.15);
    const compScr = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.38), new THREE.MeshBasicMaterial({ color: 0x4cc9ff, toneMapped: false }));
    compScr.position.set(0, 0, 0.035);
    comp.add(compScr);
    const stand = mesh(new THREE.BoxGeometry(0.08, 0.2, 0.08), 0x1d2250, 0);
    stand.position.set(-1.0, 1.05, -0.15);
    g.add(comp, stand);
    // Plant
    const pot = mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.25, 14), 0xff7b54, L);
    pot.position.set(1.55, 1.1, -0.1);
    const leaves = mesh(new THREE.SphereGeometry(0.26, 14, 10), 0x3ddc84, L);
    leaves.position.set(1.55, 1.38, -0.1);
    g.add(pot, leaves);
    // Coffee mug: tap for a coffee break!
    this.mug = new THREE.Group();
    this.mug.position.set(0.55, 0.98, 0.05);
    this.mug.userData.mug = true;
    const cup = mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.28, 18), 0xff5d8f, 0.02);
    cup.position.y = 0.14;
    const coffee = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 18), 0x6b3e26, 0);
    coffee.position.y = 0.27;
    const handle = mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 14), 0xff5d8f, 0.015);
    handle.position.set(0.17, 0.14, 0);
    this.mug.add(cup, coffee, handle);
    this.mugGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({ map: glowTexture, color: 0xffd23f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    );
    this.mugGlow.position.set(0.55, 1.2, 0.1);
    this.mugGlow.raycast = () => {};
    for (let k = 0; k < 3; k++) {
      const st = new THREE.Sprite(new THREE.SpriteMaterial({ map: particleTex.puff, color: 0xffffff, transparent: true, depthWrite: false }));
      st.userData.phase = k / 3;
      this.steam.push(st);
      s.add(st);
    }
    g.add(this.mug, this.mugGlow);
    // Chair
    const seat = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16), 0x1d2250, L);
    seat.position.set(-0.3, 0.55, 0.8);
    const post = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), 0x8a93c8, 0);
    post.position.set(-0.3, 0.28, 0.8);
    g.add(seat, post);
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    s.add(g);
  }

  // ───────────────── Camera ─────────────────
  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.fit();
  }

  private fit() {
    const cam = this.camera;
    cam.position.copy(this.target).add(this.offset);
    cam.lookAt(this.target);
    cam.updateMatrixWorld();
    const inv = cam.matrixWorldInverse;
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (const x of [-4.3, 3.4]) for (const y of [-0.6, 3.3]) for (const z of [-7.0, 6.4]) {
      const v = this.tmp.set(x, y, z).applyMatrix4(inv);
      minx = Math.min(minx, v.x); maxx = Math.max(maxx, v.x);
      miny = Math.min(miny, v.y); maxy = Math.max(maxy, v.y);
    }
    const availH = Math.max(100, this.h - this.margins.top - this.margins.bottom);
    const availW = Math.max(100, this.w - this.margins.right);
    const s = Math.max((maxx - minx) / availW, (maxy - miny) / availH) * 1.02;
    const cx = (minx + maxx) / 2;
    cam.left = cx - (availW * s) / 2;
    cam.right = cam.left + this.w * s;
    let top = maxy + this.margins.top * s;
    let bottom = miny - this.margins.bottom * s;
    const extra = this.h * s - (top - bottom);
    top += extra / 2;
    bottom -= extra / 2;
    cam.top = top;
    cam.bottom = bottom;
    cam.near = 0.1;
    cam.far = 60;
    cam.updateProjectionMatrix();
  }

  /** Screen-space anchor (px) above each bed, for DOM alert bubbles. */
  anchor(i: number, out: { x: number; y: number }) {
    const v = this.tmp.copy(this.beds[i].anchor).project(this.camera);
    out.x = ((v.x + 1) / 2) * this.w;
    out.y = ((1 - v.y) / 2) * this.h;
    return out;
  }

  // ───────────────── Gameplay hooks ─────────────────
  setStatus(i: number, s: BedStatus) {
    const b = this.beds[i];
    b.status = s;
    b.statusT = 0;
    b.screen.material = s === 'crisis' ? this.screenA : this.screenN;
    b.beacon.visible = s === 'crisis';
    b.frown.visible = s === 'crisis';
    b.smile.visible = s !== 'crisis';
    b.ringMat.color.set(s === 'crisis' ? 0xff3355 : 0x3dff9e);
  }

  walkTo(i: number, cb?: () => void) {
    const b = this.beds[i];
    this.walk = { to: new THREE.Vector3(b.side * 0.22, 0, b.z - 0.15), face: (b.side * Math.PI) / 2, cb };
    this.nurse.setMood('walk');
  }

  walkHome() {
    this.walk = { to: new THREE.Vector3(0, 0, 4.5), face: 0 };
    this.nurse.setMood('walk');
  }

  burst(i: number, good: boolean) {
    const b = this.beds[i];
    const texs = good ? [particleTex.heart, particleTex.plus, particleTex.star] : [particleTex.puff];
    const cols = good ? [0xff5d8f, 0x2ee6c5, 0xffd23f, 0xffffff] : [0x9aa3d6, 0x6d76b3];
    const n = good ? 18 : 10;
    for (let k = 0; k < n; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texs[k % texs.length], color: cols[k % cols.length], transparent: true, depthWrite: false, toneMapped: false }));
      s.position.set(b.x + (Math.random() - 0.5) * 0.6, 1.4, b.z - 0.6 + (Math.random() - 0.5) * 0.6);
      const a = Math.random() * Math.PI * 2;
      const sp = good ? 1.5 + Math.random() * 2 : 0.6 + Math.random();
      const v = new THREE.Vector3(Math.cos(a) * sp, good ? 3 + Math.random() * 3 : 1 + Math.random(), Math.sin(a) * sp);
      const size = good ? 0.25 + Math.random() * 0.25 : 0.5 + Math.random() * 0.4;
      s.scale.setScalar(size);
      this.scene.add(s);
      this.particles.push({ s, v, life: good ? 1.2 : 0.9, max: good ? 1.2 : 0.9, grow: good ? 0 : 1.2 });
    }
  }

  onTap(ndc: THREE.Vector2) {
    this.ray.setFromCamera(ndc, this.camera);
    const hits = this.ray.intersectObjects(this.scene.children, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o) {
        if (o.userData.bed !== undefined) { this.onBedTap?.(o.userData.bed); return; }
        if (o.userData.mug) { this.onMugTap?.(); return; }
        o = o.parent;
      }
    }
  }

  update(dt: number, t: number) {
    this.ecgN.step(dt);
    this.ecgA.step(dt);
    this.nurse.update(dt, t);

    // Nurse walking
    if (this.walk) {
      const p = this.nurse.root.position;
      const dx = this.walk.to.x - p.x;
      const dz = this.walk.to.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.04) {
        p.copy(this.walk.to);
        const cb = this.walk.cb;
        const face = this.walk.face;
        this.walk = null;
        this.nurse.root.userData.face = face;
        if (this.nurse.mood === 'walk') this.nurse.setMood('idle');
        cb?.();
      } else {
        const step = Math.min(dist, dt * 6);
        p.x += (dx / dist) * step;
        p.z += (dz / dist) * step;
        this.nurse.root.userData.face = Math.atan2(dx, dz);
      }
    }
    const face = (this.nurse.root.userData.face as number | undefined) ?? 0;
    let diff = face - this.nurse.root.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.nurse.root.rotation.y += diff * Math.min(1, dt * 12);

    // Beds
    for (const b of this.beds) {
      b.statusT += dt;
      if (b.status === 'crisis') {
        b.ringMat.opacity = 0.7 + Math.sin(t * 7) * 0.3;
        b.beaconMat.color.setHex(Math.sin(t * 12) > 0 ? 0xff3355 : 0x661122);
        b.head.rotation.z = Math.sin(t * 16) * 0.1;
      } else if (b.status === 'stable') {
        b.ringMat.opacity = Math.max(0, 0.9 - b.statusT * 0.35);
        b.head.rotation.z = Math.sin(t * 6) * 0.08;
        b.head.position.y = 1.13 + Math.abs(Math.sin(t * 6)) * 0.05 * Math.max(0, 1 - b.statusT / 3);
      } else {
        b.ringMat.opacity = 0;
        b.head.rotation.z *= 0.9;
        b.head.position.y = 1.13;
      }
      b.g.traverse((o) => {
        if (o.userData.breathe) o.scale.y = 1 + Math.sin(t * 2.2 + b.x) * 0.25;
        if (o.userData.spin) o.rotation.y += dt * 6;
        if (o.userData.sway !== undefined) o.rotation.y = Math.sin(t * 1.3 + (o.userData.sway as number)) * 0.18;
      });
    }

    // Coffee mug
    const mm = this.mugGlow.material as THREE.MeshBasicMaterial;
    mm.opacity = this.coffeeReady ? 0.55 + Math.sin(t * 4) * 0.3 : 0;
    this.mug.position.y = 0.98 + (this.coffeeReady ? Math.abs(Math.sin(t * 3)) * 0.06 : 0);
    for (const st of this.steam) {
      const ph = ((t * 0.5 + (st.userData.phase as number)) % 1);
      st.position.set(0.55 + Math.sin(ph * 6 + t) * 0.06, 1.35 + ph * 0.7, 5.75);
      st.scale.setScalar(0.18 + ph * 0.25);
      (st.material as THREE.SpriteMaterial).opacity = (1 - ph) * 0.6;
    }

    // Particles
    for (let k = this.particles.length - 1; k >= 0; k--) {
      const p = this.particles[k];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.s);
        p.s.material.dispose();
        this.particles.splice(k, 1);
        continue;
      }
      p.v.y -= (p.grow ? 0 : 7) * dt;
      p.s.position.addScaledVector(p.v, dt);
      if (p.grow) p.s.scale.multiplyScalar(1 + p.grow * dt);
      p.s.material.opacity = Math.min(1, (p.life / p.max) * 1.5);
      p.s.material.rotation += dt * 2;
    }
  }

  dispose() {
    disposeTree(this.scene);
    this.owned.forEach((t) => t.dispose());
    this.screenN.dispose();
    this.screenA.dispose();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
