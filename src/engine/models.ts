// Loading the 3D models in public/models (made in Meshy, then shrunk with gltf-transform:
// meshopt-compressed meshes and WebP textures, so the loader needs the meshopt decoder).
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export type ModelName = 'nurse' | 'patient-man' | 'bed' | 'monitor' | 'iv-pump' | 'workstation';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<ModelName, Promise<GLTF>>();

/** Loads a model once; every caller shares the same download. */
export function loadModel(name: ModelName): Promise<GLTF> {
  let p = cache.get(name);
  if (!p) {
    p = loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`);
    cache.set(name, p);
  }
  return p;
}

/** A fresh copy of a model's scene (skinned meshes get their own skeleton). */
export function instance(gltf: GLTF): THREE.Object3D {
  const o = cloneSkinned(gltf.scene);
  o.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; }
  });
  return o;
}

/**
 * Wraps a model so its size is real: scaled so its extent along `axis` is `size` metres,
 * standing on y = 0 and centred on x/z. Returns the wrapper; the model inside keeps its
 * own orientation.
 */
export function fitted(model: THREE.Object3D, size: number, axis: 'x' | 'y' | 'z' = 'y'): THREE.Group {
  const g = new THREE.Group();
  g.add(model);
  const box = new THREE.Box3().setFromObject(model);
  const s = size / (box.max[axis] - box.min[axis]);
  model.scale.multiplyScalar(s);
  const c = box.getCenter(new THREE.Vector3()).multiplyScalar(s);
  model.position.set(-c.x, -box.min.y * s, -c.z);
  return g;
}
