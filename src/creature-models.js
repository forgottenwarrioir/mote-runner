// Models for the 20 creatures and 5 bosses, built from simple primitives.
// Every builder returns the same shape so the enemy engine can drive all of them:
//   { group, flashMats, arms, armBase, raiseX, strikeX, orbMat, armor, glows, aura, auraSize, spin, spinSpeed }
// armor: extra meshes that appear as the creature evolves ({ mesh, at }).
// glows: emissive materials whose glow gets stronger as the creature evolves.
// aura:  ground glow sprite that appears from evolution step 1 (and on bosses).

import * as THREE from 'three';
import { makeGlowTexture } from './vfx.js';
import { toonify } from './style.js';
import { pbr } from './textures.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// ---------------------------------------------------------------------------
// Blender models (GLB). Each one is made by a script in tools/blender/ and
// loaded in the background at start-up. Until it has loaded, the creature
// uses its older built-in model, so the game never waits on a download.
// ---------------------------------------------------------------------------
// Boss models made in Blender. h = model height before the boss's in-game size
// (bosses are drawn at about 2x), clips maps attack ids in bosses.js to clips.
// Every model except the Devourer has the same ten clips: Idle, Move, Dash,
// Attack1, Attack2, Special, Hit, Phase, Death, Entrance.
export const BOSS_GLB = {
  infernal:      { h: 3.6, clips: { sweep: 'Attack1', firewave: 'Attack2', eruption: 'Attack2', meteor: 'Special', dominion: 'Special', summon: 'Special', shield: 'Special' } },
  voidking:      { h: 3.6, clips: { fan: 'Attack1', rifts: 'Attack2', teleport: 'Dash', gravity: 'Attack2', blackhole: 'Special', collapse: 'Special', shield: 'Special' } },
  colossus:      { h: 4.0, clips: { smash: 'Attack1', impact: 'Attack1', barrage: 'Attack2', shock: 'Attack1', earthshatter: 'Special', armour: 'Special', summon: 'Special' } },
  worldender:    { h: 4.4, clips: { fan: 'Attack2', cosmic: 'Attack2', storm: 'Attack2', gravity: 'Special', distort: 'Attack1', summon: 'Special', teleport: 'Dash', annihilation: 'Special' } },
  plague:        { h: 2.6, clips: { strike: 'Attack1', spit: 'Attack2', clouds: 'Attack2', outbreak: 'Special', brood: 'Special' } },
  celestial:     { h: 3.6, clips: { beam: 'Attack1', radiant: 'Attack2', aegis: 'Special', ascend: 'Dash', judgement: 'Special' } },
  frost:         { h: 3.9, clips: { hammer: 'Attack1', shard: 'Attack2', rime: 'Attack2', zero: 'Special', stomp: 'Attack1' } },
  storm:         { h: 3.4, clips: { bolts: 'Attack1', strikes: 'Attack2', sweep: 'Dash', thunderfall: 'Special', bite: 'Attack1' } },
  bloodrevenant: { h: 3.2, clips: { combo: 'Attack1', lunge: 'Dash', wave: 'Attack2', awakening: 'Special' } },
  crystal:       { h: 3.6, clips: { shards: 'Attack1', barrier: 'Attack2', rain: 'Attack1', dominion: 'Special', stomp: 'Attack2' } },
  nightmare:     { h: 3.8, clips: { rake: 'Attack1', shadows: 'Attack2', blink: 'Dash', illusions: 'Special', realm: 'Special' } },
  dreadnought:   { h: 3.4, clips: { hammer: 'Attack1', cannon: 'Attack2', deploy: 'Special', plating: 'Special', overload: 'Special', missiles: 'Attack2' } },
  souleater:     { h: 3.5, clips: { swipe: 'Attack1', souls: 'Attack2', blink: 'Dash', spectres: 'Special', harvest: 'Special', zones: 'Attack2' } },
  abyssal:       { h: 4.2, clips: { claw: 'Attack1', breath: 'Attack2', wing: 'Attack2', leap: 'Dash', cataclysm: 'Special', tail: 'Attack1' } },
};
// Regular creatures made in Blender (tools/blender/<id>.py), with the height of
// the older built-in model so hitboxes keep matching. Clips: Idle, Move, Run,
// Attack, Special, Hit, Death.
export const CREATURE_GLB = {
  shadowling: 1.41, bonecrawler: 0.75, stoneback: 2.29, venomling: 1.22, flameimp: 1.53,
  voidstalker: 1.88, frostwraith: 1.9, bloodleech: 1.05, arcanecultist: 2.07, ironbrute: 2.32,
  soulreaver: 2.08, rifthunter: 1.28, plaguecarrier: 1.71, stormcaller: 2.44, shadowsummoner: 2.18,
  chaosknight: 2.56, crystaldevourer: 2.83, nightterror: 2.2, magmacolossus: 2.68, abyssalguardian: 2.87,
};
const GLB_FILES = { devourer: './assets/models/devourer.glb' };
for (const id in BOSS_GLB) GLB_FILES[id] = `./assets/models/${id}.glb`;
for (const id in CREATURE_GLB) GLB_FILES[id] = `./assets/models/${id}.glb`;
const glbCache = {};
let glbPromise = null;
export function preloadModels() {
  if (glbPromise) return glbPromise;
  const loader = new GLTFLoader();
  glbPromise = Promise.all(Object.entries(GLB_FILES).map(([id, url]) =>
    loader.loadAsync(url)
      .then((gltf) => {
        // Measure the model once so every boss can be scaled to its planned height.
        const box = new THREE.Box3().setFromObject(gltf.scene);
        gltf.userData.height = Math.max(0.5, box.max.y);
        glbCache[id] = gltf;
      })
      .catch((err) => console.warn(`[models] ${id} failed to load, using the built-in model`, err)),
  ));
  return glbPromise;
}
export const modelReady = (id) => !!glbCache[id];

// Clone a loaded GLB, give it per-instance materials (so evolution glow and hit
// flashes do not leak between copies) and an animation controller.
//   clipFor(e) -> { name, loop, speed } picks the clip from the creature state.
function glbModel(id, { scale = 1, glowNames = null, flashNames = null, clipFor }) {
  const gltf = glbCache[id];
  const root = SkeletonUtils.clone(gltf.scene);
  root.scale.setScalar(scale);
  const g = new THREE.Group();
  g.add(root);
  const mats = new Map();
  const flashMats = [], glows = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;   // skinned bounds do not follow the animation
    const src = o.material;
    let m = mats.get(src);
    if (!m) {
      m = toonify(src.clone(), TOON);
      // Without name lists: glowing materials are glows, all others flash on hits.
      const glowing = glowNames ? glowNames.includes(src.name) : !!(src.emissive && src.emissive.getHex() && src.emissiveIntensity > 0);
      const flashing = flashNames ? flashNames.includes(src.name) : !glowing;
      if (flashing) { m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 0; flashMats.push(m); }
      if (glowing) { m.userData.base = m.emissiveIntensity; m.toneMapped = false; glows.push(m); }
      mats.set(src, m);
    }
    o.material = m;
  });
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  let current = null;
  const anim = {
    mixer, actions,
    play(name, { loop = true, speed = 1, fade = 0.22, restart = false } = {}) {
      const a = actions[name];
      if (!a) return;
      a.timeScale = speed;
      if (current === a && !restart) return;
      a.reset();
      a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      a.clampWhenFinished = !loop;
      a.enabled = true;
      if (current && current !== a) a.crossFadeFrom(current, fade, false);
      a.play();
      current = a;
    },
    get current() { return current ? current.getClip().name : null; },
  };
  const animate = (e, dt) => {
    const c = clipFor(e);
    if (c) anim.play(c.name, c);
    mixer.update(dt);
  };
  return { g, root, flashMats, glows, anim, animate };
}


// Painted toon look for every creature: soft light bands, warm rim and fill.
const TOON = { toon: true, rim: true, fill: true };
const eyeWhiteMat = (extra = {}) => toonify(new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.32, ...extra }), TOON);
const flashMat = (color, extra = {}) => toonify(new THREE.MeshStandardMaterial({
  color, roughness: 0.78, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: 0, ...extra,
}), TOON);
const plainMat = (color, extra = {}) => toonify(new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, ...extra }), TOON);
const glowMat = (color, emissive, intensity = 1.8, extra = {}) => {
  const m = toonify(new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness: 0.38, metalness: 0.08, ...extra }), TOON);
  m.userData.base = intensity;
  return m;
};

// Shared geometry cache: every model reuses the same buffers.
const geoCache = new Map();
function geo(kind, ...args) {
  const key = kind + ':' + args.join(',');
  let g = geoCache.get(key);
  if (!g) {
    if (kind === 'box') g = new THREE.BoxGeometry(...args);
    else if (kind === 'sph') { const [r, ws, hs] = args; g = new THREE.SphereGeometry(r, Math.max(ws || 12, 14), Math.max(hs || 10, 10)); }
    else if (kind === 'cyl') { const [rt, rb, h, rs, hs] = args; g = new THREE.CylinderGeometry(rt, rb, h, Math.max(rs || 8, 12), hs || 1); }
    else if (kind === 'cone') { const [r, h, rs, hs] = args; g = new THREE.ConeGeometry(r, h, Math.max(rs || 8, 12), hs || 1); }
    else if (kind === 'caps') { const [r, l, ws, hs] = args; g = new THREE.CapsuleGeometry(r, l, Math.max(ws || 4, 6), Math.max(hs || 8, 12)); }
    else if (kind === 'torus') { const [r, t, rs, ts] = args; g = new THREE.TorusGeometry(r, t, Math.max(rs || 6, 8), Math.max(ts || 12, 16)); }
    else if (kind === 'oct') g = new THREE.OctahedronGeometry(...args);
    else if (kind === 'dode') g = new THREE.DodecahedronGeometry(...args);
    else g = new THREE.IcosahedronGeometry(...args);
    geoCache.set(key, g);
  }
  return g;
}

function addMesh(parent, g, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// Extra armor piece: hidden until the creature reaches evolution step `at`.
function plate(parent, g, mat, at, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = addMesh(parent, g, mat, x, y, z, rx, ry, rz, sx, sy, sz);
  m.visible = false;
  return { mesh: m, at };
}

function makeAura(color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(), color, blending: THREE.AdditiveBlending, transparent: true,
    depthWrite: false, toneMapped: false, fog: false, opacity: 0.3,
  }));
  s.scale.setScalar(size);
  s.position.y = 0.12;
  s.visible = false;
  return s;
}

// Aim orb (additive, shown while a ranged creature winds up).
function makeOrb(parent, color, x, y, z, r = 0.12) {
  const orbMat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false,
  });
  const orb = new THREE.Mesh(geo('sph', r, 10, 8), orbMat);
  orb.position.set(x, y, z);
  orb.visible = false;
  parent.add(orb);
  return { orb, orbMat };
}

// Two arm pivots with a capsule each. Returns the pivots.
function twoArms(g, r, len, mat, y, x, hand) {
  const arms = [];
  for (const side of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(x * side, y, 0);
    addMesh(p, geo('caps', r, len, 3, 8), mat, 0, -len * 0.5 - 0.06, 0);
    if (hand) addMesh(p, hand.geo, hand.mat, 0, -len - 0.14, 0.02);
    g.add(p);
    arms.push(p);
  }
  return arms;
}

function sculpt(g, flashMats, arms, armBase, o = {}) {
  return {
    group: g, flashMats, arms, armBase,
    raiseX: o.raiseX || armBase.map((v) => v - 1.45),
    strikeX: o.strikeX || armBase.map((v) => v + 0.5),
    orbMat: o.orbMat || null,
    armor: o.armor || [],
    glows: o.glows || [],
    aura: o.aura || null,
    auraSize: o.auraSize || 1.5,
    spin: o.spin || null,
    spinSpeed: o.spinSpeed || 0.8,
  };
}

// =====================================================================
// TIER 1
// =====================================================================

// 1. Shadowling: small dark creature with violet eyes and a smoky tail.
export function buildShadowling() {
  const g = new THREE.Group();
  const hide = flashMat(0x2b2440, { roughness: 0.95 });
  const dark = plainMat(0x171226);
  const eyeWhite = eyeWhiteMat();
  const eye = glowMat(0xe6d4ff, 0xb388ff, 2.2);
  addMesh(g, geo('sph', 0.34, 14, 10), hide, 0, 0.62, 0, 0, 0, 0, 1, 1.15, 0.9);
  addMesh(g, geo('sph', 0.25, 12, 10), hide, 0, 1.05, 0.06);
  addMesh(g, geo('sph', 0.08, 12, 10), eyeWhite, -0.09, 1.08, 0.27);
  addMesh(g, geo('sph', 0.08, 12, 10), eyeWhite, 0.09, 1.08, 0.27);
  addMesh(g, geo('sph', 0.055, 8, 6), eye, -0.09, 1.08, 0.27);
  addMesh(g, geo('sph', 0.055, 8, 6), eye, 0.09, 1.08, 0.27);
  addMesh(g, geo('cone', 0.1, 0.42, 8), dark, 0, 0.34, -0.3, 2.2, 0, 0); // tail
  addMesh(g, geo('cone', 0.08, 0.3, 6), dark, -0.16, 0.95, -0.14, -0.6, 0, 0.3);
  addMesh(g, geo('cone', 0.08, 0.3, 6), dark, 0.16, 0.95, -0.14, -0.6, 0, -0.3);
  // surface spikes on the back
  addMesh(g, geo('cone', 0.03, 0.12, 5), dark, 0, 0.72, -0.28, -0.4, 0, 0);
  addMesh(g, geo('cone', 0.025, 0.1, 5), dark, -0.1, 0.78, -0.24, -0.5, 0, 0.3);
  addMesh(g, geo('cone', 0.025, 0.1, 5), dark, 0.1, 0.78, -0.24, -0.5, 0, -0.3);
  const arms = twoArms(g, 0.055, 0.26, hide, 0.86, 0.3);
  const legGeo = geo('caps', 0.065, 0.16, 3, 6);
  addMesh(g, legGeo, dark, -0.14, 0.16, 0);
  addMesh(g, legGeo, dark, 0.14, 0.16, 0);
  const armor = [
    plate(g, geo('cone', 0.05, 0.22, 6), eye, 1, -0.13, 1.28, 0.02, 0.2, 0, 0.35),
    plate(g, geo('cone', 0.05, 0.22, 6), eye, 1, 0.13, 1.28, 0.02, 0.2, 0, -0.35),
    plate(g, geo('cone', 0.09, 0.36, 6), dark, 2, 0, 0.92, -0.3, -0.9, 0, 0),
    plate(g, geo('cone', 0.07, 0.28, 6), dark, 3, -0.14, 0.92, -0.3, -0.9, 0, 0.35),
    plate(g, geo('cone', 0.07, 0.28, 6), dark, 3, 0.14, 0.92, -0.3, -0.9, 0, -0.35),
  ];
  const aura = makeAura(0x8a5cff, 1.3);
  g.add(aura);
  return sculpt(g, [hide], arms, [-0.9, -0.9], { armor, glows: [eye], aura, auraSize: 1.3 });
}

