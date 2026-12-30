// CHRONO SHIFT: cyan / electric blue / silver time-distortion field.
// Clock-face field on the ground, stacked counter-rotating time rings, drifting
// clock glyphs, a Blender hourglass at higher tiers, a time-wave on cast and
// after-image trails on slowed enemies. At extreme levels space visibly bends.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, where, posOf, ascensionBand, model, glowMaterial, discPoint } from './_kit.js';

const S = stats('chronoShift');
const CYAN = 0x5ff0ff, BLUE = 0x2a8cff, SILVER = 0xe6f4ff;

export default {
  id: 'chronoShift',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const R = S.radius(L), dur = S.duration(L);
    // Rv sizes the clock face and rings; past it the true slow area is a thin outline
    const Rv = Math.min(R, 12 + 0.02 * R);
    const follow = d.player || d.follow || null;
    const c = where(d); c.y += 0;
    const at = follow || c;

    // time wave on activation
    fx.shockwave(c, R * 1.05, { colA: SILVER, colB: CYAN, life: 0.5, width: 0.04, distort: 0.7 });
    fx.screen({ tint: CYAN, tintAmt: 0.08, life: 0.35 });
    fx.light({ pos: V(c.x, 1.2, c.z), color: CYAN, intensity: 20, distance: Math.min(R * 2.5, 30), life: 0.5 });

    // clock field
    if (R > Rv) fx.decal({ follow: at, y: 0.07, radius: R, style: DecalStyle.SHOCK, colA: SILVER, colB: CYAN, width: 0.01, life: dur, fadeIn: 0.3, fadeOut: 0.4, intensity: 0.8, progress: () => 0.99 });
    fx.decal({ follow: at, radius: Rv, style: DecalStyle.CLOCK, colA: SILVER, colB: CYAN, detail: ev.detail, life: dur, fadeIn: 0.25, fadeOut: 0.4, rotSpeed: 0.6, intensity: 0.9 * Math.min(ev.intensity, 1.3) });
    fx.decal({ follow: at, y: 0.05, radius: Rv * 0.55, style: DecalStyle.RUNES, colA: CYAN, colB: BLUE, count: 12, sides: 12, detail: ev.detail, life: dur, fadeIn: 0.35, fadeOut: 0.4, rotSpeed: -1.2, intensity: 0.6 });
    if (ev.tier >= 2) fx.decal({ follow: at, y: 0.06, radius: Rv * 1.2, style: DecalStyle.CLOCK, colA: CYAN, colB: BLUE, detail: 0, life: dur, fadeIn: 0.5, fadeOut: 0.4, rotSpeed: -0.25, intensity: 0.45 });
    ascensionBand(fx, ev, { follow: at, radius: Rv, life: dur });

    // translucent time rings, counter-rotating, more of them with each tier
    const rings = Math.min(2 + ev.tier, 8);
    for (let i = 0; i < rings; i++) {
      const h = 0.35 + i * (1.6 / rings), rr = Rv * (0.95 - 0.35 * (i / rings));
      const tilt = (i % 2 ? 1 : -1) * (0.05 + 0.05 * ev.tier * (i / rings));
      fx.volume({ geo: 'torus', follow: at, offset: V(0, h, 0), colA: SILVER, colB: CYAN, fresnel: 0.5, noiseScale: 5, opacity: 0.8,
        life: dur, fadeIn: 0.2 + i * 0.05, fadeOut: 0.3, quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + tilt, 0, tilt)), scale: rr,
        spin: (i % 2 ? 1 : -1) * (0.8 + 0.25 * i) });
    }
    // dome of slowed time
    if (ev.tier >= 3) {
      fx.volume({ geo: 'sphere', follow: at, colA: SILVER, colB: BLUE, fresnel: 3, noiseScale: 1.5, bands: 6, opacity: 0.35, life: dur, fadeIn: 0.4, fadeOut: 0.4,
        scale: V(Rv, Rv * 0.45, Rv), side: THREE.DoubleSide });
    }
    // hourglass above the player (flips every 1.6 s)
    if (ev.tier >= 2) {
      const mat = glowMaterial({ color: CYAN, color2: SILVER, opacity: 0.85 });
      model(fx, 'Hourglass', mat, {
        follow: at, offset: V(0, 2.6, 0), life: dur, fadeIn: 0.3, fadeOut: 0.3, scale: 0.6 + 0.08 * ev.tier,
        update: (k, dt, it) => {
          const flip = Math.floor(it.t / 1.6), f = Math.min(1, (it.t % 1.6) / 0.35);
          it.obj.rotation.set(Math.PI * (flip + f), it.t * 0.8, 0);
          it.obj.position.y += Math.sin(it.t * 2) * 0.08;
        },
      });
    }
    // battlefield bends through time at extreme levels
    if (ev.tier >= 5) fx.distort({ follow: at, radius: Rv * 0.85, strength: 0.08 + 0.02 * ev.ascension, kind: DistortKind.LENS, life: dur });

    let acc = 0, slow = 0;
    fx.task((t, dt) => {
      if (t > dur) return false;
      acc += dt; slow += dt;
      const p = posOf(at);
      if (acc > 0.05) {
        acc = 0;
        fx.burst(1.5 * ev.density, () => ({ pos: discPoint(p, R * 0.95, rand(0.1, 0.6)), vel: V(0, 0.5, 0), life: rand(0.9, 1.4), size: rand(0.18, 0.32), size1: 0.1,
          shape: Shape.CLOCK, color: C(SILVER), color1: C(CYAN), alpha: 0.75, turb: 0.15, spin: rand(-1, 1) }));
        fx.burst(2 * ev.density, () => ({ pos: discPoint(p, R, rand(0.05, 1.5)), vel: V(0, 0.15, 0), life: 1.1, size: 0.06, size1: 0.02, shape: Shape.GLOW, color: C(0xffffff), color1: C(CYAN), center: p, swirl: -0.6 }));
      }
      if (slow > 0.2) {
        slow = 0;
        for (const e of fx.enemiesNear(p, R, 64)) fx.setStatus(e, 'slowed', 0.35);
      }
      return true;
    }, () => {
      const p = posOf(at);
      fx.shockwave(p, Rv * 0.6, { colA: CYAN, colB: BLUE, life: 0.35, width: 0.03, distort: 0.3 });
    });
  },
};
