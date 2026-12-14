// The realistic 3D unit: bays (bed, patient, monitor, IV pump) along the back wall, a nurses'
// station with the charting workstation, and the nurses walking or running between them. Sizes
// are in metres. The room is built here in code; the people and equipment are the Meshy models.
//
//   back wall (z = -4.6)   [bay 1]  curtain  [bay 2]  curtain  [bay 3] …
//                          corridor (z = CORRIDOR)
//   front (camera side)            nurses' station
//
// A solo shift has two bays. A co-op shift has more, and every nurse in it walks the same unit,
// each in her own scrub colour with her initials over her head.
import * as THREE from 'three';
import { SceneCtl, canvasTexture, glowTexture, disposeTree } from './gfx';
import { ModelNurse } from './modelNurse';
import { Patient, type PatientState } from './patient';
import { loadModel, instance, fitted, type ModelName } from './models';
import { MonitorScreen, PumpScreen, ChartScreen, SCREENS, type Reading, type ChartLine } from './devices';

export type Pick = { kind: 'bed' | 'monitor' | 'pump'; bed: number } | { kind: 'station' };
export type Spot = { kind: 'bed'; bed: number } | { kind: 'station' } | { kind: 'home' };
export type View = { kind: 'overview' } | { kind: 'bed' | 'monitor' | 'pump'; bed: number } | { kind: 'station' };
export type BedStatus = 'empty' | 'calm' | 'waiting' | 'crisis' | 'closed';