// 2. Bonecrawler: low, fast skeletal crawler with four legs and a spined back.
export function buildBonecrawler() {
  const g = new THREE.Group();
  const bone = flashMat(0xe9e1cc, { roughness: 0.7 });
  const dark = plainMat(0x1b1622);
  const eyeWhite = eyeWhiteMat();
  const eye = glowMat(0xd8ffb0, 0x7dff3a, 2.0);
  addMesh(g, geo('box', 0.24, 0.16, 0.62), bone, 0, 0.42, -0.05); // spine body
  for (let i = 0; i < 3; i++) addMesh(g, geo('torus', 0.12, 0.022, 5, 10), bone, 0, 0.44, 0.12 - i * 0.16, 0, 0, 0);
  addMesh(g, geo('sph', 0.17, 10, 8), bone, 0, 0.48, 0.38); // skull
  // bone ridges along the spine
  for (let i = 0; i < 3; i++) addMesh(g, geo('cone', 0.03, 0.12, 4), bone, 0, 0.52, 0.12 - i * 0.16, -0.3, 0, 0);
  addMesh(g, geo('box', 0.16, 0.06, 0.16), bone, 0, 0.36, 0.46); // jaw
  addMesh(g, geo('sph', 0.06, 8, 6), eyeWhite, -0.07, 0.52, 0.53);
  addMesh(g, geo('sph', 0.06, 8, 6), eyeWhite, 0.07, 0.52, 0.53);
  addMesh(g, geo('sph', 0.04, 6, 5), eye, -0.07, 0.52, 0.53);
  addMesh(g, geo('sph', 0.04, 6, 5), eye, 0.07, 0.52, 0.53);
  const arms = [];
  const legGeo = geo('caps', 0.04, 0.34, 3, 6);
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.2 * sx, 0.46, 0.26);
    addMesh(p, legGeo, bone, 0.06 * sx, -0.12, 0.06, 0.7, 0, 0.7 * sx);
    addMesh(p, geo('box', 0.07, 0.03, 0.16), dark, 0.12 * sx, -0.22, 0.2);
    g.add(p);
    arms.push(p);
    addMesh(g, legGeo, bone, 0.2 * sx, 0.3, -0.26, -0.7, 0, 0.7 * sx);
    addMesh(g, geo('box', 0.07, 0.03, 0.16), dark, 0.3 * sx, 0.05, -0.36);
  }
  const armor = [
    plate(g, geo('cone', 0.045, 0.24, 6), bone, 1, 0, 0.62, -0.2, -0.5, 0),
    plate(g, geo('cone', 0.045, 0.22, 6), bone, 2, 0, 0.52, -0.2, -0.85, 0),
    plate(g, geo('cone', 0.045, 0.2, 6), bone, 2, 0, 0.52, -0.2, -1.15, 0),
    plate(g, geo('box', 0.2, 0.035, 0.2), eye, 3, 0, 0.56, 0.1, 0.2, 0),
    plate(g, geo('cone', 0.04, 0.26, 6), bone, 4, 0, 0.56, 0.35, -0.5, 0),
  ];
  const aura = makeAura(0x9dff5a, 1.1);
  g.add(aura);
  return sculpt(g, [bone], arms, [-0.15, -0.15], { armor, glows: [eye], aura, auraSize: 1.1, raiseX: [-0.8, -0.8], strikeX: [0.45, 0.45] });
}

// 3. Stoneback: big rock-armoured tank with a boulder back.
export function buildStoneback() {
  const g = new THREE.Group();
  const hide = flashMat(0x6f7a63, { roughness: 0.95 });
  const rock = toonify(pbr('rock', { color: 0x8d8f94, repeat: [2, 2], roughness: 0.9, metalness: 0.05 }), TOON);
  const rockDark = toonify(pbr('rock', { color: 0x64666c, repeat: [2, 2], roughness: 0.95, metalness: 0.05 }), TOON);
  const eyeWhite = eyeWhiteMat();
  const eye = glowMat(0xffe0a0, 0xffa030, 1.8);
  addMesh(g, geo('sph', 0.62, 12, 10), hide, 0, 1.05, 0, 0, 0, 0, 1.1, 0.95, 1.0);
  addMesh(g, geo('dode', 0.6, 0), rock, 0, 1.5, -0.18, 0.3, 0.4, 0, 1.15, 0.75, 1.05); // boulder back
  addMesh(g, geo('dode', 0.34, 0), rockDark, -0.42, 1.62, 0.1, 0.5, 0.2, 0.3);
  addMesh(g, geo('dode', 0.32, 0), rock, 0.44, 1.58, 0.06, 0.1, 0.7, 0.2);
  addMesh(g, geo('sph', 0.3, 10, 8), hide, 0, 1.22, 0.5, 0, 0, 0, 1.05, 0.9, 0.95); // head
  addMesh(g, geo('sph', 0.075, 8, 6), eyeWhite, -0.11, 1.26, 0.78);
  addMesh(g, geo('sph', 0.075, 8, 6), eyeWhite, 0.11, 1.26, 0.78);
  addMesh(g, geo('sph', 0.05, 8, 6), eye, -0.11, 1.26, 0.78);
  addMesh(g, geo('sph', 0.05, 8, 6), eye, 0.11, 1.26, 0.78);
  addMesh(g, geo('box', 0.26, 0.07, 0.1), rockDark, 0, 1.08, 0.78); // jaw
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.72 * sx, 1.26, 0.05);
    addMesh(p, geo('sph', 0.3, 10, 8), rock, 0, 0.02, 0); // shoulder boulder
    addMesh(p, geo('caps', 0.18, 0.42, 3, 8), hide, 0.04 * sx, -0.36, 0);
    addMesh(p, geo('dode', 0.26, 0), rock, 0.06 * sx, -0.72, 0.04); // stone fist
    p.rotation.x = -0.5;
    g.add(p);
    arms.push(p);
  }
  const legGeo = geo('caps', 0.2, 0.28, 3, 8);
  for (const sx of [-1, 1]) {
    addMesh(g, legGeo, hide, 0.32 * sx, 0.3, 0);
    addMesh(g, geo('box', 0.38, 0.18, 0.5), rockDark, 0.32 * sx, 0.09, 0.08);
  }
  const armor = [
    plate(g, geo('cone', 0.16, 0.5, 6), rock, 1, -0.34, 1.95, -0.2, 0, 0, 0.3),
    plate(g, geo('cone', 0.16, 0.5, 6), rock, 1, 0.34, 1.95, -0.2, 0, 0, -0.3),
    plate(g, geo('dode', 0.34, 0), rockDark, 2, 0, 1.2, 0.78, 0.4, 0, 0.2, 1.2, 0.7),
    plate(g, geo('cone', 0.16, 0.62, 6), rock, 3, 0, 1.98, -0.5, 0, 0),
    plate(g, geo('cone', 0.12, 0.4, 6), rockDark, 4, -0.86, 1.44, 0, 0, 0, 0, 0, 0.9),
    plate(g, geo('cone', 0.12, 0.4, 6), rockDark, 4, 0.86, 1.44, 0, 0, 0, 0, 0, -0.9),
  ];
  const aura = makeAura(0xd9c9a0, 2.2);
  g.add(aura);
  return sculpt(g, [hide, rock], arms, [-0.5, -0.5], { armor, glows: [eye], aura, auraSize: 2.2, raiseX: [-2.5, -2.5], strikeX: [-0.1, -0.1] });
}

// 4. Venomling: small green spitter with a glowing acid sac.
export function buildVenomling() {
  const g = new THREE.Group();
  const skin = flashMat(0x4f8f3a, { roughness: 0.9 });
  const dark = plainMat(0x24361c);
  const acid = glowMat(0xc8ff5a, 0x7dff2a, 2.0);
  const eyeWhite = eyeWhiteMat();
  const eye = glowMat(0xfff07a, 0xffd020, 2.0);
  // skin bumps for texture
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(g, geo('sph', 0.018, 6, 4), skin, Math.cos(a) * 0.16, 0.52 + Math.sin(a) * 0.06, 0.18, 0, 0, 0);
  }
  addMesh(g, geo('sph', 0.3, 12, 10), skin, 0, 0.5, 0, 0, 0, 0, 1, 0.9, 1.05);
  addMesh(g, geo('sph', 0.26, 12, 10), acid, 0, 0.9, -0.08, 0, 0, 0, 1, 0.85, 0.95); // acid sac
  addMesh(g, geo('sph', 0.22, 10, 8), skin, 0, 0.56, 0.26); // head
  addMesh(g, geo('box', 0.26, 0.08, 0.16), dark, 0, 0.44, 0.4); // mouth
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, -0.1, 0.68, 0.42);
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, 0.1, 0.68, 0.42);
  addMesh(g, geo('sph', 0.045, 6, 5), eye, -0.1, 0.68, 0.42);
  addMesh(g, geo('sph', 0.045, 6, 5), eye, 0.1, 0.68, 0.42);
  addMesh(g, geo('cone', 0.07, 0.4, 6), skin, 0, 0.3, -0.34, 2.0, 0, 0); // tail
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.28 * sx, 0.62, 0.05);
    addMesh(p, geo('caps', 0.045, 0.24, 3, 6), skin, 0, -0.14, 0);
    g.add(p);
    arms.push(p);
    addMesh(g, geo('caps', 0.05, 0.2, 3, 6), dark, 0.2 * sx, 0.15, -0.04);
    addMesh(g, geo('caps', 0.05, 0.2, 3, 6), dark, 0.2 * sx, 0.15, 0.18);
  }
  const armor = [
    plate(g, geo('cone', 0.05, 0.2, 6), acid, 1, 0, 1.12, -0.1, 0, 0, 0, 0, 1),
    plate(g, geo('sph', 0.12, 8, 6), acid, 2, -0.22, 0.82, 0.1),
    plate(g, geo('sph', 0.12, 8, 6), acid, 2, 0.22, 0.82, 0.1, 0, 0, 0.8, 0.8, 0.8),
    plate(g, geo('cone', 0.05, 0.22, 6), dark, 3, 0, 0.84, -0.5, 0, 0, 0, 0, 1),
    plate(g, geo('sph', 0.13, 8, 6), acid, 4, 0, 0.96, -0.26, 0, 0, 0, 0, 0.9),
  ];
  const aura = makeAura(0x9dff4a, 1.2);
  g.add(aura);
  return sculpt(g, [skin], arms, [-0.4, -0.4], { armor, glows: [acid, eye], aura, auraSize: 1.2 });
}

// 5. Flame Imp: red imp with fire tufts and ember eyes.
export function buildFlameImp() {
  const g = new THREE.Group();
  const skin = flashMat(0xb83a22, { roughness: 0.85 });
  const dark = plainMat(0x3a1610);
  const fire = glowMat(0xffc24a, 0xff6a10, 2.2);
  const eyeWhite = eyeWhiteMat();
  const eye = glowMat(0xfff2a0, 0xffd020, 2.4);
  addMesh(g, geo('sph', 0.3, 12, 10), skin, 0, 0.66, 0, 0, 0, 0, 1, 1.1, 0.9);
  addMesh(g, geo('sph', 0.24, 12, 10), skin, 0, 1.08, 0.05);
  addMesh(g, geo('cone', 0.06, 0.24, 6), dark, -0.14, 1.32, 0, 0, 0, 0.4);
  addMesh(g, geo('cone', 0.06, 0.24, 6), dark, 0.14, 1.32, 0, 0, 0, -0.4);
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, -0.09, 1.1, 0.26);
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, 0.09, 1.1, 0.26);
  addMesh(g, geo('sph', 0.05, 8, 6), eye, -0.09, 1.1, 0.26);
  addMesh(g, geo('sph', 0.05, 8, 6), eye, 0.09, 1.1, 0.26);
  addMesh(g, geo('box', 0.14, 0.03, 0.04), dark, 0, 0.98, 0.27);
  // ember dots on the body
  addMesh(g, geo('sph', 0.025, 6, 4), fire, -0.12, 0.72, 0.18);
  addMesh(g, geo('sph', 0.025, 6, 4), fire, 0.14, 0.68, 0.16);
  addMesh(g, geo('sph', 0.02, 6, 4), fire, 0, 0.78, -0.14);
  addMesh(g, geo('cone', 0.07, 0.3, 6), fire, 0, 1.38, -0.04, 0, 0, 0); // flame tuft
  addMesh(g, geo('cone', 0.07, 0.44, 6), skin, 0, 0.5, -0.34, 2.1, 0, 0); // tail
  addMesh(g, geo('cone', 0.075, 0.22, 6), fire, 0, 0.42, -0.62, 1.1, 0, 0); // flame tail tip
  const arms = twoArms(g, 0.055, 0.26, skin, 0.9, 0.3, { geo: geo('sph', 0.075, 8, 6), mat: skin });
  const legGeo = geo('caps', 0.065, 0.16, 3, 6);
  addMesh(g, legGeo, dark, -0.14, 0.16, 0);
  addMesh(g, legGeo, dark, 0.14, 0.16, 0);
  const armor = [
    plate(g, geo('cone', 0.07, 0.3, 6), fire, 1, -0.16, 1.3, 0.02, 0.2, 0, 0.5),
    plate(g, geo('cone', 0.07, 0.3, 6), fire, 1, 0.16, 1.3, 0.02, 0.2, 0, -0.5),
    plate(g, geo('cone', 0.09, 0.36, 6), fire, 2, 0, 0.96, -0.5, -0.5, 0),
    plate(g, geo('cone', 0.08, 0.3, 6), fire, 3, -0.16, 0.92, -0.5, -0.5, 0.4),
    plate(g, geo('cone', 0.08, 0.3, 6), fire, 3, 0.16, 0.92, -0.5, -0.5, -0.4),
    plate(g, geo('sph', 0.1, 8, 6), eye, 4, 0, 1.28, 0, -0.5, 0, 0.8, 0, 0.8),
  ];
  const aura = makeAura(0xff7a2a, 1.5);
  g.add(aura);
  return sculpt(g, [skin], arms, [-0.8, -0.8], { armor, glows: [fire, eye], aura, auraSize: 1.5 });
}

// =====================================================================
// TIER 2
// =====================================================================

// 6. Void Stalker: tall thin hooded shadow with a violet core and long claws.
export function buildVoidStalker() {
  const g = new THREE.Group();
  const cloak = flashMat(0x2a2142, { roughness: 0.95 });
  const dark = plainMat(0x120e20);
  const eyeWhite = eyeWhiteMat();
  const core = glowMat(0xd0a8ff, 0x8a3cff, 2.2);
  addMesh(g, geo('cone', 0.34, 1.15, 8), cloak, 0, 0.8, 0);
  // cloak trim detail
  addMesh(g, geo('torus', 0.28, 0.02, 6, 14), dark, 0, 0.7, 0, Math.PI / 2, 0, 0);
  addMesh(g, geo('sph', 0.2, 12, 10), dark, 0, 1.46, 0.03); // head
  addMesh(g, geo('cone', 0.22, 0.42, 8), cloak, 0, 1.62, -0.06, -0.25, 0, 0); // hood
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, -0.075, 1.48, 0.2);
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, 0.075, 1.48, 0.2);
  addMesh(g, geo('sph', 0.045, 8, 6), core, -0.075, 1.48, 0.2);
  addMesh(g, geo('sph', 0.045, 8, 6), core, 0.075, 1.48, 0.2);
  addMesh(g, geo('sph', 0.11, 10, 8), core, 0, 1.05, 0.26); // chest core
  addMesh(g, geo('cone', 0.16, 0.5, 7), cloak, -0.2, 0.32, -0.06, 0.25, 0, 0.25);
  addMesh(g, geo('cone', 0.16, 0.5, 7), cloak, 0.2, 0.32, -0.06, 0.25, 0, -0.25);
  const arms = twoArms(g, 0.05, 0.44, cloak, 1.28, 0.3, { geo: geo('cone', 0.05, 0.26, 5), mat: dark });
  const armor = [
    plate(g, geo('cone', 0.07, 0.34, 6), dark, 1, -0.3, 1.38, 0, 0, 0, 0.5),
    plate(g, geo('cone', 0.07, 0.34, 6), dark, 1, 0.3, 1.38, 0, 0, 0, -0.5),
    plate(g, geo('sph', 0.06, 8, 6), core, 2, -0.14, 0.72, -0.16),
    plate(g, geo('sph', 0.06, 8, 6), core, 2, 0.14, 0.72, -0.16),
    plate(g, geo('cone', 0.1, 0.5, 6), cloak, 3, 0, 0.62, -0.35, -0.95, 0),
    plate(g, geo('cone', 0.08, 0.4, 6), cloak, 3, -0.16, 0.58, -0.35, -0.95, 0.3),
    plate(g, geo('cone', 0.08, 0.4, 6), cloak, 3, 0.16, 0.58, -0.35, -0.95, -0.3),
  ];
  const aura = makeAura(0x9b5cff, 1.8);
  g.add(aura);
  return sculpt(g, [cloak], arms, [-0.7, -0.7], { armor, glows: [core], aura, auraSize: 1.8 });
}

