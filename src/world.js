// Rock and tree world: a rolling grass field with an open arena at its heart,
// smooth hills around it, and a ragged two-ledge cliff ring around the map
// with two sloping ways up to the high ground. Rocks and trees are scattered
// over the field. All models are made in code. `heightAt(x, z)` gives the
// ground height for the runner, enemies, the camera and effects. Obstacles
// block the player and the enemies: tree trunks, rocks and the steep cliff
// faces (the two ramps stay open as the way up).
//
// The landscape is built in the design units of the 130 x 130 Rock and tree
// world, then stretched: twice as wide on the ground and 1.5 times as tall.
// Trees and rocks are 1.5 times as big too. The runner, the creatures, the
// camera and all speeds keep their own size, so the same arena now sits in a
// bigger world.

import * as THREE from 'three';
import { toonifyTree, AO } from './style.js';

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
const sm = smoothstep;

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SCALE_XZ = 2;                        // ground distances are twice the design units
const SCALE_Y = 1.5;                       // hills, cliffs, trees and rocks are 1.5 times as tall
export const FIELD_RADIUS = 60 * SCALE_XZ; // roam / spawn boundary; the detailed plane ends at 65 design

// Obsidian pit (boss arena): the forest turns into a lava pit when a boss
// arrives (see pit.js and setPit below). These are in world units.
export const PIT_FLOOR_Y = 1.8;      // the stone pit floor: the same height as the arena floor
export const PIT_LAVA_Y = -1.6;      // lava surface around the pit
export const PIT_WALK_RADIUS = 25.5; // the runner and the creatures stay on the pit floor (inside the ring of pillars)
const PIT_FLOOR_R = 30;              // pit floor edge (to the foot of the pillars)
const PIT_GONE_Y = -7.5;             // where the forest ground sinks to, under the lava

// How far the pit change has reached at world distance r from the centre for
// pit progress m (0 = forest, 1 = full pit). The change sweeps outward.
export function pitWave(m, r) {
  return sm(0, 0.35, m - Math.min(r, 130) / 200);
}

// Ground height during the pit: the flat pit floor inside the arena, then a
// steep fall off the pit edge into the lava.
function pitHeight(r) {
  return r <= PIT_FLOOR_R ? PIT_FLOOR_Y : PIT_FLOOR_Y - (r - PIT_FLOOR_R) * 2;
}

let pitM = 0; // pit progress 0..1 (0 = forest)
export function setPitMorph(m) { pitM = Math.min(1, Math.max(0, m)); }
const PLANE_HALF = 65;                     // half size of the detailed plane, in design units
const OUTER_HALF = 800;                    // the outer high ground runs out past the fog, in design units
const RAMP_ANGLES = [0.5, 3.6];            // the two sloping ways up through the cliff ring
const SEED_A = 2.4, SEED_B = 4.6;          // fixed hill shape, so the mesh and heightAt agree
const TAU = Math.PI * 2;

// Ragged distance from the map centre: a rounded square with ripples.
function ringDist(x, z) {
  return Math.pow(x ** 6 + z ** 6, 1 / 6)
    + Math.sin(x * 0.23 + z * 0.11) * 2.6
    + Math.sin(z * 0.31 - x * 0.17) * 2
    + Math.sin((x + z) * 0.9) * 0.5
    + Math.sin(x * 1.3 - z * 1.1) * 0.4;
}

// Angle between a heading and a ramp heading, wrapped to 0..PI.
function rampAngle(ang, q) {
  return Math.abs(Math.atan2(Math.sin(ang - q), Math.cos(ang - q)));
}

// How much of the cliff ring is replaced by a ramp at this heading
// (1 on the ramp centre line, 0 more than 0.24 rad away from both ramps).
function rampWeight(ang) {
  let w = 0;
  for (const q of RAMP_ANGLES) w = Math.max(w, 1 - sm(0.08, 0.24, rampAngle(ang, q)));
  return w;
}

