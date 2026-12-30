// The Knight: a toon cartoon knight in steel armour, built from three.js primitives.
// Red plume, red cape, glowing eyes, sword in the right hand, shield on the left arm.
// Same rig interface as createCharacter(): root, body, armR, armL, legL, legR, sword,
// update(dt, info), impulse(v), reset(), startAttack(kind, dur), setWeapon().

import * as THREE from 'three';
import { toonify } from './style.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth01 = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// The model is built in its own units (about 3.1 tall) and scaled down to match the runner (about 1.95 tall).
const KNIGHT_SCALE = 0.63;

export function createKnight() {
  const std = (color, o = {}) => toonify(new THREE.MeshStandardMaterial({
    color, metalness: o.metalness ?? 0, roughness: o.roughness ?? 0.7,
    ...(o.emissive !== undefined ? { emissive: o.emissive, emissiveIntensity: o.emissiveIntensity ?? 0 } : {}),
    ...(o.side !== undefined ? { side: o.side } : {}),
  }), { toon: true, rim: true, fill: true });

  const steel = std(0xaab4c4, { metalness: 0.55, roughness: 0.35 });
  const dark = std(0x3a4050, { metalness: 0.4, roughness: 0.5 });
  const gold = std(0xe8b840, { metalness: 0.5, roughness: 0.35 });
  const red = std(0xb02a30, { roughness: 0.75 });
  const leather = std(0x4a2e20, { roughness: 0.85 });
  const blade = std(0xe8eef8, { metalness: 0.6, roughness: 0.2, emissive: 0xaee2ff, emissiveIntensity: 0.35 });
  const capeMat = std(0x8c1f2a, { roughness: 0.85, side: THREE.DoubleSide });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x8fe3ff });

  const ball = new THREE.SphereGeometry(1, 20, 14);
  const cyl = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 20);
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);

  function part(parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.castShadow = true;
    parent.add(o);
    return o;
  }
  const joint = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  const root = new THREE.Group();
  root.scale.setScalar(KNIGHT_SCALE);
  const body = joint(root, 0, 0, 0);

  // torso, tabard and belt
  part(body, cyl(0.46, 0.34, 0.85), steel, 0, 1.55, 0, 1, 1, 0.75);
  part(body, box(0.42, 0.95, 0.06), red, 0, 1.3, 0.34);
  part(body, box(0.09, 0.4, 0.02), gold, 0, 1.6, 0.38);
  part(body, box(0.26, 0.09, 0.02), gold, 0, 1.68, 0.38);
  part(body, cyl(0.37, 0.37, 0.14), leather, 0, 1.13, 0, 1, 1, 0.8);
  part(body, ball, dark, 0, 1.05, 0, 0.34, 0.22, 0.27);
  // gorget, chest ridge, hip plates and buckle
  part(body, cyl(0.24, 0.36, 0.18), steel, 0, 2.03, 0);
  part(body, cyl(0.475, 0.475, 0.06), gold, 0, 1.96, 0, 1, 1, 0.76);
  part(body, box(0.14, 0.14, 0.05), gold, 0, 1.13, 0.31);
  for (const s of [-1, 1]) {
    const p = part(body, box(0.3, 0.38, 0.07), steel, s * 0.3, 0.91, 0.22);
    p.rotation.z = s * 0.2;
    part(body, box(0.3, 0.05, 0.09), gold, s * 0.34, 0.73, 0.22).rotation.z = s * 0.2;
  }

  // head: helmet, dome, visor, nose guard, band, plume, glowing eyes and breathing holes
  const head = joint(body, 0, 2.35, 0);
  part(head, cyl(0.31, 0.33, 0.48), steel, 0, 0, 0);
  part(head, ball, steel, 0, 0.23, 0, 0.31, 0.22, 0.31);
  part(head, box(0.44, 0.07, 0.08), dark, 0, 0.05, 0.3);
  part(head, box(0.05, 0.3, 0.07), gold, 0, -0.04, 0.32);
  part(head, cyl(0.325, 0.325, 0.05), gold, 0, 0.21, 0);
  for (let i = 0; i < 9; i++) part(head, ball, red, 0, 0.56 - i * i * 0.008, 0.02 - i * 0.075, 0.07, 0.11, 0.1);
  for (const s of [-1, 1]) {
    part(head, ball, eyeMat, s * 0.11, 0.05, 0.34, 0.045, 0.022, 0.02);
    for (let i = 0; i < 3; i++) part(head, ball, dark, s * (0.09 + i * 0.045), -0.13, 0.31 - i * 0.012, 0.016, 0.016, 0.016);
  }

  // legs swing from the hips (attached to body, so a spin or lean turns the whole knight)
  const legs = [-1, 1].map((s) => {
    const g = joint(body, s * 0.21, 1.08, 0);
    part(g, cyl(0.16, 0.12, 0.5), dark, 0, -0.27, 0);
    part(g, ball, gold, 0, -0.54, 0.04, 0.13, 0.12, 0.13);
    part(g, cyl(0.14, 0.11, 0.46), steel, 0, -0.76, 0);
    part(g, ball, leather, 0, -0.98, 0.09, 0.17, 0.11, 0.27);
    return g;
  });
  const legL = legs[0];
  const legR = legs[1];

  // arms swing from the shoulders: s = -1 is the sword hand (armR), s = +1 is the shield arm (armL)
  const arms = [-1, 1].map((s) => {
    const g = joint(body, s * 0.55, 1.85, 0);
    part(g, ball, steel, 0, 0.04, 0, 0.24, 0.2, 0.24);
    part(g, ball, steel, 0, 0.11, 0, 0.29, 0.17, 0.29);
    part(g, ball, gold, 0, 0.27, 0, 0.07, 0.07, 0.07);
    part(g, cyl(0.25, 0.25, 0.05), gold, 0, 0.04, 0);
    part(g, cyl(0.12, 0.1, 0.7), dark, 0, -0.35, 0);
    part(g, cyl(0.13, 0.1, 0.3), steel, 0, -0.6, 0);
    part(g, cyl(0.15, 0.12, 0.14), gold, 0, -0.5, 0);
    part(g, ball, leather, 0, -0.79, 0, 0.12, 0.12, 0.12);
    return g;
  });
  const armR = arms[0];
  const armL = arms[1];

  // sword in the right hand
  const sword = joint(armR, 0, -0.79, 0.06);
  part(sword, cyl(0.035, 0.035, 0.3), leather, 0, 0, 0);
  part(sword, ball, gold, 0, -0.19, 0, 0.07, 0.07, 0.07);
  part(sword, box(0.42, 0.08, 0.1), gold, 0, 0.18, 0);
  part(sword, box(0.11, 1.15, 0.035), blade, 0, 0.78, 0);
  part(sword, new THREE.ConeGeometry(0.078, 0.2, 4), blade, 0, 1.45, 0, 1, 1, 0.35);
  sword.rotation.x = 0.55;

  // shield on the left arm
  const shape = new THREE.Shape();
  shape.moveTo(-0.36, 0.42);
  shape.lineTo(0.36, 0.42);
  shape.quadraticCurveTo(0.36, -0.2, 0, -0.55);
  shape.quadraticCurveTo(-0.36, -0.2, -0.36, 0.42);
  const shield = joint(armL, 0.08, -0.5, 0.24);
  part(shield, new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelSize: 0.035, bevelThickness: 0.03 }), gold, 0, 0, 0);
  part(shield, new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }), red, 0, 0, 0.09, 0.84, 0.84, 1);
  part(shield, ball, gold, 0, 0.02, 0.13, 0.11, 0.11, 0.06);

  // cape that ripples as the knight moves
  const capeGeo = new THREE.PlaneGeometry(0.95, 1.65, 8, 12);
  capeGeo.translate(0, -0.82, 0);
  const capePos = capeGeo.attributes.position;
  const capeRest = capePos.array.slice();
  const cape = part(body, capeGeo, capeMat, 0, 1.98, -0.37);
  cape.castShadow = false;

  function flutter(s, amt) {
    const f = 0.3 + 0.7 * amt;
    for (let i = 0; i < capePos.count; i++) {
      const x = capeRest[i * 3], y = capeRest[i * 3 + 1], d = -y / 1.65;
      capePos.setXYZ(
        i,
        x * (1 + d * 0.35),
        y,
        -d * (0.22 + f * 0.3) + Math.sin(s * (2 + f * 4) - d * 5 + x * 4) * 0.09 * d * (f + 0.4) - Math.cos(x * 16) * 0.035 * d,
      );
    }
    capePos.needsUpdate = true;
    capeGeo.computeVertexNormals();
  }
  flutter(0, 0);

  // ---- animation state ----
  const AR_REST = [-0.25, 0, -0.12]; // sword arm at rest
  const AL_REST = [-0.15, 0, 0.12];  // shield arm at rest
  let phase = 0, runAmt = 0, airAmt = 0, squash = 0, squashVel = 0, idleT = 0;
  let atk = null;
  let bladeGlow = 0.35;

  function setGlow(v) {
    bladeGlow = v;
    blade.emissiveIntensity = v;
  }
  setGlow(0.35);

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
    armL.rotation.set(AL_REST[0], AL_REST[1], AL_REST[2]);
    armR.rotation.set(AR_REST[0], AR_REST[1], AR_REST[2]);
    sword.rotation.x = 0.55;
    head.rotation.set(0, 0, 0);
    setGlow(0.35);
    flutter(idleT, 0);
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

    const airLegL = -0.75, airLegR = 0.5, airArmL = -1.5, airArmR = -0.6;
    legL.rotation.x = swing + (airLegL - swing) * airAmt;
    legR.rotation.x = -swing + (airLegR + swing) * airAmt;
    const armLx = lerp(AL_REST[0] - swing * 0.85, airArmL, airAmt);
    let armRx = lerp(AR_REST[0] + swing * 0.85, airArmR, airAmt);
    let armRy = 0, armRz = AR_REST[2];
    let bodyYaw = 0, extraLean = 0, glow = 0.35;
    let swordX = 0.55;

    if (atk) {
      atk.t += dt;
      if (atk.t >= atk.dur) {
        atk = null;
      } else {
        const u = atk.t / atk.dur;
        const wind = smooth01(clamp(u / 0.24, 0, 1));
        const strike = easeOutCubic(clamp((u - 0.24) / 0.36, 0, 1));
        const inf = Math.min(smooth01(clamp(u / 0.1, 0, 1)), 1 - smooth01(clamp((u - 0.78) / 0.22, 0, 1)));
        let tx = -1.42, ty = 0, tz = 0.05, yaw = 0, lean = 0.08;
        if (atk.kind === 'slash1') {
          ty = 1.25 * wind - 2.6 * strike;
          yaw = 0.35 * wind - 0.8 * strike;
          glow = 0.35 + 1.4 * inf * Math.max(strike, 0.25);
        } else if (atk.kind === 'slash2') {
          ty = -1.25 * wind + 2.6 * strike;
          yaw = -0.35 * wind + 0.8 * strike;
          glow = 0.35 + 1.4 * inf * Math.max(strike, 0.25);
        } else if (atk.kind === 'slash3') {
          tx = lerp(-2.75, -0.62, strike);
          ty = 0.18; tz = 0.1;
          yaw = 0.25 * wind - 0.5 * strike;
          lean = 0.18 + 0.3 * strike;
          glow = 0.35 + 1.4 * inf * Math.max(strike, 0.3);
        } else if (atk.kind === 'cast') {
          tx = lerp(-1.0, -1.5, strike);
          ty = 0; tz = 0.05;
          yaw = -0.18 * strike;
          lean = 0.05;
          glow = 0.35 + 1.4 * inf * Math.max(strike, 0.3);
        } else {
          // spin: turn the whole knight round once with the sword held out
          ty = 1.0; tz = 0.02; lean = 0.06;
          yaw = easeInOutCubic(clamp((u - 0.12) / 0.72, 0, 1)) * Math.PI * 2;
          glow = 0.35 + 1.4 * inf;
        }
        armRx = lerp(armRx, tx, inf);
        armRy = lerp(armRy, ty, inf);
        armRz = lerp(armRz, tz, inf);
        bodyYaw = atk.kind === 'spin' ? yaw : yaw * inf;
        extraLean = lean * inf;
        swordX = lerp(0.55, 1.4, inf);
      }
    }
    armL.rotation.set(armLx, 0, AL_REST[2]);
    armR.rotation.set(armRx, armRy, armRz);
    sword.rotation.x = swordX;
    setGlow(glow);

    const bob = Math.abs(Math.sin(phase)) * 0.055 * runAmt + Math.sin(idleT * 2.2) * 0.012 * (1 - runAmt);
    body.position.y = bob;
    body.rotation.x = 0.15 * runAmt + 0.05 * airAmt + extraLean;
    body.rotation.y = bodyYaw;
    body.rotation.z = Math.sin(phase) * 0.035 * runAmt;

    head.rotation.x = -0.08 * runAmt - 0.06 * airAmt + Math.sin(idleT * 1.4) * 0.02 * (1 - runAmt);
    head.rotation.y = Math.sin(idleT * 0.8) * 0.22 * (1 - runAmt);

    flutter(idleT, runAmt);

    body.scale.set(1 - squash * 0.55, 1 + squash, 1 - squash * 0.55);
  }

  reset();

  return {
    root, body, armR, armL, legL, legR,
    update, impulse, reset, startAttack,
    get sword() { return sword; },
    setWeapon() { sword.visible = true; },
  };
}
