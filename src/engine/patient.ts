// A patient lying in a hospital bed: the Meshy model (rigged standing, in an A-pose) laid
// down and posed by code. Breathes at the rate on the monitor, turns to the nurse when they
// talk, and looks distressed when unstable.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { loadModel, instance, type ModelName } from './models';
import { Rig, type Limb } from './rig';

export type PatientState = 'calm' | 'distress' | 'talking';

const HEIGHT = 1.75;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();

/**
 * Lives in a bed's own space: +X towards the head of the bed, +Y up, origin on the
 * mattress at the middle of the bed. `footX` is where the soles go.
 */
export class Patient {
  root = new THREE.Group();
  state: PatientState = 'calm';
  /** Breaths per minute, from the monitor. */
  rr = 16;
  private body = new THREE.Group();
  private rig: Rig | null = null;
  private rest = new Map<THREE.Object3D, THREE.Quaternion>();
  private spine: THREE.Object3D[] = [];
  private chest: THREE.Object3D | null = null;
  private head: THREE.Object3D | null = null;
  private neck: THREE.Object3D | null = null;
  private arms: { upper: Limb; fore: Limb }[] = [];
  private breath = 0;
  private turnToNurse = 0;
  private distress = 0;

  constructor(footX: number, mattressY: number, model: ModelName = 'patient-man') {
    // Character axes → bed axes: head (+Y) to the head of the bed (+X), front (+Z) up to the
    // ceiling (+Y), the character's left (+X) to the bed's +Z side.
    this.body.matrix.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0));
    this.body.matrix.decompose(this.body.position, this.body.quaternion, this.body.scale);
    // Feet at the foot end; the back resting on the mattress (the model is ~0.2 m deep).
    this.body.position.set(footX, mattressY + 0.13, 0);
    this.root.add(this.body);
    loadModel(model).then((g) => this.build(g)).catch((e) => console.warn('Patient model failed to load.', e));
  }

  private build(gltf: GLTF) {
    const model = instance(gltf);
    model.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.frustumCulled = false; });
    // Skinned meshes are measured through their bones: their transforms must be current (Meshy's
    // toy rigs are in centimetres under a 0.01 armature, so stale ones are badly off).
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(HEIGHT / (box.max.y - box.min.y));
    model.position.z = -0.02;
    this.body.add(model);
    model.traverse((o) => { if ((o as THREE.Bone).isBone) this.rest.set(o, o.quaternion.clone()); });

    const rig = (this.rig = new Rig(model, this.body));
    this.spine = ['Spine', 'Spine1'].map((n) => rig.bone(n)).filter((b): b is THREE.Object3D => !!b);
    this.chest = rig.bone('Spine2');
    this.neck = rig.bone('Neck');
    this.head = rig.bone('Head');
    for (const [u, f, h] of [['LeftArm', 'LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm', 'RightHand']]) {
      const upper = rig.limb(u, f), fore = rig.limb(f, h);
      if (upper && fore) this.arms.push({ upper, fore });
    }
  }

  setState(s: PatientState) { this.state = s; }

  update(dt: number, t: number) {
    const rig = this.rig;
    if (!rig) return;
    const k = 1 - Math.exp(-dt * 4);
    this.turnToNurse += ((this.state === 'talking' ? 1 : 0) - this.turnToNurse) * k;
    this.distress += ((this.state === 'distress' ? 1 : 0) - this.distress) * k;
    const rate = Math.min(40, Math.max(6, this.rr));
    this.breath += dt * (rate / 60) * Math.PI * 2;
    const b = Math.sin(this.breath);

    // Start each frame from the bind pose: there is no animation clip to reset the bones.
    for (const [bone, q] of this.rest) bone.quaternion.copy(q);
    this.body.updateMatrixWorld(true);

    // Lying with the head of the bed raised a little.
    for (const s of this.spine) rig.turn(s, 0.17 + this.distress * 0.08, 0, 0);
    if (this.chest) rig.turn(this.chest, b * (0.015 + this.distress * 0.02), 0, 0);
    if (this.neck) rig.turn(this.neck, 0.12, 0, 0);
    if (this.head) {
      const sway = this.distress * Math.sin(t * 1.7) * 0.25;
      // Turn towards the nurse, who stands on the character's left (+X) side.
      rig.turn(this.head, 0.1 + this.distress * -0.15, this.turnToNurse * 0.55 + sway, this.turnToNurse * 0.08);
    }
    // Arms along the body; in distress, the right hand goes to the chest.
    for (const a of this.arms) {
      const s = a.upper.side;
      const toChest = s < 0 ? this.distress : 0;
      const up = v(s * 0.2, -1, 0.1).lerp(v(s * 0.35, -0.55, 0.6), toChest);
      const fore = v(s * 0.08, -1, 0.08).lerp(v(-s * 0.55, 0.75, 0.45), toChest);
      rig.aim(a.upper, up);
      rig.aim(a.fore, fore);
    }
  }
}
