// All enemy and boss definitions.
// Enemies live in ./enemies/<id>.js and bosses in ./bosses/<id>.js.
// Each file holds one creature: its stats, behaviour data, description and
// visual description. The shared engine is in ../enemies.js, boss attack
// patterns are in ../bosses.js and the 3D models are in ../creature-models.js.

import shadowling from './enemies/shadowling.js';
import bonecrawler from './enemies/bonecrawler.js';
import venomling from './enemies/venomling.js';
import stoneback from './enemies/stoneback.js';
import flameimp from './enemies/flameimp.js';
import voidstalker from './enemies/voidstalker.js';
import frostwraith from './enemies/frostwraith.js';
import bloodleech from './enemies/bloodleech.js';
import arcanecultist from './enemies/arcanecultist.js';
import ironbrute from './enemies/ironbrute.js';
import soulreaver from './enemies/soulreaver.js';
import rifthunter from './enemies/rifthunter.js';
import plaguecarrier from './enemies/plaguecarrier.js';
import stormcaller from './enemies/stormcaller.js';
import shadowsummoner from './enemies/shadowsummoner.js';
import chaosknight from './enemies/chaosknight.js';
import crystaldevourer from './enemies/crystaldevourer.js';
import nightterror from './enemies/nightterror.js';
import magmacolossus from './enemies/magmacolossus.js';
import abyssalguardian from './enemies/abyssalguardian.js';

import devourer from './bosses/devourer.js';
import infernal from './bosses/infernal.js';
import voidking from './bosses/voidking.js';
import colossus from './bosses/colossus.js';
import worldender from './bosses/worldender.js';
import plague from './bosses/plague.js';
import celestial from './bosses/celestial.js';
import frost from './bosses/frost.js';
import storm from './bosses/storm.js';
import bloodrevenant from './bosses/bloodrevenant.js';
import crystal from './bosses/crystal.js';
import nightmare from './bosses/nightmare.js';
import dreadnought from './bosses/dreadnought.js';
import souleater from './bosses/souleater.js';
import abyssal from './bosses/abyssal.js';

// Regular creatures, grouped in tiers 1 to 4 (in the original order).
export const CREATURES = {
  shadowling, bonecrawler, venomling, stoneback, flameimp,
  voidstalker, frostwraith, bloodleech, arcanecultist, ironbrute,
  soulreaver, rifthunter, plaguecarrier, stormcaller, shadowsummoner,
  chaosknight, crystaldevourer, nightterror, magmacolossus, abyssalguardian,
};

// The fifteen bosses, in the order they first appear (waves 10, 20 ... 150).
export const BOSSES = {
  devourer, infernal, voidking, colossus, worldender,
  plague, celestial, frost, storm, bloodrevenant,
  crystal, nightmare, dreadnought, souleater, abyssal,
};
