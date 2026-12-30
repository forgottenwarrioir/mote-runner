// Attack patterns for bosses 6-15 (waves 60-150), in the same step format as
// bosses.js. Every heavy attack is shown on the ground before it lands (H.warn
// circles fill up, then hit), so all of them can be dodged.
// e.ai.phase is 0, 1 or 2 and adds pressure as the boss loses health.

const clampPoint = (ctx, x, z, pad = 1.5) => {
  const lim = ctx.fieldRadius - pad;
  const r = Math.hypot(x, z);
  if (r > lim) { x *= lim / r; z *= lim / r; }
  return [x, z];
};
const wind = (e) => { e.state = 'windup'; e.t = 0; };
const strike = (e) => { e.state = 'strike'; e.t = 0; };
function act(e, dur, steps, recoverDur = 0.5) {
  const ai = e.ai;
  ai.act = true; ai.actT = 0; ai.steps = steps; ai.stepI = 0; ai.dur = dur; ai.recover = recoverDur;
}
const hit = (e, k = 1) => Math.max(1, Math.round(e.dmg * k * (e.ai.empower || 1)));
const ph = (e) => e.ai.phase || 0;
const A = (e) => e.s.area;
// Points spread around the player (first one on the player).
function around(ctx, n, r0, r1) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : r0 + Math.random() * (r1 - r0);
    out.push(clampPoint(ctx, ctx.playerX + Math.cos(a) * r, ctx.playerZ + Math.sin(a) * r));
  }
  return out;
}
// A line of warning circles from the boss towards (nx, nz), bursting one after another.
function lineOfWarns(e, ctx, H, nx, nz, n, gap, r, color, k = 1, start = 2.4, delay0 = 0.55, step = 0.07) {
  for (let i = 0; i < n; i++) {
    const p = clampPoint(ctx, e.x + nx * (start + i * gap), e.z + nz * (start + i * gap), 0.8);
    H.warn(p[0], p[1], r, delay0 + i * step, hit(e, k), { color });
  }
}
// Brighten or restore every glow on the model (used by charged-up states).
function glowBoost(e, k) {
  if (!e.built || !e.built.glows) return;
  for (const m of e.built.glows) {
    if (k === 1) { if (m.userData.boostBase !== undefined) { m.emissiveIntensity = m.userData.boostBase; delete m.userData.boostBase; } }
    else { if (m.userData.boostBase === undefined) m.userData.boostBase = m.emissiveIntensity; m.emissiveIntensity = m.userData.boostBase * k; }
  }
}
const summonCap = (e, H, cap) => H.countSummons(e) < cap;

// ---------- BOSS 6: THE PLAGUE MATRIARCH ---------- (poison and area control)
const PLAGUE = [
  { id: 'strike', cd: 2.2, first: 2.0, melee: true, when: (e, d) => d < 5.2,
    run(e) { act(e, 1.1, [{ at: 0, fn: wind }, { at: 0.55, fn: (e, ctx, H) => { strike(e); H.frontHit(e, ctx, 5.2 * A(e), 0.9, hit(e)); H.shock(e.x + Math.sin(e.yaw) * 3, e.z + Math.cos(e.yaw) * 3, 2.4, 0.35, 0, { color: 0x9aff3a }); H.sound(ctx, 'swipe'); } }], 0.45); } },
  { id: 'spit', cd: 4.0, first: 3.0, sound: 'cast',
    run(e) {
      const n = 3 + ph(e) * 2 + e.s.summonExtra;
      act(e, 1.3, [{ at: 0, fn: wind }, { at: 0.55, fn: (e, ctx, H) => { strike(e); H.fireProj(e, ctx, n, 0.32, { color: 0xb8ff5a, emissive: 0x6aff1a, speed: 8, life: 2.6, dmgMul: 0.5, status: 'poison', statusT: 2.5 }); H.sound(ctx, 'fire'); } }], 0.45);
    } },
  { id: 'clouds', cd: 8, first: 5,
    run(e) {
      const n = 3 + ph(e) + e.s.summonExtra;
      act(e, 1.4, [{ at: 0, fn: wind }, { at: 0.4, fn: (e, ctx, H) => {
        for (const p of around(ctx, n, 3, 8)) {
          H.warn(p[0], p[1], 2.4 * A(e), 0.9, 0, { color: 0x7acc2a });
          H.zone(p[0], p[1], 2.4 * A(e), 5.5, { tick: 0.9, status: 'poison', statusT: 2.2, color: 0x6acc2a, ringColor: 0xb8ff5a });
        }
        H.sound(ctx, 'cast');
      } }], 0.5);
    } },
  { id: 'brood', cd: 15, first: 7, when: (e, d, ctx, H) => summonCap(e, H, 5),
    run(e) { act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.5, fn: (e, ctx, H) => { H.summon(e, ctx, 'plaguecarrier', 2 + Math.floor(e.s.summonExtra / 2), { hpMul: 1 + 0.12 * e.s.summonExtra }); H.shock(e.x, e.z, 4, 0.5, 0, { color: 0x9aff3a }); H.sound(ctx, 'cast'); } }], 0.4); } },
  // Special: Toxic Outbreak. A wide green warning grows under the boss, then a poison cloud fills it.
  { id: 'outbreak', cd: 17, first: 10, sound: 'roar',
    run(e) {
      const R = (9 + ph(e) * 1.5) * A(e);
      act(e, 2.2, [
        { at: 0, fn: (e, ctx, H) => { wind(e); H.warn(e.x, e.z, R, 1.5, hit(e), { color: 0x9aff3a }); glowBoost(e, 2); } },
        { at: 1.5, fn: (e, ctx, H) => {
          strike(e); glowBoost(e, 1);
          H.shock(e.x, e.z, R * 1.15, 0.8, 0, { color: 0xb8ff5a });
          H.zone(e.x, e.z, R * 0.85, 4.5, { tick: 0.9, status: 'poison', statusT: 2.5, color: 0x5aaa1a, ringColor: 0x9aff3a });
          H.sound(ctx, 'boom');
        } },
      ], 0.6);
    } },
];

