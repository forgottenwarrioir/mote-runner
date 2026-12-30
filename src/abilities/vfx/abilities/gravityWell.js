// GRAVITY WELL: dark blue / black / electric purple.
// A rotating gravitational field: concentric rings contract toward a dark
// centre, Blender debris orbits and tilts inward, energy streams slide along a
// spiral, the air above lenses inward and each damage pulse sends an inward
// shock. High tiers stack rings into a vertical gravity column and crown it
// with a small dark sphere.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, where, ringPoint, ascensionBand, model, glowMaterial, voidMaterial, inwardStream, ease } from './_kit.js';

const S = stats('gravityWell');
const BLUE = 0x2a4cff, PURPLE = 0x9a5cff, BLACK = 0x020210, ICE = 0xb8c8ff;

export default {
  id: 'gravityWell',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const R = S.radius(L), dur = S.duration(L), pulses = S.pulses(L);
    const c = where(d); c.y += 0;

    fx.decal({ pos: c, radius: R, style: DecalStyle.SPIRAL_RINGS, colA: PURPLE, colB: BLUE, count: 4 + Math.min(ev.tier, 5), inner: 0.18, life: dur, fadeIn: 0.25, fadeOut: 0.3, rotSpeed: 0.9, intensity: ev.intensity });
    fx.decal({ pos: c, y: 0.05, radius: R * 1.02, style: DecalStyle.RUNES, colA: ICE, colB: BLUE, count: 16, sides: 4, detail: ev.detail, life: dur, fadeIn: 0.3, fadeOut: 0.3, rotSpeed: 0.4, intensity: 0.6 });
    ascensionBand(fx, ev, { pos: c, radius: R, life: dur });
    const poolMat = voidMaterial({ edge: PURPLE, opacity: 0.95 });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), poolMat);
    pool.renderOrder = 4;
    fx.object(pool, [poolMat], { pos: V(c.x, 0.04, c.z), life: dur, fadeIn: 0.2, fadeOut: 0.3, scale: R * 0.32, onEnd: () => { pool.geometry.dispose(); poolMat.dispose(); } });
    fx.distort({ pos: V(c.x, 0.3, c.z), radius: R * 0.75, strength: 0.14 + 0.03 * Math.min(ev.tier, 6), kind: DistortKind.LENS, life: dur });
    fx.light({ pos: V(c.x, 1, c.z), color: PURPLE, intensity: 14, distance: R * 2.5, life: dur, attack: 0.3 });

    // cast: 8 embers pulled in
    inwardStream(fx, c, R, 8, { colA: ICE, colB: PURPLE, life: 0.7, swirl: 2, size: 0.15, shape: Shape.GLOW });

    // floating debris tilting toward the centre
    const nDebris = Math.min(4 + ev.tier * 2, 16);
    for (let i = 0; i < nDebris; i++) {
      const m = glowMaterial({ color: 0x0c0c30, color2: BLUE, opacity: 0.95, shimmer: 0.6, blending: THREE.NormalBlending });
      const a0 = rand(0, TAU), r0 = R * rand(0.4, 0.95), h = rand(0.25, 0.9), sz = rand(0.1, 0.22) * (1 + 0.1 * ev.tier);
      model(fx, 'Shard' + (i % 6), m, {
        life: dur, fadeIn: 0.3, fadeOut: 0.3, scale: sz,
        update: (k, dt, it) => {
          const r = r0 * (1 - 0.35 * k);
          const a = a0 + it.t * (0.6 + 1.2 / Math.max(r, 0.6));
          it.obj.position.set(c.x + Math.cos(a) * r, h + Math.sin(it.t * 1.5 + a0) * 0.1, c.z + Math.sin(a) * r);
          it.obj.lookAt(c.x, 0, c.z);                       // tilted toward the well
        },
      });
    }

    // contracting rings: spawn at the rim and fall inward on a loop
    const ringEvery = Math.max(0.18, 0.5 - 0.05 * ev.tier);
    let ringT = 0, acc = 0, pulseT = 0, pulsesDone = 0, statusT = 0;
    const pulseGap = dur / Math.max(1, pulses);
    fx.task((t, dt) => {
      if (t > dur) return false;
      ringT += dt; acc += dt; pulseT += dt; statusT += dt;
      if (ringT > ringEvery) {
        ringT = 0;
        const h = ev.tier >= 3 ? rand(0.05, 0.4 + 0.3 * ev.tier) : 0.08;
        fx.volume({ geo: 'torus', pos: V(c.x, h, c.z), colA: ICE, colB: PURPLE, fresnel: 0.5, noiseScale: 5, life: 1.2, fadeIn: 0.2, fadeOut: 0.3,
          quat: new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), scaleFn: (k) => R * (1 - ease.in(k) * 0.85) });
      }
      if (acc > 0.05) {
        acc = 0;
        inwardStream(fx, c, R, 2.5 * ev.density, { colA: ICE, colB: BLUE, life: 1.1, swirl: 1.8, size: 0.12, rise: 0.9 });
        if (ev.tier >= 3) fx.emit({ pos: ringPoint(c, R * 0.15, rand(0, TAU), 0.1), vel: V(0, rand(2, 4), 0), center: c, swirl: 3, life: 0.8, size: 0.2, size1: 0.03, shape: Shape.GLOW, color: C(PURPLE), color1: C(BLUE) });
      }
      if (pulseT >= pulseGap && pulsesDone < pulses) {
        pulseT = 0; pulsesDone++;
        fx.decal({ pos: c, y: 0.06, radius: R, style: DecalStyle.SHOCK, colA: ICE, colB: PURPLE, life: 0.45, fadeIn: 0, width: 0.05, progress: (k) => 1 - ease.out(k) });
        fx.distort({ pos: c, radius: R, strength: 0.4, kind: DistortKind.RIPPLE, life: 0.45, strengthFn: (k) => 1 - k });
      }
      if (statusT > 0.25) {
        statusT = 0;
        for (const e of fx.enemiesNear(c, R, 80)) fx.setStatus(e, 'pulled', 0.4, { center: c });
      }
      return true;
    }, () => {
      fx.shockwave(c, R * 0.8, { colA: ICE, colB: BLUE, life: 0.35, width: 0.04, distort: 0.4 });
    });

    // crown: a small dark sphere hanging over the well at high tiers
    if (ev.tier >= 5) {
      const coreMat = new THREE.MeshBasicMaterial({ color: BLACK });
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), coreMat);
      const glow = new THREE.Mesh(core.geometry, glowMaterial({ color: PURPLE, color2: ICE, opacity: 0.5 }));
      glow.scale.setScalar(1.15);
      g.add(core, glow);
      fx.object(g, [coreMat, glow.material], { pos: V(c.x, 2.2, c.z), life: dur, fadeIn: 0.3, fadeOut: 0.3, scaleFn: (k, it) => 0.4 * ease.outBack(Math.min(1, it.t / 0.5)), onEnd: () => { core.geometry.dispose(); coreMat.dispose(); glow.material.dispose(); } });
    }
  },
};
