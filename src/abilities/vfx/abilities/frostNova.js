// FROST NOVA: ice blue / white / crystal cyan.
// A brilliant frozen core flashes, then a freezing wave races outward at the
// mechanic's 4 m/s: crystalline frost cracks spread over the ground, Blender
// ice crystals erupt from the floor as the front passes (one InstancedMesh per
// wave), mist and snow roll along the edge, frozen enemies get crystal coats.
// Ice formations then shatter. Higher tiers add floating ice and giant spires.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, where, ringPoint, ascensionBand, model, glowMaterial, ease } from './_kit.js';

const S = stats('frostNova');
const ICE = 0x9fe8ff, WHITE = 0xf2fdff, CYAN = 0x3fd0ff, DEEP = 0x1a5a9a;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

export default {
  id: 'frostNova',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const c = where(d); c.y += 0;
    const waves = Math.min(S.waves(L), 6);
    for (let w = 0; w < waves; w++) fx.after(w * 0.35, () => wave(fx, c, L, ev, w));
    core(fx, c, ev);
  },
};

function core(fx, c, ev) {
  const k = 1 + 0.12 * Math.min(ev.tier, 6);
  fx.light({ pos: V(c.x, 1.5, c.z), color: 0xbfefff, intensity: 50 * k, distance: 12 * k, life: 0.6, attack: 0.01 });
  fx.emit({ pos: V(c.x, 0.8, c.z), life: 0.3, size: 1.5 * k, size1: 4 * k, shape: Shape.STAR, color: C(WHITE), color1: C(CYAN), fadeIn: 0 });
  fx.volume({ geo: 'sphere', pos: V(c.x, 0.7, c.z), colA: WHITE, colB: CYAN, fresnel: 1.5, noiseScale: 4, core: 0.6, life: 0.7, fadeIn: 0, fadeOut: 0.4, scaleFn: (q) => 0.6 * k * ease.outBack(Math.min(1, q * 3)) });
  const mat = glowMaterial({ color: ICE, color2: WHITE, opacity: 0.9 });
  model(fx, 'Cluster', mat, { pos: V(c.x, 0, c.z), life: 1.2, fadeIn: 0.05, fadeOut: 0.4, scaleFn: (q) => 1.4 * k * ease.outBack(Math.min(1, q * 4)), spin: 0.8 });
  fx.screen({ tint: ICE, tintAmt: 0.07, life: 0.4 });
}

