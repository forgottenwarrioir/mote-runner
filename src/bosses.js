// Boss logic for the five bosses. Bosses use their own state machine:
// an ordered list of "steps" (wind-up, attack, recover), each with its own timer.
// The shared enemy engine gives the bosses these helpers (H):
//   fireProj(e, ctx, count, spread, opts)  warn(x, z, r, delay, dmg, opts)  shock(x, z, maxR, dur, dmg, opts)
//   zone(x, z, r, life, opts)  shield(e, time, dr, color)  summon(e, ctx, typeId, count, opts)
//   blink(e, ctx, minD, maxD)  aoe(x, z, r, dmg, ctx)  frontHit(e, ctx, r, halfArc, dmg)
//   move(e, mx, mz, dt, ctx)  sound(ctx, name)  countSummons(e)  phaseFx(e, phase)

// Bosses appear every 10 waves, starting at wave 5, in this order, then repeat.
import { NEW_BOSS_AI, tickBossExtras } from './bosses2.js';

// The fifteen bosses, one every 10 waves: wave 10 is the Devourer ... wave 150
// the Abyssal Dragon. After wave 150 they keep coming back in a shuffled order
// (no boss twice in a row), growing stronger each time.
export const BOSS_ORDER = ['devourer', 'infernal', 'voidking', 'colossus', 'worldender',
  'plague', 'celestial', 'frost', 'storm', 'bloodrevenant',
  'crystal', 'nightmare', 'dreadnought', 'souleater', 'abyssal'];

// Which boss belongs to a wave (null on ordinary waves). The cycle number keeps
// growing and scales the boss power.
export function bossForWave(wave) {
  if (!(wave > 0) || wave % 10 !== 0) return null;
  const cycle = wave / 10;                      // 1 at wave 10, 15 at wave 150, keeps going
  const n = BOSS_ORDER.length;
  if (cycle <= n) return { id: BOSS_ORDER[cycle - 1], cycle };
  // Endless: each round of 15 is a fixed shuffle (the same every run), and a
  // round never starts with the boss that ended the round before.
  const round = Math.floor((cycle - 1) / n), idx = (cycle - 1) % n;
  return { id: shuffledRound(round)[idx], cycle };
}

