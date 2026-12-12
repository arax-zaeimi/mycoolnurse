// Posing a Meshy/Mixamo-rigged character by code, on top of (or instead of) its animations.
// Directions are given in the character's own space (+Z forward, +Y up, +X its left), so
// the poses work whichever way the character is turned or lying.
import * as THREE from 'three';

export interface Limb { bone: THREE.Object3D; child: THREE.Object3D; side: number; cur: THREE.Vector3; w: number }

const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const va = new THREE.Vector3();
const vb = new THREE.Vector3();

export class Rig {
  constructor(public model: THREE.Object3D, /** The object whose axes are "the character's own space". */ public frame: THREE.Object3D) {}

  /** Mixamo bone names lose their "mixamorig:" colon when loaded, so match on the end. */
  bone(end: string): THREE.Object3D | null {
    let found: THREE.Object3D | null = null;
    this.model.traverse((o) => { if (!found && (o as THREE.Bone).isBone && o.name.endsWith(end)) found = o; });
    return found;
  }

  /** A bone that is aimed by the direction to its child (e.g. upper arm → forearm). */
  limb(name: string, childName: string): Limb | null {
    const bone = this.bone(name), child = this.bone(childName);
    if (!bone || !child) return null;
    this.frame.updateMatrixWorld(true);
    const p = this.frame.worldToLocal(bone.getWorldPosition(new THREE.Vector3()));
    return { bone, child, side: Math.sign(p.x) || 1, cur: new THREE.Vector3(), w: 0 };
  }

  /** Swings a bone so it points along `dir` (character space), blended by w (0..1). */
  aim(l: Limb, dir: THREE.Vector3, w = 1) {
    const from = l.child.getWorldPosition(va).sub(l.bone.getWorldPosition(vb)).normalize();
    const to = vb.copy(dir).normalize().transformDirection(this.frame.matrixWorld);
    this.rotateWorld(l.bone, qa.setFromUnitVectors(from, to), w);
  }

  /** Turns a bone about the character's own axes (Euler, radians), blended by w. */
  turn(bone: THREE.Object3D, x: number, y: number, z: number, w = 1) {
    const frameQ = this.frame.getWorldQuaternion(new THREE.Quaternion());
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
    this.rotateWorld(bone, frameQ.clone().multiply(tilt).multiply(frameQ.invert()), w);
  }

  /** Applies a world-space rotation `delta` to `bone`, at strength w (0..1). */
  rotateWorld(bone: THREE.Object3D, delta: THREE.Quaternion, w: number) {
    const parentQ = bone.parent!.getWorldQuaternion(qb);
    const target = delta.clone().multiply(parentQ.clone().multiply(bone.quaternion));
    bone.quaternion.slerp(parentQ.invert().multiply(target), w);
    bone.updateMatrixWorld(true);
  }
}

/** Keeps a clip on the spot: the scenes move characters themselves. */
export function inPlace(clip: THREE.AnimationClip) {
  const c = clip.clone();
  for (const tr of c.tracks) {
    if (!/Hips\.position$/.test(tr.name)) continue;
    const vals = tr.values;
    for (let i = 0; i < vals.length; i += 3) { vals[i] = vals[0]; vals[i + 2] = vals[2]; }
  }
  return c;
}