// ---------- BOSS 7: THE CELESTIAL JUDGE ---------- (light beams, shields, aerial moves)
const CELESTIAL = [
  { id: 'beam', cd: 3.6, first: 2.4, when: (e, d) => d < 22,
    run(e, ctx, H, dist, nx, nz) {
      const n = 7 + ph(e) * 2;
      act(e, 1.4, [{ at: 0, fn: wind }, { at: 0.35, fn: (e, ctx, H) => { strike(e); lineOfWarns(e, ctx, H, nx, nz, n, 1.7, 1.3 * A(e), 0xfff0b0, 1, 2.2, 0.6, 0.03); H.sound(ctx, 'fire'); } }], 0.45);
    } },
  { id: 'radiant', cd: 7, first: 4.5,
    run(e) {
      act(e, 1.6, [{ at: 0, fn: wind }, { at: 0.4, fn: (e, ctx, H) => {
        // Three expanding rings of light around the Judge, then light pillars at the player.
        for (let w = 0; w < 2 + (ph(e) >= 1 ? 1 : 0); w++) H.shock(e.x, e.z, (6 + w * 3) * A(e), 0.8 + w * 0.25, hit(e, 0.7), { color: w % 2 ? 0xffd060 : 0xfff6d0 });
        for (const p of around(ctx, 3 + ph(e), 2, 6)) H.warn(p[0], p[1], 1.8 * A(e), 0.85, hit(e), { color: 0xffe08a });
        H.sound(ctx, 'cast');
      } }], 0.5);
    } },
  { id: 'aegis', cd: 14, first: 9, when: (e) => e.hp < e.maxHp * 0.85 && e.shieldT <= 0, sound: 'cast',
    run(e) { act(e, 0.9, [{ at: 0, fn: wind }, { at: 0.3, fn: (e, ctx, H) => { strike(e); H.shield(e, 3.2, 0.6, 0xffe08a); H.shock(e.x, e.z, 4, 0.5, 0, { color: 0xfff0b0 }); } }], 0.4); } },
  // A short flight to a new spot; it lands with a radiant ring.
  { id: 'ascend', cd: 8, first: 6,
    run(e) {
      const ox = e.x, oz = e.z;
      act(e, 1.1, [{ at: 0, fn: wind }, { at: 0.35, fn: (e, ctx, H) => {
        H.shock(ox, oz, 3, 0.4, 0, { color: 0xffe08a });
        H.blink(e, ctx, 6, 10);
        H.warn(e.x, e.z, 3.2 * A(e), 0.5, hit(e), { color: 0xfff0b0 });
        H.sound(ctx, 'cast');
      } }], 0.5);
    } },
  // Special: Divine Judgement. A glowing sigil marks the player's spot; a pillar of light lands on it.
  { id: 'judgement', cd: 16, first: 10, sound: 'roar',
    run(e) {
      act(e, 2.4, [
        { at: 0, fn: (e, ctx, H) => {
          wind(e); glowBoost(e, 2.2);
          H.warn(ctx.playerX, ctx.playerZ, 4.2 * A(e), 1.6, hit(e, 1.5), { color: 0xffd060 });
          H.shock(ctx.playerX, ctx.playerZ, 0.6, 1.5, 0, { color: 0xfff0b0, startR: 4.4 * A(e) });
          for (const p of around(ctx, 2 + ph(e) * 2, 6, 10)) H.warn(p[0], p[1], 2.4 * A(e), 1.9, hit(e), { color: 0xffe08a });
          H.sound(ctx, 'cast');
        } },
        { at: 1.6, fn: (e, ctx, H) => { strike(e); glowBoost(e, 1); H.sound(ctx, 'boom'); } },
      ], 0.6);
    } },
];

