// Soulrender: crimson soul blade. Fast three-cut combo; its effects are thin red crescents, wisps and ghost swords.
import { pose } from '../poses.js';
import { slash, Slash, ghost, tipTrail, burst, motes, sigil, inwardStream, yawQ, aimQ, turn, C, rand, V, Shape, DecalStyle, DistortKind, THREE, TAU, ease } from '../fxkit.js';
const HOT = 0xffd9d2, RED = 0xff1f3d, DEEP = 0x6a0018, SOUL = 0xff8a96;

const cut = (sign, tilt) => ({
  swing: (w, c) => w.fx('swing', (fx) => { tipTrail(fx, w, c.dur * 0.75, { colA: HOT, colB: RED, width: 0.42, life: 0.16 });
    fx.after(c.hitAt * 0.55, () => { slash(fx, { pos: w.P.setY(w.P.y + 1.05), yaw: w.yaw, r: w.range(2.7), w: 1.1, arc: 2.6, sign, tilt, cols: [HOT, RED, DEEP], life: 0.27 });
      for (let i = 0; i < Math.min(3, w.st); i++) slash(fx, { pos: w.P.setY(w.P.y + 1.05), yaw: w.yaw - sign * 0.13 * (i + 1), r: w.range(2.7) - 0.2 * i, w: 0.5, arc: 2.4, sign, tilt: tilt + 0.09 * (i + 1), cols: [SOUL, DEEP, DEEP], life: 0.3 + 0.05 * i }); }); }),
  strike: (w, c) => { const l = w.arc(w.range(2.7), 1.3, w.normal(c.src.dmg), { kind: 'normal', knock: c.knock }); w.fx('hit', (fx) => l.slice(0, 6).forEach((e) => burst(fx, w.pos(e, 0.9), 9, { colA: HOT, colB: RED, speed: 6, size: 0.1 }))); return l; },
});
const drain = (w, from) => w.fx('soul', (fx) => { const s = { position: from.clone() }, a = rand(-2, 2); const tr = fx.trail({ target: s, width: 0.22, life: 0.35, colA: HOT, colB: RED });
  fx.task((t) => { const k = Math.min(1, t / 0.7), to = w.P.setY(w.P.y + 1.1); s.position.lerpVectors(from, to, ease.in(k)); s.position.x += Math.sin(k * Math.PI) * a; s.position.y += Math.sin(k * Math.PI) * 1.4; fx.emit({ pos: s.position, vel: V(0, 0.3, 0), life: 0.4, size: 0.3, size1: 0.05, shape: Shape.WISP, color: C(SOUL), color1: C(RED) }); return k < 1; }, () => { tr.stop(); burst(fx, w.P.setY(w.P.y + 1.1), 8, { colA: HOT, colB: RED, speed: 2.5 }); }); });