function wave(fx, c, L, ev, w) {
  const R = S.radius(L), speed = 4, life = R / speed;
  const freeze = S.freezeDuration(L);
  const front = (k) => Math.min(1, k);
  fx.shockwave(c, R, { colA: w === 0 ? WHITE : CYAN, colB: ICE, life: life, width: 0.03, distort: 0.6, intensity: w === 0 ? 0.75 : 0.45 });
  // one frost sheet per cast; later waves re-light it with their shock fronts
  if (w === 0) fx.decal({ pos: c, y: 0.03, radius: R, style: DecalStyle.FROST, colA: WHITE, colB: CYAN, count: 12 + 2 * ev.tier, life: life + 1.6, fadeIn: 0, fadeOut: 1.2,
    progress: (k, it) => Math.min(1, it.t / life), intensity: 0.75 * Math.min(ev.intensity, 1.4) });
  if (w === 0) fx.decal({ pos: c, y: 0.04, radius: R * 0.5, style: DecalStyle.RUNES, colA: WHITE, colB: CYAN, count: 12, sides: 6, detail: ev.detail, life: life + 1, fadeIn: 0.1, fadeOut: 0.6, rotSpeed: 1.5, intensity: 0.7 });
  if (w === 0) ascensionBand(fx, ev, { pos: c, radius: R, life: life + 1.2 });

  // ice crystals erupt where the front passes: one instanced draw for the whole ring
  const nSpikes = Math.min(Math.round((10 + R * 4) * fx.q * (1 + 0.25 * ev.tier)), 160);
  const geo = fx.assets.geometry(ev.tier >= 3 ? 'Cluster' : 'Crystal1', () => new THREE.ConeGeometry(0.15, 1, 6).translate(0, 0.5, 0));
  const mat = glowMaterial({ color: ICE, color2: WHITE, opacity: 0.75, blending: THREE.NormalBlending });
  const spikes = new THREE.InstancedMesh(geo, mat, nSpikes);
  spikes.frustumCulled = false;
  spikes.renderOrder = 7;
  const data = [];
  for (let i = 0; i < nSpikes; i++) {
    const r = R * Math.sqrt(rand(0.04, 1));
    const a = rand(0, TAU);
    data.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, r, rot: rand(0, TAU), tilt: rand(-0.35, 0.35), s: rand(0.5, 1.2) * (1 + 0.1 * ev.tier), born: r / speed });
  }
  const hold = life + 0.9 + 0.1 * ev.tier;
  fx.object(spikes, [mat], {
    life: hold + 0.4, fadeIn: 0, fadeOut: 0.3,
    update: (k, dt, it) => {
      for (let i = 0; i < nSpikes; i++) {
        const s = data[i];
        const g = it.t < s.born ? 0 : ease.outBack(Math.min(1, (it.t - s.born) / 0.18));
        const shatter = it.t > hold ? Math.max(0, 1 - (it.t - hold) / 0.25) : 1;
        const sc = Math.max(0.001, g * shatter * s.s);
        _q.setFromEuler(new THREE.Euler(s.tilt, s.rot, s.tilt * 0.5));
        _m.compose(_p.set(s.x, 0, s.z), _q, _s.set(sc, sc, sc));
        spikes.setMatrixAt(i, _m);
        if (it.t >= s.born && it.t - dt < s.born && Math.random() < 0.6 * fx.q) {
          fx.smokePuff({ pos: V(s.x, 0.15, s.z), vel: V(rand(-0.4, 0.4), 0.3, rand(-0.4, 0.4)), life: 1, size: 0.5, size1: 1.2, color: C(0xd8f4ff), color1: C(0x8ab8d8), alpha: 0.28 });
        }
      }
      spikes.instanceMatrix.needsUpdate = true;
    },
    onEnd: () => {
      for (let i = 0; i < Math.min(nSpikes, 40); i++) {
        const s = data[i];
        fx.burst(3, () => ({ pos: V(s.x, rand(0.1, 0.8) * s.s, s.z), vel: V(rand(-2, 2), rand(1, 3), rand(-2, 2)), gravity: 9, life: rand(0.4, 0.8), size: 0.09, size1: 0.04, shape: Shape.SHARD, color: C(WHITE), color1: C(ICE), spin: rand(-8, 8) }));
      }
      mat.dispose();
      spikes.dispose();
    },
  });

  // snow + mist along the travelling front, freeze enemies it passes
  const frozen = new Set();
  let acc = 0;
  fx.task((t, dt) => {
    if (t > life) return false;
    const r = R * front(t / life);
    acc += dt;
    if (acc > 0.03) {
      acc = 0;
      fx.burst(4 * ev.density, () => {
        const a = rand(0, TAU);
        return { pos: ringPoint(c, r * rand(0.7, 1.0), a, rand(0.05, 0.4)), vel: V(Math.cos(a) * 1.5, rand(0.6, 1.4), Math.sin(a) * 1.5), drag: 1.5, life: rand(0.6, 1.1),
          size: rand(0.1, 0.2), size1: 0.04, shape: Shape.FLAKE, color: C(WHITE), color1: C(ICE), spin: rand(-3, 3) };
      });
      fx.smokePuff({ pos: ringPoint(c, r, rand(0, TAU), 0.15), vel: V(0, 0.2, 0), life: 1.1, size: 0.8, size1: 1.8, color: C(0xe6f8ff), color1: C(0x9ccbe6), alpha: 0.22 });
    }
    for (const e of fx.enemiesNear(c, r, 128)) {
      if (frozen.has(e)) continue;
      frozen.add(e);
      fx.setStatus(e, 'frozen', freeze);
      fx.burst(5, () => ({ pos: V(e.position.x, rand(0.3, 1.4), e.position.z), vel: V(rand(-1, 1), rand(0, 1), rand(-1, 1)), drag: 2, life: 0.4, size: 0.12, shape: Shape.STAR, color: C(WHITE), color1: C(CYAN) }));
    }
    return true;
  });

  // floating ice fragments and giant spires at higher tiers
  if (ev.tier >= 2) {
    fx.burst(20 * ev.density, () => ({ pos: ringPoint(c, R * rand(0.2, 0.9), rand(0, TAU), rand(0.2, 0.8)), vel: V(0, rand(0.4, 1.0), 0), center: c, swirl: rand(-1, 1), life: rand(1.2, 2),
      size: rand(0.12, 0.25), size1: 0.05, shape: Shape.SHARD, color: C(WHITE), color1: C(CYAN), spin: rand(-3, 3), turb: 0.2 }));
  }
  if (ev.tier >= 5 && w === 0) {
    for (let i = 0; i < 4 + Math.min(ev.ascension, 4); i++) {
      const a = (i / 4) * TAU + 0.4;
      const m = glowMaterial({ color: ICE, color2: WHITE, opacity: 0.85, blending: THREE.NormalBlending });
      const p = ringPoint(c, R * 0.7, a);
      model(fx, 'Cluster', m, { pos: p, life: life + 1.6, fadeIn: 0, fadeOut: 0.4, scaleFn: (q, it) => 3.5 * ease.outBack(Math.min(1, Math.max(0, it.t - R * 0.7 / speed) / 0.3)) + 0.001 });
      fx.after(R * 0.7 / speed, () => fx.shockwave(p, 3, { colA: WHITE, colB: ICE, life: 0.35, distort: 0.3 }));
    }
  }
}