// 7. Frost Wraith: hovering icy spirit with a crystal crown and orbiting shards.
export function buildFrostWraith() {
  const g = new THREE.Group();
  const frost = flashMat(0xbfe6f5, { roughness: 0.6 });
  const deep = plainMat(0x4f86b8, { roughness: 0.7 });
  const eyeWhite = eyeWhiteMat();
  const ice = glowMat(0xe8fbff, 0x66c8ff, 2.0);
  addMesh(g, geo('cone', 0.4, 1.15, 9), frost, 0, 0.82, 0);
  addMesh(g, geo('sph', 0.22, 12, 10), deep, 0, 1.42, 0.02);
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, -0.08, 1.44, 0.21);
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, 0.08, 1.44, 0.21);
  addMesh(g, geo('sph', 0.05, 8, 6), ice, -0.08, 1.44, 0.21);
  addMesh(g, geo('sph', 0.05, 8, 6), ice, 0.08, 1.44, 0.21);
  addMesh(g, geo('cone', 0.07, 0.32, 6), ice, 0, 1.74, 0, 0, 0, 0);
  // ice crystal shards on the body
  addMesh(g, geo('oct', 0.06, 0), ice, -0.14, 0.9, 0.1, 0, 0.4, 0.3, 1, 1.4, 1);
  addMesh(g, geo('oct', 0.06, 0), ice, 0.14, 0.9, -0.1, 0, 2.0, -0.3, 1, 1.4, 1);
  addMesh(g, geo('cone', 0.06, 0.26, 6), ice, -0.15, 1.66, 0, 0, 0, 0.45);
  addMesh(g, geo('cone', 0.06, 0.26, 6), ice, 0.15, 1.66, 0, 0, 0, -0.45);
  const arms = twoArms(g, 0.05, 0.34, frost, 1.22, 0.3, { geo: geo('cone', 0.05, 0.24, 5), mat: ice });
  // Ring of floating ice shards that slowly turns.
  const spin = new THREE.Group();
  spin.position.y = 1.05;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addMesh(spin, geo('oct', 0.11, 0), ice, Math.cos(a) * 0.62, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.62, 0, a, 0.3, 1, 1.6, 1);
  }
  g.add(spin);
  const armor = [
    plate(spin, geo('oct', 0.1, 0), ice, 1, 0.44, 0, 0.44, 0, 0.8, 0, 1, 1.7, 1),
    plate(spin, geo('oct', 0.1, 0), ice, 1, -0.44, 0, -0.44, 0, 0.8, 0, 1, 1.7, 1),
    plate(g, geo('cone', 0.08, 0.36, 6), ice, 2, -0.28, 1.5, -0.06, 0, 0, 0.9),
    plate(g, geo('cone', 0.08, 0.36, 6), ice, 2, 0.28, 1.5, -0.06, 0, 0, -0.9),
    plate(spin, geo('oct', 0.12, 0), ice, 3, 0, 0.36, -0.5, 0.4, 0.4, 0, 1, 1.6, 1),
    plate(spin, geo('oct', 0.12, 0), ice, 3, 0, -0.36, 0.5, -0.4, 0.4, 0, 1, 1.6, 1),
    plate(g, geo('cone', 0.1, 0.5, 6), frost, 4, -0.34, 0.5, -0.1, 0.3, 0, 0.6),
    plate(g, geo('cone', 0.1, 0.5, 6), frost, 4, 0.34, 0.5, -0.1, 0.3, 0, -0.6),
  ];
  const aura = makeAura(0x8fd8ff, 1.7);
  g.add(aura);
  return sculpt(g, [frost], arms, [-0.7, -0.7], { armor, glows: [ice], aura, auraSize: 1.7, spin, spinSpeed: 1.6 });
}

// 8. Blood Leech: bloated crimson parasite with a ring of teeth.
export function buildBloodLeech() {
  const g = new THREE.Group();
  const flesh = flashMat(0x7a2230, { roughness: 0.85 });
  const dark = plainMat(0x2c0d14);
  const eyeWhite = eyeWhiteMat();
  const glow = glowMat(0xff6a7a, 0xff2040, 1.9);
  addMesh(g, geo('sph', 0.34, 12, 10), flesh, 0, 0.46, -0.3, 0, 0, 0, 1.05, 0.9, 1.1);
  addMesh(g, geo('sph', 0.42, 12, 10), flesh, 0, 0.56, 0.02, 0, 0, 0, 1.1, 1.0, 1.05);
  addMesh(g, geo('sph', 0.38, 12, 10), flesh, 0, 0.52, 0.36, 0, 0, 0, 1.05, 0.95, 1.0); // head
  addMesh(g, geo('torus', 0.2, 0.07, 8, 14), dark, 0, 0.48, 0.68); // mouth ring
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(g, geo('cone', 0.035, 0.14, 4), glow, Math.cos(a) * 0.17, 0.48 + Math.sin(a) * 0.17, 0.7, 0, 0, -a + Math.PI / 2);
  }
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, -0.14, 0.84, 0.6);
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, 0.14, 0.84, 0.6);
  addMesh(g, geo('sph', 0.045, 6, 5), glow, -0.14, 0.84, 0.6);
  addMesh(g, geo('sph', 0.045, 6, 5), glow, 0.14, 0.84, 0.6);
  // surface veins
  addMesh(g, geo('caps', 0.025, 0.3, 3, 6), glow, -0.18, 0.5, 0.2, 0.5, 0, 0.4);
  addMesh(g, geo('caps', 0.025, 0.25, 3, 6), glow, 0.2, 0.55, 0.15, 0.4, 0, -0.3);
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.42 * sx, 0.62, 0.14);
    addMesh(p, geo('caps', 0.055, 0.26, 3, 6), flesh, 0.04 * sx, -0.16, 0);
    g.add(p);
    arms.push(p);
  }
  addMesh(g, geo('cone', 0.16, 0.5, 7), flesh, 0, 0.36, -0.76, 2.4, 0, 0);
  const armor = [
    plate(g, geo('cone', 0.06, 0.26, 5), dark, 1, -0.2, 0.86, -0.2, 0, 0, 0.4),
    plate(g, geo('cone', 0.06, 0.26, 5), dark, 1, 0.2, 0.86, -0.2, 0, 0, -0.4),
    plate(g, geo('sph', 0.14, 8, 6), glow, 2, 0, 0.92, 0.0, 0, 0, 1.1, 0.5, 1.0),
    plate(g, geo('cone', 0.07, 0.3, 5), dark, 3, -0.36, 0.7, 0, 0, 0, 0.7),
    plate(g, geo('cone', 0.07, 0.3, 5), dark, 3, 0.36, 0.7, 0, 0, 0, -0.7),
    plate(g, geo('torus', 0.27, 0.04, 6, 14), glow, 4, 0, 0.48, 0.64, 0, 0),
  ];
  const aura = makeAura(0xff3a5a, 1.7);
  g.add(aura);
  return sculpt(g, [flesh], arms, [-0.5, -0.5], { armor, glows: [glow], aura, auraSize: 1.7, raiseX: [-1.8, -1.8], strikeX: [-0.2, -0.2] });
}

// 9. Arcane Cultist: blue robed mage with a gold trim and a glowing orb.
export function buildArcaneCultist() {
  const g = new THREE.Group();
  const robe = flashMat(0x2c3f8e, { roughness: 0.9 });
  const robeDark = flashMat(0x1d2a63, { roughness: 0.9 });
  const gold = plainMat(0xe8c25a, { roughness: 0.5, metalness: 0.4 });
  const dark = plainMat(0x0e1226);
  const eyeWhite = eyeWhiteMat();
  const glow = glowMat(0xbff2ff, 0x4fc8ff, 2.2);
  addMesh(g, geo('cone', 0.4, 1.12, 10), robe, 0, 0.56, 0);
  addMesh(g, geo('torus', 0.3, 0.035, 6, 16), gold, 0, 0.62, 0, Math.PI / 2, 0, 0);
  addMesh(g, geo('cyl', 0.22, 0.3, 0.34, 9), robeDark, 0, 1.18, 0);
  addMesh(g, geo('sph', 0.2, 12, 10), robeDark, 0, 1.48, 0.02); // hood
  addMesh(g, geo('sph', 0.14, 10, 8), dark, 0, 1.46, 0.12); // face void
  addMesh(g, geo('sph', 0.055, 8, 6), eyeWhite, -0.06, 1.48, 0.24);
  addMesh(g, geo('sph', 0.055, 8, 6), eyeWhite, 0.06, 1.48, 0.24);
  addMesh(g, geo('sph', 0.038, 8, 6), glow, -0.06, 1.48, 0.24);
  addMesh(g, geo('sph', 0.038, 8, 6), glow, 0.06, 1.48, 0.24);
  addMesh(g, geo('cone', 0.16, 0.44, 8), robe, 0, 1.8, -0.1, -0.3, 0, 0); // tall hood tip
  addMesh(g, geo('torus', 0.21, 0.03, 6, 14), gold, 0, 1.32, 0, Math.PI / 2, 0, 0);
  // robe trim detail
  addMesh(g, geo('torus', 0.36, 0.015, 6, 16), gold, 0, 0.7, 0, Math.PI / 2, 0, 0);
  addMesh(g, geo('torus', 0.38, 0.015, 6, 16), gold, 0, 0.82, 0, Math.PI / 2, 0, 0);
  const arms = twoArms(g, 0.055, 0.36, robe, 1.22, 0.28);
  arms[0].rotation.x = -1.05; arms[1].rotation.x = -1.05;
  const { orb, orbMat } = makeOrb(arms[1], 0x9fe8ff, 0, -0.5, 0.05, 0.14);
  orb.visible = true;
  addMesh(arms[0], geo('cyl', 0.025, 0.025, 1.3, 6), gold, 0.05, -0.55, 0.2, 2.2, 0, 0); // staff
  addMesh(arms[0], geo('oct', 0.1, 0), glow, 0.05, 0.0, 0.82);
  const armor = [
    plate(g, geo('oct', 0.09, 0), glow, 1, -0.48, 1.34, 0.1, 0, 0.6, 0, 1, 1.5, 1),
    plate(g, geo('oct', 0.09, 0), glow, 1, 0.48, 1.34, 0.1, 0, 0.6, 0, 1, 1.5, 1),
    plate(g, geo('torus', 0.36, 0.03, 6, 18), glow, 2, 0, 1.62, -0.4, 0, 0),
    plate(g, geo('oct', 0.08, 0), glow, 3, -0.34, 0.86, -0.3, 0, 0, 0, 1, 1.6, 1),
    plate(g, geo('oct', 0.08, 0), glow, 3, 0.34, 0.86, -0.3, 0, 0, 0, 1, 1.6, 1),
    plate(g, geo('cone', 0.1, 0.36, 6), gold, 4, -0.2, 1.72, 0, 0, 0.45),
    plate(g, geo('cone', 0.1, 0.36, 6), gold, 4, 0.2, 1.72, 0, 0, -0.45),
  ];
  const aura = makeAura(0x5fc8ff, 1.5);
  g.add(aura);
  return sculpt(g, [robe, robeDark], arms, [-1.05, -1.05], { armor, glows: [glow], aura, auraSize: 1.5, orbMat, raiseX: [-2.4, -2.4], strikeX: [-0.6, -0.6] });
}

// 10. Iron Brute: massive armoured brute with a visor glow and a hammer.
export function buildIronBrute() {
  const g = new THREE.Group();
  const steel = flashMat(0x4a5260, { roughness: 0.55, metalness: 0.5 });
  const plateM = flashMat(0x2f3642, { roughness: 0.5, metalness: 0.55 });
  const trim = flashMat(0x8a94a6, { roughness: 0.45, metalness: 0.55 });
  const dark = plainMat(0x1a1e26);
  const glow = glowMat(0xffb060, 0xff5a10, 2.2);
  addMesh(g, geo('box', 0.92, 0.86, 0.6), steel, 0, 1.2, 0); // torso
  // armor rivets
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? 0.32 : -0.32);
    const y = 1.45 - Math.floor(i / 2) * 0.3;
    addMesh(g, geo('sph', 0.03, 6, 4), trim, x, y, 0.31);
  }
  addMesh(g, geo('box', 0.7, 0.3, 0.64), plateM, 0, 0.92, 0); // waist
  addMesh(g, geo('sph', 0.34, 10, 8), plateM, -0.56, 1.6, 0, 0, 0, 0, 1, 0.85, 1);
  addMesh(g, geo('sph', 0.34, 10, 8), plateM, 0.56, 1.6, 0, 0, 0, 0, 1, 0.85, 1);
  addMesh(g, geo('box', 0.46, 0.42, 0.44), plateM, 0, 1.82, 0.06); // helm
  addMesh(g, geo('box', 0.36, 0.07, 0.05), glow, 0, 1.84, 0.29); // visor slit
  addMesh(g, geo('cone', 0.06, 0.22, 5), dark, -0.22, 2.06, 0.04, 0, 0, 0.5);
  addMesh(g, geo('cone', 0.06, 0.22, 5), dark, 0.22, 2.06, 0.04, 0, 0, -0.5);
  addMesh(g, geo('box', 0.5, 0.12, 0.5), plateM, 0, 1.66, 0.06); // neck guard
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.62 * sx, 1.5, 0);
    addMesh(p, geo('caps', 0.16, 0.46, 3, 8), dark, 0, -0.32, 0);
    addMesh(p, geo('box', 0.3, 0.26, 0.3), steel, 0, -0.68, 0.02); // gauntlet
    p.rotation.x = -0.85;
    g.add(p);
    arms.push(p);
  }
  // heavy hammer in the right hand
  const hammer = new THREE.Group();
  addMesh(hammer, geo('cyl', 0.055, 0.055, 1.1, 6), dark, 0, -0.5, 0);
  addMesh(hammer, geo('box', 0.5, 0.34, 0.34), plateM, 0, -1.08, 0);
  addMesh(hammer, geo('box', 0.54, 0.08, 0.38), glow, 0, -1.08, 0);
  hammer.position.set(0, -0.74, 0.06);
  arms[1].add(hammer);
  const legGeo = geo('box', 0.32, 0.52, 0.36);
  for (const sx of [-1, 1]) {
    addMesh(g, legGeo, plateM, 0.26 * sx, 0.42, 0);
    addMesh(g, geo('box', 0.36, 0.18, 0.5), dark, 0.26 * sx, 0.09, 0.08);
  }
  const armor = [
    plate(g, geo('cone', 0.1, 0.36, 6), steel, 1, -0.62, 1.86, 0, 0, 0.55),
    plate(g, geo('cone', 0.1, 0.36, 6), steel, 1, 0.62, 1.86, 0, 0, -0.55),
    plate(g, geo('box', 0.96, 0.14, 0.66), glow, 2, 0, 1.32, 0, 0, 0, 0.6, 1, 0.3),
    plate(g, geo('cone', 0.09, 0.4, 5), dark, 3, 0, 2.12, 0, 0, 0),
    plate(g, geo('box', 0.34, 0.34, 0.08), glow, 4, 0, 1.24, 0, 0, 0.78, 1, 0.5, 1),
  ];
  const aura = makeAura(0xff8a3a, 2.4);
  g.add(aura);
  return sculpt(g, [steel, plateM], arms, [-0.85, -0.85], { armor, glows: [glow], aura, auraSize: 2.4, raiseX: [-2.45, -2.6], strikeX: [-0.15, 0.55] });
}

// =====================================================================
// TIER 3
// =====================================================================

