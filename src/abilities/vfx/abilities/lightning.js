// CHAIN LIGHTNING: sky bolts strike a chain of enemies, linked by arcs.
// cast { level, origin|player, targets?: Vector3[] }
import { stats, V, TAU, C, rand, Shape, DecalStyle, where, posOf } from './_kit.js';

const S = stats('lightning');
const WHITE = 0xd4eeff, BLUE = 0x3f9cff, CYAN = 0x00f0ff, DEEP = 0x1a4cff;

export default {
  id: 'lightning',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const origin = where(d); origin.y += 1.2;
    let targets = (d.targets || []).map((t) => posOf(t));
    if (!targets.length) {
      const pool = fx.enemiesNear(origin, S.jump(L) * 2.5, 120).map((e) => e.position.clone());
      let from = origin;
      while (targets.length < S.targets(L) && pool.length) {
        let bi = 0, bd = Infinity;
        pool.forEach((p, i) => { const dd = p.distanceToSquared(from); if (dd < bd) { bd = dd; bi = i; } });
        from = pool.splice(bi, 1)[0]; targets.push(from);
      }
      if (!targets.length) targets = [V(origin.x + rand(-4, 4), 0, origin.z + rand(-4, 4))];
    }
    targets = targets.slice(0, 40);
    const width = 0.2 + 0.045 * Math.min(L, 40);
    storm(fx, targets[0]);
    targets.forEach((tp, i) => fx.after(0.12 + i * 0.05, () => {
      const hit = V(tp.x, 1.0, tp.z);
      const a = rand(0, TAU);
      const sky = V(tp.x + Math.cos(a) * 2.2, 11.5, tp.z + Math.sin(a) * 2.2);
      fx.bolt(sky, hit, { colA: WHITE, colB: BLUE, width: width * 1.25, life: 0.24 + 0.01 * Math.min(L, 60), jag: 0.14, depth: 5, branches: 2, flicker: 0.7 });
      const prev = i === 0 ? origin : V(targets[i - 1].x, 1.0, targets[i - 1].z);
      fx.bolt(prev, hit, { colA: WHITE, colB: BLUE, width, life: 0.2 + 0.01 * Math.min(L, 60), jag: 0.2, depth: 5, branches: i ? 1 : 0 });
      impact(fx, tp, i === 0);
    }));
  },
};

function storm(fx, p) {
  const c = V(p.x, 0.6, p.z);
  for (let k = 0; k < 5; k++) fx.after(k * 0.07, () => {
    const r = 1.7 * (1 - k / 6), a = rand(0, TAU);
    fx.bolt(V(c.x + Math.cos(a) * r, 0.6, c.z + Math.sin(a) * r), V(c.x + Math.cos(a + 1) * r, 0.7, c.z + Math.sin(a + 1) * r), { colA: WHITE, colB: BLUE, width: 0.1, life: 0.12, jag: 0.3, depth: 4 });
  });
  fx.decal({ pos: V(p.x, 0, p.z), y: 0.05, radius: 2.3, style: DecalStyle.SHOCK, colA: WHITE, colB: BLUE, life: 0.35, fadeIn: 0, fadeOut: 0.2, width: 0.04, progress: (k) => 1 - k * 0.87 });
}

function impact(fx, p, major) {
  fx.emit({ pos: V(p.x, 1, p.z), life: 0.2, size: 1.0, size1: 3.0, shape: Shape.STAR, color: C(0xffffff), color1: C(BLUE), fadeIn: 0 });
  fx.emit({ pos: V(p.x, 0.9, p.z), life: 0.3, size: 0.4, size1: 1.8, shape: Shape.GLOW, color: C(0xffffff), color1: C(BLUE), fadeIn: 0 });
  fx.decal({ pos: V(p.x, 0, p.z), y: 0.03, radius: 1.5, style: DecalStyle.GLOW, colA: CYAN, colB: BLUE, life: 0.4, fadeIn: 0, fadeOut: 0.3 });
  fx.shockwave(V(p.x, 0, p.z), 1.8, { colA: CYAN, colB: BLUE, life: 0.3, width: 0.04, distort: 0.2 });
  fx.light({ pos: V(p.x, 2, p.z), color: CYAN, intensity: 64, distance: 8, life: 0.3, attack: 0.01 });
  fx.sparks(V(p.x, 0.8, p.z), 11, { colA: 0xfff4d0, colB: DEEP, speed: 7, life: 0.45, size: 0.08, up: 0.8 });
  if (major) fx.shake(0.12);
}
