// Weapon models: loads assets/weapons/<id>/model.glb, shows the parts that belong to the
// current evolution stage, merges the parts that do not move, plays the Idle/Charge clips and
// adds the endless accents after level 501.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stageOf } from './progression.js';

const BASE = new URL('../../assets/weapons/', import.meta.url).href;
const loader = new GLTFLoader();
const files = new Map();

export function loadGlb(id) {
  if (!files.has(id)) files.set(id, loader.loadAsync(`${BASE}${id}/model.glb`).catch((e) => { files.delete(id); throw e; }));
  return files.get(id);
}

const ACCENT_GEO = {
  shard: () => new THREE.OctahedronGeometry(1, 0).scale(0.45, 1.3, 0.3),
  rock: () => new THREE.DodecahedronGeometry(0.8, 0),
  crystal: () => new THREE.CylinderGeometry(0.02, 0.42, 1.8, 6, 1),
  star: () => new THREE.OctahedronGeometry(1, 0).scale(0.3, 1.2, 0.3),
  flame: () => new THREE.ConeGeometry(0.42, 1.9, 7, 1),
  bolt: () => new THREE.TetrahedronGeometry(1, 0).scale(0.35, 1.7, 0.35),
  page: () => new THREE.BoxGeometry(1.1, 1.5, 0.05),
  scale: () => new THREE.SphereGeometry(0.8, 5, 3).scale(0.9, 1.3, 0.35),
  moon: () => new THREE.TorusGeometry(0.75, 0.2, 5, 14, 4.2),
  cube: () => new THREE.BoxGeometry(1, 1, 1),
};
const accentGeo = {};
const seeded = (n) => { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

/** def: arsenal entry (id, colors, accent). Resolves to a model that can live in any scene. */
export async function createWeaponModel(def, { shadows = false, env = null } = {}) {
  const gltf = await loadGlb(def.id);
  const root = gltf.scene.clone(true);
  const mats = new Map();
  const parts = [];
  root.traverse((o) => {
    if (o.isMesh) {
      if (!mats.has(o.material)) { const m = o.material.clone(); m.userData.glow = m.emissiveIntensity; if (env) { m.envMap = env; m.envMapIntensity = 0.9; } mats.set(o.material, m); }
      o.material = mats.get(o.material);
    }
    if (o.userData.stage !== undefined && !(o.isMesh && o.parent?.userData.stage !== undefined)) parts.push(o);
  });
  const hands = { R: root.getObjectByName('HandR') || root, L: root.getObjectByName('HandL') || null };
  const handOf = (o) => { for (let p = o; p; p = p.parent) { if (p === hands.L) return 'L'; if (p === hands.R) return 'R'; } return 'R'; };
  const mixer = new THREE.AnimationMixer(root);
  const clip = (n) => { const c = THREE.AnimationClip.findByName(gltf.animations, n); return c ? mixer.clipAction(c) : null; };
  const idle = clip('Idle'), charge = clip('Charge');
  idle?.play();
  let merged = [], accents = null, level = 0, stage = -1, ascension = -1, time = 0, charging = false, ghosts = {};
  const box = {};
  root.updateMatrixWorld(true);
  for (const h of ['R', 'L']) if (hands[h]) {
    const b = new THREE.Box3(), inv = hands[h].matrixWorld.clone().invert(), m = new THREE.Matrix4();
    for (const p of parts) if (p.userData.stage === 0 && !p.userData.floats && handOf(p) === h) p.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))); } });
    box[h] = b;
  }

  const collect = (h, filter) => {
    const byMat = new Map(), inv = hands[h].matrixWorld.clone().invert();
    for (const p of parts) if (filter(p) && handOf(p) === h) p.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      (byMat.get(o.material) || byMat.set(o.material, []).get(o.material)).push(g);
    });
    return byMat;
  };

  function rebuild(st) {
    for (const m of merged) { m.removeFromParent(); m.geometry.dispose(); }
    merged = []; for (const g of Object.values(ghosts)) g.dispose(); ghosts = {};
    const live = (p) => p.userData.stage <= st && st < p.userData.until;
    for (const p of parts) p.visible = live(p);
    root.updateMatrixWorld(true);
    for (const h of ['R', 'L']) if (hands[h]) for (const [mat, list] of collect(h, (p) => live(p) && !p.userData.floats)) {
      const g = mergeGeometries(list, false);
      if (g) for (const x of list) x.dispose();
      for (const geo of g ? [g] : list) { // could not merge: draw the pieces one by one
        const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = shadows; mesh.name = 'merged';
        hands[h].add(mesh); merged.push(mesh);
      }
    }
    for (const p of parts) if (!p.userData.floats) p.visible = false;
    for (const m of mats.values()) m.emissiveIntensity = m.userData.glow * (1 + 0.13 * st);
  }

  /** Endless evolution: every ascension re-deals a themed halo of parts and adds another ring, without end. */
  function dealAccents(n) {
    accents?.removeFromParent(); accents?.traverse((o) => { if (o.isInstancedMesh) { o.material.dispose(); o.dispose(); } }); accents = null;
    if (!n) return;
    const rng = seeded(hash(def.id) + n * 7919), geo = (accentGeo[def.accent] ||= (ACCENT_GEO[def.accent] || ACCENT_GEO.shard)());
    accents = new THREE.Group(); accents.userData.rings = [];
    const len = Math.max(0.5, box.R.max.y - box.R.min.y), rings = Math.min(5, 1 + Math.floor(n / 2));
    for (let r = 0; r < rings; r++) {
      const count = Math.min(16, 4 + n + r * 2), col = new THREE.Color(def.colors[r % 2]).offsetHSL((rng() - 0.5) * 0.12, 0, (rng() - 0.5) * 0.15);
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.1, roughness: 0.25, metalness: 0.4 }), count);
      const y = box.R.min.y + len * (0.25 + 0.7 * rng()), R = 0.16 + 0.2 * rng() + 0.05 * r, size = 0.02 + 0.022 * rng(), wave = 1 + Math.floor(rng() * 4), amp = 0.12 * rng(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        q.setFromEuler(new THREE.Euler(rng() * 0.8, -a, rng() * 0.8));
        mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(Math.cos(a) * R, Math.sin(a * wave) * amp, Math.sin(a) * R), q, new THREE.Vector3().setScalar(size * (0.7 + 0.6 * rng()))));
      }
      mesh.position.y = y; mesh.userData.speed = (r % 2 ? -1 : 1) * (0.5 + rng()); mesh.frustumCulled = false;
      accents.add(mesh);
    }
    hands.R.add(accents);
  }

  return {
    id: def.id, root, hands, box,
    get level() { return level; }, get stage() { return stage; },
    setLevel(L) {
      const st = stageOf(L); level = L;
      if (st.index !== stage) { stage = st.index; rebuild(stage); }
      if (st.ascension !== ascension) { ascension = st.ascension; dealAccents(ascension); }
    },
    setCharging(on) {
      if (on === charging || !charge) return;
      charging = on;
      const [a, b] = on ? [idle, charge] : [charge, idle];
      b.reset().play(); if (a) b.crossFadeFrom(a, 0.25, false);
    },
    /** A copy of the current shape as one plain geometry, for spectral copies. */
    ghost(hand = 'R') {
      if (!hands[hand]) hand = 'R';
      if (ghosts[hand]) return ghosts[hand];
      root.updateMatrixWorld(true);
      const all = [...collect(hand, (p) => !p.userData.floats && p.userData.stage <= stage && stage < p.userData.until).values()].flat();
      const g = mergeGeometries(all, false) || new THREE.BoxGeometry(0.1, 1, 0.02);
      for (const x of all) x.dispose();
      return (ghosts[hand] = g);
    },
    update(dt, glow = 0) {
      time += dt; mixer.update(dt);
      if (accents) for (const r of accents.children) r.rotation.y += r.userData.speed * dt;
      const pulse = 1 + 0.12 * Math.sin(time * 2.4) + glow;
      for (const m of mats.values()) if (m.userData.glow) m.emissiveIntensity = m.userData.glow * (1 + 0.13 * stage) * pulse;
    },
    dispose() {
      root.removeFromParent(); mixer.stopAllAction(); dealAccents(0);
      for (const m of merged) m.geometry.dispose();
      for (const g of Object.values(ghosts)) g.dispose();
      for (const m of mats.values()) m.dispose();
    },
  };
}
