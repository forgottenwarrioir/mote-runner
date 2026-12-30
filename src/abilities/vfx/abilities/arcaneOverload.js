// ARCANE OVERLOAD: bright magenta / violet / magical white.
// An eruption flash, then Blender rune bands spin around the player on
// different axes, glyph particles orbit and rise, an arcane aura wraps the
// body and energy pulses ripple out on a beat. Focus crystals join at higher
// tiers; at extreme tiers the formation becomes a layered gyroscope of rings.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, posOf, where, ringPoint, ascensionBand, glowMaterial, ease } from './_kit.js';

const S = stats('arcaneOverload');
const MAG = 0xff4fd8, VIOLET = 0x9b4dff, WHITE = 0xfff0ff, PINK = 0xffb8f0;

export default {
  id: 'arcaneOverload',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const dur = S.duration(L);
    const p0 = where(d); p0.y += 0;

    // eruption: burst hits within 5.5 m
    fx.light({ pos: V(p0.x, 1.4, p0.z), color: MAG, intensity: 55, distance: 12, life: 0.5, attack: 0.01 });
    fx.emit({ pos: V(p0.x, 1.1, p0.z), life: 0.25, size: 2, size1: 6, shape: Shape.STAR, color: C(WHITE), color1: C(MAG), fadeIn: 0 });
    fx.shockwave(p0, 5.5, { colA: WHITE, colB: MAG, life: 0.45, width: 0.05, distort: 0.8 });
    fx.decal({ pos: p0, y: 0.04, radius: 5.5, style: DecalStyle.RUNES, colA: PINK, colB: VIOLET, count: 20, sides: 8, detail: 3, life: 0.8, fadeIn: 0, fadeOut: 0.6, rotSpeed: 2, intensity: 1.2 });
    fx.burst(40 * ev.density, () => ({ pos: V(p0.x, 1.1, p0.z), vel: V(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(4, 11)), drag: 3, life: rand(0.4, 0.8),
      size: rand(0.2, 0.35), size1: 0.05, shape: Shape.RUNE, color: C(WHITE), color1: C(MAG), spin: rand(-4, 4) }));
    fx.screen({ tint: MAG, tintAmt: 0.08, life: 0.35 });
    fx.shake(0.2);

    // persistent formation
    fx.decal({ follow: player, radius: 2.4 + 0.15 * ev.tier, style: DecalStyle.RUNES, colA: MAG, colB: VIOLET, count: 12 + 2 * ev.tier, sides: 5 + (ev.tier % 3), detail: ev.detail, life: dur, fadeIn: 0.3, fadeOut: 0.5, rotSpeed: 1.0, intensity: 0.9 });
    ascensionBand(fx, ev, { follow: player, radius: 2.4, life: dur });
    fx.volume({ geo: 'capsule', follow: player, offset: V(0, 0.95, 0), colA: WHITE, colB: MAG, fresnel: 2.2, noiseScale: 3.5, flow: 2.5, bands: 10, life: dur, fadeIn: 0.2, fadeOut: 0.4, scale: V(1.3, 1.25, 1.3) });

    const nRings = Math.min(2 + ev.tier, 9);
    const group = new THREE.Group();
    const mats = [];
    const rings = [];
    for (let i = 0; i < nRings; i++) {
      const m = glowMaterial({ color: i % 2 ? VIOLET : MAG, color2: WHITE, opacity: 0.9 });
      mats.push(m);
      const band = fx.assets.mesh('ArcaneBand', m, () => new THREE.TorusGeometry(1, 0.03, 4, 64).rotateX(Math.PI / 2));
      const piv = new THREE.Group();
      const layer = Math.floor(i / 3);
      band.scale.setScalar(1.1 + 0.28 * i + 0.1 * layer);
      piv.rotation.set((i * 1.13) % Math.PI - Math.PI / 2, i * 0.7, (i * 0.61) % 1.2);
      piv.userData = { axis: V(Math.sin(i * 2.1), 1, Math.cos(i * 1.7)).normalize(), spin: (i % 2 ? 1 : -1) * (1.2 + 0.3 * i) };
      piv.add(band);
      group.add(piv);
      rings.push(piv);
    }
    if (ev.tier >= 3) {
      const nc = Math.min(2 + ev.tier - 3 + ev.ascension, 6);
      for (let i = 0; i < nc; i++) {
        const m = glowMaterial({ color: PINK, color2: WHITE, opacity: 0.95 });
        mats.push(m);
        const cr = fx.assets.mesh('FocusCrystal', m, () => new THREE.OctahedronGeometry(1, 0));
        cr.scale.setScalar(0.14);
        cr.userData.phase = (i / nc) * TAU;
        group.add(cr);
        rings.push(cr);
      }
    }
    fx.object(group, mats, {
      follow: player, offset: V(0, 1.0, 0), life: dur, fadeIn: 0.3, fadeOut: 0.4,
      scaleFn: (k, it) => ease.outBack(Math.min(1, it.t / 0.4)),
      update: (k, dt, it) => {
        for (const r of rings) {
          if (r.userData.axis) r.rotateOnAxis(r.userData.axis, r.userData.spin * dt);
          else { const a = r.userData.phase + it.t * 1.8; r.position.set(Math.cos(a) * 2.2, Math.sin(it.t * 2 + a) * 0.4, Math.sin(a) * 2.2); r.rotation.y += dt * 3; }
        }
      },
      onEnd: () => mats.forEach((m) => m.dispose()),
    });

    // orbiting runes, unstable motes, rhythmic pulses
    let acc = 0, beat = 0;
    const pulseR = 2.5 + 0.35 * Math.min(ev.tier, 6);
    fx.task((t, dt) => {
      if (t > dur) return false;
      const pp = posOf(player);
      acc += dt; beat += dt;
      if (acc > 0.06) {
        acc = 0;
        fx.burst(2 * ev.density, () => ({ pos: ringPoint(pp, rand(1.2, 2.2), rand(0, TAU), rand(0.3, 1.8)), center: pp, swirl: 6, vel: V(0, 0.8, 0), life: 0.7, size: rand(0.18, 0.3), size1: 0.06,
          shape: Shape.RUNE, color: C(WHITE), color1: C(MAG), spin: rand(-2, 2) }));
        fx.burst(2, () => ({ pos: V(pp.x + rand(-0.4, 0.4), rand(0.3, 1.8), pp.z + rand(-0.4, 0.4)), vel: V(rand(-1.5, 1.5), rand(0, 1.5), rand(-1.5, 1.5)), drag: 2, life: 0.4, size: 0.08, size1: 0.01, stretch: 1, shape: Shape.SPARK, color: C(WHITE), color1: C(VIOLET) }));
      }
      if (beat > 0.5) {
        beat = 0;
        fx.shockwave(pp, pulseR, { colA: PINK, colB: VIOLET, life: 0.4, width: 0.03, distort: 0.25, intensity: 0.8 });
        fx.light({ follow: player, color: MAG, intensity: 12, distance: 6, life: 0.3 });
      }
      return true;
    });
  },
};