// The ragged two-ledge cliff ring: a steep inner ledge, then a second steep
// rise to the high ground. On the two ramp sides the cliff is replaced by a
// long slope from the field up to the high ground.
function cliffAt(x, z) {
  const d = ringDist(x, z);
  const ang = Math.atan2(z, x);
  const h = 9 + Math.sin(ang * 3 + 1) * 2 + Math.sin(ang * 7) * 1.2;
  const w = rampWeight(ang);
  const steep = h * (0.4 * sm(43, 45, d) + 0.6 * sm(47.5, 50, d));
  return steep + (h * sm(30, 54, d) - steep) * w;
}

// Design-unit ground height: a flat open arena (1.2 high) inside radius 14,
// smooth hills around it, the cliff ring at the edge, and the high ground beyond.
function designHeight(x, z) {
  const d = Math.hypot(x, z);
  const hump = Math.max(0, (Math.sin(x * 0.17 + SEED_A) * Math.cos(z * 0.14 + SEED_B) * 2
    + Math.sin((x + z) * 0.3 + SEED_B) * 0.4 + 1.8) * (1 - sm(34, 58, d)));
  const t = sm(14, 23, d);
  const base = 1.2 + (hump - 1.2) * t;
  const c = cliffAt(x, z);
  return Math.max(base, c + 1.2 * sm(0, 1, c));
}

// Ground height at world x, z. During the obsidian pit the pit floor is the
// ground inside the arena, and the land outside it drops away into the lava.
export function heightAt(x, z) {
  const hForest = SCALE_Y * designHeight(x / SCALE_XZ, z / SCALE_XZ);
  if (pitM <= 0) return hForest;
  const q = pitWave(pitM, Math.hypot(x, z));
  if (q <= 0.4) return hForest; // the ground has not sunk here yet
  return hForest + (pitHeight(Math.hypot(x, z)) - hForest) * sm(0.4, 1, q);
}

// There are no sunken tunnels; these stay as no-ops so the camera and the
// other modules that call them keep working.
export function caveDip() { return 0; }
export function caveAt() { return 0; }

// Soft, uneven shapes: push each vertex in or out by a smooth ripple.
function lumpy(g, k) {
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + k * Math.sin(v.x * 4 + v.y * 3) * Math.cos(v.z * 5 - v.y * 2));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// Ground colours (design units): painted grass with light, warm and dry
// patches, a bright field in the middle, and banded stone on the steep faces.
const C_GRASS = new THREE.Color(0x547d3d);
const C_HIGH = new THREE.Color(0x436a35);
const C_FIELD = new THREE.Color(0x86a04d);
const C_STONE = new THREE.Color(0x8a7866);
function groundColor(c, x, y, z, ny) {
  c.copy(C_GRASS).lerp(C_HIGH, sm(2, 6, y)).lerp(C_FIELD, 1 - sm(13, 18, Math.hypot(x, z))).lerp(C_STONE, sm(0.12, 0.4, 1 - ny));
  c.offsetHSL(0, 0, (1 - ny > 0.3 ? Math.sin(y * 3.2 + Math.sin(x * 0.5 + z * 0.4)) * 0.045 : 0)
    + Math.sin(x * 1.7) * Math.sin(z * 1.3) * 0.012 + Math.sin(x * 0.4 + z * 0.6) * 0.015);
}

