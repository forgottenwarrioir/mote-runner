// BLADE TEMPEST: silver / white / violet / metallic blue.
// Spectral Blender swords materialise in an orbit around the player, spin up,
// then launch across a cone, each leaving an energy trail and flashing with
// fragments on the first enemy it cuts. All blades of a cast are one
// InstancedMesh draw. Higher tiers stack orbit rings and a rotating blade
// wheel; blades spin on their own axis at extreme tiers.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, posOf, where, dirOf, ascensionBand, glowMaterial, ease } from './_kit.js';

const S = stats('bladeTempest');
const SILVER = 0xdfe8ff, WHITE = 0xffffff, VIOLET = 0xa680ff, STEEL = 0x5a8cff;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

export default {
  id: 'bladeTempest',
  launch(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const count = Math.min(S.count(L), 160);
    const orbitR = S.orbitRadius(L);
    const speed = 7 + 0.3 * L;
    const dir = dirOf(d);
    const cone = Math.min(1.6, 0.6 + 0.02 * count);
    const spin = 0.35, fly = 1.2;
    const rings = ev.tier >= 2 ? 2 + (ev.tier >= 4 ? 1 : 0) : 1;
    const scale = 0.75 + 0.08 * Math.min(ev.tier, 6);

    const mat = glowMaterial({ color: SILVER, color2: VIOLET, opacity: 0.95, shimmer: 1 });
    const geo = fx.assets.geometry('Sword', () => new THREE.ConeGeometry(0.06, 1.2, 4).rotateX(Math.PI / 2));
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    const p0 = posOf(player);
    const blades = [];
    for (let i = 0; i < count; i++) {
      const ring = i % rings;
      const a0 = (i / count) * TAU * rings + ring * 0.4;
      const launchDir = dir.clone().applyAxisAngle(Y, (count > 1 ? i / (count - 1) - 0.5 : 0) * cone);
      blades.push({ ring, a0, r: orbitR * (1 + ring * 0.35), h: 1.0 + ring * 0.35, launchDir, pos: new THREE.Vector3(), hit: false, delay: (i / count) * 0.15 });
    }
    // trails for a handful of blades (ribbons are not instanced)
    const trailTargets = [];
    const nTrails = Math.min(count, 8 + ev.tier * 2);
    for (let i = 0; i < nTrails; i++) {
      const o = new THREE.Object3D();
      trailTargets.push({ o, b: blades[Math.floor((i / nTrails) * count)], tr: fx.trail({ target: o, width: 0.22 * scale, life: 0.25, colA: WHITE, colB: VIOLET, core: 0.15 }) });
    }
    fx.decal({ follow: player, radius: orbitR * 1.3, style: DecalStyle.RUNES, colA: SILVER, colB: STEEL, count: Math.min(count, 24), sides: 8, detail: ev.detail, life: spin + 0.3, fadeIn: 0.05, fadeOut: 0.25, rotSpeed: 4, intensity: 0.8 });
    ascensionBand(fx, ev, { follow: player, radius: orbitR * 1.3, life: spin + 0.3 });
    // blade wheel behind the player at extreme tiers
    if (ev.tier >= 5) fx.decal({ follow: player, offset: dir.clone().multiplyScalar(-0.8).add(V(0, 2.2, 0)), radius: orbitR * 1.2, style: DecalStyle.SIGIL, colA: SILVER, colB: VIOLET, count: 16, life: spin + fly, fadeIn: 0.1, fadeOut: 0.4, rotSpeed: 3, orient: new THREE.Quaternion().setFromUnitVectors(Y, dir.clone().negate()), intensity: 0.8 });

    const pp = new THREE.Vector3();
    let litT = -1;
    fx.object(mesh, [mat], {
      life: spin + fly + 0.15, fadeIn: 0.08, fadeOut: 0.3,
      update: (k, dt, it) => {
        const t = it.t;
        // The spinning spectral blades light the area around the player.
        if (fx.light && t - litT > 0.2) { litT = t; fx.light({ follow: player, color: VIOLET, intensity: 16, distance: 8, life: 0.28, attack: 0.04 }); }
        posOf(player, pp);
        for (let i = 0; i < count; i++) {
          const b = blades[i];
          let sc = scale * ease.outBack(Math.min(1, t / 0.18));
          if (t < spin + b.delay) {
            const a = b.a0 + t * (8 + b.ring * 2) * (b.ring % 2 ? -1 : 1);
            b.pos.set(pp.x + Math.cos(a) * b.r, b.h + Math.sin(t * 6 + i) * 0.05, pp.z + Math.sin(a) * b.r);
            // point blades along the orbit tangent, tilted toward the launch direction as the spin ends
            const tang = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(b.ring % 2 ? -1 : 1);
            const f = Math.min(1, t / (spin + b.delay));
            tang.lerp(b.launchDir, f * f).normalize();
            _q.setFromUnitVectors(Z, tang);
            b.start = b.pos.clone();
          } else {
            const ft = t - spin - b.delay;
            b.pos.copy(b.start).addScaledVector(b.launchDir, speed * ft);
            _q.setFromUnitVectors(Z, b.launchDir);
            if (ev.tier >= 6) _q.multiply(_q2.setFromAxisAngle(Z, ft * 20));
            sc *= ft > fly - 0.3 ? Math.max(0, (fly - ft) / 0.3) : 1;
            if (!b.hit && Math.random() < fx.q) {
              const foe = fx.enemiesNear(b.pos, 0.7, 1)[0];
              if (foe) { b.hit = true; cut(fx, b.pos.clone(), b.launchDir, ev); }
            }
            if (Math.random() < 0.25 * fx.q) fx.emit({ pos: b.pos.clone(), vel: b.launchDir.clone().multiplyScalar(-1.5), life: 0.25, size: 0.06, size1: 0.01, stretch: 1, shape: Shape.SPARK, color: C(WHITE), color1: C(VIOLET) });
          }
          _m.compose(b.pos, _q, _s.set(sc, sc, sc));
          mesh.setMatrixAt(i, _m);
        }
        mesh.instanceMatrix.needsUpdate = true;
        for (const tt of trailTargets) tt.o.position.copy(tt.b.pos);
      },
      onEnd: () => { trailTargets.forEach((t) => t.tr.stop()); mat.dispose(); mesh.dispose(); },
    });
    fx.after(spin, () => {
      fx.burst(12, () => ({ pos: posOf(player).add(V(0, 1.1, 0)), vel: dir.clone().multiplyScalar(rand(4, 8)).add(V(rand(-2, 2), rand(-0.5, 1), rand(-2, 2))), drag: 3, life: 0.3, size: 0.08, size1: 0.01, stretch: 1.5, shape: Shape.SPARK, color: C(WHITE), color1: C(STEEL) }));
    });
  },
};

function cut(fx, p, dir, ev) {
  if (fx.light) fx.light({ pos: p.clone(), color: VIOLET, intensity: 14, distance: 6, life: 0.2 });
  fx.emit({ pos: p, life: 0.12, size: 0.9, size1: 1.5, shape: Shape.STAR, color: C(WHITE), color1: C(VIOLET), fadeIn: 0 });
  fx.burst(6, () => ({ pos: p.clone(), vel: dir.clone().multiplyScalar(rand(1, 3)).add(V(rand(-2, 2), rand(0, 2), rand(-2, 2))), drag: 2, gravity: 5, life: 0.4, size: 0.08, size1: 0.02, shape: Shape.SHARD, color: C(SILVER), color1: C(STEEL), spin: rand(-8, 8) }));
}
