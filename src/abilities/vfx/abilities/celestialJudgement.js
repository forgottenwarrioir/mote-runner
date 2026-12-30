// CELESTIAL JUDGEMENT (ULTIMATE): brilliant gold / white / celestial blue.
// The battlefield floods with golden light. Above each strike point the
// Blender celestial sigil assembles in the sky (outer glyph ring, middle and
// inner rings, eight-point star, rayed halo, each turning its own way) while
// a rune circle marks the ground. When the wait ends a divine beam lances
// down into an enormous golden-white explosion with rings of light, and
// glowing motes drift slowly down across the field afterward.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, posOf, where, ringPoint, ascensionBand, glowMaterial, ease } from './_kit.js';

const S = stats('celestialJudgement');
const GOLD = 0xffd56a, WHITE = 0xfffbe8, BLUE = 0x7ac8ff, PALE = 0xfff0c0;

export default {
  id: 'celestialJudgement',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const p0 = where(d); p0.y += 0;
    const n = Math.min(S.strikes(L), 12);
    const wait = S.duration(L);
    let pts = (d.targets || []).map((t) => posOf(t));
    while (pts.length < n) pts.push(ringPoint(p0, rand(2, 6) + pts.length * 0.8, rand(0, TAU)));
    pts = pts.slice(0, n).map((p) => p.setY(0));

    fx.screen({ tint: GOLD, tintAmt: 0.1, life: wait + 0.8, curve: (k) => Math.min(1, k * 6) * (k > 0.85 ? (1 - k) / 0.15 : 1) });
    fx.light({ pos: V(p0.x, 8, p0.z), color: GOLD, intensity: 30, distance: 40, life: wait + 0.8, attack: 0.4 });
    fx.shake(0.2);
    pts.forEach((p, i) => strike(fx, p, L, ev, wait + i * 0.12, i));
  },
};

