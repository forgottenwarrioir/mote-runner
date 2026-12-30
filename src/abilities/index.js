// All player abilities and ultimates, grouped by category.
// Each definition lives in its own file with a description.
//
// Categories (folders in this directory):
//   auto/      – automatic abilities. They fire on their own when the cooldown is ready.
//   passive/   – passive abilities. They work all the time and have no button.
//   ultimates/ – ultimates. The player triggers them with Q, E or the Ultimate button.

// Automatic abilities, in hotbar slot order.
import fireball from './auto/fireball.js';
import meteor from './auto/meteor.js';
import lightning from './auto/lightning.js';
import ring from './auto/ring.js';
import voidRift from './auto/voidRift.js';
import chronoShift from './auto/chronoShift.js';
import thunderGod from './auto/thunderGod.js';
import shadowClone from './auto/shadowClone.js';
import frostNova from './auto/frostNova.js';
import arcaneOverload from './auto/arcaneOverload.js';
import gravityWell from './auto/gravityWell.js';
import plasmaBeam from './auto/plasmaBeam.js';
import bladeTempest from './auto/bladeTempest.js';

// Passive abilities.
import orbit from './passive/orbit.js';
import boots from './passive/boots.js';
import bloodReaper from './passive/bloodReaper.js';
import soulHarvest from './passive/soulHarvest.js';
import dimensionWalker from './passive/dimensionWalker.js';
import energyAbsorption from './passive/energyAbsorption.js';
import toxicEvolution from './passive/toxicEvolution.js';

// Ultimates, in hotbar order.
import singularity from './ultimates/singularity.js';
import phoenixRebirth from './ultimates/phoenixRebirth.js';
import meteorStorm from './ultimates/meteorStorm.js';
import dragonsWrath from './ultimates/dragonsWrath.js';
import celestialJudgement from './ultimates/celestialJudgement.js';
import realityBreak from './ultimates/realityBreak.js';

export const AUTO_SKILLS = [
  fireball, meteor, lightning, ring, voidRift, chronoShift, thunderGod,
  shadowClone, frostNova, arcaneOverload, gravityWell, plasmaBeam, bladeTempest,
];

export const PASSIVE_SKILLS = [
  orbit, boots, bloodReaper, soulHarvest, dimensionWalker, energyAbsorption, toxicEvolution,
];

export const ULTIMATE_SKILLS = [
  singularity, phoenixRebirth, meteorStorm, dragonsWrath, celestialJudgement, realityBreak,
];

// All definitions in one list: automatic abilities, passive abilities, then ultimates.
export const SKILLS = [...AUTO_SKILLS, ...PASSIVE_SKILLS, ...ULTIMATE_SKILLS];

// Automatic abilities sorted by hotbar slot.
export const ACTIVE_SKILLS = [...AUTO_SKILLS].sort((a, b) => (a.slot || 999) - (b.slot || 999));

// Lookup by id: BY_ID.fireball, BY_ID.singularity, ...
export const BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
