// TOXIC EVOLUTION: acid green / poisonous yellow / dark green.
// A thick, layered toxic cloud: dark smoke billows (normal blend), glowing
// acid haze inside, noise-displaced volumetric cloud bodies, rising bubbles,
// dripping droplets and a bubbling contaminated pool on the ground. Infection
// sends a toxic tendril to the victim and grows a pool at its feet; poisoned
// enemies get an acid outline. Higher tiers add layers and writhing tendrils.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, posOf, where, ringPoint, discPoint, ascensionBand } from './_kit.js';

const S = stats('toxicEvolution');
const ACID = 0x9dff2a, YELLOW = 0xe6ff4a, DARK = 0x1a4a0a, MURK = 0x0e2a06;

export default {
  id: 'toxicEvolution',
  cloud(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const R = S.radius(L), dur = d.duration ?? S.duration(L);
    const c = where(d); c.y += 0;
    const centre = c.clone();
    const wander = rand(0, TAU);

    const pool = fx.decal({ pos: c, radius: R * 1.05, style: DecalStyle.STAIN, colA: YELLOW, colB: DARK, life: dur, fadeIn: 0.5, fadeOut: 1, intensity: 0.75 * ev.intensity, rotSpeed: 0.05 });
    ascensionBand(fx, ev, { pos: c, radius: R, life: dur });
    // volumetric-style cloud bodies: displaced, slowly turning additive puffs
    const bodies = [];
    const nBodies = Math.min(2 + ev.tier, 7);
    for (let i = 0; i < nBodies; i++) {
      const off = ringPoint(V(), R * 0.35 * (i ? 1 : 0), (i / nBodies) * TAU, 0);
      bodies.push({ off, v: fx.volume({ geo: 'sphereLo', pos: c, colA: YELLOW, colB: DARK, fresnel: 1.2, noiseScale: 1.4, displace: 0.45, flow: 0.6, core: 0.3, opacity: 0.35,
        life: dur, fadeIn: 0.8, fadeOut: 1, scale: V(R * rand(0.55, 0.75), R * rand(0.3, 0.42), R * rand(0.55, 0.75)), spin: rand(-0.3, 0.3) }) });
    }

    let acc = 0, tend = 0, litT = 0;
    fx.task((t, dt) => {
      if (t > dur) return false;
      // drift in a small wandering circle like the mechanic
      centre.set(c.x + Math.cos(wander + t * 0.7) * 0.15 * Math.min(t, 1) * 3, 0, c.z + Math.sin(wander + t * 0.9) * 0.15 * Math.min(t, 1) * 3);
      pool.obj.position.set(centre.x, 0.03, centre.z);
      for (const b of bodies) b.v.obj.position.set(centre.x + b.off.x, R * 0.25 + Math.sin(t + b.off.x) * 0.1, centre.z + b.off.z);
      acc += dt; tend += dt;
      const fade = Math.min(1, (dur - t) / 1.2);
      // The glowing acid cloud lights the ground under it.
      if (fx.light && t - litT > 0.35) { litT = t; fx.light({ pos: V(centre.x, 1, centre.z), color: ACID, intensity: (14 + 4 * ev.tier) * fade, distance: R * 2.2, life: 0.5, attack: 0.1 }); }
      if (acc > 0.06) {
        acc = 0;
        // layer 1: thick dark billows
        fx.burst(1.5 * ev.density * fade, () => ({ pos: discPoint(centre, R * 0.9, rand(0.1, R * 0.4)), vel: V(rand(-0.2, 0.2), rand(0.1, 0.35), rand(-0.2, 0.2)), center: centre, swirl: rand(-0.4, 0.4),
          life: rand(1.6, 2.6), size: R * rand(0.35, 0.5), size1: R * rand(0.6, 0.8), shape: Shape.SMOKE, color: C(0x3a7a12), color1: C(MURK), alpha: 0.42, fadeIn: 0.25, turb: 0.2 }), 'smoke');
        // layer 2: glowing acid haze
        fx.burst(1.2 * ev.density * fade, () => ({ pos: discPoint(centre, R * 0.8, rand(0.2, R * 0.35)), vel: V(0, 0.15, 0), life: rand(1.2, 2), size: R * 0.35, size1: R * 0.5, shape: Shape.SMOKE, color: C(ACID), color1: C(DARK), alpha: 0.18, fadeIn: 0.3, turb: 0.3 }));
        // bubbles + glowing motes
        fx.burst(2 * ev.density * fade, () => ({ pos: discPoint(centre, R * 0.9, 0.05), vel: V(rand(-0.1, 0.1), rand(0.4, 1), rand(-0.1, 0.1)), life: rand(0.8, 1.4), size: rand(0.06, 0.14), size1: rand(0.12, 0.22),
          shape: Shape.BUBBLE, color: C(YELLOW), color1: C(ACID), turb: 0.15 }));
        // droplets falling out of the cloud
        if (Math.random() < 0.6) fx.emit({ pos: discPoint(centre, R * 0.7, R * 0.4), vel: V(0, -0.5, 0), gravity: 6, life: 0.5, size: 0.07, size1: 0.05, shape: Shape.GLOW, color: C(YELLOW), color1: C(ACID) });
        if (ev.tier >= 2) fx.emit({ pos: discPoint(centre, R, 0.05), vel: V(0, 0.3, 0), life: 1, size: 0.15, size1: 0.03, shape: Shape.GLOW, color: C(ACID), color1: C(DARK), turb: 0.2 });
      }
      // writhing toxic tendrils at higher tiers
      if (ev.tier >= 4 && tend > 0.35) {
        tend = 0;
        const a = rand(0, TAU);
        fx.bolt(V(centre.x, R * 0.3, centre.z), ringPoint(centre, R * rand(0.7, 1.1), a, 0.05), { colA: YELLOW, colB: ACID, width: 0.12, life: 0.35, jag: 0.22, depth: 4, flicker: 0.2, regen: 0.12 });
      }
      for (const e of fx.enemiesNear(centre, R, 32)) fx.setStatus(e, 'poisoned', 0.6);
      return true;
    });
  },

  /** A poisoned enemy passes the cloud on (grows a pool at its feet). */
  infect(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const to = posOf(d.enemy || d.pos);
    if (d.from) fx.bolt(posOf(d.from).setY(0.5), V(to.x, 0.6, to.z), { colA: YELLOW, colB: ACID, width: 0.14, life: 0.3, jag: 0.18, depth: 5, flicker: 0.3 });
    if (fx.light) fx.light({ pos: V(to.x, 1, to.z), color: ACID, intensity: 16, distance: 5, life: 0.35 });
    fx.decal({ pos: to, radius: 1.0 + 0.1 * ev.tier, style: DecalStyle.STAIN, colA: YELLOW, colB: DARK, life: 2.5, fadeIn: 0.2, fadeOut: 1, intensity: 0.8 });
    fx.burst(10, () => ({ pos: V(to.x + rand(-0.4, 0.4), 0.2, to.z + rand(-0.4, 0.4)), vel: V(0, rand(0.6, 1.4), 0), life: 0.8, size: 0.1, size1: 0.2, shape: Shape.BUBBLE, color: C(YELLOW), color1: C(ACID) }));
    if (d.enemy) fx.setStatus(d.enemy, 'poisoned', 2);
  },
};