function shuffledOrder(r) {
  let seed = 9973 * r + 17;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const a = BOSS_ORDER.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function shuffledRound(round) {
  const cur = shuffledOrder(round);
  const prev = round <= 1 ? BOSS_ORDER : shuffledRound(round - 1);
  if (cur[0] === prev[prev.length - 1]) { const t = cur[0]; cur[0] = cur[1]; cur[1] = t; }
  return cur;
}

// Power scale for a boss cycle (1 = wave 10, 2 = wave 20 ... 6 = wave 60 ...).
export function bossScale(cycle) {
  const k = Math.max(0, cycle - 1);
  return {
    // Health grows smoothly; damage grows quickly at first, then slowly, so late
    // bosses stay dangerous without one-shotting the runner.
    hp: 1 + 0.45 * k + 0.07 * k * k,
    dmg: 1 + 0.22 * Math.min(k, 10) + 0.06 * Math.max(0, k - 10),
    area: Math.min(2.2, 1 + 0.05 * k),
    cdMul: 1 / (1 + 0.08 * k),
    summonExtra: Math.floor(k / 2),
  };
}

const clampPoint = (ctx, x, z, pad = 1.5) => {
  const lim = ctx.fieldRadius - pad;
  const r = Math.hypot(x, z);
  if (r > lim) { x *= lim / r; z *= lim / r; }
  return [x, z];
};

const wind = (e) => { e.state = 'windup'; e.t = 0; };
const strike = (e) => { e.state = 'strike'; e.t = 0; };
const recover = (e) => { e.state = 'recover'; e.t = 0; };

function act(e, dur, steps, recoverDur = 0.5) {
  const ai = e.ai;
  ai.act = true; ai.actT = 0; ai.steps = steps; ai.stepI = 0; ai.dur = dur; ai.recover = recoverDur;
}

const meleeHit = (e) => Math.max(1, Math.round(e.dmg));
// Each boss's signature special ability (gets its own sound cue).
const SPECIALS = new Set(['consume', 'dominion', 'collapse', 'earthshatter', 'annihilation', 'outbreak', 'judgement', 'zero', 'thunderfall', 'awakening', 'realm', 'overload', 'harvest', 'cataclysm']);
// Brighten (k > 1) or restore (k = 1) the boss's glowing parts during big attacks.
function glow(e, k) {
  if (!e.built || !e.built.glows) return;
  for (const m of e.built.glows) {
    if (k === 1) { if (m.userData.boostBase !== undefined) { m.emissiveIntensity = m.userData.boostBase; delete m.userData.boostBase; } }
    else { if (m.userData.boostBase === undefined) m.userData.boostBase = m.emissiveIntensity; m.emissiveIntensity = m.userData.boostBase * k; }
  }
}
const ELITES = ['chaosknight', 'nightterror', 'stormcaller', 'abyssalguardian'];

// ---------- BOSS 1: THE DEVOURER ----------
// Heavy melee brute in three phases.
//   Phase 1 (100-66%): claws, slam, charge.
//   Phase 2 (66-33%):  faster; slams send out travelling ground shockwaves; quake attack unlocks.
//   Phase 3 (33-0%):   enraged; double claw combos, triple shockwaves, shorter cooldowns.
// Special, Consumption: a crimson vortex drags nearby creatures into it and the
// next attack hits 60% harder over a wider area (the core glows while it is charged).
const devPhase = (e) => e.ai.phase;          // 0, 1, 2
const empowered = (e) => (e.ai.empower || 1);
const spendEmpower = (e) => { const k = empowered(e); e.ai.empower = 1; if (e.built && e.built.glows) for (const m of e.built.glows) if (m.userData.empBase !== undefined) { m.emissiveIntensity = m.userData.empBase; delete m.userData.empBase; } return k; };
const devHit = (e) => Math.max(1, Math.round(e.dmg * spendEmpower(e)));
const DEVOURER = [
  {
    id: 'claw', cd: 1.9, first: 2.0, melee: true, when: (e, d) => d < 4.8,
    run(e, ctx, H) {
      const reach = 4.9 * e.s.area * (e.ai.empower > 1 ? 1.25 : 1);
      const swipe = (e, ctx, H) => { strike(e); H.frontHit(e, ctx, reach, 1.15, devHit(e)); H.shock(e.x + Math.sin(e.yaw) * 2.4, e.z + Math.cos(e.yaw) * 2.4, 2.2, 0.3, 0, { color: 0xff4a3a }); H.sound(ctx, 'swipe'); };
      if (devPhase(e) >= 2) {
        // Enraged: a two-hit combo.
        act(e, 1.5, [{ at: 0, fn: wind }, { at: 0.42, fn: swipe }, { at: 0.62, fn: wind }, { at: 0.92, fn: swipe }], 0.4);
      } else {
        act(e, 1.0, [{ at: 0, fn: wind }, { at: 0.5, fn: swipe }], 0.45);
      }
    },
  },
  {
    id: 'slam', cd: 6.5, first: 3.2, when: (e, d) => d < 6,
    run(e, ctx, H) {
      const k = e.ai.empower > 1 ? 1.35 : 1;
      const R = 5.0 * e.s.area * k, ph = devPhase(e);
      act(e, 1.6, [
        { at: 0, fn: (e, ctx, H) => { wind(e); H.warn(e.x, e.z, R, 0.8, devHit(e), { color: 0xff3b2a }); } },
        { at: 0.8, fn: (e, ctx, H) => {
          strike(e); H.shock(e.x, e.z, R * 1.3, 0.6, 0, { color: 0xff5a3a }); H.sound(ctx, 'boom');
          // Phase 2+: rings of force roll out across the ground and must be jumped or outrun.
          for (let w = 0; w < (ph >= 2 ? 3 : ph >= 1 ? 1 : 0); w++) H.shock(e.x, e.z, (9 + w * 3) * e.s.area, 1.1 + w * 0.25, Math.max(1, Math.round(e.dmg * 0.6)), { color: w ? 0xff8a3a : 0xff4a2a });
        } },
      ], 0.55);
    },
  },
  {
    id: 'charge', cd: 9, first: 6, when: (e, d) => d > 4.5 && d < 18, sound: 'roar',
    run(e, ctx, H, dist, nx, nz) {
      const spd = e.speed * (devPhase(e) >= 1 ? 5.2 : 4.6);
      act(e, 1.85, [
        { at: 0, fn: (e, ctx, H) => { wind(e); H.warn(e.x + nx * 6, e.z + nz * 6, 1.8, 0.7, 0, { color: 0xff3b2a }); } },
        { at: 0.7, fn: (e) => { strike(e); e.ai.charge = { vx: nx, vz: nz, spd, t: 0.95, hit: false }; } },
        { at: 1.65, fn: recover },
      ], 0.7);
    },
  },
  {
    id: 'consume', cd: 15, first: 9, when: (e, d) => d < 16, sound: 'roar',
    run(e, ctx, H) {
      const R = 11 * e.s.area;
      const steps = [{ at: 0, fn: (e, ctx, H) => { wind(e); H.shock(e.x, e.z, 1.2, 1.5, 0, { color: 0x9b1a2a, startR: R }); H.sound(ctx, 'cast'); } }];
      // The vortex: dark-red rings collapse inward while creatures are dragged in.
      for (let i = 1; i <= 12; i++) steps.push({ at: i * 0.11, fn: (e, ctx, H) => {
        H.pull(e, R, 7.5, 0.11);
        if (i % 3 === 0) H.shock(e.x, e.z, 1.0, 0.45, 0, { color: 0xff2a3a, startR: R * (1 - i / 16) });
      } });
      steps.push({ at: 1.45, fn: (e, ctx, H) => {
        strike(e);
        e.ai.empower = 1.6;
        if (e.built && e.built.glows) for (const m of e.built.glows) { if (m.userData.empBase === undefined) m.userData.empBase = m.emissiveIntensity; m.emissiveIntensity = m.userData.empBase * 2; }
        H.shock(e.x, e.z, 3.5, 0.4, 0, { color: 0xffffff });
      } });
      act(e, 1.7, steps, 0.4);
    },
  },
  {
    id: 'summon', cd: 14, first: 5, when: (e, d, ctx, H) => d > 3 && H.countSummons(e) < 6,
    run(e, ctx, H) {
      act(e, 0.9, [
        { at: 0, fn: wind },
        { at: 0.45, fn: (e, ctx, H) => {
          H.summon(e, ctx, 'shadowling', 2 + e.s.summonExtra + Math.floor(e.s.evoStep / 3), { color: 0x9b6cff, hpMul: 1 + 0.12 * e.s.summonExtra });
          H.sound(ctx, 'cast');
        } },
      ], 0.4);
    },
  },
];

// ---------- BOSS 2: THE INFERNAL KING ----------
const INFERNAL = [
  {
    id: 'sweep', cd: 2.0, first: 2.2, melee: true, when: (e, d) => d < 5.8,   // it stops 5 m away
    run(e, ctx, H) {
      act(e, 1.2, [
        { at: 0, fn: wind },
        { at: 0.65, fn: (e, ctx, H) => {
          strike(e);
          H.frontHit(e, ctx, 5.8 * e.s.area, 1.45, meleeHit(e));
          H.shock(e.x + Math.sin(e.yaw) * 2.2, e.z + Math.cos(e.yaw) * 2.2, 2.4, 0.35, 0, { color: 0xff7a2a });
          H.sound(ctx, 'swipe');
        } },
      ], 0.5);
    },
  },
  {
    id: 'firewave', cd: 7.5, first: 4, sound: 'roar',
    run(e, ctx, H) {
      const D = meleeHit(e), A = e.s.area;
      act(e, 2.3, [
        { at: 0, fn: wind },
        { at: 0.35, fn: (e, ctx, H) => { strike(e); H.shock(e.x, e.z, 8.5 * A, 0.85, D, { color: 0xff6a1a }); H.sound(ctx, 'fire'); } },
        { at: 0.7, fn: (e, ctx, H) => H.shock(e.x, e.z, 10 * A, 0.9, D, { color: 0xffa030 }) },
        { at: 1.05, fn: (e, ctx, H) => H.shock(e.x, e.z, 11.5 * A, 0.95, D, { color: 0xffd060 }) },
      ], 0.55);
    },
  },
  {
    id: 'meteor', cd: 9, first: 6.5, sound: 'roar',
    run(e, ctx, H) {
      const n = 4 + Math.min(5, e.s.pcount - 1) + e.s.summonExtra;
      act(e, 1.6, [
        { at: 0, fn: wind },
        { at: 0.3, fn: (e, ctx, H) => {
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, r = 1.5 + Math.sqrt(Math.random()) * 6.5;
            const p = clampPoint(ctx, ctx.playerX + Math.cos(a) * r, ctx.playerZ + Math.sin(a) * r);
            H.warn(p[0], p[1], 2.2 * e.s.area, 0.95, meleeHit(e), { color: 0xff8a2a });
          }
          H.sound(ctx, 'fire');
        } },
      ], 0.5);
    },
  },
  {
    id: 'eruption', cd: 11, first: 9, when: (e, d) => d < 15, sound: 'roar',
    run(e, ctx, H, dist, nx, nz) {
      const n = 5 + Math.min(4, e.s.pcount - 1) + e.s.summonExtra;
      const steps = [{ at: 0, fn: wind }];
      for (let i = 0; i < n; i++) {
        steps.push({
          at: 0.3 + i * 0.05,
          fn: (e, ctx, H) => {
            const d0 = i === 0 ? 2.2 : 2.2 + i * 1.55;
            const p = clampPoint(ctx, e.x + nx * d0, e.z + nz * d0, 0.8);
            H.warn(p[0], p[1], 1.7 * e.s.area, 0.45 + i * 0.12, meleeHit(e), { color: 0xffb040 });
            if (i === 0) { strike(e); H.sound(ctx, 'fire'); }
          },
        });
      }
      act(e, 1.9, steps, 0.55);
    },
  },
  {
    id: 'summon', cd: 15, first: 5, when: (e, d, ctx, H) => H.countSummons(e) < 6,
    run(e, ctx, H) {
      act(e, 0.9, [
        { at: 0, fn: wind },
        { at: 0.45, fn: (e, ctx, H) => {
          H.summon(e, ctx, 'flameimp', 2 + e.s.summonExtra, { color: 0xff7a2a, hpMul: 1 + 0.12 * e.s.summonExtra });
          H.sound(ctx, 'cast');
        } },
      ], 0.4);
    },
  },
  {
    id: 'shield', cd: 16, first: 12, when: (e) => e.hp < e.maxHp * 0.78 && e.shieldT <= 0, sound: 'roar',
    run(e, ctx, H) {
      act(e, 1.0, [
        { at: 0, fn: wind },
        { at: 0.3, fn: (e, ctx, H) => { strike(e); H.shield(e, 3.0 + 0.3 * e.s.summonExtra, 0.55, 0xff6a1e); H.shock(e.x, e.z, 3.5, 0.4, 0, { color: 0xff8a2a }); } },
      ], 0.4);
    },
  },
  {
    id: 'dominion', cd: 16, first: 10, sound: 'roar',
    run(e, ctx, H) {
      const A = e.s.area, ph = e.ai.phase || 0;
      const steps = [{ at: 0, fn: (e, ctx, H) => { wind(e); H.warn(e.x, e.z, 4 * A, 0.9, meleeHit(e), { color: 0xff6a1a }); glow(e, 2.2); } }];
      for (let w = 0; w < 3 + ph; w++) steps.push({ at: 0.9 + w * 0.3, fn: (e, ctx, H) => {
        if (w === 0) { strike(e); H.sound(ctx, 'fire'); }
        H.shock(e.x, e.z, (7 + w * 2.6) * A, 0.9, meleeHit(e), { color: w % 2 ? 0xffb040 : 0xff5a10 });
      } });
      steps.push({ at: 1.0, fn: (e, ctx, H) => {
        // Burning ground around it for a while: the safe spots are close in or far out.
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const p = clampPoint(ctx, e.x + Math.cos(a) * 7 * A, e.z + Math.sin(a) * 7 * A);
          H.zone(p[0], p[1], 2.0 * A, 4.5, { tick: 0.7, dmg: 1, color: 0xff5a10, ringColor: 0xffb040 });
        }
      } });
      steps.push({ at: 2.0, fn: (e) => glow(e, 1) });
      act(e, 2.1, steps, 0.5);
    },
  },
];

