// VOID RIFT: dark purple / black / violet dimensional tear.
// A black ground tear with an unstable swirling rim, dark smoke, orbiting
// Blender shards, lensing distortion, energy tethers to enemies in reach and
// a dramatic implosion + shockwave when it collapses.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, where, ringPoint, ascensionBand, model, glowMaterial, voidMaterial, inwardStream, ease } from './_kit.js';

const S = stats('voidRift');
const PURPLE = 0x9f6bff, VIOLET = 0x6a2bd8, LAV = 0xd8c4ff, DEEP = 0x1a0638;

export default {
  id: 'voidRift',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const R = S.radius(L), dur = S.duration(L);
    const c = where(d); c.y += 0;
    const scaleIn = (k, it) => it.data.r * ease.outBack(Math.min(1, it.t / 0.35)) * (it.t > dur - 0.25 ? Math.max(0, (dur - it.t) / 0.25) : 1);

    // opening tear: fractures race outward
    fx.decal({ pos: c, radius: R * 1.15, style: DecalStyle.CRACKS, colA: LAV, colB: VIOLET, life: dur, fadeIn: 0.05, fadeOut: 0.4, count: 7, detail: ev.detail,
      progress: (k, it) => Math.min(1, it.t / 0.3), intensity: 0.9 });
    // black heart of the rift (normal blend, it really darkens the ground)
    const coreMat = voidMaterial({ edge: PURPLE });
    const core = fx.object(new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), coreMat), [coreMat], {
      pos: V(c.x, 0.04, c.z), life: dur, fadeIn: 0.1, fadeOut: 0.15, data: { r: R * 0.62 }, scaleFn: scaleIn,
      onEnd: () => { core.obj.geometry.dispose(); coreMat.dispose(); },
    });
    core.obj.renderOrder = 4;
    // swirling unstable rim
    fx.decal({ pos: c, radius: R, style: DecalStyle.VORTEX, colA: LAV, colB: VIOLET, count: 3 + Math.min(ev.tier, 4), inner: 0.55, life: dur, fadeIn: 0.15, fadeOut: 0.25,
      rotSpeed: 1.2, data: { r: R }, scaleFn: scaleIn, intensity: ev.intensity });
    fx.decal({ pos: c, y: 0.05, radius: R * 1.02, style: DecalStyle.RUNES, colA: PURPLE, colB: DEEP, count: 14, sides: 5, detail: ev.detail, life: dur, fadeIn: 0.3, fadeOut: 0.3, rotSpeed: -0.5, intensity: 0.7 });
    if (ev.tier >= 2) fx.decal({ pos: c, y: 0.06, radius: R * 1.25, style: DecalStyle.RUNES, colA: LAV, colB: VIOLET, count: 20, sides: 7, detail: ev.detail, life: dur, fadeIn: 0.4, fadeOut: 0.3, rotSpeed: 0.35, intensity: 0.55 });
    ascensionBand(fx, ev, { pos: c, radius: R, life: dur });
    fx.distort({ pos: V(c.x, 0.2, c.z), radius: R * 0.9, strength: 0.18 + 0.05 * Math.min(ev.tier, 5), kind: DistortKind.LENS, life: dur, strengthFn: (k) => Math.min(1, k * dur / 0.3) * (k > 0.9 ? (1 - k) * 10 : 1) });
    fx.light({ pos: V(c.x, 1, c.z), color: PURPLE, intensity: 18, distance: R * 3, life: dur, attack: 0.3 });
    fx.shake(0.15);

    // rotating energy rings stacked above the tear (more layers at higher tiers)
    const rings = Math.min(ev.tier, 5);
    for (let i = 0; i < rings; i++) {
      const tilt = rand(-0.35, 0.35), h = 0.25 + i * 0.35, rr = R * (0.85 - i * 0.1);
      fx.volume({ geo: 'torus', pos: V(c.x, h, c.z), colA: LAV, colB: VIOLET, fresnel: 0.6, noiseScale: 4, life: dur, fadeIn: 0.3, fadeOut: 0.2,
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + tilt, 0, rand(-0.3, 0.3))), scale: rr, spin: (i % 2 ? 1 : -1) * (1.2 + i * 0.3) });
    }

    // floating debris: Blender shards orbiting, slowly falling into the tear
    const nShards = Math.min(3 + ev.tier * 2 + Math.floor(R / 3), 18);
    for (let i = 0; i < nShards; i++) {
      const mat = glowMaterial({ color: 0x2a0d5a, color2: PURPLE, opacity: 0.9, shimmer: 0.6 });
      const a0 = rand(0, TAU), r0 = R * rand(0.55, 1.0), h0 = rand(0.3, 1.2), sz = rand(0.12, 0.28) * (1 + 0.1 * ev.tier);
      const axis = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
      model(fx, 'Shard' + (i % 6), mat, {
        life: dur, fadeIn: 0.2, fadeOut: 0.2, scale: sz,
        update: (k, dt, it) => {
          const r = r0 * (1 - 0.6 * k * k);
          const a = a0 + it.t * (1.2 + 1.5 / Math.max(0.6, r));
          it.obj.position.set(c.x + Math.cos(a) * r, h0 + Math.sin(it.t * 2 + a0) * 0.15, c.z + Math.sin(a) * r);
          it.obj.rotateOnAxis(axis, dt * 2.5);
          it.obj.scale.setScalar(sz * (it.t > dur - 0.25 ? Math.max(0.01, (dur - it.t) / 0.25) : 1));
        },
      });
    }

    // living swirl: inward streams, dark smoke at the rim, tethers to enemies
    let acc = 0, tether = 0;
    fx.task((t, dt) => {
      if (t > dur - 0.25) return false;
      acc += dt; tether += dt;
      if (acc > 0.05) {
        acc = 0;
        inwardStream(fx, c, R * 1.1, 3 * ev.density, { colA: LAV, colB: VIOLET, life: 0.9, swirl: 2.8, size: 0.14 });
        fx.smokePuff({ pos: ringPoint(c, R * rand(0.75, 1.05), rand(0, TAU), rand(0.05, 0.3)), center: c, swirl: 1.6, pull: 0.7, life: 1.2,
          size: R * 0.25, size1: R * 0.12, color: C(DEEP), color1: C(0x05010c), alpha: 0.55 });
        if (ev.tier >= 3 && Math.random() < 0.4) fx.emit({ pos: V(c.x, 0.2, c.z), vel: V(rand(-0.3, 0.3), 2.5, rand(-0.3, 0.3)), life: 0.8, size: 0.25, size1: 0.02, shape: Shape.GLOW, color: C(LAV), color1: C(VIOLET) });
      }
      if (tether > 0.16) {
        tether = 0;
        const foes = fx.enemiesNear(c, R * 1.05, 4 + ev.tier);
        for (const e of foes) {
          fx.bolt(V(e.position.x, 0.6, e.position.z), V(c.x, 0.25, c.z), { colA: LAV, colB: VIOLET, width: 0.09, life: 0.16, jag: 0.06, depth: 4, flicker: 0.5 });
          fx.setStatus(e, 'pulled', 0.3, { center: c });
        }
        if (ev.tier >= 5) {
          const a = rand(0, TAU), b = a + rand(1, 2.5);
          fx.bolt(ringPoint(c, R * 0.6, a, 0.1), ringPoint(c, R * 0.6, b, 0.1), { colA: 0xffffff, colB: PURPLE, width: 0.12, life: 0.15, jag: 0.25, depth: 4 });
        }
      }
      return true;
    }, () => implode(fx, c, R, ev));
  },
};

