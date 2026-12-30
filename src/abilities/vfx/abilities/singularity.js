// SINGULARITY (ULTIMATE): black / deep purple / brilliant violet.
// Buildup: the world darkens, matter rushes to a pinpoint. Main: the Blender
// black hole (event horizon, photon ring, shader-animated accretion disk,
// broken gravitational rings, polar jets at high tiers) hangs over a ground
// vortex, with surface lightning, gravitational lensing and debris spiralling
// in. Finale: everything collapses into a blinding flash, a screen inversion
// pulse and an enormous layered shockwave.
import { THREE, stats, V, TAU, C, rand, Shape, DecalStyle, DistortKind, where, model, glowMaterial, voidMaterial, inwardStream, ease, ringPoint, ascensionBand } from './_kit.js';
import { accretionMaterial, energyMaterial } from '../core/materials.js';

const S = stats('singularity');
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _w = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const VIOLET = 0x9b5cff, LAV = 0xe2d0ff, DEEP = 0x14002e, MAG = 0xff6bf0;

export default {
  id: 'singularity',
  cast(fx, d) {
    const L = d.level, ev = fx.evo(L);
    const n = S.count(L);
    const base = where(d); base.y += 0;
    fx.screen({ darken: 0.45, tint: 0x2a0a55, tintAmt: 0.12, life: S.duration(L) + 1.0, curve: (k) => Math.min(1, k * 8) * (k > 0.85 ? (1 - k) / 0.15 : 1) });
    fx.shake(0.4);
    // cast spiral around the player
    fx.burst(40 * ev.density, (i, cnt) => {
      const a = (i / cnt) * TAU * 3;
      return { pos: ringPoint(base, 2, a, 0.1), vel: V(0, 2.6, 0), center: base, swirl: 4, pull: 0.6, life: 0.72, size: 0.16, size1: 0.04, shape: Shape.GLOW, color: C(LAV), color1: C(VIOLET) };
    });
    // several holes shrink a little and spread on a ring so their disks never pile up
    const coreR = coreSize(L, ev) / (1 + 0.22 * (n - 1));
    const spread = n > 1 ? (coreR * 3.6) / Math.sin(Math.PI / n) : 0;
    const a0 = d.angle ?? rand(0, TAU);
    const evh = n > 1 ? { ...ev, density: ev.density / Math.sqrt(n) } : ev;   // particle budget shared between holes
    for (let i = 0; i < n; i++) {
      const a = a0 + (i * TAU) / n;
      const off = n > 1 ? spread : !d.pos ? 2 + rand(0, 1.5) : 0;
      const c = d.positions?.[i] ? where({ pos: d.positions[i] }) : ringPoint(base, off, a);
      c.y = 0;
      hole(fx, c, L, evh, coreR, i);
    }
  },
};

/** Floating hole size: grows with level and tier, capped so it never swallows the camera. */
function coreSize(L, ev) {
  return Math.min(0.6 + S.radius(L) * 0.04, 1.2) * (1 + 0.06 * Math.min(ev.tier, 6));
}