// ---------- BOSS 8: THE FROST TITAN ---------- (ice tank, slows)
const FROST = [
  { id: 'hammer', cd: 2.4, first: 2.2, melee: true, when: (e, d) => d < 5.8,
    run(e) { act(e, 1.3, [{ at: 0, fn: wind }, { at: 0.7, fn: (e, ctx, H) => { strike(e); H.frontHit(e, ctx, 5.8 * A(e), 0.85, hit(e)); H.shock(e.x + Math.sin(e.yaw) * 3.2, e.z + Math.cos(e.yaw) * 3.2, 3, 0.45, 0, { color: 0xbfe8ff }); H.sound(ctx, 'boom'); } }], 0.55); } },
  { id: 'shard', cd: 4.5, first: 3.5, when: (e, d) => d > 4,
    run(e) {
      const n = 1 + ph(e) + Math.min(2, e.s.summonExtra);
      act(e, 1.4, [{ at: 0, fn: wind }, { at: 0.7, fn: (e, ctx, H) => { strike(e); H.fireProj(e, ctx, n, 0.25, { color: 0xd8f4ff, emissive: 0x7ad0ff, speed: 7, life: 3.2, dmgMul: 0.9, status: 'slow', statusV: 0.55, statusT: 2 }); H.sound(ctx, 'fire'); } }], 0.5);
    } },
  { id: 'rime', cd: 7.5, first: 5,
    run(e) {
      act(e, 1.3, [{ at: 0, fn: wind }, { at: 0.45, fn: (e, ctx, H) => {
        for (const p of around(ctx, 3 + ph(e), 2.5, 7)) {
          H.warn(p[0], p[1], 2.6 * A(e), 0.9, hit(e, 0.8), { color: 0x9ad8ff });
          H.zone(p[0], p[1], 2.6 * A(e), 4.5, { tick: 0.4, status: 'slow', statusV: 0.55, statusT: 1.0, color: 0x8ac8ff, ringColor: 0xd8f4ff });
        }
        H.sound(ctx, 'cast');
      } }], 0.5);
    } },
  { id: 'stomp', cd: 9, first: 7, when: (e, d) => d < 9,
    run(e) {
      act(e, 1.5, [{ at: 0, fn: (e, ctx, H) => { wind(e); H.warn(e.x, e.z, 6 * A(e), 0.85, hit(e), { color: 0x9ad8ff }); } },
        { at: 0.85, fn: (e, ctx, H) => { strike(e); H.shock(e.x, e.z, 10 * A(e), 1.1, hit(e, 0.6), { color: 0xbfe8ff }); H.sound(ctx, 'boom'); } }], 0.6);
    } },
  // Special: Absolute Zero. A huge frost field spreads out and slows everything inside for a while.
  { id: 'zero', cd: 18, first: 10, sound: 'roar',
    run(e) {
      const R = (12 + ph(e) * 2) * A(e);
      act(e, 2.3, [
        { at: 0, fn: (e, ctx, H) => { wind(e); glowBoost(e, 2.2); H.warn(e.x, e.z, 5 * A(e), 1.4, hit(e, 1.3), { color: 0x8ad8ff }); H.shock(e.x, e.z, R, 1.4, 0, { color: 0xd8f4ff }); } },
        { at: 1.4, fn: (e, ctx, H) => {
          strike(e); glowBoost(e, 1);
          H.zone(e.x, e.z, R, 5.5, { tick: 0.35, status: 'slow', statusV: 0.5, statusT: 0.8, color: 0x6ab8ff, ringColor: 0xd8f4ff });
          H.shock(e.x, e.z, R * 1.1, 1.0, 0, { color: 0x8ad8ff });
          H.sound(ctx, 'boom');
        } },
      ], 0.6);
    } },
];

// ---------- BOSS 9: THE STORM DEVOURER ---------- (fast flyer, lightning)
const STORM = [
  { id: 'bite', cd: 2.2, first: 2.0, melee: true, when: (e, d) => d < 4.8,
    run(e) { act(e, 0.9, [{ at: 0, fn: wind }, { at: 0.45, fn: (e, ctx, H) => { strike(e); H.frontHit(e, ctx, 4.8 * A(e), 0.75, hit(e)); H.sound(ctx, 'swipe'); } }], 0.4); } },
  { id: 'bolts', cd: 3.0, first: 2.0,
    run(e) {
      const n = 3 + ph(e) * 2;
      act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.4, fn: (e, ctx, H) => { strike(e); H.fireProj(e, ctx, n, 0.22, { color: 0xbfeaff, emissive: 0x5ac8ff, speed: 12, life: 2.0, dmgMul: 0.5 }); H.sound(ctx, 'fire'); } }], 0.35);
    } },
  { id: 'strikes', cd: 6.5, first: 4.5,
    run(e) {
      act(e, 1.2, [{ at: 0, fn: wind }, { at: 0.3, fn: (e, ctx, H) => {
        let i = 0;
        for (const p of around(ctx, 4 + ph(e) * 2, 2, 7)) { H.warn(p[0], p[1], 1.9 * A(e), 0.75 + 0.12 * i, hit(e), { color: 0x9ae0ff }); i++; }
        H.sound(ctx, 'cast');
      } }], 0.45);
    } },
  // Sweeping dive across the arena: a marked lane, then it rushes through it.
  { id: 'sweep', cd: 8, first: 6, when: (e, d) => d > 4 && d < 20, sound: 'roar',
    run(e, ctx, H, dist, nx, nz) {
      const spd = e.speed * 5;
      act(e, 1.7, [
        { at: 0, fn: (e, ctx, H) => { wind(e); lineOfWarns(e, ctx, H, nx, nz, 6, 2.2, 1.6, 0x5ac8ff, 0, 1.5, 0.75, 0); } },
        { at: 0.75, fn: (e) => { strike(e); e.ai.charge = { vx: nx, vz: nz, spd, t: 0.75, hit: false }; } },
      ], 0.6);
    } },
  // Special: Thunderfall. Many lightning strike zones, clearly marked, landing in waves.
  { id: 'thunderfall', cd: 15, first: 9, sound: 'roar',
    run(e) {
      const waves = 3 + ph(e);
      const steps = [{ at: 0, fn: (e) => { wind(e); glowBoost(e, 2.2); } }];
      for (let w = 0; w < waves; w++) steps.push({ at: 0.3 + w * 0.55, fn: (e, ctx, H) => {
        for (const p of around(ctx, 4 + ph(e), 1.5, 9)) H.warn(p[0], p[1], 2.1 * A(e), 0.9, hit(e), { color: 0x9ae0ff });
        H.sound(ctx, 'fire');
      } });
      steps.push({ at: 0.3 + waves * 0.55 + 0.6, fn: (e) => { strike(e); glowBoost(e, 1); } });
      act(e, 0.3 + waves * 0.55 + 0.8, steps, 0.5);
    } },
];

