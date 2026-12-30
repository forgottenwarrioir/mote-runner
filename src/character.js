// The runner: a more detailed character built from three.js primitives.
// Feet sit at y = 0. Faces +Z when root.rotation.y = 0.
// The right hand holds a code-made sword. Attacks: slash1, slash2, slash3 (combo) and spin.

import * as THREE from 'three';
import { toonify } from './style.js';
import { pbr } from './textures.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth01 = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);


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

export function createCharacter() {
  // Painted toon look for the runner: soft light bands, warm rim and fill.
  const mat = (color, extra = {}) => toonify(new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...extra }), { toon: true, rim: true, fill: true });
  const skinMat = (color, extra = {}) => toonify(new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0, ...extra }), { toon: true, rim: true, fill: true });
  const M = {
    jacket: mat(0x2f80d8, { roughness: 0.82 }),
    jacketDark: mat(0x2466b0, { roughness: 0.85 }),
    skin: skinMat(0xf2be8c),
    pants: mat(0x2c3c6b, { roughness: 0.88 }),
    shoe: mat(0x40302a, { roughness: 0.9 }),
    hair: mat(0x6a4126, { roughness: 0.95 }),
    scarf: mat(0xff7c3a, { roughness: 0.92 }),
    eye: mat(0x1c1c24, { roughness: 0.35 }),
    eyeWhite: mat(0xf5f0e8, { roughness: 0.3 }),
    mouth: mat(0xc47060, { roughness: 0.6 }),
    belt: mat(0x3a2a1a, { roughness: 0.85 }),
    buckle: toonify(new THREE.MeshStandardMaterial({ color: 0xd4a840, metalness: 0.6, roughness: 0.3 }), { toon: true, rim: true, fill: true }),
    collar: mat(0x1e5aa0, { roughness: 0.8 }),
    button: toonify(new THREE.MeshStandardMaterial({ color: 0xe8e0d0, metalness: 0.1, roughness: 0.4 }), { toon: true, rim: true, fill: true }),
  };

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Torso: capsule with better segments.
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.4, 8, 20), M.jacket);
  torso.position.y = 1.02;
  body.add(torso);

  // Collar / neckline detail.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 20), M.collar);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.38;
  body.add(collar);

  // Belt around waist.
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.06, 20, 1, true), M.belt);
  belt.position.y = 0.72;
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), M.buckle);
  buckle.position.set(0, 0.72, 0.3);
  body.add(buckle);

  // Buttons down the front.
  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), M.button);
    btn.position.set(0, 1.25 - i * 0.12, 0.29);
    body.add(btn);
  }

  // Scarf ring and two trailing tail pieces.
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.075, 12, 30), M.scarf);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 1.41;
  body.add(scarfRing);

  const scarfTail = new THREE.Group();
  scarfTail.position.set(0.13, 1.41, -0.24);
  body.add(scarfTail);
  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.07, 0.34), M.scarf);
  tail1.position.z = -0.17;
  scarfTail.add(tail1);
  const tail2 = new THREE.Group();
  tail2.position.z = -0.34;
  scarfTail.add(tail2);
  const tailB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.28), M.scarf);
  tailB.position.z = -0.14;
  tail2.add(tailB);

  // Head: skin sphere, hair cap, two eyes on the +Z face.
  const head = new THREE.Group();
  head.position.y = 1.64;
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.27, 28, 20), M.skin);
  head.add(skull);

  // Ears.
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), M.skin);
    ear.scale.set(0.5, 1, 0.6);
    ear.position.set(0.26 * sx, 0, -0.02);
    head.add(ear);
  }

  // Hair cap: more realistic shape with volume.
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.288, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), M.hair);
  hair.rotation.x = -0.32;
  hair.position.y = 0.02;
  head.add(hair);
  // Hair fringe / bangs.
  const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.12), M.hair);
  bangs.position.set(0, 0.14, 0.22);
  bangs.rotation.x = -0.3;
  head.add(bangs);

  // Eyes with whites and pupils.
  for (const sx of [-1, 1]) {
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), M.eyeWhite);
    eyeWhite.position.set(0.1 * sx, 0.02, 0.24);
    head.add(eyeWhite);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), M.eye);
    pupil.position.set(0.1 * sx, 0.02, 0.265);
    head.add(pupil);
    // Eyebrow.
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.015, 0.02), M.hair);
    brow.position.set(0.1 * sx, 0.08, 0.25);
    brow.rotation.z = 0.15 * sx;
    head.add(brow);
  }

  // Nose.
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 8), M.skin);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.02, 0.27);
  head.add(nose);

  // Mouth.
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.02), M.mouth);
  mouth.position.set(0, -0.1, 0.26);
  head.add(mouth);

  // Arms: pivot at the shoulder so they swing.
  const armGeo = new THREE.CapsuleGeometry(0.085, 0.28, 6, 14);
  const handGeo = new THREE.SphereGeometry(0.09, 14, 12);
  function makeArm(sx) {
    const pivot = new THREE.Group();
    pivot.position.set(0.37 * sx, 1.28, 0);
    const sleeve = new THREE.Mesh(armGeo, M.jacketDark);
    sleeve.position.y = -0.24;
    pivot.add(sleeve);
    // Sleeve cuff.
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), M.skin);
    cuff.position.y = -0.42;
    pivot.add(cuff);
    const hand = new THREE.Mesh(handGeo, M.skin);
    hand.position.y = -0.46;
    pivot.add(hand);
    pivot.rotation.z = 0.16 * sx; // arms rest slightly away from the body
    body.add(pivot);
    return pivot;
  }

  // Legs: pivot at the hip. Shoes add a clear front.
  const legGeo = new THREE.CapsuleGeometry(0.105, 0.3, 6, 14);
  const shoeGeo = new THREE.BoxGeometry(0.2, 0.11, 0.31);
  function makeLeg(sx) {
    const pivot = new THREE.Group();
    pivot.position.set(0.16 * sx, 0.64, 0);
    const leg = new THREE.Mesh(legGeo, M.pants);
    leg.position.y = -0.27;
    pivot.add(leg);
    // Knee pad detail.
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M.pants);
    knee.scale.set(1, 0.6, 0.8);
    knee.position.y = -0.12;
    pivot.add(knee);
    const shoe = new THREE.Mesh(shoeGeo, M.shoe);
    shoe.position.set(0, -0.55, 0.05);
    // Shoe sole.
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.03, 0.32), M.shoe);
    sole.position.set(0, -0.61, 0.05);
    pivot.add(sole);
    pivot.add(shoe);
    body.add(pivot);
    return pivot;
  }

  const armL = makeArm(-1);
  const armR = makeArm(1);
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Weapon in the right hand: any weapon from src/weapons.js hangs from the hand like the sword did.
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.46, 0.05);
  weaponMount.rotation.x = -0.85;
  armR.add(weaponMount);
  let weapon = null; // mesh of the held weapon
  let weaponMats = []; // glowing materials of the held weapon
  const WEAPON_SCALE = 0.8;

  function setGlow(v) {
    for (const m of weaponMats) m.emissiveIntensity = (m.userData.baseEmissive || 1) * (0.35 + 0.9 * v);
  }

  function setWeapon() {
    if (weapon) weaponMount.remove(weapon);
    weapon = buildClassicSword(WEAPON_SCALE);
    weaponMount.add(weapon);
    weaponMats = weapon.userData.glowMats || [];
    setGlow(0.35);
  }
  setWeapon('sword');

  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });

  // ---- animation state ----
  let phase = 0, runAmt = 0, airAmt = 0, squash = 0, squashVel = 0, idleT = 0;
  let atk = null;

  function impulse(v) {
    squashVel += v;
  }

  function startAttack(kind, dur) {
    atk = { kind, dur, t: 0 };
  }

  function reset() {
    atk = null;
    phase = 0;
    runAmt = 0;
    airAmt = 0;
    squash = 0;
    squashVel = 0;
    body.position.y = 0;
    body.rotation.set(0, 0, 0);
    body.scale.set(1, 1, 1);
    legL.rotation.x = legR.rotation.x = 0;
    armL.rotation.set(0, 0, -0.16);
    armR.rotation.set(0, 0, 0.16);
    setGlow(0.35);
  }

  function update(dt, info) {
    squashVel += (-190 * squash - 17 * squashVel) * dt;
    squash = clamp(squash + squashVel * dt, -0.32, 0.32);

    const ease = 1 - Math.exp(-10 * dt);
    const targetRun = info.grounded ? clamp(info.speed / info.maxSpeed, 0, 1) : 0;
    runAmt += (targetRun - runAmt) * ease;
    airAmt += ((info.grounded ? 0 : 1) - airAmt) * (1 - Math.exp(-14 * dt));
    idleT += dt;
    phase += dt * (6 + 9.5 * runAmt) * (runAmt > 0.03 ? 1 : 0);

    const swing = Math.sin(phase) * 0.95 * runAmt;

    const airLegL = -0.75, airLegR = 0.5, airArmL = -1.9, airArmR = -0.6;
    legL.rotation.x = swing + (airLegL - swing) * airAmt;
    legR.rotation.x = -swing + (airLegR + swing) * airAmt;
    const armLx = -swing * 0.85 + (airArmL + swing * 0.85) * airAmt;
    let armRx = swing * 0.85 + (airArmR - swing * 0.85) * airAmt - 0.35;
    let armRy = 0, armRz = 0.16;
    let bodyYaw = 0, extraLean = 0, bladeGlow = 0.35;

    if (atk) {
      atk.t += dt;
      if (atk.t >= atk.dur) {
        atk = null;
      } else {
        const u = atk.t / atk.dur;
        const wind = smooth01(clamp(u / 0.24, 0, 1));
        const strike = easeOutCubic(clamp((u - 0.24) / 0.36, 0, 1));
        const inf = Math.min(smooth01(clamp(u / 0.1, 0, 1)), 1 - smooth01(clamp((u - 0.78) / 0.22, 0, 1)));
        let tx = -1.42, ty = 0, tz = 0.05, yaw = 0, lean = 0.08, glow = 0;
        if (atk.kind === 'slash1') {
          ty = 1.25 * wind - 2.6 * strike;
          yaw = 0.35 * wind - 0.8 * strike;
          glow = inf * Math.max(strike, 0.25);
        } else if (atk.kind === 'slash2') {
          ty = -1.25 * wind + 2.6 * strike;
          yaw = -0.35 * wind + 0.8 * strike;
          glow = inf * Math.max(strike, 0.25);
        } else if (atk.kind === 'slash3') {
          tx = lerp(-2.75, -0.62, strike);
          ty = 0.18; tz = 0.1;
          yaw = 0.25 * wind - 0.5 * strike;
          lean = 0.18 + 0.3 * strike;
          glow = inf * Math.max(strike, 0.3);
        } else if (atk.kind === 'cast') {
          // Ranged weapon: quick forward thrust of the casting arm.
          tx = lerp(-1.0, -1.5, strike);
          ty = 0; tz = 0.05;
          yaw = -0.18 * strike;
          lean = 0.05;
          glow = inf * Math.max(strike, 0.3);
        } else {
          ty = 1.0; tz = 0.02; lean = 0.06;
          yaw = easeInOutCubic(clamp((u - 0.12) / 0.72, 0, 1)) * Math.PI * 2;
          glow = inf;
        }
        armRx = lerp(armRx, tx, inf);
        armRy = lerp(armRy, ty, inf);
        armRz = lerp(armRz, tz, inf);
        bodyYaw = atk.kind === 'spin' ? yaw : yaw * inf;
        extraLean = lean * inf;
        bladeGlow = 0.35 + 1.4 * glow;
      }
    }
    armL.rotation.set(armLx, 0, -0.16);
    armR.rotation.set(armRx, armRy, armRz);
    setGlow(bladeGlow);

    const bob = Math.abs(Math.sin(phase)) * 0.055 * runAmt + Math.sin(idleT * 2.2) * 0.012 * (1 - runAmt);
    body.position.y = bob;
    body.rotation.x = 0.15 * runAmt + 0.05 * airAmt + extraLean;
    body.rotation.y = bodyYaw;
    body.rotation.z = Math.sin(phase) * 0.035 * runAmt;

    head.rotation.x = -0.08 * runAmt - 0.06 * airAmt + Math.sin(idleT * 1.4) * 0.02 * (1 - runAmt);
    head.rotation.y = Math.sin(idleT * 0.8) * 0.22 * (1 - runAmt);

    const flutter = Math.sin(phase * 2 + 0.6) * 0.24 * runAmt + airAmt * 0.45;
    scarfTail.rotation.x = -0.18 + flutter + Math.sin(idleT * 1.9) * 0.05 * (1 - runAmt);
    scarfTail.rotation.y = Math.sin(phase + 0.4) * 0.28 * runAmt;
    tail2.rotation.x = Math.sin(phase * 2 - 0.5) * 0.3 * runAmt + airAmt * 0.35;
    tail2.rotation.y = Math.sin(phase - 0.3) * 0.22 * runAmt;

    body.scale.set(1 - squash * 0.55, 1 + squash, 1 - squash * 0.55);
  }

  return { root, body, armR, armL, legL, legR, update, impulse, reset, startAttack, get sword() { return weapon; }, setWeapon };
}
