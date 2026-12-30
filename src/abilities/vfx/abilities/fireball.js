// FIREBALL: white-hot core, orange shell, flame trail; bursts into a fire blast.
// cast { level, player, targets?: Vector3[] }
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, where, posOf, glowMaterial, ease } from './_kit.js';

const S = stats('fireball');
const CORE = 0xfff4d6, ORANGE = 0xff7a1e, GOLD = 0xffe0a0, RED = 0xc02a08, SMOKE = 0x3a3330;

export default {
  id: 'fireball',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const origin = where(d); origin.y += 1.1;
    const n = Math.min(S.count(L), 12);
    let targets = (d.targets || []).map((t) => posOf(t));
    if (!targets.length) targets = fx.enemiesNear(origin, 22, n).map((e) => e.position.clone());
    if (!targets.length) targets = [origin.clone().add(V(rand(-6, 6), 0, rand(-6, 6)))];
    launch(fx, origin, L, ev);
    for (let i = 0; i < n; i++) {
      let t = targets[i];
      if (!t) { t = targets[0].clone(); t.x += rand(-2.5, 2.5); t.z += rand(-2.5, 2.5); }
      fx.after(i * 0.09, () => bolt(fx, origin, t, L, ev));
    }
  },
};

function launch(fx, o, L, ev) {
  const c = V(o.x, 0, o.z);
  fx.burst(18 * ev.density, (i, n) => {
    const a = (i / n) * TAU * 3;
    return { pos: V(c.x + Math.cos(a) * 1.4, 0.1, c.z + Math.sin(a) * 1.4), vel: V(0, 4, 0), center: c, swirl: 6, pull: 0.85, life: 0.42, size: 0.22, size1: 0.05,
      shape: Shape.EMBER, color: C(i % 3 ? GOLD : CORE), color1: C(ORANGE), delay: (i / n) * 0.1 };
  });
  fx.decal({ pos: c, y: 0.03, radius: 1.5, style: DecalStyle.GLOW, colA: ORANGE, colB: RED, life: 0.5, fadeIn: 0, fadeOut: 0.3 });
  fx.emit({ pos: V(o.x, o.y, o.z), life: 0.2, size: 0.8, size1: 2.4, shape: Shape.STAR, color: C(GOLD), color1: C(ORANGE), fadeIn: 0 });
}

function bolt(fx, from, target, L, ev) {
  const blast = S.blast(L), speed = S.speed(L), scale = Math.min(0.85 + 0.3 * blast / 2.2, 1.6);
  const start = from.clone().add(V(0, 0, 0));
  const end = V(target.x, 1.0, target.z);
  const dist = Math.max(0.5, start.distanceTo(end));
  const flight = Math.min(2.5, dist / speed);
  const g = new THREE.Group();
  const coreMat = glowMaterial({ color: CORE, opacity: 1 });
  const shellMat = glowMaterial({ color: ORANGE, color2: GOLD, opacity: 0.6 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), coreMat);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), shellMat);
  g.add(core, shell);
  let acc = 0, acc2 = 0;
  fx.object(g, [coreMat, shellMat], {
    pos: start, life: flight, fadeIn: 0.02, fadeOut: 0, scale,
    update: (k, dt) => {
      g.position.lerpVectors(start, end, k);
      g.position.y += Math.sin(fx.time * 11) * 0.06;
      shell.scale.setScalar(1 + 0.15 * Math.sin(fx.time * 20));
      acc += dt; acc2 += dt;
      if (acc > 0.018) {
        acc = 0;
        fx.emit({ pos: g.position.clone(), vel: V(rand(-0.4, 0.4), rand(0.6, 1.4), rand(-0.4, 0.4)), drag: 2, life: rand(0.25, 0.4), size: rand(0.35, 0.6) * scale, size1: 0.08,
          shape: Shape.GLOW, color: C(Math.random() < 0.5 ? CORE : GOLD), color1: C(ORANGE) });
      }
      if (acc2 > 0.07) { acc2 = 0; fx.smokePuff({ pos: g.position.clone(), vel: V(0, 0.6, 0), life: 0.9, size: 0.35, size1: 1.2, color: C(SMOKE), color1: C(0x111111), alpha: 0.28 }); }
    },
    onEnd: () => { coreMat.dispose(); shellMat.dispose(); core.geometry.dispose(); shell.geometry.dispose(); boom(fx, V(end.x, 0, end.z), blast, ev); },
  });
  fx.light({ pos: start, follow: g, color: 0xff8a2a, intensity: 24, distance: 9, life: flight, attack: 0.02 });
}

export function boom(fx, p, blast, ev, heavy = false) {
  const k = Math.min(blast / 2.2, 2.2) * (heavy ? 1.22 : 1);
  fx.light({ pos: V(p.x, 1.5, p.z), color: 0xff8a2a, intensity: (heavy ? 85 : 62) * Math.min(k, 3), distance: blast * 4, life: heavy ? 0.55 : 0.42, attack: 0.01 });
  fx.emit({ pos: V(p.x, 0.7, p.z), life: 0.28, size: 1.2 * k, size1: Math.min(3.6 * k, 6), shape: Shape.STAR, color: C(0xfff4d6), color1: C(ORANGE), fadeIn: 0 });
  fx.burst((heavy ? 22 : 14) * ev.density, () => ({ pos: V(p.x, 0.5, p.z), vel: V(rand(-1, 1), rand(0.3, 1.3), rand(-1, 1)).normalize().multiplyScalar(rand(1.5, 4.5) * k), drag: 2.6, gravity: -1,
    life: rand(0.4, 0.7), size: rand(0.4, 0.8) * k, size1: 0.2 * k, shape: Shape.GLOW, color: C(0xfff4d6), color1: C(RED) }));
  fx.sparks(V(p.x, 0.3, p.z), Math.min(32 * k, 80) * ev.density * 0.5, { colA: 0xfff4d6, colB: RED, speed: 9 * k, life: 0.7, size: 0.1, up: 1, gravity: 9 });
  fx.shockwave(p, blast * (heavy ? 2.6 : 2.2), { colA: GOLD, colB: ORANGE, life: 0.5, width: 0.05, distort: 0.5 });
  fx.decal({ pos: p, y: 0.04, radius: blast, style: DecalStyle.RUNES, colA: GOLD, colB: ORANGE, count: 12, sides: 3, detail: 2, life: heavy ? 0.9 : 0.65, fadeIn: 0, fadeOut: 0.4, rotSpeed: 2, intensity: 0.9 });
  fx.decal({ pos: p, y: 0.02, radius: blast * 0.9, style: DecalStyle.SCORCH, colA: 0x5a2008, colB: 0x070504, life: 6, fadeIn: 0, fadeOut: 2.5, blending: 1, renderOrder: 3 });
  fx.burst(Math.min(8 * k, 20), () => ({ pos: V(p.x + rand(-0.6, 0.6), 0.4, p.z + rand(-0.6, 0.6)), vel: V(rand(-1, 1), rand(0.6, 1.6), rand(-1, 1)), life: rand(1, 1.8),
    size: 0.8 * k, size1: 2.2 * k, shape: Shape.SMOKE, color: C(SMOKE), color1: C(0x0a0908), alpha: 0.4, fadeIn: 0.1 }), 'smoke');
  fx.shake(0.14 + 0.07 * k * (heavy ? 2 : 1));
}
