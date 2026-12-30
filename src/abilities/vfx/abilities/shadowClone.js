// SHADOW CLONE: black / dark purple / glowing violet.
// Hooded Blender wraiths rise out of swirling smoke pools, translucent with
// bright fresnel edges and glowing eyes, orbit the player trailing dark
// energy, slash nearby enemies with violet shadow cuts, and finally dissolve
// into black particles. Higher tiers add shadow blades and larger forms.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, posOf, where, ringPoint, energyMaterial, glowMaterial, voidMaterial, ease } from './_kit.js';

const S = stats('shadowClone');
const VIOLET = 0xa070ff, PURPLE = 0x4a1a9a, BLACK = 0x07020f, EYE = 0xf0d8ff;
const eyeGeo = new THREE.SphereGeometry(0.045, 8, 6);
// Clones are a persistent presence: each summon refreshes the live clones and
// only newly added ones play the rise-from-smoke entrance.
const ring = { clones: [], count: 0, player: null, groundAt: null };

export default {
  id: 'shadowClone',
  summon(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const count = Math.min(S.count(L), 24);
    // live until a little after the next summon would refresh them
    const life = d.duration ?? Math.max(2.5, S.cooldown(L) * 2 + 0.6);
    const scale = 1.0 * (1 + 0.12 * Math.min(ev.tier, 6)) * (ev.tier >= 5 ? 1.25 : 1);
    ring.clones = ring.clones.filter((c) => c.it.alive && c.it.killing < 0);
    if (ring.player !== player) { for (const c of ring.clones) c.it.kill(0.3); ring.clones = []; }
    ring.player = player;
    ring.groundAt = d.groundAt || null;
    ring.count = count;
    for (const c of ring.clones) { c.it.life = Math.max(c.it.life, c.it.t + life); c.scale = scale; c.ev = ev; }
    for (let i = ring.clones.length; i < count; i++) ring.clones.push(clone(fx, player, i, life, scale, ev));
    ring.clones.forEach((c, i) => { c.slot = i; });
  },
  /** Optional: host reports a clone hit at a position. */
  hit(fx, d) { shadowSlash(fx, posOf(d.pos), d.level ? fx.evo(d.level) : fx.evo(1), d.dir); },
};

