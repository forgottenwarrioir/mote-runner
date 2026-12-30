// METEOR STORM (ULTIMATE): burning orange / bright yellow / red / white-hot.
// The sky darkens and glows red, a summoning sigil and fire column rise around
// the player, then cratered Blender meteors with lava-crack shaders tumble in
// from the sky with fire trails and smoke. Every impact is a fire blast with a
// shockwave, flying Blender rock chunks, rising smoke and burning ground. The
// final meteor is far larger and ends the storm with a white-hot blast.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, posOf, where, ringPoint, ascensionBand, ease, energyMaterial } from './_kit.js';
import { lavaRockMaterial } from '../core/materials.js';

const S = stats('meteorStorm');
const WHITE = 0xfff6d8, YELLOW = 0xffd23a, ORANGE = 0xff6a10, RED = 0xc81e05, SMOKE = 0x2a1c16;

export default {
  id: 'meteorStorm',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const p0 = where(d); p0.y += 0;
    const count = S.count(L);
    const visual = Math.min(count, 18 + 4 * ev.tier);         // full meteors; the rest fall as fiery streaks
    let targets = (d.targets || []).map((t) => posOf(t));
    if (!targets.length) targets = fx.enemiesNear(p0, 18, count).map((e) => posOf(e));
    while (targets.length < count) targets.push(V(p0.x + rand(-9, 9), 0, p0.z + rand(-9, 9)));
    const span = 0.6 + count * 0.12;
    const total = 0.9 + Math.min(span, 0.9 + visual * 0.12) + 0.6;

    // atmosphere: the sky darkens, a red glow gathers overhead
    fx.screen({ darken: 0.55, tint: 0x5a1004, tintAmt: 0.14, life: total + 0.8, curve: (k) => Math.min(1, k * 6) * (k > 0.8 ? (1 - k) * 5 : 1) });
    fx.shake(0.4);
    fx.burst(40, () => ({ pos: V(p0.x + rand(-12, 12), rand(7, 11), p0.z + rand(-12, 6)), life: rand(0.8, 1.6), size: rand(0.2, 0.5), shape: Shape.GLOW, color: C(YELLOW), color1: C(RED), fadeIn: 0.4, delay: rand(0, 0.8) }));
    // summoning sigil + fire column around the player
    fx.decal({ pos: p0, radius: 3.2, style: DecalStyle.SIGIL, colA: YELLOW, colB: RED, count: 18, detail: ev.detail, life: total, fadeIn: 0.3, fadeOut: 0.6, rotSpeed: 0.8, intensity: 1.1 });
    fx.decal({ pos: p0, y: 0.05, radius: 2.2, style: DecalStyle.RUNES, colA: ORANGE, colB: RED, count: 12, sides: 6, detail: ev.detail, life: total, fadeIn: 0.3, fadeOut: 0.6, rotSpeed: -1.4 });
    ascensionBand(fx, ev, { pos: p0, radius: 3.2, life: total });
    fx.beam({ from: V(p0.x, 0, p0.z), dir: V(0, 1, 0), length: 9, width: 1.1, colA: WHITE, colB: ORANGE, scroll: -5, freq: 3, life: 0.9, fadeIn: 0.1, fadeOut: 0.5 });
    fx.burst(50 * ev.density, (i, n) => ({ pos: ringPoint(p0, rand(0.6, 1.4), rand(0, TAU), 0.1), vel: V(0, rand(5, 9), 0), center: p0, swirl: 4, life: rand(0.5, 0.9), size: rand(0.3, 0.6), size1: 0.05, shape: Shape.GLOW, color: C(WHITE), color1: C(RED) }));

    for (let i = 0; i < count; i++) {
      const t0 = 0.9 + i * 0.12;
      if (i >= visual && i !== count - 1) {
        fx.after(t0, () => streak(fx, targets[i], ev));
        continue;
      }
      const isFinal = i === count - 1 && count > 1;
      fx.after(isFinal ? Math.min(t0, 0.9 + visual * 0.12) + 0.35 : t0, () => meteor(fx, targets[i], L, ev, isFinal));
    }
  },
};