// 11. Soul Reaver: floating teal reaper with a hood, wisp tail and glowing scythe.
export function buildSoulReaver() {
  const g = new THREE.Group();
  const cloak = flashMat(0x1f5a58, { roughness: 0.9 });
  const dark = plainMat(0x0f2626);
  const eyeWhite = eyeWhiteMat();
  const glow = glowMat(0xc8fff0, 0x4cffc0, 2.2);
  addMesh(g, geo('cone', 0.4, 1.2, 9), cloak, 0, 0.95, 0);
  addMesh(g, geo('cone', 0.24, 0.6, 8), dark, 0, 0.36, -0.04, Math.PI, 0, 0); // wisp tail
  addMesh(g, geo('sph', 0.21, 12, 10), dark, 0, 1.62, 0.02);
  addMesh(g, geo('cone', 0.24, 0.46, 8), cloak, 0, 1.8, -0.06, -0.25, 0, 0);
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, -0.08, 1.64, 0.21);
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, 0.08, 1.64, 0.21);
  addMesh(g, geo('sph', 0.05, 8, 6), glow, -0.08, 1.64, 0.21);
  addMesh(g, geo('sph', 0.05, 8, 6), glow, 0.08, 1.64, 0.21);
  addMesh(g, geo('torus', 0.16, 0.03, 6, 14), glow, 0, 1.3, 0.0, Math.PI / 2, 0, 0);
  // wisp tendrils on the cloak
  addMesh(g, geo('cone', 0.03, 0.2, 4), glow, -0.12, 0.8, -0.1, 0.3, 0, 0.4);
  addMesh(g, geo('cone', 0.03, 0.2, 4), glow, 0.12, 0.8, -0.1, 0.3, 0, -0.4);
  const arms = twoArms(g, 0.05, 0.4, cloak, 1.4, 0.3, { geo: geo('sph', 0.07, 8, 6), mat: dark });
  // scythe in the right hand
  const scythe = new THREE.Group();
  addMesh(scythe, geo('cyl', 0.035, 0.035, 1.5, 6), dark, 0, -0.2, 0);
  addMesh(scythe, geo('box', 0.72, 0.09, 0.05), glow, 0.3, -0.92, 0, 0, 0, -0.25);
  addMesh(scythe, geo('cone', 0.07, 0.3, 5), glow, 0.66, -1.06, 0, 0, 0, -1.3);
  scythe.position.set(0, -0.45, 0.06);
  arms[1].add(scythe);
  const armor = [
    plate(g, geo('sph', 0.07, 8, 6), glow, 1, -0.2, 1.02, 0.06),
    plate(g, geo('sph', 0.07, 8, 6), glow, 1, 0.2, 1.02, 0.06),
    plate(g, geo('cone', 0.08, 0.4, 6), dark, 2, -0.34, 1.56, 0, 0, 0, 0.5),
    plate(g, geo('cone', 0.08, 0.4, 6), dark, 2, 0.34, 1.56, 0, 0, 0, -0.5),
    plate(g, geo('torus', 0.3, 0.035, 6, 18), glow, 3, 0, 0.86, 0.2, 0.3, 0),
    plate(g, geo('oct', 0.08, 0), glow, 4, -0.44, 1.5, 0.1, 0, 0.5, 0, 1, 1.6, 1),
    plate(g, geo('oct', 0.08, 0), glow, 4, 0.44, 1.5, 0.1, 0, 0.5, 0, 1, 1.6, 1),
  ];
  const aura = makeAura(0x4cffc0, 1.9);
  g.add(aura);
  return sculpt(g, [cloak], arms, [-0.75, -0.9], { armor, glows: [glow], aura, auraSize: 1.9, raiseX: [-2.5, -2.7], strikeX: [-0.2, 0.35] });
}

// 12. Rift Hunter: sleek quadruped with glowing purple back fins.
export function buildRiftHunter() {
  const g = new THREE.Group();
  const hide = flashMat(0x3a2c5c, { roughness: 0.8 });
  const dark = plainMat(0x18102a);
  const eyeWhite = eyeWhiteMat();
  const glow = glowMat(0xd8a8ff, 0x9a3cff, 2.2);
  addMesh(g, geo('caps', 0.24, 0.62, 4, 8), hide, 0, 0.74, -0.05, Math.PI / 2, 0, 0); // body
  addMesh(g, geo('sph', 0.24, 10, 8), hide, 0, 0.86, 0.5, 0, 0, 0, 0.9, 0.8, 1.15); // head
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, -0.11, 0.9, 0.71);
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, 0.11, 0.9, 0.71);
  addMesh(g, geo('sph', 0.045, 8, 6), glow, -0.11, 0.9, 0.71);
  addMesh(g, geo('sph', 0.045, 8, 6), glow, 0.11, 0.9, 0.71);
  addMesh(g, geo('box', 0.16, 0.04, 0.08), dark, 0, 0.76, 0.72);
  addMesh(g, geo('cone', 0.1, 0.62, 6), hide, 0, 0.8, -0.62, 1.9, 0, 0); // tail
  addMesh(g, geo('cone', 0.07, 0.3, 5), glow, 0, 0.82, -0.94, 1.3, 0, 0);
  addMesh(g, geo('sph', 0.1, 8, 6), glow, 0, 0.82, 0.22); // rift core
  const arms = [];
  const legGeo = geo('caps', 0.06, 0.36, 3, 6);
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.24 * sx, 0.62, 0.34);
    addMesh(p, legGeo, hide, 0.05 * sx, -0.24, 0.04, 0.4, 0, 0.3 * sx);
    addMesh(p, geo('box', 0.1, 0.05, 0.2), dark, 0.08 * sx, -0.44, 0.1);
    g.add(p);
    arms.push(p);
    addMesh(g, legGeo, hide, 0.24 * sx, 0.6, -0.34, -0.4, 0, 0.3 * sx);
    addMesh(g, geo('box', 0.1, 0.05, 0.2), dark, 0.34 * sx, 0.2, -0.42);
  }
  for (let i = 0; i < 3; i++) addMesh(g, geo('cone', 0.09, 0.42, 4), glow, 0, 1.08, 0.26 - i * 0.3, -0.55, 0, 0, 1, 1, 0.4);
  // surface spines on the back
  for (let i = 0; i < 4; i++) addMesh(g, geo('cone', 0.04, 0.2, 4), dark, (i - 1.5) * 0.12, 0.85, -0.1, -0.7, 0, 0, 1, 1, 0.5);
  const armor = [
    plate(g, geo('cone', 0.08, 0.4, 4), glow, 1, -0.18, 1.02, 0.1, -0.45, 0.5, 1, 1, 0.4),
    plate(g, geo('cone', 0.08, 0.4, 4), glow, 1, 0.18, 1.02, 0.1, -0.45, -0.5, 1, 1, 0.4),
    plate(g, geo('cone', 0.08, 0.36, 4), glow, 2, 0.2, 0.94, -0.45, -0.75, 0.3, 1, 1, 0.4),
    plate(g, geo('cone', 0.08, 0.36, 4), glow, 2, -0.2, 0.94, -0.45, -0.75, -0.3, 1, 1, 0.4),
    plate(g, geo('cone', 0.06, 0.3, 5), dark, 3, -0.2, 1.02, 0.6, 0, 0.4),
    plate(g, geo('cone', 0.06, 0.3, 5), dark, 3, 0.2, 1.02, 0.6, 0, -0.4),
    plate(g, geo('torus', 0.3, 0.03, 6, 16), glow, 4, 0, 0.82, 0.2, 0.3, 0),
  ];
  const aura = makeAura(0xa64cff, 1.7);
  g.add(aura);
  return sculpt(g, [hide], arms, [-0.15, -0.15], { armor, glows: [glow], aura, auraSize: 1.7, raiseX: [-1.1, -1.1], strikeX: [0.5, 0.5] });
}

// 13. Plague Carrier: bloated diseased brute with glowing pustules.
export function buildPlagueCarrier() {
  const g = new THREE.Group();
  const skin = flashMat(0x6a6a3a, { roughness: 0.95 });
  const dark = plainMat(0x2c2c18);
  const pus = glowMat(0xe8ff8a, 0xa8e82a, 1.9);
  const eyeWhite = eyeWhiteMat();
  const red = glowMat(0xffb0a0, 0xff5040, 1.6);
  addMesh(g, geo('sph', 0.62, 12, 10), skin, 0, 0.96, 0, 0, 0, 0, 1.1, 1.0, 1.0); // bloated body
  addMesh(g, geo('sph', 0.44, 12, 10), skin, 0, 1.08, -0.34, 0, 0, 0, 1.05, 0.95, 0.9); // hunched back
  addMesh(g, geo('sph', 0.28, 10, 8), skin, 0, 1.24, 0.44); // head
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, -0.1, 1.28, 0.69);
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, 0.1, 1.28, 0.69);
  addMesh(g, geo('sph', 0.05, 8, 6), red, -0.1, 1.28, 0.69);
  addMesh(g, geo('sph', 0.05, 8, 6), red, 0.1, 1.28, 0.69);
  addMesh(g, geo('box', 0.24, 0.07, 0.1), dark, 0, 1.12, 0.69);
  const arms = twoArms(g, 0.13, 0.4, skin, 1.1, 0.62, { geo: geo('sph', 0.17, 8, 6), mat: skin });
  const legGeo = geo('caps', 0.14, 0.22, 3, 8);
  addMesh(g, legGeo, dark, -0.28, 0.24, 0);
  addMesh(g, legGeo, dark, 0.28, 0.24, 0);
  addMesh(g, geo('sph', 0.16, 8, 6), pus, 0.34, 1.26, 0.1);
  addMesh(g, geo('sph', 0.12, 8, 6), pus, -0.3, 1.32, -0.12);
  addMesh(g, geo('sph', 0.14, 8, 6), pus, 0.1, 1.5, -0.36);
  // extra pustules for surface detail
  addMesh(g, geo('sph', 0.09, 8, 6), pus, -0.2, 1.0, 0.3);
  addMesh(g, geo('sph', 0.09, 8, 6), pus, 0.25, 1.15, -0.15);
  const armor = [
    plate(g, geo('sph', 0.15, 8, 6), pus, 1, -0.44, 0.98, 0.26),
    plate(g, geo('sph', 0.12, 8, 6), pus, 1, -0.06, 1.56, -0.1),
    plate(g, geo('sph', 0.16, 8, 6), pus, 2, 0.48, 0.86, -0.2),
    plate(g, geo('cone', 0.08, 0.3, 5), dark, 2, -0.36, 1.56, 0.1, 0, 0.5),
    plate(g, geo('cone', 0.08, 0.3, 5), dark, 3, 0.36, 1.56, 0.1, 0, -0.5),
    plate(g, geo('sph', 0.14, 8, 6), pus, 3, 0.16, 1.32, 0.26),
    plate(g, geo('torus', 0.46, 0.04, 6, 18), pus, 4, 0, 0.96, Math.PI / 2, 0, 0),
  ];
  const aura = makeAura(0xb8f03a, 2.2);
  g.add(aura);
  return sculpt(g, [skin], arms, [-0.6, -0.6], { armor, glows: [pus, red], aura, auraSize: 2.2, raiseX: [-2.2, -2.2], strikeX: [-0.1, -0.1] });
}

// 14. Stormcaller: hovering hooded elemental on a cloud base with a storm staff.
export function buildStormcaller() {
  const g = new THREE.Group();
  const robe = flashMat(0x3a5a8e, { roughness: 0.8 });
  const dark = plainMat(0x18243c);
  const cloud = plainMat(0xc9d6e8, { roughness: 1 });
  const eyeWhite = eyeWhiteMat();
  const glow = glowMat(0xeaf8ff, 0x6fd8ff, 2.4);
  addMesh(g, geo('cone', 0.38, 1.05, 9), robe, 0, 1.02, 0);
  addMesh(g, geo('sph', 0.21, 12, 10), dark, 0, 1.62, 0.02);
  addMesh(g, geo('cone', 0.24, 0.42, 8), robe, 0, 1.82, -0.06, -0.25, 0, 0);
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, -0.08, 1.64, 0.21);
  addMesh(g, geo('sph', 0.07, 8, 6), eyeWhite, 0.08, 1.64, 0.21);
  addMesh(g, geo('sph', 0.05, 8, 6), glow, -0.08, 1.64, 0.21);
  addMesh(g, geo('sph', 0.05, 8, 6), glow, 0.08, 1.64, 0.21);
  // crackling crown
  addMesh(g, geo('cone', 0.05, 0.3, 4), glow, -0.14, 2.02, 0.02, 0, 0, 0.55);
  addMesh(g, geo('cone', 0.05, 0.36, 4), glow, 0.02, 2.08, 0, 0, 0, -0.1);
  addMesh(g, geo('cone', 0.05, 0.3, 4), glow, 0.16, 2.02, 0.02, 0, 0, -0.6);
  // cloud base the spirit floats on
  addMesh(g, geo('sph', 0.3, 10, 8), cloud, -0.2, 0.42, 0.05, 0, 0, 0, 1.1, 0.55, 0.9);
  addMesh(g, geo('sph', 0.26, 10, 8), cloud, 0.24, 0.4, -0.04, 0, 0, 0, 1.1, 0.55, 0.9);
  addMesh(g, geo('sph', 0.24, 10, 8), cloud, 0, 0.38, 0.22, 0, 0, 0, 1.1, 0.5, 0.9);
  // extra cloud puffs for surface detail
  addMesh(g, geo('sph', 0.14, 8, 6), cloud, -0.32, 0.4, 0.14, 0, 0, 0, 1.1, 0.5, 0.9);
  addMesh(g, geo('sph', 0.12, 8, 6), cloud, 0.3, 0.36, -0.12, 0, 0, 0, 1.1, 0.5, 0.9);
  const arms = twoArms(g, 0.055, 0.38, robe, 1.4, 0.3);
  arms[0].rotation.x = -1.1; arms[1].rotation.x = -1.1;
  const { orb, orbMat } = makeOrb(arms[1], 0xbfeeff, 0, -0.56, 0.05, 0.16);
  orb.visible = true;
  addMesh(arms[0], geo('cyl', 0.03, 0.03, 1.5, 6), dark, 0, -0.5, 0.18, 2.1, 0, 0); // staff
  addMesh(arms[0], geo('oct', 0.12, 0), glow, 0, 0.12, 0.92);
  const armor = [
    plate(g, geo('oct', 0.08, 0), glow, 1, -0.46, 1.04, 0.1, 0, 0.8, 0, 1, 1.6, 1),
    plate(g, geo('oct', 0.08, 0), glow, 1, 0.46, 1.04, 0.1, 0, 0.8, 0, 1, 1.6, 1),
    plate(g, geo('torus', 0.42, 0.03, 6, 18), glow, 2, 0, 0.72, 0.15, 0, 0),
    plate(g, geo('cone', 0.06, 0.34, 4), glow, 3, -0.36, 1.76, 0, 0, 0.9),
    plate(g, geo('cone', 0.06, 0.34, 4), glow, 3, 0.36, 1.76, 0, 0, -0.9),
    plate(g, geo('sph', 0.3, 10, 8), cloud, 4, -0.4, 0.46, 0, 0, 0, 1, 0.5, 0.9),
    plate(g, geo('sph', 0.3, 10, 8), cloud, 4, 0.42, 0.44, 0, 0, 0, 1, 0.5, 0.9),
  ];
  const aura = makeAura(0x8fe2ff, 1.8);
  g.add(aura);
  return sculpt(g, [robe], arms, [-1.1, -1.1], { armor, glows: [glow], aura, auraSize: 1.8, orbMat, raiseX: [-2.5, -2.5], strikeX: [-0.6, -0.6] });
}

