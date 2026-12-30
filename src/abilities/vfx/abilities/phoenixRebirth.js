// PHOENIX REBIRTH (ULTIMATE): orange / gold / red / white-hot fire.
// A rigged Blender phoenix made of shader fire rises over the player, unfolds
// its wings (Unfold clip) into a blazing circular fire formation, then flaps
// (Flap clip) while ember feathers scatter across the field and a golden flame
// aura shields the player. At the end the bird flares, dissolves into embers
// and the player erupts in a ring-shaped flame wave that scorches the ground.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, posOf, where, ringPoint, ease, fireMaterial, ascensionBand } from './_kit.js';

const S = stats('phoenixRebirth');
const GOLD = 0xffd36b, ORANGE = 0xff7a1e, RED = 0xd8240a, WHITE = 0xfff4d8;

export default {
  id: 'phoenixRebirth',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const dur = S.duration(L), E = S.explosionRadius(L);
    const p0 = where(d); p0.y += 0;
    const scale = (0.85 + 0.14 * Math.min(ev.tier, 6)) * (1 + 0.35 * Math.min(ev.ascension, 6));

    fx.shake(0.35);
    fx.screen({ tint: ORANGE, tintAmt: 0.12, life: 0.6 });
    // golden spiral cast pulse + six embers spiralling in
    fx.burst(36 * ev.density, (i, n) => ({ pos: ringPoint(p0, 2, (i / n) * TAU * 2, 0.1), vel: V(0, 3.2, 0), center: p0, swirl: 5, pull: 0.5, life: 0.8,
      size: 0.2, size1: 0.04, shape: Shape.EMBER, color: C(WHITE), color1: C(ORANGE) }));
    // circular fire formation on the ground, revealed as the wings unfold
    fx.decal({ follow: player, radius: E * 0.65, style: DecalStyle.RUNES, colA: GOLD, colB: RED, count: 16, sides: 5, detail: ev.detail, life: dur + 0.4, fadeIn: 0.6, fadeOut: 0.4, rotSpeed: 0.7, intensity: 1.1 });
    fx.decal({ follow: player, y: 0.05, radius: E * 0.65, style: DecalStyle.SHOCK, colA: WHITE, colB: ORANGE, life: 0.9, fadeIn: 0, width: 0.05, progress: (k) => ease.out(k) });
    if (ev.tier >= 3) fx.decal({ follow: player, y: 0.06, radius: E * 0.9, style: DecalStyle.SIGIL, colA: GOLD, colB: ORANGE, count: 20, detail: ev.detail, life: dur, fadeIn: 0.8, fadeOut: 0.4, rotSpeed: -0.3, intensity: 0.6 });
    ascensionBand(fx, ev, { follow: player, radius: E * 0.65, life: dur });

    // golden flame aura on the player
    fx.volume({ geo: 'sphere', follow: player, offset: V(0, 1, 0), colA: WHITE, colB: ORANGE, fresnel: 1.8, noiseScale: 2.5, displace: 0.35, flow: 3, life: dur, fadeIn: 0.3, fadeOut: 0.3, scale: V(0.9, 1.25, 0.9) });
    fx.light({ follow: player, color: ORANGE, intensity: 35, distance: 10, life: dur + 0.2, attack: 0.3 });

    // the phoenix itself
    const mat = fireMaterial({ colA: WHITE, colB: ORANGE, colC: RED, scale: 1.6 });
    const bird = fx.assets.creature('phoenix', mat);
    let wingL = null, wingR = null;
    if (bird) {
      wingL = bird.root.getObjectByName('wing_L_2');
      wingR = bird.root.getObjectByName('wing_R_2');
      bird.actions.Unfold.setLoop(THREE.LoopOnce, 1);
      bird.actions.Unfold.clampWhenFinished = true;
      bird.actions.Unfold.play();
      fx.after(0.9, () => { bird.actions.Flap.reset().play(); bird.actions.Flap.crossFadeFrom(bird.actions.Unfold, 0.3, false); bird.actions.Flap.timeScale = 1.15; });
      const pp = new THREE.Vector3(), tipL = new THREE.Vector3(), tipR = new THREE.Vector3();
      const axis = new THREE.Vector3();
      fx.object(bird.root, [mat], {
        life: dur + 0.6, fadeIn: 0.4, fadeOut: 0.5,
        update: (k, dt, it) => {
          bird.mixer.update(dt);
          posOf(player, pp);
          const rise = ease.out(Math.min(1, it.t / 0.8));
          const ending = it.t > dur ? (it.t - dur) / 0.6 : 0;
          const s = scale * (0.4 + 0.6 * rise) * (1 + ending * 0.8);
          bird.root.scale.setScalar(s);
          bird.root.position.set(pp.x, 1.2 + 2.2 * rise * scale + Math.sin(it.t * 6.5) * 0.12 + ending * 2, pp.z - 0.4 * s);
          bird.root.rotation.set(-0.25, 0, 0);
          mat.uniforms.uDissolve.value = ending > 0 ? ending * 0.95 : 0;
          mat.uniforms.uHeat.value = 1 + ending * 1.5;
          bird.setLod(s > 1.2 || fx.q > 0.6 ? 0 : 1);
          // wingtip fire trails + feathers
          if (wingL && Math.random() < 0.8 * fx.q) {
            for (const [w, tip] of [[wingL, tipL], [wingR, tipR]]) {
              w.getWorldPosition(tip);
              axis.set(0, 1, 0).applyQuaternion(w.getWorldQuaternion(new THREE.Quaternion()));
              tip.addScaledVector(axis, 1.4 * s);
              fx.emit({ pos: tip.clone(), vel: V(rand(-0.5, 0.5), rand(-0.5, 0.5), rand(0.5, 1.5)), life: 0.5, size: 0.35 * s, size1: 0.05, shape: Shape.GLOW, color: C(GOLD), color1: C(RED) });
            }
          }
        },
        onEnd: () => mat.dispose(),
      });
    }

    // feathers of embers scatter over the battlefield; orbiting flame motes
    let acc = 0;
    fx.task((t, dt) => {
      if (t > dur) return false;
      acc += dt;
      const pp = posOf(player);
      if (acc > 0.05) {
        acc = 0;
        fx.burst(2 * ev.density, () => {
          const a = rand(0, TAU), sp = rand(2, 5);
          return { pos: V(pp.x, rand(1.5, 3.5) * scale, pp.z), vel: V(Math.cos(a) * sp, rand(-0.3, 0.6), Math.sin(a) * sp), drag: 0.8, gravity: 0.6, life: rand(1.2, 2.2),
            size: rand(0.22, 0.4) * (1 + 0.1 * ev.tier), size1: 0.08, shape: Shape.FEATHER, color: C(WHITE), color1: C(RED), spin: rand(-3, 3), turb: 0.5 };
        });
        fx.burst(3, () => {
          const a = rand(0, TAU);
          return { pos: ringPoint(pp, 1.1, a, rand(1.2, 2.0)), center: V(pp.x, 0, pp.z), swirl: 8, life: 0.45, size: 0.22, size1: 0.05, shape: Shape.EMBER, color: C(GOLD), color1: C(ORANGE) };
        });
        if (ev.tier >= 2) fx.emit({ pos: ringPoint(pp, E * 0.65, rand(0, TAU), 0.1), vel: V(0, rand(1.5, 3), 0), life: 0.7, size: 0.5, size1: 0.1, shape: Shape.GLOW, color: C(GOLD), color1: C(RED) });
      }
      return true;
    }, () => erupt(fx, player, E, ev, scale));
  },
};

