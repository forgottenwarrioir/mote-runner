// DRAGON'S WRATH (ULTIMATE): fiery gold / crimson / orange / black.
// A burning dimensional portal tears open behind the player and a rigged
// Blender dragon of living fire (Fly clip) bursts out, sweeps low across the
// battlefield along the facing direction, opens its jaws (Breath clip) and
// pours a cone of fire onto the ground. Fire fronts race along the path at the
// mechanic's 9 m/s, exploding as they go. The dragon finally dissolves into
// embers and smoke and the portal snaps shut.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, posOf, where, dirOf, ascensionBand, fireMaterial, voidMaterial, ease } from './_kit.js';

const S = stats('dragonsWrath');
const GOLD = 0xffd060, ORANGE = 0xff6a10, CRIMSON = 0xc01020, BLACK = 0x0a0204, WHITE = 0xfff0c8;

export default {
  id: 'dragonsWrath',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const p0 = where(d); p0.y += 0;
    const dir = dirOf(d);
    const range = S.range(L), waves = Math.min(S.waves(L), 8);
    const size = S.size(L);
    // grows with level and ascension, but stops before it fills the camera
    const scale = Math.min(4.2, (0.9 + 0.45 * Math.log2(size + 1)) * (1 + 0.25 * Math.min(ev.ascension, 6)));
    const portalPos = p0.clone().addScaledVector(dir, -3).setY(2.2 + scale * 0.6);
    const flyTime = range / 9 + 1.2;
    const total = 0.7 + flyTime + 0.8;

    fx.screen({ darken: 0.35, tint: 0x4a0a02, tintAmt: 0.1, life: total, curve: (k) => Math.min(1, k * 8) * (k > 0.8 ? (1 - k) * 5 : 1) });
    fx.shake(0.45);
    portal(fx, portalPos, dir, scale, ev, total);

    // ---- the dragon
    const mat = fireMaterial({ colA: 0xffe6b0, colB: ORANGE, colC: CRIMSON, scale: 1.3 });
    const dragon = fx.assets.creature('dragon', mat);
    const path = (u) => {            // emerges from the portal, dives low, sweeps forward, climbs away
      const p = portalPos.clone().addScaledVector(dir, u * (range + 6));
      p.y = THREE.MathUtils.lerp(portalPos.y, 2.6 + scale * 0.5, ease.out(Math.min(1, u * 2.5))) + Math.max(0, u - 0.8) * 10;
      return p;
    };
    const head = new THREE.Vector3();
    let breathing = false;
    if (dragon) {
      const fly = dragon.actions.Fly; fly.timeScale = 1.2; fly.play();
      const breath = dragon.actions.Breath; breath.setLoop(THREE.LoopOnce, 1); breath.clampWhenFinished = true;
      const headBone = dragon.root.getObjectByName('head');
      const look = new THREE.Vector3();
      fx.object(dragon.root, [mat], {
        pos: portalPos, life: flyTime + 0.7, fadeIn: 0.3, fadeOut: 0.6,
        update: (k, dt, it) => {
          dragon.mixer.update(dt);
          const u = Math.max(0, (it.t - 0.35) / flyTime);
          const p = path(u);
          dragon.root.position.copy(p);
          look.copy(path(Math.min(1.2, u + 0.02)));
          dragon.root.lookAt(look);
          const grow = ease.outBack(Math.min(1, it.t / 0.6));
          dragon.root.scale.setScalar(scale * Math.max(0.05, grow));
          dragon.setLod(fx.q > 0.55 ? 0 : 1);
          const ending = Math.max(0, (it.t - flyTime) / 0.7);
          mat.uniforms.uDissolve.value = ending * 0.97;
          mat.uniforms.uHeat.value = 0.85 + (breathing ? 0.3 : 0) + ending * 0.5;
          if (headBone) headBone.getWorldPosition(head);
          else head.copy(p).addScaledVector(dir, 4 * scale);
          if (!breathing && u > 0.08 && u < 0.75) { breathing = true; breath.reset().play(); }
          if (breathing && u >= 0.75) { breathing = false; breath.fadeOut(0.3); }
          // fiery body trail
          if (Math.random() < 0.9 * fx.q) {
            const tail = p.clone().addScaledVector(dir, -rand(1, 5) * scale).add(V(rand(-0.5, 0.5), rand(-0.3, 0.3), rand(-0.5, 0.5)).multiplyScalar(scale));
            fx.emit({ pos: tail, vel: V(rand(-0.5, 0.5), rand(0, 1), rand(-0.5, 0.5)), life: rand(0.5, 0.9), size: rand(0.5, 1.0) * scale, size1: 0.1, shape: Shape.GLOW, color: C(GOLD), color1: C(CRIMSON) });
            if (Math.random() < 0.3) fx.smokePuff({ pos: tail, vel: V(0, 0.6, 0), life: 1.5, size: 0.8 * scale, size1: 2 * scale, color: C(0x2a0c06), color1: C(BLACK), alpha: 0.35 });
          }
          if (ending > 0 && Math.random() < 0.8) fx.emit({ pos: p.clone().add(V(rand(-3, 3), rand(-1, 1), rand(-3, 3)).multiplyScalar(scale)), vel: V(rand(-1, 1), rand(0.5, 2), rand(-1, 1)), life: 1.2, size: 0.2, size1: 0.02, shape: Shape.EMBER, color: C(WHITE), color1: C(ORANGE) });
        },
        onEnd: () => mat.dispose(),
      });
    }

    // ---- fire breath: cone from the jaws to the ground ahead + stream of flame
    let acc = 0, boom = 0;
    fx.task((t, dt) => {
      if (t > flyTime + 0.3) return false;
      if (!breathing) return true;
      acc += dt; boom += dt;
      const target = head.clone().addScaledVector(dir, 5 * scale); target.y = 0;
      const bdir = target.clone().sub(head).normalize();
      if (acc > 0.02) {
        acc = 0;
        fx.burst(4 * ev.density, () => {
          const v = bdir.clone().add(V(rand(-0.15, 0.15), rand(-0.1, 0.1), rand(-0.15, 0.15))).normalize().multiplyScalar(rand(14, 20));
          return { pos: head.clone(), vel: v, drag: 1.6, life: rand(0.35, 0.55), size: rand(0.4, 0.7) * scale, size1: rand(1.2, 2) * scale, shape: Shape.GLOW, color: C(WHITE), color1: C(CRIMSON) };
        });
      }
      if (boom > 0.22) {
        boom = 0;
        explode(fx, target, scale * 0.9, ev, false);
      }
      return true;
    });

    // ---- fire fronts racing along the path (the mechanic's waves)
    for (let w = 0; w < waves; w++) {
      fx.after(0.7 + w * 0.4, () => fireWave(fx, p0.clone().addScaledVector(dir, 2), dir, range, scale, ev, w === waves - 1));
    }
  },
};

