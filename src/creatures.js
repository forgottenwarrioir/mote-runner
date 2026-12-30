// Definitions for the 20 regular creatures and the 5 bosses.
// The data now lives in ./creatures/enemies/<id>.js and ./creatures/bosses/<id>.js,
// with one file per creature. This file re-exports the grouped lists so the rest
// of the game can keep importing from './creatures.js'.
//
// Each creature has its own stats, behaviour data, growth rates, description and
// a detailed visual description (a data block only, not shown in the UI).
// Movement, attacks and abilities are run by the shared engine in enemies.js;
// the bosses use their own logic in bosses.js.
//
// Growth (g) values are per-wave rates and have no level cap:
//   hp, dmg: linear per wave.  spd, aoe, pspd, range, regen, summon: grow with wave^0.5.
//   cd: attack and ability cooldowns get shorter.  pcountStep: +1 projectile/strike every N waves.
//   shield: defensive strength grows.  heal: life steal grows.

export { CREATURES, BOSSES } from './creatures/index.js';
