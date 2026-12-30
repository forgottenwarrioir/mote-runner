// METEOR STRIKE: warning circles, then burning rocks fall and leave smoking craters.
// cast { level, player, targets?: Vector3[] }
import { THREE, stats, V, C, rand, Shape, DecalStyle, where, posOf, glowMaterial, ease } from './_kit.js';
import { boom } from './fireball.js';

const S = stats('meteor');
const ORANGE = 0xff6a1e, AMBER = 0xffb040, CREAM = 0xffd08a, RED = 0xb02008, ROCK = 0x2c1c14, SMOKE = 0x3a3330;

export default {
  id: 'meteor',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const o = where(d); o.y += 0;
    const n = Math.min(S.count(L), 10);
    let targets = (d.targets || []).map((t) => posOf(t));
    if (!targets.length) targets = fx.enemiesNear(o, 24, 1).map((e) => e.position.clone());
    if (!targets.length) targets = [o.clone().add(V(rand(-6, 6), 0, rand(-6, 6)))];
    sigil(fx, o, L, ev);
    for (let i = 0; i < n; i++) {
      let t = targets[i];
      if (!t) { const a = rand(0, Math.PI * 2), r = rand(1.4, 2.3); t = targets[0].clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); }
      fx.after(i * 0.16, () => drop(fx, V(t.x, 0, t.z), L, ev));
    }
  },
};

function sigil(fx, o, L, ev) {
  fx.decal({ pos: o, y: 0.04, radius: 1.45, style: DecalStyle.RUNES, colA: AMBER, colB: ORANGE, count: 14, sides: 3, detail: 2, life: 0.8, fadeIn: 0.05, fadeOut: 0.4, rotSpeed: 2,
    progress: (k) => Math.min(1, k * 3) });
  fx.emit({ pos: V(o.x, 1, o.z), life: 0.3, size: 1.5, size1: Math.min(3 + 0.5 * L, 7), shape: Shape.STAR, color: C(CREAM), color1: C(ORANGE), fadeIn: 0 });
  fx.burst(24 * ev.density, (i, n) => ({ pos: V(o.x + rand(-0.3, 0.3), 0.2, o.z + rand(-0.3, 0.3)), vel: V(rand(-0.3, 0.3), rand(3, 5.6), rand(-0.3, 0.3)), drag: 0.6,
    life: rand(0.5, 0.8), size: 0.25, size1: 0.06, shape: Shape.EMBER, color: C(0xffffff), color1: C(RED), delay: (i / n) * 0.55 }));
}

function drop(fx, tp, L, ev) {
  const blast = S.blast(L), speed = S.fall(L), size = Math.min(0.9 + 0.35 * blast / 2.6, 1.6);
  const start = V(tp.x + rand(-1.5, 1.5), 11, tp.z - rand(5, 7));
  const flight = start.distanceTo(tp) / speed;
  fx.decal({ pos: tp, y: 0.05, radius: blast, style: DecalStyle.RUNES, colA: ORANGE, colB: RED, count: 12, sides: 4, detail: 2, life: flight, fadeIn: 0.1, fadeOut: 0.05, rotSpeed: 0.8,
    progress: () => 1 });
  fx.shockwave(tp, blast * 2.0, { colA: ORANGE, colB: RED, life: flight, width: 0.03, distort: 0 });

  const rockMat = new THREE.MeshStandardMaterial({ color: ROCK, emissive: 0xff4a10, emissiveIntensity: 1.2, flatShading: true, roughness: 0.9 });
  const glowMat = glowMaterial({ color: ORANGE, color2: AMBER, opacity: 0.55 });
  const g = new THREE.Group();
  const rock = fx.assets.mesh('Meteor', rockMat, () => new THREE.IcosahedronGeometry(0.62, 0));
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), glowMat);
  g.add(rock, halo);
  const dir = tp.clone().sub(start).normalize();
  const axis = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
  let acc = 0, acc2 = 0;
  fx.object(g, [glowMat], {
    pos: start, life: flight, fadeIn: 0.05, fadeOut: 0, scale: size,
    update: (k, dt) => {
      g.position.lerpVectors(start, tp, k);
      rock.rotateOnAxis(axis, dt * 4);
      acc += dt; acc2 += dt;
      if (acc > 0.016) {
        acc = 0;
        const back = g.position.clone().addScaledVector(dir, -size * 0.6);
        fx.emit({ pos: back, vel: dir.clone().multiplyScalar(-rand(2, 4)), drag: 2, life: rand(0.3, 0.5), size: size * rand(0.7, 1.1), size1: size * 0.25, shape: Shape.GLOW, color: C(0xffffff), color1: C(RED) });
      }
      if (acc2 > 0.045) { acc2 = 0; fx.smokePuff({ pos: g.position.clone(), vel: V(0, 0.4, 0), life: 1.3, size: 0.5, size1: 2.0, color: C(SMOKE), color1: C(0x0a0806), alpha: 0.4 }); }
    },
    onEnd: () => { rockMat.dispose(); halo.geometry.dispose(); impact(fx, tp, blast, ev); },
  });
  fx.light({ pos: start, follow: g, color: ORANGE, intensity: 30, distance: 14, life: flight, attack: 0.02 });
}

function impact(fx, p, blast, ev) {
  boom(fx, p, blast, ev, true);
  // flame pillar
  fx.burst(9, (i, n) => { const a = (i / n) * Math.PI * 2; return { pos: V(p.x + Math.cos(a) * 0.5, 0.3, p.z + Math.sin(a) * 0.5), vel: V(0, rand(4.5, 9), 0), drag: 1.8,
    life: rand(0.5, 0.8), size: rand(0.7, 1.1), size1: 0.2, shape: Shape.GLOW, color: C(0xffffff), color1: C(RED), delay: i * 0.02 }; });
  // crater: burnt pit with glowing cracks that fades after 60 s
  const R = blast * 0.82;
  fx.decal({ pos: p, y: 0.025, radius: R, style: DecalStyle.SCORCH, colA: 0x2a1408, colB: 0x050403, life: 60, fadeIn: 0, fadeOut: 2.5, blending: 1, renderOrder: 3 });
  fx.decal({ pos: p, y: 0.035, radius: R * 1.2, style: DecalStyle.CRACKS, colA: AMBER, colB: RED, count: 7, life: 60, fadeIn: 0, fadeOut: 2.5, progress: (q) => Math.min(1, q * 200), intensity: 0.8 });
  let acc = 0;
  fx.task((t, dt) => {
    acc += dt;
    if (acc > 0.35) {
      acc = 0;
      fx.emit({ pos: V(p.x + rand(-R, R) * 0.5, 0.1, p.z + rand(-R, R) * 0.5), vel: V(0, rand(0.4, 1), 0), life: rand(0.8, 1.4), size: 0.08, shape: Shape.EMBER, color: C(AMBER), color1: C(RED), turb: 0.3 });
      if (Math.random() < 0.4) fx.smokePuff({ pos: V(p.x, 0.2, p.z), vel: V(0, 0.5, 0), life: 2, size: 0.4, size1: 1.6, color: C(SMOKE), color1: C(0x0a0806), alpha: 0.18 });
    }
    return t < 57.5;
  });
}