function erupt(fx, player, E, ev, scale) {
  const p = posOf(player); p.y += 0;
  const big = 1 + 0.12 * Math.min(ev.tier, 6);
  fx.screen({ flash: 0xffe0a0, flashAmt: 0.6, life: 0.35, curve: (k) => Math.pow(1 - k, 2) });
  fx.screen({ tint: ORANGE, tintAmt: 0.2, life: 0.9 });
  fx.shake(0.65);
  fx.light({ pos: V(p.x, 2, p.z), color: ORANGE, intensity: 140 * big, distance: E * 3.5, life: 0.7, attack: 0.01 });
  fx.emit({ pos: V(p.x, 1.2, p.z), life: 0.35, size: E * 0.6, size1: E * 2 * big, shape: Shape.STAR, color: C(WHITE), color1: C(ORANGE), fadeIn: 0 });
  // ring-shaped flame wave: fire tongues launched outward along the circle
  const ringN = 90 * ev.density;
  fx.burst(ringN, (i, n) => {
    const a = (i / n) * TAU + rand(-0.03, 0.03);
    const sp = E * rand(1.6, 1.9);
    return { pos: V(p.x + Math.cos(a) * 0.6, rand(0.2, 0.8), p.z + Math.sin(a) * 0.6), vel: V(Math.cos(a) * sp, rand(0.5, 2.5), Math.sin(a) * sp), drag: 1.7, life: rand(0.6, 0.9),
      size: rand(0.6, 1.1) * big, size1: 0.2, shape: Shape.GLOW, color: C(WHITE), color1: C(RED) };
  });
  fx.burst(40 * ev.density, () => ({ pos: V(p.x, 1, p.z), vel: V(rand(-1, 1), rand(0.2, 1.3), rand(-1, 1)).normalize().multiplyScalar(rand(6, 16) * big), drag: 1.5, gravity: 4,
    life: rand(0.8, 1.6), size: 0.3, size1: 0.1, shape: Shape.FEATHER, color: C(WHITE), color1: C(ORANGE), spin: rand(-4, 4) }));
  fx.sparks(V(p.x, 1, p.z), 50 * ev.density, { colA: WHITE, colB: ORANGE, speed: 16 * big, life: 0.8, size: 0.14, up: 0.9, gravity: 5 });
  fx.shockwave(p, E * big, { colA: WHITE, colB: ORANGE, life: 0.7, width: 0.07, distort: 1.0 });
  fx.after(0.1, () => fx.shockwave(p, E * 0.75 * big, { colA: GOLD, colB: RED, life: 0.6, width: 0.05, distort: 0.5 }));
  fx.volume({ geo: 'sphere', pos: V(p.x, 0.6, p.z), colA: WHITE, colB: ORANGE, edge: 0xffffff, fresnel: 1.2, noiseScale: 1.8, displace: 0.4, life: 0.6, fadeIn: 0, fadeOut: 0.35,
    scaleFn: (k) => V(E * 0.7 * ease.out(k), E * 0.35 * ease.out(k), E * 0.7 * ease.out(k)), dissolve: (k) => k * 0.85 });
  fx.decal({ pos: p, y: 0.02, radius: E * 0.85, style: DecalStyle.SCORCH, colA: 0xff6a10, colB: 0x0a0604, life: 5, fadeIn: 0, fadeOut: 2.5, blending: 1, renderOrder: 3, progress: (k) => k });
  fx.decal({ pos: p, y: 0.04, radius: E * 0.9, style: DecalStyle.SIGIL, colA: GOLD, colB: ORANGE, count: 24, life: 1.2, fadeIn: 0, fadeOut: 0.8, rotSpeed: 1, intensity: 1.2 });
  fx.burst(16, () => ({ pos: V(p.x + rand(-E * 0.5, E * 0.5), 0.3, p.z + rand(-E * 0.5, E * 0.5)), vel: V(0, rand(0.5, 1.2), 0), life: rand(1.5, 2.5), size: rand(1, 1.8), size1: 3,
    shape: Shape.SMOKE, color: C(0x3a2418), color1: C(0x0a0a0a), alpha: 0.4 }), 'smoke');
  for (const e of fx.enemiesNear(p, E, 200)) fx.setStatus(e, 'burning', 1.5);
}
