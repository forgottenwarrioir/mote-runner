// Every weapon in the game. To add one: model it (tools/blender/weapons), write arsenal/<id>.js, list it here and in DROP_TABLE.
import soulrender from './soulrender.js';
import worldbreaker from './worldbreaker.js';
import voidpiercer from './voidpiercer.js';
import phantomskiss from './phantomskiss.js';
import titansgrief from './titansgrief.js';
import starfall from './starfall.js';
import infernalcrown from './infernalcrown.js';
import wintersend from './wintersend.js';
import stormcaller from './stormcaller.js';
import codex from './codex.js';
import dragonfang from './dragonfang.js';
import eclipse from './eclipse.js';
import aetherfang from './aetherfang.js';
import sunbreaker from './sunbreaker.js';
import oblivion from './oblivion.js';

export const ARSENAL = [soulrender, worldbreaker, voidpiercer, phantomskiss, titansgrief, starfall, infernalcrown, wintersend, stormcaller, codex, dragonfang, eclipse, aetherfang, sunbreaker, oblivion];
export const weaponById = Object.fromEntries(ARSENAL.map((d) => [d.id, d]));