function hole(fx, c, L, ev, coreR, index = 0) {
  const R = S.radius(L), dur = S.duration(L), E = S.explosion(L);
  const build = 0.6;
  // the true pull area is shown on the ground; the floating hole is capped (coreSize)
  const Rv = Math.min(R, coreR * 3.2);            // decorative ground radius: this hole's own footprint
  const height = 1.6 + coreR * 1.2;
  const centre = V(c.x, height, c.z);
  const total = build + dur;
  const life = (k, it) => {                       // shared scale envelope: grow in, collapse at the end
    const t = it.t;
    const grow = ease.outBack(Math.min(1, Math.max(0, (t - build * 0.6) / 0.5)));
    const collapse = t > total - 0.35 ? Math.max(0.001, (total - t) / 0.35) : 1;
    return coreR * grow * collapse * collapse;
  };

  // ---- buildup: pinpoint star + matter rushing in
  fx.emit({ pos: centre, life: build + 0.2, size: 0.2, size1: coreR * 3, shape: Shape.STAR, color: C(0xffffff), color1: C(VIOLET), fadeIn: 0.1 });
  inwardStream(fx, V(c.x, 0, c.z), R * 2, 60 * ev.density, { colA: LAV, colB: VIOLET, life: build, swirl: 3, size: 0.16, y0: 0.1, y1: 1, rise: height / build });
  fx.decal({ pos: c, y: 0.03, radius: Rv * 2, style: DecalStyle.CRACKS, colA: LAV, colB: VIOLET, count: 9, detail: ev.detail, life: total, fadeIn: 0.1, fadeOut: 0.3, progress: (k, it) => Math.min(1, it.t / build), intensity: 0.8 });

  // ---- ground: vortex, gravitational rings, rune circle, dark pool
  fx.decal({ pos: c, y: 0.05, radius: Rv * 2, style: DecalStyle.VORTEX, colA: LAV, colB: DEEP, count: 4 + Math.min(ev.tier, 4), inner: 0.18, life: total, fadeIn: build, fadeOut: 0.3, rotSpeed: 0.8, intensity: 0.55 * ev.intensity });
  fx.decal({ pos: c, y: 0.06, radius: Rv * 2.3, style: DecalStyle.SPIRAL_RINGS, colA: VIOLET, colB: DEEP, count: 5 + ev.tier, inner: 0.1, life: total, fadeIn: build, fadeOut: 0.3, intensity: 0.7 });
  fx.decal({ pos: c, y: 0.07, radius: Rv * 2.05, style: DecalStyle.RUNES, colA: VIOLET, colB: DEEP, count: 18, sides: 8, detail: ev.detail, life: total, fadeIn: build, fadeOut: 0.3, rotSpeed: -0.4, intensity: 0.7 });
  ascensionBand(fx, ev, { pos: c, radius: Rv * 2.05, life: total });
  // true pull radius as a thin pulsing boundary when it outgrows the decoration
  if (index === 0 && R * 2 > Rv * 2.3) fx.decal({ pos: c, y: 0.08, radius: R * 2, style: DecalStyle.SHOCK, colA: VIOLET, colB: DEEP, width: 0.012, life: total, fadeIn: build, fadeOut: 0.3, progress: () => 1, intensity: 0.5 });
  const poolMat = voidMaterial({ edge: VIOLET, opacity: 0.85 });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), poolMat);
  pool.renderOrder = 4;
  fx.object(pool, [poolMat], { pos: V(c.x, 0.04, c.z), life: total, fadeIn: build, fadeOut: 0.3, scale: Rv * 0.9, scaleFn: (k, it) => Rv * 0.9 * Math.min(1, it.t / build), onEnd: () => { pool.geometry.dispose(); poolMat.dispose(); } });

  // ---- the black hole (Blender model, shader-driven)
  const group = new THREE.Group();
  group.position.copy(centre);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const core = fx.assets.mesh('Core', coreMat, () => new THREE.SphereGeometry(1, 32, 16));
  core.renderOrder = 8;
  const shellMat = energyMaterial({ colA: 0xb98cff, colB: 0x4a1c9a, fresnel: 2.6, noiseScale: 3, flow: 2.5, displace: 0.05 });
  core.scale.setScalar(1.3);                      // event horizon dominates the disk's inner edge
  const shell = new THREE.Mesh(core.geometry, shellMat); shell.scale.setScalar(1.42); shell.renderOrder = 9;
  const diskMat = accretionMaterial({ colA: 0xc9a0ff, colB: 0x5a26b8, colC: DEEP });
  const disk = fx.assets.mesh('Disk', diskMat, () => new THREE.RingGeometry(1.12, 3.4, 96, 4).rotateX(-Math.PI / 2));
  disk.renderOrder = 10;
  const ringMat = glowMaterial({ color: LAV, color2: MAG, opacity: 0.95 });
  const photon = fx.assets.mesh('PhotonRing', ringMat, () => new THREE.TorusGeometry(1.06, 0.035, 6, 72).rotateX(Math.PI / 2));
  // the disk is re-oriented every frame to sit nearly edge-on to whatever
  // camera the host uses, so it frames the black core instead of covering it
  const tilt = new THREE.Group();
  const spinner = new THREE.Group();
  photon.scale.setScalar(1.32);
  spinner.add(disk, photon);
  tilt.add(spinner);
  group.add(core, shell, tilt);
  const gravMats = [];
  const gravRings = [];
  const nRings = Math.min(3 + ev.tier, 9);
  for (let i = 0; i < nRings; i++) {
    const m = glowMaterial({ color: i % 2 ? 0x6a34d0 : 0x8a52f0, color2: 0xb040c0, opacity: 0.45, shimmer: 1 });
    gravMats.push(m);
    const r = fx.assets.mesh('GravRing' + (i % 3), m, () => new THREE.TorusGeometry(2 + (i % 3) * 0.7, 0.03, 5, 64).rotateX(Math.PI / 2));
    const piv = new THREE.Group();
    piv.rotation.set(rand(-1.1, 1.1), rand(0, TAU), rand(-1.1, 1.1));
    piv.userData.spin = (i % 2 ? 1 : -1) * rand(0.6, 1.6);
    piv.userData.axis = V(rand(-0.3, 0.3), 1, rand(-0.3, 0.3)).normalize();
    r.scale.setScalar(0.85 + Math.floor(i / 3) * 0.18);
    piv.add(r);
    group.add(piv);
    gravRings.push(piv);
  }
  const jetMats = [];
  if (ev.tier >= 4) {
    for (const s of [1, -1]) {
      const m = energyMaterial({ colA: 0xffffff, colB: VIOLET, fresnel: 1.2, noiseScale: 2, flow: 6, bands: 4 });
      jetMats.push(m);
      const j = fx.assets.mesh('Jet', m, () => new THREE.ConeGeometry(0.6, 4, 12, 1, true));
      j.scale.set(1, s * (1 + 0.15 * ev.tier), 1);
      j.position.y = s * 0.9;
      tilt.add(j);
    }
  }
  const allMats = [coreMat, shellMat, diskMat, ringMat, ...gravMats, ...jetMats];
  fx.object(group, allMats, {
    life: total, fadeIn: 0.2, fadeOut: 0.05, scaleFn: life,
    update: (k, dt, it) => {
      const cam = fx.camera.position;
      _v.subVectors(cam, group.position).normalize();
      _n.set(0, 1, 0).addScaledVector(_v, -_v.y).normalize().multiplyScalar(0.96).addScaledVector(_v, 0.28).normalize();
      _n.applyAxisAngle(_v, 0.22);                // slight roll so it isn't perfectly level
      tilt.quaternion.setFromUnitVectors(_up, _n);
      spinner.rotation.y += dt * 0.6;
      diskMat.uniforms.uSpin.value = 1.6 + 0.2 * ev.tier;
      for (const g of gravRings) g.rotateOnAxis(g.userData.axis, g.userData.spin * dt);
      group.position.y = height + Math.sin(it.t * 1.3) * 0.15;
    },
    onEnd: () => { allMats.forEach((m) => m.dispose()); },
  });
  fx.distort({ pos: centre, radius: coreR * 3.2, strength: 0.55 + 0.04 * Math.min(ev.tier, 6), kind: DistortKind.LENS, life: total, strengthFn: (k) => Math.min(1, k * total / (build + 0.3)) * (k > 1 - 0.35 / total ? 0 : 1) });
  fx.light({ pos: centre, color: VIOLET, intensity: 30, distance: Math.min(R * 4, 24), life: total, attack: build });
  // halo behind the event horizon: the black core reads as a hole against it
  fx.decal({ pos: centre, orient: 'billboard', radius: coreR * 2.4, style: DecalStyle.GLOW, colA: VIOLET, colB: DEEP, life: total - 0.3, fadeIn: build + 0.2, fadeOut: 0.2, intensity: 0.9, renderOrder: 9,
    update: (k, dt, it) => { it.obj.position.y = group.position.y; } });

  // ---- debris: Blender shards ripped off the ground, spiralling up into the core
  const nDebris = Math.min(6 + ev.tier * 3, 26);
  for (let i = 0; i < nDebris; i++) {
    const delay = build + rand(0, dur * 0.7);
    fx.after(delay, () => {
      const a0 = rand(0, TAU), r0 = Math.min(R, 14) * rand(1.2, 2.1), flight = rand(1.1, 1.8);
      const sz = rand(0.18, 0.4) * (1 + 0.1 * ev.tier);
      const axis = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
      const m = glowMaterial({ color: 0x1b0638, color2: VIOLET, opacity: 0.95, shimmer: 0.7, blending: THREE.NormalBlending });
      model(fx, 'Shard' + (i % 6), m, {
        life: Math.min(flight, total - delay), fadeIn: 0.1, fadeOut: 0.1, scale: sz,
        update: (k, dt, it) => {
          const e = ease.in(k);
          const r = r0 * (1 - e);
          const a = a0 + k * 5;
          it.obj.position.set(c.x + Math.cos(a) * r, 0.2 + (height - 0.2) * e, c.z + Math.sin(a) * r);
          it.obj.rotateOnAxis(axis, dt * 4);
          it.obj.scale.setScalar(sz * (1 - e * 0.8));
        },
      });
    });
  }

  // ---- living effect: streams to the core, surface lightning, enemy pull visuals
  let acc = 0, zap = 0, pull = 0;
  fx.task((t, dt) => {
    if (t < build) return true;
    if (t > total - 0.35) return false;
    acc += dt; zap += dt; pull += dt;
    if (acc > 0.04) {
      acc = 0;
      inwardStream(fx, centre, Math.min(R * 2, 24), 4 * ev.density, { colA: LAV, colB: VIOLET, life: 0.85, swirl: 3.2, size: 0.11, y0: -height + 0.1, y1: -height + 0.6, rise: height / 1.1 });
      fx.smokePuff({ pos: ringPoint(c, Math.min(R, 12) * rand(1.2, 2), rand(0, TAU), 0.2), center: c, swirl: 1.5, pull: 0.8, life: 1.4, size: 1.2, size1: 0.3, color: C(DEEP), color1: C(0x000000), alpha: 0.45 });
    }
    if (zap > 0.12) {
      zap = 0;
      // lightning crawls around the silhouette so the black core stays readable
      const cr = coreR * 1.38;
      _v.subVectors(fx.camera.position, centre).normalize();
      _n.set(0, 1, 0).addScaledVector(_v, -_v.y).normalize();
      _w.crossVectors(_v, _n);
      const th = rand(0, TAU), th2 = th + rand(0.5, 1.3) * (Math.random() < 0.5 ? -1 : 1);
      const a = centre.clone().addScaledVector(_n, Math.cos(th) * cr).addScaledVector(_w, Math.sin(th) * cr);
      const b = centre.clone().addScaledVector(_n, Math.cos(th2) * cr).addScaledVector(_w, Math.sin(th2) * cr);
      fx.bolt(a, b, { colA: 0xffffff, colB: MAG, width: 0.08 + 0.015 * ev.tier, life: 0.14, jag: 0.25, depth: 4 });
      if (ev.tier >= 3) fx.bolt(centre.clone(), ringPoint(c, Rv * rand(0.5, 1.8), rand(0, TAU), 0.05), { colA: LAV, colB: VIOLET, width: 0.12, life: 0.18, jag: 0.2, depth: 5 });
    }
    if (pull > 0.2) {
      pull = 0;
      for (const e of fx.enemiesNear(c, R * 2, 80)) fx.setStatus(e, 'pulled', 0.35, { center: c });
    }
    return true;
  }, () => collapse(fx, c, centre, E, coreR, ev));
}