function implode(fx, c, R, ev) {
  // inward rush, then a violet shockwave
  inwardStream(fx, c, R * 1.3, 40 * ev.density, { colA: 0xffffff, colB: PURPLE, life: 0.25, swirl: 5, size: 0.18, shape: Shape.GLOW });
  fx.after(0.22, () => {
    const big = 1 + 0.25 * Math.min(ev.tier, 6);
    fx.shockwave(V(c.x, 0, c.z), R * 1.6 * big, { colA: LAV, colB: VIOLET, life: 0.55, width: 0.06, distort: 0.9 });
    if (ev.tier >= 2) fx.after(0.08, () => fx.shockwave(V(c.x, 0, c.z), R * 1.1 * big, { colA: 0xffffff, colB: PURPLE, life: 0.45, width: 0.04, distort: 0.4 }));
    fx.light({ pos: V(c.x, 1, c.z), color: 0xb08aff, intensity: 45 * big, distance: R * 4, life: 0.4 });
    fx.burst(30 * ev.density, () => ({ pos: V(c.x, 0.3, c.z), vel: V(rand(-1, 1), rand(0.1, 0.8), rand(-1, 1)).normalize().multiplyScalar(rand(4, 10) * big), drag: 2.5,
      life: rand(0.35, 0.7), size: 0.14, size1: 0.02, stretch: 1.2, shape: Shape.SPARK, color: C(0xffffff), color1: C(VIOLET) }));
    fx.emit({ pos: V(c.x, 0.4, c.z), life: 0.25, size: R * 0.9, size1: R * 1.6, shape: Shape.STAR, color: C(0xffffff), color1: C(PURPLE), fadeIn: 0 });
    fx.shake(0.18 + 0.04 * ev.tier);
  });
}
