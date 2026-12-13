import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { Nurse, Mood } from './mascot';
import { loadModel, instance, TOYS } from './models';
import { Rig, inPlace, type Limb } from './rig';

/** What the scenes need from a nurse character: Nova and the model nurse both provide it. */
export interface NurseLike {
  root: THREE.Group;
  mood: Mood;
  setMood(m: Mood, dur?: number): void;
  update(dt: number, t: number): void;
}

/** `?nurse=nova` keeps the original cartoon mascot, for comparing the two. */
export function makeNurse(): NurseLike {
  return new URLSearchParams(location.search).get('nurse') === 'nova' ? new Nurse() : new ModelNurse();
}

// Pose overlays, as directions in the character's own space (+Z forward, +Y up, +X its left).
// `s` is the side of the body the arm is on: +1 left, -1 right.
type Dir = (s: number, t: number) => THREE.Vector3;
interface Pose { upperR?: Dir; foreR?: Dir; upperL?: Dir; foreL?: Dir; headX?: number; headZ?: number; hop?: (t: number) => number }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
const POSES: Partial<Record<Mood, Pose>> = {
  wave: {
    upperR: (s) => v(s * 0.75, 0.6, 0.15),
    foreR: (s, t) => v(s * (0.15 + Math.sin(t * 11) * 0.4), 1, 0.15),
    headZ: -0.1,
  },
  cheer: {
    upperR: (s) => v(s * 0.45, 1, 0.1), foreR: (s, t) => v(s * (0.15 + Math.sin(t * 15) * 0.1), 1, 0),
    upperL: (s) => v(s * 0.45, 1, 0.1), foreL: (s, t) => v(s * (0.15 + Math.sin(t * 15) * 0.1), 1, 0),
    hop: (t) => Math.abs(Math.sin(t * 8)) * 0.18,
  },
  oops: {
    upperR: (s) => v(s * 0.7, 0.55, 0.35), foreR: (s) => v(-s * 0.45, 0.8, 0.2),
    headX: 0.2, headZ: 0.15,
  },
  think: {
    upperR: (s) => v(s * 0.15, -0.7, 0.55), foreR: (s) => v(-s * 0.35, 0.85, 0.35),
    headZ: 0.14,
  },
};
const LIMBS = ['upperR', 'foreR', 'upperL', 'foreL'] as const;

/**
 * The 3D-model nurse (public/models/nurse.glb, made in Meshy). Plays the model's own
 * Idle, Walking and Running clips; waving, cheering and the other moods are poses blended
 * on top. Shows Nova until the model has loaded, and keeps her if it fails to load.
 */
export class ModelNurse implements NurseLike {
  root = new THREE.Group();
  mood: Mood = 'idle';
  private moodT = 0;
  private moodDur = 0;
  private fallback: Nurse | null = new Nurse();
  private inner = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions: Partial<Record<'idle' | 'walk' | 'run', THREE.AnimationAction>> = {};
  private playing: THREE.AnimationAction | null = null;
  private rig: Rig | null = null;
  private limbs: Partial<Record<(typeof LIMBS)[number], Limb>> = {};
  private head: THREE.Object3D | null = null;
  private headX = 0;
  private headZ = 0;
  private hop = 0;

  /** `height`: on-screen height. 2.5 matches Nova in the cartoon scenes; the ward uses real metres. */
  constructor(private height = 2.5) {
    this.fallback!.root.scale.setScalar(height / 2.5);
    this.root.add(this.fallback!.root, this.inner);
    loadModel(TOYS ? 'toys/nurse' : 'nurse').then((g) => this.build(g)).catch((e) => console.warn('Nurse model failed to load; keeping Nova.', e));
  }

  private build(gltf: GLTF) {
    const model = instance(gltf);
    model.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.frustumCulled = false; });
    // Skinned meshes are measured through their bones: their transforms must be current (Meshy's
    // toy rigs are in centimetres under a 0.01 armature, so stale ones are badly off).
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(this.height / (box.max.y - box.min.y));
    this.inner.add(model);

    this.mixer = new THREE.AnimationMixer(model);
    // Meshy sometimes numbers its clips ("Idle_11"): match the name without the number.
    const clip = (name: string) => gltf.animations.find((c) => c.name.toLowerCase().replace(/[_\s.]*\d+$/, '') === name);
    for (const [key, name] of [['idle', 'idle'], ['walk', 'walking'], ['run', 'running']] as const) {
      const c = clip(name);
      if (c) this.actions[key] = this.mixer.clipAction(inPlace(c));
    }

    this.rig = new Rig(model, this.inner);
    const limb = (a: string, b: string) => this.rig!.limb(a, b) ?? undefined;
    this.limbs = { upperR: limb('RightArm', 'RightForeArm'), foreR: limb('RightForeArm', 'RightHand'), upperL: limb('LeftArm', 'LeftForeArm'), foreL: limb('LeftForeArm', 'LeftHand') };
    this.head = this.rig.bone('Head');

    this.root.remove(this.fallback!.root);
    this.fallback = null;
    this.play();
  }

  setMood(m: Mood, dur = 0) {
    this.mood = m;
    this.moodT = 0;
    this.moodDur = dur;
    this.fallback?.setMood(m, dur);
    this.play();
  }

  private play() {
    const want = this.mood === 'walk' ? this.actions.walk : this.mood === 'run' ? this.actions.run ?? this.actions.walk : this.actions.idle;
    const next = want ?? this.actions.idle;
    if (!next || next === this.playing) return;
    next.reset().play();
    if (this.playing) next.crossFadeFrom(this.playing, 0.25, false);
    this.playing = next;
  }

  update(dt: number, t: number) {
    if (this.fallback) { this.fallback.update(dt, t); return; }
    this.moodT += dt;
    if (this.moodDur > 0 && this.moodT > this.moodDur) this.setMood('idle');
    this.mixer?.update(dt);

    const pose = POSES[this.mood];
    const k = 1 - Math.exp(-dt * 10);
    this.headX += ((pose?.headX ?? 0) - this.headX) * k;
    this.headZ += ((pose?.headZ ?? 0) - this.headZ) * k;
    this.hop += ((pose?.hop?.(t) ?? 0) - this.hop) * Math.min(1, k * 2);
    this.inner.position.y = this.hop * (this.height / 2.5);

    const rig = this.rig!;
    this.inner.updateMatrixWorld(true);
    for (const key of LIMBS) {
      const l = this.limbs[key];
      if (!l) continue;
      const dir = pose?.[key];
      if (dir) l.cur.lerp(dir(l.side, t), l.w > 0.002 ? k : 1);
      l.w += ((dir ? 1 : 0) - l.w) * k;
      if (l.w > 0.002) rig.aim(l, l.cur, l.w);
    }
    if (this.head && Math.abs(this.headX) + Math.abs(this.headZ) > 0.002) rig.turn(this.head, this.headX, 0, this.headZ);
  }
}
