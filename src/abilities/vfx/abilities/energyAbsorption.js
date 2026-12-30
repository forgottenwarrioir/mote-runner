// ENERGY ABSORPTION: bright cyan / white / electric blue.
// Absorbed hits stream as glowing motes into the player and charge a banded
// energy barrier that brightens with stored energy. The counter releases a
// brilliant central flash, a circular blast and shatters the barrier into
// fragments; higher tiers add a second wave and arcs to enemies in range.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, posOf, where, ascensionBand, ease } from './_kit.js';

const S = stats('energyAbsorption');
const CYAN = 0x48f0ff, WHITE = 0xffffff, BLUE = 0x2a7cff, PALE = 0xbff8ff;
const barriers = new WeakMap();

function barrier(fx, player, ev) {
  let b = barriers.get(player);
  if (b && b.vol.alive) return b;
  const vol = fx.volume({ geo: 'sphere', follow: player, offset: V(0, 1, 0), colA: WHITE, colB: CYAN, fresnel: 2.4, noiseScale: 3, bands: 0, flow: 1.5, life: Infinity, fadeIn: 0.2, fadeOut: 0.2, opacity: 0.15,
    scale: 1.35 + 0.08 * Math.min(ev.tier, 6), side: THREE.DoubleSide });
  const hex = fx.decal({ follow: player, radius: 1.5 + 0.1 * Math.min(ev.tier, 6), style: DecalStyle.HEX, colA: PALE, colB: BLUE, life: Infinity, fadeIn: 0.2, fadeOut: 0.2, opacity: 0.1, rotSpeed: 0.3 });
  b = { vol, hex, fill: 0 };
  barriers.set(player, b);
  return b;
}

export default {
  id: 'energyAbsorption',
  /** An incoming hit is absorbed. d.fill = stored / capacity (0..1). */
  absorb(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const pp = posOf(player); pp.y += 1;
    const from = d.from ? posOf(d.from) : pp.clone().add(V(rand(-2, 2), 0, rand(-2, 2)));
    const b = barrier(fx, player, ev);
    b.fill = Math.max(0, Math.min(1, d.fill ?? b.fill + 0.1));
    b.vol.opacity = 0.15 + 0.75 * b.fill;
    b.vol.mats[0].uniforms.uBands.value = b.fill > 0.6 ? 8 : 0;
    b.hex.opacity = 0.1 + 0.6 * b.fill;
    fx.burst((6 + 4 * Math.min(ev.tier, 4)), () => ({ pos: V(from.x + rand(-0.3, 0.3), rand(0.6, 1.4), from.z + rand(-0.3, 0.3)), vel: V(rand(-1, 1), rand(0.5, 1.5), rand(-1, 1)), drag: 2,
      center: pp, pull: 1, swirl: rand(-4, 4), life: rand(0.35, 0.55), size: 0.12, size1: 0.05, shape: Shape.GLOW, color: C(WHITE), color1: C(CYAN) }));
    fx.emit({ pos: pp.clone().lerp(from, 0.6).setY(1), life: 0.15, size: 0.8, size1: 0.2, shape: Shape.STAR, color: C(PALE), color1: C(BLUE), fadeIn: 0 });
    if (b.fill > 0.75 && Math.random() < 0.5) {
      const a = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(1.4).add(pp);
      const c2 = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(1.4).add(pp);
      fx.bolt(a, c2, { colA: WHITE, colB: CYAN, width: 0.06, life: 0.12, jag: 0.3, depth: 4 });
    }
  },

  /** The stored energy is released. */
  counter(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const R = S.counterRadius(L);
    const p = where(d); p.y += 0;
    const b = barriers.get(player);
    if (b) { b.vol.kill(0.1); b.hex.kill(0.1); barriers.delete(player); }
    const big = 1 + 0.12 * Math.min(ev.tier, 6);
    fx.screen({ flash: 0xc8f8ff, flashAmt: 0.25, life: 0.2 });
    fx.light({ pos: V(p.x, 1.3, p.z), color: CYAN, intensity: 70 * big, distance: R * 3, life: 0.45, attack: 0.01 });
    fx.emit({ pos: V(p.x, 1.1, p.z), life: 0.25, size: 2 * big, size1: R * 1.6, shape: Shape.STAR, color: C(WHITE), color1: C(CYAN), fadeIn: 0 });
    fx.volume({ geo: 'sphere', pos: V(p.x, 1, p.z), colA: WHITE, colB: CYAN, edge: WHITE, fresnel: 1.3, noiseScale: 3, life: 0.5, fadeIn: 0, fadeOut: 0.3, scaleFn: (k) => R * ease.out(k), dissolve: (k) => k * 0.9 });
    fx.shockwave(p, R * 1.2, { colA: WHITE, colB: CYAN, life: 0.5, width: 0.06, distort: 0.9 });
    if (ev.tier >= 3) fx.after(0.12, () => fx.shockwave(p, R * 1.6, { colA: PALE, colB: BLUE, life: 0.55, width: 0.04, distort: 0.5 }));
    fx.decal({ pos: p, y: 0.04, radius: R, style: DecalStyle.RUNES, colA: PALE, colB: BLUE, count: 12, sides: 6, detail: ev.detail, life: 0.7, fadeIn: 0, fadeOut: 0.5, rotSpeed: 3, intensity: 1.1 });
    ascensionBand(fx, ev, { pos: p, radius: R, life: 0.8 });
    // barrier shatters
    fx.burst(40 * ev.density, () => {
      const dv = V(rand(-1, 1), rand(-0.5, 1), rand(-1, 1)).normalize();
      return { pos: V(p.x, 1, p.z).addScaledVector(dv, 1.4), vel: dv.multiplyScalar(rand(4, 9) * big), drag: 2, gravity: 3, life: rand(0.5, 0.9), size: rand(0.12, 0.22), size1: 0.03, shape: Shape.SHARD, color: C(WHITE), color1: C(CYAN), spin: rand(-8, 8) };
    });
    fx.sparks(V(p.x, 1, p.z), 30 * ev.density, { colA: WHITE, colB: BLUE, speed: 12 * big, life: 0.5, size: 0.1 });
    if (ev.tier >= 4) {
      for (const e of fx.enemiesNear(p, R, 8)) fx.bolt(V(p.x, 1.1, p.z), V(e.position.x, 0.9, e.position.z), { colA: WHITE, colB: CYAN, width: 0.14, life: 0.2, jag: 0.18, depth: 5 });
    }
    fx.shake(0.25);
  },
};
