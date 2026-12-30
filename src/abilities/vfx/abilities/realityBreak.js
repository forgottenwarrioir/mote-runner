// REALITY BREAK (ULTIMATE): black / electric magenta / bright violet / white.
// The most unusual ability: the screen inverts for a heartbeat, space tears
// around the player (angular shearing distortion), glowing fractures race
// across the ground, Blender fragments of "broken reality" (black holes in
// space with glowing magenta outlines) float up and tumble, anomalies open
// across the field and energy waves pulse out. The finale is a blinding white
// release with an inversion flicker and a cascade of dimensional shockwaves.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, posOf, where, ringPoint, discPoint, ascensionBand, energyMaterial, voidMaterial, ease } from './_kit.js';

const S = stats('realityBreak');
const MAG = 0xff2ad8, VIOLET = 0x8a3cff, WHITE = 0xffffff, PINK = 0xffa8f4;

export default {
  id: 'realityBreak',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const player = d.player || d.pos;
    const R = S.radius(L), dur = S.duration(L), anomalies = Math.min(S.anomalies(L), 10);
    const c = where(d); c.y += 0;

    fx.screen({ invert: 0.7, life: 0.14 });
    fx.screen({ darken: 0.4, tint: 0x3a0030, tintAmt: 0.1, chroma: 0.6, life: dur + 0.6, curve: (k) => Math.min(1, k * 10) * (k > 0.9 ? (1 - k) * 10 : 1) });
    fx.shake(0.3);
    fx.distort({ follow: player, radius: R * 0.9, strength: 0.6 + 0.05 * Math.min(ev.tier, 6), kind: DistortKind.TEAR, life: dur });
    fx.light({ follow: player, color: MAG, intensity: 35, distance: R * 2.5, life: dur, attack: 0.2 });
    fx.emit({ pos: V(c.x, 1.2, c.z), life: 0.25, size: 2, size1: R * 1.5, shape: Shape.STAR, color: C(WHITE), color1: C(MAG), fadeIn: 0 });

    fx.decal({ follow: player, radius: R, style: DecalStyle.CRACKS, colA: WHITE, colB: MAG, count: 9, detail: ev.detail, life: dur, fadeIn: 0.05, fadeOut: 0.3, progress: (k, it) => Math.min(1, it.t / 0.6), intensity: 1.1 });
    fx.decal({ follow: player, y: 0.05, radius: R * 0.95, style: DecalStyle.HEX, colA: PINK, colB: VIOLET, life: dur, fadeIn: 0.3, fadeOut: 0.3, rotSpeed: 0.2, intensity: 0.5 });
    fx.decal({ follow: player, y: 0.06, radius: R * 1.05, style: DecalStyle.RUNES, colA: MAG, colB: VIOLET, count: 22, sides: 7, detail: ev.detail, life: dur, fadeIn: 0.3, fadeOut: 0.3, rotSpeed: -0.6, intensity: 0.7 });
    ascensionBand(fx, ev, { follow: player, radius: R, life: dur });

    // floating fragments of broken reality
    const nFrag = Math.min(8 + ev.tier * 3 + Math.floor(R / 4), 36);
    const frags = [];
    for (let i = 0; i < nFrag; i++) {
      const inner = new THREE.MeshBasicMaterial({ color: 0x000000 });
      const rim = energyMaterial({ colA: WHITE, colB: MAG, fresnel: 1.2, noiseScale: 4, flow: 3 });
      const geoName = 'Shard' + (i % 6);
      const g = new THREE.Group();
      const a = fx.assets.mesh(geoName, inner); a.renderOrder = 8;
      const b = new THREE.Mesh(a.geometry, rim); b.scale.setScalar(1.12); b.renderOrder = 9;
      g.add(a, b);
      const a0 = rand(0, TAU), r0 = R * Math.sqrt(rand(0.05, 0.9)), hTarget = rand(0.6, 3.2), sz = rand(0.2, 0.5) * (1 + 0.1 * ev.tier);
      const axis = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
      const pp = new THREE.Vector3();
      const it = fx.object(g, [inner, rim], {
        life: dur + 0.4, fadeIn: 0.2, fadeOut: 0.05,
        update: (k, dt, it) => {
          posOf(player, pp);
          const rise = ease.out(Math.min(1, it.t / 0.8));
          const blow = Math.max(0, (it.t - dur) / 0.4);
          const r = r0 * (1 + blow * 3);
          const a = a0 + it.t * 0.25;
          g.position.set(pp.x + Math.cos(a) * r, hTarget * rise + Math.sin(it.t * 2 + a0) * 0.2 + blow * 2, pp.z + Math.sin(a) * r);
          g.rotateOnAxis(axis, dt * (0.8 + blow * 10));
          g.scale.setScalar(sz * rise * (1 - blow));
          if (Math.random() < 0.02 * fx.q) fx.emit({ pos: g.position.clone(), vel: V(0, 0.5, 0), life: 0.5, size: 0.15, size1: 0.02, shape: Shape.SHARD, color: C(WHITE), color1: C(MAG) });
        },
        onEnd: () => { inner.dispose(); rim.dispose(); },
      });
      frags.push(it);
    }

    // anomalies: rotating dark tears with glitch rings around the battlefield
    for (let i = 0; i < anomalies; i++) {
      fx.after(rand(0.1, 0.6), () => {
        const p = discPoint(posOf(player), R * 0.95);
        const life = dur - 0.6;
        const vm = voidMaterial({ edge: MAG });
        const disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), vm);
        disc.renderOrder = 7;
        fx.object(disc, [vm], { pos: V(p.x, 1.4, p.z), life, fadeIn: 0.15, fadeOut: 0.2, scaleFn: (k, it) => (1.1 + 0.1 * ev.tier) * ease.outBack(Math.min(1, it.t / 0.3)),
          update: (k, dt, it) => { disc.quaternion.copy(fx.camera.quaternion); disc.rotateZ(it.t * 2); }, onEnd: () => { disc.geometry.dispose(); vm.dispose(); } });
        fx.decal({ pos: V(p.x, 1.4, p.z), y: 0, radius: 1.6 + 0.15 * ev.tier, style: DecalStyle.RUNES, colA: MAG, colB: VIOLET, count: 10, sides: 3, life, fadeIn: 0.15, fadeOut: 0.2, orient: 'billboard', rotSpeed: 3 });
        fx.distort({ pos: V(p.x, 1.4, p.z), radius: 2.2, strength: 0.5, kind: DistortKind.TEAR, life });
        let acc = 0;
        fx.task((t, dt) => {
          acc += dt;
          if (acc > 0.12) { acc = 0; fx.bolt(V(p.x, 1.4, p.z), V(p.x + rand(-2, 2), rand(0, 2.5), p.z + rand(-2, 2)), { colA: WHITE, colB: MAG, width: 0.08, life: 0.12, jag: 0.3, depth: 4 }); }
          return t < life;
        });
      });
    }

    // energy waves every 0.5 s (matches the damage ticks); unstable embers
    let wave = 0, acc = 0;
    fx.task((t, dt) => {
      if (t > dur) return false;
      wave += dt; acc += dt;
      const pp = posOf(player);
      if (wave > 0.5) {
        wave = 0;
        fx.shockwave(pp, R, { colA: PINK, colB: VIOLET, life: 0.5, width: 0.035, distort: 0.4, intensity: 0.9 });
      }
      if (acc > 0.05) {
        acc = 0;
        fx.burst(2 * ev.density, () => ({ pos: discPoint(pp, R, 0.1), vel: V(rand(-3, 3), 1.5, rand(-3, 3)), drag: 1.5, life: 0.8, size: 0.14, size1: 0.02, shape: Shape.SHARD, color: C(WHITE), color1: C(MAG), spin: rand(-6, 6) }));
        if (Math.random() < 0.3) fx.emit({ pos: discPoint(pp, R * 0.8, rand(0.5, 2.5)), life: 0.15, size: 0.6, size1: 0.1, shape: Shape.STAR, color: C(WHITE), color1: C(VIOLET), fadeIn: 0 });
      }
      return true;
    }, () => release(fx, player, R, ev));
  },
};