function portal(fx, pos, dir, scale, ev, total) {
  const face = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
  const R = 2.4 * scale;
  const openFn = (k, it) => R * ease.outBack(Math.min(1, it.t / 0.45)) * (it.t > total - 0.4 ? Math.max(0.01, (total - it.t) / 0.4) : 1);
  const vm = voidMaterial({ edge: ORANGE });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), vm);
  disc.quaternion.copy(face);
  disc.renderOrder = 6;
  fx.object(disc, [vm], { pos, life: total, fadeIn: 0.1, fadeOut: 0.3, scaleFn: (k, it) => openFn(k, it) * 0.85, onEnd: () => { disc.geometry.dispose(); vm.dispose(); } });
  fx.decal({ pos, y: 0, radius: R, style: DecalStyle.VORTEX, colA: GOLD, colB: CRIMSON, count: 5, inner: 0.7, life: total, fadeIn: 0.1, fadeOut: 0.3, rotSpeed: 2, orient: face, scaleFn: openFn, intensity: 1.2 });
  fx.decal({ pos, y: 0, radius: R * 1.25, style: DecalStyle.RUNES, colA: ORANGE, colB: CRIMSON, count: 16, sides: 5, detail: ev.detail, life: total, fadeIn: 0.2, fadeOut: 0.3, rotSpeed: -1, orient: face, scaleFn: (k, it) => openFn(k, it) * 1.25 });
  ascensionBand(fx, ev, { pos: pos.clone().setY(0), radius: 4 * scale, life: total });
  fx.distort({ pos, radius: R * 1.3, strength: 0.4, kind: DistortKind.TEAR, life: total });
  fx.light({ pos, color: ORANGE, intensity: 50, distance: 14, life: total, attack: 0.3 });
  let acc = 0;
  fx.task((t, dt) => {
    acc += dt;
    if (acc > 0.03) {
      acc = 0;
      const a = rand(0, TAU);
      const right = V(1, 0, 0).applyQuaternion(face), fwd = V(0, 0, 1).applyQuaternion(face);
      const p = pos.clone().addScaledVector(right, Math.cos(a) * R).addScaledVector(fwd, Math.sin(a) * R);
      fx.emit({ pos: p, vel: dir.clone().multiplyScalar(rand(0.5, 2)).add(V(0, rand(0.5, 1.5), 0)), center: pos, swirl: 0, life: 0.6, size: rand(0.3, 0.6), size1: 0.05, shape: Shape.GLOW, color: C(GOLD), color1: C(CRIMSON) });
    }
    return t < total - 0.3;
  });
}