function collapse(fx, c, centre, E, coreR, ev) {
  const Ev = Math.min(E, 12);                    // flash/volume size: bright, but never engulfs the camera
  const big = 1 + 0.12 * Math.min(ev.tier, 6) + 0.05 * ev.ascension;
  inwardStream(fx, centre, coreR * 5, 50 * ev.density, { colA: 0xffffff, colB: VIOLET, life: 0.3, swirl: 6, size: 0.2, y0: -1, y1: 1, shape: Shape.GLOW });
  fx.after(0.3, () => {
    fx.screen({ flash: 0xf0e0ff, flashAmt: 0.75, life: 0.35, curve: (k) => Math.pow(1 - k, 2) });
    fx.screen({ invert: 0.55, life: 0.12 });
    fx.screen({ tint: VIOLET, tintAmt: 0.25, chroma: 1.2, life: 0.8 });
    fx.shake(0.75);
    fx.light({ pos: centre, color: 0xd8b8ff, intensity: 160 * big, distance: Math.min(E * 4, 40), life: 0.6, attack: 0.01 });
    fx.emit({ pos: centre, life: 0.4, size: Ev * 0.8, size1: Ev * 2.4 * big, shape: Shape.STAR, color: C(0xffffff), color1: C(VIOLET), fadeIn: 0 });
    fx.emit({ pos: centre, life: 0.6, size: Ev * 0.5, size1: Ev * 1.5, shape: Shape.GLOW, color: C(LAV), color1: C(DEEP), fadeIn: 0 });
    fx.volume({ geo: 'sphere', pos: centre, colA: 0xffffff, colB: VIOLET, edge: MAG, fresnel: 1.4, noiseScale: 2, life: 0.7, fadeIn: 0, fadeOut: 0.4, scaleFn: (k) => Ev * 0.9 * ease.out(k), dissolve: (k) => k * 0.9 });
    [0, 0.09, 0.2, 0.34].slice(0, 2 + Math.min(2, Math.floor(ev.tier / 2))).forEach((dl, i) => fx.after(dl, () =>
      fx.shockwave(V(c.x, 0, c.z), E * (1.4 - i * 0.2) * big, { colA: i % 2 ? MAG : LAV, colB: VIOLET, life: 0.7 + i * 0.1, width: 0.05, distort: 1.2 - i * 0.25 })));
    fx.decal({ pos: c, y: 0.04, radius: E * 1.1, style: DecalStyle.CRACKS, colA: LAV, colB: VIOLET, count: 10, life: 2.5, fadeIn: 0, fadeOut: 1.5, progress: (k) => Math.min(1, k * 6), intensity: 1.1 });
    fx.burst(80 * ev.density, () => ({ pos: centre.clone(), vel: V(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).normalize().multiplyScalar(rand(6, 22) * big), drag: 2,
      life: rand(0.5, 1.1), size: 0.2, size1: 0.03, stretch: 1.4, shape: Shape.SPARK, color: C(0xffffff), color1: C(VIOLET) }));
    fx.burst(24 * ev.density, (i, n) => {
      const a = (i / n) * TAU;
      return { pos: V(c.x, 0.3, c.z), vel: V(Math.cos(a), 0.05, Math.sin(a)).multiplyScalar(E * 1.4), drag: 1.6, life: 1.4, size: Ev * 0.25, size1: Ev * 0.5, shape: Shape.SMOKE, color: C(0x2a0a55), color1: C(0x000000), alpha: 0.5 };
    }, 'smoke');
    for (const e of fx.enemiesNear(c, E, 200)) fx.setStatus(e, 'pulled', 0.25, { center: c });
  });
}
