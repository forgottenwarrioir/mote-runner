// Loads the Blender-made GLB assets and hands out clones.
// The Blender files carry geometry, UV layouts, skins and animation clips;
// the look comes from the animated shader materials in materials.js.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const ASSET_FILES = ['black_hole', 'phoenix', 'dragon', 'celestial_sigil', 'crystals', 'shards', 'meteor', 'blades', 'wraith', 'misc'];

export class AssetLibrary {
  constructor(base) {
    this.base = base.endsWith('/') ? base : base + '/';
    this.gltf = {};
    this.meshes = {};   // name -> Mesh (geometry source)
    this.failed = [];
  }

  async load(onProgress) {
    const loader = new GLTFLoader();
    let done = 0;
    await Promise.all(ASSET_FILES.map(async (f) => {
      try {
        const g = await loader.loadAsync(`${this.base}${f}.glb`);
        this.gltf[f] = g;
        g.scene.traverse((o) => { if (o.isMesh && !this.meshes[o.name]) this.meshes[o.name] = o; });
      } catch (e) {
        console.warn(`[vfx] asset ${f}.glb failed to load, using procedural fallback`, e);
        this.failed.push(f);
      }
      onProgress?.(++done / ASSET_FILES.length, f);
    }));
    return this;
  }

  /** Geometry of a named Blender mesh (shared, never mutate). Falls back to a primitive. */
  geometry(name, fallback = () => new THREE.IcosahedronGeometry(0.5, 1)) {
    const m = this.meshes[name];
    if (m) return m.geometry;
    if (!this._fb) this._fb = {};
    return (this._fb[name] ||= fallback());
  }

  /** Mesh with the Blender geometry and the supplied material. */
  mesh(name, material, fallback) {
    const m = new THREE.Mesh(this.geometry(name, fallback), material);
    m.name = name;
    m.frustumCulled = false;
    return m;
  }

  /**
   * Skinned, animated creature clone: { root, mixer, actions, lods:[Mesh...], setMaterial(m) }.
   * LOD0 is used up close, LOD1 when the creature is small on screen.
   */
  creature(file, material) {
    const g = this.gltf[file];
    if (!g) return null;
    const root = SkeletonUtils.clone(g.scene);
    const lods = [];
    root.traverse((o) => {
      if (o.isSkinnedMesh || o.isMesh) {
        o.material = material;
        o.frustumCulled = false;
        lods.push(o);
      }
    });
    lods.sort((a, b) => a.name.localeCompare(b.name));
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of g.animations) actions[clip.name] = mixer.clipAction(clip);
    const setLod = (i) => lods.forEach((m, k) => { m.visible = k === i; });
    setLod(0);
    return { root, mixer, actions, lods, setLod };
  }
}