// 15. Shadow Summoner: dark robed mage with a horned crown and orbiting crystals.
export function buildShadowSummoner() {
  const g = new THREE.Group();
  const robe = flashMat(0x3a2458, { roughness: 0.9 });
  const robeDark = flashMat(0x26163c, { roughness: 0.9 });
  const dark = plainMat(0x100a1c);
  const eyeWhite = eyeWhiteMat();
  const glow = glowMat(0xf0b8ff, 0xc03cff, 2.3);
  addMesh(g, geo('cone', 0.42, 1.2, 10), robe, 0, 0.6, 0);
  addMesh(g, geo('cyl', 0.24, 0.32, 0.36, 9), robeDark, 0, 1.24, 0);
  addMesh(g, geo('sph', 0.22, 12, 10), robeDark, 0, 1.56, 0.02);
  addMesh(g, geo('sph', 0.15, 10, 8), dark, 0, 1.54, 0.12);
  addMesh(g, geo('sph', 0.06, 8, 6), eyeWhite, -0.065, 1.56, 0.25);
  addMesh(g, geo('sph', 0.06, 8, 6), eyeWhite, 0.065, 1.56, 0.25);
  addMesh(g, geo('sph', 0.042, 8, 6), glow, -0.065, 1.56, 0.25);
  addMesh(g, geo('sph', 0.042, 8, 6), glow, 0.065, 1.56, 0.25);
  addMesh(g, geo('cone', 0.07, 0.42, 6), dark, -0.2, 1.9, 0, 0, 0, 0.55); // horns
  addMesh(g, geo('cone', 0.07, 0.42, 6), dark, 0.2, 1.9, 0, 0, 0, -0.55);
  addMesh(g, geo('cone', 0.09, 0.4, 6), glow, 0, 1.98, 0, 0, 0, 0);
  // horn detail
  addMesh(g, geo('cone', 0.03, 0.16, 4), dark, -0.2, 1.92, 0.06, 0, 0, 0.4);
  addMesh(g, geo('cone', 0.03, 0.16, 4), dark, 0.2, 1.92, 0.06, 0, 0, -0.4);
  addMesh(g, geo('torus', 0.23, 0.035, 6, 14), glow, 0, 1.38, 0, Math.PI / 2, 0, 0);
  const arms = twoArms(g, 0.055, 0.38, robe, 1.28, 0.3);
  arms[0].rotation.x = -1.1; arms[1].rotation.x = -1.1;
  const { orb, orbMat } = makeOrb(arms[1], 0xe0a0ff, 0, -0.56, 0.06, 0.15);
  orb.visible = true;
  const spin = new THREE.Group();
  spin.position.y = 1.1;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    addMesh(spin, geo('oct', 0.1, 0), glow, Math.cos(a) * 0.62, (i - 1) * 0.16, Math.sin(a) * 0.62, 0, a, 0.3, 1, 1.7, 1);
  }
  g.add(spin);
  const armor = [
    plate(spin, geo('oct', 0.1, 0), glow, 1, 0, 0.36, 0.52, 0.3, 0.8, 0, 1, 1.8, 1),
    plate(spin, geo('oct', 0.1, 0), glow, 1, 0, -0.36, -0.52, 0.3, 0.8, 0, 1, 1.8, 1),
    plate(g, geo('cone', 0.07, 0.3, 5), dark, 2, -0.34, 1.46, 0, 0, 0, 0.7),
    plate(g, geo('cone', 0.07, 0.3, 5), dark, 2, 0.34, 1.46, 0, 0, 0, -0.7),
    plate(g, geo('torus', 0.4, 0.035, 6, 18), glow, 3, 0, 0.82, 0.2, 0, 0),
    plate(g, geo('oct', 0.1, 0), glow, 4, -0.5, 1.2, 0.1, 0, 0.5, 0, 1, 1.6, 1),
    plate(g, geo('oct', 0.1, 0), glow, 4, 0.5, 1.2, 0.1, 0, 0.5, 0, 1, 1.6, 1),
  ];
  const aura = makeAura(0xc04cff, 1.9);
  g.add(aura);
  return sculpt(g, [robe, robeDark], arms, [-1.1, -1.1], { armor, glows: [glow], aura, auraSize: 1.9, orbMat, spin, spinSpeed: 1.4, raiseX: [-2.5, -2.5], strikeX: [-0.6, -0.6] });
}

// =====================================================================
// TIER 4 (ELITE)
// =====================================================================

// 16. Chaos Knight: heavy black-red knight with a horned helm and a jagged sword.
export function buildChaosKnight() {
  const g = new THREE.Group();
  const armorM = flashMat(0x3a2630, { roughness: 0.5, metalness: 0.5 });
  const trim = flashMat(0x7a1f2a, { roughness: 0.55, metalness: 0.4 });
  const dark = plainMat(0x140c10);
  const glow = glowMat(0xffb090, 0xff2a1a, 2.4);
  addMesh(g, geo('box', 0.78, 0.8, 0.5), armorM, 0, 1.24, 0);
  addMesh(g, geo('sph', 0.3, 10, 8), armorM, -0.5, 1.6, 0, 0, 0, 0, 1.1, 0.8, 1.05);
  addMesh(g, geo('sph', 0.3, 10, 8), armorM, 0.5, 1.6, 0, 0, 0, 0, 1.1, 0.8, 1.05);
  addMesh(g, geo('box', 0.4, 0.42, 0.4), armorM, 0, 1.84, 0.04);
  // helm spikes
  addMesh(g, geo('cone', 0.04, 0.2, 4), dark, -0.12, 2.1, 0.06, 0, 0, 0.4);
  addMesh(g, geo('cone', 0.04, 0.2, 4), dark, 0.12, 2.1, 0.06, 0, 0, -0.4);
  addMesh(g, geo('box', 0.32, 0.06, 0.05), glow, 0, 1.86, 0.25);
  addMesh(g, geo('cone', 0.07, 0.44, 6), dark, -0.24, 2.14, 0.02, -0.15, 0, 0.5);
  addMesh(g, geo('cone', 0.07, 0.44, 6), dark, 0.24, 2.14, 0.02, -0.15, 0, -0.5);
  addMesh(g, geo('box', 0.5, 0.1, 0.08), glow, 0, 1.42, 0.26); // glowing chest crest
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.54 * sx, 1.5, 0);
    addMesh(p, geo('caps', 0.13, 0.48, 3, 8), dark, 0, -0.32, 0);
    addMesh(p, geo('box', 0.26, 0.24, 0.26), armorM, 0, -0.68, 0.02);
    addMesh(p, geo('box', 0.3, 0.06, 0.3), trim, 0, -0.56, 0.02);
    p.rotation.x = -0.8;
    g.add(p);
    arms.push(p);
  }
  // jagged chaos blade
  const sword = new THREE.Group();
  addMesh(sword, geo('box', 0.08, 0.24, 0.08), dark, 0, -0.82, 0.02);
  addMesh(sword, geo('box', 0.34, 0.07, 0.1), trim, 0, -0.94, 0.02);
  addMesh(sword, geo('box', 0.14, 1.0, 0.05), glow, 0, -1.46, 0.02);
  addMesh(sword, geo('cone', 0.1, 0.3, 4), glow, 0, -2.08, 0.02, Math.PI, 0, 0);
  addMesh(sword, geo('cone', 0.07, 0.24, 4), glow, -0.16, -1.32, 0.02, 0, 0, 0.9);
  addMesh(sword, geo('cone', 0.07, 0.24, 4), glow, 0.16, -1.56, 0.02, 0, 0, -0.9);
  sword.position.set(0, -0.72, 0.06);
  arms[1].add(sword);
  const legGeo = geo('box', 0.26, 0.5, 0.3);
  for (const sx of [-1, 1]) {
    addMesh(g, legGeo, armorM, 0.22 * sx, 0.42, 0);
    addMesh(g, geo('box', 0.3, 0.16, 0.44), dark, 0.22 * sx, 0.08, 0.07);
  }
  const armor = [
    plate(g, geo('cone', 0.09, 0.36, 5), trim, 1, -0.56, 1.86, 0, 0, 0.6),
    plate(g, geo('cone', 0.09, 0.36, 5), trim, 1, 0.56, 1.86, 0, 0, -0.6),
    plate(g, geo('box', 0.84, 0.14, 0.56), glow, 2, 0, 1.2, 0, 0, 0, 0.5, 1, 0.3),
    plate(g, geo('cone', 0.09, 0.4, 5), dark, 3, 0, 2.36, 0, 0, 0),
    plate(g, geo('cone', 0.09, 0.34, 5), trim, 3, -0.32, 2.2, 0, 0, 0.85),
    plate(g, geo('cone', 0.09, 0.34, 5), trim, 3, 0.32, 2.2, 0, 0, -0.85),
    plate(arms[1], geo('sph', 0.16, 8, 6), glow, 4, 0.08, -0.76, 0.02, 0, 0, 0, 0.6, 1.4, 1.1),
  ];
  const aura = makeAura(0xff3a2a, 2.3);
  g.add(aura);
  return sculpt(g, [armorM, trim], arms, [-0.8, -0.8], { armor, glows: [glow], aura, auraSize: 2.3, raiseX: [-2.5, -2.7], strikeX: [-0.15, 0.5] });
}

// 17. Crystal Devourer: huge rock beast with glowing crystal clusters on its back.
export function buildCrystalDevourer() {
  const g = new THREE.Group();
  const rock = toonify(pbr('rock', { color: 0x3d4650, repeat: [2, 2], roughness: 0.9, metalness: 0.05 }), TOON);
  const rockDark = toonify(pbr('rock', { color: 0x232a32, repeat: [2, 2], roughness: 0.9, metalness: 0.05 }), TOON);
  const eyeWhite = eyeWhiteMat();
  const crystal = glowMat(0xc8fbff, 0x4fe0ff, 2.2);
  const crystal2 = glowMat(0xffb8f0, 0xd04cff, 2.0);
  addMesh(g, geo('dode', 0.72, 0), rock, 0, 1.15, 0, 0.2, 0.3, 0, 1.25, 0.95, 1.1); // body
  addMesh(g, geo('dode', 0.42, 0), rockDark, 0, 1.28, 0.5, 0.4, 0.2, 0, 1.1, 0.8, 0.9); // head
  addMesh(g, geo('box', 0.4, 0.1, 0.3), rockDark, 0, 0.96, 0.74); // jaw
  addMesh(g, geo('sph', 0.085, 8, 6), eyeWhite, -0.16, 1.3, 0.88);
  addMesh(g, geo('sph', 0.085, 8, 6), eyeWhite, 0.16, 1.3, 0.88);
  addMesh(g, geo('sph', 0.06, 8, 6), crystal, -0.16, 1.3, 0.88);
  addMesh(g, geo('sph', 0.06, 8, 6), crystal, 0.16, 1.3, 0.88);
  // extra crystal bumps on the body
  addMesh(g, geo('oct', 0.08, 0), crystal, -0.4, 1.1, 0.3, 0, 0.4, 0.3, 1, 1.4, 1);
  addMesh(g, geo('oct', 0.08, 0), crystal2, 0.4, 1.1, -0.3, 0, 2.0, -0.3, 1, 1.4, 1);
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.82 * sx, 1.3, 0.05);
    addMesh(p, geo('dode', 0.32, 0), rock, 0, 0, 0);
    addMesh(p, geo('caps', 0.17, 0.4, 3, 8), rockDark, 0.04 * sx, -0.38, 0);
    addMesh(p, geo('dode', 0.26, 0), rock, 0.06 * sx, -0.74, 0.04);
    p.rotation.x = -0.5;
    g.add(p);
    arms.push(p);
  }
  const legGeo = geo('caps', 0.2, 0.26, 3, 8);
  for (const sx of [-1, 1]) {
    addMesh(g, legGeo, rockDark, 0.34 * sx, 0.3, 0);
    addMesh(g, geo('box', 0.38, 0.18, 0.5), rockDark, 0.34 * sx, 0.09, 0.08);
  }
  // main crystal cluster
  addMesh(g, geo('oct', 0.3, 0), crystal, 0, 2.02, -0.2, 0, 0.4, 0.1, 1, 2.6, 1);
  addMesh(g, geo('oct', 0.22, 0), crystal2, -0.36, 1.8, -0.12, 0, 0.9, 0.35, 1, 2.2, 1);
  addMesh(g, geo('oct', 0.22, 0), crystal, 0.38, 1.78, -0.14, 0, 2.1, -0.35, 1, 2.2, 1);
  const armor = [
    plate(g, geo('oct', 0.2, 0), crystal, 1, 0, 1.9, -0.52, -0.5, 0.2, 0, 1, 2.0, 1),
    plate(g, geo('oct', 0.18, 0), crystal2, 1, -0.56, 1.62, 0.14, 0, 0.6, 0.6, 1, 2.0, 1),
    plate(g, geo('oct', 0.18, 0), crystal, 1, 0.58, 1.62, 0.12, 0, 2.5, -0.6, 1, 2.0, 1),
    plate(g, geo('oct', 0.26, 0), crystal2, 2, 0, 2.24, -0.42, -0.3, 0, 0, 1, 1.8, 1),
    plate(g, geo('oct', 0.16, 0), crystal, 3, -0.88, 1.56, 0.02, 0, 0, 0, 1, 1.8, 1),
    plate(g, geo('oct', 0.16, 0), crystal, 3, 0.88, 1.56, 0.02, 0, 0, 0, 1, 1.8, 1),
    plate(g, geo('torus', 0.5, 0.04, 6, 18), crystal, 4, 0, 1.18, Math.PI / 2, 0, 0, 1.2, 1, 1.0),
  ];
  const aura = makeAura(0x6fe8ff, 2.6);
  g.add(aura);
  return sculpt(g, [rock], arms, [-0.5, -0.5], { armor, glows: [crystal, crystal2], aura, auraSize: 2.6, raiseX: [-2.5, -2.5], strikeX: [-0.1, -0.1] });
}

// 18. Night Terror: lanky black stalker with a pale mask and long limbs.
export function buildNightTerror() {
  const g = new THREE.Group();
  const hide = flashMat(0x15121e, { roughness: 0.95 });
  const dark = plainMat(0x0a0810);
  const mask = flashMat(0xe8e4dc, { roughness: 0.6 });
  const eyeWhite = eyeWhiteMat();
  const glow = glowMat(0xff9a9a, 0xff2a3a, 2.2);
  addMesh(g, geo('caps', 0.16, 0.56, 3, 8), hide, 0, 1.24, 0, 0.15, 0, 0, 1, 1, 0.8);
  addMesh(g, geo('sph', 0.21, 12, 10), hide, 0, 1.76, 0.06);
  addMesh(g, geo('sph', 0.16, 10, 8), mask, 0, 1.74, 0.19, 0, 0, 0, 0.95, 1.15, 0.6);
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, -0.065, 1.78, 0.3);
  addMesh(g, geo('sph', 0.065, 8, 6), eyeWhite, 0.065, 1.78, 0.3);
  addMesh(g, geo('sph', 0.045, 8, 6), glow, -0.065, 1.78, 0.3);
  addMesh(g, geo('sph', 0.045, 8, 6), glow, 0.065, 1.78, 0.3);
  addMesh(g, geo('box', 0.09, 0.025, 0.03), dark, 0, 1.63, 0.31);
  // scars on the body
  addMesh(g, geo('box', 0.02, 0.18, 0.02), dark, -0.08, 1.4, 0.16, 0, 0, 0.4);
  addMesh(g, geo('box', 0.02, 0.12, 0.02), dark, 0.1, 1.3, 0.14, 0, 0, -0.3);
  addMesh(g, geo('cone', 0.07, 0.34, 5), hide, 0, 2.02, 0.02, -0.3, 0, 0);
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.3 * sx, 1.5, 0);
    addMesh(p, geo('caps', 0.05, 0.5, 3, 6), hide, 0, -0.3, 0.02, 0.2, 0, 0);
    addMesh(p, geo('caps', 0.045, 0.42, 3, 6), hide, 0, -0.78, 0.12, 0.7, 0, 0);
    addMesh(p, geo('cone', 0.05, 0.3, 5), dark, 0, -0.98, 0.32, 1.9, 0, 0);
    g.add(p);
    arms.push(p);
  }
  const legGeo = geo('caps', 0.07, 0.5, 3, 8);
  for (const sx of [-1, 1]) {
    addMesh(g, legGeo, hide, 0.16 * sx, 0.48, -0.04, 0.12, 0, 0);
    addMesh(g, geo('box', 0.16, 0.07, 0.32), dark, 0.16 * sx, 0.06, 0.08);
  }
  // back spines
  addMesh(g, geo('cone', 0.06, 0.3, 4), dark, 0, 1.56, -0.18, -0.8, 0, 0);
  addMesh(g, geo('cone', 0.06, 0.3, 4), dark, 0, 1.26, -0.22, -0.9, 0, 0);
  const armor = [
    plate(g, geo('cone', 0.05, 0.3, 4), dark, 1, -0.2, 1.84, 0.2, 0, 0, 0, 0, 0.8),
    plate(g, geo('cone', 0.05, 0.3, 4), dark, 1, 0.2, 1.84, 0.2, 0, 0, 0, 0, -0.8),
    plate(g, geo('cone', 0.06, 0.34, 4), dark, 2, 0, 1.9, -0.5, -0.3, 0),
    plate(g, geo('cone', 0.06, 0.34, 4), dark, 2, 0, 1.9, -0.5, 0.3, 0),
    plate(g, geo('cone', 0.05, 0.3, 4), dark, 3, -0.3, 1.5, 0.2, 0, 0, 0, 0, 0.7),
    plate(g, geo('cone', 0.05, 0.3, 4), dark, 3, 0.3, 1.5, 0.2, 0, 0, 0, 0, -0.7),
    plate(g, geo('sph', 0.05, 6, 5), glow, 4, 0, 1.32, 0.14),
    plate(g, geo('sph', 0.05, 6, 5), glow, 4, 0, 1.04, 0.12),
  ];
  const aura = makeAura(0x8a2cff, 1.8);
  g.add(aura);
  return sculpt(g, [hide, mask], arms, [-0.5, -0.5], { armor, glows: [glow], aura, auraSize: 1.8, raiseX: [-2.6, -2.6], strikeX: [-0.2, -0.2] });
}