function strike(fx, p, L, ev, wait, idx) {
  // Rt is the true strike area; R sizes the decoration so a dozen overlapping
  // high-level strikes stay readable instead of stacking into a white sheet.
  const Rt = S.radius(L), R = Math.min(Rt, 6 + 0.02 * Rt, 11), W = Math.min(S.width(L), 1.6);
  const sky = 7.5 + Math.min(R * 0.2, 1.5);   // stays well below a typical overhead camera
  // the first strike carries the full sky formation; the rest get small echoes
  const sScale = Math.min(idx === 0 ? 1.7 : 0.7, (idx === 0 ? 1 : 0.4) * Math.min(R, 8) / 3 * (1 + 0.1 * Math.min(ev.tier, 6)) * (1 + 0.15 * Math.min(ev.ascension, 4)));

  // ground marking for the whole wait
  // the main strike gets the full sigil; the follow-up strikes get small target marks
  const main = idx === 0;
  fx.decal({ pos: p, radius: main ? R : R * 0.45, style: DecalStyle.SIGIL, colA: GOLD, colB: BLUE, count: 24, detail: ev.detail, life: wait + 0.4, fadeIn: 0.4, fadeOut: 0.3, rotSpeed: 0.5, intensity: main ? 0.8 : 0.45 });
  if (main || idx < 4) fx.decal({ pos: p, y: 0.05, radius: R * (main ? 0.6 : 0.3), style: DecalStyle.RUNES, colA: WHITE, colB: GOLD, count: 12, sides: 8, detail: ev.detail, life: wait + 0.4, fadeIn: 0.4, fadeOut: 0.3, rotSpeed: -1, intensity: 0.7 });
  if (idx === 0 || Rt <= 8) fx.decal({ pos: p, y: 0.06, radius: Rt, style: DecalStyle.SHOCK, colA: WHITE, colB: GOLD, life: wait, fadeIn: 0.1, fadeOut: 0.1, width: 0.03, progress: (k) => 1 - k * 0.9 });
  if (idx === 0) ascensionBand(fx, ev, { pos: p, radius: R, life: wait + 0.4 });

  // sky formation (Blender sigil pieces, each spinning independently)
  const g = new THREE.Group();
  const parts = [['Halo', 0.15, PALE], ['RingOuter', 0.4, GOLD], ['RingMid', -0.7, WHITE], ['RingInner', 1.1, BLUE], ['Star', -0.3, WHITE]];
  const mats = [];
  const spinning = [];
  parts.forEach(([name, sp, col], i) => {
    if (idx > 0 && name === 'Halo') return;   // filled halo disc only on the main formation
    const m = glowMaterial({ color: col, color2: WHITE, opacity: idx === 0 ? 0.8 : 0.55 });
    mats.push(m);
    const mesh = fx.assets.mesh(name, m, () => new THREE.RingGeometry(0.9 + i * 0.6, 1 + i * 0.6, 64).rotateX(-Math.PI / 2));
    mesh.position.y = -i * 0.08;
    mesh.userData.sp = sp;
    g.add(mesh);
    spinning.push(mesh);
  });
  // extra rotating rings for higher tiers, tilted into a gyroscope
  for (let i = 0; i < (idx === 0 ? Math.min(ev.tier, 5) : 0); i++) {
    const m = glowMaterial({ color: i % 2 ? GOLD : BLUE, color2: WHITE, opacity: 0.8 });
    mats.push(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6 + i * 0.45, 0.025, 4, 96), m);
    ring.rotation.set(Math.PI / 2 + rand(-0.5, 0.5), rand(0, TAU), rand(-0.5, 0.5));
    ring.userData.sp = (i % 2 ? 1 : -1) * (0.5 + 0.2 * i);
    ring.userData.tilt = true;
    g.add(ring);
    spinning.push(ring);
  }
  fx.object(g, mats, {
    pos: V(p.x, sky, p.z), life: wait + 0.6, fadeIn: 0.5, fadeOut: 0.35,
    scaleFn: (k, it) => sScale * ease.outBack(Math.min(1, it.t / 0.7)),
    update: (k, dt, it) => {
      for (const m of spinning) { if (m.userData.tilt) m.rotateZ(m.userData.sp * dt); else m.rotation.y += m.userData.sp * dt * (1 + 2 * Math.max(0, k - 0.8) * 5); }
      g.position.y = sky + Math.sin(it.t * 1.2) * 0.2;
    },
    onEnd: () => mats.forEach((m) => { m.dispose(); }),
  });
  // light motes falling from the sigil during the wait
  let acc = 0;
  fx.task((t, dt) => {
    if (t > wait) return false;
    acc += dt;
    if (acc > 0.05) {
      acc = 0;
      fx.burst(2 * ev.density, () => ({ pos: ringPoint(p, rand(0, R), rand(0, TAU), sky - 0.3), vel: V(0, -rand(3, 6), 0), life: rand(1.2, 2), size: rand(0.08, 0.16), size1: 0.04, shape: Shape.STAR, color: C(WHITE), color1: C(GOLD) }));
    }
    return true;
  }, () => beam(fx, p, sky, R, W, ev, idx, Rt));
}

