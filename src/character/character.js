import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CheekPhysics, createCheekPhysics, noopPhysics, STEP, DEFAULTS } from './cheek-physics.js';

// ---------- procedural fallback (used if the GLB is missing) ----------

function buildProceduralCharacter() {
  const root = new THREE.Group();
  root.name = 'CharacterRoot';

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2be8c, roughness: 0.65, metalness: 0 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x2f80d8, roughness: 0.82, metalness: 0 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2c3c6b, roughness: 0.88, metalness: 0 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x40302a, roughness: 0.9, metalness: 0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x6a4126, roughness: 0.95, metalness: 0 });

  const hips = new THREE.Group();
  hips.position.set(0, 0.95, 0);
  root.add(hips);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.5, 8, 16), jacketMat);
  torso.position.y = 1.05;
  root.add(torso);

  const head = new THREE.Group();
  head.position.y = 1.7;
  root.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), skinMat);
  head.add(skull);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 16), hairMat);
  hair.position.y = 0.05;
  head.add(hair);
  const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), skinMat);
  cheekL.position.set(-0.15, -0.08, 0.22);
  head.add(cheekL);
  const cheekR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), skinMat);
  cheekR.position.set(0.15, -0.08, 0.22);
  head.add(cheekR);

  const armGeo = new THREE.CapsuleGeometry(0.09, 0.32, 6, 14);
  const handGeo = new THREE.SphereGeometry(0.085, 12, 10);
  function makeArm(sx) {
    const pivot = new THREE.Group();
    pivot.position.set(0.36 * sx, 1.3, 0);
    const sleeve = new THREE.Mesh(armGeo, jacketMat);
    sleeve.position.y = -0.26;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.52;
    pivot.add(hand);
    pivot.rotation.z = 0.15 * sx;
    root.add(pivot);
    return pivot;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const legGeo = new THREE.CapsuleGeometry(0.11, 0.34, 6, 14);
  const shoeGeo = new THREE.BoxGeometry(0.22, 0.12, 0.34);
  function makeLeg(sx) {
    const pivot = new THREE.Group();
    pivot.position.set(0.15 * sx, 0.72, 0);
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.y = -0.29;
    pivot.add(leg);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.59, 0.06);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.03, 0.35), shoeMat);
    sole.position.set(0, -0.66, 0.06);
    pivot.add(sole);
    pivot.add(shoe);
    root.add(pivot);
    return pivot;
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  return { root, hips, head, cheeks: [cheekL, cheekR], armL, armR, legL, legR, torso };
}

// ---------- procedural weapon models (attach to the wizard's right hand) ----------


// The classic code-made sword of the runner (shown when no Unique Weapon is equipped).
function buildClassicSword(scale = 1) {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9c6d4, metalness: 0.85, roughness: 0.3, emissive: 0x9fb6cc, emissiveIntensity: 0.5 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.9, roughness: 0.3 });
  const gripM = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.8 });
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(0.075, 0.9, 0.024), steel, 0, 0.76, 0);
  add(new THREE.ConeGeometry(0.04, 0.2, 4), steel, 0, 1.31, 0);
  add(new THREE.BoxGeometry(0.26, 0.055, 0.06), gold, 0, 0.29, 0);
  add(new THREE.BoxGeometry(0.055, 0.24, 0.055), gripM, 0, 0.15, 0);
  add(new THREE.SphereGeometry(0.05, 8, 6), gold, 0, 0.015, 0);
  g.scale.setScalar(scale);
  g.userData.glowMats = [steel];
  return g;
}

function findObject(root, ...names) {
  for (const n of names) {
    const o = root.getObjectByName(n);
    if (o) return o;
  }
  let found = null;
  root.traverse((o) => { if (!found && /hand/i.test(o.name || '')) found = o; });
  return found;
}

// ---------- createRig from loaded GLTF (your createWizard, bridged to the game's rig interface) ----------