// ---------- BOSS 3: THE VOID EMPEROR ----------
const VOIDKING = [
  {
    id: 'fan', cd: 4.2, first: 2.5, sound: 'roar',
    run(e, ctx, H) {
      act(e, 0.95, [
        { at: 0, fn: wind },
        { at: 0.35, fn: (e, ctx, H) => {
          strike(e);
          H.fireProj(e, ctx, 5 + Math.min(4, e.s.pcount - 1) + e.s.summonExtra, 0.85, { color: 0xc89cff, emissive: 0x8a3cff, speed: 7.5, life: 3.0, dmgMul: 0.5 });
          H.sound(ctx, 'fire');
        } },
      ], 0.45);
    },
  },
  {
    id: 'rifts', cd: 7.5, first: 5, sound: 'roar',
    run(e, ctx, H) {
      const n = 4 + e.s.summonExtra;
      act(e, 1.35, [
        { at: 0, fn: wind },
        { at: 0.35, fn: (e, ctx, H) => {
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 2 + Math.random() * 5;
            const p = clampPoint(ctx, ctx.playerX + Math.cos(a) * r, ctx.playerZ + Math.sin(a) * r);
            H.warn(p[0], p[1], 2.0 * e.s.area, 0.85, meleeHit(e), { color: 0xb07cff });
          }
          H.sound(ctx, 'cast');
        } },
      ], 0.5);
    },
  },
  {
    id: 'teleport', cd: 6, first: 7, sound: 'roar',
    run(e, ctx, H) {
      const ox = e.x, oz = e.z;
      act(e, 0.8, [
        { at: 0, fn: wind },
        { at: 0.2, fn: (e, ctx, H) => {
          H.blink(e, ctx, 7, 11);
          H.shock(ox, oz, 3.0, 0.4, 0, { color: 0xb07cff });
          H.shock(e.x, e.z, 3.0, 0.4, 0, { color: 0xb07cff });
          H.sound(ctx, 'cast');
        } },
      ], 0.35);
    },
  },
  {
    id: 'gravity', cd: 9, first: 8.5, sound: 'roar',
    run(e, ctx, H) {
      act(e, 1.2, [
        { at: 0, fn: wind },
        { at: 0.4, fn: (e, ctx, H) => {
          strike(e);
          H.zone(e.x, e.z, 11 * e.s.area, 3.2, { color: 0x8a3cff, pull: 3.6, tick: 0.9, dmg: 1 });
          H.shock(e.x, e.z, 11 * e.s.area, 0.6, 0, { color: 0xb07cff });
          H.sound(ctx, 'cast');
        } },
      ], 0.5);
    },
  },
  {
    id: 'blackhole', cd: 17, first: 13, sound: 'roar',
    run(e, ctx, H) {
      act(e, 1.3, [
        { at: 0, fn: wind },
        { at: 0.4, fn: (e, ctx, H) => {
          strike(e);
          const R = 4.4 * e.s.area;
          H.zone(ctx.playerX, ctx.playerZ, R, 3.2, { color: 0x1a0a2a, ringColor: 0xc88cff, pull: 4.2, tick: 0.65, dmg: 1 });
          H.shock(ctx.playerX, ctx.playerZ, R, 0.5, 0, { color: 0xc88cff });
          H.sound(ctx, 'cast');
        } },
      ], 0.5);
    },
  },
  {
    id: 'shield', cd: 18, first: 15, when: (e) => e.hp < e.maxHp * 0.72 && e.shieldT <= 0, sound: 'roar',
    run(e, ctx, H) {
      act(e, 0.9, [
        { at: 0, fn: wind },
        { at: 0.3, fn: (e, ctx, H) => { strike(e); H.shield(e, 3.5 + 0.3 * e.s.summonExtra, 0.4, 0xc08cff); H.shock(e.x, e.z, 3.5, 0.4, 0, { color: 0xc08cff }); } },
      ], 0.4);
    },
  },
  {
    id: 'collapse', cd: 16, first: 10, sound: 'roar',
    run(e, ctx, H) {
      const A = e.s.area, R = (5 + (e.ai.phase || 0)) * A;
      let x = 0, z = 0;
      act(e, 2.6, [
        { at: 0, fn: (e, ctx, H) => {
          wind(e); glow(e, 2.2);
          [x, z] = clampPoint(ctx, ctx.playerX, ctx.playerZ, 3);
          H.zone(x, z, R * 1.8, 2.4, { pull: 3.5, tick: 9, color: 0x3a0a6a, ringColor: 0xb07cff });
          H.warn(x, z, R, 2.0, meleeHit(e) + 1, { color: 0xb07cff });
          H.shock(x, z, 1, 1.9, 0, { color: 0xc89cff, startR: R * 1.8 });
          H.sound(ctx, 'cast');
        } },
        { at: 2.0, fn: (e, ctx, H) => {
          strike(e); glow(e, 1);
          H.shock(x, z, R * 1.6, 0.6, 0, { color: 0xffffff });
          H.zone(x, z, R, 3.5, { tick: 0.6, dmg: 1, color: 0x2a0a4a, ringColor: 0x9a3cff });
          H.sound(ctx, 'boom');
        } },
      ], 0.5);
    },
  },
];