export default {
  id: 'soulrender', name: 'Soulrender', rarity: 'legendary', attack: 'Soul Slash', colors: [0x5a0a16, RED, HOT], accent: 'shard', style: 'Fast sword',
  lore: 'Every edge it has crossed still whispers inside the steel.', baseDamage: 1.3,
  combo: [
    { ...cut(1, 0.18), dmg: 1.3, dur: 0.32, hitAt: 0.12, lunge: 2.3, knock: 6, pose: pose([[0, { R: [-1.7, 0.95], g: -0.15, yaw: 0.55, lean: 0.05 }], [0.28, { R: [-1.6, 1.05], yaw: 0.65 }], [0.62, { R: [-1.35, -0.95], g: 0.1, yaw: -0.6, lean: 0.14, ease: 'out' }], [1, { R: [-1.2, -1.05], yaw: -0.5 }]]) },
    { ...cut(-1, -0.22), dmg: 1.3, dur: 0.32, hitAt: 0.12, lunge: 2.3, knock: 6, pose: pose([[0, { R: [-1.2, -1.05], g: 0, yaw: -0.6 }], [0.25, { R: [-1.25, -1.1], yaw: -0.65 }], [0.6, { R: [-1.75, 0.95], yaw: 0.55, lean: 0.12, ease: 'out' }], [1, { R: [-1.8, 1.0], yaw: 0.5 }]]) },
    { ...cut(1, 1.25), dmg: 2.4, dur: 0.46, hitAt: 0.18, lunge: 3.4, knock: 10, heavy: true, pose: pose([[0, { R: [-2.7, 0.25], g: -0.5, yaw: 0.25, lean: -0.12 }], [0.32, { R: [-2.95, 0.2], g: -0.65, yaw: 0.3, lean: -0.18 }], [0.55, { R: [-0.75, -0.15], g: 0.15, yaw: -0.2, lean: 0.4, ease: 'snap' }], [1, { R: [-0.65, -0.15], lean: 0.3 }]]) },
  ],
  passive: { name: 'Soul Drain', desc: 'Kills have a small chance to give back a heart. The chance grows with level.',
    onKill(w, e) { const m = w.memory, now = performance.now() / 1000; w.fx('soulkill', (fx) => fx.emit({ pos: w.pos(e, 1), vel: V(0, 1.6, 0), life: 0.9, size: 0.5, size1: 0.1, shape: Shape.WISP, color: C(SOUL), color1: C(RED), turb: 0.4 }));
      if (now < (m.drainAt || 0) || Math.random() > Math.min(0.35, 0.06 * w.s.passive)) return; m.drainAt = now + 12 * w.s.cooldown; const n = Math.min(6, 2 + w.st); for (let i = 0; i < n; i++) drain(w, w.pos(e, 0.7 + 0.2 * i)); w.after(0.7, () => w.heal()); } },
  autos: [{ name: 'Crimson Execution', desc: 'Every 5 landed cuts, an extra energy slash flies forward through everything.', icon: '☽', trigger: { hits: 5 },
    fire(w) { const { n, mul } = w.counted(1, 0.5), dir = w.dir, half = w.radius(1.1);
      for (let i = 0; i < n; i++) { const d = turn(dir, (i - (n - 1) / 2) * 0.22);
        w.shoot({ from: w.P.setY(w.P.y + 0.9), dir: d, speed: 17, life: 0.62, r: half, pierce: 99, dmg: w.power(2.2) * mul, knock: 5,
          look: (fx, sh) => { const s = slash(fx, { pos: sh.position, yaw: Math.atan2(d.x, d.z), r: half * 1.35, w: half * 0.75, arc: 2.5, tilt: 0.12, cols: [HOT, RED, DEEP], life: 0.75, sweep: 0.12 }); fx.task(() => { s.obj.position.copy(sh.position).addScaledVector(d, -half * 0.8); fx.emit({ pos: sh.position.clone().add(V(rand(-half, half), rand(-0.3, 0.3), rand(-half, half))), vel: V(0, 0.4, 0), life: 0.35, size: 0.14, shape: Shape.SPARK, color: C(HOT), color1: C(RED) }); return !sh.dead; }, () => s.kill(0.12)); } }); } } }],
  ultimate: { name: 'Soul Execution', desc: 'A colossal spectral blade forms overhead and falls forward, cutting everything in its path.', cooldown: 30, charge: 0.85, hold: 0.7,
    poses: [pose([[0, { R: [-1.6, 0.4], L: 'two', g: -0.4 }], [0.5, { R: [-2.9, 0.1], g: -0.1, lean: -0.15, lift: 0.05 }], [1, { R: [-3.05, 0.05], g: 0, lean: -0.22, lift: 0.12 }]], { fadeOut: 0.01 }),
      pose([[0, { R: [-3.05, 0.05], L: 'two', g: 0, lean: -0.22, lift: 0.12 }], [0.28, { R: [-0.7, -0.05], g: 0.1, lean: 0.5, lift: -0.08, ease: 'snap' }], [0.8, { R: [-0.65, -0.05], lean: 0.45 }], [1, { lean: 0.1 }]], { fadeIn: 0.01 })],
    start(w) { const len = w.radius(8); w.memory.ex = { p: w.P, dir: w.dir, yaw: w.yaw, len };
      w.fx('ult', (fx) => { const p = w.P; sigil(fx, p, 2.6, { colA: RED, colB: DEEP, life: 1.5, rotSpeed: 1.6, count: 14 }); fx.screen({ darken: 0.3, tint: 0x40000c, tintAmt: 0.25, life: 1.1, curve: (k) => Math.sin(Math.PI * k) });
        inwardStream(fx, p, 6, 90 + 20 * w.st, { colA: HOT, colB: RED, life: 0.8, y1: 2.6, swirl: 3.2 }); inwardStream(fx, p, 4, 22, { colA: SOUL, colB: RED, shape: Shape.WISP, size: 0.4, life: 0.8, y1: 2 });
        const dir = w.memory.ex.dir, side = V(dir.z, 0, -dir.x);
        for (let i = 0; i <= Math.min(4, w.st); i++) { const s = i === 0 ? 1 : 0.55, off = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.5;
          const base = p.clone().addScaledVector(side, off).add(V(0, 1.4, 0));
          ghost(fx, w, { colA: HOT, colB: RED, opacity: i ? 0.35 : 0.85, pos: base, life: 1.5, fadeIn: 0.5, fadeOut: 0.3, update: (k, dt, it) => { const t = it.t, up = Math.min(1, t / 0.85), fall = Math.min(1, Math.max(0, (t - 0.85) / 0.16)); const a = -0.25 * up + fall * fall * 1.75; it.obj.quaternion.setFromAxisAngle(side, a).multiply(yawQ(dir)); it.obj.scale.setScalar((len / 1.25) * s * ease.out(up)); } }); } }); },
    release(w) { const { p, dir, yaw, len } = w.memory.ex, mid = p.clone().addScaledVector(dir, len * 0.5), half = w.radius(2);
      w.after(0.13, () => { w.line(p, dir, len + 1, half, w.power(17), { knock: 11 }); w.shake(0.75); w.stop(0.09);
        w.fx('ult', (fx) => { const end = w.at(p.x + dir.x * len, p.z + dir.z * len);
          slash(fx, { pos: p.clone().add(V(0, 0.4, 0)), yaw, r: len, w: len * 0.45, arc: 1.5, tilt: Math.PI / 2, cols: [HOT, RED, DEEP], life: 0.55, sweep: 0.2 });
          for (let i = 0; i < 3 + w.st; i++) { const q = w.at(p.x + dir.x * len * (i + 1) / (3 + w.st), p.z + dir.z * len * (i + 1) / (3 + w.st)); fx.after(i * 0.035, () => { fx.shockwave(q, half * 1.5, { colA: HOT, colB: RED, life: 0.5, distort: i % 2 ? 0 : 0.35 }); burst(fx, q.clone().add(V(0, 0.2, 0)), 22, { colA: HOT, colB: RED, speed: 10, up: 1.4 }); motes(fx, q, half, 5, { colA: SOUL, colB: RED, shape: Shape.WISP, size: 0.5, up: 3, life: 1.3 }); }); }
          fx.decal({ pos: mid, radius: len * 0.55, style: DecalStyle.CRACKS, colA: RED, colB: DEEP, life: 2.4, fadeOut: 1.4, count: 9 });
          fx.shockwave(end, w.radius(5.5), { colA: HOT, colB: RED, life: 0.75, width: 0.07, distort: 0.8 }); sigil(fx, end, w.radius(3.2), { colA: RED, colB: DEEP, life: 1.4, count: 18, rotSpeed: -1 });
          fx.light({ pos: mid.clone().add(V(0, 2, 0)), color: RED, intensity: 90, distance: 18, life: 0.6 }); fx.screen({ flash: 0xff2a40, flashAmt: 0.28, chroma: 0.7, life: 0.35 }); }); });
      if (w.st >= 3) w.after(0.42, () => { w.line(p, dir, len, half, w.power(4), { knock: 3 }); w.fx('ult', (fx) => { for (const s of [-1, 1]) slash(fx, { pos: mid.clone().add(V(0, 1, 0)), yaw: yaw + s * 0.5, r: len * 0.6, w: 1.4, arc: 2.6, tilt: s * 0.7, sign: s, cols: [SOUL, RED, DEEP], life: 0.45 }); }); }); } },
  aura: { rate: 7, emit: (fx, p, w, k) => fx.emit({ pos: p, vel: V(rand(-0.2, 0.2), rand(0.2, 0.7), rand(-0.2, 0.2)), life: rand(0.5, 1), size: w.st > 2 ? 0.2 : 0.13, size1: 0.03, shape: Math.random() < 0.35 ? Shape.WISP : Shape.EMBER, color: C(HOT), color1: C(RED), turb: 0.3 }), sigil: { style: DecalStyle.RUNES, count: 9 } },
};
