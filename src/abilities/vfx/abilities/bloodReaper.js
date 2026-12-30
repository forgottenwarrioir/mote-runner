// BLOOD REAPER: deep crimson / dark red / black.
// A spectral Blender scythe sweeps through the target leaving a blood-red
// trail and dark smoke; crimson fragments fly back into the player and a red
// heal glow pulses. Higher tiers add more blades and a looming reaper wraith.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, where, posOf, model, glowMaterial, energyMaterial } from './_kit.js';

const S = stats('bloodReaper');
const CRIMSON = 0xff1a2e, BLOOD = 0x8a0010, DARK = 0x200004, HOT = 0xffb0a0;
let lastProc = -1;

export default {
  id: 'bloodReaper',
  proc(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const pp = posOf(player);
    const tgt = d.target ? posOf(d.target) : V(pp.x + rand(-2, 2), 0, pp.z + rand(-2, 2));
    const light = fx.time - lastProc < 0.2;   // frequent procs at high level: keep each one lighter
    lastProc = fx.time;
    const blades = light ? 1 : Math.min(1 + Math.floor(ev.tier / 2) + (ev.ascension ? 1 : 0), 5);
    const others = blades > 1 ? fx.enemiesNear(pp, S.radius(L), blades - 1).map((e) => posOf(e)) : [];
    const strikes = [tgt, ...others];
    while (strikes.length < blades) strikes.push(tgt.clone().add(V(rand(-0.6, 0.6), 0, rand(-0.6, 0.6))));

    strikes.forEach((t, i) => fx.after(i * 0.05, () => slash(fx, pp, t, ev, light)));
    heal(fx, player, strikes[0], ev, light);

    // the reaper looms behind the player at high tiers
    if (ev.tier >= 4 && !light) {
      const mat = energyMaterial({ colA: CRIMSON, colB: DARK, fresnel: 1.6, noiseScale: 3, flow: 2, opacity: 0.7 });
      const back = tgt.clone().sub(pp).setY(0).normalize().multiplyScalar(-0.9);
      model(fx, 'Wraith', mat, {
        follow: player, offset: V(back.x, 0.2, back.z), life: 0.7, fadeIn: 0.12, fadeOut: 0.35, scale: 1.4 + 0.12 * Math.min(ev.tier, 6),
        update: (k, dt, it) => { it.obj.lookAt(tgt.x, it.obj.position.y, tgt.z); it.obj.position.y += k * 0.3; },
      });
    }
  },
};

function slash(fx, from, to, ev, light) {
  const dir = to.clone().sub(from).setY(0);
  const dist = Math.max(0.5, dir.length());
  dir.normalize();
  const side = V(-dir.z, 0, dir.x);
  const scale = 1.3 + 0.15 * Math.min(ev.tier, 6);
  const mat = glowMaterial({ color: CRIMSON, color2: HOT, opacity: 0.95, shimmer: 0.8 });
  const tip = new THREE.Object3D();
  const sweep = 0.28;
  const it = model(fx, 'Scythe', mat, {
    life: sweep + 0.15, fadeIn: 0.04, fadeOut: 0.15, scale,
    update: (k, dt, it) => {
      const s = Math.min(1, it.t / sweep);
      const a = -1.3 + 2.6 * s;                                          // arc across the target
      const centre = from.clone().addScaledVector(dir, Math.min(dist, 2.5) * 0.8);
      it.obj.position.copy(centre).addScaledVector(side, Math.sin(a) * 1.1 * scale).addScaledVector(dir, Math.cos(a) * 0.6).setY(1.0);
      it.obj.lookAt(it.obj.position.clone().add(dir.clone().applyAxisAngle(V(0, 1, 0), -a)));
      tip.position.copy(it.obj.position).addScaledVector(dir.clone().applyAxisAngle(V(0, 1, 0), -a), 0.9 * scale);
      if (!light && Math.random() < 0.6) fx.smokePuff({ pos: it.obj.position.clone(), vel: V(rand(-0.3, 0.3), 0.4, rand(-0.3, 0.3)), life: 0.6, size: 0.35, size1: 0.8, color: C(BLOOD), color1: C(DARK), alpha: 0.5 });
    },
  });
  const tr = fx.trail({ target: tip, width: 0.45 * scale, life: 0.22, colA: HOT, colB: CRIMSON, core: 0.15 });
  fx.after(sweep + 0.05, () => tr.stop());

  fx.after(sweep * 0.5, () => {
    const hit = V(to.x, 0.9, to.z);
    fx.emit({ pos: hit, life: 0.16, size: 1.4 * scale, size1: 2.2 * scale, shape: Shape.STAR, color: C(HOT), color1: C(CRIMSON), fadeIn: 0 });
    fx.sparks(hit, light ? 5 : 12, { colA: HOT, colB: BLOOD, speed: 6, life: 0.35, size: 0.08 });
    fx.decal({ pos: to, y: 0.03, radius: 0.9 * scale, style: DecalStyle.SHOCK, colA: CRIMSON, colB: BLOOD, life: 0.3, fadeIn: 0, width: 0.08, progress: (q) => 1 - Math.pow(1 - q, 2) });
    if (!light) fx.light({ pos: hit, color: CRIMSON, intensity: 15, distance: 5, life: 0.25 });
  });
}

function heal(fx, player, from, ev, light) {
  const pp = posOf(player);
  const centre = V(pp.x, 1.0, pp.z);
  // crimson fragments travel from the victim back into the player (GPU pull to centre)
  fx.after(0.15, () => {
    fx.burst((light ? 4 : 8) * ev.density, () => {
      const p = V(from.x + rand(-0.3, 0.3), rand(0.6, 1.3), from.z + rand(-0.3, 0.3));
      return { pos: p, vel: V(rand(-1, 1), rand(1, 2.5), rand(-1, 1)), drag: 3, center: centre, pull: 1, swirl: rand(-3, 3), life: rand(0.4, 0.6),
        size: 0.14, size1: 0.06, shape: Shape.GLOW, color: C(HOT), color1: C(CRIMSON) };
    });
  });
  fx.after(0.6, () => {
    fx.volume({ geo: 'sphere', follow: player, offset: V(0, 1, 0), colA: HOT, colB: CRIMSON, fresnel: 2.5, noiseScale: 3, life: 0.45, fadeIn: 0.05, fadeOut: 0.35,
      scaleFn: (k) => 0.7 + 0.5 * k });
    fx.decal({ follow: player, radius: 1.1, style: DecalStyle.RUNES, colA: CRIMSON, colB: DARK, count: 8, sides: 3, life: 0.6, fadeIn: 0.05, fadeOut: 0.4, rotSpeed: 2.5, intensity: 0.8 });
    if (!light) fx.burst(6, () => ({ pos: V(pp.x + rand(-0.4, 0.4), 0.3, pp.z + rand(-0.4, 0.4)), vel: V(0, rand(1.2, 2), 0), life: 0.7, size: 0.1, size1: 0.02, shape: Shape.EMBER, color: C(HOT), color1: C(CRIMSON) }));
  });
}