// ---------- BOSS 10: THE BLOOD REVENANT ---------- (fast sword combos, dashes)
const BLOOD = [
  { id: 'combo', cd: 1.8, first: 1.6, melee: true, when: (e, d) => d < 4.4,
    run(e) {
      const hits = 2 + (ph(e) >= 1 ? 1 : 0) + (e.ai.blood > 0 ? 1 : 0);
      const steps = [];
      for (let i = 0; i < hits; i++) {
        steps.push({ at: i * 0.42, fn: wind });
        steps.push({ at: i * 0.42 + 0.3, fn: (e, ctx, H) => { strike(e); H.frontHit(e, ctx, 4.4 * A(e), 1.0, hit(e)); H.shock(e.x + Math.sin(e.yaw) * 2.2, e.z + Math.cos(e.yaw) * 2.2, 2.2, 0.25, 0, { color: 0xff2a3a }); H.sound(ctx, 'swipe'); } });
      }
      act(e, hits * 0.42 + 0.15, steps, 0.4);
    } },
  { id: 'lunge', cd: 5, first: 3.5, when: (e, d) => d > 4 && d < 16,
    run(e, ctx, H, dist, nx, nz) {
      act(e, 1.1, [
        { at: 0, fn: (e, ctx, H) => { wind(e); H.warn(e.x + nx * 5, e.z + nz * 5, 1.6, 0.45, 0, { color: 0xff2a3a }); } },
        { at: 0.45, fn: (e) => { strike(e); e.ai.charge = { vx: nx, vz: nz, spd: e.speed * 5.5, t: 0.45, hit: false }; } },
      ], 0.4);
    } },
  // Crimson energy waves: rings that roll out from the blade.
  { id: 'wave', cd: 7, first: 5,
    run(e) {
      act(e, 1.3, [{ at: 0, fn: wind }, { at: 0.5, fn: (e, ctx, H) => {
        strike(e);
        for (let w = 0; w < 2 + ph(e); w++) H.shock(e.x, e.z, (7 + w * 2.5) * A(e), 0.9 + w * 0.2, hit(e, 0.7), { color: w % 2 ? 0xff5a6a : 0xff1a2a });
        H.fireProj(e, ctx, 5 + ph(e) * 2, 0.3, { color: 0xff6a7a, emissive: 0xff1a2a, speed: 10, life: 1.6, dmgMul: 0.5 });
        H.sound(ctx, 'boom');
      } }], 0.5);
    } },
  // Special: Blood Awakening. For a while it attacks much faster and its blade burns crimson.
  { id: 'awakening', cd: 18, first: 8, sound: 'roar',
    run(e) {
      act(e, 1.5, [{ at: 0, fn: wind }, { at: 0.9, fn: (e, ctx, H) => {
        strike(e);
        e.ai.blood = 6 + ph(e) * 1.5;
        glowBoost(e, 2.5);
        H.shock(e.x, e.z, 5, 0.6, 0, { color: 0xff1a2a });
        H.shield(e, 1.5, 0.35, 0xff1a2a);
      } }], 0.3);
    } },
];