// ---------- BOSS 4: THE ANCIENT COLOSSUS ----------
const COLOSSUS = [
  {
    id: 'smash', cd: 2.4, first: 2.5, melee: true, when: (e, d) => d < 6.6,   // it stops 5.8 m away
    run(e, ctx, H) {
      act(e, 1.5, [
        { at: 0, fn: wind },
        { at: 0.8, fn: (e, ctx, H) => {
          strike(e);
          H.frontHit(e, ctx, 6.8 * e.s.area, 1.3, meleeHit(e));
          H.shock(e.x + Math.sin(e.yaw) * 2.2, e.z + Math.cos(e.yaw) * 2.2, 3.2, 0.45, 0, { color: 0x8fe8ff });
          H.sound(ctx, 'boom');
        } },
      ], 0.7);
    },
  },
  {
    id: 'impact', cd: 7, first: 4.5, when: (e, d) => d < 7.5, sound: 'roar',
    run(e, ctx, H) {
      const R = 5.6 * e.s.area;
      act(e, 1.6, [
        { at: 0, fn: (e, ctx, H) => { wind(e); H.warn(e.x, e.z, R, 0.9, meleeHit(e), { color: 0x5fe8ff }); } },
        { at: 0.9, fn: (e, ctx, H) => { strike(e); H.shock(e.x, e.z, 8 * e.s.area, 0.7, 0, { color: 0x9ff0ff }); H.sound(ctx, 'boom'); } },
      ], 0.6);
    },
  },
  {
    id: 'barrage', cd: 8, first: 6.5, sound: 'roar',
    run(e, ctx, H) {
      act(e, 1.2, [
        { at: 0, fn: wind },
        { at: 0.35, fn: (e, ctx, H) => {
          strike(e);
          H.fireProj(e, ctx, 7 + Math.min(4, e.s.pcount - 1) + e.s.summonExtra, 0.8, { color: 0xb8f4ff, emissive: 0x4fe0ff, speed: 8.5, life: 2.8, dmgMul: 0.5 });
          H.sound(ctx, 'fire');
        } },
      ], 0.5);
    },
  },
  {
    id: 'shock', cd: 9.5, first: 9, sound: 'roar',
    run(e, ctx, H) {
      const D = Math.max(1, Math.round(e.dmg * 0.7)), A = e.s.area;
      act(e, 2.0, [
        { at: 0, fn: wind },
        { at: 0.35, fn: (e, ctx, H) => { strike(e); H.shock(e.x, e.z, 9 * A, 0.9, D, { color: 0x5fe8ff }); H.sound(ctx, 'boom'); } },
        { at: 0.8, fn: (e, ctx, H) => H.shock(e.x, e.z, 11.5 * A, 0.95, D, { color: 0x9ff0ff }) },
      ], 0.6);
    },
  },
  {
    id: 'armour', cd: 15, first: 11, when: (e) => e.hp < e.maxHp * 0.8 && e.shieldT <= 0, sound: 'roar',
    run(e, ctx, H) {
      act(e, 1.0, [
        { at: 0, fn: wind },
        { at: 0.3, fn: (e, ctx, H) => { strike(e); H.shield(e, 4.5, 0.65, 0x7fe8ff); H.shock(e.x, e.z, 4, 0.45, 0, { color: 0x9ff0ff }); } },
      ], 0.4);
    },
  },
  {
    id: 'summon', cd: 16, first: 7, when: (e, d, ctx, H) => H.countSummons(e) < 4,
    run(e, ctx, H) {
      act(e, 1.0, [
        { at: 0, fn: wind },
        { at: 0.5, fn: (e, ctx, H) => {
          H.summon(e, ctx, 'stoneback', 2, { color: 0x5fe8ff, hpMul: 1 + 0.15 * e.s.summonExtra });
          H.sound(ctx, 'cast');
        } },
      ], 0.4);
    },
  },
  {
    id: 'earthshatter', cd: 15, first: 9, sound: 'roar',
    run(e, ctx, H) {
      const A = e.s.area, ph = e.ai.phase || 0;
      act(e, 2.4, [
        { at: 0, fn: (e, ctx, H) => { wind(e); glow(e, 2.2); H.warn(e.x, e.z, 7.5 * A, 1.3, meleeHit(e) + 1, { color: 0x5fe8ff }); } },
        { at: 1.3, fn: (e, ctx, H) => {
          strike(e); glow(e, 1);
          for (let w = 0; w < 2 + ph; w++) H.shock(e.x, e.z, (10 + w * 3) * A, 1.0 + w * 0.3, Math.max(1, meleeHit(e) - 1), { color: w % 2 ? 0x9af0ff : 0x5fe8ff });
          for (let i = 0; i < 5 + ph * 2; i++) {
            const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 6;
            const p = clampPoint(ctx, e.x + Math.cos(a) * r, e.z + Math.sin(a) * r);
            H.warn(p[0], p[1], 1.8 * A, 0.7 + i * 0.08, meleeHit(e), { color: 0x8a7a6a });
          }
          H.sound(ctx, 'boom');
        } },
      ], 0.7);
    },
  },
];

