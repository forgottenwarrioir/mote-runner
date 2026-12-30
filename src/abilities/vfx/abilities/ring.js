// THUNDER RING: a cyan energy dome bursts out of the ground with arcs to its rim.
// cast { level, pos }
import { stats, V, TAU, C, rand, Shape, DecalStyle, where, ease } from './_kit.js';

const S = stats('ring');
const WHITE = 0xfff4d0, CYAN = 0x00f0ff, BLUE = 0x4aa0ff, ICE = 0xbfe6ff;

export default {
  id: 'ring',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const c = where(d); c.y += 0;
    const R = Math.min(S.radius(L), 40), H = Math.min(1.9 + 0.3 * (R - 3.2), 8);
    fx.volume({ geo: 'cylinder', pos: c, colA: CYAN, colB: BLUE, edge: ICE, opacity: 0.3, fresnel: 0.8, noiseScale: 3, flow: 4, bands: 6, life: 0.6, fadeIn: 0, fadeOut: 0.35, side: 2, maxScale: 1e3,
      scaleFn: (q) => { const r = R * (0.18 + 0.84 * ease.out(Math.min(1, q * 1.6))); return V(r, H * (0.3 + 0.7 * ease.out(q)), r); } });
    fx.decal({ pos: c, y: 0.04, radius: R, style: DecalStyle.RUNES, colA: WHITE, colB: CYAN, count: 16, sides: 6, detail: 2, life: 1.15, fadeIn: 0.05, fadeOut: 0.5, rotSpeed: 0.5, intensity: 0.8 });
    fx.decal({ pos: c, y: 0.03, radius: R * 0.9, style: DecalStyle.GLOW, colA: CYAN, colB: BLUE, life: 0.6, fadeIn: 0, fadeOut: 0.4, intensity: 0.35 });
    fx.shockwave(c, R, { colA: WHITE, colB: CYAN, life: 0.46, width: 0.05, distort: 0.5 });
    fx.after(0.08, () => fx.shockwave(c, R * 1.1, { colA: ICE, colB: BLUE, life: 0.46, width: 0.03, distort: 0 }));
    const arcs = Math.min(6 + Math.floor(L / 3), 20);
    for (let i = 0; i < arcs; i++) fx.after(rand(0, 0.15), () => {
      const a = (i / arcs) * TAU + rand(-0.2, 0.2);
      fx.bolt(V(c.x, 0.8, c.z), V(c.x + Math.cos(a) * R, 0.3, c.z + Math.sin(a) * R), { colA: WHITE, colB: BLUE, width: Math.min(0.26 + 0.02 * L, 0.8), life: 0.26, jag: 0.2, depth: 5, branches: 1 });
    });
    const ns = Math.min(34 + 3 * R, 120) * ev.density * 0.6;
    fx.burst(ns, () => { const a = rand(0, TAU), sp = rand(5, 10) * R / 3.6;
      return { pos: V(c.x + Math.cos(a) * 0.5, 0.4, c.z + Math.sin(a) * 0.5), vel: V(Math.cos(a) * sp, rand(0.5, 2), Math.sin(a) * sp), drag: 3, gravity: 4, life: rand(0.35, 0.6), size: 0.1, size1: 0.03, stretch: 1.3, shape: Shape.SPARK, color: C(WHITE), color1: C(BLUE) }; });
    fx.burst(16 * ev.density, (i, n) => ({ pos: V(c.x + Math.cos(i) * R * 0.6, 0.1, c.z + Math.sin(i) * R * 0.6), vel: V(0, H * 2.5, 0), center: c, swirl: 5, pull: 0.5, life: 0.35, size: 0.14, shape: Shape.SPARK, color: C(ICE), color1: C(CYAN) }));
    fx.emit({ pos: V(c.x, 0.8, c.z), life: 0.22, size: 1.2, size1: Math.min(0.9 * R, 4.5), shape: Shape.STAR, color: C(0xffffff), color1: C(BLUE), fadeIn: 0 });
    fx.light({ pos: V(c.x, 2, c.z), color: CYAN, intensity: 40, distance: R * 3, life: 0.5, attack: 0.01 });
    fx.shake(0.2);
  },
};