// ---------- BOSS 11: THE CRYSTAL OVERLORD ---------- (defensive ranged)
const CRYSTAL = [
  { id: 'shards', cd: 3.4, first: 2.2,
    run(e) {
      const n = 4 + ph(e) * 2 + e.s.summonExtra;
      act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.45, fn: (e, ctx, H) => { strike(e); H.fireProj(e, ctx, n, 0.28, { color: 0xc8dcff, emissive: 0x7ad0ff, speed: 9, life: 2.6, dmgMul: 0.5 }); H.sound(ctx, 'fire'); } }], 0.4);
    } },
  { id: 'rain', cd: 7, first: 5,
    run(e) {
      act(e, 1.2, [{ at: 0, fn: wind }, { at: 0.35, fn: (e, ctx, H) => {
        let i = 0;
        for (const p of around(ctx, 5 + ph(e) * 2, 2, 7)) { H.warn(p[0], p[1], 1.7 * A(e), 0.8 + i * 0.06, hit(e), { color: 0x9ab8ff }); i++; }
        H.sound(ctx, 'cast');
      } }], 0.45);
    } },
  { id: 'stomp', cd: 6, first: 4, when: (e, d) => d < 6,
    run(e) {
      act(e, 1.2, [{ at: 0, fn: (e, ctx, H) => { wind(e); H.warn(e.x, e.z, 5.5 * A(e), 0.7, hit(e), { color: 0x7ad0ff }); } },
        { at: 0.7, fn: (e, ctx, H) => { strike(e); H.shock(e.x, e.z, 7 * A(e), 0.6, 0, { color: 0xc8dcff }); H.sound(ctx, 'boom'); } }], 0.5);
    } },
  // Crystal barrier: its armour closes over the core and blocks most damage for a few seconds.
  { id: 'barrier', cd: 13, first: 8, when: (e) => e.shieldT <= 0, sound: 'cast',
    run(e) { act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.4, fn: (e, ctx, H) => { strike(e); H.shield(e, 3 + ph(e) * 0.5, 0.7, 0x9ab8ff); H.shock(e.x, e.z, 4.5, 0.5, 0, { color: 0x9ab8ff }); } }], 0.4); } },
  // Special: Shattered Dominion. Crystal formations rise around the arena; each one
  // is a dangerous spot and fires shards at the player until it shatters.
  { id: 'dominion', cd: 18, first: 10, sound: 'roar',
    run(e) {
      const n = 3 + ph(e);
      const spots = [];
      const steps = [{ at: 0, fn: (e, ctx, H) => {
        wind(e); glowBoost(e, 2);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + Math.random() * 0.6, r = 6 + Math.random() * 4;
          const p = clampPoint(ctx, ctx.playerX + Math.cos(a) * r, ctx.playerZ + Math.sin(a) * r);
          spots.push(p);
          H.warn(p[0], p[1], 2.0, 0.9, hit(e), { color: 0x7ad0ff });
          H.zone(p[0], p[1], 2.0, 6, { tick: 0.7, dmg: hit(e, 0.5), color: 0x5a8aff, ringColor: 0xc8dcff });
        }
        H.sound(ctx, 'cast');
      } }];
      // The formations pulse: shard bursts land near the player from each spot in turn.
      for (let k = 0; k < 4; k++) steps.push({ at: 1.2 + k * 0.5, fn: (e, ctx, H) => {
        const p = spots[k % spots.length];
        if (!p) return;
        const dx = ctx.playerX - p[0], dz = ctx.playerZ - p[1], d = Math.hypot(dx, dz) || 1;
        lineOfWarns({ x: p[0], z: p[1], dmg: e.dmg, ai: e.ai }, ctx, H, dx / d, dz / d, 4, 1.6, 1.2, 0x9ab8ff, 1, 1.8, 0.6, 0.06);
      } });
      steps.push({ at: 3.3, fn: (e) => { strike(e); glowBoost(e, 1); } });
      act(e, 3.4, steps, 0.5);
    } },
];

// ---------- BOSS 12: THE NIGHTMARE KING ---------- (deception, teleports, changing patterns)
const NIGHTMARE = [
  { id: 'rake', cd: 2.0, first: 1.8, melee: true, when: (e, d) => d < 5.0,
    run(e) { act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.5, fn: (e, ctx, H) => { strike(e); H.frontHit(e, ctx, 5.0 * A(e), 1.1, hit(e)); H.sound(ctx, 'swipe'); } }], 0.4); } },
  { id: 'shadows', cd: 3.6, first: 2.5,
    run(e) {
      // Its pattern changes each time: a wide fan, a tight burst or a full ring.
      const mode = (e.ai.nmMode = ((e.ai.nmMode || 0) + 1) % 3);
      act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.45, fn: (e, ctx, H) => {
        strike(e);
        const o = { color: 0xc89cff, emissive: 0x7a2aff, speed: 8.5, life: 2.6, dmgMul: 0.5 };
        if (mode === 0) H.fireProj(e, ctx, 5 + ph(e) * 2, 0.4, o);
        else if (mode === 1) H.fireProj(e, ctx, 3 + ph(e), 0.12, { ...o, speed: 11 });
        else H.fireProj(e, ctx, 8 + ph(e) * 2, 0, { ...o, fullRing: true, speed: 7 });
        H.sound(ctx, 'fire');
      } }], 0.4);
    } },
  { id: 'blink', cd: 5.5, first: 4,
    run(e) {
      const ox = e.x, oz = e.z;
      act(e, 0.9, [{ at: 0, fn: wind }, { at: 0.3, fn: (e, ctx, H) => {
        H.shock(ox, oz, 3, 0.4, 0, { color: 0xa040ff });
        H.blink(e, ctx, 4.5, 8);
        H.warn(e.x, e.z, 3.0 * A(e), 0.55, hit(e), { color: 0xa040ff });
        H.sound(ctx, 'cast');
      } }], 0.4);
    } },
  // Illusions: shadow copies (Night Terrors) step out of the dark beside it.
  { id: 'illusions', cd: 14, first: 7, when: (e, d, ctx, H) => summonCap(e, H, 4),
    run(e) { act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.5, fn: (e, ctx, H) => { H.summon(e, ctx, 'nightterror', 2 + (ph(e) >= 2 ? 1 : 0), { hpMul: 0.6 }); H.shock(e.x, e.z, 5, 0.6, 0, { color: 0x7a2aff }); H.sound(ctx, 'cast'); } }], 0.4); } },
  // Special: Nightmare Realm. Patches of darkness spread around the player; they hurt
  // and slow, but each one is clearly ringed and gaps are always left between them.
  { id: 'realm', cd: 17, first: 10, sound: 'roar',
    run(e) {
      act(e, 2.0, [
        { at: 0, fn: (e) => { wind(e); glowBoost(e, 2.2); } },
        { at: 0.6, fn: (e, ctx, H) => {
          const n = 5 + ph(e);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2, r = 4.5 + (i % 2) * 3;
            const p = clampPoint(ctx, ctx.playerX + Math.cos(a) * r, ctx.playerZ + Math.sin(a) * r);
            H.warn(p[0], p[1], 2.4, 0.8, 0, { color: 0x6a1aaa });
            H.zone(p[0], p[1], 2.4, 6, { tick: 0.6, dmg: 1, status: 'slow', statusV: 0.6, statusT: 0.8, color: 0x2a0a4a, ringColor: 0xa040ff });
          }
          H.blink(e, ctx, 8, 12);
          H.sound(ctx, 'cast');
        } },
        { at: 1.8, fn: (e) => { strike(e); glowBoost(e, 1); } },
      ], 0.5);
    } },
];