// ---------- BOSS 5: THE WORLD ENDER ----------
const WORLDENDER = [
  {
    id: 'fan', cd: 4.5, first: 2, sound: 'roar',
    run(e, ctx, H) {
      act(e, 0.95, [
        { at: 0, fn: wind },
        { at: 0.35, fn: (e, ctx, H) => {
          strike(e);
          H.fireProj(e, ctx, 6 + Math.min(4, e.s.pcount - 1) + e.s.summonExtra, 0.95, { color: 0xffd9a0, emissive: 0xff7a3a, speed: 8.5, life: 3.0, dmgMul: 0.34 });
          H.sound(ctx, 'fire');
        } },
      ], 0.45);
    },
  },
  {
    id: 'cosmic', cd: 8, first: 5.5, sound: 'roar',
    run(e, ctx, H) {
      const n = 6 + e.s.summonExtra;
      const cols = [0xff7a2a, 0xc88cff, 0xaee8ff];
      act(e, 1.7, [
        { at: 0, fn: wind },
        { at: 0.3, fn: (e, ctx, H) => {
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 2 + Math.sqrt(Math.random()) * 8;
            const p = clampPoint(ctx, ctx.playerX + Math.cos(a) * r, ctx.playerZ + Math.sin(a) * r);
            H.warn(p[0], p[1], 2.6 * e.s.area, 1.0, meleeHit(e), { color: cols[i % 3] });
          }
          H.sound(ctx, 'cast');
        } },
      ], 0.55);
    },
  },
  {
    id: 'storm', cd: 9.5, first: 8, sound: 'roar',
    run(e, ctx, H) {
      const n = 7 + Math.min(4, e.s.summonExtra * 2);
      const D = Math.max(1, Math.round(e.dmg * 0.7));
      const steps = [{ at: 0, fn: wind }];
      for (let i = 0; i < n; i++) {
        steps.push({
          at: 0.3 + i * 0.13,
          fn: (e, ctx, H) => {
            const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : Math.sqrt(Math.random()) * 5.5;
            const p = clampPoint(ctx, ctx.playerX + Math.cos(a) * r, ctx.playerZ + Math.sin(a) * r);
            H.warn(p[0], p[1], 1.7 * e.s.area, 0.42, D, { color: 0xaee8ff });
            if (i === 0) { strike(e); H.sound(ctx, 'zap'); }
          },
        });
      }
      act(e, 0.6 + n * 0.13, steps, 0.6);
    },
  },
  {
    id: 'gravity', cd: 9, first: 10, sound: 'roar',
    run(e, ctx, H) {
      act(e, 1.2, [
        { at: 0, fn: wind },
        { at: 0.4, fn: (e, ctx, H) => {
          strike(e);
          H.zone(ctx.playerX, ctx.playerZ, 8 * e.s.area, 2.8, { color: 0xffb050, pull: 4.5, tick: 0.7, dmg: 1 });
          H.shock(ctx.playerX, ctx.playerZ, 8 * e.s.area, 0.55, 0, { color: 0xffd060 });
          H.sound(ctx, 'cast');
        } },
      ], 0.5);
    },
  },
  {
    id: 'distort', cd: 12.5, first: 12, sound: 'roar',
    run(e, ctx, H) {
      const D = Math.max(1, Math.round(e.dmg * 0.7)), A = e.s.area;
      act(e, 2.3, [
        { at: 0, fn: wind },
        { at: 0.3, fn: (e, ctx, H) => {
          strike(e);
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 3;
            const p = clampPoint(ctx, ctx.playerX + Math.cos(a) * r, ctx.playerZ + Math.sin(a) * r);
            H.warn(p[0], p[1], 2.4 * A, 0.8, meleeHit(e), { color: 0x8a3cff });
          }
          H.shock(e.x, e.z, 10 * A, 0.9, D, { color: 0x8a3cff });
          H.sound(ctx, 'cast');
        } },
        { at: 0.75, fn: (e, ctx, H) => H.shock(e.x, e.z, 13 * A, 1.0, D, { color: 0xff7a2a }) },
      ], 0.6);
    },
  },
  {
    id: 'summon', cd: 18, first: 6, when: (e, d, ctx, H) => H.countSummons(e) < 4,
    run(e, ctx, H) {
      act(e, 1.1, [
        { at: 0, fn: wind },
        { at: 0.5, fn: (e, ctx, H) => {
          const picks = ELITES.slice().sort(() => Math.random() - 0.5);
          H.summon(e, ctx, picks[0], 1 + Math.min(1, e.s.summonExtra), { color: 0xffd060, hpMul: 1 + 0.15 * e.s.summonExtra });
          H.summon(e, ctx, picks[1], 1, { color: 0xffd060, hpMul: 1 + 0.15 * e.s.summonExtra });
          H.sound(ctx, 'cast');
        } },
      ], 0.5);
    },
  },
  {
    id: 'teleport', cd: 7.5, first: 9, sound: 'roar',
    run(e, ctx, H) {
      const ox = e.x, oz = e.z;
      act(e, 0.8, [
        { at: 0, fn: wind },
        { at: 0.2, fn: (e, ctx, H) => {
          H.blink(e, ctx, 8, 12);
          H.shock(ox, oz, 3.5, 0.45, 0, { color: 0xffd060 });
          H.shock(e.x, e.z, 3.5, 0.45, 0, { color: 0xc88cff });
          H.sound(ctx, 'cast');
        } },
      ], 0.35);
    },
  },
  {
    id: 'annihilation', cd: 20, first: 12, sound: 'roar',
    run(e, ctx, H) {
      const A = e.s.area;
      const steps = [{ at: 0, fn: (e, ctx, H) => {
        wind(e); glow(e, 2.6);
        // Everything within 13 m of it is hit, except a safe ring 9-13 m out marked in white.
        H.warn(e.x, e.z, 8.5 * A, 2.5, meleeHit(e) + 2, { color: 0xffd060 });
        H.shock(e.x, e.z, 1.5, 2.4, 0, { color: 0xb050ff, startR: 14 * A });
        H.sound(ctx, 'cast');
      } }];
      for (let i = 1; i <= 4; i++) steps.push({ at: i * 0.5, fn: (e, ctx, H) => H.shock(e.x, e.z, 1.2, 0.5, 0, { color: i % 2 ? 0x4a8aff : 0xb050ff, startR: 13 * A }) });
      steps.push({ at: 2.5, fn: (e, ctx, H) => {
        strike(e); glow(e, 1);
        H.shock(e.x, e.z, 9 * A, 0.5, 0, { color: 0xffffff });
        H.shock(e.x, e.z, 22 * A, 1.4, meleeHit(e), { color: 0xb050ff, startR: 13 * A });
        H.fireProj(e, ctx, 12, 0, { color: 0xffe9a0, emissive: 0xffd060, speed: 8, life: 2.4, dmgMul: 0.5, fullRing: true });
        H.sound(ctx, 'boom');
      } });
      act(e, 2.8, steps, 0.8);
    },
  },
];