// 19. Magma Colossus: giant basalt humanoid with a molten core and glowing cracks.
export function buildMagmaColossus() {
  const g = new THREE.Group();
  const basalt = toonify(pbr('rock', { color: 0x2e2a2c, repeat: [2, 2], roughness: 0.95, metalness: 0.05 }), TOON);
  const basalt2 = toonify(pbr('rock', { color: 0x40383a, repeat: [2, 2], roughness: 0.95, metalness: 0.05 }), TOON);
  const mag = glowMat(0xffc060, 0xff5a10, 2.4);
  addMesh(g, geo('box', 1.05, 0.95, 0.7), basalt, 0, 1.42, 0); // torso
  addMesh(g, geo('box', 0.8, 0.32, 0.72), basalt2, 0, 1.02, 0); // hips
  addMesh(g, geo('sph', 0.3, 10, 8), mag, 0, 1.5, 0.3, 0, 0, 0, 1.1, 0.9, 0.5); // molten core
  addMesh(g, geo('dode', 0.32, 0), basalt, 0, 2.14, 0.04); // head
  addMesh(g, geo('box', 0.34, 0.06, 0.06), mag, 0, 2.16, 0.32);
  addMesh(g, geo('box', 0.9, 0.14, 0.72), basalt2, 0, 1.92, 0); // collar
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.74 * sx, 1.72, 0);
    addMesh(p, geo('dode', 0.38, 0), basalt2, 0, 0, 0); // shoulder
    addMesh(p, geo('caps', 0.22, 0.44, 3, 8), basalt, 0.05 * sx, -0.4, 0);
    addMesh(p, geo('dode', 0.32, 0), basalt2, 0.07 * sx, -0.86, 0.04); // fist
    addMesh(p, geo('box', 0.2, 0.08, 0.2), mag, 0.07 * sx, -0.86, 0.28);
    p.rotation.x = -0.5;
    g.add(p);
    arms.push(p);
  }
  const legGeo = geo('box', 0.38, 0.6, 0.42);
  for (const sx of [-1, 1]) {
    addMesh(g, legGeo, basalt2, 0.3 * sx, 0.5, 0);
    addMesh(g, geo('box', 0.44, 0.22, 0.6), basalt, 0.3 * sx, 0.11, 0.08);
  }
  // glowing cracks
  addMesh(g, geo('box', 0.08, 0.7, 0.05), mag, -0.28, 1.42, 0.36, 0, 0, 0.25);
  addMesh(g, geo('box', 0.08, 0.5, 0.05), mag, 0.3, 1.36, 0.36, 0, 0, -0.3);
  // extra molten cracks
  addMesh(g, geo('box', 0.06, 0.4, 0.05), mag, -0.12, 1.5, 0.36, 0, 0, 0.15);
  addMesh(g, geo('box', 0.06, 0.35, 0.05), mag, 0.18, 1.45, 0.36, 0, 0, -0.2);
  const armor = [
    plate(g, geo('cone', 0.14, 0.46, 6), mag, 1, -0.6, 2.06, 0, 0, 0.55),
    plate(g, geo('cone', 0.14, 0.46, 6), mag, 1, 0.6, 2.06, 0, 0, -0.55),
    plate(g, geo('box', 0.9, 0.1, 0.76), mag, 2, 0, 1.86, 0, 0, 0, 0.7, 1, 0.3),
    plate(g, geo('cone', 0.12, 0.44, 5), basalt2, 3, 0, 2.46, 0, 0, 0),
    plate(g, geo('cone', 0.1, 0.36, 5), mag, 3, -0.24, 2.34, 0, 0, 0.7),
    plate(g, geo('cone', 0.1, 0.36, 5), mag, 3, 0.24, 2.34, 0, 0, -0.7),
    plate(g, geo('box', 0.1, 0.6, 0.08), mag, 4, 0, 1.44, 0, 0, 0.78, 1.4, 0.8, 1),
  ];
  const aura = makeAura(0xff6a20, 2.8);
  g.add(aura);
  return sculpt(g, [basalt, basalt2], arms, [-0.5, -0.5], { armor, glows: [mag], aura, auraSize: 2.8, raiseX: [-2.5, -2.5], strikeX: [-0.1, -0.1] });
}

// 20. Abyssal Guardian: floating eldritch knight with one great eye and a halo.
export function buildAbyssalGuardian() {
  const g = new THREE.Group();
  const armorM = flashMat(0x2c2450, { roughness: 0.5, metalness: 0.45 });
  const trim = flashMat(0x6a3c9a, { roughness: 0.55, metalness: 0.35 });
  const dark = plainMat(0x120c24);
  const glow = glowMat(0xd0f0ff, 0x7a5cff, 2.4);
  const eyeWhite = eyeWhiteMat();
  const eyeM = glowMat(0xfff2c0, 0xffb020, 2.6);
  addMesh(g, geo('box', 0.72, 0.76, 0.5), armorM, 0, 1.5, 0); // torso
  addMesh(g, geo('sph', 0.32, 10, 8), trim, -0.5, 1.84, 0, 0, 0, 0, 1.1, 0.75, 1.05);
  addMesh(g, geo('sph', 0.32, 10, 8), trim, 0.5, 1.84, 0, 0, 0, 0, 1.1, 0.75, 1.05);
  addMesh(g, geo('cone', 0.34, 0.5, 8), armorM, 0, 2.2, 0.02); // pointed helm
  addMesh(g, geo('sph', 0.18, 12, 10), eyeWhite, 0, 2.02, 0.26); // single eye white
  addMesh(g, geo('sph', 0.15, 12, 10), eyeM, 0, 2.02, 0.26); // single eye
  addMesh(g, geo('torus', 0.2, 0.04, 6, 16), glow, 0, 2.02, 0.24);
  // tentacle surface bumps
  addMesh(g, geo('sph', 0.03, 6, 4), trim, -0.12, 1.9, 0.08);
  addMesh(g, geo('sph', 0.03, 6, 4), trim, 0.12, 1.9, 0.08);
  // tentacle lower body (no legs)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addMesh(g, geo('cone', 0.13, 0.95, 6), i % 2 ? trim : dark, Math.cos(a) * 0.24, 0.68, Math.sin(a) * 0.24, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
  }
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.52 * sx, 1.76, 0);
    addMesh(p, geo('caps', 0.12, 0.46, 3, 8), dark, 0, -0.32, 0);
    addMesh(p, geo('dode', 0.2, 0), armorM, 0, -0.68, 0.02);
    p.rotation.x = -0.75;
    g.add(p);
    arms.push(p);
  }
  // floating shield plate on the left arm
  addMesh(arms[0], geo('cyl', 0.34, 0.34, 0.08, 6), trim, 0.06, -0.78, 0.2, Math.PI / 2, 0, 0);
  addMesh(arms[0], geo('oct', 0.14, 0), glow, 0.06, -0.78, 0.28);
  // halo ring behind the head
  const spin = new THREE.Group();
  spin.position.y = 2.12;
  addMesh(spin, geo('torus', 0.62, 0.04, 6, 24), glow, 0, 0, -0.24, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    addMesh(spin, geo('oct', 0.11, 0), glow, Math.cos(a) * 0.58, Math.sin(a) * 0.1, -0.24 + Math.sin(a) * 0.2, 0, 0, 0.3, 1, 1.8, 1);
  }
  g.add(spin);
  const armor = [
    plate(g, geo('cone', 0.1, 0.4, 5), trim, 1, -0.62, 2.04, 0, 0, 0.6),
    plate(g, geo('cone', 0.1, 0.4, 5), trim, 1, 0.62, 2.04, 0, 0, -0.6),
    plate(g, geo('torus', 0.86, 0.03, 6, 26), glow, 2, 0, 1.5, Math.PI / 2, 0, 0),
    plate(g, geo('cone', 0.12, 0.5, 5), dark, 3, 0, 2.62, 0, 0, 0),
    plate(spin, geo('oct', 0.13, 0), eyeM, 3, 0, 0.16, -0.24, 0, 0.4, 0, 1, 1.8, 1),
    plate(spin, geo('oct', 0.13, 0), eyeM, 4, 0, -0.16, -0.24, 0, 0.4, 0, 1, 1.8, 1),
    plate(arms[1], geo('oct', 0.16, 0), glow, 4, 0, -0.88, 0.06, 0, 0, 0, 1, 1.8, 1),
  ];
  const aura = makeAura(0x9a5cff, 2.5);
  g.add(aura);
  return sculpt(g, [armorM, trim], arms, [-0.75, -0.75], { armor, glows: [glow, eyeM], aura, auraSize: 2.5, spin, spinSpeed: 1.1, raiseX: [-2.4, -2.4], strikeX: [-0.3, -0.3] });
}

// =====================================================================
// BOSSES (much larger and more detailed than the regular creatures)
// =====================================================================

// A regular creature from Blender. The clip follows the creature's state in
// enemies.js: wind-up and strike play Attack, casting plays Special, dashes
// and fast chasers play Run. Until the model has loaded, the built-in one is used.
function buildCreatureGlb(id, fallback) {
  if (!modelReady(id)) { const b = fallback(); b.fallback = true; return b; }
  const m = glbModel(id, {
    scale: CREATURE_GLB[id] / glbCache[id].userData.height,
    // The Frost Wraith's body glows faintly; treat it as a hit-flash surface so hits still read.
    ...(id === 'frostwraith' ? { glowNames: ['FrostWraithCrystalGlow', 'FrostWraithFaceGlow'], flashNames: ['FrostWraithGhostBody'] } : {}),
    clipFor(e) {
      if (e.dying) return { name: 'Death', loop: false };
      const st = e.state;
      if (st === 'cast' || (e.specialUntil && performance.now() < e.specialUntil)) return { name: 'Special', loop: false };
      if (st === 'windup' || st === 'strike') return { name: 'Attack', loop: false, speed: 1.2 };
      if (st === 'dash') return { name: 'Run', speed: 1.4 };
      if (e.hitAnimT > 0) return { name: 'Hit', loop: false };
      const moving = Math.hypot(e.x - (e.lastX ?? e.x), e.z - (e.lastZ ?? e.z)) > 0.0005;
      if (!moving || st === 'recover') return { name: 'Idle' };
      const fast = (e.speed || 2) > 3.4;
      return fast ? { name: 'Run', speed: 0.6 + 0.12 * e.speed } : { name: 'Move', speed: 0.6 + 0.2 * (e.speed || 2) };
    },
  });
  // Rest feet on the ground: a model whose lowest point dips below 0 is lifted
  // (floating creatures, lowest point above 0.2, are left hovering).
  m.root.updateMatrixWorld(true);
  const low = new THREE.Box3().setFromObject(m.root).min.y;
  if (low < 0 && low > -0.5) m.root.position.y -= low;
  const built = sculpt(m.g, m.flashMats, [], [], { glows: m.glows });
  built.anim = m.anim;
  built.animate = m.animate;
  built.glb = true;
  return built;
}

// Any Blender boss with the standard clip set. Falls back to `fallback()` until loaded.
function buildBossGlb(id, color, fallback) {
  const cfg = BOSS_GLB[id];
  if (!modelReady(id)) { const b = fallback(); b.fallback = true; return b; }
  const m = glbModel(id, {
    scale: cfg.h / glbCache[id].userData.height,
    clipFor(e) {
      if (e.dying) return { name: 'Death', loop: false };
      if (e.entrance > 0) return { name: 'Entrance', loop: false, speed: 2 / (e.entranceMax || 2) };
      const ai = e.ai;
      if (ai && ai.phaseAnimT > 0) return { name: 'Phase', loop: false };
      if (ai && ((ai.charge && ai.charge.t > 0) || ai.dashT > 0)) return { name: 'Dash', speed: 1.3 };
      if (ai && ai.act && ai.cur) {
        const clip = cfg.clips[ai.cur] || 'Attack1';
        if (clip === 'Dash') return { name: 'Dash', speed: 1.2 };
        const len = { Attack1: 1, Attack2: 40 / 30, Special: 50 / 30 }[clip] || 1;
        return { name: clip, loop: false, speed: Math.max(0.5, len / Math.max(0.3, ai.dur)), restart: ai.actT < 0.05 };
      }
      if (e.hitAnimT > 0) return { name: 'Hit', loop: false };
      const moving = Math.hypot(e.x - (e.lastX ?? e.x), e.z - (e.lastZ ?? e.z)) > 0.001;
      return moving ? { name: 'Move', speed: 0.8 + 0.15 * (e.speed || 2) } : { name: 'Idle' };
    },
  });
  const aura = makeAura(color, 5.5);
  aura.visible = true;
  m.g.add(aura);
  const built = sculpt(m.g, m.flashMats, [], [], { glows: m.glows, aura, auraSize: 5.5 });
  built.anim = m.anim;
  built.animate = m.animate;
  built.entranceStyle = 'emerge';
  built.glb = true;
  return built;
}

// Boss 1: The Devourer. Blender model (tools/blender/devourer.py): a huge armoured
// four-limbed beast with a hinged jaw, glowing chest core and crimson markings.
// Clip choice follows the boss state machine in bosses.js (ai.cur = current attack).
const DEVOURER_CLIPS = { claw: 'Claw', slam: 'Slam', quake: 'Slam', charge: 'Charge', consume: 'Roar', ring: 'Roar', summon: 'Roar' };
export function buildDevourer() {
  if (!modelReady('devourer')) return buildDevourerPrimitive();
  const m = glbModel('devourer', {
    scale: 0.95,
    flashNames: ['DevourerHide', 'DevourerPlate', 'DevourerJaw'],
    glowNames: ['DevourerGlow', 'DevourerCore', 'DevourerEye'],
    clipFor(e) {
      if (e.dying) return { name: 'Death', loop: false };
      if (e.entrance > 0) return { name: 'Emerge', loop: false, speed: 60 / 30 / (e.entranceMax || 2) };
      const ai = e.ai;
      if (ai && ai.phaseAnimT > 0) return { name: 'Phase', loop: false };
      if (ai && ai.charge && ai.charge.t > 0) return { name: 'Charge', speed: 1.3 };
      if (ai && ai.act && ai.cur) {
        const clip = DEVOURER_CLIPS[ai.cur] || 'Claw';
        if (clip === 'Charge') return { name: 'Roar', loop: false, speed: 1.6 };   // the wind-up before the run
        const len = { Claw: 1, Slam: 40 / 30, Roar: 50 / 30 }[clip] || 1;
        return { name: clip, loop: false, speed: Math.max(0.6, len / Math.max(0.3, ai.dur)), restart: ai.actT < 0.05 };
      }
      if (e.hitAnimT > 0) return { name: 'Hit', loop: false };
      const moving = Math.hypot(e.x - (e.lastX ?? e.x), e.z - (e.lastZ ?? e.z)) > 0.001;
      return moving ? { name: 'Walk', speed: 0.7 + 0.25 * (e.speed || 2) * (ai && ai.rage > 1 ? 1.25 : 1) } : { name: 'Idle' };
    },
  });
  const aura = makeAura(0xff3a2a, 5.5);
  aura.visible = true;
  m.g.add(aura);
  const built = sculpt(m.g, m.flashMats, [], [], { glows: m.glows, aura, auraSize: 5.5 });
  built.anim = m.anim;
  built.animate = m.animate;
  built.entranceStyle = 'emerge';
  built.glb = true;
  return built;
}

