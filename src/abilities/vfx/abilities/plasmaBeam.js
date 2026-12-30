// PLASMA BEAM: bright cyan / electric blue / white.
// Layered beams (white-hot core, cyan body, wide soft glow) with scrolling
// plasma, a muzzle flare, electrical arcs crawling along the beam, sparks
// shedding off it and small plasma explosions where it touches enemies. At
// extreme tiers the beam throws branching plasma streams into nearby foes.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, posOf, where, dirOf, ease } from './_kit.js';

const S = stats('plasmaBeam');
const WHITE = 0xffffff, CYAN = 0x4ff2ff, BLUE = 0x1a7cff, PALE = 0xc8fbff;

export default {
  id: 'plasmaBeam',
  fire(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const n = Math.min(S.beams(L), 9);
    const base = dirOf(d);
    for (let i = 0; i < n; i++) {
      const ang = (i - (n - 1) / 2) * 0.18;
      beam(fx, d, base.clone().applyAxisAngle(V(0, 1, 0), ang), L, ev, i === 0);
    }
  },
};

function beam(fx, d, dir, L, ev, primary) {
  const owner = d.player || d.origin || d.pos;
  const width = S.width(L) * (1 + 0.08 * Math.min(ev.tier, 6));
  // hit width stays true; the drawn beam is capped so it never fills the screen
  const vw = Math.min(width, 1.1 + 0.15 * Math.log2(1 + width));
  const fw = Math.min(vw, 1.1);   // muzzle flare and impact pops stay hand-sized
  const length = S.length(L);
  const life = S.duration(L);
  const origin = () => posOf(owner).add(V(0, 1.1, 0)).addScaledVector(dir, 0.6);
  const grow = (k, it) => ease.out(Math.min(1, it.t / 0.08));
  const mk = (w, colA, colB, scroll, freq, op) => {
    const b = fx.beam({ from: origin(), dir: dir.clone().add(V(0, -0.02, 0)).normalize(), length, width: w, colA, colB, scroll, freq, life, fadeIn: 0.05, fadeOut: 0.15, opacity: op, taper: 0.04,
      update: (k, dt, it) => { it.beam.from.copy(origin()); it.beam.width = w * grow(k, it) * (1 + 0.08 * Math.sin(it.t * 40)); it.beam.length = length * grow(k, it); } });
    b.beam.dir.applyAxisAngle(V(0, 0, 1), 0); // keep reference
    // beams lie horizontal: the shared cylinder points +Y, _placeBeam orients it along dir
    return b;
  };
  mk(vw * 0.22, WHITE, PALE, 9, 10, 1);
  mk(vw * 0.5, PALE, CYAN, 6, 6, 0.9);
  mk(vw * 1.1, CYAN, BLUE, 4, 4, 0.45);

  // muzzle: flare + rotating ring + light
  fx.decal({ follow: () => origin(), radius: vw * 2.4, style: DecalStyle.RUNES, colA: PALE, colB: CYAN, count: 8, sides: 6, life, fadeIn: 0.05, fadeOut: 0.15, rotSpeed: 6, y: 0,
    orient: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir), intensity: 1.0 });
  fx.light({ follow: () => origin(), color: CYAN, intensity: primary ? 30 : 15, distance: 8, life: life + 0.1, attack: 0.03 });
  if (primary) fx.shake(0.08);

  let acc = 0, arc = 0, hitT = 0;
  const side = V(-dir.z, 0, dir.x);
  fx.task((t, dt) => {
    if (t > life) return false;
    const o = origin();
    acc += dt; arc += dt; hitT += dt;
    if (acc > 0.03) {
      acc = 0;
      fx.emit({ pos: o.clone(), life: 0.08, size: fw * 2.2, size1: fw * 3.2, shape: Shape.STAR, color: C(WHITE), color1: C(CYAN), fadeIn: 0 });
      // sparks shed off the beam body, spiralling around it
      fx.burst(3 * ev.density, () => {
        const s = rand(0.05, 1) * length;
        const a = rand(0, TAU);
        const off = side.clone().multiplyScalar(Math.cos(a) * vw * 0.6).add(V(0, Math.sin(a) * vw * 0.6, 0));
        const vel = off.clone().normalize().multiplyScalar(rand(1.5, 4)).addScaledVector(dir, rand(2, 6));
        return { pos: o.clone().addScaledVector(dir, s).add(off), vel, drag: 3, life: rand(0.2, 0.4), size: 0.07, size1: 0.01, stretch: 1.5, shape: Shape.SPARK, color: C(WHITE), color1: C(BLUE) };
      });
    }
    if (arc > Math.max(0.04, 0.12 - 0.015 * ev.tier)) {
      arc = 0;
      const s0 = rand(0, 0.7) * length, s1 = s0 + rand(1, 2.5);
      const off = () => side.clone().multiplyScalar(rand(-1, 1) * vw).add(V(0, rand(-1, 1) * vw, 0));
      fx.bolt(o.clone().addScaledVector(dir, s0).add(off()), o.clone().addScaledVector(dir, Math.min(length, s1)).add(off()), { colA: WHITE, colB: CYAN, width: 0.07 + 0.01 * ev.tier, life: 0.1, jag: 0.3, depth: 4 });
    }
    if (hitT > 0.12) {
      hitT = 0;
      // enemies inside the beam rectangle get plasma pops; otherwise the beam end pops
      const hits = fx.enemiesNear(o, length, 200).filter((e) => {
        const rel = e.position.clone().sub(o); rel.y = 0;
        const along = rel.dot(dir);
        return along > 0 && along < length && Math.abs(rel.dot(side)) < width * 1.4;
      }).slice(0, 6);
      if (!hits.length) pop(fx, o.clone().addScaledVector(dir, length).setY(0.6), fw, ev, false);
      for (const e of hits.slice(0, 16)) pop(fx, V(e.position.x, 0.9, e.position.z), fw, ev, true);
      // branching plasma streams at extreme tiers
      if (ev.tier >= 5) {
        const near = fx.enemiesNear(o.clone().addScaledVector(dir, length * 0.6), length * 0.5, 3);
        for (const e of near) fx.bolt(o.clone().addScaledVector(dir, rand(0.3, 0.8) * length), V(e.position.x, 0.9, e.position.z), { colA: WHITE, colB: CYAN, width: vw * 0.35, life: 0.12, jag: 0.15, depth: 5 });
      }
    }
    return true;
  });
}

function pop(fx, p, width, ev, light) {
  fx.emit({ pos: p, life: 0.18, size: width * 2.5, size1: width * 5, shape: Shape.GLOW, color: C(WHITE), color1: C(CYAN), fadeIn: 0 });
  fx.sparks(p, 6, { colA: WHITE, colB: CYAN, speed: 5, life: 0.3, size: 0.07, gravity: 3 });
  if (light && Math.random() < 0.5) fx.light({ pos: p, color: CYAN, intensity: 12, distance: 4, life: 0.15 });
  if (ev.tier >= 3 && Math.random() < 0.4) fx.decal({ pos: V(p.x, 0, p.z), radius: width * 3, style: DecalStyle.SHOCK, colA: PALE, colB: BLUE, life: 0.25, fadeIn: 0, width: 0.08 });
}