export const BOSS_AI = {
  devourer: DEVOURER, infernal: INFERNAL, voidking: VOIDKING, colossus: COLOSSUS, worldender: WORLDENDER,
  ...NEW_BOSS_AI,
};

export function createBossState(e) {
  const abilities = BOSS_AI[e.type.id] || [];
  const cds = {};
  for (const a of abilities) cds[a.id] = Math.max(0.1, (a.first ?? a.cd) * e.s.cdMul);
  return {
    abilities, cds, act: false, actT: 0, steps: null, stepI: 0, dur: 0, recover: 0.5,
    phase: 0, rage: 1, charge: null,
  };
}

// Called once per frame by the enemy engine for every living boss.
export function updateBoss(e, dt, elapsed, ctx, H) {
  const t = e.type, ai = e.ai, s = e.s;
  const dx = ctx.playerX - e.x, dz = ctx.playerZ - e.z;
  const dist = Math.hypot(dx, dz) || 1e-4;
  const nx = dx / dist, nz = dz / dist;

  // Phase changes (the World Ender gets faster and brighter as it loses health).
  const phases = t.phases || [];
  if (phases.length && ai.phase < phases.length && e.hp / e.maxHp <= phases[ai.phase]) {
    ai.phase += 1;
    ai.rage = 1 + 0.3 * ai.phase;
    if (H.phaseFx) H.phaseFx(e, ai.phase, ctx);   // plays the boss's phase sound
    // Animated bosses stop to play their transformation, and get faster each phase.
    if (e.built && e.built.anim) { ai.phaseAnimT = 1.6; ai.act = false; ai.steps = null; ai.charge = null; e.state = 'recover'; e.t = 0; }
    if (t.phaseSpeed) e.speed *= t.phaseSpeed;
  }
  if (ai.phaseAnimT > 0) { ai.phaseAnimT -= dt; return; }

  const charging = ai.charge && ai.charge.t > 0;
  if (!charging) {
    let dy = Math.atan2(dx, dz) - e.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    e.yaw += dy * (1 - Math.exp(-(ai.act ? 10 : 5) * dt));
  }
  const extra = tickBossExtras(e, dt);
  for (const id in ai.cds) ai.cds[id] -= dt * ai.rage * extra / Math.max(0.05, s.cdMul);

  // Charge dash: moves in a straight line and hits once.
  if (charging) {
    const c = ai.charge;
    c.t -= dt;
    H.move(e, c.vx * c.spd, c.vz * c.spd, dt, ctx);
    if (!c.hit && dist < e.radius + 1.3 && ctx.playerY < 1.3) {
      c.hit = true;
      ctx.onAttack(meleeHit(e), c.vx, c.vz);
    }
    if (c.t <= 0) ai.charge = null;
  }

  // Running a timed attack sequence.
  if (ai.act) {
    ai.actT += dt;
    while (ai.stepI < ai.steps.length && ai.actT >= ai.steps[ai.stepI].at) {
      ai.steps[ai.stepI].fn(e, ctx, H, dist, nx, nz);
      ai.stepI += 1;
    }
    if (ai.actT >= ai.dur) {
      ai.act = false; ai.steps = null;
      e.state = 'recover'; e.t = 0; e.recoverDur = ai.recover;
    }
    return;
  }
  if (e.state === 'recover') {
    e.t += dt;
    if (e.t < (e.recoverDur ?? 0.5)) return;
    e.state = 'chase'; e.t = 0;
  }

  // Pick a ready ability whose condition is met. Special attacks go before plain
  // melee, and the ability that has waited longest (most overdue) wins, so no
  // attack (such as a summon) is ever starved by a quicker one.
  // When the runner is in melee range and a melee strike is ready, the boss
  // swings first half the time; otherwise a ready ranged attack would always win
  // and bosses with quick ranged attacks would never use their melee.
  // A big boss cannot get closer than its own body, so melee also counts as in
  // range whenever the runner is right against it.
  const bodyReach = e.radius * (e.s.size || 1) + 1.4;
  const ok = (a) => !a.when || a.when(e, dist, ctx, H) || (a.melee && dist < bodyReach);
  const meleeReady = ai.abilities.some((a) => a.melee && !(ai.cds[a.id] > 0) && ok(a));
  const order = meleeReady && Math.random() < 0.5 ? [1, 0] : [0, 1];
  for (const pass of order) {
    let pick = null, best = 0;
    for (let k = 0; k < ai.abilities.length; k++) {
      const a = ai.abilities[k];
      if (!!a.melee !== (pass === 1)) continue;
      const cdv = ai.cds[a.id];
      if (cdv > 0) continue;
      if (!ok(a)) continue;
      if (!pick || cdv < best) { pick = a; best = cdv; }
    }
    if (pick) {
      ai.cds[pick.id] = pick.cd;
      ai.cur = pick.id;
      if (SPECIALS.has(pick.id)) H.sound(ctx, 'special');
      else if (pick.sound) H.sound(ctx, pick.sound);
      pick.run(e, ctx, H, dist, nx, nz);
      return;
    }
  }

  // Plain movement between attacks.
  const speed = e.speed;
  if (t.style === 'keep') {
    if (dist > t.keepMax) H.move(e, nx * speed, nz * speed, dt, ctx);
    else if (dist < t.keepMin) {
      H.move(e, -nx * speed * 0.9 + nz * speed * 0.5, -nz * speed * 0.9 - nx * speed * 0.5, dt, ctx);
    } else {
      const sgn = e.phase > 3 ? 1 : -1; // strafe around the player
      H.move(e, -nz * speed * 0.45 * sgn, nx * speed * 0.45 * sgn, dt, ctx);
    }
  } else if (dist > (t.meleeGap || 2.5)) {
    H.move(e, nx * speed, nz * speed, dt, ctx);
  }
}