// ---------- BOSS 13: THE MECHANICAL DREADNOUGHT ---------- (armoured mech tank)
const DREAD = [
  { id: 'hammer', cd: 2.6, first: 2.2, melee: true, when: (e, d) => d < 5.4,
    run(e) { act(e, 1.3, [{ at: 0, fn: wind }, { at: 0.7, fn: (e, ctx, H) => { strike(e); H.frontHit(e, ctx, 5.4 * A(e), 0.8, hit(e)); H.shock(e.x + Math.sin(e.yaw) * 3, e.z + Math.cos(e.yaw) * 3, 3, 0.4, 0, { color: 0xffa040 }); H.sound(ctx, 'boom'); } }], 0.55); } },
  { id: 'cannon', cd: 3.2, first: 2.6,
    run(e) {
      const bursts = 2 + ph(e);
      const steps = [{ at: 0, fn: wind }];
      for (let b = 0; b < bursts; b++) steps.push({ at: 0.45 + b * 0.3, fn: (e, ctx, H) => { strike(e); H.fireProj(e, ctx, 2, 0.12, { color: 0x9af8ff, emissive: 0x4af0ff, speed: 13, life: 2.0, dmgMul: 0.5 }); H.sound(ctx, 'fire'); } });
      act(e, 0.6 + bursts * 0.3, steps, 0.45);
    } },
  { id: 'missiles', cd: 8, first: 5,
    run(e) {
      act(e, 1.3, [{ at: 0, fn: wind }, { at: 0.4, fn: (e, ctx, H) => {
        let i = 0;
        for (const p of around(ctx, 5 + ph(e) * 2, 2, 8)) { H.warn(p[0], p[1], 2.0 * A(e), 0.95 + i * 0.1, hit(e), { color: 0xff8a2a }); i++; }
        H.sound(ctx, 'cast');
      } }], 0.5);
    } },
  { id: 'deploy', cd: 16, first: 7, when: (e, d, ctx, H) => summonCap(e, H, 3),
    run(e) { act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.5, fn: (e, ctx, H) => { H.summon(e, ctx, 'ironbrute', 1 + (ph(e) >= 1 ? 1 : 0), { hpMul: 0.5 }); H.shock(e.x, e.z, 4, 0.5, 0, { color: 0x4af0ff }); H.sound(ctx, 'cast'); } }], 0.4); } },
  // Armour plating locks down: most damage is blocked for a few seconds.
  { id: 'plating', cd: 12, first: 8, when: (e) => e.shieldT <= 0 && e.hp < e.maxHp * 0.9, sound: 'cast',
    run(e) { act(e, 0.8, [{ at: 0, fn: wind }, { at: 0.3, fn: (e, ctx, H) => { strike(e); H.shield(e, 3.5, 0.65, 0xffa040); } }], 0.3); } },
  // Special: Reactor Overload. The reactor charges for two seconds (shown by a wide
  // warning and inward rings), then a huge energy pulse bursts out.
  { id: 'overload', cd: 17, first: 11, sound: 'roar',
    run(e) {
      const R = (10 + ph(e) * 1.5) * A(e);
      act(e, 2.8, [
        { at: 0, fn: (e, ctx, H) => { wind(e); glowBoost(e, 2.5); H.warn(e.x, e.z, R, 2.0, hit(e, 1.5), { color: 0x4af0ff }); H.shock(e.x, e.z, 1.5, 1.9, 0, { color: 0x9af8ff, startR: R }); } },
        { at: 2.0, fn: (e, ctx, H) => { strike(e); glowBoost(e, 1); H.shock(e.x, e.z, R * 1.25, 0.7, 0, { color: 0xffffff }); H.shock(e.x, e.z, R * 1.6, 1.1, hit(e, 0.5), { color: 0x4af0ff }); H.sound(ctx, 'boom'); } },
      ], 0.8);
    } },
];

