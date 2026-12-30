// Field enemies: the 20 creatures and 5 bosses, all driven by one shared engine.
// Every creature is a pooled slot (model built on first spawn) with its own stats,
// abilities, growth rates and evolution look. Bosses live in the same list, so the
// sword, skills, damage and death effects work on them in the same way, but their
// movement and attacks come from bosses.js.
//
// All attacks that cover an area use pooled ground markers: a warning circle that
// grows until it bursts (warn), an expanding ring (shock), or a longer lasting zone
// (lava, poison cloud, gravity well). Warnings double as the "danger here" signal.

import * as THREE from 'three';
import { makeGlowTexture } from './vfx.js';
import { CREATURES, BOSSES } from './creatures.js';
import { MODELS, modelReady } from './creature-models.js';
import { updateBoss, createBossState, bossScale } from './bosses.js';
import { heightAt } from './world.js';

export { CREATURES, BOSSES };
export const TYPES = { ...CREATURES, ...BOSSES };

const SPAWN_TABLE = [['shadowling', 60], ['bonecrawler', 40]];

// Weighted random kind. Pass a list of ids to limit the choice and/or your own [id, weight] table.
export function randomType(only = null, customTable = null) {
  let table = customTable || SPAWN_TABLE;
  if (only) table = table.filter(([id]) => only.includes(id));
  let total = 0;
  for (const [, w] of table) total += w;
  let r = Math.random() * total;
  for (const [id, w] of table) {
    r -= w;
    if (r <= 0) return id;
  }
  return table[0][0];
}

// Kind weights for a wave: every creature unlocks at its own wave. After it unlocks,
// its weight grows slowly, so elite creatures become more common in later waves.
// The table has no upper wave limit.
export function waveTable(n) {
  const table = [];
  for (const id in CREATURES) {
    const c = CREATURES[id];
    const u = c.unlock ?? 1;
    if (n < u) continue;
    const w = c.weight * (1 + (c.ramp ?? 0.03) * (n - u));
    table.push([id, Math.max(1, Math.round(w))]);
  }
  if (!table.length) return SPAWN_TABLE.slice();
  return table;
}

// Visual evolution steps: creatures gain armor, glow and aura at these waves.
// The list ends, but the step count still grows the glow of high-level creatures.
export const EVO_WAVES = [5, 10, 16, 24, 34, 46, 60, 80, 105, 135];
export function evoStep(wave) {
  let s = 0;
  for (const w of EVO_WAVES) if (wave >= w) s += 1;
  return s;
}

// Global health multiplier for every enemy: regular creatures, summons and bosses.
// Change this one number to make all enemies tougher or easier to kill.
export const ENEMY_HEALTH_MUL = 1.5;

// Unlimited stat scaling for one creature at a given wave (no highest level).
// Every creature has its own growth rates, so each one keeps its own identity.
export function scaleStats(t, wave, opts = {}) {
  const w = Math.max(1, wave || 1);
  const g = t.g || {};
  const x = w - 1;
  const lin = (r) => (r ? Math.min(1e6, 1 + r * x) : 1);
  const root = (r) => (r ? Math.min(50, 1 + r * Math.sqrt(x)) : 1);
  const step = evoStep(w);
  let s;
  if (t.boss) {
    const cycle = Math.max(1, Math.round(w / 10));
    const b = bossScale(cycle);
    s = {
      bossCycle: cycle, hpMul: b.hp * ENEMY_HEALTH_MUL, dmgMul: b.dmg, speedMul: 1, cdMul: b.cdMul,
      rangeMul: 1, area: b.area, aoeMul: b.area, pspdMul: 1, pcount: 1, shieldMul: 1, summonMul: 1,
      heal: 1, summonExtra: b.summonExtra, evoStep: step,       size: 2 + Math.min(1.0, 0.03 * (cycle - 1)),
    };
  } else {
    const baseCount = t.proj ? (t.proj.count ?? 1) : 1;
    s = {
      bossCycle: 0, summonExtra: 0, area: 1,
      hpMul: (opts.hpMul ?? 1) * lin(g.hp) * ENEMY_HEALTH_MUL,
      dmgMul: lin(g.dmg),
      speedMul: (opts.speedMul ?? 1) * root(g.spd),
      cdMul: 1 / Math.min(6, 1 + (g.cd || 0) * x),
      rangeMul: Math.min(2.2, root(g.range)),
      aoeMul: Math.min(4, root(g.aoe)),
      pspdMul: root(g.pspd),
      pcount: Math.min(9, baseCount + Math.floor(x / (g.pcountStep || 1e9))),
      shieldMul: Math.min(1.7, 1 + (g.shield || 0) * x),
      summonMul: (opts.summonMul ?? 1) * (1 + 0.6 * (g.summon || 0) * x),
      heal: lin(g.heal),
      evoStep: step,
      size: 1 + (t.growSize ?? 0) * Math.min(10, step) * 0.05,
    };
  }
  s.wave = w;
  s.hp = Math.max(1, Math.ceil(t.hp * s.hpMul));

  s.maxHp = s.hp;
  s.dmg = Math.max(1, Math.round(t.dmg * s.dmgMul));
  s.speed = Math.min(t.speed * 40, t.speed * s.speedMul);
  s.points = Math.round(t.points * (t.boss ? 1 + 0.5 * (s.bossCycle - 1) : 1 + 0.05 * x));
  s.armor = t.armor ? Math.min(0.75, t.armor * (1 + (g.armor || 0) * x)) : 0;
  s.regenRate = t.regen ? Math.min(0.35, t.regen * root(g.regen)) : 0;
  s.healAmount = t.leech ? t.leech * s.heal : 0;
  return s;
}

const BAR_W = 1.06;
const BAR_H = 0.15;
const FILL_W = 0.96;
const FILL_H = 0.085;
const MAX_PROJ = 64;
const WARN_COUNT = 28;
const SHOCK_COUNT = 10;
const ZONE_COUNT = 12;

