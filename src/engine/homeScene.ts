import * as THREE from 'three';
import { SceneCtl, glowTexture, particleTex } from './gfx';
import { Mood, makePill } from './mascot';
import { makeNurse } from './modelNurse';

interface Orbiter { o: THREE.Object3D; r: number; speed: number; phase: number; y: number; spin: THREE.Vector3 }

/** Hub scene: the mascot on a glowing pedestal with orbiting pills. */
export class HomeScene implements SceneCtl {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  nurse = makeNurse();
  /** 0 = nurse centered; positive values push the nurse up the screen. */
  lift = 0.9;
  dist = 9;
  onNurseTap?: () => void;
  /** When set, the mascot and its orbit are framed inside this element's box (see frameTo). */
  private frameEl: HTMLElement | null = null;
  private frameKey = '';
  private orbit: Orbiter[] = [];
  private sparkles: THREE.Sprite[] = [];
  private ray = new THREE.Raycaster();
  private halo: THREE.Mesh;

  constructor() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0xcfd9ff, 0x3a2a7a, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 6, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -3; key.shadow.camera.right = 3;
    key.shadow.camera.top = 4; key.shadow.camera.bottom = -2;
    s.add(key);
    const rim = new THREE.DirectionalLight(0x9b8cff, 2.2);
    rim.position.set(-5, 3, -4);
    s.add(rim);

    this.halo = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({ map: glowTexture, color: 0x2ee6c5, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.halo.rotation.x = -Math.PI / 2;
    this.halo.position.y = 0.01;
    s.add(this.halo);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.3 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.receiveShadow = true;
    s.add(shadow);

    s.add(this.nurse.root);
    this.nurse.setMood('wave', 1.8);

    const pills: [number, number][] = [
      [0xff5d8f, 0xffffff], [0x4cc9ff, 0xffd23f], [0x8f7bff, 0xffffff], [0x2ee6c5, 0xff5d8f],
      [0xffd23f, 0xff7b54], [0xffffff, 0x4cc9ff], [0x55efc4, 0x6c5ce7],
    ];
    pills.forEach(([a, b], i) => {
      const p = makePill(a, b, 0.13 + Math.random() * 0.05);
      s.add(p);
      this.orbit.push({
        o: p, r: 1.55 + (i % 3) * 0.35, speed: 0.25 + Math.random() * 0.2, phase: (i / pills.length) * Math.PI * 2,
        y: 0.5 + ((i * 0.37) % 1) * 2.2, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(1.5),
      });
    });

    const texs = [particleTex.plus, particleTex.heart, particleTex.star];
    const cols = [0xffffff, 0xff8fab, 0xffd23f, 0x2ee6c5];
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texs[i % 3], color: cols[i % 4], transparent: true, depthWrite: false }));
      sp.position.set((Math.random() - 0.5) * 5, Math.random() * 3.4, -1.5 - Math.random() * 2);
      sp.scale.setScalar(0.1 + Math.random() * 0.12);
      sp.userData.phase = Math.random() * 10;
      this.sparkles.push(sp);
      s.add(sp);
    }
  }

  mood(m: Mood, dur = 0) { this.nurse.setMood(m, dur); }

  resize(w: number, h: number) {
    if (this.frameEl) { this.frameKey = ''; this.followFrame(); return; }
    this.camera.aspect = w / h;
    // Keep the mascot comfortably sized on narrow phones.
    const fit = Math.max(1, 0.62 / (w / h));
    this.camera.position.set(0, 2.1, this.dist * Math.min(fit, 1.6));
    this.camera.lookAt(0, 1.35 - this.lift, 0);
    this.camera.updateProjectionMatrix();
  }

  setFrame(lift: number, dist = 9) {
    this.frameTo(null);
    this.lift = lift;
    this.dist = dist;
    const el = document.getElementById('gl')!;
    this.resize(el.clientWidth || 400, el.clientHeight || 800);
  }

  /**
   * Keep the mascot inside an element's box: the camera follows the box as the page scrolls
   * or the layout changes, so the nurse never sits on top of the text around it.
   */
  frameTo(el: HTMLElement | null) {
    this.frameEl = el;
    this.frameKey = '';
    if (!el) this.camera.clearViewOffset();
  }

  private followFrame() {
    const el = this.frameEl;
    const gl = document.getElementById('gl');
    if (!el || !gl || !el.isConnected) return;
    const c = gl.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const key = `${c.width}|${c.height}|${r.left - c.left}|${r.top - c.top}|${r.width}|${r.height}`;
    if (key === this.frameKey || !c.width || !c.height || !r.height) return;
    this.frameKey = key;
    // The nurse plus her orbiting pills: about 3.1 units tall and 4.2 wide, centred at y = 1.45.
    const worldH = 3.1, worldW = 4.2, centerY = 1.45;
    const span = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const dh = (worldH * c.height) / (r.height * span);
    const dw = (worldW * c.height) / (Math.max(r.width, 1) * 1.15 * span);
    const d = Math.max(dh, dw);
    this.camera.aspect = c.width / c.height;
    this.camera.position.set(0, centerY + d * 0.07, d);
    this.camera.lookAt(0, centerY, 0);
    const cx = r.left - c.left + r.width / 2;
    const cy = r.top - c.top + r.height / 2;
    this.camera.setViewOffset(c.width, c.height, c.width / 2 - cx, c.height / 2 - cy, c.width, c.height);
    this.camera.updateProjectionMatrix();
  }

  onTap(ndc: THREE.Vector2) {
    this.ray.setFromCamera(ndc, this.camera);
    if (this.ray.intersectObject(this.nurse.root, true).length) {
      this.nurse.setMood(Math.random() < 0.5 ? 'wave' : 'cheer', 1.4);
      this.onNurseTap?.();
    }
  }

  update(dt: number, t: number) {
    this.followFrame();
    this.nurse.update(dt, t);
    if (this.nurse.mood === 'idle' || this.nurse.mood === 'cheer') this.nurse.root.rotation.y = Math.sin(t * 0.5) * 0.35;
    else this.nurse.root.rotation.y *= 0.9;
    for (const p of this.orbit) {
      const a = p.phase + t * p.speed;
      p.o.position.set(Math.cos(a) * p.r, p.y + Math.sin(t * 1.3 + p.phase) * 0.15, Math.sin(a) * p.r * 0.7);
      p.o.rotation.x += p.spin.x * dt;
      p.o.rotation.z += p.spin.z * dt;
    }
    for (const sp of this.sparkles) {
      const ph = sp.userData.phase as number;
      (sp.material as THREE.SpriteMaterial).opacity = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + ph));
      sp.position.y += Math.sin(t + ph) * 0.002;
    }
    (this.halo.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 2) * 0.12;
  }
}
