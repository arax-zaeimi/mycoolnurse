// The realistic ward: four bays, a nurses' station and a medication cabinet, seen through the
// nurse's eyes or over her shoulder. The scene only draws and moves; src/game/ward.ts plays it.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { renderer, type SceneCtl } from '../gfx';
import type { Dept } from '../../data/departments';
import type { MonitorKey } from '../../game/round';
import { M, pbr, surface, vinylTex, ceilingTex, wallTex, nightTex, model } from './look';
import {
  part, makeBed, makePatient, makeMonitor, makeIVPole, makePump, makeBag, makeVentilator, makeDialysis, makeSanitizer,
  makeCabinet, makeStation, makeRecliner, makeHeadwall, makeCurtain, makeSign, makeNurse, makeMedItem, type Avatar, type Screen,
} from './props';
import { drawMonitor, drawPump, drawVent, drawDialysis, drawCabinet, type MonitorState } from './screens';

export type ViewMode = 'eyes' | 'follow';
export type HotKind = 'monitor' | 'chart' | 'band' | 'patient' | 'pump' | 'sanitizer' | 'cabinet' | 'machine';

export interface Hotspot {
  kind: HotKind;
  bay: number | null;
  obj: THREE.Object3D;
  /** World point the camera looks at, and where to stand to use it. */
  focus: THREE.Vector3;
  stand: THREE.Vector3;
  label: string;
}

export interface BayView {
  name: string;
  values: Partial<Record<MonitorKey, { v: string; bad: boolean }>>;
  hr: number | null;
  alarm: boolean;
}

// Layout (metres). x: -8..8, z: -6 (back wall, bed heads) .. 6 (front wall).
const W = 8, D = 6, CEIL = 2.9;
const BAY_X = [-6, -2, 2, 6];
const BAY_FRONT = -1.6; // curtain line
/** A bay's zone reaches past its curtain to the entrance, where the hand sanitizer is: you clean your hands as you go in and out. */
const BAY_ZONE = BAY_FRONT + 1.0;
const BED_Z = -4.2;
const EYE = 1.62;
const RADIUS = 0.26;
const REACH = 1.7;
const WALK = 1.5; // m/s

interface Box { x0: number; x1: number; z0: number; z1: number }