export function createRig(gltf, physicsOptions, weapon = 'sword') {
  const root = gltf.scene;
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });


  // Cheek bones: GLTFLoader strips the dot, so look for "CheekL"/"CheekR".
  let physics;
  try {
    physics = new CheekPhysics(root, physicsOptions);
  } catch {
    physics = noopPhysics; // no CheekL/CheekR bones -> no cheek physics, still works
  }

  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) {
    const tracks = clip.tracks.filter((t) => !t.name.startsWith('Cheek'));
    const filtered = new THREE.AnimationClip(clip.name, clip.duration, tracks);
    actions[clip.name] = mixer.clipAction(filtered);
  }

  let current = null;
  let currentName = null;
  let atk = null;

  function playSafe(name, fade = 0.25) {
    const next = actions[name];
    if (!next) return false;
    if (currentName === name && next.isRunning()) return true;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (currentName && actions[currentName]) next.crossFadeFrom(actions[currentName], fade, false);
    current = next;
    currentName = name;
    return true;
  }

  // Rig hooks for the Unique Weapons pack: arm / leg bones, body, classic sword and its pose callback.
  const boneOf = (...names) => { for (const n of names) { const o = root.getObjectByName(n); if (o) return o; } return root; };
  let poserFn = null, swordBuilt = false;
  const swordGroup = new THREE.Group();
  swordGroup.name = 'classicSword';

  // Adapter so the game can call rig.play(...) safely (throws if missing, like yours).
  const wizard = {
    root, mixer, actions, physics,
    body: root,
    armR: boneOf('UpperArmR', 'ArmR', 'ShoulderR', 'Staff', 'HandR', 'Hand.R'),
    armL: boneOf('UpperArmL', 'ArmL', 'ShoulderL', 'HandL', 'Hand.L'),
    legL: boneOf('LegL', 'ThighL', 'LeftUpLeg', 'LeftLeg'),
    legR: boneOf('LegR', 'ThighR', 'RightUpLeg', 'RightLeg'),
    sword: swordGroup,
    setPoser(fn) { poserFn = fn; },
    play(name, fade = 0.25) {
      if (!playSafe(name, fade)) throw new Error(`[character] no animation "${name}"`);
    },
    update(dt, info) {
      mixer.update(dt);
      physics.update(dt);

      // Switch animations from movement when the game passes info (glb provides
      // Idle/Walk/Hop; if a name is missing we stay on the current one).
      if (info && dt > 0) {
        let target = 'Idle';
        if (atk && actions[atk.kind]) target = atk.kind;
        else if (!info.grounded) target = 'Hop';
        else if (info.speed > 0.25 * (info.maxSpeed || 1)) target = 'Walk';
        if (target !== currentName) playSafe(target, 0.2);
      }

      if (atk) {
        atk.t += dt;
        if (atk.t >= atk.dur) atk = null;
      }
      if (poserFn) poserFn(dt, false);
    },
    reset() {
      physics.reset();
      atk = null;
      for (const a of Object.values(actions)) a.stop();
      current = null;
      currentName = null;
      playSafe('Idle');
    },
    startAttack(kind, dur) {
      atk = { kind, dur, t: 0 };
      // If the GLB has an action named after the attack, show it.
      if (actions[kind]) playSafe(kind, 0.15);
    },
    impulse(v) {
      physics.bump(new THREE.Vector3(0, Math.abs(v) * 0.5, 0));
    },
    setWeapon() {
      if (swordBuilt) return;
      // The wizard's "Staff" bone sits at the right hand with world-aligned axes.
      const hand = findObject(root, 'Staff', 'HandR', 'Hand.R');
      if (!hand) return;
      swordBuilt = true;
      swordGroup.add(buildClassicSword(1));
      swordGroup.position.set(0, 0.05, 0.02);
      swordGroup.rotation.set(-0.9, 0, 0);
      hand.add(swordGroup);
    },
  };
  wizard.setWeapon(weapon);

  playSafe('Idle');
  return wizard;
}

// ---------- procedural rig (fallback) ----------