function fireWave(fx, start, dir, range, scale, ev, last) {
  const life = range / 9;
  const side = V(-dir.z, 0, dir.x);
  const halfW = 1.2 + 0.25 * scale;
  let acc = 0, ring = 0, boom = 0;
  fx.task((t, dt) => {
    if (t > life) { if (last) explode(fx, start.clone().addScaledVector(dir, range), scale * 1.6, ev, true); return false; }
    const front = start.clone().addScaledVector(dir, 9 * t);
    acc += dt; ring += dt; boom += dt;
    if (acc > 0.025) {
      acc = 0;
      fx.burst(5 * ev.density, () => ({ pos: front.clone().addScaledVector(side, rand(-halfW, halfW)).setY(rand(0.1, 0.5)), vel: V(0, rand(1.5, 3.5), 0).addScaledVector(dir, rand(1, 3)), drag: 1.2,
        life: rand(0.4, 0.7), size: rand(0.5, 0.9), size1: 0.1, shape: Shape.GLOW, color: C(GOLD), color1: C(CRIMSON) }));
      fx.emit({ pos: front.clone().addScaledVector(side, rand(-halfW, halfW)).setY(0.1), vel: V(0, rand(1, 2), 0), life: 1, size: 0.12, shape: Shape.EMBER, color: C(WHITE), color1: C(ORANGE), turb: 0.3 });
    }
    if (ring > 0.08) {
      ring = 0;
      fx.decal({ pos: front, y: 0.03, radius: halfW * 1.1, style: DecalStyle.SHOCK, colA: GOLD, colB: CRIMSON, life: 0.4, fadeIn: 0, width: 0.07 });
      fx.decal({ pos: front, y: 0.02, radius: halfW, style: DecalStyle.SCORCH, colA: 0xff4a00, colB: 0x0a0503, life: 3, fadeIn: 0, fadeOut: 1.4, blending: 1, renderOrder: 3, progress: (k) => k });
    }
    if (boom > 0.35) { boom = 0; explode(fx, front.clone().addScaledVector(side, rand(-halfW, halfW)), scale * 0.7, ev, false); }
    for (const e of fx.enemiesNear(front, halfW, 16)) fx.setStatus(e, 'burning', 1.2);
    return true;
  });
}

function explode(fx, p, k, ev, big) {
  const q = V(p.x, 0.4, p.z);
  fx.emit({ pos: q, life: 0.25, size: 1.5 * k, size1: 4 * k, shape: Shape.STAR, color: C(WHITE), color1: C(ORANGE), fadeIn: 0 });
  fx.burst((big ? 40 : 12) * ev.density, () => ({ pos: q.clone(), vel: V(rand(-1, 1), rand(0.4, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(2, 6) * k), drag: 2.2, gravity: -1,
    life: rand(0.4, 0.8), size: rand(0.6, 1.1) * k, size1: 0.2, shape: Shape.GLOW, color: C(WHITE), color1: C(CRIMSON) }));
  fx.sparks(q, big ? 30 : 8, { colA: WHITE, colB: ORANGE, speed: 9 * k, life: 0.5, size: 0.1 });
  fx.shockwave(V(p.x, 0, p.z), 2.2 * k, { colA: GOLD, colB: CRIMSON, life: 0.4, width: 0.06, distort: big ? 0.9 : 0.3 });
  fx.burst(big ? 8 : 2, () => ({ pos: q.clone(), vel: V(rand(-0.4, 0.4), rand(1, 2), rand(-0.4, 0.4)), life: rand(1.5, 2.5), size: 1 * k, size1: 2.5 * k, shape: Shape.SMOKE, color: C(0x2a1810), color1: C(BLACK), alpha: 0.45 }), 'smoke');
  if (big || Math.random() < 0.4) fx.light({ pos: V(p.x, 2, p.z), color: ORANGE, intensity: big ? 100 : 30, distance: 8 * k, life: 0.35, attack: 0.01 });
  if (big) { fx.shake(0.5); fx.screen({ flash: 0xffc890, flashAmt: 0.4, life: 0.3 }); }
}