function release(fx, player, R, ev) {
  const p = posOf(player); p.y += 0;
  const big = 1 + 0.12 * Math.min(ev.tier, 6) + 0.05 * ev.ascension;
  fx.screen({ flash: 0xffffff, flashAmt: 0.8, life: 0.3, curve: (k) => Math.pow(1 - k, 2) });
  fx.screen({ invert: 0.6, life: 0.32, curve: (k) => (Math.sin(k * 40) > 0 ? 1 - k : 0) });
  fx.screen({ tint: MAG, tintAmt: 0.2, chroma: 1.5, life: 0.9 });
  fx.shake(0.8);
  fx.light({ pos: V(p.x, 2, p.z), color: 0xffc0f8, intensity: 160 * big, distance: R * 4, life: 0.6, attack: 0.01 });
  fx.emit({ pos: V(p.x, 1.2, p.z), life: 0.35, size: R * 0.6, size1: R * 2.5 * big, shape: Shape.STAR, color: C(WHITE), color1: C(MAG), fadeIn: 0 });
  const cols = [WHITE, MAG, VIOLET, PINK, WHITE, MAG];
  const n = 4 + Math.min(2, Math.floor(ev.tier / 2));
  for (let i = 0; i < n; i++) {
    fx.after(i * 0.09, () => fx.shockwave(p, R * (1.3 + i * 0.3) * big, { colA: cols[i], colB: VIOLET, life: 0.6 + i * 0.07, width: 0.04 + 0.01 * (i % 2), distort: 1.1 - i * 0.15 }));
  }
  fx.distort({ pos: V(p.x, 1, p.z), radius: R * 1.4, strength: 0.9, kind: DistortKind.TEAR, life: 0.5, strengthFn: (k) => 1 - k });
  fx.decal({ pos: p, y: 0.04, radius: R * 1.5, style: DecalStyle.CRACKS, colA: WHITE, colB: MAG, count: 12, detail: 3, life: 1.6, fadeIn: 0, fadeOut: 1.1, progress: (k) => Math.min(1, k * 5), intensity: 1.4 });
  fx.burst(90 * ev.density, () => ({ pos: V(p.x, 1, p.z), vel: V(rand(-1, 1), rand(-0.3, 1), rand(-1, 1)).normalize().multiplyScalar(rand(6, 20) * big), drag: 2, life: rand(0.5, 1.1),
    size: rand(0.15, 0.3), size1: 0.03, shape: Shape.SHARD, color: C(WHITE), color1: C(rand() < 0.5 ? MAG : VIOLET), spin: rand(-10, 10) }));
  fx.sparks(V(p.x, 1, p.z), 50 * ev.density, { colA: WHITE, colB: MAG, speed: 18 * big, life: 0.7, size: 0.14 });
}