function meteor(fx, target, L, ev, isFinal) {
  const R = S.radius(L);
  const size = (0.45 + 0.05 * Math.min(ev.tier, 6)) * (isFinal ? 3.2 : rand(0.85, 1.15)) * (1 + 0.15 * Math.min(ev.ascension, 4));
  const tp = V(target.x, 0, target.z);
  const dir = V(rand(-0.4, 0.4), -1, rand(-0.6, -0.2)).normalize();
  const start = tp.clone().addScaledVector(dir, -14 / -dir.y);
  const speed = isFinal ? 24 : 30;
  const flight = start.distanceTo(tp) / speed;
  const rock = lavaRockMaterial();
  rock.uniforms.uDir.value.copy(dir);
  const aura = energyMaterial({ colA: WHITE, colB: ORANGE, fresnel: 1.6, noiseScale: 2.5, displace: 0.3, flow: 6 });
  const g = new THREE.Group();
  const mesh = fx.assets.mesh(isFinal || fx.q > 0.6 ? 'Meteor' : 'Meteor_LOD1', rock);
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 2), aura);
  halo.renderOrder = 11;
  g.add(mesh, halo);
  const spinAxis = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
  let acc = 0;
  if (isFinal) {
    fx.decal({ pos: tp, radius: R * 2.2, style: DecalStyle.RUNES, colA: YELLOW, colB: RED, count: 16, sides: 3, detail: 3, life: flight, fadeIn: 0.1, fadeOut: 0.05, rotSpeed: 2, intensity: 1.2 });
    fx.shake(0.3);
  } else {
    fx.decal({ pos: tp, radius: R * 0.9, style: DecalStyle.SHOCK, colA: ORANGE, colB: RED, life: flight, fadeIn: 0.1, fadeOut: 0.05, width: 0.04, progress: (k) => 1 - k * 0.7 });
  }
  fx.object(g, [rock, aura], {
    pos: start, life: flight, fadeIn: 0.05, fadeOut: 0, scale: size,
    update: (k, dt, it) => {
      g.position.lerpVectors(start, tp, k);
      mesh.rotateOnAxis(spinAxis, dt * 3);
      rock.uniforms.uTime.value = fx.time;
      acc += dt;
      if (acc > 0.016) {
        acc = 0;
        const back = g.position.clone().addScaledVector(dir, -size * 0.6);
        fx.emit({ pos: back, vel: dir.clone().multiplyScalar(-rand(2, 4)).add(V(rand(-1, 1), rand(-1, 1), rand(-1, 1))), drag: 2, life: rand(0.3, 0.55), size: size * rand(1.2, 1.8), size1: size * 0.3, shape: Shape.GLOW, color: C(WHITE), color1: C(RED) });
        if (Math.random() < 0.5) fx.emit({ pos: back, vel: V(rand(-2, 2), rand(-1, 2), rand(-2, 2)), drag: 1.5, life: 0.5, size: 0.12, shape: Shape.EMBER, color: C(YELLOW), color1: C(RED) });
        if (Math.random() < 0.35) fx.smokePuff({ pos: back, vel: V(0, 0.5, 0), life: 1.4, size: size * 1.2, size1: size * 3, color: C(SMOKE), color1: C(0x0a0806), alpha: 0.45 });
      }
    },
    onEnd: () => { rock.dispose(); aura.dispose(); halo.geometry.dispose(); impact(fx, tp, R, ev, isFinal, size); },
  });
}

function streak(fx, target, ev) {
  const tp = V(target.x, 0, target.z);
  const from = tp.clone().add(V(rand(-3, 3), 14, rand(2, 5)));
  fx.burst(8, (i, n) => ({ pos: from.clone().lerp(tp, i / n), vel: V(0, 0, 0), life: 0.25, size: 0.4, size1: 0.1, shape: Shape.GLOW, color: C(WHITE), color1: C(ORANGE), delay: (i / n) * 0.3 }));
  fx.after(0.32, () => {
    fx.sparks(V(tp.x, 0.2, tp.z), 10, { colA: WHITE, colB: ORANGE, speed: 6, life: 0.4, size: 0.1 });
    fx.emit({ pos: V(tp.x, 0.5, tp.z), life: 0.3, size: 1, size1: 2.5, shape: Shape.GLOW, color: C(YELLOW), color1: C(RED), fadeIn: 0 });
  });
}

