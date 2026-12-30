// THUNDER GOD: electric blue / white / violet lightning.
// Branching sky bolts strike each chain target, chain arcs jump between them,
// scorched glowing impact marks stay behind, and the battlefield flashes. High
// tiers interconnect every struck enemy into a crackling lightning network.
import { stats, V, C, rand, Shape, DecalStyle, DistortKind, where, posOf } from './_kit.js';

const S = stats('thunderGod');
const WHITE = 0xffffff, BLUE = 0x5aa8ff, VIOLET = 0xa77bff, ICE = 0xcfe6ff;

export default {
  id: 'thunderGod',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const origin = where(d); origin.y += 1.2;
    let targets = (d.targets || []).map((t) => posOf(t));
    if (!targets.length) {
      // pick a chain from nearby enemies (nearest-next), like the mechanic does
      const pool = fx.enemiesNear(origin, S.jump(L) * 2, 200).map((e) => e.position);
      let from = origin;
      while (targets.length < S.targets(L) && pool.length) {
        let bi = 0, bd = Infinity;
        pool.forEach((p, i) => { const dd = p.distanceToSquared(from); if (dd < bd) { bd = dd; bi = i; } });
        if (bd > S.jump(L) * S.jump(L)) break;
        from = pool.splice(bi, 1)[0].clone();
        targets.push(from);
      }
      if (!targets.length) targets = [V(origin.x + rand(-4, 4), 0, origin.z + rand(-4, 4))];
    }
    const width = Math.min(0.9, 0.3 + 0.012 * L + 0.05 * ev.tier);
    const branches = Math.min(6, S.branches(L) + ev.tier);
    const skyLife = 0.25 + 0.01 * Math.min(L, 60);

    fx.screen({ darken: 0.25, life: 0.18, curve: (k) => 1 - k });
    targets.forEach((tp, i) => {
      fx.after(i * 0.06, () => {
        const ground = V(tp.x, 0.05, tp.z);
        const hit = V(tp.x, 0.9, tp.z);
        const sky = V(tp.x + rand(-2.5, 2.5), 16 + rand(0, 4), tp.z + rand(-2.5, 2.5));
        fx.bolt(sky, ground, { colA: WHITE, colB: i % 3 === 2 ? VIOLET : BLUE, width, life: skyLife, jag: 0.12, depth: 6, branches, flicker: 0.7 });
        if (ev.tier >= 2) fx.bolt(sky.clone().add(V(rand(-1, 1), 0, rand(-1, 1))), ground, { colA: ICE, colB: VIOLET, width: width * 0.5, life: skyLife * 0.8, jag: 0.16, depth: 5 });
        const prev = i === 0 ? origin : V(targets[i - 1].x, 0.9, targets[i - 1].z);
        fx.bolt(prev, hit, { colA: WHITE, colB: VIOLET, width: width * 0.6, life: 0.2 + 0.01 * Math.min(L, 60), jag: 0.2, depth: 5, branches: Math.min(2, ev.tier) });
        impact(fx, ground, ev, i === 0);
      });
    });

    // lightning network: interconnect struck targets at high tiers
    if (ev.tier >= 4 && targets.length > 2) {
      fx.after(targets.length * 0.06 + 0.02, () => {
        const links = Math.min(targets.length * 2, 24);
        for (let k = 0; k < links; k++) {
          const a = targets[(Math.random() * targets.length) | 0], b = targets[(Math.random() * targets.length) | 0];
          if (a === b || a.distanceTo(b) > S.jump(L) * 1.6) continue;
          fx.bolt(V(a.x, 0.8, a.z), V(b.x, 0.8, b.z), { colA: ICE, colB: k % 2 ? VIOLET : BLUE, width: width * 0.35, life: 0.35, jag: 0.25, depth: 5, flicker: 0.8 });
        }
      });
    }
    // crackling charge around the caster
    fx.burst(10 * ev.density, () => ({ pos: V(origin.x + rand(-0.5, 0.5), origin.y + rand(-0.4, 0.8), origin.z + rand(-0.5, 0.5)), vel: V(rand(-3, 3), rand(-1, 3), rand(-3, 3)), drag: 4,
      life: 0.25, size: 0.08, size1: 0.02, stretch: 1.5, shape: Shape.SPARK, color: C(WHITE), color1: C(BLUE) }));
  },
};

function impact(fx, p, ev, major) {
  const k = 1 + 0.15 * Math.min(ev.tier, 6);
  fx.light({ pos: V(p.x, 2, p.z), color: 0x9cc8ff, intensity: (major ? 60 : 30) * k, distance: 9 * k, life: 0.3, attack: 0.01 });
  fx.emit({ pos: V(p.x, 0.6, p.z), life: 0.18, size: 2.2 * k, size1: 3.5 * k, shape: Shape.STAR, color: C(WHITE), color1: C(BLUE), fadeIn: 0 });
  fx.sparks(V(p.x, 0.2, p.z), 14 * ev.density, { colA: WHITE, colB: BLUE, speed: 9 * k, life: 0.45, size: 0.09, up: 0.8 });
  fx.shockwave(p, 2.2 * k, { colA: ICE, colB: BLUE, life: 0.35, width: 0.04, distort: 0.35 });
  // temporary illuminated impact mark: scorch + glowing electric fractures that cool down
  fx.decal({ pos: p, y: 0.02, radius: 1.2 * k, style: DecalStyle.SCORCH, colA: 0x4a7cff, colB: 0x05060c, life: 3.5, fadeIn: 0, fadeOut: 1.5, blending: 1, renderOrder: 3,
    progress: (q) => Math.min(1, q * 3) });
  fx.decal({ pos: p, y: 0.03, radius: 1.5 * k, style: DecalStyle.CRACKS, colA: WHITE, colB: BLUE, count: 6, life: 1.2, fadeIn: 0, fadeOut: 0.9, progress: (q) => Math.min(1, q * 8), intensity: 1.2 });
  if (ev.tier >= 3) {
    fx.burst(6, () => ({ pos: V(p.x + rand(-0.6, 0.6), 0.1, p.z + rand(-0.6, 0.6)), vel: V(0, rand(0.5, 1.5), 0), life: rand(0.5, 1), size: 0.1, shape: Shape.EMBER, color: C(ICE), color1: C(VIOLET), turb: 0.3 }));
  }
  if (major) { fx.shake(0.22); fx.screen({ flash: 0xbcd8ff, flashAmt: 0.12, life: 0.12 }); }
}