export function createWorld(scene) {
  const rand = mulberry32(20261222);
  const world = new THREE.Group();
  scene.add(world);
  const obstacles = [];

  // The ground can sink below the lava for a boss (see setPit below). Keep the
  // untouched height, distance and colour of every land vertex so the change
  // can be undone exactly.
  const landParts = [];
  function keepLand(geo) {
    const pos = geo.attributes.position, col = geo.attributes.color, n = pos.count;
    const baseY = new Float32Array(n), baseR = new Float32Array(n), baseCol = new Float32Array(col.array);
    for (let i = 0; i < n; i++) {
      baseY[i] = pos.array[i * 3 + 1];
      baseR[i] = Math.hypot(pos.array[i * 3], pos.array[i * 3 + 2]);
    }
    landParts.push({ pos, col, baseY, baseR, baseCol });
  }

  // ---------- ground: the field, hills and cliff ring (design 130 x 130 plane) ----------
  {
    const geo = new THREE.PlaneGeometry(PLANE_HALF * 2, PLANE_HALF * 2, 300, 300);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, designHeight(p.getX(i), p.getZ(i)));
    geo.computeVertexNormals();
    const n = geo.attributes.normal;
    const col = [];
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      groundColor(c, p.getX(i), p.getY(i), p.getZ(i), n.getY(i));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.scale(SCALE_XZ, SCALE_Y, SCALE_XZ); // stretch to world size
    keepLand(geo);
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    ground.userData.aoContact = true; // contact shadow where trees and rocks meet the grass
    ground.receiveShadow = true;
    world.add(ground);
  }

  // ---------- ground: the high ground continued out past the plane to the fog ----------
  // Square rings from just inside the plane edge out to OUTER_HALF (design
  // units). The first ring sits a little under the plane, so the join never
  // shows a crack.
  {
    const RINGS = 26, PER = 160, K = PER * 4, INNER = PLANE_HALF - 1.5;
    const pos = [], idx = [], col = [];
    const corner = (s, k) => {
      const t = ((k % K) / PER) * 4;
      const side = Math.min(3, Math.floor(t)), u = (t - side) * 2 * s - s;
      if (side === 0) return [u, -s];
      if (side === 1) return [s, u];
      if (side === 2) return [-u, s];
      return [-s, -u];
    };
    for (let j = 0; j <= RINGS; j++) {
      const s = INNER + (OUTER_HALF - INNER) * Math.pow(j / RINGS, 2.1);
      const lift = j === 0 ? 0.4 : j === 1 ? 0.05 : 0;
      for (let k = 0; k < K; k++) {
        const [x, z] = corner(s, k);
        pos.push(x, designHeight(x, z) - lift, z);
      }
    }
    for (let j = 0; j < RINGS; j++) {
      for (let k = 0; k < K; k++) {
        const a = j * K + k, b = j * K + ((k + 1) % K), c = (j + 1) * K + k, d = (j + 1) * K + ((k + 1) % K);
        idx.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const n = geo.attributes.normal;
    const c = new THREE.Color();
    for (let i = 0; i < pos.length / 3; i++) {
      groundColor(c, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], n.getY(i));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.scale(SCALE_XZ, SCALE_Y, SCALE_XZ); // stretch to world size
    keepLand(geo);
    const outer = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    outer.receiveShadow = true;
    world.add(outer);
  }

  // ---------- cliff faces: solid ring of blockers, open at the two ramps ----------
  // A chain of solid circles follows each steep cliff face from its foot to
  // its top. Neither the runner nor the creatures can cross it. The two ramp
  // sides are left open, so the ramps are the way up to the high ground.
  const RAMP_GAP = 0.30; // half-angle left open around each ramp heading
  for (let ang = 0; ang < TAU; ang += 0.058) {
    if (rampAngle(ang, RAMP_ANGLES[0]) < RAMP_GAP || rampAngle(ang, RAMP_ANGLES[1]) < RAMP_GAP) continue;
    let rIn = -1, rOut = -1;
    for (let r = 20; r <= PLANE_HALF + 1; r += 0.05) {
      const d = ringDist(Math.cos(ang) * r, Math.sin(ang) * r);
      if (rIn < 0 && d >= 43) rIn = r;
      if (rIn >= 0 && d >= 51) { rOut = r; break; }
    }
    if (rIn < 0) continue;
    if (rOut < 0) rOut = rIn;
    const rMid = (rIn + rOut) * 0.5;
    const rr = (rOut - rIn) * 0.5 + 1.8;
    obstacles.push({
      x: Math.cos(ang) * rMid * SCALE_XZ, z: Math.sin(ang) * rMid * SCALE_XZ, r: rr * SCALE_XZ,
      top: (designHeight(Math.cos(ang) * (rOut + 1.5), Math.sin(ang) * (rOut + 1.5)) + 1.5) * SCALE_Y,
    });
  }

  // ---------- trees and rocks ----------
  // Scattered over the map (not on the open arena and not on the ramps), with
  // a wider spread out on the high ground past the plane. The same shapes and
  // colours as the Rock and tree world: lumpy round rocks, tree trunks with
  // either four stacked pine cones or three leafy balls. Positions are picked
  // in design units and stored in world units.
  const used = [];
  const trees = [];   // { x, y, z, s, pine, color, top, inner } in world units
  const rocks = [];   // { x, y, z, r, rot, gy, inner } in world units
  const pineCols = [0x2f6b4f, 0x3b7a52, 0x285c48].map((c) => new THREE.Color(c));
  const leafCols = [0x84a84a, 0x6d9743].map((c) => new THREE.Color(c));
  const pick = (l) => l[Math.floor(rand() * l.length)];
  const onRamp = (x, z) => ringDist(x, z) > 30 && rampWeight(Math.atan2(z, x)) > 0;

  function addTree(x, z, s) {
    const sy = s * SCALE_Y;                    // world size of this tree
    const gy = designHeight(x, z) * SCALE_Y;   // world ground height
    const pine = rand() < 0.7;
    trees.push({
      x: x * SCALE_XZ, z: z * SCALE_XZ, y: gy - 0.1 * SCALE_Y, s: sy, pine,
      color: pine ? pick(pineCols) : pick(leafCols),
      top: gy + (pine ? 3.95 : 2.9) * sy,
      inner: Math.max(Math.abs(x), Math.abs(z)) <= PLANE_HALF + 1,
    });
  }
  function addRock(x, z, s) {
    const r = s * s * 0.8 * SCALE_Y;           // world rock size
    const gy = designHeight(x, z) * SCALE_Y;
    rocks.push({
      x: x * SCALE_XZ, z: z * SCALE_XZ, y: gy - 0.1 * SCALE_Y + r * 0.25, r, rot: rand() * 6, gy,
      inner: Math.max(Math.abs(x), Math.abs(z)) <= PLANE_HALF + 1,
    });
  }
  function scatter(count, fn) {
    for (let t = 0, k = 0; k < count && t < count * 15; t++) {
      const x = rand() * 116 - 58, z = rand() * 116 - 58;
      if (Math.hypot(x, z) > 19 && !onRamp(x, z) && used.every((q) => Math.hypot(x - q[0], z - q[1]) > 3.8)) {
        used.push([x, z]);
        fn(x, z, 0.7 + rand() * 0.7);
        k++;
      }
    }
  }
  scatter(320, addTree);
  scatter(120, addRock);
  // High ground outside the plane: a sparser spread of bigger trees and rocks
  // so the view out from the cliff top is not empty.
  function scatterOuter(count, fn) {
    for (let t = 0, k = 0; k < count && t < count * 20; t++) {
      const a = rand() * TAU, rad = 70 + Math.sqrt(rand()) * 190;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      if (Math.abs(x) < PLANE_HALF + 1 && Math.abs(z) < PLANE_HALF + 1) continue;
      if (!used.every((q) => Math.hypot(x - q[0], z - q[1]) > 4.5)) continue;
      used.push([x, z]);
      fn(x, z, 0.9 + rand() * 0.9);
      k++;
    }
  }
  scatterOuter(300, addTree);
  scatterOuter(120, addRock);

  const G = {
    trunk: new THREE.CylinderGeometry(0.12, 0.24, 1, 14),
    cone: new THREE.ConeGeometry(1, 1.6, 24),
    ball: lumpy(new THREE.SphereGeometry(1, 24, 16), 0.1),
    rock: lumpy(new THREE.SphereGeometry(1, 24, 16), 0.22),
  };
  const M = {
    trunk: new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.92 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x878b8c, roughness: 0.92 }),
  };
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // Trees and rocks shrink and drop into the pit (see setPit). Each instance
  // keeps its base transform so it can be rebuilt from the untouched shape.
  const propSets = [];
  function addInstanced(geo, mat, list, place, color) {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const specs = [];
    list.forEach((item, i) => {
      place(item, i);
      mesh.setMatrixAt(i, dummy.matrix);
      if (color) mesh.setColorAt(i, color(item, tmpColor));
      specs.push({
        x: dummy.position.x, y: dummy.position.y, z: dummy.position.z,
        sx: dummy.scale.x, sy: dummy.scale.y, sz: dummy.scale.z, ry: dummy.rotation.y,
        r: Math.hypot(dummy.position.x, dummy.position.z), q: -1,
      });
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (color) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    world.add(mesh);
    propSets.push({ mesh, specs });
    return mesh;
  }

  if (trees.length) {
    addInstanced(G.trunk, M.trunk, trees, (t) => {
      dummy.position.set(t.x, t.y + 0.7 * t.s, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(t.s, 1.4 * t.s, t.s);
      dummy.updateMatrix();
    });
    const pines = trees.filter((t) => t.pine);
    const broads = trees.filter((t) => !t.pine);
    for (let k = 0; k < 4; k++) {
      if (!pines.length) break;
      addInstanced(G.cone, M.leaf, pines, (t) => {
        const w = (1.1 - k * 0.2) * t.s;
        dummy.position.set(t.x, t.y + (1.5 + k * 0.55) * t.s, t.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(w, w, w);
        dummy.updateMatrix();
      }, (t, c) => c.copy(t.color));
    }
    if (broads.length) {
      addInstanced(G.ball, M.leaf, broads, (t) => {
        dummy.position.set(t.x, t.y + 2 * t.s, t.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(t.s, 0.95 * t.s, t.s);
        dummy.updateMatrix();
      }, (t, c) => c.copy(t.color));
      addInstanced(G.ball, M.leaf, broads, (t) => {
        dummy.position.set(t.x + 0.6 * t.s, t.y + 1.7 * t.s, t.z + 0.2 * t.s);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.65 * t.s);
        dummy.updateMatrix();
      }, (t, c) => c.copy(t.color));
      addInstanced(G.ball, M.leaf, broads, (t) => {
        dummy.position.set(t.x - 0.5 * t.s, t.y + 2.3 * t.s, t.z - 0.2 * t.s);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.6 * t.s);
        dummy.updateMatrix();
      }, (t, c) => c.copy(t.color));
    }
  }
  if (rocks.length) {
    addInstanced(G.rock, M.rock, rocks, (o) => {
      dummy.position.set(o.x, o.y, o.z);
      dummy.rotation.set(0, o.rot, 0);
      dummy.scale.set(o.r * 1.3, o.r * 0.75, o.r);
      dummy.updateMatrix();
    });
  }

  // Tree trunks and rocks block the runner and the creatures. Things out on
  // the far high ground are never reached, so they need no blocker.
  for (const t of trees) {
    if (!t.inner) continue;
    obstacles.push({ x: t.x, z: t.z, r: 0.4 * t.s, top: t.top });
  }
  for (const o of rocks) {
    if (!o.inner) continue;
    obstacles.push({ x: o.x, z: o.z, r: o.r * 1.05, top: o.gy + o.r * 1.1 });
  }

  // ---------- the obsidian pit change (boss arena) ----------
  // setPit(m): 0 = the forest, 1 = the full lava pit. As the change sweeps
  // outward from the centre, the ground sinks under the lava and its colour
  // turns to dark char with an ember glow; trees and rocks shrink and drop
  // away. heightAt follows, so the pit floor is the ground inside the arena.
  // The pit structures (lava sea, pillars, bridges, snakes) live in pit.js.
  const CHAR = new THREE.Color(0x1d1014), EMBER = new THREE.Color(0xff6a10);
  const CHARc = [CHAR.r, CHAR.g, CHAR.b], EMBERc = [EMBER.r, EMBER.g, EMBER.b];
  const SINK_DROP = 5; // how far trees and rocks drop as they vanish
  let pitShown = -1;
  function setPit(m) {
    m = Math.min(1, Math.max(0, m));
    setPitMorph(m);
    if (m === pitShown) return;
    pitShown = m;
    for (const part of landParts) {
      const pa = part.pos.array, ca = part.col.array, baseY = part.baseY, baseR = part.baseR, baseCol = part.baseCol;
      for (let i = 0, n = baseY.length; i < n; i++) {
        const q = pitWave(m, baseR[i]);
        pa[i * 3 + 1] = baseY[i] + (PIT_GONE_Y - baseY[i]) * sm(0.4, 1, q);
        const k1 = sm(0, 0.5, q), k2 = sm(0, 0.35, q) * (1 - sm(0.45, 0.7, q));
        for (let c = 0; c < 3; c++) {
          const b = baseCol[i * 3 + c];
          ca[i * 3 + c] = (b + (CHARc[c] - b) * k1) * (1 - k2) + EMBERc[c] * k2;
        }
      }
      part.pos.needsUpdate = true;
      part.col.needsUpdate = true;
    }
    for (const set of propSets) {
      let shown = false;
      const sp = set.specs;
      for (let i = 0; i < sp.length; i++) {
        const s = sp[i];
        const q = pitWave(m, s.r);
        if (q === s.q) continue;
        s.q = q;
        const f = Math.max(0.001, 1 - q);
        dummy.position.set(s.x, s.y - q * SINK_DROP, s.z);
        dummy.rotation.set(0, s.ry, 0);
        dummy.scale.set(s.sx * f, s.sy * f, s.sz * f);
        dummy.updateMatrix();
        set.mesh.setMatrixAt(i, dummy.matrix);
      }
      for (const s of sp) if (s.q < 1) { shown = true; break; }
      set.mesh.visible = shown;
      set.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Ambient occlusion contact spots: the nearest tree trunks and rocks to the
  // arena. The ground shader darkens the grass around each of them.
  {
    const spots = [];
    for (const t of trees) spots.push({ x: t.x, z: t.z, r: 1.25 * t.s, w: 0.5, d: Math.hypot(t.x, t.z) });
    for (const o of rocks) spots.push({ x: o.x, z: o.z, r: 1.2 * o.r + 0.5, w: 0.55, d: Math.hypot(o.x, o.z) });
    spots.sort((a, b) => a.d - b.d);
    const slots = AO.uAOProps.value;
    for (let i = 0; i < slots.length; i++) {
      const s = spots[i];
      if (s) slots[i].set(s.x, s.z, s.r, s.w); else slots[i].set(0, 0, 0, 0);
    }
  }

  // Painted toon style for every world material, with ambient occlusion.
  toonifyTree(world, (mat, obj) => ({
    toon: true, rim: true, fill: true, brush: true, bump: 1.2, ao: 0.45,
    aoContact: !!obj.userData.aoContact,
  }));

  // World geometry never moves: bake each transform once and skip the per-frame
  // matrix recomputation for every mesh in the world.
  world.traverse((o) => {
    if (o.isMesh || o.isSprite || o.isPoints || o.isInstancedMesh) {
      o.matrixAutoUpdate = false;
      o.updateMatrix();
    }
  });

  function update() {}

  return { obstacles, update, boundaryRadius: FIELD_RADIUS, heightAt, caveAt, setPit };
}
