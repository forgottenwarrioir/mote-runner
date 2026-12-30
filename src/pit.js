// Obsidian pit: the lava arena that the forest turns into when a boss arrives.
// Adapted from the "Forest to obsidian pit" animation: the ground sinks into
// lava and turns to dark char with an ember glow, the trees and rocks shrink
// away, a dark stone pit floor rises with three rings on top, eight flame
// pillars and braziers stand around it, bridges run out to a stone ring, dark
// spires and six giant snakes rise from the lava, and embers drift up while
// the sky goes dark. The forest comes back when the boss falls (main.js runs
// the change forward and back; world.js sinks the land; this file holds the
// pit structures and their motion).
//
// The sizes are the game's world units: the pit floor (radius 28, rim 31.4)
// is the open arena, so the runner keeps standing on the same flat ground.

import * as THREE from 'three';
import { PIT_FLOOR_Y, PIT_LAVA_Y } from './world.js';
import { makeGlowTexture } from './vfx.js';

const sm = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// How far the pit change has reached at distance r from the centre (same wave as world.js).
const at = (m, r) => sm(0, 0.35, m - Math.min(r, 130) / 200);

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPit(scene, world) {
  const rnd = mulberry32(4177);
  const rng = (a, b) => a + rnd() * (b - a);

  const root = new THREE.Group();
  root.name = 'obsidianPit';
  root.visible = false;
  scene.add(root);

  // ---------- materials (flat-shaded dark stone, glowing lava and fire) ----------
  const std = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true });
  const stone = std(0x3b323c), dark = std(0x1d171e), iron = std(0x2a2528), bone = std(0xcbbb9c);
  const lava = new THREE.MeshBasicMaterial({ color: 0xff4a0a, fog: false });
  const fire = new THREE.MeshBasicMaterial({ color: 0xffa21f });

  // ---------- helpers ----------
  const dummy = new THREE.Object3D();
  // One instance: position, scale (sx, sy, sz) and a turn around Y.
  const comp = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => ({ x, y, z, sx, sy, sz, ry });
  function instanced(geo, mat, items, shadow = true) {
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.ry, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // instance positions are spread out: never cull by the base shape
    return mesh;
  }
  function one(geo, mat, x, y, z, shadow = true) {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.castShadow = shadow;
    o.receiveShadow = true;
    return o;
  }

  // ---------- lava sea ----------
  const sea = one(new THREE.CircleGeometry(520, 64), lava, 0, PIT_LAVA_Y, 0, false);
  sea.rotation.x = -Math.PI / 2;
  root.add(sea);

  // Things that rise out of the lava as the change arrives: each group sits at
  // its ground height and slides up from `depth` below when the wave reaches it.
  // Camera blockers: the pillars and braziers. The game camera pulls in toward
  // the runner when one of them stands between the camera and the runner.
  const camBlockers = [];
  const riseItems = [];
  const riseGroup = (r, depth) => {
    const g = new THREE.Group();
    g.position.y = PIT_FLOOR_Y;
    g.visible = false;
    root.add(g);
    riseItems.push({ g, r, depth });
    return g;
  };

  // ---------- the pit floor: a dark stone drum with three rings on top ----------
  // The top of the drum is the walkable floor (PIT_FLOOR_Y). The rings are
  // nearly flush with it: the rim at r 31.4, a dark ring at r 22 and a stone ring at r 11.
  {
    const g = riseGroup(0, 6);
    g.add(instanced(new THREE.CylinderGeometry(28, 32, 5, 48), dark, [comp(0, -2.5, 0)]));
    // Ring tops sit a hair above the floor, each inner ring a little higher
    // than the one around it (1, 2 and 3 cm), so they never fight for depth.
    g.add(instanced(new THREE.CylinderGeometry(31.4, 31.4, 0.3, 48), stone, [comp(0, -0.14, 0)]));
    g.add(instanced(new THREE.CylinderGeometry(22, 22, 0.3, 48), dark, [comp(0, -0.13, 0)]));
    g.add(instanced(new THREE.CylinderGeometry(11, 11, 0.3, 48), stone, [comp(0, -0.12, 0)]));
  }

  // ---------- eight flame pillars with bone horns, and eight braziers between them ----------
  {
    const g = riseGroup(30, 16);
    const posts = [], caps = [], horns = [];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + Math.PI / 8, x = Math.cos(a) * 30, z = Math.sin(a) * 30;
      posts.push(comp(x, 4, z));
      caps.push(comp(x, 8.4, z));
      camBlockers.push({ x, z, r: 2.0, top: PIT_FLOOR_Y + 12 });
      for (const s of [-1, 1]) horns.push(comp(x - Math.sin(a) * s * 1.2, 10, z + Math.cos(a) * s * 1.2, 1, 1, 1, -a));
    }
    g.add(instanced(new THREE.CylinderGeometry(1, 1.4, 8, 6), stone, posts));
    g.add(instanced(new THREE.CylinderGeometry(1.5, 1.2, 0.8, 6), dark, caps));
    g.add(instanced(new THREE.ConeGeometry(0.45, 3, 6), bone, horns));
  }
  const flames = [];
  {
    const g = riseGroup(28.5, 8);
    const posts = [];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + Math.PI / 4, x = Math.cos(a) * 28.5, z = Math.sin(a) * 28.5;
      posts.push(comp(x, 1.2, z));
      camBlockers.push({ x, z, r: 1.3, top: PIT_FLOOR_Y + 7 });
      const f = one(new THREE.ConeGeometry(0.7, 2, 7), fire, x, 3.5, z);
      g.add(f);
      flames.push(f);
    }
    g.add(instanced(new THREE.CylinderGeometry(1, 0.5, 2.5, 8), iron, posts));
  }

  // ---------- outer stone ring around the pit ----------
  {
    const g = riseGroup(60, 6);
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 72, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 58, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.2, bevelEnabled: false, curveSegments: 64 });
    geo.rotateX(-Math.PI / 2); // lies flat: the wall spans y 0..3.2
    g.add(one(geo, stone, 0, -1.25, 0)); // top just above the floor, foot just above the lava
  }

  // ---------- four bridges from the pit rim out to the stone ring ----------
  {
    const g = riseGroup(45, 7);
    const decks = [], rails = [];
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 16 + i * Math.PI / 2, cx = Math.cos(a) * 45, cz = Math.sin(a) * 45;
      const ca = Math.cos(a), sa = Math.sin(a);
      decks.push(comp(cx, -0.1, cz, 1, 1, 1, -a));
      for (const s of [-1.85, 1.85]) rails.push(comp(cx - s * sa, 1.4, cz + s * ca, 1, 1, 1, -a));
    }
    g.add(instanced(new THREE.BoxGeometry(28, 0.6, 4), stone, decks));
    g.add(instanced(new THREE.BoxGeometry(27, 0.2, 0.2), iron, rails));
  }

  // ---------- dark spires far out, standing in the lava ----------
  {
    const g = riseGroup(130, 45);
    const items = [];
    for (let i = 0; i < 46; i++) {
      const r = rng(125, 160), a = i * 0.137, h = rng(14, 36), rad = rng(7, 12);
      items.push(comp(Math.cos(a) * r, PIT_LAVA_Y + h / 2 - 0.5 - PIT_FLOOR_Y, Math.sin(a) * r, rad, h, rad));
    }
    g.add(instanced(new THREE.ConeGeometry(1, 1, 6), dark, items));
  }

  // ---------- six giant snakes swimming in the lava around the pit ----------
  const snakes = [];
  let snakeDark, snakeLava, snakeLift = 0;
  {
    const ball = new THREE.IcosahedronGeometry(1, 1);
    for (let k = 0; k < 6; k++) snakes.push({ R: 86 + (k % 2) * 18, a: k * 1.05, v: (k % 2 ? -1 : 1) * 0.00009 });
    // 6 snakes x 26 balls each: every 4th ball (i % 4 === 2) glows like lava.
    snakeDark = new THREE.InstancedMesh(ball, dark, 6 * 20);
    snakeLava = new THREE.InstancedMesh(ball, lava, 6 * 6);
    for (const m of [snakeDark, snakeLava]) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.visible = false;
      root.add(m);
    }
  }

  // ---------- drifting embers ----------
  const EMBERS = 600;
  const ePos = new Float32Array(EMBERS * 3);
  for (let i = 0; i < EMBERS; i++) ePos.set([rng(-75, 75), rng(PIT_LAVA_Y, 30), rng(-75, 75)], i * 3);
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  // Soft glowing dots (the game camera is much closer than the demo camera, so
  // the embers use the game's glow sprite instead of plain square points).
  const eMat = new THREE.PointsMaterial({
    color: 0xff8a2a, size: 0.45, map: makeGlowTexture(), transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const embers = new THREE.Points(eGeo, eMat);
  embers.frustumCulled = false;
  embers.visible = false;
  root.add(embers);

  // ---------- progress ----------
  let m = 0, night = 0, snakeShown = false;

  // Set the change: 0 = hidden (the forest is in charge), 1 = the full pit.
  // main.js calls this every frame while the change runs in either direction.
  function setProgress(v) {
    v = Math.min(1, Math.max(0, v));
    if (v === m) return;
    m = v;
    night = sm(0.05, 0.8, m);
    root.visible = m > 0;
    world.setPit(m); // the land, trees and rocks sink (world.js)
    sea.visible = m > 0.02;
    for (const it of riseItems) {
      const q = sm(0.3, 1, at(m, it.r));
      it.g.visible = q > 0;
      it.g.position.y = PIT_FLOOR_Y - (1 - q) * it.depth;
    }
    const sq = sm(0.65, 1, m);
    snakeShown = sq > 0;
    snakeDark.visible = snakeLava.visible = snakeShown;
    snakeLift = -(1 - sq) * 12;
    embers.visible = night > 0.01;
    eMat.opacity = night;
  }

  // Living parts: flame flicker, the snakes' swim, rising embers.
  // time is the game clock in seconds; dt is the frame step in seconds.
  function update(dt, time) {
    if (m <= 0) return;
    const t = time * 1000;
    for (let i = 0; i < flames.length; i++) flames[i].scale.y = 1 + Math.sin(t * 0.012 + i * 2) * 0.2;
    if (snakeShown) {
      let di = 0, li = 0;
      for (const s of snakes) {
        const d = Math.sign(s.v);
        for (let i = 0; i < 26; i++) {
          const a = s.a + t * s.v - d * i * 3.6 / s.R;
          const r = s.R + Math.sin(i * 0.5 - t * 0.004) * 4;
          const sc = i ? 3.75 * (1 - i / 30) : 5.1;
          dummy.position.set(Math.cos(a) * r, PIT_LAVA_Y + snakeLift + Math.sin(i * 0.4 - t * 0.003) * 2.8, Math.sin(a) * r);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          if (i % 4 === 2) snakeLava.setMatrixAt(li++, dummy.matrix);
          else snakeDark.setMatrixAt(di++, dummy.matrix);
        }
      }
      snakeDark.instanceMatrix.needsUpdate = true;
      snakeLava.instanceMatrix.needsUpdate = true;
    }
    if (embers.visible) {
      const step = 3 * dt; // rise speed: 3 units per second
      for (let i = 1; i < ePos.length; i += 3) {
        ePos[i] += step;
        if (ePos[i] > 30) ePos[i] = PIT_LAVA_Y;
      }
      eGeo.attributes.position.needsUpdate = true;
    }
  }

  return {
    setProgress, update, camBlockers,
    get progress() { return m; },
    get night() { return night; },
  };
}
