// DIMENSION WALKER: teal / violet / dimensional blue.
// The player phases (a banded dimensional shell + translucency hint for the
// host), a ripple tears outward, and while moving the player leaves an
// unstable trail: hex-lattice footprints, a teal-violet ribbon, floating
// geometric fragments and small space tears. A burst closes the effect.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, posOf, where, ascensionBand } from './_kit.js';

const S = stats('dimensionWalker');
const TEAL = 0x2affd8, VIOLET = 0x9a6bff, BLUE = 0x3a7cff, WHITE = 0xe8fffb;
let active = null;

export default {
  id: 'dimensionWalker',
  start(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const dur = d.duration ?? S.duration(L);
    const w = S.trailWidth(L);
    if (active) active.stop();
    const p0 = where(d); p0.y += 0;

    fx.shockwave(p0, 3 + 0.3 * ev.tier, { colA: WHITE, colB: TEAL, life: 0.45, width: 0.04, distort: 0.8 });
    fx.distort({ follow: player, radius: 2.2, strength: 0.35, kind: DistortKind.TEAR, life: 0.35 });
    fx.burst(24, () => ({ pos: V(p0.x, rand(0.2, 1.8), p0.z), vel: V(rand(-1, 1), rand(-0.3, 0.8), rand(-1, 1)).normalize().multiplyScalar(rand(2, 5)), drag: 2.5, life: 0.6, size: rand(0.12, 0.22), size1: 0.02, shape: Shape.SHARD, color: C(WHITE), color1: C(VIOLET), spin: rand(-6, 6) }));
    fx.hints.playerOpacity = 0.45;
    fx.hints.playerTint = TEAL; fx.hints.playerTintAmt = 0.35;

    const shell = fx.volume({ geo: 'capsule', follow: player, offset: V(0, 0.95, 0), colA: WHITE, colB: TEAL, fresnel: 1.6, noiseScale: 4, bands: 14, flow: 2, displace: 0.04, life: Infinity, fadeIn: 0.15, fadeOut: 0.3, scale: V(1.25, 1.2, 1.25) });
    const floor = fx.decal({ follow: player, radius: 1.3 + 0.1 * ev.tier, style: DecalStyle.HEX, colA: TEAL, colB: VIOLET, life: Infinity, fadeIn: 0.15, fadeOut: 0.3, rotSpeed: 0.5, intensity: 0.8 });
    const band = ascensionBand(fx, ev, { follow: player, radius: 1.4, life: dur });
    const rings = [];
    for (let i = 0; i < Math.min(ev.tier, 5); i++) {
      rings.push(fx.volume({ geo: 'torus', follow: player, offset: V(0, 0.4 + i * 0.35, 0), colA: WHITE, colB: i % 2 ? VIOLET : TEAL, fresnel: 0.6, noiseScale: 5, life: Infinity, fadeIn: 0.2, fadeOut: 0.3,
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + rand(-0.6, 0.6), 0, rand(-0.6, 0.6))), scale: 0.9 + 0.15 * i, spin: (i % 2 ? 1 : -1) * (2 + i * 0.4) }));
    }
    const tr = fx.trail({ target: player, offset: V(0, 0.15, 0), width: w * 1.6, life: 0.9 + 0.08 * ev.tier, colA: WHITE, colB: VIOLET, core: 0.12, widthFn: (u) => u, alpha: 0.85 });
    const last = posOf(player);
    let stamp = 0, acc = 0;
    const handle = fx.task((t, dt) => {
      if (t > dur) return false;
      const p = posOf(player);
      const moved = p.distanceTo(last);
      stamp += dt; acc += dt;
      if (stamp > 0.12 && moved > 0.18) {
        stamp = 0;
        last.copy(p);
        fx.decal({ pos: p, y: 0.03, radius: w * 1.2, style: DecalStyle.HEX, colA: TEAL, colB: VIOLET, life: 1.2 + 0.1 * ev.tier, fadeIn: 0.05, fadeOut: 0.6, scaleFn: (k) => w * (0.2 + 1.0 * Math.min(1, k * 5)), intensity: 0.9 });
        fx.decal({ pos: p, y: 0.04, radius: w * 1.2, style: DecalStyle.SHOCK, colA: WHITE, colB: TEAL, life: 0.5, fadeIn: 0, width: 0.06 });
        if (Math.random() < 0.35 + 0.05 * ev.tier) fx.distort({ pos: V(p.x, 0.5, p.z), radius: w * 1.5, strength: 0.2, kind: DistortKind.TEAR, life: 0.5 });
      }
      if (acc > 0.05) {
        acc = 0;
        fx.burst((moved > 0.02 ? 2 : 0.6) * ev.density, () => ({ pos: V(p.x + rand(-0.5, 0.5), rand(0.1, 1.6), p.z + rand(-0.5, 0.5)), vel: V(rand(-0.3, 0.3), rand(0.3, 0.8), rand(-0.3, 0.3)), life: rand(0.8, 1.4),
          size: rand(0.1, 0.2) * (1 + 0.1 * ev.tier), size1: 0.03, shape: Shape.SHARD, color: C(rand() < 0.5 ? TEAL : VIOLET), color1: C(BLUE), spin: rand(-4, 4), turb: 0.15 }));
      }
      return true;
    }, () => {
      shell.kill(); floor.kill(); band?.kill(); rings.forEach((r) => r.kill()); tr.stop();
      fx.hints.playerOpacity = 1; fx.hints.playerTint = null; fx.hints.playerTintAmt = 0;
      const p = posOf(player); p.y = 0;
      fx.shockwave(p, 2.5 + 0.3 * ev.tier, { colA: VIOLET, colB: TEAL, life: 0.4, width: 0.05, distort: 0.7 });
      fx.emit({ pos: V(p.x, 1, p.z), life: 0.2, size: 1.5, size1: 3, shape: Shape.STAR, color: C(WHITE), color1: C(TEAL), fadeIn: 0 });
      fx.burst(30, () => ({ pos: V(p.x, rand(0.3, 1.6), p.z), vel: V(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(3, 7)), drag: 2.5, life: 0.7, size: rand(0.12, 0.25), size1: 0.02, shape: Shape.SHARD, color: C(WHITE), color1: C(VIOLET), spin: rand(-8, 8) }));
      fx.light({ pos: V(p.x, 1, p.z), color: TEAL, intensity: 20, distance: 6, life: 0.3 });
      if (active === handle) active = null;
    });
    active = handle;
    return handle;
  },
  end(fx) { active?.stop(); },
};