function clone(fx, player, i, life, scale, ev) {
  const c = { slot: i, scale, ev, ang: null, it: null };
  const orbitR0 = 1.5 + 0.08 * ring.count;
  const a0 = (i / ring.count) * TAU + fx.time * 2.2;
  const p0 = posOf(player);
  const raw = ringPoint(p0, orbitR0, a0);
  // sit on the real floor height under the clone, not the world height zero
  const start = V(raw.x, ring.groundAt ? ring.groundAt(raw.x, raw.z) : p0.y, raw.z);
  // smoke pool it rises out of
  const poolMat = voidMaterial({ edge: VIOLET, opacity: 0.9 });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), poolMat);
  pool.renderOrder = 4;
  fx.object(pool, [poolMat], { pos: V(start.x, start.y + 0.04, start.z), life: 0.9, fadeIn: 0.1, fadeOut: 0.4, scaleFn: (k) => 0.8 * Math.sin(Math.PI * Math.min(1, k * 1.2)), onEnd: () => { pool.geometry.dispose(); poolMat.dispose(); } });
  fx.decal({ pos: start, radius: 1.1, style: DecalStyle.VORTEX, colA: VIOLET, colB: PURPLE, count: 3, inner: 0.3, life: 0.9, fadeIn: 0.05, fadeOut: 0.4, rotSpeed: 3 });
  fx.burst(14, () => ({ pos: ringPoint(start, rand(0.2, 0.7), rand(0, TAU), 0.1), center: start, swirl: 3, vel: V(0, rand(0.5, 1.5), 0), life: 0.9, size: 0.5, size1: 0.9,
    shape: Shape.SMOKE, color: C(PURPLE), color1: C(BLACK), alpha: 0.6 }), 'smoke');

  const mat = energyMaterial({ colA: VIOLET, colB: 0x1a0838, edge: EYE, fresnel: 1.2, noiseScale: 4, flow: 1.5, core: 0.5, opacity: 0.92, blending: THREE.NormalBlending });
  const rim = energyMaterial({ colA: EYE, colB: VIOLET, fresnel: 1.8, noiseScale: 3, flow: 2 });
  const g = new THREE.Group();
  const body = fx.assets.mesh('Wraith', mat, () => new THREE.ConeGeometry(0.4, 1.7, 10).translate(0, 0.85, 0));
  const glow = new THREE.Mesh(body.geometry, rim);
  glow.scale.setScalar(1.04);
  body.renderOrder = 9; glow.renderOrder = 10;
  const eyeMat = new THREE.MeshBasicMaterial({ color: EYE, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(eyeGeo, eyeMat); e.position.set(0.06 * s, 1.6, 0.14); g.add(e); }
  g.add(body, glow);
  const mats = [mat, rim, eyeMat];
  let blade = null, bladeMat = null;
  if (ev.tier >= 3) {
    bladeMat = glowMaterial({ color: VIOLET, color2: EYE, opacity: 0.9 });
    blade = fx.assets.mesh('Sword', bladeMat);
    blade.position.set(0.3, 1.0, 0.35); blade.rotation.set(-0.6, 0, 0.2); blade.scale.setScalar(0.8);
    g.add(blade); mats.push(bladeMat);
  }
  const head = new THREE.Object3D();
  let slashCd = rand(0.2, 0.5);
  const tr = fx.trail({ target: head, width: 0.55 * scale, life: 0.35, colA: VIOLET, colB: PURPLE, core: 0.1, alpha: 0.8 });
  const pp = new THREE.Vector3();
  c.ang = a0;
  c.it = fx.object(g, mats, {
    life, fadeIn: 0.25, fadeOut: 0.01,
    update: (k, dt, it) => {
      posOf(player, pp);
      scale = c.scale; ev = c.ev;
      const n = Math.max(1, ring.count), orbitR = 1.5 + 0.08 * n;
      // glide toward this clone's even slot on the shared rotating ring
      const target = (c.slot / n) * TAU + fx.time * 2.2;
      const da = ((target - c.ang) % TAU + TAU * 1.5) % TAU - TAU / 2;
      c.ang += 2.2 * dt + da * Math.min(1, dt * 3);
      const a = c.ang;
      const rise = ease.out(Math.min(1, it.t / 0.5));
      const ending = Math.max(0, (it.t - (it.life - 0.45)) / 0.45);
      const gx = pp.x + Math.cos(a) * orbitR, gz = pp.z + Math.sin(a) * orbitR;
      // keep the clone on the floor under it; it never sinks under the ground
      const gy = (ring.groundAt ? ring.groundAt(gx, gz) : pp.y) + 0.02;
      g.position.set(gx, gy, gz);
      g.rotation.y = -a;                               // face along the orbit
      g.scale.setScalar(scale * (0.9 + 0.1 * Math.sin(it.t * 5 + i)));
      mat.uniforms.uDissolve.value = Math.max(1 - rise, ending) * 0.95;
      rim.uniforms.uDissolve.value = mat.uniforms.uDissolve.value;
      eyeMat.opacity = 1 - ending;
      head.position.set(g.position.x, g.position.y + 1.0 * scale, g.position.z);
      if (Math.random() < 0.25 * fx.q) fx.emit({ pos: head.position.clone(), vel: V(rand(-0.3, 0.3), 0.3, rand(-0.3, 0.3)), center: pp.clone().setY(gy + 1), pull: 0.6, life: 0.8, size: 0.12, size1: 0.02, shape: Shape.EMBER, color: C(EYE), color1: C(PURPLE) });
      if (ev.tier >= 2 && Math.random() < 0.3 * fx.q) fx.smokePuff({ pos: V(g.position.x, gy + 0.2, g.position.z), vel: V(0, 0.4, 0), life: 0.8, size: 0.4 * scale, size1: 0.8 * scale, color: C(PURPLE), color1: C(BLACK), alpha: 0.4 });
      slashCd -= dt;
      if (slashCd <= 0 && rise >= 1 && ending === 0) {
        const foe = fx.enemiesNear(g.position, 1.1 * scale, 1)[0];
        if (foe) { shadowSlash(fx, posOf(foe), ev, V(-Math.sin(a), 0, Math.cos(a))); slashCd = 0.35; }
      }
    },
    onEnd: () => {
      tr.stop();
      mats.forEach((m) => m.dispose());
      fx.burst(26, () => ({ pos: V(g.position.x + rand(-0.3, 0.3), g.position.y + rand(0.2, 1.7) * scale, g.position.z + rand(-0.3, 0.3)), vel: V(rand(-1, 1), rand(0.5, 2), rand(-1, 1)), drag: 1.5,
        life: rand(0.5, 1), size: 0.14, size1: 0.03, shape: Shape.SHARD, color: C(0x1a0830), color1: C(BLACK), spin: rand(-6, 6) }), 'smoke');
      ring.clones = ring.clones.filter((x) => x !== c);
      fx.burst(10, () => ({ pos: V(g.position.x, g.position.y + rand(0.4, 1.6) * scale, g.position.z), vel: V(rand(-1.5, 1.5), rand(0.5, 2), rand(-1.5, 1.5)), drag: 2, life: 0.5, size: 0.1, size1: 0.02, shape: Shape.EMBER, color: C(EYE), color1: C(VIOLET) }));
    },
  });
  return c;
}

function shadowSlash(fx, p, ev, dir = V(1, 0, 0)) {
  const h = V(p.x, 1.0, p.z);
  const side = V(-dir.z, 0, dir.x).normalize();
  // crescent cut: a short, curved bolt across the target
  const a = h.clone().addScaledVector(side, -0.9).add(V(0, 0.5, 0));
  const b = h.clone().addScaledVector(side, 0.9).add(V(0, -0.4, 0));
  fx.bolt(a, b, { colA: EYE, colB: VIOLET, width: 0.28, life: 0.16, jag: 0.05, depth: 4, flicker: 0.2, regen: 1 });
  fx.emit({ pos: h, life: 0.15, size: 1.0, size1: 1.6, shape: Shape.STAR, color: C(EYE), color1: C(VIOLET), fadeIn: 0 });
  fx.sparks(h, 8, { colA: EYE, colB: PURPLE, speed: 5, life: 0.3, size: 0.07 });
  fx.light({ pos: h, color: VIOLET, intensity: 10, distance: 4, life: 0.18 });
  if (ev.tier >= 4) fx.decal({ pos: p, radius: 1.0, style: DecalStyle.SHOCK, colA: VIOLET, colB: PURPLE, life: 0.3, fadeIn: 0, width: 0.07 });
}