function createProceduralRig(physicsOptions) {
  const proc = buildProceduralCharacter();
  const mixer = new THREE.AnimationMixer(proc.root);
  const physics = createCheekPhysics(proc.cheeks, proc.hips, physicsOptions);

  let atk = null, poserFn = null;
  let phase = 0, runAmt = 0, idleT = 0;
  // Starter (classic) sword in the right hand, so the hand is never empty.
  const fallbackSword = buildClassicSword(1);
  fallbackSword.position.set(0, -0.52, 0);
  fallbackSword.rotation.x = -0.85;
  proc.armR.add(fallbackSword);

  function play(name, fade = 0.15) {
    return null; // procedural legs are driven in update() by speed/grounded
  }

  function startAttack(kind, dur) {
    atk = { kind, dur, t: 0 };
  }

  function update(dt, info) {
    mixer.update(dt);
    physics.update(dt);

    const speed = info ? info.speed : 0;
    const grounded = info !== undefined ? info.grounded : true;
    const maxSpeed = info ? info.maxSpeed : 1;
    const targetRun = grounded ? Math.min(speed / maxSpeed, 1) : 0;
    const ease = 1 - Math.exp(-10 * dt);
    runAmt += (targetRun - runAmt) * ease;
    idleT += dt;
    phase += dt * (6 + 9.5 * runAmt) * (runAmt > 0.03 ? 1 : 0);

    const swing = Math.sin(phase) * 0.95 * runAmt;
    const airAmt = grounded ? 0 : 1;
    proc.legL.rotation.x = swing + (-0.75 - swing) * airAmt;
    proc.legR.rotation.x = -swing + (0.5 + swing) * airAmt;
    const armLx = -swing * 0.85 + (-1.9 + swing * 0.85) * airAmt;
    let armRx = swing * 0.85 + (-0.6 - swing * 0.85) * airAmt - 0.35;
    proc.armL.rotation.set(armLx, 0, -0.16);
    proc.armR.rotation.set(armRx, 0, 0.16);

    const bob = Math.abs(Math.sin(phase)) * 0.055 * runAmt + Math.sin(idleT * 2.2) * 0.012 * (1 - runAmt);
    proc.torso.position.y = 1.05 + bob;
    proc.head.position.y = 1.7 + bob;
    proc.hips.position.y = 0.95 + bob;

    if (atk) {
      atk.t += dt;
      if (atk.t >= atk.dur) atk = null;
    }
    if (poserFn) poserFn(dt, false);
  }

  function reset() {
    physics.reset();
    phase = 0; runAmt = 0; idleT = 0; atk = null;
    proc.legL.rotation.x = 0;
    proc.legR.rotation.x = 0;
    proc.torso.position.y = 1.05;
    proc.head.position.y = 1.7;
    proc.hips.position.y = 0.95;
  }

  function impulse(v) {
    physics.bump(Math.abs(v) * 0.5);
  }

  return { root: proc.root, body: proc.root, armR: proc.armR, armL: proc.armL, legL: proc.legL, legR: proc.legR, sword: fallbackSword, mixer, actions: {}, physics, play, update, reset, startAttack, impulse, setPoser(fn) { poserFn = fn; }, setWeapon() {} };
}

// ---------- loadCharacter ----------

export const WIZARD_FILES = { buff: 'wizard_buff.glb', skinny: 'wizard_skinny.glb' };

// Same shape as the standalone wizard.js: loadWizard({ muscles: true }).
export async function loadWizard({ muscles = true, base = 'assets/models/', physics } = {}) {
  return loadCharacter({ base, file: muscles ? WIZARD_FILES.buff : WIZARD_FILES.skinny, physics });
}

export async function loadCharacter({ base = 'assets/models/', file = 'wizard_buff.glb', physics, weapon = 'sword' } = {}) {
  try {
    const gltf = await new GLTFLoader().loadAsync(base + file);
    return createRig(gltf, physics, weapon);
  } catch (err) {
    console.warn('[character] GLB failed to load, using procedural fallback:', err && err.message);
    return createProceduralRig(physics);
  }
}

export { buildProceduralCharacter, createCheekPhysics, CheekPhysics, STEP, DEFAULTS };
