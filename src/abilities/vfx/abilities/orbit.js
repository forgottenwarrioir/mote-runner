// ORBIT SWORD: glowing swords circle the player. Persistent.
// start { level, player }  -> returns a handle { positions: Vector3[] } updated every frame
// hit { pos }               -> small lavender spark burst where a sword cuts
import { THREE, stats, V, TAU, C, rand, Shape, glowMaterial, ease } from './_kit.js';

const S = stats('orbit');
let liveOrbit = null;   // the one persistent sword ring
const STEEL = 0xdfe9f5, BLUE = 0x6fb6ff, RING = 0x8fd0ff, LAV = 0xc0a0ff, PURP = 0x4a2a8a;

export default {
  id: 'orbit',
  maxLive: { start: 1, hit: 10 },
  start(fx, d) {
    const L = d.level, player = d.player;
    const n = Math.min(S.blades(L), 5), spin = S.spin(L), R = S.radius;
    const prevCount = d.prevBlades ?? n;
    const handle = { positions: [], angle: d.angle ?? 0, spin };
    const bladeMat = glowMaterial({ color: STEEL, color2: BLUE, opacity: 0.95 });
    const ringMat = glowMaterial({ color: RING, opacity: 0.45 });
    const arcMat = glowMaterial({ color: 0x7fd0ff, opacity: 0.35 });
    const geo = fx.assets.geometry('Sword', () => new THREE.ConeGeometry(0.06, 1.2, 4).rotateX(Math.PI / 2));
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 6, 96), ringMat);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const swords = [], arcs = [];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(geo, bladeMat); s.renderOrder = 10;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 4, 24, 0.95), arcMat);
      arc.rotation.x = Math.PI / 2;
      g.add(s, arc); swords.push(s); arcs.push(arc);
      handle.positions.push(V());
      if (i >= prevCount) pop(fx, handle, i);
    }
    let born = 0, litT = -1;
    liveOrbit?.kill(0.3);
    liveOrbit = fx.object(g, [bladeMat, ringMat, arcMat], {
      life: Infinity, fadeIn: 0.2, fadeOut: 0.3, follow: player,
      update: (k, dt) => {
        born += dt;
        // The glowing blades light the ground around the player.
        if (fx.light && born - litT > 0.22) { litT = born; fx.light({ follow: player, color: RING, intensity: 10 + 1.5 * n, distance: 6.5, life: 0.3, attack: 0.05 }); }
        handle.angle += spin * dt;
        ringMat.opacity = 0.38 + 0.12 * Math.sin(fx.time * 3);
        const base = g.position;
        for (let i = 0; i < n; i++) {
          const a = handle.angle + (i / n) * TAU;
          const popK = i >= prevCount ? ease.outBack(Math.min(1, born * 3)) : 1;
          const s = swords[i];
          s.position.set(Math.cos(a) * R, 1.05 + 0.07 * Math.sin(fx.time * 4 + i), Math.sin(a) * R);
          s.rotation.set(0, -a, 0.3);            // tangent to the circle, leaning outward
          s.scale.setScalar(popK);
          arcs[i].rotation.z = a - 0.95;          // afterimage trails behind the sword
          arcs[i].position.y = s.position.y;
          handle.positions[i].set(base.x + s.position.x, s.position.y, base.z + s.position.z);
        }
      },
      onEnd: () => { ring.geometry.dispose(); arcs.forEach((a) => a.geometry.dispose()); },
    });
    handle.count = n;
    return handle;
  },
  stop() { liveOrbit?.kill(0.3); liveOrbit = null; },
  hit(fx, d) {
    const p = d.pos.clone ? d.pos.clone() : V(d.pos.x, d.pos.y, d.pos.z);
    if (fx.light) fx.light({ pos: V(p.x, p.y + 0.5, p.z), color: LAV, intensity: 8, distance: 4, life: 0.2 });
    fx.burst(3, () => ({ pos: p, vel: V(rand(-3, 3), rand(0, 3), rand(-3, 3)), drag: 3, life: 0.3, size: 0.12, size1: 0.03, stretch: 1, shape: Shape.SPARK, color: C(LAV), color1: C(PURP) }));
  },
};

function pop(fx, handle, i) {
  fx.after(0.05, () => {
    const p = handle.positions[i];
    fx.emit({ pos: p.clone(), life: 0.3, size: 0.8, size1: 3.2, shape: Shape.STAR, color: C(LAV), color1: C(BLUE), fadeIn: 0 });
    fx.burst(8, () => ({ pos: p.clone(), vel: V(rand(-3, 3), rand(0, 3), rand(-3, 3)), drag: 2.5, life: 0.5, size: 0.14, size1: 0.03, shape: Shape.EMBER, color: C(LAV), color1: C(PURP) }));
  });
}