const chunkGeoNames = ['Chunk0', 'Chunk1', 'Chunk2', 'Chunk3'];
function impact(fx, p, R, ev, isFinal, size) {
  const k = (isFinal ? 2.2 : 1) * (1 + 0.1 * Math.min(ev.tier, 6));
  const blast = R * k;
  fx.light({ pos: V(p.x, 2, p.z), color: ORANGE, intensity: (isFinal ? 160 : 55) * (1 + 0.1 * ev.tier), distance: blast * 4, life: isFinal ? 0.8 : 0.45, attack: 0.01 });
  fx.emit({ pos: V(p.x, 0.8, p.z), life: 0.3, size: blast * 0.8, size1: blast * 2.2, shape: Shape.STAR, color: C(WHITE), color1: C(ORANGE), fadeIn: 0 });
  // fire blossom
  fx.burst((isFinal ? 70 : 26) * ev.density, () => ({ pos: V(p.x, 0.4, p.z), vel: V(rand(-1, 1), rand(0.3, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(2, 6) * k), drag: 2.4, gravity: -1,
    life: rand(0.5, 0.9), size: rand(0.8, 1.4) * k, size1: 0.3 * k, shape: Shape.GLOW, color: C(WHITE), color1: C(RED) }));
  fx.sparks(V(p.x, 0.3, p.z), (isFinal ? 60 : 20) * ev.density, { colA: WHITE, colB: ORANGE, speed: 12 * k, life: 0.7, size: 0.12, up: 1, gravity: 9 });
  fx.shockwave(p, blast * 1.5, { colA: WHITE, colB: ORANGE, life: 0.55, width: 0.06, distort: isFinal ? 1.2 : 0.6 });
  if (isFinal) {
    fx.after(0.1, () => fx.shockwave(p, blast * 2.4, { colA: YELLOW, colB: RED, life: 0.8, width: 0.05, distort: 0.8 }));
    fx.screen({ flash: 0xffd8a0, flashAmt: 0.6, life: 0.4, curve: (q) => Math.pow(1 - q, 2) });
    fx.volume({ geo: 'sphere', pos: V(p.x, 0, p.z), colA: WHITE, colB: ORANGE, edge: 0xffffff, fresnel: 1.2, noiseScale: 2, displace: 0.5, life: 0.8, fadeIn: 0, fadeOut: 0.45,
      scaleFn: (q) => V(blast * ease.out(q), blast * 0.8 * ease.out(q), blast * ease.out(q)), dissolve: (q) => q * 0.85 });
    fx.shake(0.8);
  } else fx.shake(0.12);
  // flying rock fragments (Blender chunks) with simple ballistic motion
  const nChunks = Math.round((isFinal ? 14 : 4 + Math.min(ev.tier, 4)) * fx.q);
  for (let i = 0; i < nChunks; i++) {
    const m = lavaRockMaterial();
    const ch = fx.assets.mesh(chunkGeoNames[i % 4], m);
    const v = V(rand(-1, 1), rand(1.2, 2.2), rand(-1, 1)).normalize().multiplyScalar(rand(5, 10) * Math.sqrt(k));
    const sz = rand(0.12, 0.28) * size * 1.5;
    const ax = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
    fx.object(ch, [m], {
      pos: V(p.x, 0.3, p.z), life: rand(0.9, 1.4), fadeIn: 0, fadeOut: 0.2, scale: sz,
      update: (q, dt, it) => {
        v.y -= 18 * dt;
        ch.position.addScaledVector(v, dt);
        if (ch.position.y < sz * 0.5) { ch.position.y = sz * 0.5; v.y = Math.abs(v.y) * 0.3; v.x *= 0.6; v.z *= 0.6; }
        ch.rotateOnAxis(ax, dt * 8);
        ch.scale.setScalar(sz);
        m.uniforms.uTime.value = fx.time;
        m.uniforms.uHeat.value = 1 - q;
        if (Math.random() < 0.3 * fx.q) fx.emit({ pos: ch.position.clone(), life: 0.3, size: 0.25, size1: 0.05, shape: Shape.EMBER, color: C(YELLOW), color1: C(RED) });
      },
      onEnd: () => m.dispose(),
    });
  }
  // rising smoke and burning ground
  fx.burst((isFinal ? 18 : 6) * ev.density, () => ({ pos: V(p.x + rand(-blast * 0.4, blast * 0.4), 0.4, p.z + rand(-blast * 0.4, blast * 0.4)), vel: V(rand(-0.3, 0.3), rand(1, 2.2), rand(-0.3, 0.3)),
    life: rand(1.8, 3), size: blast * 0.4, size1: blast * 1.1, shape: Shape.SMOKE, color: C(SMOKE), color1: C(0x0a0a0a), alpha: 0.5, fadeIn: 0.2 }), 'smoke');
  fx.decal({ pos: p, y: 0.02, radius: blast * 0.9, style: DecalStyle.SCORCH, colA: 0xff5a00, colB: 0x080503, life: isFinal ? 6 : 3.5, fadeIn: 0, fadeOut: 1.5, blending: 1, renderOrder: 3, progress: (q) => q });
  fx.decal({ pos: p, y: 0.03, radius: blast * 0.7, style: DecalStyle.GLOW, colA: ORANGE, colB: RED, life: isFinal ? 3 : 1.6, fadeIn: 0, fadeOut: 1.2, intensity: 0.8 });
  const burn = isFinal ? 3 : 1.5;
  let acc = 0;
  fx.task((t, dt) => {
    acc += dt;
    if (acc > 0.08) { acc = 0; fx.emit({ pos: V(p.x + rand(-blast * 0.5, blast * 0.5), 0.1, p.z + rand(-blast * 0.5, blast * 0.5)), vel: V(0, rand(0.8, 2), 0), life: rand(0.5, 0.9), size: rand(0.3, 0.6), size1: 0.05, shape: Shape.GLOW, color: C(YELLOW), color1: C(RED), turb: 0.2 }); }
    return t < burn;
  });
  for (const e of fx.enemiesNear(p, blast, 64)) fx.setStatus(e, 'burning', 1.2);
}
