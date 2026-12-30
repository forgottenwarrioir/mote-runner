// SOUL HARVEST: spectral green / turquoise / ghostly white.
// Marked enemies glow with a spectral outline. Each harvested soul is a
// Blender wisp that floats up from the victim, then flies to the player with
// a ghostly trail; arrivals flash a green-white aura. The burst releases a
// spectral ring and, at higher tiers, a crown of orbiting souls.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, posOf, where, ringPoint, ascensionBand, energyMaterial, ease } from './_kit.js';

const S = stats('soulHarvest');
const GREEN = 0x3dffb0, TEAL = 0x2ad8d0, WHITE = 0xeafff8, DEEP = 0x0a4a3a;
let flying = 0;

export default {
  id: 'soulHarvest',
  /** A soul leaves a defeated / damaged enemy and flies to the player. */
  soul(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const from = posOf(d.from || d.enemy || d.pos);
    const player = d.player;
    if (flying >= 18) {           // many souls at once: lightweight GPU-only souls
      const pp = posOf(player); pp.y += 1;
      fx.emit({ pos: V(from.x, 1, from.z), vel: V(0, 2, 0), center: pp, pull: 1, swirl: rand(-2, 2), life: 0.8, size: 0.3, size1: 0.12, shape: Shape.WISP, color: C(WHITE), color1: C(GREEN) });
      return;
    }
    flying++;
    const mat = energyMaterial({ colA: WHITE, colB: GREEN, fresnel: 1.4, noiseScale: 5, flow: 3, core: 0.5 });
    const wisp = fx.assets.mesh('Wisp', mat, () => new THREE.SphereGeometry(0.18, 10, 8));
    wisp.renderOrder = 10;
    const scale = 0.9 + 0.1 * Math.min(ev.tier, 6);
    const start = V(from.x, 0.8, from.z);
    const up = V(from.x + rand(-0.4, 0.4), 2.0 + rand(0, 0.6), from.z + rand(-0.4, 0.4));
    const riseT = 0.4, flyT = 0.55;
    const tr = fx.trail({ target: wisp, width: 0.3 * scale, life: 0.3, colA: WHITE, colB: TEAL, core: 0.2 });
    const pp = new THREE.Vector3(), prev = new THREE.Vector3();
    fx.emit({ pos: start, life: 0.3, size: 0.8, size1: 1.4, shape: Shape.GLOW, color: C(WHITE), color1: C(GREEN), fadeIn: 0 });
    fx.object(wisp, [mat], {
      pos: start, life: riseT + flyT, fadeIn: 0.1, fadeOut: 0.05, scale,
      update: (k, dt, it) => {
        prev.copy(wisp.position);
        if (it.t < riseT) {
          wisp.position.lerpVectors(start, up, ease.out(it.t / riseT));
          wisp.position.x += Math.sin(it.t * 12) * 0.05;
        } else {
          posOf(player, pp); pp.y += 1.1;
          const q = ease.in((it.t - riseT) / flyT);
          const mid = up.clone().lerp(pp, 0.5).add(V(0, 1.2, 0));
          // quadratic bezier toward the player's current position
          wisp.position.copy(up).multiplyScalar((1 - q) * (1 - q)).addScaledVector(mid, 2 * (1 - q) * q).addScaledVector(pp, q * q);
        }
        if (wisp.position.distanceToSquared(prev) > 1e-6) wisp.lookAt(wisp.position.clone().add(wisp.position.clone().sub(prev)));
        if (Math.random() < 0.4 * fx.q) fx.emit({ pos: wisp.position.clone(), vel: V(rand(-0.2, 0.2), 0.2, rand(-0.2, 0.2)), life: 0.5, size: 0.12, size1: 0.02, shape: Shape.GLOW, color: C(WHITE), color1: C(TEAL) });
      },
      onEnd: () => {
        flying--; tr.stop(); mat.dispose();
        arrive(fx, player, ev);
      },
    });
  },

  /** The spectral burst when the soul store fills. */
  burst(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const p = where(d); p.y += 0;
    const R = S.markRadius(L);
    fx.shockwave(p, R * 1.3, { colA: WHITE, colB: GREEN, life: 0.55, width: 0.05, distort: 0.6 });
    // the sigil is a compact centrepiece; the shockwave shows the true mark radius
    fx.decal({ pos: p, y: 0.04, radius: Math.min(R, 3 + 0.12 * R), style: DecalStyle.RUNES, colA: GREEN, colB: DEEP, count: 13, sides: 7, detail: ev.detail, life: 0.9, fadeIn: 0.05, fadeOut: 0.5, rotSpeed: 2.5, intensity: 1.1 });
    ascensionBand(fx, ev, { pos: p, radius: Math.min(R, 4 + 0.15 * R), life: 1 });
    fx.emit({ pos: V(p.x, 1.1, p.z), life: 0.3, size: 1.5, size1: 4, shape: Shape.STAR, color: C(WHITE), color1: C(GREEN), fadeIn: 0 });
    fx.light({ pos: V(p.x, 1.5, p.z), color: GREEN, intensity: 35, distance: R * 2.5, life: 0.5 });
    fx.burst(24 * ev.density, () => ({ pos: V(p.x, 1, p.z), vel: V(rand(-1, 1), rand(0.4, 1.3), rand(-1, 1)).normalize().multiplyScalar(rand(3, 7)), drag: 2, life: rand(0.6, 1),
      size: rand(0.25, 0.4), size1: 0.1, shape: Shape.WISP, color: C(WHITE), color1: C(GREEN), turb: 0.3 }));
    // crown of orbiting souls that finally dive into the player
    const nSouls = Math.min(3 + 2 * ev.tier + ev.ascension, 18);
    for (let i = 0; i < nSouls; i++) {
      const mat = energyMaterial({ colA: WHITE, colB: TEAL, fresnel: 1.4, noiseScale: 5, flow: 3, core: 0.5 });
      const w = fx.assets.mesh('Wisp', mat, () => new THREE.SphereGeometry(0.18, 10, 8));
      const a0 = (i / nSouls) * TAU, ring = 1.4 + (i % 3) * 0.35, h0 = 1.2 + (i % 3) * 0.4;
      const life = 1.6 + 0.04 * i;
      const pp = new THREE.Vector3();
      fx.object(w, [mat], {
        life, fadeIn: 0.2, fadeOut: 0.1, scale: 0.8,
        update: (k, dt, it) => {
          posOf(player, pp);
          const dive = Math.max(0, (k - 0.7) / 0.3);
          const r = ring * (1 - ease.in(dive));
          const a = a0 + it.t * 3;
          w.position.set(pp.x + Math.cos(a) * r, h0 + Math.sin(it.t * 4 + i) * 0.15 - dive * 0.3, pp.z + Math.sin(a) * r);
          w.rotation.y = -a;
        },
        onEnd: () => mat.dispose(),
      });
    }
    fx.after(1.6, () => arrive(fx, player, ev, true));
    for (const e of fx.enemiesNear(p, R, S.markCount(L))) fx.setStatus(e, 'marked', 3);
  },

  /** Mark an enemy (optional: the host can also call vfx.setStatus(enemy, 'marked', t)). */
  mark(fx, d) { fx.setStatus(d.enemy, 'marked', d.duration ?? 3); },
};

function arrive(fx, player, ev, big = false) {
  fx.volume({ geo: 'capsule', follow: player, offset: V(0, 0.95, 0), colA: WHITE, colB: GREEN, fresnel: 2, noiseScale: 3, flow: 3, life: big ? 0.6 : 0.35, fadeIn: 0.03, fadeOut: 0.3,
    scaleFn: (k) => V(1.2 + 0.4 * k, 1.2 + 0.2 * k, 1.2 + 0.4 * k) });
  const pp = posOf(player);
  fx.burst(big ? 16 : 5, () => ({ pos: V(pp.x + rand(-0.4, 0.4), rand(0.2, 1.8), pp.z + rand(-0.4, 0.4)), vel: V(0, rand(0.6, 1.4), 0), life: 0.6, size: 0.12, size1: 0.02, shape: Shape.GLOW, color: C(WHITE), color1: C(GREEN) }));
  if (big) fx.light({ follow: player, color: GREEN, intensity: 25, distance: 6, life: 0.4 });
}