function beam(fx, p, sky, R, W, ev, idx = 0, Rt = R) {
  const big = 1 + 0.1 * Math.min(ev.tier, 6);
  const top = V(p.x, sky + 2, p.z);
  // the beam descends from the sky in 0.12 s
  const grow = (k, it) => Math.min(1, it.t / 0.12);
  const mk = (w, a, b, op) => fx.beam({ from: top, dir: V(0, -1, 0), length: sky + 2, width: w, colA: a, colB: b, scroll: -10, freq: 3, life: 0.7, fadeIn: 0, fadeOut: 0.4, opacity: op, taper: 0.02,
    update: (k, dt, it) => { it.beam.length = (sky + 2) * grow(k, it); it.beam.width = w * (1 + 0.2 * Math.sin(it.t * 50)) * (1 - k * 0.4); } });
  mk(W * 0.35, WHITE, PALE, 1);
  mk(W * 0.8, PALE, GOLD, 0.8);
  mk(W * 1.8, GOLD, BLUE, 0.35);
  fx.after(0.12, () => {
    // only the first few strikes flash the screen and light the field
    if (idx < 2) fx.screen({ flash: 0xfff4d0, flashAmt: 0.3, life: 0.3, curve: (k) => Math.pow(1 - k, 2) });
    fx.shake(idx < 3 ? 0.55 : 0.15);
    if (idx < 4) fx.light({ pos: V(p.x, 2, p.z), color: 0xfff0c0, intensity: 60 * big, distance: Math.min(R * 4, 28), life: 0.6, attack: 0.01 });
    fx.emit({ pos: V(p.x, 1, p.z), life: 0.35, size: R * 0.5, size1: R * 1.4 * big, shape: Shape.STAR, color: C(WHITE), color1: C(GOLD), fadeIn: 0 });
    fx.volume({ geo: 'sphere', pos: V(p.x, 0, p.z), colA: WHITE, colB: GOLD, edge: WHITE, fresnel: 1.2, noiseScale: 2, life: 0.7, fadeIn: 0, fadeOut: 0.4,
      scaleFn: (k) => V(R * ease.out(k), R * 0.9 * ease.out(k), R * ease.out(k)), dissolve: (k) => k * 0.85 });
    [0, 0.08, 0.17, 0.28, 0.4].slice(0, 3 + Math.min(2, Math.floor(ev.tier / 2))).forEach((dl, i) => fx.after(dl, () =>
      fx.shockwave(p, (i === 0 ? Rt : R * (1.2 + i * 0.35) * big), { colA: i % 2 ? BLUE : WHITE, colB: GOLD, life: 0.6 + i * 0.08, width: 0.04, distort: 1 - i * 0.18 })));
    if (idx < 3) fx.decal({ pos: p, y: 0.04, radius: R * (idx === 0 ? 1.3 : 0.8), style: DecalStyle.SIGIL, colA: WHITE, colB: GOLD, count: 32, detail: 3, life: 1.4, fadeIn: 0, fadeOut: 1, rotSpeed: 1.5, intensity: idx < 3 ? 1.1 : 0.6 });
    fx.decal({ pos: p, y: 0.02, radius: R * 0.8, style: DecalStyle.SCORCH, colA: 0xffd080, colB: 0x2a2010, life: 4, fadeIn: 0, fadeOut: 2, blending: 1, renderOrder: 3, progress: (k) => k });
    fx.burst(70 * ev.density, () => ({ pos: V(p.x, 0.5, p.z), vel: V(rand(-1, 1), rand(0.2, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(6, 16) * big), drag: 2, life: rand(0.5, 1), size: 0.16, size1: 0.03, stretch: 1.3, shape: Shape.SPARK, color: C(WHITE), color1: C(GOLD) }));
    fx.burst(30 * ev.density, () => ({ pos: V(p.x, 0.5, p.z), vel: V(rand(-1, 1), rand(0.6, 2), rand(-1, 1)).normalize().multiplyScalar(rand(3, 8)), drag: 2.5, life: rand(0.8, 1.3), size: rand(0.2, 0.35), size1: 0.06, shape: Shape.STAR, color: C(WHITE), color1: C(BLUE) }));
    // afterglow: motes slowly descending through the battlefield
    fx.burst(50 * ev.density, () => ({ pos: ringPoint(p, rand(0, R * 2), rand(0, TAU), rand(3, 8)), vel: V(rand(-0.2, 0.2), -rand(0.4, 0.9), rand(-0.2, 0.2)), life: rand(3, 5), size: rand(0.08, 0.16), shape: Shape.GLOW, color: C(PALE), color1: C(GOLD), fadeIn: 0.3, turb: 0.4, delay: rand(0, 0.6) }));
  });
}