// Older built-in Devourer, used until the Blender model has loaded.
function buildDevourerPrimitive() {
  const g = new THREE.Group();
  const flesh = flashMat(0x4a1e26, { roughness: 0.9 });
  const fleshDark = flashMat(0x2a1018, { roughness: 0.9 });
  const dark = plainMat(0x120608);
  const eyeWhite = eyeWhiteMat();
  const red = glowMat(0xff6a5a, 0xff1a10, 2.4);
  const tooth = plainMat(0xe8dcc0, { roughness: 0.6 });
  addMesh(g, geo('dode', 1.5, 0), flesh, 0, 1.7, -0.2, 0.2, 0.3, 0, 1.15, 0.95, 1.05); // main mass
  addMesh(g, geo('sph', 1.15, 14, 12), flesh, 0, 1.85, 0.55, 0, 0, 0, 1.1, 0.95, 0.9); // front
  addMesh(g, geo('dode', 0.9, 0), fleshDark, -0.6, 2.5, -0.6, 0.4, 0.6, 0.2); // back humps
  addMesh(g, geo('dode', 0.8, 0), fleshDark, 0.8, 2.3, -0.7, 0.1, 0.2, 0.5);
  // giant mouth: dark ring of teeth on the front
  addMesh(g, geo('torus', 0.78, 0.24, 10, 22), fleshDark, 0, 1.85, 1.35);
  addMesh(g, geo('sph', 0.68, 14, 12), dark, 0, 1.85, 1.3, 0, 0, 0, 1, 0.85, 0.4);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = 0.7;
    addMesh(g, geo('cone', 0.13, 0.42, 5), tooth, Math.cos(a) * r, 1.85 + Math.sin(a) * r * 0.82, 1.56, 0, 0, -a + Math.PI / 2);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    addMesh(g, geo('cone', 0.1, 0.3, 5), red, Math.cos(a) * 0.3, 1.85 + Math.sin(a) * 0.26, 1.66, 0, 0, -a + Math.PI / 2);
  }
  // small eyes above the mouth
  addMesh(g, geo('sph', 0.14, 8, 6), eyeWhite, -0.5, 2.86, 0.9);
  addMesh(g, geo('sph', 0.14, 8, 6), eyeWhite, 0.5, 2.86, 0.9);
  addMesh(g, geo('sph', 0.11, 8, 6), red, -0.5, 2.86, 0.9);
  addMesh(g, geo('sph', 0.11, 8, 6), red, 0.5, 2.86, 0.9);
  // glowing veins
  addMesh(g, geo('caps', 0.07, 0.9, 3, 6), red, -0.9, 1.9, 0.6, 0.5, 0, 0.7);
  addMesh(g, geo('caps', 0.07, 0.9, 3, 6), red, 0.95, 1.8, 0.55, 0.5, 0, -0.7);
  addMesh(g, geo('caps', 0.06, 0.8, 3, 6), red, 0, 2.45, -0.9, 1.0, 0.4, 0);
  // extra veins for surface detail
  addMesh(g, geo('caps', 0.05, 0.6, 3, 6), red, -0.5, 2.2, 0.8, 0.3, 0, 0.5);
  addMesh(g, geo('caps', 0.05, 0.6, 3, 6), red, 0.5, 2.1, 0.8, 0.3, 0, -0.5);
  // arms
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(1.3 * sx, 1.9, 0.3);
    addMesh(p, geo('caps', 0.3, 0.9, 3, 8), flesh, 0.1 * sx, -0.5, 0);
    addMesh(p, geo('dode', 0.46, 0), fleshDark, 0.14 * sx, -1.14, 0.06);
    addMesh(p, geo('cone', 0.1, 0.36, 5), tooth, 0.14 * sx, -1.5, 0.4, 2.2, 0, 0);
    addMesh(p, geo('cone', 0.1, 0.36, 5), tooth, 0.14 * sx, -1.5, 0.0, 2.2, 0, 0);
    p.rotation.x = -0.5;
    g.add(p);
    arms.push(p);
  }
  // stubby legs
  for (const sx of [-1, 1]) {
    addMesh(g, geo('caps', 0.42, 0.44, 3, 8), fleshDark, 0.75 * sx, 0.5, -0.1, 0, 0, 0.15 * sx);
    addMesh(g, geo('sph', 0.5, 10, 8), fleshDark, 0.8 * sx, 0.22, 0.1, 0, 0, 0, 1.1, 0.5, 1.3);
  }
  // back spines
  for (let i = 0; i < 4; i++) addMesh(g, geo('cone', 0.22, 0.8, 6), dark, (i - 1.5) * 0.55, 2.8 - Math.abs(i - 1.5) * 0.2, -0.9, -0.5, 0, (i - 1.5) * 0.2);
  const armor = [
    plate(g, geo('cone', 0.2, 0.9, 6), red, 1, -1.1, 2.6, -0.4, 0, 0.5),
    plate(g, geo('cone', 0.2, 0.9, 6), red, 1, 1.1, 2.6, -0.4, 0, -0.5),
    plate(g, geo('torus', 1.5, 0.07, 6, 26), red, 2, 0, 1.1, Math.PI / 2, 0, 0),
    plate(g, geo('cone', 0.24, 1.1, 6), dark, 3, 0, 3.0, -0.3, 0, 0),
    plate(g, geo('dode', 0.5, 0), red, 4, 0, 2.2, 1.0, 0.5, 0, 1, 1.3, 0.7),
    plate(g, geo('cone', 0.2, 0.8, 6), red, 4, -1.5, 2.3, 0, 0, 0.8),
    plate(g, geo('cone', 0.2, 0.8, 6), red, 4, 1.5, 2.3, 0, 0, -0.8),
  ];
  const aura = makeAura(0xff3a2a, 5.5);
  aura.visible = true;
  g.add(aura);
  const built = sculpt(g, [flesh, fleshDark], arms, [-0.5, -0.5], { armor, glows: [red], aura, auraSize: 5.5, raiseX: [-2.5, -2.5], strikeX: [-0.05, -0.05] });
  built.fallback = true;
  return built;
}

// Boss 2: The Infernal King. Towering armoured demon with a burning greatsword and crown.
export function buildInfernalKing() {
  const g = new THREE.Group();
  const armorM = flashMat(0x2a2228, { roughness: 0.5, metalness: 0.5 });
  const trim = flashMat(0x6a2a18, { roughness: 0.5, metalness: 0.4 });
  const dark = plainMat(0x140c0c);
  const fire = glowMat(0xffc040, 0xff5a10, 2.5);
  const eye = glowMat(0xfff0a0, 0xffc820, 2.6);
  addMesh(g, geo('box', 1.15, 1.1, 0.72), armorM, 0, 2.75, 0); // torso
  addMesh(g, geo('box', 0.86, 0.4, 0.78), trim, 0, 2.2, 0); // belt
  addMesh(g, geo('sph', 0.42, 10, 8), armorM, -0.78, 3.38, 0, 0, 0, 0, 1.1, 0.8, 1.1); // pauldrons
  addMesh(g, geo('sph', 0.42, 10, 8), armorM, 0.78, 3.38, 0, 0, 0, 0, 1.1, 0.8, 1.1);
  addMesh(g, geo('cone', 0.16, 0.7, 6), fire, -0.95, 3.78, 0, 0, 0, 0.55); // shoulder flames
  addMesh(g, geo('cone', 0.16, 0.7, 6), fire, 0.95, 3.78, 0, 0, 0, -0.55);
  addMesh(g, geo('box', 0.56, 0.56, 0.52), armorM, 0, 3.72, 0.04); // head
  addMesh(g, geo('box', 0.44, 0.09, 0.06), eye, 0, 3.76, 0.31); // burning eye slit
  addMesh(g, geo('cone', 0.09, 0.3, 5), dark, 0, 3.52, 0.32, 2.6, 0, 0); // chin spike
  // crown of horns
  addMesh(g, geo('torus', 0.34, 0.07, 8, 18), trim, 0, 4.04, 0.02, Math.PI / 2, 0, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addMesh(g, geo('cone', 0.09, 0.52, 5), i % 2 ? trim : fire, Math.sin(a) * 0.32, 4.32, Math.cos(a) * 0.2, -Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25);
  }
  addMesh(g, geo('cone', 0.1, 0.66, 5), fire, 0, 4.4, 0.1);
  // extra flame wisps on the body
  addMesh(g, geo('cone', 0.08, 0.4, 5), fire, -0.4, 3.0, 0.2, 0.2, 0, 0.6);
  addMesh(g, geo('cone', 0.08, 0.4, 5), fire, 0.4, 3.0, 0.2, 0.2, 0, -0.6);
  // flowing cape
  addMesh(g, geo('cone', 0.85, 2.1, 7), dark, 0, 2.2, -0.5, 0.22, 0, 0, 1.15, 1, 0.35);
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(0.86 * sx, 3.24, 0);
    addMesh(p, geo('caps', 0.2, 0.66, 3, 8), dark, 0, -0.46, 0);
    addMesh(p, geo('box', 0.4, 0.34, 0.4), armorM, 0, -0.98, 0.02);
    addMesh(p, geo('box', 0.46, 0.08, 0.46), fire, 0, -0.8, 0.02);
    p.rotation.x = -0.8;
    g.add(p);
    arms.push(p);
  }
  // enormous burning greatsword in the right hand
  const sword = new THREE.Group();
  addMesh(sword, geo('cyl', 0.07, 0.07, 0.7, 6), dark, 0, -1.2, 0.02);
  addMesh(sword, geo('box', 0.7, 0.14, 0.16), trim, 0, -1.55, 0.02);
  addMesh(sword, geo('box', 0.34, 2.4, 0.09), fire, 0, -2.8, 0.02);
  addMesh(sword, geo('box', 0.24, 2.4, 0.12), armorM, 0, -2.8, 0.02);
  addMesh(sword, geo('cone', 0.24, 0.6, 4), fire, 0, -4.3, 0.02, Math.PI, 0, 0);
  for (let i = 0; i < 4; i++) {
    addMesh(sword, geo('cone', 0.11, 0.44, 5), fire, 0, -2.0 - i * 0.55, -0.1, -0.5, 0, 0);
  }
  sword.position.set(0, -1.02, 0.08);
  arms[1].add(sword);
  const legGeo = geo('box', 0.4, 0.76, 0.44);
  for (const sx of [-1, 1]) {
    addMesh(g, legGeo, armorM, 0.34 * sx, 0.78, 0);
    addMesh(g, geo('box', 0.46, 0.24, 0.62), dark, 0.34 * sx, 0.14, 0.08);
    addMesh(g, geo('box', 0.44, 0.14, 0.48), trim, 0.34 * sx, 1.02, 0.02);
  }
  const armor = [
    plate(g, geo('cone', 0.14, 0.6, 5), fire, 1, -0.82, 3.7, 0, 0, 0.7),
    plate(g, geo('cone', 0.14, 0.6, 5), fire, 1, 0.82, 3.7, 0, 0, -0.7),
    plate(g, geo('box', 1.2, 0.2, 0.8), fire, 2, 0, 2.72, 0, 0, 0, 0.6, 1, 0.3),
    plate(g, geo('cone', 0.12, 0.5, 5), dark, 3, -0.28, 4.2, 0, 0, 0.6),
    plate(g, geo('cone', 0.12, 0.5, 5), dark, 3, 0.28, 4.2, 0, 0, -0.6),
    plate(g, geo('cone', 0.14, 0.7, 5), fire, 4, -0.5, 3.82, 0, 0, 0.9),
    plate(g, geo('cone', 0.14, 0.7, 5), fire, 4, 0.5, 3.82, 0, 0, -0.9),
    plate(sword, geo('sph', 0.34, 8, 6), fire, 4, 0, -2.8, 0.02, 0, 0, 0.5, 2.4, 1.2),
  ];
  const aura = makeAura(0xff6a1a, 6.2);
  aura.visible = true;
  g.add(aura);
  return sculpt(g, [armorM, trim], arms, [-0.8, -0.8], { armor, glows: [fire, eye], aura, auraSize: 6.2, raiseX: [-2.5, -2.8], strikeX: [-0.1, 0.55] });
}

// Boss 3: The Void Emperor. Floating dark orb with rings, shard crown and glowing purple eyes.
export function buildVoidKing() {
  const g = new THREE.Group();
  const shell = flashMat(0x241a44, { roughness: 0.6 });
  const dark = plainMat(0x0c0818);
  const void1 = glowMat(0xd0a0ff, 0x8a2cff, 2.5);
  const eyeWhite = eyeWhiteMat();
  const eye = glowMat(0xf0d0ff, 0xc04cff, 2.8);
  addMesh(g, geo('sph', 1.05, 16, 14), shell, 0, 3.1, 0, 0, 0, 0, 1.1, 1.15, 1.0); // core body
  addMesh(g, geo('sph', 0.85, 14, 12), dark, 0, 3.1, 0.36, 0, 0, 0, 1.05, 1.0, 0.7); // shifting front
  addMesh(g, geo('sph', 0.25, 10, 8), eyeWhite, -0.34, 3.3, 0.92);
  addMesh(g, geo('sph', 0.25, 10, 8), eyeWhite, 0.34, 3.3, 0.92);
  addMesh(g, geo('sph', 0.2, 10, 8), eye, -0.34, 3.3, 0.92);
  // extra shards on the body
  addMesh(g, geo('oct', 0.12, 0), void1, -0.5, 2.9, 0.4, 0, 0.5, 0.3, 1, 1.6, 1);
  addMesh(g, geo('oct', 0.12, 0), void1, 0.5, 2.9, -0.4, 0, 2.0, -0.3, 1, 1.6, 1);
  addMesh(g, geo('sph', 0.2, 10, 8), eye, 0.34, 3.3, 0.92);
  addMesh(g, geo('cone', 0.5, 1.5, 8), shell, 0, 1.9, -0.1, Math.PI, 0, 0, 1, 1, 0.8); // lower body taper
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addMesh(g, geo('cone', 0.15, 1.0, 6), dark, Math.cos(a) * 0.45, 1.0, Math.sin(a) * 0.45, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
  }
  // orbiting rings and shard crown
  const spin = new THREE.Group();
  spin.position.y = 3.1;
  addMesh(spin, geo('torus', 2.0, 0.09, 8, 32), void1, 0, 0, 0, Math.PI / 2 - 0.35, 0, 0);
  addMesh(spin, geo('torus', 1.6, 0.07, 8, 28), eye, 0, 0.5, 0, Math.PI / 2 + 0.5, 0.4, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(spin, geo('oct', 0.3, 0), i % 2 ? eye : void1, Math.cos(a) * 1.75, 0.9 + Math.sin(a * 2) * 0.15, Math.sin(a) * 1.75, 0, a, 0.3, 1, 2.2, 1);
  }
  g.add(spin);
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(1.0 * sx, 2.9, 0.2);
    addMesh(p, geo('caps', 0.2, 0.7, 3, 8), dark, 0, -0.45, 0);
    addMesh(p, geo('oct', 0.34, 0), shell, 0, -1.05, 0.04, 0, 0, 0, 1, 1.5, 1);
    addMesh(p, geo('sph', 0.16, 8, 6), eye, 0, -1.05, 0.3);
    p.rotation.x = -0.6;
    g.add(p);
    arms.push(p);
  }
  const armor = [
    plate(spin, geo('torus', 2.5, 0.05, 6, 36), void1, 1, 0, -0.5, 0, Math.PI / 2 + 0.9, 0.3, 0),
    plate(spin, geo('oct', 0.34, 0), eye, 2, 0, 1.5, 0, 0, 0, 0.3, 1, 2.6, 1),
    plate(spin, geo('oct', 0.26, 0), void1, 2, -0.5, 1.3, 0.3, 0, 0, 0.8, 1, 2.0, 1),
    plate(spin, geo('oct', 0.26, 0), void1, 3, 0.5, 1.3, -0.3, 0, 0, -0.8, 1, 2.0, 1),
    plate(g, geo('cone', 0.3, 1.3, 6), eye, 4, -1.0, 3.9, 0, 0, 0.6),
    plate(g, geo('cone', 0.3, 1.3, 6), eye, 4, 1.0, 3.9, 0, 0, -0.6),
    plate(g, geo('torus', 1.3, 0.06, 6, 26), eye, 4, 0, 1.6, Math.PI / 2, 0, 0),
  ];
  const aura = makeAura(0x9a3cff, 6.0);
  aura.visible = true;
  g.add(aura);
  return sculpt(g, [shell], arms, [-0.6, -0.6], { armor, glows: [void1, eye], aura, auraSize: 6.0, spin, spinSpeed: 0.7, raiseX: [-2.6, -2.6], strikeX: [-0.2, -0.2] });
}

