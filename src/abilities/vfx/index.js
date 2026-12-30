// Ability VFX module: drop-in Three.js visual effects for every ability.
//
//   import { createAbilityVFX } from './abilities/vfx/index.js';
//   const vfx = await createAbilityVFX({ renderer, scene, camera });
//   vfx.trigger('voidRift', 'cast', { level, pos });
//   // each frame:
//   vfx.update(dt); vfx.render();
//
// See vfx/README.md for every ability's events.

import { VFXSystem } from './core/system.js';
import voidRift from './abilities/voidRift.js';
import chronoShift from './abilities/chronoShift.js';
import thunderGod from './abilities/thunderGod.js';
import bloodReaper from './abilities/bloodReaper.js';
import singularity from './abilities/singularity.js';
import phoenixRebirth from './abilities/phoenixRebirth.js';
import shadowClone from './abilities/shadowClone.js';
import frostNova from './abilities/frostNova.js';
import arcaneOverload from './abilities/arcaneOverload.js';
import meteorStorm from './abilities/meteorStorm.js';
import gravityWell from './abilities/gravityWell.js';
import soulHarvest from './abilities/soulHarvest.js';
import plasmaBeam from './abilities/plasmaBeam.js';
import dimensionWalker from './abilities/dimensionWalker.js';
import dragonsWrath from './abilities/dragonsWrath.js';
import energyAbsorption from './abilities/energyAbsorption.js';
import bladeTempest from './abilities/bladeTempest.js';
import celestialJudgement from './abilities/celestialJudgement.js';
import toxicEvolution from './abilities/toxicEvolution.js';
import realityBreak from './abilities/realityBreak.js';
import fireball from './abilities/fireball.js';
import meteor from './abilities/meteor.js';
import lightning from './abilities/lightning.js';
import ring from './abilities/ring.js';
import orbit from './abilities/orbit.js';

export const HANDLERS = Object.fromEntries([
  voidRift, chronoShift, thunderGod, bloodReaper, singularity, phoenixRebirth, shadowClone, frostNova, arcaneOverload, meteorStorm,
  gravityWell, soulHarvest, plasmaBeam, dimensionWalker, dragonsWrath, energyAbsorption, bladeTempest, celestialJudgement, toxicEvolution, realityBreak,
  fireball, meteor, lightning, ring, orbit,
].map((h) => [h.id, h]));

/**
 * How many casts of each event may be live at once. A new cast past the cap
 * fades out the oldest one. Mechanics are untouched: this only bounds visual
 * cost when durations grow very long at high levels (e.g. Chrono Shift lasts
 * 600s at level 1500 while recasting every 2s). Handlers may override with
 * their own `maxLive`.
 */
const LIVE_CAPS = {
  chronoShift: { cast: 1 }, arcaneOverload: { cast: 1 }, dimensionWalker: { start: 1, end: 2 }, phoenixRebirth: { cast: 1 },
  realityBreak: { cast: 1 }, singularity: { cast: 2 }, dragonsWrath: { cast: 2 }, meteorStorm: { cast: 2 }, celestialJudgement: { cast: 2 },
  shadowClone: { summon: 64, hit: 12 }, soulHarvest: { soul: 40, burst: 2, mark: 30 }, toxicEvolution: { cloud: 5, infect: 16 },
  bloodReaper: { proc: 6 }, energyAbsorption: { absorb: 12, counter: 2 }, plasmaBeam: { fire: 3 }, bladeTempest: { launch: 3 },
  frostNova: { cast: 3 }, thunderGod: { cast: 4 }, voidRift: { cast: 4 }, gravityWell: { cast: 3 },
  fireball: { cast: 4 }, meteor: { cast: 3 }, lightning: { cast: 4 }, ring: { cast: 3 },
};
for (const [id, caps] of Object.entries(LIVE_CAPS)) HANDLERS[id].maxLive ??= caps;

/** Ability id -> the event that fires its main visual (for generic wiring). */
export const MAIN_EVENT = {
  voidRift: 'cast', chronoShift: 'cast', thunderGod: 'cast', bloodReaper: 'proc', singularity: 'cast', phoenixRebirth: 'cast',
  shadowClone: 'summon', frostNova: 'cast', arcaneOverload: 'cast', meteorStorm: 'cast', gravityWell: 'cast', soulHarvest: 'burst',
  plasmaBeam: 'fire', dimensionWalker: 'start', dragonsWrath: 'cast', energyAbsorption: 'counter', bladeTempest: 'launch',
  celestialJudgement: 'cast', toxicEvolution: 'cloud', realityBreak: 'cast',
  fireball: 'cast', meteor: 'cast', lightning: 'cast', ring: 'cast', orbit: 'start',
};

export async function createAbilityVFX(opts) {
  const vfx = new VFXSystem({ ...opts, handlers: HANDLERS });
  await vfx.load(opts.onProgress);
  return vfx;
}

export { VFXSystem };
export { evo, TIERS } from './core/evolution.js';