// ---------- BOSS 14: THE SOUL EATER ---------- (spectral ranged, drains its minions)
const SOUL = [
  { id: 'swipe', cd: 2.2, first: 2.0, melee: true, when: (e, d) => d < 4.6,
    run(e) { act(e, 0.95, [{ at: 0, fn: wind }, { at: 0.45, fn: (e, ctx, H) => { strike(e); H.frontHit(e, ctx, 4.6 * A(e), 1.0, hit(e)); H.sound(ctx, 'swipe'); } }], 0.4); } },
  { id: 'souls', cd: 3.2, first: 2.2,
    run(e) {
      act(e, 1.1, [{ at: 0, fn: wind }, { at: 0.5, fn: (e, ctx, H) => { strike(e); H.fireProj(e, ctx, 4 + ph(e) * 2, 0.3, { color: 0xb8faff, emissive: 0x4af8ff, speed: 8, life: 2.8, dmgMul: 0.5 }); H.sound(ctx, 'fire'); } }], 0.4);
    } },
  { id: 'zones', cd: 7.5, first: 5,
    run(e) {
      act(e, 1.2, [{ at: 0, fn: wind }, { at: 0.4, fn: (e, ctx, H) => {
        for (const p of around(ctx, 3 + ph(e), 2.5, 7)) { H.warn(p[0], p[1], 2.4 * A(e), 0.85, hit(e), { color: 0x6a5aff }); H.zone(p[0], p[1], 2.4 * A(e), 4, { tick: 0.8, dmg: 1, color: 0x3a2a8a, ringColor: 0x4af8ff }); }
        H.sound(ctx, 'cast');
      } }], 0.5);
    } },
  { id: 'blink', cd: 6, first: 4.5,
    run(e) {
      const ox = e.x, oz = e.z;
      act(e, 0.8, [{ at: 0, fn: wind }, { at: 0.3, fn: (e, ctx, H) => { H.shock(ox, oz, 3, 0.4, 0, { color: 0x4af8ff }); H.blink(e, ctx, 6, 10); H.sound(ctx, 'cast'); } }], 0.4);
    } },
  { id: 'spectres', cd: 15, first: 6, when: (e, d, ctx, H) => summonCap(e, H, 4),
    run(e) { act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.5, fn: (e, ctx, H) => { H.summon(e, ctx, 'soulreaver', 2, { hpMul: 0.6 }); H.shock(e.x, e.z, 4, 0.5, 0, { color: 0x4af8ff }); H.sound(ctx, 'cast'); } }], 0.4); } },
  // Special: Soul Harvest. A visible field drags nearby creatures in and drains them;
  // each one drained heals it a little and its next attack is empowered.
  { id: 'harvest', cd: 16, first: 9, sound: 'roar',
    run(e) {
      const R = 10 * A(e);
      const steps = [{ at: 0, fn: (e, ctx, H) => { wind(e); H.shock(e.x, e.z, 1.2, 1.4, 0, { color: 0x4af8ff, startR: R }); H.zone(e.x, e.z, R, 1.5, { tick: 9, color: 0x1a3a5a, ringColor: 0x4af8ff }); } }];
      for (let i = 1; i <= 10; i++) steps.push({ at: i * 0.12, fn: (e, ctx, H) => H.pull(e, R, 8, 0.12) });
      steps.push({ at: 1.4, fn: (e, ctx, H) => {
        strike(e);
        const drained = H.drain ? H.drain(e, e.radius + 3.5) : 0;
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.015 * drained);
        e.ai.empower = 1.5;
        glowBoost(e, 2.2);
        H.shock(e.x, e.z, 4, 0.5, 0, { color: 0xffffff });
        H.sound(ctx, 'cast');
      } });
      act(e, 1.6, steps, 0.4);
    } },
];
// The Soul Eater's empowered shot clears the boost after its next attack.
for (const a of SOUL) if (a.id !== 'harvest') {
  const run = a.run;
  a.run = function (e, ...rest) { run.call(this, e, ...rest); if (e.ai.empower > 1) { const steps = e.ai.steps; steps.push({ at: e.ai.dur - 0.01, fn: (e) => { e.ai.empower = 1; glowBoost(e, 1); } }); } };
}