// Boss 4: The Ancient Colossus. An enormous stone titan with glowing crystals and runes.
export function buildColossus() {
  const g = new THREE.Group();
  const stone = toonify(pbr('rock', { color: 0x6e7076, repeat: [2, 2], roughness: 0.95, metalness: 0.05 }), TOON);
  const stoneDark = toonify(pbr('rock', { color: 0x4c4e54, repeat: [2, 2], roughness: 0.95, metalness: 0.05 }), TOON);
  const moss = plainMat(0x4f6a3a, { roughness: 1 });
  const crystal = glowMat(0xc8fbff, 0x4fe0ff, 2.3);
  const rune = glowMat(0xd8fff0, 0x4cffc0, 2.2);
  addMesh(g, geo('box', 1.9, 1.7, 1.15), stone, 0, 3.4, 0); // torso
  addMesh(g, geo('dode', 1.0, 0), stoneDark, 0, 2.3, 0, 0.2, 0.3, 0, 1.3, 0.6, 1.1); // waist
  addMesh(g, geo('dode', 0.62, 0), stone, 0, 4.9, 0.15, 0.2, 0.4, 0.1, 1.0, 1.05, 0.95); // head
  addMesh(g, geo('box', 0.5, 0.09, 0.1), rune, 0, 4.94, 0.68); // eyes
  // rune surface detail
  addMesh(g, geo('box', 0.1, 0.2, 0.05), rune, -0.42, 3.7, 0.5);
  addMesh(g, geo('box', 0.1, 0.2, 0.05), rune, 0.42, 3.7, 0.5);
  addMesh(g, geo('box', 1.6, 0.26, 1.25), stoneDark, 0, 4.28, 0); // collar
  // rune carvings on the chest
  addMesh(g, geo('torus', 0.55, 0.07, 6, 22), rune, 0, 3.55, 0.6);
  addMesh(g, geo('box', 0.14, 0.9, 0.08), rune, 0, 3.5, 0.6);
  addMesh(g, geo('box', 0.9, 0.12, 0.08), rune, 0, 3.55, 0.6);
  addMesh(g, geo('dode', 0.6, 0), moss, -0.6, 4.2, 0.2, 0.3, 0.3, 0, 1, 0.4, 1);
  addMesh(g, geo('dode', 0.5, 0), moss, 0.7, 2.6, -0.4, 0.1, 0.5, 0, 1, 0.5, 1);
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(1.3 * sx, 4.1, 0);
    addMesh(p, geo('dode', 0.72, 0), stoneDark, 0, 0, 0); // shoulder boulder
    addMesh(p, geo('caps', 0.4, 0.9, 3, 8), stone, 0.1 * sx, -0.85, 0);
    addMesh(p, geo('dode', 0.6, 0), stone, 0.14 * sx, -1.72, 0.06); // fist
    addMesh(p, geo('oct', 0.24, 0), crystal, -0.2 * sx, 0.5, 0, 0, 0, 0.5 * sx, 1, 2.2, 1);
    p.rotation.x = -0.45;
    g.add(p);
    arms.push(p);
  }
  for (const sx of [-1, 1]) {
    addMesh(g, geo('box', 0.62, 1.5, 0.7), stoneDark, 0.55 * sx, 1.1, 0);
    addMesh(g, geo('box', 0.78, 0.36, 1.0), stone, 0.55 * sx, 0.2, 0.12);
    addMesh(g, geo('box', 0.64, 0.16, 0.74), rune, 0.55 * sx, 1.5, 0.02, 0, 0, 0, 1, 1, 0.14);
  }
  // crystal formations
  addMesh(g, geo('oct', 0.5, 0), crystal, 0, 5.45, 0.05, 0, 0.4, 0.1, 1, 2.4, 1);
  addMesh(g, geo('oct', 0.4, 0), crystal, -0.5, 5.2, -0.1, 0, 0.9, 0.4, 1, 2.2, 1);
  addMesh(g, geo('oct', 0.4, 0), crystal, 0.52, 5.18, -0.1, 0, 2.1, -0.4, 1, 2.2, 1);
  addMesh(g, geo('oct', 0.42, 0), crystal, -0.7, 4.6, -0.6, -0.5, 0, 0.6, 1, 2.2, 1);
  addMesh(g, geo('oct', 0.42, 0), crystal, 0.7, 4.6, -0.6, -0.5, 0, -0.6, 1, 2.2, 1);
  const armor = [
    plate(g, geo('oct', 0.4, 0), crystal, 1, -1.4, 4.9, 0, 0, 0.5, 0.2, 1, 2.4, 1),
    plate(g, geo('oct', 0.4, 0), crystal, 1, 1.4, 4.9, 0, 0, -0.5, 0.2, 1, 2.4, 1),
    plate(g, geo('torus', 1.2, 0.06, 6, 26), rune, 2, 0, 2.35, Math.PI / 2, 0, 0, 1.1, 1, 1.0),
    plate(g, geo('oct', 0.46, 0), crystal, 3, 0, 5.85, -0.2, 0.2, 0, 0, 1, 1.9, 1),
    plate(g, geo('oct', 0.34, 0), crystal, 3, -0.36, 5.5, 0.3, 0, 0.7, 0.3, 1, 2.0, 1),
    plate(g, geo('oct', 0.34, 0), crystal, 3, 0.36, 5.5, -0.3, 0, 2.4, -0.3, 1, 2.0, 1),
    plate(g, geo('oct', 0.36, 0), crystal, 4, -0.55, 0.95, 0.5, 0, 0, 0.3, 1, 2.2, 1),
    plate(g, geo('oct', 0.36, 0), crystal, 4, 0.55, 0.95, 0.5, 0, 0, 0.3, 1, 2.2, 1),
    plate(g, geo('oct', 0.4, 0), rune, 4, 0, 3.3, -0.75, -0.4, 0, 0, 1, 2.0, 1.2),
  ];
  const aura = makeAura(0x5fe8ff, 7.0);
  aura.visible = true;
  g.add(aura);
  return sculpt(g, [stone, stoneDark], arms, [-0.45, -0.45], { armor, glows: [crystal, rune], aura, auraSize: 7.0, raiseX: [-2.5, -2.5], strikeX: [-0.05, -0.05] });
}

// Boss 5: The World Ender. A cosmic entity: black star core, three orbiting energy rings,
// planetoids, a crown of dark spikes and a storm halo. Nothing else looks like it.
export function buildWorldEnder() {
  const g = new THREE.Group();
  const voidM = flashMat(0x0c0a18, { roughness: 0.4, metalness: 0.3 });
  const dark = plainMat(0x05040c);
  const flame = glowMat(0xffb040, 0xff4a10, 2.6);
  const voidC = glowMat(0xc88cff, 0x8a2cff, 2.6);
  const bolt = glowMat(0xe8f8ff, 0x6fd8ff, 2.8);
  const eyeWhite = eyeWhiteMat();
  const star = glowMat(0xfff4d0, 0xffd060, 2.8);
  addMesh(g, geo('ico', 1.35, 1), voidM, 0, 3.6, 0, 0.2, 0.4, 0, 1.05, 1.0, 1.05); // black star core
  addMesh(g, geo('sph', 0.9, 14, 12), dark, 0, 3.6, 0.42, 0, 0, 0, 1, 0.9, 0.7);
  addMesh(g, geo('torus', 1.0, 0.1, 8, 26), star, 0, 3.6, 0.5); // eye ring
  addMesh(g, geo('sph', 0.4, 12, 10), eyeWhite, 0, 3.6, 0.86); // eye white
  addMesh(g, geo('sph', 0.36, 12, 10), flame, 0, 3.6, 0.86); // burning eye
  addMesh(g, geo('sph', 0.2, 10, 8), star, 0, 3.6, 1.16);
  // extra cosmic shards
  addMesh(g, geo('oct', 0.1, 0), bolt, 0.6, 4.2, 0.4, 0, 0.5, 0.3, 1, 1.8, 1);
  addMesh(g, geo('oct', 0.1, 0), voidC, -0.6, 4.2, -0.4, 0, 2.0, -0.3, 1, 1.8, 1);
  // lower body: a swirling taper of dark energy
  addMesh(g, geo('cone', 0.95, 1.8, 9), voidM, 0, 2.1, 0, Math.PI, 0.3, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(g, geo('cone', 0.18, 1.3, 6), dark, Math.cos(a) * 0.6, 1.4 + (i % 2) * 0.2, Math.sin(a) * 0.6, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
  }
  // crown of dark spikes with glowing tips
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    addMesh(g, geo('cone', 0.16, 1.0 + (i % 2) * 0.4, 5), voidM, Math.cos(a) * 0.8, 5.3 + (i % 2) * 0.15, Math.sin(a) * 0.8, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    addMesh(g, geo('sph', 0.09, 6, 5), i % 2 ? bolt : star, Math.cos(a) * 1.0, 5.82 + (i % 2) * 0.32, Math.sin(a) * 1.0);
  }
  addMesh(g, geo('cone', 0.2, 1.6, 6), voidM, 0, 5.7, 0);
  addMesh(g, geo('sph', 0.14, 8, 6), star, 0, 6.56, 0);
  // three orbiting rings: fire, void and lightning
  const spin = new THREE.Group();
  spin.position.y = 3.6;
  addMesh(spin, geo('torus', 2.7, 0.1, 8, 36), flame, 0, 0, 0, Math.PI / 2 - 0.3, 0, 0.2);
  const spin2 = new THREE.Group();
  addMesh(spin2, geo('torus', 3.2, 0.09, 8, 40), voidC, 0, 0, 0, Math.PI / 2 + 0.45, 0.5, -0.2);
  const spin3 = new THREE.Group();
  addMesh(spin3, geo('torus', 2.2, 0.07, 6, 32), bolt, 0, 0, 0, Math.PI / 2 + 0.1, -0.5, 0.6);
  // orbiting planetoids
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = i % 3 === 0 ? flame : i % 3 === 1 ? voidC : bolt;
    addMesh(spin2, geo('dode', 0.24, 0), col, Math.cos(a) * 2.9, Math.sin(a) * 0.9, Math.sin(a) * 2.9);
  }
  spin.add(spin2, spin3);
  g.add(spin);
  // two floating cosmic shard hands
  const arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(1.7 * sx, 3.5, 0.2);
    addMesh(p, geo('dode', 0.42, 0), voidM, 0, 0, 0);
    for (let k = 0; k < 3; k++) addMesh(p, geo('oct', 0.16, 0), k === 1 ? flame : voidC, (k - 1) * 0.3, -0.6, 0.1, 0, 0, (k - 1) * 0.3, 1, 2.4, 1);
    p.rotation.x = -0.4;
    g.add(p);
    arms.push(p);
  }
  const armor = [
    plate(spin, geo('torus', 3.8, 0.06, 6, 44), star, 1, 0, 0, 0, Math.PI / 2 - 0.1, 0.9, 0),
    plate(spin3, geo('oct', 0.3, 0), bolt, 2, 1.6, 0, 0.6, 0, 0, 0.2, 1, 2.2, 1),
    plate(spin3, geo('oct', 0.3, 0), bolt, 2, -1.6, 0, -0.6, 0, 0, 0.2, 1, 2.2, 1),
    plate(g, geo('torus', 1.8, 0.07, 6, 30), flame, 3, 0, 2.4, Math.PI / 2, 0, 0),
    plate(g, geo('cone', 0.26, 1.2, 5), voidC, 4, -1.1, 5.2, 0, 0, 0.7),
    plate(g, geo('cone', 0.26, 1.2, 5), voidC, 4, 1.1, 5.2, 0, 0, -0.7),
    plate(g, geo('cone', 0.3, 1.4, 5), flame, 4, -1.8, 4.4, 0, 0, 0.9),
    plate(g, geo('cone', 0.3, 1.4, 5), flame, 4, 1.8, 4.4, 0, 0, -0.9),
  ];
  const aura = makeAura(0xff5a2a, 8.5);
  aura.visible = true;
  g.add(aura);
  return sculpt(g, [voidM], arms, [-0.5, -0.5], { armor, glows: [flame, voidC, bolt, star], aura, auraSize: 8.5, spin, spinSpeed: 0.6, raiseX: [-2.4, -2.4], strikeX: [-0.1, -0.1] });
}

// The built-in creature models stay as fallbacks while the Blender ones load.
const OLD_CREATURES = {
  shadowling: buildShadowling, bonecrawler: buildBonecrawler, stoneback: buildStoneback,
  venomling: buildVenomling, flameimp: buildFlameImp,
  voidstalker: buildVoidStalker, frostwraith: buildFrostWraith, bloodleech: buildBloodLeech,
  arcanecultist: buildArcaneCultist, ironbrute: buildIronBrute,
  soulreaver: buildSoulReaver, rifthunter: buildRiftHunter, plaguecarrier: buildPlagueCarrier,
  stormcaller: buildStormcaller, shadowsummoner: buildShadowSummoner,
  chaosknight: buildChaosKnight, crystaldevourer: buildCrystalDevourer, nightterror: buildNightTerror,
  magmacolossus: buildMagmaColossus, abyssalguardian: buildAbyssalGuardian,
};
export const MODELS = {
  ...Object.fromEntries(Object.keys(OLD_CREATURES).map((id) => [id, () => buildCreatureGlb(id, OLD_CREATURES[id])])),
  devourer: buildDevourer,
  infernal: () => buildBossGlb('infernal', 0xff6a1a, buildInfernalKing),
  voidking: () => buildBossGlb('voidking', 0x9a3cff, buildVoidKing),
  colossus: () => buildBossGlb('colossus', 0x5fe8ff, buildColossus),
  worldender: () => buildBossGlb('worldender', 0xffd060, buildWorldEnder),
  // Bosses 6-15. Until their Blender model has loaded they borrow a creature model.
  plague: () => buildBossGlb('plague', 0x9aff3a, buildPlagueCarrier),
  celestial: () => buildBossGlb('celestial', 0xffe08a, buildArcaneCultist),
  frost: () => buildBossGlb('frost', 0x8ad8ff, buildFrostWraith),
  storm: () => buildBossGlb('storm', 0x5ac8ff, buildStormcaller),
  bloodrevenant: () => buildBossGlb('bloodrevenant', 0xff1a2a, buildChaosKnight),
  crystal: () => buildBossGlb('crystal', 0x7ad0ff, buildCrystalDevourer),
  nightmare: () => buildBossGlb('nightmare', 0xa040ff, buildNightTerror),
  dreadnought: () => buildBossGlb('dreadnought', 0x4af0ff, buildIronBrute),
  souleater: () => buildBossGlb('souleater', 0x4af8ff, buildSoulReaver),
  abyssal: () => buildBossGlb('abyssal', 0x3af0ff, buildAbyssalGuardian),
};