// Rounded rectangle path for older browsers that have no ctx.roundRect (Chrome < 99).
function roundRectPath(g, x, y, w, h, r) {
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function makeWarnTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.beginPath();
  g.arc(64, 64, 56, 0, Math.PI * 2);
  g.fillStyle = '#ff3b30';
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  if (g.roundRect) g.roundRect(55, 24, 18, 52, 8);
  else roundRectPath(g, 55, 24, 18, 52, 8);
  g.fill();
  g.beginPath();
  g.arc(64, 94, 10, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEnemies(scene) {
  const warnTex = makeWarnTexture();
  const warnMat = new THREE.SpriteMaterial({ map: warnTex, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const glowTex = makeGlowTexture();

  const list = [];
  for (const id of Object.keys(TYPES)) {
    const t = TYPES[id];
    for (let n = 0; n < t.pool; n++) {
      list.push({
        typeId: id, type: t, built: null, group: null,
        flashMats: [], arms: [], armBase: [], raiseX: [], strikeX: [], orbMat: null,
        bar: null, fill: null, fillMat: null, warn: null,
        alive: false, x: 0, z: 0, yaw: 0, hp: 1, maxHp: 1, vx: 0, vz: 0,
        radius: t.radius, speed: t.speed, dmg: t.dmg, points: t.points,
        s: null, state: 'chase', t: 0, hitDone: false, sx: 0, sz: 1,
        phase: list.length * 1.7, flash: 0, cds: [], comboN: 0,
        shield: 0, shieldT: 0, shieldColor: 0x9ad0ff, invuln: 0, phasingT: 0, invisT: 0,
        entrance: 0, entranceMax: 2, sizeScale: 1, ai: null, summoner: null,
        dashSpd: 0, dashDur: 0, dashDmg: false, dashHit: false, castDur: 0.5,
        recoverDur: 0.5, upgrade: 1, auraColor: 0xffffff,
      });
    }
  }

  function makeBar() {
    const bar = new THREE.Group();
    const bgMat = new THREE.SpriteMaterial({ color: 0x1a1326, transparent: true, opacity: 0.82, depthWrite: false, fog: false });
    const bg = new THREE.Sprite(bgMat);
    bg.scale.set(BAR_W, BAR_H, 1);
    bg.renderOrder = 3;
    const fillMat = new THREE.SpriteMaterial({ color: 0x4ade80, transparent: true, depthWrite: false, fog: false });
    const fill = new THREE.Sprite(fillMat);
    fill.center.set(0, 0.5);
    fill.position.set(0, 0, 0.001);
    fill.scale.set(FILL_W, FILL_H, 1);
    fill.renderOrder = 4;
    bar.add(bg, fill);
    bar.visible = false;
    scene.add(bar);
    return { bar, fill, fillMat };
  }

  // Build the model for a slot the first time it is needed.
  function ensureBuilt(e) {
    if (e.built) return;
    const b = MODELS[e.typeId]();
    e.built = b;
    e.group = b.group;
    e.flashMats = b.flashMats;
    e.arms = b.arms;
    e.armBase = b.armBase;
    e.raiseX = b.raiseX;
    e.strikeX = b.strikeX;
    e.orbMat = b.orbMat;
    e.group.visible = false;
    scene.add(e.group);
    if (b.aura) e.auraColor = b.aura.material.color.getHex();
    if (!e.type.boss) {
      const barObj = makeBar();
      e.bar = barObj.bar; e.fill = barObj.fill; e.fillMat = barObj.fillMat;
      e.warn = new THREE.Sprite(warnMat);
      e.warn.scale.set(0.55, 0.55, 1);
      e.warn.renderOrder = 5;
      e.warn.visible = false;
      scene.add(e.warn);
    }
  }

  function setBar(e) {
    if (!e.fill) return;
    const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
    e.fill.scale.x = Math.max(0.0001, FILL_W * ratio);
    e.fillMat.color.setHSL(0.33 * ratio, 0.72, 0.5); // green at full health, orange and red as it drops
    e.fill.visible = ratio > 0;
  }

  // Visual evolution: show armor pieces, boost glow materials and grow the aura.
  function applyEvo(e, step) {
    const b = e.built;
    if (!b) return;
    for (const a of b.armor) a.mesh.visible = step >= a.at;
    for (const m of b.glows) {
      if (m.userData.base === undefined) m.userData.base = m.emissiveIntensity;
      m.emissiveIntensity = m.userData.base * (1 + 0.3 * Math.min(step, 14));
    }
    if (b.aura) {
      b.aura.visible = step >= 1 || !!e.type.boss;
      b.aura.scale.setScalar(b.auraSize * (1 + 0.14 * Math.min(step, 12)) * (e.type.boss ? e.s.size : 1));
    }
  }

  // ---- pooled projectiles ----
  const projs = [];
  const dartGeo = new THREE.OctahedronGeometry(0.3, 0);
  for (let i = 0; i < MAX_PROJ; i++) {
    const group = new THREE.Group();
    const dartMat = new THREE.MeshStandardMaterial({ color: 0xf3ead2, emissive: 0x9b6cff, emissiveIntensity: 1.8, roughness: 0.4 });
    const dart = new THREE.Mesh(dartGeo, dartMat);
    dart.scale.set(1.5, 1.5, 3.8);
    const haloMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xb388ff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0.9 });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(1.9);
    group.add(dart, halo);
    group.visible = false;
    scene.add(group);
    projs.push({
      active: false, age: 0, life: 2.4, x: 0, z: 0, vx: 0, vz: 0, dmg: 1,
      status: null, statusT: 0, statusV: 0, explodeR: 0, didHit: false, group, dart, dartMat, haloMat,
    });
  }
  let projCursor = 0;

  // ---- pooled ground markers ----
  const ringGeo = new THREE.RingGeometry(0.86, 1.0, 44).rotateX(-Math.PI / 2);
  const thinRingGeo = new THREE.RingGeometry(0.84, 1.0, 44).rotateX(-Math.PI / 2);
  const discGeo = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2);

  function flatMesh(g, color, opacity, y) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, mat);
    m.position.y = y;
    m.visible = false;
    m.renderOrder = 1;
    scene.add(m);
    return m;
  }

  // Warning circles: an outer ring shows the full area, an inner disc fills up
  // until the hit lands. They also mark every dangerous spot on the ground.
  const warns = [];
  for (let i = 0; i < WARN_COUNT; i++) {
    const ring = flatMesh(ringGeo, 0xff5a3a, 0.9, 0.07);
    const fill = flatMesh(discGeo, 0xff5a3a, 0.26, 0.06);
    warns.push({ active: false, t: 0, delay: 0, flash: 0, x: 0, z: 0, r: 1, dmg: 0, ring, fill });
  }
  let warnCursor = 0;
  function addWarn(x, z, r, delay, dmg, opts = {}) {
    const w = warns[warnCursor];
    warnCursor = (warnCursor + 1) % WARN_COUNT;
    w.active = true; w.t = 0; w.delay = Math.max(0.02, delay); w.flash = 0;
    w.x = x; w.z = z; w.r = r; w.dmg = dmg || 0;
    const col = opts.color ?? 0xff5a3a;
    w.ring.material.color.setHex(col);
    w.fill.material.color.setHex(col);
    w.ring.material.opacity = 0.9;
    w.fill.material.opacity = 0.24;
    const gy = heightAt(x, z) + 0.06; // ground markers sit on the ground, on hills too
    w.ring.position.set(x, gy + 0.01, z); w.ring.scale.set(r, 1, r); w.ring.visible = true;
    w.fill.position.set(x, gy, z); w.fill.scale.set(r * 0.15, 1, r * 0.15); w.fill.visible = true;
    return w;
  }

  // Expanding rings: hit once when the ring reaches the player.
  const shocks = [];
  for (let i = 0; i < SHOCK_COUNT; i++) {
    const mesh = flatMesh(thinRingGeo, 0xff7a2a, 0.85, 0.09);
    shocks.push({ active: false, x: 0, z: 0, r0: 0.6, r1: 4, t: 0, life: 0.6, dmg: 0, hit: false, mesh });
  }
  let shockCursor = 0;
  function addShock(x, z, maxR, dur, dmg, opts = {}) {
    const s = shocks[shockCursor];
    shockCursor = (shockCursor + 1) % SHOCK_COUNT;
    s.active = true; s.x = x; s.z = z; s.r0 = opts.startR ?? 0.6; s.r1 = maxR;
    s.t = 0; s.life = Math.max(0.05, dur); s.dmg = dmg || 0; s.hit = false;
    s.mesh.material.color.setHex(opts.color ?? 0xff7a2a);
    s.mesh.material.opacity = 0.85;
    s.mesh.position.set(x, heightAt(x, z) + 0.09, z);
    s.mesh.scale.set(s.r0, 1, s.r0);
    s.mesh.visible = true;
    return s;
  }

  // Lasting zones: lava, poison clouds and gravity wells. Optional pull and status.
  const zones = [];
  for (let i = 0; i < ZONE_COUNT; i++) {
    const disc = flatMesh(discGeo, 0xff7a2a, 0.3, 0.04);
    const ring = flatMesh(ringGeo, 0xffd060, 0.85, 0.05);
    zones.push({ active: false, x: 0, z: 0, r: 1, life: 1, age: 0, tick: 0.6, tickT: 0, dmg: 0, pull: 0, status: null, statusT: 0, disc, ring });
  }
  let zoneCursor = 0;
  function addZone(x, z, r, life, opts = {}) {
    const zn = zones[zoneCursor];
    zoneCursor = (zoneCursor + 1) % ZONE_COUNT;
    zn.active = true; zn.x = x; zn.z = z; zn.r = r; zn.life = life; zn.age = 0;
    zn.tick = opts.tick ?? 0.6; zn.tickT = 0.15; zn.dmg = opts.dmg ?? 0;
    zn.pull = opts.pull ?? 0; zn.status = opts.status ?? null; zn.statusT = opts.statusT ?? 0; zn.statusV = opts.statusV ?? 0.5;
    const col = opts.color ?? 0xff7a2a;
    zn.disc.material.color.setHex(col);
    zn.ring.material.color.setHex(opts.ringColor ?? col);
    const gy = heightAt(x, z) + 0.04;
    zn.disc.position.set(x, gy, z); zn.disc.scale.set(r, 1, r);
    zn.ring.position.set(x, gy + 0.01, z); zn.ring.scale.set(r * 0.98, 1, r * 0.98);
    zn.disc.visible = true; zn.ring.visible = true;
    return zn;
  }

  function updateHazards(dt, ctx) {
    const px = ctx.playerX, pz = ctx.playerZ;
    for (const w of warns) {
      if (!w.active) continue;
      w.t += dt;
      if (w.flash > 0) {
        w.flash -= dt;
        const f = Math.max(0, w.flash / 0.14);
        w.fill.material.opacity = f * 0.8;
        w.ring.material.opacity = f * 0.9;
        if (w.flash <= 0) { w.active = false; w.ring.visible = false; w.fill.visible = false; }
        continue;
      }
      const k = Math.min(1, w.t / w.delay);
      w.fill.scale.set(w.r * (0.15 + 0.85 * k), 1, w.r * (0.15 + 0.85 * k));
      if (w.t >= w.delay) {
        if (w.dmg > 0 && ctx.playerY < 1.2) {
          const dx = px - w.x, dz = pz - w.z;
          const d = Math.hypot(dx, dz);
          if (d <= w.r + 0.35) ctx.onAttack(w.dmg, d > 1e-4 ? dx / d : 1, d > 1e-4 ? dz / d : 0);
        }
        w.flash = 0.14;
        w.fill.scale.set(w.r, 1, w.r);
        w.fill.material.opacity = 0.8;
      }
    }
    for (const s of shocks) {
      if (!s.active) continue;
      s.t += dt;
      const k = Math.min(1, s.t / s.life);
      const r = s.r0 + (s.r1 - s.r0) * (1 - (1 - k) * (1 - k));
      s.mesh.scale.set(r, 1, r);
      s.mesh.material.opacity = 0.85 * (1 - k * k);
      if (!s.hit && s.dmg > 0 && ctx.playerY < 1.1) {
        const dx = px - s.x, dz = pz - s.z;
        const d = Math.hypot(dx, dz);
        if (d <= r) {
          s.hit = true;
          ctx.onAttack(s.dmg, d > 1e-4 ? dx / d : 1, d > 1e-4 ? dz / d : 0);
        }
      }
      if (s.t >= s.life) { s.active = false; s.mesh.visible = false; }
    }
    for (const zn of zones) {
      if (!zn.active) continue;
      zn.age += dt;
      const fade = Math.min(1, zn.age / 0.25) * Math.min(1, (zn.life - zn.age) / 0.4);
      zn.disc.material.opacity = 0.32 * fade;
      zn.ring.material.opacity = 0.85 * fade;
      const dx = px - zn.x, dz = pz - zn.z;
      const d = Math.hypot(dx, dz);
      if (zn.pull > 0 && d < zn.r * 1.15 && ctx.pull) ctx.pull(zn.x, zn.z, zn.pull, ctx);
      zn.tickT -= dt;
      if (zn.tickT <= 0 && d <= zn.r + 0.15) {
        zn.tickT = zn.tick;
        if (zn.status && ctx.applyStatus && ctx.playerY < 1.2) ctx.applyStatus(zn.status, zn.statusV, zn.statusT);
        if (zn.dmg > 0 && ctx.playerY < 1.2) ctx.onAttack(zn.dmg, d > 1e-4 ? dx / d : 1, d > 1e-4 ? dz / d : 0);
      }
      if (zn.age >= zn.life) { zn.active = false; zn.disc.visible = false; zn.ring.visible = false; }
    }
  }

  // ---- projectile firing ----
  function fireProj(e, ctx, count = 1, spread = 0.2, opts = {}) {
    const dx = ctx.playerX - e.x, dz = ctx.playerZ - e.z;
    const base = Math.atan2(dx, dz);
    const n = Math.max(1, Math.min(12, count));
    const speed = (opts.speed ?? 9.5) * (e.s.pspdMul || 1);
    const life = (opts.life ?? 2.4) * Math.min(1.8, e.s.rangeMul || 1);
    const dmg = Math.max(1, Math.round(e.dmg * (opts.dmgMul ?? 1)));
    for (let i = 0; i < n; i++) {
      const p = projs[projCursor];
      projCursor = (projCursor + 1) % MAX_PROJ;
      const ang = opts.fullRing ? base + (i / n) * Math.PI * 2 : base + (i - (n - 1) / 2) * spread;
      const sx = Math.sin(ang), sz = Math.cos(ang);
      p.active = true; p.age = 0; p.life = life; p.dmg = dmg;
      p.x = e.x + sx * (e.radius + 0.35); p.z = e.z + sz * (e.radius + 0.35);
      p.vx = sx * speed; p.vz = sz * speed;
      p.status = opts.status ?? null; p.statusT = opts.statusT ?? 0; p.statusV = opts.statusV ?? 0;
      p.explodeR = (opts.explodeR ?? 0) * (e.s.aoeMul || 1); p.didHit = false;
      p.dartMat.color.setHex(opts.color ?? 0xf3ead2);
      p.dartMat.emissive.setHex(opts.emissive ?? 0x9b6cff);
      p.haloMat.color.setHex(opts.emissive ?? 0xb388ff);
      p.group.scale.setScalar((opts.size ?? 1) * Math.min(1.6, 1 + (e.s.evoStep || 0) * 0.04));
      p.group.position.set(p.x, heightAt(p.x, p.z) + 1.05, p.z);
      p.group.rotation.y = ang;
      p.group.visible = true;
    }
  }

  // ---- level navigation grid: a flow field that points the way to the player ----
  const NAV_CELL = 1.0;
  const NAV_CLEAR = 0.95;
  const NAV_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  let nav = null;

  function makeNav(obstacles, fieldRadius) {
    const half = Math.ceil((fieldRadius + NAV_CELL) / NAV_CELL);
    const size = half * 2;
    const blocked = new Uint8Array(size * size);
    const dist = new Int16Array(size * size).fill(-1);
    const queue = new Int32Array(size * size);
    const center = (c) => (c - half + 0.5) * NAV_CELL;
    for (let gz = 0; gz < size; gz++) {
      const z = center(gz);
      for (let gx = 0; gx < size; gx++) {
        const x = center(gx);
        let b = Math.hypot(x, z) > fieldRadius - 0.5;
        if (!b) {
          for (let k = 0; k < obstacles.length; k++) {
            const o = obstacles[k];
            const dx = x - o.x, dz = z - o.z, rr = o.r + NAV_CLEAR;
            if (dx * dx + dz * dz < rr * rr) { b = true; break; }
          }
        }
        blocked[gz * size + gx] = b ? 1 : 0;
      }
    }
    const toCell = (v) => Math.max(0, Math.min(size - 1, Math.floor(v / NAV_CELL + half)));
    let srcCell = -1;

    function update(tx, tz) {
      const src = toCell(tz) * size + toCell(tx);
      if (src === srcCell) return;
      srcCell = src;
      dist.fill(-1);
      dist[src] = 0;
      let head = 0, tail = 0;
      queue[tail++] = src;
      while (head < tail) {
        const c = queue[head++];
        const cx = c % size, cz = (c - cx) / size;
        const nd = dist[c] + 1;
        if (cx > 0) { const n = c - 1; if (!blocked[n] && dist[n] < 0) { dist[n] = nd; queue[tail++] = n; } }
        if (cx < size - 1) { const n = c + 1; if (!blocked[n] && dist[n] < 0) { dist[n] = nd; queue[tail++] = n; } }
        if (cz > 0) { const n = c - size; if (!blocked[n] && dist[n] < 0) { dist[n] = nd; queue[tail++] = n; } }
        if (cz < size - 1) { const n = c + size; if (!blocked[n] && dist[n] < 0) { dist[n] = nd; queue[tail++] = n; } }
      }
    }

    function dir(ex, ez) {
      const gx = toCell(ex), gz = toCell(ez);
      const c = gz * size + gx;
      if (dist[c] === 0) return null;
      if (dist[c] < 0) {
        let best = -1, bestD = 1e9;
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = gx + dx, nz = gz + dz;
            if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
            const n = nz * size + nx;
            if (dist[n] >= 0 && dist[n] < bestD) { bestD = dist[n]; best = n; }
          }
        }
        if (best < 0) return null;
        const bx = center(best % size), bz = center(Math.floor(best / size));
        const l = Math.hypot(bx - ex, bz - ez) || 1e-4;
        return [(bx - ex) / l, (bz - ez) / l];
      }
      let pickX = 0, pickZ = 0, low = dist[c];
      for (let k = 0; k < NAV_DIRS.length; k++) {
        const dx = NAV_DIRS[k][0], dz = NAV_DIRS[k][1];
        const nx = gx + dx, nz = gz + dz;
        if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
        const n = nz * size + nx;
        if (dist[n] < 0 || dist[n] >= low) continue;
        if (dx && dz && (blocked[gz * size + nx] || blocked[nz * size + gx])) continue;
        low = dist[n];
        pickX = dx; pickZ = dz;
      }
      if (!pickX && !pickZ) return null;
      const tx = center(gx + pickX) + pickX * 0.25;
      const tz = center(gz + pickZ) + pickZ * 0.25;
      const l = Math.hypot(tx - ex, tz - ez) || 1e-4;
      return [(tx - ex) / l, (tz - ez) / l];
    }
    // True when the cell at x, z can be walked to from the player's cell.
    // Sealed places (behind the cliff ring, on a bridge top) give false.
    function reachable(x, z) {
      return dist[toCell(z) * size + toCell(x)] >= 0;
    }
    return { update, dir, obstacles, reachable, radius: fieldRadius };
  }

  function lineClear(ex, ez, tx, tz, pad, obstacles) {
    const dx = tx - ex, dz = tz - ez;
    const len2 = dx * dx + dz * dz;
    if (len2 < 1e-6) return true;
    for (let k = 0; k < obstacles.length; k++) {
      const o = obstacles[k];
      const ox = o.x - ex, oz = o.z - ez;
      const t = Math.max(0, Math.min(1, (ox * dx + oz * dz) / len2));
      const cx = dx * t - ox, cz = dz * t - oz;
      const rr = o.r + pad;
      if (cx * cx + cz * cz < rr * rr) return false;
    }
    return true;
  }

  // ---- shared helpers for creature abilities and boss attacks ----
  let soundBudget = 0;

  function clampField(ctx, x, z, pad) {
    const lim = ctx.fieldRadius - pad;
    const r = Math.hypot(x, z);
    return r > lim ? [x * lim / r, z * lim / r] : [x, z];
  }

  function freeSpot(ctx, x, z, radius) {
    let p = clampField(ctx, x, z, radius + 0.6);
    let cx = p[0], cz = p[1];
    for (const o of ctx.obstacles || []) {
      const dx = cx - o.x, dz = cz - o.z, d = Math.hypot(dx, dz), m = o.r + radius + 0.4;
      if (d < m) {
        if (d > 1e-4) { cx = o.x + (dx / d) * m; cz = o.z + (dz / d) * m; }
        else { cx = o.x + m; }
      }
    }
    return clampField(ctx, cx, cz, radius + 0.6);
  }

  function countSummons(e) {
    let n = 0;
    for (const o of list) if (o.alive && o.summoner === e) n += 1;
    return n;
  }

  function blink(e, ctx, minD, maxD) {
    let best = null;
    for (let t = 0; t < 8; t++) {
      const a = Math.random() * Math.PI * 2;
      const r = minD + Math.random() * (maxD - minD);
      const p = freeSpot(ctx, ctx.playerX + Math.cos(a) * r, ctx.playerZ + Math.sin(a) * r, e.radius);
      let ok = true;
      for (const o of ctx.obstacles || []) if (Math.hypot(p[0] - o.x, p[1] - o.z) < o.r + e.radius + 0.25) { ok = false; break; }
      const d = Math.hypot(p[0] - ctx.playerX, p[1] - ctx.playerZ);
      if (ok && d >= minD * 0.85) { best = p; break; }
      if (!best || ok) best = p;
    }
    e.x = best[0]; e.z = best[1];
  }

  function summon(e, ctx, typeId, count, opts = {}) {
    let made = 0;
    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.5;
      const rr = e.radius + 1.4 + Math.random() * 1.0;
      const p = freeSpot(ctx, e.x + Math.cos(a) * rr, e.z + Math.sin(a) * rr, 0.7);
      const m = ctx.spawnMinion ? ctx.spawnMinion(p[0], p[1], typeId, {
        wave: ctx.wave || 1, summoner: e, hpMul: opts.hpMul ?? 1, speedMul: ctx.speedMul ?? 1,
      }) : null;
      if (m) made += 1;
    }
    return made;
  }

  const H = {
    fireProj,
    warn: addWarn,
    shock: addShock,
    zone: addZone,
    shield(e, time, dr, color) {
      e.shield = Math.min(0.9, dr * (e.s.shieldMul || 1));
      e.shieldT = time;
      e.shieldColor = color ?? 0x9ad0ff;
    },
    summon,
    countSummons,
    blink,
    aoe(x, z, radius, dmg, ctx) {
      const dx = ctx.playerX - x, dz = ctx.playerZ - z, d = Math.hypot(dx, dz);
      if (d <= radius && ctx.playerY < 1.2) ctx.onAttack(dmg, d > 1e-4 ? dx / d : 1, d > 1e-4 ? dz / d : 0);
    },
    frontHit(e, ctx, radius, halfArc, dmg) {
      if (e.type.boss) radius = Math.max(radius, e.radius * (e.s.size || 1) + 1.6);
      const dx = ctx.playerX - e.x, dz = ctx.playerZ - e.z, d = Math.hypot(dx, dz);
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
      const ang = d > 1e-4 ? Math.atan2(dx, dz) : Math.atan2(fx, fz);
      let diff = ang - Math.atan2(fx, fz);
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (d <= radius && Math.abs(diff) <= halfArc && ctx.playerY < 1.3) ctx.onAttack(dmg, fx, fz);
    },
    move(e, mx, mz, dt, ctx) {
      let vx = mx, vz = mz;
      if (nav && (vx || vz) && !lineClear(e.x, e.z, ctx.playerX, ctx.playerZ, e.radius * 0.6 + 0.3, ctx.obstacles)) {
        const gd = nav.dir(e.x, e.z);
        if (gd) { const sp = Math.hypot(vx, vz); vx = gd[0] * sp; vz = gd[1] * sp; }
      }
      e.x += vx * dt;
      e.z += vz * dt;
    },
    sound(ctx, name) {
      if (soundBudget > 0 && ctx.sound) { soundBudget -= 1; ctx.sound(name); }
    },
    // Soul Harvest: removes this boss's own minions within r; returns how many.
    drain(e, r) {
      let n = 0;
      for (const o of list) {
        if (!o.alive || o === e || o.type.boss) continue;
        if (Math.hypot(o.x - e.x, o.z - e.z) > r) continue;
        addShock(o.x, o.z, 1.6, 0.35, 0, { color: 0x4af8ff });
        kill(o); n += 1;
      }
      return n;
    },
    // Drag living creatures (not bosses) within r toward the boss by up to `speed` m/s for dt seconds.
    pull(e, r, speed, dt) {
      for (const o of list) {
        if (!o.alive || o === e || o.type.boss || o.entrance > 0) continue;
        const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz);
        if (d > r || d < e.radius + o.radius + 0.4) continue;
        const k = Math.min(d - e.radius - o.radius, speed * dt * (1.4 - d / r)) / d;
        o.x += dx * k; o.z += dz * k;
      }
    },
    phaseFx(e, phase, ctx) {
      const col = e.type.color ?? 0xffd060;
      addShock(e.x, e.z, 7 * e.s.area, 0.6, 0, { color: col });
      addShock(e.x, e.z, 11 * e.s.area, 0.9, 0, { color: col });
      const b = e.built;
      if (b) {
        if (b.aura) {
          b.aura.material.color.setHex(phase === 1 ? 0xff7a2a : 0xffffff);
          b.aura.scale.multiplyScalar(1.18);
        }
        for (const m of b.glows) m.emissiveIntensity *= 1.25;
      }
      if (ctx && ctx.sound) ctx.sound(e.type.boss ? 'phase' : 'roar');
      soundBudget = 0;
    },
  };

  // ---- creature abilities (data comes from each creature's `abilities` list) ----
  const ABILITIES = {
    teleport(e, a, ctx, dist) {
      if (dist < (a.min ?? 3) || dist > (a.max ?? 14)) return false;
      const ox = e.x, oz = e.z, col = a.color ?? 0x9b6cff;
      e.specialUntil = performance.now() + 550;   // plays the model's Special (vanish) clip
      blink(e, ctx, a.landMin ?? 2.6, a.landMax ?? 5);
      addShock(ox, oz, 1.8, 0.3, 0, { color: col });
      addShock(e.x, e.z, 1.8, 0.3, 0, { color: col });
      if (a.boom) {
        const R = a.boom * (e.s.aoeMul || 1), D = Math.max(1, Math.round(e.dmg * 0.5));
        addWarn(ox, oz, R, 0.45, D, { color: col });
        addWarn(e.x, e.z, R * 0.85, 0.6, D, { color: col });
      }
      H.sound(ctx, 'cast');
      return false;
    },
    dash(e, a, ctx, dist, nx, nz, spd) {
      if (dist < (a.min ?? 3)) return false;
      e.state = 'dash'; e.t = 0;
      e.dashSpd = spd * (a.mult ?? 2.1);
      e.dashDur = a.dur ?? 0.35;
      e.sx = nx; e.sz = nz;
      e.dashDmg = !!a.dmg; e.dashHit = false;
      return true;
    },
    summon(e, a, ctx) {
      const extra = Math.max(0, (e.s.summonMul || 1) - 1);
      const cap = (a.cap ?? 4) + Math.floor(extra * 3);
      if (countSummons(e) >= cap) return false;
      const count = Math.max(1, (a.count ?? 1) + Math.floor(extra * 2));
      const made = summon(e, ctx, a.of, count, { hpMul: e.s.summonMul });
      if (!made) return false;
      addShock(e.x, e.z, 2.6, 0.45, 0, { color: a.color ?? 0x9b6cff });
      H.sound(ctx, 'cast');
      e.state = 'cast'; e.t = 0; e.castDur = 0.5;
      return true;
    },
    cloud(e, a, ctx, dist) {
      if (dist > 12) return false;
      const R = a.radius * (e.s.aoeMul || 1);
      addZone(e.x, e.z, R, a.life, { color: a.color ?? 0xb8f03a, tick: a.tick ?? 0.5, status: 'poison', statusT: a.poisonT ?? 3 });
      addShock(e.x, e.z, R, 0.5, 0, { color: a.color ?? 0xb8f03a });
      H.sound(ctx, 'cast');
      e.state = 'cast'; e.t = 0; e.castDur = 0.5;
      return true;
    },
    shield(e, a) {
      if (e.shieldT > 0) return false;
      if (e.hp > e.maxHp * (a.below ?? 1)) return false;
      H.shield(e, a.time, a.dr, a.color);
      addShock(e.x, e.z, e.radius + 1.6, 0.4, 0, { color: a.color });
      e.state = 'cast'; e.t = 0; e.castDur = 0.45;
      return true;
    },
    phase(e, a, ctx, dist) {
      if (dist > 13 || e.phasingT > 0) return false;
      e.phasingT = a.time;
      addShock(e.x, e.z, 2.4, 0.4, 0, { color: a.color ?? 0x4cffc0 });
      e.state = 'cast'; e.t = 0; e.castDur = 0.4;
      return true;
    },
    invis(e, a, ctx, dist) {
      if (dist > 15 || e.invisT > 0) return false;
      e.invisT = a.time;
      addShock(e.x, e.z, 1.8, 0.35, 0, { color: 0x8a2cff });
      e.state = 'cast'; e.t = 0; e.castDur = 0.35;
      return true;
    },
    shockwave(e, a, ctx, dist) {
      if (dist > (a.range ?? 4)) return false;
      const R = a.radius * (e.s.aoeMul || 1);
      const D = Math.max(1, Math.round(e.dmg * (a.mult ?? 1)));
      addWarn(e.x, e.z, R, a.delay ?? 0.55, D, { color: a.color ?? 0xff5a3a });
      H.sound(ctx, 'boom');
      e.state = 'cast'; e.t = 0; e.castDur = a.delay ?? 0.55;
      return true;
    },
    burst(e, a, ctx) {
      const n = Math.min(10, (a.count ?? 5) + Math.floor(Math.max(0, (e.s.pcount || 1) - 1)));
      fireProj(e, ctx, n, 0, { color: a.color ?? 0x9fe8ff, emissive: 0x4fc8ff, speed: 8.5, life: 1.9, fullRing: true });
      addShock(e.x, e.z, 2.2, 0.35, 0, { color: a.color ?? 0x9fe8ff });
      H.sound(ctx, 'cast');
      e.state = 'cast'; e.t = 0; e.castDur = 0.45;
      return true;
    },
    lightning(e, a, ctx) {
      const n = Math.min(6, (a.count ?? 1) + Math.floor(Math.max(0, (e.s.pcount || 1) - 1)));
      const R = a.radius * (e.s.aoeMul || 1);
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = i === 0 ? 0 : Math.sqrt(Math.random()) * (a.spread ?? 2.5);
        const p = clampField(ctx, ctx.playerX + Math.cos(ang) * r, ctx.playerZ + Math.sin(ang) * r, 0.6);
        addWarn(p[0], p[1], R, (a.delay ?? 0.65) + i * 0.08, e.dmg, { color: a.color ?? 0xaee8ff });
      }
      H.sound(ctx, 'zap');
      e.state = 'cast'; e.t = 0; e.castDur = 0.5;
      return true;
    },
    lava(e, a, ctx, dist) {
      if (dist > 15) return false;
      const R = a.radius * (e.s.aoeMul || 1);
      const D = Math.max(1, Math.round(e.dmg * (a.mult ?? 1)));
      const p = clampField(ctx, ctx.playerX, ctx.playerZ, 1.2);
      addWarn(p[0], p[1], R, 0.55, 0, { color: a.color ?? 0xff7a2a });
      addZone(p[0], p[1], R, a.life ?? 5, { color: a.color ?? 0xff7a2a, tick: a.tick ?? 0.7, dmg: D });
      H.sound(ctx, 'fire');
      e.state = 'cast'; e.t = 0; e.castDur = 0.55;
      return true;
    },
    mortar(e, a, ctx, dist) {
      if (dist > 17) return false;
      const n = Math.min(6, (a.count ?? 2) + Math.floor(Math.max(0, (e.s.pcount || 1) - 1)));
      const R = a.radius * (e.s.aoeMul || 1);
      const D = Math.max(1, Math.round(e.dmg * (a.mult ?? 1)));
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = i === 0 ? 0 : Math.sqrt(Math.random()) * (a.spread ?? 2.5);
        const p = clampField(ctx, ctx.playerX + Math.cos(ang) * r, ctx.playerZ + Math.sin(ang) * r, 1);
        addWarn(p[0], p[1], R, a.delay ?? 0.95, D, { color: a.color ?? 0xffb24a });
      }
      H.sound(ctx, 'fire');
      e.state = 'cast'; e.t = 0; e.castDur = 0.5;
      return true;
    },
    gravity(e, a, ctx, dist) {
      if (dist > 15) return false;
      const R = a.radius * (e.s.aoeMul || 1);
      addZone(e.x, e.z, R, a.life ?? 2.4, { color: a.color ?? 0x9a5cff, pull: a.pull ?? 2.6 });
      addWarn(e.x, e.z, R * 0.5, 0.7, Math.max(1, Math.round(e.dmg * (a.mult ?? 0.5))), { color: a.color ?? 0x9a5cff });
      H.sound(ctx, 'cast');
      e.state = 'cast'; e.t = 0; e.castDur = 0.5;
      return true;
    },
  };

  function pickSlot(wantType) {
    let pick = null, n = 0;
    for (const it of list) {
      if (it.alive) continue;
      if (wantType && it.typeId !== wantType) continue;
      n += 1;
      if (Math.random() * n < 1) pick = it;
    }
    return pick;
  }

  // opts: wave (number, unlimited), hpMul, speedMul, summoner (the enemy that summoned it)
  function spawn(x, z, wantType = null, opts = {}) {
    const id = wantType || randomType();
    const t = TYPES[id];
    if (!t) return null;
    const e = pickSlot(id);
    if (!e) return null;
    // Swap the built-in model for the Blender one once it has loaded.
    if (e.built && e.built.fallback && modelReady(id)) { scene.remove(e.group); e.built = null; }
    dropCorpse(e);
    ensureBuilt(e);
    const s = scaleStats(t, opts.wave ?? 1, opts);
    e.s = s;
    e.alive = true;
    e.x = x; e.z = z;
    e.vx = 0; e.vz = 0; e.flash = 0;
    e.hp = s.hp; e.maxHp = s.maxHp; e.dmg = s.dmg; e.speed = s.speed; e.points = s.points;
    e.radius = t.radius;
    e.state = 'chase'; e.t = 0; e.hitDone = false; e.sx = 0; e.sz = 1; e.comboN = 0;
    e.shield = s.armor || 0; e.shieldT = 0; e.shieldColor = 0x9ad0ff;
    e.invuln = 0; e.phasingT = 0; e.invisT = 0;
    // Weapon status effects: burning damage over time and frost/time slow.
    e.burnT = 0; e.burnDps = 0; e.burnTick = 0; e.slowT = 0; e.slowMul = 1;
    e.entrance = t.boss ? 2.0 : 0; e.entranceMax = 2.0;
    e.dying = false; e.hitAnimT = 0; e.lastX = x; e.lastZ = z;
    e.sizeScale = s.size; e.summoner = opts.summoner ?? null;
    e.dashSpd = 0; e.dashDur = 0; e.dashDmg = false; e.dashHit = false;
    e.recoverDur = t.recover ?? 0.5;
    e.cds = (t.abilities || []).map((a) => ({ def: a, t: Math.max(0.1, (a.first ?? a.cd) * s.cdMul) }));
    e.ai = t.boss ? createBossState(e) : null;
    e.yaw = Math.atan2(-x, -z);
    applyEvo(e, s.evoStep);
    e.group.position.set(e.x, 0, e.z);
    e.group.rotation.set(0, e.yaw, 0);
    e.group.scale.setScalar(e.sizeScale);
    e.group.visible = true;
    for (const m of e.flashMats) { m.emissiveIntensity = 0; m.opacity = 1; m.transparent = false; }
    if (e.built.aura) { e.built.aura.material.color.setHex(e.auraColor); e.built.aura.material.opacity = t.boss ? 0.45 : 0.3; }
    for (let k = 0; k < e.arms.length; k++) e.arms[k].rotation.x = e.armBase[k];
    if (e.orbMat) e.orbMat.opacity = 0;
    if (e.bar) {
      e.bar.position.set(x, t.barY ?? 2, z);
      e.bar.visible = true;
      e.warn.visible = false;
      setBar(e);
    }
    if (t.boss) {
      const col = t.color ?? 0xff3b3b;
      addShock(x, z, 7 * s.area, 0.8, 0, { color: col });
      addShock(x, z, 11 * s.area, 1.2, 0, { color: col });
    }
    return e;
  }

  // Returns true if this hit killed the enemy. A hit also cancels a wind-up and
  // staggers regular creatures for a moment. Bosses do not get staggered.
  function hit(e, dmg, kickX, kickZ) {
    if (!e.alive || e.entrance > 0) return false;
    const t = e.type;
    let d = dmg;
    if (e.shield > 0) d *= 1 - e.shield;
    if (e.phasingT > 0) d *= 0.5;
    e.hp -= d;
    e.flash = 0.16;
    const m = t.mass || 1;
    e.vx += kickX / m;
    e.vz += kickZ / m;
    if (!t.boss && (e.state === 'windup' || e.state === 'strike')) {
      e.state = 'recover';
      e.t = (t.recover ?? 0.6) * 0.5;
      if (e.warn) e.warn.visible = false;
      if (e.orbMat) e.orbMat.opacity = 0;
    }
    if (t.boss && e.built && e.built.anim && !(e.ai && e.ai.act) && Math.random() < 0.25) e.hitAnimT = 0.35;
    else if (!t.boss && e.built && e.built.anim) e.hitAnimT = 0.3;
    setBar(e);
    if (e.hp <= 0) { kill(e); return true; }
    return false;
  }

  // Animated models play their death clip, then sink into the ground and vanish.
  const corpses = [];
  function dropCorpse(e) {
    const i = corpses.findIndex((c) => c.e === e);
    if (i >= 0) corpses.splice(i, 1);
  }
  function updateCorpses(dt) {
    for (let i = corpses.length - 1; i >= 0; i--) {
      const c = corpses[i], e = c.e;
      c.t += dt;
      e.built.animate(e, dt);
      const boss = !!e.type.boss;
      const sink = Math.max(0, c.t - (boss ? 2.4 : 1.0));
      e.group.position.y = c.y - sink * (boss ? 1.6 : 2.2);
      if (boss && c.t > 1.0 && c.t < 1.1 && !c.dust) { c.dust = true; addShock(e.x, e.z, 6 * (e.s?.area || 1), 0.7, 0, { color: e.type.color ?? 0xff3a2a }); }
      if (c.t > (boss ? 3.6 : 1.7)) { e.group.visible = false; e.dying = false; corpses.splice(i, 1); }
    }
  }

  function kill(e) {
    e.alive = false;
    if (e.group && e.built && e.built.anim) {
      e.dying = true;
      if (e.bar) e.bar.visible = false;
      e.flash = 0;
      for (const m of e.flashMats) m.emissiveIntensity = 0;
      corpses.push({ e, t: 0, y: e.group.position.y });
    } else if (e.group) e.group.visible = false;
    if (e.bar) e.bar.visible = false;
    if (e.warn) e.warn.visible = false;
    e.entrance = 0; e.shieldT = 0; e.phasingT = 0; e.invisT = 0;
    e.summoner = null;
  }

  // Flame Imp: bursts on its own and is removed from the field.
  function explode(e, ctx) {
    const t = e.type;
    const R = (t.explodeR ?? 2.5) * (e.s.aoeMul || 1);
    addWarn(e.x, e.z, R, 0.04, e.dmg, { color: 0xff8a2a });
    addShock(e.x, e.z, R * 1.35, 0.45, 0, { color: 0xffb040 });
    H.sound(ctx, 'boom');
    const x = e.x, z = e.z;
    kill(e);
    if (ctx.onKill) ctx.onKill(e, x, z, 0xff8a2a);
  }

  function update(dt, elapsed, ctx) {
    soundBudget = 2;
    // Keep the flow field pointed at the player.
    if (ctx.active && ctx.obstacles && ctx.obstacles.length) {
      if (!nav || nav.obstacles !== ctx.obstacles || nav.radius !== ctx.fieldRadius) nav = makeNav(ctx.obstacles, ctx.fieldRadius);
      nav.update(ctx.playerX, ctx.playerZ);
    }
    updateCorpses(dt);
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive) continue;
      if (!e.built) ensureBuilt(e);
      const t = e.type;
      const s = e.s;
      if (e.shieldT > 0) {
        e.shieldT -= dt;
        if (e.shieldT <= 0) { e.shieldT = 0; e.shield = s.armor || 0; }
      }
      if (e.invuln > 0) e.invuln = Math.max(0, e.invuln - dt);
      if (e.phasingT > 0) e.phasingT = Math.max(0, e.phasingT - dt);
      if (e.invisT > 0) e.invisT = Math.max(0, e.invisT - dt);
      // Frost / time slow (set by frost shots, Chrono Shift and Frost Nova).
      if (e.slowT > 0) {
        e.slowT = Math.max(0, e.slowT - dt);
        if (e.slowT <= 0) e.slowMul = 1;
      }
      const drag = Math.exp(-7 * dt);
      e.vx *= drag; e.vz *= drag;
      let hop = 0;
      const dx = ctx.playerX - e.x, dz = ctx.playerZ - e.z;
      const dist = Math.hypot(dx, dz) || 1e-4;
      const nx = dx / dist, nz = dz / dist;

      // Boss arrival: drop from the sky, grow to full size, cannot be hurt yet.
      if (e.entrance > 0) {
        e.entrance = Math.max(0, e.entrance - dt);
        const k = 1 - e.entrance / e.entranceMax;
        if (e.built.entranceStyle === 'emerge') {
          // Claws its way up out of the ground: the clip raises the body, the ground cracks and shakes.
          e.group.position.set(e.x, heightAt(e.x, e.z), e.z);
          e.built.animate(e, dt);
          e.emergeT = (e.emergeT || 0) + dt;
          if (e.emergeT > 0.28) {
            e.emergeT = 0;
            addShock(e.x + (Math.random() - 0.5) * 2, e.z + (Math.random() - 0.5) * 2, 3.5 + 4 * k, 0.5, 0, { color: e.typeId === 'devourer' ? 0x5a2a1a : (t.color ?? 0xffffff) });
            if (ctx.trauma) ctx.trauma(0.12);
          }
        } else e.group.position.set(e.x, heightAt(e.x, e.z) + (1 - k) * (1 - k) * 10, e.z);
        e.group.scale.setScalar(e.sizeScale);
        let dy = Math.atan2(dx, dz) - e.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        e.yaw += dy * (1 - Math.exp(-4 * dt));
        e.group.rotation.y = e.yaw;
        continue;
      }

      const charging = !!(e.ai && e.ai.charge && e.ai.charge.t > 0);
      let mx = 0, mz = 0;

      if (t.boss) {
        if (ctx.active) updateBoss(e, dt, elapsed, ctx, H);
        else { e.x += e.vx * dt; e.z += e.vz * dt; }
      } else if (ctx.active) {
        // Keep apart from the other enemies.
        let sx = 0, sz = 0;
        for (let j = 0; j < list.length; j++) {
          if (j === i) continue;
          const o = list[j];
          if (!o.alive || o.entrance > 0) continue;
          const ox = e.x - o.x, oz = e.z - o.z;
          const od = Math.hypot(ox, oz);
          const min = e.radius + o.radius;
          if (od < min && od > 1e-4) { const f = (min - od) * 6 / od; sx += ox * f; sz += oz * f; }
        }
        // Crater ground is rough and hot: enemies inside move slower.
        const slow = ctx.slowAt ? ctx.slowAt(e.x, e.z) : 1;
        // Frost / time slow: e.slowT counts down above, e.slowMul is the speed factor.
        const chill = e.slowT > 0 ? Math.min(1, e.slowMul ?? 1) : 1;
        const spd = e.speed * slow * chill * (e.phasingT > 0 ? 1.5 : 1);

        // Slow regeneration (Crystal Devourer).
        if (s.regenRate > 0 && e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * s.regenRate * dt);
          setBar(e);
        }

        // Abilities run when the creature is free to act.
        if ((e.state === 'chase' || e.state === 'recover') && e.cds.length) {
          for (let k = 0; k < e.cds.length; k++) {
            const c = e.cds[k];
            c.t -= dt;
            if (c.t > 0) continue;
            const a = c.def;
            if (a.when && !a.when(e, dist, ctx)) { c.t = 0.4; continue; }
            const started = ABILITIES[a.id] ? ABILITIES[a.id](e, a, ctx, dist, nx, nz, spd) : false;
            c.t = a.cd * s.cdMul;
            if (started) break;
          }
        }

        if (e.state === 'chase') {
          if (t.kind === 'exploder') {
            // Flame Imp rushes in and bursts when close.
            const gap = t.radius + 1.3;
            if (dist > gap) { mx = nx * spd; mz = nz * spd; }
            if (dist <= t.radius + 1.9) { e.state = 'windup'; e.t = 0; }
          } else if (t.ranged) {
            // Ranged creatures keep their distance.
            if (dist > t.keepMax) { mx = nx * spd; mz = nz * spd; }
            else if (dist < t.keepMin) { mx = -nx * spd * 0.85; mz = -nz * spd * 0.85; }
            if (dist >= t.keepMin - 0.4 && dist <= t.shootRange * s.rangeMul) { e.state = 'windup'; e.t = 0; }
          } else {
            const gap = t.radius + 0.5;
            if (dist > gap) { mx = nx * spd; mz = nz * spd; }
            if (dist <= t.radius + t.reach * s.rangeMul) { e.state = 'windup'; e.t = 0; }
          }
          // Go around any house, tree or rock that blocks the way (phasing creatures pass through).
          if ((mx !== 0 || mz !== 0) && !(t.ranged && dist < t.keepMin) && e.phasingT <= 0) {
            if (nav && !lineClear(e.x, e.z, ctx.playerX, ctx.playerZ, e.radius + 0.3, ctx.obstacles)) {
              const gd = nav.dir(e.x, e.z);
              if (gd) { const sp = Math.hypot(mx, mz); mx = gd[0] * sp; mz = gd[1] * sp; }
            }
          }
        } else if (e.state === 'dash') {
          e.t += dt;
          mx = e.sx * e.dashSpd; mz = e.sz * e.dashSpd;
          if (e.dashDmg && !e.dashHit && dist < e.radius + 0.85) {
            e.dashHit = true;
            ctx.onAttack(e.dmg, e.sx, e.sz);
          }
          if (e.t >= e.dashDur) { e.state = 'chase'; e.t = 0; }
        } else if (e.state === 'cast') {
          e.t += dt;
          if (e.t >= e.castDur) { e.state = 'recover'; e.t = 0; }
        } else if (e.state === 'windup') {
          e.t += dt;
          if (e.t >= t.windup) {
            if (t.kind === 'exploder') {
              explode(e, ctx);
              continue;
            } else if (t.ranged) {
              const p = t.proj || {};
              fireProj(e, ctx, s.pcount, p.spread ?? 0.2, { ...p, dmgMul: p.dmgMul ?? 1 });
              e.state = 'recover'; e.t = 0;
            } else {
              e.state = 'strike'; e.t = 0; e.hitDone = false; e.sx = nx; e.sz = nz;
            }
          }
        } else if (e.state === 'strike') {
          e.t += dt;
          const gap = t.radius + 0.45;
          if (dist > gap) { mx = e.sx * t.lunge; mz = e.sz * t.lunge; }
          if (!e.hitDone && e.t >= t.strike * 0.35) {
            e.hitDone = true;
            const ang = Math.atan2(dx, dz);
            let diff = ang - Math.atan2(e.sx, e.sz);
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            const reach = t.radius + t.reach * s.rangeMul + 0.25;
            if (dist <= reach && Math.abs(diff) < 1.1 && ctx.playerY < 1.05) {
              ctx.onAttack(e.dmg, e.sx, e.sz);
              if (s.healAmount > 0) { e.hp = Math.min(e.maxHp, e.hp + s.healAmount); setBar(e); }
            }
          }
          if (e.t >= t.strike) {
            const combo = t.combo ? Math.min(5, t.combo.count + Math.floor(0.08 * s.wave)) : 1;
            if (e.comboN + 1 < combo) { e.comboN += 1; e.state = 'windup'; e.t = 0; }
            else { e.comboN = 0; e.state = 'recover'; e.t = 0; }
          }
        } else if (e.state === 'recover') {
          e.t += dt;
          if (e.t >= (t.recover ?? 0.6) * s.cdMul) { e.state = 'chase'; e.t = 0; }
        }

        e.x += (mx + sx + e.vx) * dt;
        e.z += (mz + sz + e.vz) * dt;

        // Face the player while fighting.
        const target = Math.atan2(dx, dz);
        let diffY = target - e.yaw;
        diffY = Math.atan2(Math.sin(diffY), Math.cos(diffY));
        const turn = (e.state === 'windup' || e.state === 'dash' || e.state === 'cast') ? 14 : 8;
        e.yaw += diffY * (1 - Math.exp(-turn * dt));

        // Hop, shiver while winding up, small pounce on the strike or dash.
        if (e.state === 'windup') hop = 0.02 + Math.sin(elapsed * 30 + e.phase) * 0.025;
        else if (e.state === 'strike') hop = 0.12;
        else if (e.state === 'dash') hop = 0.16;
        else hop = Math.abs(Math.sin(elapsed * 9 + e.phase)) * ((mx !== 0 || mz !== 0) ? (t.hop ?? 0.06) : 0.035);
      } else {
        e.x += e.vx * dt;
        e.z += e.vz * dt;
      }

      // Stay inside the play ring and out of obstacles (charging bosses smash through).
      const r = Math.hypot(e.x, e.z);
      const limit = ctx.fieldRadius - e.radius;
      if (r > limit) { e.x *= limit / r; e.z *= limit / r; }
      if (!charging && e.phasingT <= 0) {
        for (const o of ctx.obstacles) {
          const ox = e.x - o.x, oz = e.z - o.z;
          const od = Math.hypot(ox, oz);
          const min = o.r + e.radius;
          if (od < min && od > 1e-4) { e.x = o.x + (ox / od) * min; e.z = o.z + (oz / od) * min; }
        }
      }

      // ---- shared visuals ----
      const b0 = e.built;
      if (e.flash > 0) {
        e.flash = Math.max(0, e.flash - dt);
        const f = 1.6 * (e.flash / 0.16);
        for (const m of e.flashMats) m.emissiveIntensity = f;
      }
      const wob = e.state === 'chase' ? Math.sin(elapsed * 7 + e.phase) * 0.22 : 0;
      for (let k = 0; k < e.arms.length; k++) {
        const base = e.armBase[k] + wob * (k === 0 ? 1 : -1);
        let rx = base;
        if (e.state === 'windup' || e.state === 'cast') {
          const wdur = Math.max(0.05, (e.state === 'cast' ? e.castDur : (t.windup ?? 0.5)) * 0.55);
          const up = Math.min(1, e.t / wdur);
          rx = base + (e.raiseX[k] - base) * (up * up * (3 - 2 * up));
        } else if (e.state === 'strike') {
          const sdur = Math.max(0.05, (t.strike || 0.16) * 0.7);
          const sp = Math.min(1, e.t / sdur);
          rx = e.raiseX[k] + (e.strikeX[k] - e.raiseX[k]) * sp;
        } else if (e.state === 'recover') {
          const rbase = t.boss ? (e.recoverDur ?? 0.5) : (t.recover ?? 0.6);
          const down = 1 - Math.min(1, e.t / Math.max(0.05, rbase * 0.45));
          rx = base + (e.raiseX[k] - base) * down;
        }
        e.arms[k].rotation.x = rx;
      }
      if (b0 && b0.animate) {
        e.group.rotation.x = 0; e.group.rotation.z = 0;
        if (e.hitAnimT > 0) e.hitAnimT -= dt;
        b0.animate(e, dt);
        e.lastX = e.x; e.lastZ = e.z;
      } else {
        const leanTarget = (e.state === 'windup' || e.state === 'cast') ? -0.16 : e.state === 'strike' ? 0.3 : e.state === 'dash' ? 0.45 : 0;
        e.group.rotation.x += (leanTarget - e.group.rotation.x) * (1 - Math.exp(-14 * dt));
        e.group.rotation.z = e.state === 'chase' ? Math.sin(elapsed * 7 + e.phase) * 0.05 : 0;
      }
      const pulse = (e.state === 'windup' && !t.boss) ? 1 + 0.05 * Math.sin(e.t * 26) : 1;
      e.group.scale.setScalar(e.sizeScale * pulse);

      // Aim orb for ranged creatures.
      if (e.orbMat) {
        const aiming = e.state === 'windup';
        e.orbMat.opacity = aiming ? 0.55 + 0.35 * Math.sin(e.t * 24) : 0;
      }

      // Aura: evolution glow, shield bubble, phasing shimmer and invisibility fade.
      const b = e.built;
      if (b && b.aura) {
        const aura = b.aura;
        if (e.shield > 0.05) {
          aura.visible = true;
          aura.material.color.setHex(e.shieldColor);
          aura.material.opacity = 0.55 + 0.25 * Math.sin(elapsed * 9 + e.phase);
        } else {
          if (aura.material.color.getHex() !== e.auraColor) aura.material.color.setHex(e.auraColor);
          if (s.evoStep >= 1 || t.boss) {
            aura.visible = true;
            aura.material.opacity = t.boss ? 0.42 + 0.1 * Math.sin(elapsed * 2.2 + e.phase) : Math.min(0.8, 0.22 + 0.05 * s.evoStep);
          }
        }
      }
      if (b && b.spin) b.spin.rotation.y = elapsed * (b.spinSpeed || 0.8) * ((e.state === 'windup' || e.state === 'cast') ? 2.2 : 1);

      let alpha = 1;
      if (e.phasingT > 0) alpha = 0.55;
      if (e.invisT > 0) alpha = 0.22 + 0.1 * Math.sin(elapsed * 16);
      for (const m of e.flashMats) {
        if (alpha < 1) { m.transparent = true; m.opacity = alpha; }
        else if (m.opacity !== 1) { m.opacity = 1; m.transparent = false; }
      }

      const gy = heightAt(e.x, e.z); // enemies follow the ground over the hills
      const baseY = t.hover ? t.hover + Math.sin(elapsed * 1.6 + e.phase) * 0.28 : 0;
      e.group.position.set(e.x, gy + hop + baseY, e.z);
      e.group.rotation.y = e.yaw;

      // Health bar and red "!" warning (regular creatures only; bosses use the HUD bar).
      if (e.bar) {
        e.bar.position.set(e.x, gy + (t.barY ?? 2) + hop, e.z);
        // Anchor the fill at the screen-left edge of the bar (the bar sprite turns toward the camera).
        if (ctx.camRight) e.fill.position.set(-ctx.camRight.x * FILL_W * 0.5, 0, -ctx.camRight.z * FILL_W * 0.5);
        const warning = e.state === 'windup';
        e.warn.visible = warning;
        if (warning) {
          e.warn.position.set(e.x, gy + (t.barY ?? 2) + 0.62 + hop, e.z);
          const sc = 0.58 + 0.08 * Math.sin(e.t * 26);
          e.warn.scale.set(sc, sc, 1);
        }
      }
    }

    // Projectiles: fly straight, vanish on the player, an obstacle, the field edge or after a short time.
    if (ctx.active) {
      for (const p of projs) {
        if (!p.active) continue;
        p.age += dt;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.group.position.set(p.x, heightAt(p.x, p.z) + 1.05 + Math.sin(p.age * 14) * 0.04, p.z);
        p.dart.rotation.z += dt * 9;
        let dead = p.age >= p.life || Math.hypot(p.x, p.z) > ctx.fieldRadius;
        if (!dead) {
          for (const o of ctx.obstacles) {
            if (Math.hypot(p.x - o.x, p.z - o.z) < o.r) { dead = true; break; }
          }
        }
        const pdx = ctx.playerX - p.x, pdz = ctx.playerZ - p.z;
        const pd = Math.hypot(pdx, pdz) || 1e-4;
        if (!dead && ctx.playerY < 1.05 && pd < 0.62) {
          p.didHit = true;
          dead = true;
          if (p.status === 'slow' && ctx.applyStatus) ctx.applyStatus('slow', p.statusV || 0.5, p.statusT || 2);
          if (p.status === 'poison' && ctx.applyStatus) ctx.applyStatus('poison', p.statusV || 1, p.statusT || 3);
          ctx.onAttack(p.dmg, pdx / pd, pdz / pd);
          if (p.status === 'chain') {
            // Chain lightning: the bolt arcs on to nearby creatures.
            let arcs = 0;
            for (const o of list) {
              if (!o.alive || arcs >= 2) continue;
              if (Math.hypot(o.x - ctx.playerX, o.z - ctx.playerZ) < 4.2) {
                addShock(o.x, o.z, 1.2, 0.25, 0, { color: 0xbfeeff });
                arcs += 1;
              }
            }
          }
        }
        if (dead && p.explodeR > 0) {
          // Small frost burst: chills the player when the shard lands nearby.
          if (!p.didHit && ctx.playerY < 1.05 && pd <= p.explodeR && ctx.applyStatus) {
            ctx.applyStatus('slow', p.statusV || 0.5, p.statusT || 2);
          }
          addShock(p.x, p.z, p.explodeR, 0.3, 0, { color: p.haloMat.color.getHex() });
        }
        if (dead) {
          p.active = false;
          p.group.visible = false;
        }
      }
      updateHazards(dt, ctx);
    }
  }

  function clear() {
    for (const e of list) {
      e.alive = false;
      e.entrance = 0; e.summoner = null;
      if (e.group) { e.group.visible = false; e.group.position.y = 0; }
      if (e.bar) e.bar.visible = false;
      if (e.warn) e.warn.visible = false;
    }
    for (const p of projs) { p.active = false; p.group.visible = false; }
    for (const w of warns) { w.active = false; w.ring.visible = false; w.fill.visible = false; }
    for (const s of shocks) { s.active = false; s.mesh.visible = false; }
    for (const zn of zones) { zn.active = false; zn.disc.visible = false; zn.ring.visible = false; }
    if (corpses) corpses.length = 0;
  }

  function aliveCount() {
    let n = 0;
    for (const e of list) if (e.alive) n += 1;
    return n;
  }

  function bossAlive() {
    for (const e of list) if (e.alive && e.type.boss) return e;
    return null;
  }

  return {
    list, projs, TYPES, spawn, hit, update, clear, aliveCount, bossAlive,
    reachable: (x, z) => (nav ? nav.reachable(x, z) : true),
    hazards: { warns, shocks, zones }, scaleStats, evoStep, waveTable, randomType,
  };
}