// ---------- BOSS 15: THE ABYSSAL DRAGON ---------- (ground and air)
const ABYSSAL = [
  { id: 'claw', cd: 2.2, first: 2.0, melee: true, when: (e, d) => d < 6.2,
    run(e) { act(e, 1.1, [{ at: 0, fn: wind }, { at: 0.55, fn: (e, ctx, H) => { strike(e); H.frontHit(e, ctx, 6.2 * A(e), 0.9, hit(e)); H.shock(e.x + Math.sin(e.yaw) * 3.5, e.z + Math.cos(e.yaw) * 3.5, 3, 0.35, 0, { color: 0x3af0ff }); H.sound(ctx, 'swipe'); } }], 0.45); } },
  { id: 'tail', cd: 6, first: 4, when: (e, d) => d < 8,
    run(e) { act(e, 1.3, [{ at: 0, fn: (e, ctx, H) => { wind(e); H.warn(e.x, e.z, 7 * A(e), 0.75, hit(e), { color: 0x3a8aff }); } }, { at: 0.75, fn: (e, ctx, H) => { strike(e); H.shock(e.x, e.z, 8 * A(e), 0.5, 0, { color: 0x6ab8ff }); H.sound(ctx, 'swipe'); } }], 0.5); } },
  // Energy breath: a cone of warning circles in front, then a stream of bolts.
  { id: 'breath', cd: 6.5, first: 3.5, when: (e, d) => d < 20,
    run(e, ctx, H, dist, nx, nz) {
      act(e, 1.7, [
        { at: 0, fn: (e, ctx, H) => {
          wind(e);
          for (const off of [-0.35, 0, 0.35]) { const c = Math.cos(off), s = Math.sin(off); lineOfWarns(e, ctx, H, nx * c - nz * s, nz * c + nx * s, 5, 2.1, 1.5 * A(e), 0x3af0ff, 1, 3, 0.85, 0.06); }
        } },
        { at: 0.85, fn: (e, ctx, H) => { strike(e); H.fireProj(e, ctx, 5 + ph(e) * 2, 0.16, { color: 0x9af8ff, emissive: 0x3af0ff, speed: 12, life: 1.8, dmgMul: 0.5 }); H.sound(ctx, 'fire'); } },
      ], 0.5);
    } },
  // Wing sweep: a wide front arc plus a gust ring.
  { id: 'wing', cd: 7.5, first: 6, when: (e, d) => d < 9,
    run(e) { act(e, 1.3, [{ at: 0, fn: wind }, { at: 0.7, fn: (e, ctx, H) => { strike(e); H.frontHit(e, ctx, 8.5 * A(e), 1.5, hit(e)); H.shock(e.x, e.z, 9 * A(e), 0.7, 0, { color: 0x6ab8ff }); H.sound(ctx, 'boom'); } }], 0.5); } },
  // Takes to the air and crashes down at the player's spot (aerial phase).
  { id: 'leap', cd: 10, first: 8, when: (e, d) => d > 6, sound: 'roar',
    run(e) {
      let tx = 0, tz = 0;
      act(e, 1.8, [
        { at: 0, fn: (e, ctx, H) => { wind(e); const p = clampPoint(ctx, ctx.playerX, ctx.playerZ, 3); tx = p[0]; tz = p[1]; H.warn(tx, tz, 5 * A(e), 1.2, hit(e, 1.2), { color: 0x3af0ff }); e.ai.dashT = 1.2; } },
        { at: 1.2, fn: (e, ctx, H) => { strike(e); e.x = tx; e.z = tz; e.ai.dashT = 0; H.shock(tx, tz, 9 * A(e), 0.8, hit(e, 0.5), { color: 0x3af0ff }); H.sound(ctx, 'boom'); } },
      ], 0.7);
    } },
  // Special: Abyssal Cataclysm. The chest core charges with inward rings over a huge
  // marked area, then detonates; the safe ground is outside the ring.
  { id: 'cataclysm', cd: 19, first: 12, sound: 'roar',
    run(e) {
      const R = (12 + ph(e) * 1.5) * A(e);
      act(e, 3.0, [
        { at: 0, fn: (e, ctx, H) => { wind(e); glowBoost(e, 2.6); H.warn(e.x, e.z, R, 2.2, hit(e, 1.6), { color: 0x3af0ff }); H.shock(e.x, e.z, 2, 2.0, 0, { color: 0x9af8ff, startR: R }); } },
        { at: 2.2, fn: (e, ctx, H) => { strike(e); glowBoost(e, 1); H.shock(e.x, e.z, R * 1.2, 0.8, 0, { color: 0xffffff }); H.fireProj(e, ctx, 12, 0, { color: 0x9af8ff, emissive: 0x3af0ff, speed: 9, life: 2.2, dmgMul: 0.5, fullRing: true }); H.sound(ctx, 'boom'); } },
      ], 0.8);
    } },
];

export const NEW_BOSS_AI = {
  plague: PLAGUE, celestial: CELESTIAL, frost: FROST, storm: STORM, bloodrevenant: BLOOD,
  crystal: CRYSTAL, nightmare: NIGHTMARE, dreadnought: DREAD, souleater: SOUL, abyssal: ABYSSAL,
};

// Per-frame extras that are not attacks (called from updateBoss).
export function tickBossExtras(e, dt) {
  const ai = e.ai;
  // Blood Awakening: attacks come much faster while it lasts.
  if (ai.blood > 0) {
    ai.blood -= dt;
    if (ai.blood <= 0) { ai.blood = 0; glowBoost(e, 1); }
  }
  if (ai.dashT > 0) ai.dashT -= dt;
  return ai.blood > 0 ? 1.8 : 1;
}

export { glowBoost, around, lineOfWarns, act, wind, strike, clampPoint, hit };