export class WardScene implements SceneCtl {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, 1, 0.05, 60);
  realistic = { exposure: 1.05 };
  mode: ViewMode = 'eyes';
  /** Called when the nurse reaches a hotspot she was walking to, or taps one in reach. */
  onUse?: (h: Hotspot) => void;
  onBayChange?: (from: number | null, to: number | null) => void;

  readonly pos = new THREE.Vector3(0, 0, 1.3);
  yaw = 0; // 0 = facing -z (toward the beds)
  pitch = -0.08;
  private move = new THREE.Vector2();
  private walkTo: { p: THREE.Vector3; path: THREE.Vector3[]; h: Hotspot | null; stuck: number; last: THREE.Vector3 } | null = null;
  private inspect: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private bay: number | null = null;
  private boxes: Box[] = [];
  private ray = new THREE.Raycaster();
  private floor: THREE.Mesh;
  private avatar: Avatar;
  private avatarSpeed = 0;
  private held: THREE.Object3D | null = null;
  private heldAnchor = new THREE.Group();
  readonly hotspots: Hotspot[] = [];
  private monitors: { s: Screen; led: THREE.Mesh; state: MonitorState }[] = [];
  private pumps: { s: Screen; drug: string | null; running: boolean; pole: THREE.Object3D; hookY: number; bag: THREE.Object3D | null }[] = [];
  private machines: { s: Screen; kind: 'vent' | 'dialysis' }[] = [];
  private cabinet!: Screen;
  private screenClock = 0;
  private envRT: THREE.WebGLRenderTarget | null = null;
  /** Props a model file can replace: the procedural meshes hide, the kept parts (screens, chart, band, pump) stay. */
  private swaps: { name: string; root: THREE.Object3D; size: number; fit?: 'height' | 'length'; y?: number; keep: THREE.Object3D[] }[] = [];

  constructor(private dept: Dept, private bays: BayView[]) {
    const s = this.scene;
    s.background = new THREE.Color(0x0b0f16);
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    s.environment = this.envRT.texture;
    s.environmentIntensity = 0.55;
    pmrem.dispose();

    s.add(new THREE.HemisphereLight(0xf4f7ff, 0x8a8f86, 0.9));
    const sun = new THREE.DirectionalLight(0xfff6e8, 1.6);
    sun.position.set(3, 9, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 25 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    s.add(sun);

    this.floor = this.buildRoom();
    this.buildStation();
    bays.forEach((b, i) => this.buildBay(i, b));

    this.avatar = makeNurse();
    s.add(this.avatar.root);
    void this.upgradeModels();
    s.add(this.camera);
    this.camera.add(this.heldAnchor);
    this.heldAnchor.position.set(0.2, -0.2, -0.42);
    this.placeCamera(1);
  }

  // ─────────── Building the ward ───────────
  private wall(x: number, z: number, w: number, rotY: number, mat: THREE.Material) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, CEIL), mat);
    m.position.set(x, CEIL / 2, z);
    m.rotation.y = rotY;
    m.receiveShadow = true;
    this.scene.add(m);
    // vinyl wall base
    const base = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.1), pbr(0x5f6b6a, 0.6));
    base.position.set(x, 0.05, z);
    base.rotation.y = rotY;
    base.translateZ(0.002);
    this.scene.add(base);
    return m;
  }

  private buildRoom() {
    const s = this.scene;
    const floorMat = new THREE.MeshStandardMaterial({ map: surface('floor', vinylTex, [W * 2 / 1.5, D * 2 / 1.5]), roughness: 0.35, metalness: 0 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), new THREE.MeshStandardMaterial({ map: surface('ceiling', ceilingTex, [W * 2 / 0.6, D * 2 / 0.6]), roughness: 0.9 }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = CEIL;
    s.add(ceil);
    // light panels
    const panelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfdfcf6, emissiveIntensity: 2.2, roughness: 1 });
    for (let x = -6; x <= 6; x += 4) for (const z of [-4.2, -0.4, 3.2]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), panelMat);
      p.rotation.x = Math.PI / 2;
      p.position.set(x, CEIL - 0.005, z);
      s.add(p);
    }
    const wallMat = new THREE.MeshStandardMaterial({ map: surface('wall', wallTex, [4, 1]), roughness: 0.92 });
    this.wall(0, -D, W * 2, 0, wallMat);
    this.wall(0, D, W * 2, Math.PI, wallMat);
    this.wall(-W, 0, D * 2, Math.PI / 2, wallMat);
    this.wall(W, 0, D * 2, -Math.PI / 2, wallMat);
    // window on the left wall, with the city at night
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.3), new THREE.MeshBasicMaterial({ map: surface('window-night', nightTex), toneMapped: false }));
    win.position.set(-W + 0.01, 1.55, 1.6);
    win.rotation.y = Math.PI / 2;
    s.add(win);
    const frame = part(new THREE.BoxGeometry(0.06, 1.42, 3.32), M.plasticGrey(), -W + 0.03, 1.55, 1.6, s);
    void frame;
    part(new THREE.BoxGeometry(0.06, 1.3, 0.05), M.plasticGrey(), -W + 0.04, 1.55, 1.6, s);
    // double doors on the front wall, a clock and the unit name
    for (const x of [-5.55, -4.45]) {
      part(new THREE.BoxGeometry(1.08, 2.15, 0.05), pbr(0xb7c3cc, 0.5), x, 1.075, D - 0.03, s);
      part(new THREE.BoxGeometry(0.3, 0.4, 0.02), M.glass(), x, 1.55, D - 0.06, s);
      part(new THREE.BoxGeometry(0.04, 0.3, 0.04), M.steel(), x + (x < -5 ? 0.45 : -0.45), 1.05, D - 0.08, s);
    }
    const unit = makeSign([`${this.dept.full}`, 'Night shift'], 2.4, 0.4, this.dept.color);
    unit.position.set(0, 2.35, D - 0.02);
    unit.rotation.y = Math.PI;
    s.add(unit);
    // corner guards and a handrail along the side walls
    for (const x of [-W + 0.03, W - 0.03]) part(new THREE.BoxGeometry(0.04, 0.06, D * 2 - 0.4), pbr(0xb9a58a, 0.5), x, 0.9, 0, s);
    // walls you can't walk through
    this.boxes.push({ x0: -W - 1, x1: -W + 0.06, z0: -D - 1, z1: D + 1 }, { x0: W - 0.06, x1: W + 1, z0: -D - 1, z1: D + 1 },
      { x0: -W - 1, x1: W + 1, z0: -D - 1, z1: -D + 0.06 }, { x0: -W - 1, x1: W + 1, z0: D - 0.06, z1: D + 1 });
    return floor;
  }

  private buildStation() {
    const s = this.scene;
    const st = makeStation(5);
    st.position.set(0, 0, 2.6);
    s.add(st);
    this.boxes.push({ x0: -2.55, x1: 2.55, z0: 2.2, z1: 3.05 });
    const cab = makeCabinet();
    cab.root.position.set(5.2, 0, D - 0.35);
    cab.root.rotation.y = Math.PI;
    s.add(cab.root);
    this.cabinet = cab.screen;
    this.swaps.push({ name: 'cabinet', root: cab.root, size: 1.85, keep: [cab.screen.mesh] });
    this.boxes.push({ x0: 4.7, x1: 5.7, z0: D - 0.7, z1: D });
    this.hotspots.push({
      kind: 'cabinet', bay: null, obj: cab.root, label: 'Medication cabinet',
      focus: new THREE.Vector3(5.2, 1.55, D - 0.35), stand: new THREE.Vector3(5.2, 0, D - 1.35),
    });
    // a med cart and a linen cart by the station
    const cart = new THREE.Group();
    part(new THREE.BoxGeometry(0.7, 0.95, 0.5), pbr(0x3c79c4, 0.5), 0, 0.55, 0, cart);
    for (let i = 0; i < 4; i++) part(new THREE.BoxGeometry(0.66, 0.02, 0.02), M.steel(), 0, 0.3 + i * 0.2, 0.26, cart);
    for (const x of [-0.3, 0.3]) for (const z of [-0.2, 0.2]) part(new THREE.SphereGeometry(0.04, 8, 6), M.rubber(), x, 0.04, z, cart);
    cart.position.set(3.9, 0, D - 0.4);
    s.add(cart);
    this.boxes.push({ x0: 3.5, x1: 4.3, z0: D - 0.7, z1: D });
  }

  private buildBay(i: number, b: BayView) {
    const s = this.scene;
    const cx = BAY_X[i];
    const bed = makeBed();
    bed.root.position.set(cx, 0, BED_Z);
    s.add(bed.root);
    this.swaps.push({ name: 'bed', root: bed.root, size: 1.15, keep: [bed.chart] });
    this.boxes.push({ x0: cx - 0.55, x1: cx + 0.55, z0: BED_Z - 1.1, z1: BED_Z + 1.1 });
    const pt = makePatient(i * 3 + b.name.length);
    pt.root.position.set(cx, 0, BED_Z);
    s.add(pt.root);
    this.swaps.push({ name: 'patient', root: pt.root, size: 1.75, fit: 'length', y: 0.66, keep: [pt.band] });

    const hw = makeHeadwall();
    hw.position.set(cx, 1.45, -D + 0.04);
    s.add(hw);
    const sign = makeSign([`Bed ${i + 1}`, b.name], 0.7, 0.24, this.dept.color);
    sign.position.set(cx, 2.0, -D + 0.02);
    s.add(sign);

    // Monitor on a wall arm, angled toward the foot of the bed.
    const mon = makeMonitor();
    mon.root.position.set(cx - 0.95, 1.78, -D + 0.62);
    mon.root.rotation.y = 0.35;
    s.add(mon.root);
    this.swaps.push({ name: 'monitor', root: mon.root, size: 0.36, y: -0.18, keep: [mon.screen.mesh, mon.led] });
    this.monitors.push({ s: mon.screen, led: mon.led, state: { bed: i, name: b.name, values: b.values, hr: b.hr, alarm: b.alarm, silenced: false, given: false } });

    // IV pole with a pump on the right of the head of the bed.
    const pole = makeIVPole();
    pole.root.position.set(cx + 0.78, 0, BED_Z - 0.75);
    s.add(pole.root);
    const pump = makePump();
    pump.root.position.set(0.12, 1.15, 0);
    pump.root.rotation.y = -0.6;
    pole.root.add(pump.root);
    this.swaps.push({ name: 'ivpole', root: pole.root, size: 2.1, keep: [pump.root] });
    this.pumps.push({ s: pump.screen, drug: null, running: false, pole: pole.root, hookY: pole.hookY, bag: null });
    this.boxes.push({ x0: cx + 0.55, x1: cx + 1.05, z0: BED_Z - 1.0, z1: BED_Z - 0.5 });

    // Unit equipment on the left: a ventilator in ICU, a dialysis machine in Hemodialysis.
    if (this.dept.prop === 'vent' || this.dept.prop === 'dialysis') {
      const m = this.dept.prop === 'vent' ? makeVentilator() : makeDialysis();
      m.root.position.set(cx - 1.35, 0, BED_Z - 0.6);
      m.root.rotation.y = 0.5;
      s.add(m.root);
      this.swaps.push({ name: this.dept.prop === 'vent' ? 'ventilator' : 'dialysis', root: m.root, size: 1.55, keep: [m.screen.mesh] });
      this.machines.push({ s: m.screen, kind: this.dept.prop === 'vent' ? 'vent' : 'dialysis' });
      this.boxes.push({ x0: cx - 1.65, x1: cx - 1.05, z0: BED_Z - 0.9, z1: BED_Z - 0.3 });
      this.hotspots.push({
        kind: 'machine', bay: i, obj: m.root, label: this.dept.prop === 'vent' ? 'Ventilator' : 'Dialysis machine',
        focus: new THREE.Vector3(cx - 1.3, 1.35, BED_Z - 0.5), stand: new THREE.Vector3(cx - 1.1, 0, BED_Z + 0.6),
      });
    }
    const chair = makeRecliner();
    chair.position.set(cx + 1.45, 0, BED_Z + 0.9);
    chair.rotation.y = -Math.PI / 2 - 0.3;
    s.add(chair);
    this.swaps.push({ name: 'recliner', root: chair, size: 1.05, keep: [] });
    this.boxes.push({ x0: cx + 1.1, x1: cx + 1.85, z0: BED_Z + 0.5, z1: BED_Z + 1.3 });

    // Curtains between bays, and the front curtain pulled back.
    if (i > 0) {
      const div = makeCurtain(D + BAY_FRONT);
      div.position.set(cx - 2, 0, -D);
      div.rotation.y = -Math.PI / 2;
      s.add(div);
      this.boxes.push({ x0: cx - 2.05, x1: cx - 1.95, z0: -D, z1: BAY_FRONT });
    }
    const front = makeCurtain(0.7);
    front.position.set(cx - 1.95, 0, BAY_FRONT);
    s.add(front);

    // Hand sanitizer at the bay entrance.
    const san = makeSanitizer();
    san.position.set(cx - 1.72, 1.2, BAY_FRONT - 0.02);
    san.rotation.y = 0;
    const post = part(new THREE.BoxGeometry(0.06, 2.8, 0.06), M.plasticGrey(), cx - 1.72, 1.4, BAY_FRONT - 0.08, s);
    void post;
    s.add(san);
    this.boxes.push({ x0: cx - 1.78, x1: cx - 1.66, z0: BAY_FRONT - 0.12, z1: BAY_FRONT - 0.03 });

    const near = new THREE.Vector3(cx + 0.85, 0, BED_Z + 0.25);
    this.hotspots.push(
      { kind: 'monitor', bay: i, obj: mon.root, label: 'Monitor', focus: mon.root.position.clone(), stand: new THREE.Vector3(cx - 0.8, 0, BED_Z + 0.4) },
      { kind: 'chart', bay: i, obj: bed.chart, label: 'Chart', focus: new THREE.Vector3(cx, 0.86, BED_Z + 1.09), stand: new THREE.Vector3(cx, 0, BED_Z + 1.75) },
      { kind: 'band', bay: i, obj: pt.band, label: 'Wristband', focus: new THREE.Vector3(cx + 0.25, 0.94, BED_Z + 0.06), stand: near },
      { kind: 'patient', bay: i, obj: pt.root, label: b.name, focus: new THREE.Vector3(cx, 0.9, BED_Z - 0.6), stand: near },
      { kind: 'pump', bay: i, obj: pump.root, label: 'IV pump', focus: new THREE.Vector3(cx + 0.9, 1.15, BED_Z - 0.75), stand: new THREE.Vector3(cx + 0.95, 0, BED_Z + 0.1) },
      { kind: 'sanitizer', bay: i, obj: san, label: 'Hand sanitizer', focus: new THREE.Vector3(cx - 1.72, 1.2, BAY_FRONT), stand: new THREE.Vector3(cx - 1.5, 0, BAY_FRONT + 0.55) },
    );
  }

  /** Swap in model files (src/assets/real/models) where there are any. */
  private async upgradeModels() {
    for (const sw of this.swaps) {
      const m = await model(sw.name, sw.size, sw.fit);
      if (!m || !sw.root.parent) continue;
      for (const k of sw.keep) sw.root.attach(k); // keep live screens etc. where they are in the world
      for (const c of [...sw.root.children]) if (!sw.keep.includes(c)) c.visible = false;
      m.root.position.y += sw.y ?? 0;
      sw.root.add(m.root);
    }
    const nurse = await model('nurse', 1.68);
    if (nurse) {
      this.scene.remove(this.avatar.root);
      const mixer = new THREE.AnimationMixer(nurse.root);
      const clips = nurse.gltf.animations;
      const walk = clips.find((c) => /walk/i.test(c.name)) ?? clips[0];
      const idle = clips.find((c) => /idle/i.test(c.name));
      const walkA = walk ? mixer.clipAction(walk) : null;
      const idleA = idle ? mixer.clipAction(idle) : null;
      walkA?.play();
      idleA?.play();
      const root = new THREE.Group();
      root.add(nurse.root);
      this.avatar = {
        root,
        hand: root,
        update(dt, speed) {
          const k = Math.min(1, speed / 1.2);
          if (walkA) walkA.weight = idleA ? k : 1, walkA.timeScale = idleA ? 1 : k;
          if (idleA) idleA.weight = 1 - k;
          mixer.update(dt);
        },
      };
      this.scene.add(root);
    }
  }

  // ─────────── Game hooks ───────────
  setMode(m: ViewMode) {
    this.mode = m;
    this.placeCamera(1);
  }

  setMove(x: number, y: number) {
    this.move.set(x, y);
    if (x || y) this.walkTo = null;
  }

  look(dx: number, dy: number) {
    if (this.inspect) return;
    this.yaw -= dx * 0.0065;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.005, -1.1, 0.7);
  }

  /** Tap at a screen point: use or walk to a hotspot, or walk to a spot on the floor. */
  tap(ndc: THREE.Vector2): Hotspot | null {
    if (this.inspect) return null;
    this.ray.setFromCamera(ndc, this.camera);
    // The nearest surface wins, so walls, curtains and beds hide what's behind them.
    const hits = this.ray.intersectObjects(this.scene.children, true).filter((h) => !this.isHeld(h.object) && (h.object as THREE.Mesh).isMesh);
    const hit = hits[0];
    if (!hit) return null;
    if (hit.object === this.floor) {
      if (hit.distance > 0.3) this.walkTo = this.route(hit.point.clone().setY(0), null);
      return null;
    }
    // patient vs. wristband: the band is part of the patient, so prefer the more specific hotspot
    const owner = this.hotspots
      .filter((h) => this.owns(h.obj, hit.object))
      .sort((a, b) => (a.kind === 'band' ? -1 : b.kind === 'band' ? 1 : 0))[0];
    if (owner) this.goUse(owner);
    return owner ?? null;
  }

  private owns(root: THREE.Object3D, o: THREE.Object3D | null) {
    while (o) { if (o === root) return true; o = o.parent; }
    return false;
  }

  private isHeld(o: THREE.Object3D) {
    return this.owns(this.heldAnchor, o) || (!!this.held && this.owns(this.held, o));
  }

  /** Use a hotspot now if it's in reach, else walk to where you'd stand to use it. */
  goUse(h: Hotspot) {
    if (this.inReach(h)) { this.faceTo(h.focus); this.onUse?.(h); return; }
    this.walkTo = this.route(h.stand.clone(), h);
  }

  inReach(h: Hotspot) {
    const dx = h.focus.x - this.pos.x, dz = h.focus.z - this.pos.z;
    return Math.hypot(dx, dz) <= REACH || this.pos.distanceTo(h.stand) < 0.45;
  }

  /** Bring the camera close to read a screen or a label. */
  focusOn(h: Hotspot) {
    const dir = new THREE.Vector3(h.stand.x - h.focus.x, 0, h.stand.z - h.focus.z).normalize();
    // Close enough to read, far enough that the whole thing fits the width of the screen.
    const width: Record<HotKind, number> = { monitor: 0.5, pump: 0.3, band: 0.32, chart: 0.36, cabinet: 0.6, machine: 0.5, sanitizer: 0.3, patient: 0.9 };
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const dist = Math.max(0.35, width[h.kind] / (0.9 * 2 * tanH * Math.min(this.camera.aspect, 1.4)));
    const pos = h.focus.clone().addScaledVector(dir, dist);
    pos.y = h.focus.y + (h.kind === 'band' ? 0.3 : h.kind === 'chart' ? 0.12 : 0.05);
    if (h.kind === 'monitor') {
      // look square at the screen: in front of it along its facing
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(h.obj.getWorldQuaternion(new THREE.Quaternion()));
      pos.copy(h.focus).addScaledVector(n, dist);
    }
    // Aim a little low so the thing sits in the top half of the screen, above the bottom sheet.
    const drop = pos.distanceTo(h.focus) * 0.5 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.inspect = { pos, look: h.focus.clone().setY(h.focus.y - drop) };
  }

  endFocus() { this.inspect = null; }

  hold(item: { shape: 'capsule' | 'vial' | 'bag' | 'puffer'; name: string; color: string } | null) {
    if (this.held) this.held.removeFromParent();
    this.held = item ? makeMedItem(item.shape, item.name, item.color) : null;
    if (this.held) {
      // Draw what's in hand over everything, so a bed rail never hides it.
      this.held.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.renderOrder = 10;
        // its own copies: the cached materials are shared with the rest of the ward
        m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((x) => { x.depthTest = this.mode !== 'eyes'; });
        m.castShadow = false;
      });
      this.held.scale.setScalar((this.mode === 'eyes' ? 1 : 1.3) * (item!.shape === 'bag' ? 0.6 : 1));
      (this.mode === 'eyes' ? this.heldAnchor : this.avatar.hand).add(this.held);
      if (this.mode !== 'eyes') this.held.position.set(0, -0.06, 0.04);
      this.held.rotation.set(0, this.mode === 'eyes' ? -0.4 : 0, 0);
    }
  }

  setMonitor(bay: number, patch: Partial<MonitorState>) { Object.assign(this.monitors[bay].state, patch); }

  hangBag(bay: number, name: string, color: string) {
    const p = this.pumps[bay];
    p.bag?.removeFromParent();
    p.bag = makeBag(name, color);
    p.bag.position.set(0.06, p.hookY, 0);
    p.pole.add(p.bag);
    p.drug = name;
  }

  startPump(bay: number) { this.pumps[bay].running = true; }
  pumpState(bay: number) { return { drug: this.pumps[bay].drug, running: this.pumps[bay].running }; }

  /** Screen position of a world point (for HUD labels). */
  project(p: THREE.Vector3, w: number, h: number) {
    const v = p.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, visible: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 };
  }

  /** The hotspot in the middle of the view and in reach, for the "use" prompt. */
  aimed(): Hotspot | null {
    if (this.inspect) return null;
    this.ray.setFromCamera(new THREE.Vector2(0, -0.1), this.camera);
    const hits = this.ray.intersectObjects(this.hotspots.map((h) => h.obj), true);
    for (const hit of hits) {
      const h = this.hotspots.find((x) => this.owns(x.obj, hit.object));
      if (h && this.inReach(h)) return h;
    }
    return null;
  }

  currentBay() { return this.bay; }

  // ─────────── Movement ───────────
  private blocked(x: number, z: number) {
    return this.boxes.some((b) => x > b.x0 - RADIUS && x < b.x1 + RADIUS && z > b.z0 - RADIUS && z < b.z1 + RADIUS);
  }

  private step(dx: number, dz: number) {
    const nx = this.pos.x + dx, nz = this.pos.z + dz;
    if (!this.blocked(nx, this.pos.z)) this.pos.x = nx;
    if (!this.blocked(this.pos.x, nz)) this.pos.z = nz;
  }

  // ─────────── Path finding: A* on a 0.2 m grid around the furniture ───────────
  private route(to: THREE.Vector3, h: Hotspot | null) {
    const path = this.findPath(this.pos, to) ?? [to];
    return { p: path[path.length - 1], path, h, stuck: 0, last: this.pos.clone() };
  }

  private findPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] | null {
    const C = 0.2, nx = Math.round((W * 2) / C), nz = Math.round((D * 2) / C);
    const cell = (x: number, z: number) => [Math.floor((x + W) / C), Math.floor((z + D) / C)] as const;
    const center = (i: number, j: number) => new THREE.Vector3(-W + (i + 0.5) * C, 0, -D + (j + 0.5) * C);
    const free = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz && !this.blocked(-W + (i + 0.5) * C, -D + (j + 0.5) * C);
    let [ti, tj] = cell(to.x, to.z);
    if (!free(ti, tj)) {
      // the nearest free cell to the target
      let best: [number, number] | null = null, bd = Infinity;
      for (let r = 1; r < 12 && !best; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
        if (free(ti + di, tj + dj) && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = [ti + di, tj + dj]; }
      }
      if (!best) return null;
      [ti, tj] = best;
    }
    const [si, sj] = cell(from.x, from.z);
    const key = (i: number, j: number) => j * nx + i;
    const g = new Map<number, number>([[key(si, sj), 0]]);
    const came = new Map<number, number>();
    const open: [number, number, number][] = [[Math.hypot(ti - si, tj - sj), si, sj]];
    const closed = new Set<number>();
    while (open.length) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
      const [, i, j] = open.splice(bi, 1)[0];
      const k0 = key(i, j);
      if (closed.has(k0)) continue;
      closed.add(k0);
      if (i === ti && j === tj) {
        const cells: [number, number][] = [];
        let k = k0;
        while (k !== undefined) { cells.unshift([k % nx, Math.floor(k / nx)]); k = came.get(k)!; }
        // keep only the turns: drop points we can see past
        const pts = cells.map(([a, b]) => center(a, b));
        if (!this.blocked(to.x, to.z)) pts[pts.length - 1] = to.clone();
        const out: THREE.Vector3[] = [];
        let anchor = from.clone();
        for (let n = 1; n < pts.length; n++) {
          if (!this.clearLine(anchor, pts[n])) { out.push(pts[n - 1]); anchor = pts[n - 1]; }
        }
        out.push(pts[pts.length - 1]);
        return out;
      }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const a = i + di, b = j + dj;
        if (!free(a, b) || (di && dj && (!free(i + di, j) || !free(i, j + dj)))) continue;
        const kk = key(a, b);
        const ng = g.get(k0)! + (di && dj ? 1.414 : 1);
        if (ng < (g.get(kk) ?? Infinity)) {
          g.set(kk, ng);
          came.set(kk, k0);
          open.push([ng + Math.hypot(ti - a, tj - b), a, b]);
        }
      }
    }
    return null;
  }

  private clearLine(a: THREE.Vector3, b: THREE.Vector3) {
    const n = Math.ceil(a.distanceTo(b) / 0.1);
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      if (this.blocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }

  private faceTo(p: THREE.Vector3) {
    this.yaw = Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z));
    const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    this.pitch = THREE.MathUtils.clamp(Math.atan2(p.y - EYE, Math.max(d, 0.3)), -1.1, 0.7);
  }

  private updateMove(dt: number) {
    const before = this.pos.clone();
    if (this.inspect) { this.avatarSpeed = 0; return; }
    if (this.move.lengthSq() > 0.0004) {
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const v = fwd.multiplyScalar(this.move.y).add(right.multiplyScalar(this.move.x)).multiplyScalar(WALK * dt);
      this.step(v.x, v.z);
    } else if (this.walkTo) {
      const w = this.walkTo;
      // next waypoint
      while (w.path.length > 1 && Math.hypot(w.path[0].x - this.pos.x, w.path[0].z - this.pos.z) < 0.15) w.path.shift();
      const wp = w.path[0] ?? w.p;
      const to = new THREE.Vector3(wp.x - this.pos.x, 0, wp.z - this.pos.z);
      const dist = to.length();
      const last = w.path.length <= 1;
      const arrived = last && (dist < 0.12 || (w.h && this.inReach(w.h) && dist < 0.6));
      if (arrived) {
        this.walkTo = null;
        if (w.h) { this.faceTo(w.h.focus); this.onUse?.(w.h); }
      } else {
        to.normalize();
        // turn toward where we're going, smoothly
        const want = Math.atan2(-to.x, -to.z);
        let d = want - this.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.yaw += d * Math.min(1, dt * 6);
        this.pitch += (-0.1 - this.pitch) * Math.min(1, dt * 3);
        this.step(to.x * Math.min(dist, WALK * dt), to.z * Math.min(dist, WALK * dt));
        w.stuck += dt;
        if (w.stuck > 0.6) {
          if (this.pos.distanceTo(w.last) < 0.08) {
            this.walkTo = null;
            if (w.h && Math.hypot(w.h.focus.x - this.pos.x, w.h.focus.z - this.pos.z) < REACH * 1.5) { this.faceTo(w.h.focus); this.onUse?.(w.h); }
          }
          w.stuck = 0;
          w.last.copy(this.pos);
        }
      }
    }
    this.avatarSpeed = this.pos.distanceTo(before) / Math.max(dt, 1e-3);
    const inBay = this.pos.z < BAY_ZONE ? BAY_X.findIndex((cx) => Math.abs(this.pos.x - cx) < 2) : -1;
    const now = inBay >= 0 && inBay < this.bays.length ? inBay : null;
    if (now !== this.bay) {
      const prev = this.bay;
      this.bay = now;
      this.onBayChange?.(prev, now);
    }
  }

  private placeCamera(k: number) {
    let pos: THREE.Vector3, look: THREE.Vector3;
    const fwd = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    if (this.inspect) {
      pos = this.inspect.pos;
      look = this.inspect.look;
    } else if (this.mode === 'eyes') {
      pos = new THREE.Vector3(this.pos.x, EYE, this.pos.z);
      look = pos.clone().add(fwd);
    } else {
      const back = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      pos = new THREE.Vector3(this.pos.x, 2.15 - this.pitch * 0.6, this.pos.z).addScaledVector(back, 2.1).addScaledVector(side, 0.35);
      pos.x = THREE.MathUtils.clamp(pos.x, -W + 0.3, W - 0.3);
      pos.z = THREE.MathUtils.clamp(pos.z, -D + 0.3, D - 0.3);
      look = new THREE.Vector3(this.pos.x, 1.35, this.pos.z).addScaledVector(fwd.clone().setY(0).normalize(), 1.2).setY(1.3 + this.pitch * 1.2);
    }
    this.camPos.lerp(pos, k);
    this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  // ─────────── SceneCtl ───────────
  update(dt: number, t: number) {
    this.updateMove(dt);
    const a = this.avatar.root;
    a.position.set(this.pos.x, 0, this.pos.z);
    a.rotation.y = this.yaw + Math.PI;
    a.visible = this.mode === 'follow' || !!this.inspect;
    this.avatar.update(dt, this.avatarSpeed);
    this.heldAnchor.visible = this.mode === 'eyes' && !this.inspect;
    const k = this.inspect ? 1 - Math.exp(-dt * 6) : this.mode === 'eyes' ? 1 : 1 - Math.exp(-dt * 8);
    this.placeCamera(k);
    if (this.held) this.held.rotation.y += this.mode === 'eyes' ? 0 : dt * 0.5;

    // Redraw the screens about 20 times a second.
    this.screenClock += dt;
    if (this.screenClock < 0.05) return;
    this.screenClock = 0;
    for (const m of this.monitors) {
      drawMonitor(m.s.ctx, m.s.canvas.width, m.s.canvas.height, m.state, t);
      m.s.tex.needsUpdate = true;
      const on = m.state.alarm && !m.state.silenced && !m.state.given && Math.floor(t * 2) % 2 === 0;
      (m.led.material as THREE.MeshStandardMaterial).emissive.setHex(on ? 0xff2020 : 0x000000);
    }
    this.pumps.forEach((p) => { drawPump(p.s.ctx, p.s.canvas.width, p.s.canvas.height, p, t); p.s.tex.needsUpdate = true; });
    for (const m of this.machines) {
      if (m.kind === 'vent') drawVent(m.s.ctx, m.s.canvas.width, m.s.canvas.height, t);
      else drawDialysis(m.s.ctx, m.s.canvas.width, m.s.canvas.height, t);
      m.s.tex.needsUpdate = true;
    }
    drawCabinet(this.cabinet.ctx, this.cabinet.canvas.width, this.cabinet.canvas.height, this.bays.map((b) => b.name), t);
    this.cabinet.tex.needsUpdate = true;
  }

  resize(w: number, h: number) {
    this.camera.aspect = w / h;
    // Wider view on tall phones so the bedside still fits.
    this.camera.fov = w / h < 0.7 ? 70 : 60;
    this.camera.updateProjectionMatrix();
    // What's in hand sits in the lower right of the view, whatever the screen shape.
    const d = 0.42, halfH = d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), halfW = halfH * this.camera.aspect;
    this.heldAnchor.position.set(halfW * 0.55, -halfH * 0.55, -d);
  }

  onTap() { /* taps come from the HUD's touch layer, see ward.ts */ }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
    });
    this.envRT?.dispose();
  }
}