/** Bed centres along x: the solo unit's two, or evenly spaced for a bigger co-op unit. */
function bedXs(n: number): number[] {
  if (n <= 2) return [-2.6, 2.6];
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * BAY_W);
}
const BAY_W = 3.9;
const BED_Z = -2.75;
const BED_LEN = 2.15;
const CORRIDOR = -0.55;
/** The workstation, and where the nurse stands to use it: beside it, so the camera sees the screen. */
const WORKSTATION_SOLO = new THREE.Vector3(3.6, 0, 0.85);
const HOME = new THREE.Vector3(0, 0, 0.3);
/** Side by side at the entrance, in view: 0, left, right, further left… */
const homeSlot = (k: number) => HOME.clone().add(new THREE.Vector3((k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.95, 0, 0));
const NURSE_H = 1.68;
const MONITOR_H = 1.55;
const PUMP_H = 1.85;
const WS_H = 1.35;
const STATUS_COLOR: Record<BedStatus, number> = { empty: 0x000000, calm: 0x2ee6c5, waiting: 0xffb020, crisis: 0xff3b4d, closed: 0x000000 };
/** Where nurses stand at a bed: the first beside it, the next ones around it. Offsets from the bed centre, and which way they face. */
const BED_SPOTS: { dx: number; dz: number; face: number }[] = [
  { dx: 1.0, dz: 0.25, face: -Math.PI / 2 }, { dx: 0.35, dz: 1.55, face: Math.PI }, { dx: -0.45, dz: 1.55, face: Math.PI }, { dx: 1.1, dz: 1.2, face: -Math.PI * 0.75 },
];

/** A nurse who walks the unit: the player, or a teammate in a co-op shift. */
export interface Walker {
  id: string;
  nurse: ModelNurse;
  path: THREE.Vector3[];
  arrive: (() => void) | null;
  running: boolean;
  faceAtEnd: number;
  spot: Spot;
  badge: THREE.Sprite | null;
}

interface Bay {
  x: number;
  slot: THREE.Group;
  patient: Patient | null;
  /** The patient's model, kept so the bed can rebuild them once it knows its mattress height. */
  patientModel: ModelName;
  mattressY: number;
  monitor: MonitorScreen;
  monitorObj: THREE.Group;
  pump: PumpScreen;
  pumpObj: THREE.Group;
  halo: THREE.Mesh;
  status: BedStatus;
}

export class WardScene implements SceneCtl {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.05, 120);
  nurse: ModelNurse;
  bays: Bay[] = [];
  chart = new ChartScreen(WS_H);
  /** The player (always first) and teammates. */
  walkers = new Map<string, Walker>();
  private me: Walker;
  private bedX: number[];
  private width: number;
  private workstation: THREE.Vector3;
  private station: THREE.Vector3;
  /** Fraction of the screen covered by the bottom panel: the 3D view centres above it. */
  panel = 0.45;
  /** Fraction of the width covered by a side panel (wide screens): the view centres beside it. */
  side = 0;
  /** Fraction covered by the top bar: close-ups (the monitor) keep clear of it too. */
  top = 0;
  onPick?: (p: Pick) => void;
  private stationObj = new THREE.Group();
  private view: View = { kind: 'overview' };
  private w = 1;
  private h = 1;
  private camPos = new THREE.Vector3(0, 14, 12);
  private camTarget = new THREE.Vector3(0, 0, -1);
  private ray = new THREE.Raycaster();
  private tmp = new THREE.Vector3();

  /** `beds`: 2 for a solo shift, more for co-op. `scrub`: the player's colour (co-op). */
  constructor(beds = 2, scrub?: string) {
    const s = this.scene;
    this.bedX = bedXs(beds);
    this.width = beds <= 2 ? 13 : Math.max(13, beds * BAY_W + 2.6);
    // Solo: the station to the right, as it always was. Co-op: in the middle, nearest to every bed.
    this.workstation = beds <= 2 ? WORKSTATION_SOLO.clone() : new THREE.Vector3(0.9, 0, 1.15);
    this.station = this.workstation.clone().add(new THREE.Vector3(0.55, 0, 0.6));
    this.nurse = new ModelNurse(NURSE_H, scrub);
    this.me = this.makeWalker('me', this.nurse);
    s.background = new THREE.Color(0x1a2238);
    s.add(new THREE.HemisphereLight(0xf4f7ff, 0x6a6f80, 1.9));
    const sun = new THREE.DirectionalLight(0xfff6ea, 2.2);
    sun.position.set(4, 9, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 30 });
    sun.shadow.bias = -0.0005;
    s.add(sun);
    this.buildRoom();
    this.bedX.forEach((x, i) => this.bays.push(this.buildBay(x, i)));
    this.buildStation();
    this.nurse.root.position.copy(HOME);
    this.nurse.root.rotation.y = Math.PI;
    s.add(this.nurse.root);
  }

  private makeWalker(id: string, nurse: ModelNurse): Walker {
    const w: Walker = { id, nurse, path: [], arrive: null, running: false, faceAtEnd: Math.PI, spot: { kind: 'home' }, badge: null };
    this.walkers.set(id, w);
    return w;
  }

  // ── Teammates (co-op) ──

  /** Adds a teammate, standing at the unit's entrance. */
  addMate(id: string, color: string, initials: string) {
    if (this.walkers.has(id)) return this.setMate(id, color, initials);
    const n = new ModelNurse(NURSE_H, color);
    n.root.position.copy(homeSlot(this.walkers.size + 1));
    n.root.rotation.y = Math.PI;
    this.scene.add(n.root);
    const w = this.makeWalker(id, n);
    this.setBadge(w, color, initials);
  }

  setMate(id: string, color: string, initials: string) {
    const w = this.walkers.get(id);
    if (!w) return;
    w.nurse.setScrub(color);
    this.setBadge(w, color, initials);
  }

  removeMate(id: string) {
    const w = this.walkers.get(id);
    if (!w || w === this.me) return;
    this.scene.remove(w.nurse.root);
    disposeTree(w.nurse.root);
    this.walkers.delete(id);
  }

  /** The player's own badge (co-op only), with her colour. */
  setMe(color: string, initials: string) {
    this.nurse.setScrub(color);
    this.setBadge(this.me, color, initials);
  }

  private setBadge(w: Walker, color: string, initials: string) {
    const tex = canvasTexture(128, 128, (c, wd, h) => {
      c.beginPath(); c.arc(wd / 2, h / 2, 56, 0, Math.PI * 2);
      c.fillStyle = color; c.fill();
      c.lineWidth = 8; c.strokeStyle = '#fff'; c.stroke();
      c.fillStyle = '#fff'; c.font = '700 50px Fredoka, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(initials.slice(0, 2), wd / 2, h / 2 + 3);
    });
    if (w.badge) { (w.badge.material as THREE.SpriteMaterial).map?.dispose(); (w.badge.material as THREE.SpriteMaterial).map = tex; (w.badge.material as THREE.SpriteMaterial).needsUpdate = true; return; }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.setScalar(0.42);
    sp.position.y = NURSE_H + 0.32;
    sp.renderOrder = 10;
    w.nurse.root.add(sp);
    w.badge = sp;
  }

  /** Where a nurse is on the screen (px), for speech bubbles over her head. */
  nurseAnchor(id: string) {
    const w = id === 'me' ? this.me : this.walkers.get(id);
    if (!w) return null;
    const v = this.tmp.copy(w.nurse.root.position).setY(NURSE_H + 0.62).project(this.camera);
    return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, visible: v.z < 1 && Math.abs(v.x) <= 1.05 && Math.abs(v.y) <= 1.05 };
  }

  // ── Building the unit ──

  private buildRoom() {
    const s = this.scene;
    const mat = (color: number, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough });
    const tiles = canvasTexture(256, 256, (c, w, h) => {
      c.fillStyle = '#d9dee4'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#cfd5dc'; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2);
      c.strokeStyle = '#bfc6ce'; c.lineWidth = 2; c.strokeRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(120,130,140,${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    const W = this.width, half = W / 2;
    tiles.repeat.set(W, 10);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, 10), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.55 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -0.3;
    floor.receiveShadow = true;
    s.add(floor);

    const box = (w: number, h: number, d: number, color: number, x: number, y: number, z: number, rough?: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, rough));
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      s.add(m);
      return m;
    };
    box(W, 2.7, 0.15, 0xe8ecf0, 0, 1.35, -4.68);               // back wall
    box(0.15, 2.7, 9.6, 0xe3e8ed, -half, 1.35, -0.1);          // side walls
    box(0.15, 2.7, 9.6, 0xe3e8ed, half, 1.35, -0.1);
    box(W, 0.12, 0.17, 0x9aa6b2, 0, 0.06, -4.6);               // skirting

    // Curtains between the bays, on their tracks.
    const xs = this.bedX;
    const between = xs.slice(1).map((x, i) => (x + xs[i]) / 2);
    const curtainMat = new THREE.MeshStandardMaterial({ color: 0xa9d3cc, roughness: 1 });
    for (const cx of between) {
      const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.0, 3.0), curtainMat);
      curtain.position.set(cx, 1.15, -3.1);
      curtain.castShadow = curtain.receiveShadow = true;
      s.add(curtain);
      box(0.04, 0.04, 3.2, 0x8a96a3, cx, 2.2, -3.1);
    }

    // Windows (night) between the headwalls.
    const windows = xs.length <= 2 ? [-5.2, 0, 5.2] : [xs[0] - BAY_W / 2, ...between, xs[xs.length - 1] + BAY_W / 2].filter((x) => Math.abs(x) < half - 0.8);
    for (const x of windows) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), new THREE.MeshBasicMaterial({ color: 0x1b2a55 }));
      win.position.set(x, 1.75, -4.59);
      s.add(win);
      box(1.5, 0.06, 0.08, 0xc8d0d8, x, 1.24, -4.56);
    }

    // Headwalls: gas outlets and the bed number.
    xs.forEach((x, i) => {
      box(1.7, 0.55, 0.06, 0xc5d3e0, x, 1.45, -4.57);
      [[0x2bb34a, -0.45], [0xf2f2f2, -0.25], [0x222222, 0.25]].forEach(([c, dx]) => {
        const o = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12), mat(c as number, 0.4));
        o.rotation.x = Math.PI / 2;
        o.position.set(x + (dx as number), 1.45, -4.52);
        s.add(o);
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshBasicMaterial({
        map: canvasTexture(160, 100, (c, w, h) => { c.fillStyle = '#1d4f91'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '700 64px system-ui'; c.textAlign = 'center'; c.fillText(String(i + 1), w / 2, 76); }),
      }));
      sign.position.set(x, 2.15, -4.59);
      s.add(sign);
    });

    // Nurses' station counter, behind the workstation.
    const dx = this.workstation.x - WORKSTATION_SOLO.x, dz = this.workstation.z - WORKSTATION_SOLO.z;
    box(3.2, 1.05, 0.7, 0xf2f2f2, 3.6 + dx, 0.525, 3.1 + dz);
    box(3.3, 0.06, 0.85, 0xa57f5a, 3.6 + dx, 1.08, 3.05 + dz, 0.6);
    box(0.7, 1.05, 1.6, 0xf2f2f2, 5.55 + dx, 0.525, 2.25 + dz);
    box(0.85, 0.06, 1.7, 0xa57f5a, 5.55 + dx, 1.08, 2.25 + dz, 0.6);
  }

  private buildBay(x: number, i: number): Bay {
    // The bed's own space: +X to the head of the bed. Turned so the head is against the wall.
    const slot = new THREE.Group();
    slot.position.set(x, 0, BED_Z);
    slot.rotation.y = Math.PI / 2;
    slot.userData.pick = { kind: 'bed', bed: i } satisfies Pick;
    this.scene.add(slot);

    const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: glowTexture, color: 0x2ee6c5, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(x, 0.015, BED_Z);
    halo.raycast = () => {};
    this.scene.add(halo);

    const monitor = new MonitorScreen(MONITOR_H);
    const monitorObj = new THREE.Group();
    monitorObj.position.set(x - 1.0, 0, -3.85);
    monitorObj.rotation.y = 0.45;
    monitorObj.userData.pick = { kind: 'monitor', bed: i } satisfies Pick;
    this.scene.add(monitorObj);

    const pump = new PumpScreen(PUMP_H);
    const pumpObj = new THREE.Group();
    pumpObj.position.set(x + 0.9, 0, -3.5);
    pumpObj.rotation.y = 0.75;
    pumpObj.userData.pick = { kind: 'pump', bed: i } satisfies Pick;
    this.scene.add(pumpObj);

    const bay: Bay = { x, slot, patient: null, patientModel: 'patient-man', mattressY: 0.62, monitor, monitorObj, pump, pumpObj, halo, status: 'empty' };

    loadModel('bed').then((g) => {
      const bed = fitted(instance(g), BED_LEN, 'x');
      // Find the mattress: cast down onto the bed at its middle (the bed is still at the origin here).
      bed.updateMatrixWorld(true);
      const hit = new THREE.Raycaster(new THREE.Vector3(-0.3, 3, 0), new THREE.Vector3(0, -1, 0)).intersectObject(bed, true)[0];
      if (hit) bay.mattressY = hit.point.y;
      slot.add(bed);
      if (bay.patient) { slot.remove(bay.patient.root); bay.patient = null; this.setPatient(i, true, bay.patientModel); }
    });
    loadModel('monitor').then((g) => { const m = fitted(instance(g), MONITOR_H); m.add(monitor.mesh); monitorObj.add(m); });
    loadModel('iv-pump').then((g) => { const m = fitted(instance(g), PUMP_H); m.add(pump.mesh); pumpObj.add(m); });
    return bay;
  }

  private buildStation() {
    this.stationObj.position.copy(this.workstation);
    this.stationObj.userData.pick = { kind: 'station' } satisfies Pick;
    this.scene.add(this.stationObj);
    loadModel('workstation').then((g) => { const m = fitted(instance(g), WS_H); m.add(this.chart.mesh); this.stationObj.add(m); });
  }

  // ── What the game changes ──

  /** Puts a patient in the bed, or empties it. */
  setPatient(bed: number, present: boolean, model: ModelName = 'patient-man') {
    const b = this.bays[bed];
    if (present && !b.patient) {
      b.patientModel = model;
      b.patient = new Patient(-BED_LEN / 2 + 0.12, b.mattressY, model);
      b.slot.add(b.patient.root);
    } else if (!present && b.patient) {
      b.slot.remove(b.patient.root);
      b.patient = null;
      b.monitor.set([], []);
      b.pump.set([]);
    }
  }

  setStatus(bed: number, s: BedStatus) {
    const b = this.bays[bed];
    if (!b) return;
    b.status = s;
    (b.halo.material as THREE.MeshBasicMaterial).color.setHex(STATUS_COLOR[s]);
    b.patient?.setState(s === 'crisis' ? 'distress' : b.patient.state === 'talking' ? 'talking' : 'calm');
  }

  setPatientState(bed: number, s: PatientState) { this.bays[bed].patient?.setState(s); }

  setDevices(bed: number, vitals: Reading[], data: Reading[], pump: Reading[]) {
    const b = this.bays[bed];
    b.monitor.set(vitals, data);
    b.pump.set(pump);
    const rr = vitals.find((v) => /^(rr|resp)/i.test(v.label));
    const n = rr ? parseFloat(rr.value) : NaN;
    if (b.patient) b.patient.rr = Number.isFinite(n) ? n : 16;
  }

  setChart(lines: ChartLine[]) { this.chart.set(lines); }

  setView(v: View) { this.view = v; }

  /** Walks (or runs) the player to a spot along the corridor; resolves on arrival. */
  walkTo(spot: Spot, run = false): Promise<void> { return this.walk(this.me, spot, run); }

  /** Walks (or runs) a teammate to a spot. */
  walkMate(id: string, spot: Spot, run = false) {
    const w = this.walkers.get(id);
    if (w && w !== this.me) void this.walk(w, spot, run);
  }

  private walk(w: Walker, spot: Spot, run: boolean): Promise<void> {
    const p = w.nurse.root.position;
    // Others already at (or heading to) the same place: stand beside them, not inside them.
    const same = (a: Spot, b: Spot) => a.kind === b.kind && (a.kind !== 'bed' || (b.kind === 'bed' && a.bed === b.bed));
    const k = [...this.walkers.values()].filter((o) => o !== w && same(o.spot, spot)).length;
    w.spot = spot;
    let target: THREE.Vector3;
    if (spot.kind === 'bed') {
      const at = BED_SPOTS[k % BED_SPOTS.length];
      target = new THREE.Vector3((this.bedX[spot.bed] ?? 0) + at.dx, 0, BED_Z + at.dz);
      w.faceAtEnd = at.face;
    } else if (spot.kind === 'station') {
      target = this.station.clone().add(new THREE.Vector3(k * 0.7, 0, k * 0.35));
      w.faceAtEnd = Math.atan2(this.workstation.x - this.station.x, this.workstation.z - this.station.z);
    } else {
      target = homeSlot(k);
      w.faceAtEnd = Math.PI;
    }
    const pts: THREE.Vector3[] = [];
    const near = (a: THREE.Vector3, b: THREE.Vector3) => a.distanceTo(b) < 0.15;
    if (Math.abs(p.x - target.x) > 0.3 || near(p, target)) {
      const a = new THREE.Vector3(p.x, 0, CORRIDOR), b = new THREE.Vector3(target.x, 0, CORRIDOR);
      if (!near(a, p)) pts.push(a);
      pts.push(b);
    }
    pts.push(target);
    w.path = pts.filter((q, i) => i === pts.length - 1 || !near(q, p));
    w.running = run;
    w.arrive?.();
    return new Promise((res) => { w.arrive = res; });
  }

  get walking() { return this.me.path.length > 0; }

  /** Screen position (px) of a point above a bed, for the alert bubbles. */
  anchor(bed: number) {
    const v = this.tmp.set(this.bedX[bed] ?? 0, 2.35, BED_Z).project(this.camera);
    // A side panel (wide screens) covers the right of the canvas: a bed under it is off screen too.
    const right = 1 - 2 * this.side;
    return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, visible: v.z < 1, offscreen: v.x < -1 ? -1 : v.x > right ? 1 : 0 };
  }

  // ── SceneCtl ──

  resize(w: number, h: number) {
    this.w = w; this.h = h;
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, (this.side * w) / 2, ((this.panel - this.top) * h) / 2, w, h);
    this.camera.updateProjectionMatrix();
  }

  onTap(ndc: THREE.Vector2) {
    this.ray.setFromCamera(ndc, this.camera);
    const objs = [...this.bays.flatMap((b) => [b.slot, b.monitorObj, b.pumpObj]), this.stationObj];
    for (const hit of this.ray.intersectObjects(objs, true)) {
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.pick) o = o.parent;
      if (o) { this.onPick?.(o.userData.pick as Pick); return; }
    }
  }

  update(dt: number, t: number) {
    for (const w of this.walkers.values()) { this.moveWalker(w, dt); w.nurse.update(dt, t); }
    for (const b of this.bays) {
      b.patient?.update(dt, t);
      b.monitor.update(dt, t);
      b.pump.update(dt, t);
      const m = b.halo.material as THREE.MeshBasicMaterial;
      m.opacity = b.status === 'empty' || b.status === 'closed' || !b.patient ? 0 : b.status === 'crisis' ? 0.55 + Math.sin(t * 7) * 0.3 : b.status === 'waiting' ? 0.45 + Math.sin(t * 3) * 0.15 : 0.22;
    }
    this.chart.update(dt, t);
    this.moveCamera(dt);
  }

  private moveWalker(w: Walker, dt: number) {
    const n = w.nurse, p = n.root.position;
    if (!w.path.length) {
      let d = w.faceAtEnd - n.root.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      n.root.rotation.y += d * Math.min(1, dt * 8);
      return;
    }
    const want = w.running ? 'run' : 'walk';
    if (n.mood !== want) n.setMood(want);
    const target = w.path[0];
    const to = this.tmp.subVectors(target, p);
    const dist = to.length();
    // A bigger co-op unit is walked a little faster, so crossing it doesn't drag.
    const speed = (w.running ? 4.2 : 2.0) * (this.bedX.length > 2 ? 1.35 : 1);
    const step = speed * dt;
    if (dist <= step) {
      p.copy(target);
      w.path.shift();
      if (!w.path.length) {
        n.setMood('idle');
        const done = w.arrive;
        w.arrive = null;
        done?.();
      }
    } else {
      p.addScaledVector(to, step / dist);
      let d = Math.atan2(to.x, to.z) - n.root.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      n.root.rotation.y += d * Math.min(1, dt * 10);
    }
  }

  /** Where the camera wants to be for the current view. */
  private framing(): { target: THREE.Vector3; dir: THREE.Vector3; width: number; height: number } {
    const v = this.view;
    if (v.kind === 'bed') return { target: new THREE.Vector3((this.bedX[v.bed] ?? 0) + 0.1, 0.85, BED_Z - 0.35), dir: new THREE.Vector3(0.85, 0.9, 1.05), width: 3.3, height: 2.3 };
    if (v.kind === 'monitor' || v.kind === 'pump' || v.kind === 'station') {
      const obj = v.kind === 'station' ? this.stationObj : v.kind === 'monitor' ? this.bays[v.bed].monitorObj : this.bays[v.bed].pumpObj;
      const r = SCREENS[v.kind === 'station' ? 'workstation' : v.kind === 'monitor' ? 'monitor' : 'iv-pump'];
      const H = v.kind === 'station' ? WS_H : v.kind === 'monitor' ? MONITOR_H : PUMP_H;
      const local = new THREE.Vector3(((r.x0 + r.x1) / 2) * H, ((r.y0 + r.y1) / 2) * H, r.z * H);
      const target = obj.localToWorld(local.clone());
      // Look at the screen square on; at the station, a little from the left, past the nurse.
      const normal = new THREE.Vector3(Math.sin(r.yaw) - (v.kind === 'station' ? 0.45 : 0), 0.18, Math.cos(r.yaw)).applyQuaternion(obj.quaternion);
      const w = (r.x1 - r.x0) * H;
      // Small screens (the pump) need more of the device around them to make sense.
      const room = v.kind === 'pump' ? 4 : v.kind === 'monitor' ? 1.22 : 1.5;
      return { target, dir: normal, width: w * room, height: (r.y1 - r.y0) * H * room };
    }
    // Overview: the whole unit if it fits, otherwise follow the nurse.
    return { target: new THREE.Vector3(0, 0, -2.4), dir: new THREE.Vector3(0, 1.7, 1), width: this.width + 0.2, height: 8 };
  }

  private moveCamera(dt: number) {
    const f = this.framing();
    const visH = Math.max(0.3, 1 - this.panel - this.top);
    const vfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * visH);
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * this.camera.aspect * Math.max(0.3, 1 - this.side));
    let dist = Math.max((f.width / 2) / Math.tan(hfov / 2), (f.height / 2) / Math.tan(vfov / 2));
    if (this.view.kind === 'overview') {
      // A phone held upright can't show the whole unit legibly: show part of it, around the nurse.
      const maxDist = 15;
      if (dist > maxDist) {
        const seen = 2 * maxDist * Math.tan(hfov / 2);
        const range = Math.max(0, (f.width - seen) / 2);
        f.target.x = THREE.MathUtils.clamp(this.nurse.root.position.x, -range, range);
        dist = maxDist;
      }
    }
    const pos = f.target.clone().addScaledVector(f.dir.normalize(), dist);
    const k = 1 - Math.exp(-dt * 3.5);
    this.camPos.lerp(pos, k);
    this.camTarget.lerp(f.target, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
  }

  dispose() { disposeTree(this.scene); }
}
