// Weapon combat: swings, projectiles, automatic abilities, ultimates and status effects.
// Weapons describe *what* happens (arsenal/<id>.js); this file owns timing, damage and targets.
// All damage goes through the game's own hitEnemy(), so score, XP and bosses keep working.
import * as THREE from 'three';
import { COMBAT, QUALITY } from './config.js';
import { scaling, counted, everyHits } from './progression.js';
import { createWeaponModel } from './model.js';
import { createPoser } from './poses.js';
import { weaponSound } from './sound.js';

const MODS = { range: 1, speed: 1, crit: 0, critDmg: 0, boss: 1, dmg: 1, ability: 1, area: 1, skill: 1, slow: 1, block: 0, healthy: 1, knock: 1, pierce: 0 };
const MAX_SHOTS = 140;

export function createCombat(G) {
  const { player, enemies, ground, inventory } = G;
  let rig = G.rig;
  let def = null, model = null, token = 0, s = scaling('legendary', 1), mods = { ...MODS }, autos = [], memory = {}, spinning = false;
  let ult = null, auraAcc = 0, sigilT = 0, glow = 0, buff = { mul: 1, t: 0 };
  const cds = {}, timers = [], shots = [], status = new Map(), faces = new WeakMap();

  // ---------- weapon mounts on the runner ----------
  const mounts = {};
  for (const h of ['R', 'L']) {
    const g = new THREE.Group(); g.position.set(0, -0.46, 0.05); g.rotation.x = Math.PI - 0.85;
    g.twist = new THREE.Group(); g.add(g.twist); mounts[h] = g;
  }
  const floatMount = new THREE.Group();
  const poser = createPoser(mounts, () => rig);
  const poserFn = (dt, isSpin) => { spinning = isSpin; poser.update(dt, isSpin); };
  function attachRig(next) {
    rig = next;
    rig.armR?.add(mounts.R); rig.armL?.add(mounts.L); rig.root?.add(floatMount);
    rig.setPoser?.(poserFn);
    // Keep the starter (classic) sword visible until a unique weapon model is loaded.
    if (rig.sword) rig.sword.visible = !(def && model);
  }
  attachRig(rig);

  function equip(next) {
    const mine = ++token;
    def = next; model?.dispose(); model = null; ult = null; timers.length = 0; endShots(); memory = {}; buff = { mul: 1, t: 0 };
    // Keep the starter (classic) sword in the right hand until the unique weapon model loads.
    if (rig.sword) rig.sword.visible = true;
    poser.stop(); poser.setHold(def?.hold || null);
    refresh();
    if (!def) return;
    createWeaponModel(def, { shadows: true, env: G.env() }).then((m) => {
      if (mine !== token) { m.dispose(); return; }
      model = m; m.setLevel(inventory.level(def.id));
      const put = (hand, parent) => { const o = m.hands[hand]; if (!o) return; parent.add(o); o.position.set(0, 0, 0); };
      if (def.floating) { put('R', floatMount); floatMount.scale.setScalar(def.scale || 1); } else { put('R', mounts.R.twist); put('L', mounts.L.twist); for (const h of ['R', 'L']) mounts[h].scale.setScalar(def.scale || 1); }
      // The unique weapon model is now in the hand: hide the starter (classic) sword.
      if (rig.sword) rig.sword.visible = false;
      m.detach = () => { for (const h of ['R', 'L']) m.hands[h]?.removeFromParent(); };
      const dispose = m.dispose; m.dispose = () => { m.detach(); dispose(); };
    }).catch(() => { rig.sword.visible = true; });
  }

  function refresh() {
    if (!def) { autos = []; return; }
    s = scaling(def.rarity, inventory.level(def.id));
    mods = { ...MODS, ...def.passive.mods?.(s, w) };
    autos = def.autos.map((a, i) => ({ a, n: autos[i]?.a === a ? autos[i].n : 0, cd: autos[i]?.a === a ? autos[i].cd : 1.5, flash: 0 }));
    model?.setLevel(s.level);
  }

  // ---------- helpers given to the weapons ----------
  const w = {
    get P() { return new THREE.Vector3(player.pos.x, ground(player.pos.x, player.pos.z), player.pos.z); },
    get dir() { return new THREE.Vector3(Math.sin(player.facing), 0, Math.cos(player.facing)); },
    get yaw() { return player.facing; },
    get s() { return s; }, get mods() { return mods; }, get st() { return s.stage.index; }, get asc() { return s.stage.ascension; },
    get enemies() { return enemies.list; }, get memory() { return memory; }, player,
    at: (x, z, h = 0) => new THREE.Vector3(x, ground(x, z) + h, z),
    front: (d, h = 0) => { const p = w.P, f = w.dir; return w.at(p.x + f.x * d, p.z + f.z * d, h); },
    pos: (e, h = 0) => w.at(e.x, e.z, h), ground,
    /** Base number -> damage with rarity, level, passives and buffs, each exactly once. */
    normal: (x) => x * s.power * mods.dmg * buff.mul,
    power: (x) => x * s.ability * mods.ability * buff.mul,
    radius: (r) => r * s.radius * mods.area,
    range: (r) => r * mods.range,
    counted: (base, per) => counted(base, per, s),
    /** Decoration count: grows with every stage and slowly with each ascension. */
    look: (base, per) => Math.round(base + per * (s.stage.index + Math.min(6, s.stage.ascension) * 0.5)),
    tip(hand = 'R', k = 1) {
      const m = def?.floating ? floatMount : (model?.hands[hand] ? mounts[hand].twist : mounts.R.twist);
      const b = model?.box[hand]?.isEmpty?.() === false ? model.box[hand] : model?.box.R;
      const t = def?.tip || [0, b ? b.max.y : 1, 0];
      return m.localToWorld(new THREE.Vector3(t[0] * k, t[1] * k, t[2] * k));
    },
    ghost: (hand) => model?.ghost(hand) || null,
    near(p, r, max = Infinity, skip) {
      const out = [];
      for (const e of enemies.list) { if (!e.alive || e.entrance > 0 || skip?.has(e)) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d <= r + e.radius) out.push([d, e]); }
      return out.sort((a, b) => a[0] - b[0]).slice(0, max).map((x) => x[1]);
    },
    /** n target spots: enemies first (nearest), then free spots in the disc. */
    spots(p, r, n) {
      const near = w.near(p, r, n), out = near.map((e) => ({ e, pos: w.pos(e) }));
      while (out.length < n) { if (near.length && Math.random() < 0.6) { const e = near[(Math.random() * near.length) | 0]; out.push({ e: null, pos: w.at(e.x + (Math.random() - 0.5) * 3, e.z + (Math.random() - 0.5) * 3) }); } else { const a = Math.random() * 6.283, d = r * Math.sqrt(Math.random()); out.push({ e: null, pos: w.at(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d) }); } }
      return out;
    },
    /** Direction to the best target in front of the runner, else straight ahead. */
    aim(range = 18, half = 1.0) {
      const f = w.dir; let best = null, score = Infinity;
      for (const e of w.near(player.pos, range)) { const dx = e.x - player.pos.x, dz = e.z - player.pos.z, d = Math.hypot(dx, dz) || 1e-3, off = Math.acos(Math.min(1, Math.max(-1, (dx * f.x + dz * f.z) / d))); if (off > half) continue; const q = d + off * 7; if (q < score) { score = q; best = e; } }
      w.target = best;
      return best ? new THREE.Vector3(best.x - player.pos.x, 0, best.z - player.pos.z).normalize() : f;
    },
    hit(e, dmg, { knock = 4, from = player.pos, kind = 'ability', dir } = {}) {
      if (!e.alive) return false;
      let d = dmg * (e.type.boss ? mods.boss : 1) * (e.hp > e.maxHp * 0.5 ? mods.healthy : 1);
      const crit = Math.random() < Math.min(0.85, COMBAT.critChance + mods.crit);
      if (crit) d *= COMBAT.critDamage + s.critDamage + mods.critDmg;
      let kx = dir ? dir.x : e.x - from.x, kz = dir ? dir.z : e.z - from.z; const l = Math.hypot(kx, kz) || 1;
      knock *= mods.knock;
      const died = G.hitEnemy(e, d, (kx / l) * knock, (kz / l) * knock);
      if (kind === 'normal') cds[def.id] = Math.max(0, (cds[def.id] || 0) - COMBAT.ultRefundPerHit);
      if (crit) w.fx('crit', (fx) => fx.emit({ pos: w.pos(e, 1.3), vel: new THREE.Vector3(0, 1, 0), life: 0.28, size: 0.9, size1: 0.2, shape: 4, color: new THREE.Color(def.colors[1]), color1: new THREE.Color(def.colors[0]) }));
      return died;
    },
    area(p, r, dmg, o = {}) { const list = w.near(p, r).filter((e) => !o.skip?.has(e)); for (const e of list) { w.hit(e, dmg, { from: p, ...o }); o.each?.(e); } return list; },
    arc(range, half, dmg, o = {}) {
      const p = o.pos || player.pos, yaw = o.yaw ?? player.facing, out = [];
      for (const e of w.near(p, range)) { const a = Math.atan2(e.x - p.x, e.z - p.z) - yaw, d = Math.hypot(e.x - p.x, e.z - p.z); if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > half + Math.atan2(e.radius, Math.max(d, 0.4))) continue; w.hit(e, dmg, o); out.push(e); }
      return out;
    },
    line(p, dir, len, half, dmg, o = {}) {
      const out = [];
      for (const e of enemies.list) { if (!e.alive || o.skip?.has(e)) continue; const dx = e.x - p.x, dz = e.z - p.z, a = dx * dir.x + dz * dir.z, b = Math.abs(dx * dir.z - dz * dir.x); if (a < -e.radius || a > len + e.radius || b > half + e.radius) continue; o.skip?.add(e); w.hit(e, dmg, { dir, ...o }); o.each?.(e); out.push(e); }
      return out;
    },
    shoot(o) {
      if (shots.length >= MAX_SHOTS) endShot(shots[0]);
      const dir = o.dir.clone().setY(0).normalize(), speed = (o.speed ?? 18) * s.speed;
      const sh = { position: o.from.clone(), vel: dir.multiplyScalar(speed), h: o.from.y - ground(o.from.x, o.from.z), t: 0, life: o.life ?? 1.2, r: o.r ?? 0.35, pierce: (o.pierce ?? 0) + mods.pierce, homing: o.homing ?? 0, dmg: o.dmg, kind: o.kind || 'ability', knock: o.knock ?? 3, seen: new Set(o.skip), dead: false, o };
      shots.push(sh); if (o.look) w.fx('proj', (fx) => o.look(fx, sh)); return sh;
    },
    after(t, fn) { timers.push({ t, fn }); },
    every(dt, n, fn) { for (let i = 0; i < n; i++) timers.push({ t: dt * i, fn: () => fn(i) }); },
    /** fn(t, dt, k) each game frame for dur seconds. */
    run(dur, fn, end) { timers.push({ run: fn, dur, age: 0, end }); },
    slow(e, mul, time) { setStatus(e, Math.max(0.2, 1 - (1 - mul) * mods.slow), time * (mods.slow > 1 ? 1 + (mods.slow - 1) * 0.5 : 1), false); },
    freeze(e, time) { if (e.type.boss) setStatus(e, COMBAT.freezeBossSlow, time, false); else setStatus(e, 0, time, true); },
    burn(e, dps, time) { memory.burns ||= new Map(); memory.burns.set(e, { dps, t: time, tick: 0.5 }); w.fx('status', (fx) => fx.setStatus(face(e), 'burning', time)); },
    pull(e, c, force) { const dx = c.x - e.x, dz = c.z - e.z, d = Math.hypot(dx, dz) || 1; if (d < 0.6) return; const k = force / (e.type.mass || 1) * (e.type.boss ? 0.15 : 1); e.vx += (dx / d) * k; e.vz += (dz / d) * k; },
    enhance(mul, time) { buff = { mul: Math.max(buff.mul, mul), t: Math.max(buff.t, time) }; },
    get enhanced() { return buff.t > 0 ? buff.t : 0; },
    heal: () => G.heal(1),
    shake: (a) => G.addTrauma(a), stop: (t) => G.hitStop(t),
    sound: (k) => weaponSound(def.id, k),
    fx(event, fn) { if (def) G.abilityFx.weapon(def.id, event, fn); },
    /** A landed normal attack: drives the hit-based automatic abilities. */
    landed(e) {
      if (!e) return;
      memory.lastTarget = e; def.passive.onHit?.(w, e);
      for (const A of autos) {
        const tr = A.a.trigger;
        if (tr.hits) { if (++A.n >= everyHits(tr.hits, s)) { A.n = 0; fire(A, e); } }
        else if (tr.chance) { if (A.cd <= 0 && Math.random() < Math.min(0.75, tr.chance * s.frequency)) { A.cd = tr.gap ?? 0.4; fire(A, e); } }
        else if (tr.ready && A.cd <= 0) { A.cd = tr.ready * s.cooldown; fire(A, e); }
      }
    },
  };
  function fire(A, e) { A.flash = 1; w.sound('auto'); A.a.fire(w, e); G.onAuto?.(A.a); }
  function face(e) {
    let f = faces.get(e);
    if (!f) { const v = new THREE.Vector3(); f = { get position() { return v.set(e.x, ground(e.x, e.z), e.z); }, get dead() { return !e.alive; }, get radius() { return e.radius; }, get height() { return Math.min(5, 1 + e.radius * 1.8); } }; faces.set(e, f); }
    return f;
  }
  function setStatus(e, mul, time, frozen) {
    const c = status.get(e);
    if (c && c.mul <= mul && c.t > time) return;
    status.set(e, { mul: Math.min(mul, c ? c.mul : 1), t: Math.max(time, c ? c.t : 0), frozen: frozen || !!c?.frozen });
    w.fx('status', (fx) => fx.setStatus(face(e), frozen ? 'frozen' : 'slowed', time));
  }

  // ---------- shots ----------
  function endShot(sh, hitGround = true) { if (sh.dead) return; sh.dead = true; const i = shots.indexOf(sh); if (i >= 0) shots.splice(i, 1); if (hitGround) sh.o.onEnd?.(sh); }
  function endShots() { while (shots.length) endShot(shots[0], false); }
  function updateShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const sh = shots[i]; if (!sh) continue;
      sh.t += dt;
      if (sh.homing) {
        if (!sh.goal?.alive || sh.seen.has(sh.goal)) sh.goal = w.near(sh.position, 12, 1, sh.seen)[0];
        if (sh.goal) { const v = sh.vel.length(), want = new THREE.Vector3(sh.goal.x - sh.position.x, 0, sh.goal.z - sh.position.z).normalize().multiplyScalar(v); sh.vel.lerp(want, Math.min(1, sh.homing * dt)).setLength(v); }
      }
      sh.position.addScaledVector(sh.vel, dt);
      sh.position.y = ground(sh.position.x, sh.position.z) + sh.h;
      for (const e of enemies.list) {
        if (sh.dead) break;
        if (!e.alive || e.entrance > 0 || sh.seen.has(e) || Math.hypot(e.x - sh.position.x, e.z - sh.position.z) > sh.r + e.radius) continue;
        const first = sh.seen.size === (sh.o.skip?.size || 0); sh.seen.add(e);
        w.hit(e, sh.dmg, { dir: sh.vel, knock: sh.knock, kind: sh.kind });
        sh.o.onHit?.(e, sh);
        if (sh.kind === 'normal') w.landed(e);
        if (sh.pierce-- <= 0) endShot(sh, false);
      }
      if (!sh.dead && sh.t >= sh.life) endShot(sh);
    }
  }

  // ---------- frame ----------
  function update(dt) {
    if (!def) { return; }
    mods = { ...MODS, ...def.passive.mods?.(s, w) };
    if (buff.t > 0 && (buff.t -= dt) <= 0) buff = { mul: 1, t: 0 };
    for (const id of Object.keys(cds)) cds[id] = Math.max(0, cds[id] - dt);
    for (const [e, st] of status) {
      st.t -= dt;
      if (st.t <= 0 || !e.alive) { status.delete(e); continue; }
      if (st.frozen && (e.state === 'windup' || e.state === 'strike')) { e.state = 'recover'; e.t = Math.max(0.3, st.t); if (e.warn) e.warn.visible = false; if (e.orbMat) e.orbMat.opacity = 0; }
    }
    if (memory.burns) for (const [e, b] of memory.burns) { b.t -= dt; b.tick -= dt; if (!e.alive || b.t <= 0) { memory.burns.delete(e); continue; } if (b.tick <= 0) { b.tick = 0.5; w.hit(e, b.dps * 0.5, { knock: 0 }); } }
    for (let i = timers.length - 1; i >= 0; i--) {
      const T = timers[i]; if (!T) continue;
      if (T.run) { T.age += dt; const done = T.age >= T.dur; T.run(Math.min(T.age, T.dur), dt, Math.min(1, T.age / T.dur)); if (done) { const j = timers.indexOf(T); if (j >= 0) timers.splice(j, 1); T.end?.(); } }
      else if ((T.t -= dt) <= 0) { const j = timers.indexOf(T); if (j >= 0) timers.splice(j, 1); T.fn(); }
    }
    updateShots(dt);
    for (const A of autos) {
      A.cd = Math.max(0, A.cd - dt); A.flash = Math.max(0, A.flash - dt * 1.6);
      const tr = A.a.trigger;
      if (tr.cooldown && A.cd <= 0 && !ult) { const e = w.near(player.pos, w.radius(tr.within ?? 8), 1)[0]; if (e) { A.cd = tr.cooldown * s.cooldown; fire(A, e); } else A.cd = 0.25; }
    }
    if (ult) {
      ult.t += dt; player.invuln = Math.max(player.invuln, 0.35);
      if (!ult.released && ult.t >= def.ultimate.charge) { ult.released = true; model?.setCharging(false); poser.play(def.ultimate.poses[1], def.ultimate.hold); w.sound('ult'); def.ultimate.release(w); }
      if (ult.t >= def.ultimate.charge + def.ultimate.hold) ult = null;
    }
    glow += ((ult ? 1.6 : 0) - glow) * Math.min(1, dt * 6);
    aura(dt);
  }
  function aura(dt) {
    const A = def.aura, q = QUALITY[inventory.data.quality].aura; if (!A || !model) return;
    auraAcc += dt * A.rate * (1 + 0.45 * s.stage.index) * q;
    if (auraAcc >= 1) { const n = Math.min(6, auraAcc | 0); auraAcc -= n; G.abilityFx.raw((fx) => { for (let i = 0; i < n; i++) { const h = i % 2 && model.hands.L ? 'L' : 'R', k = 0.25 + 0.75 * Math.random(); A.emit(fx, w.tip(h, k), w, k); } }); }
    if (s.stage.index >= 4 && A.sigil && (sigilT -= dt) <= 0) { sigilT = 3; w.fx('aura', (fx) => fx.decal({ pos: w.P, follow: () => w.P, y: 0.05, radius: 1.1 + 0.12 * Math.min(8, s.stage.index + s.stage.ascension), colA: def.colors[1], colB: def.colors[0], life: 4, fadeIn: 1, fadeOut: 1, intensity: 0.4, rotSpeed: 0.4, ...A.sigil })); }
  }
  /** Visual update, also while the game is paused or in a menu (dt 0 then). */
  function animate(dt) {
    model?.update(dt, glow);
    if (def?.floating) { const t = performance.now() / 1000; floatMount.position.set(-0.78, 1.35 + Math.sin(t * 1.7) * 0.07 + (ult ? 0.7 : 0), ult ? 0.9 : 0.25); if (ult) floatMount.position.x = 0; floatMount.rotation.set(0.25, Math.PI + 0.2 + Math.sin(t) * 0.08, 0); }
  }

  return {
    w, equip, refresh, update, animate,
    cds, get def() { return def; }, get active() { return !!def; }, get busy() { return !!ult; },
    combo: () => def?.combo || null,
    /** Attack config with the current attack speed. */
    swing(cfg) { const k = 1 / mods.speed; return { ...cfg, kind: 'weapon', weapon: true, dur: cfg.dur * k, hitAt: cfg.hitAt * k, range: 0, halfArc: 0, src: cfg }; },
    begin(cfg) { if (cfg?.pose?.list?.length) poser.play(cfg.pose, cfg.dur); else poser.stop(); w.sound('swing'); cfg?.src?.swing?.(w, cfg); },
    strike(cfg) { const list = cfg.src.strike(w, cfg) || []; for (const e of list) w.landed(e); return list; },
    /** The K spin keeps its shape but uses the weapon's damage. */
    spin(cfg) { const list = w.area(player.pos, w.range(cfg.range), w.normal(def.spin ?? 2.4), { kind: 'normal', knock: cfg.knock }); def.spinFx?.(w); for (const e of list) w.landed(e); return list; },
    ultimate() {
      if (!def || ult || (cds[def.id] || 0) > 0) return false;
      // The classic sword has no poses ("None" ultimate): nothing to animate,
      // so never enter the ultimate state for it.
      if (!def.ultimate.poses?.length) return false;
      cds[def.id] = def.ultimate.cooldown * s.cooldown; ult = { t: 0, released: false };
      model?.setCharging(true); poser.play(def.ultimate.poses[0], def.ultimate.charge + 0.05); w.sound('charge'); def.ultimate.start(w); return true;
    },
    onKill(e) { if (def && !ult?.quiet) def.passive.onKill?.(w, e); },
    blocks: () => !!def && Math.random() < mods.block && (def.passive.onBlock?.(w), true),
    skillMul: () => (def ? mods.skill * (def.enhancesSkills ? buff.mul : 1) : 1),
    slowOf: (e) => status.get(e)?.mul ?? 1,
    speedMod: () => mods.speed,
    hud() {
      if (!def) return null;
      return { def, level: s.level, enhanced: buff.t > 0, ult: { left: cds[def.id] || 0, max: def.ultimate.cooldown * s.cooldown, busy: !!ult },
        autos: autos.map(({ a, n, cd, flash }) => ({ a, flash, fill: a.trigger.hits ? n / everyHits(a.trigger.hits, s) : a.trigger.chance ? 1 : 1 - Math.min(1, cd / ((a.trigger.cooldown || a.trigger.ready) * s.cooldown)) })) };
    },
    setRig(next) { if (!next || next === rig) return; if (rig.sword) rig.sword.visible = true; mounts.R.removeFromParent(); mounts.L.removeFromParent(); floatMount.removeFromParent(); attachRig(next); poser.stop(); },
    reset() { ult = null; timers.length = 0; endShots(); status.clear(); memory = {}; buff = { mul: 1, t: 0 }; for (const k of Object.keys(cds)) delete cds[k]; for (const A of autos) { A.n = 0; A.cd = 1.5; } poser.stop(); model?.setCharging(false); },
  };
}
