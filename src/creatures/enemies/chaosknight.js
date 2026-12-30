// Chaos Knight: Tier 4 elite melee creature.
export default {
  id: 'chaosknight', name: 'Chaos Knight', tier: 4, role: 'Elite melee',
  desc: 'A heavily armoured knight with a burning chaos blade. It swings in a three-hit combo, sends out energy rings and can guard itself.',
  evo: 'Longer combos, wider shockwaves and stronger guard.',
  hp: 16, speed: 2.3, dmg: 2, points: 50, radius: 0.8, mass: 2.4,
  reach: 1.25, windup: 0.52, strike: 0.16, lunge: 7, recover: 0.6, barY: 2.55, hop: 0.07,
  combo: { count: 3 }, growSize: 0.3, pool: 2, unlock: 16, weight: 8, ramp: 0.08,
  abilities: [
    { id: 'shockwave', cd: 7, first: 4, range: 4.2, radius: 3.6, delay: 0.55, mult: 1, color: 0xff4a2a },
    { id: 'shield', cd: 12, first: 7, time: 3, dr: 0.45, color: 0xff7a5a, below: 0.9 },
  ],
  g: { hp: 0.18, dmg: 0.1, spd: 0.05, aoe: 0.06, cd: 0.03, shield: 0.015 },
  visual: {
    look: 'A heavy black-red knight in painted toon style. Its armour is dark red-black steel (0x3a2630) with crimson trim (0x7a1f2a) and dark joints. A box helm has a glowing red-orange visor slit (0xff2a1a) and two dark horns, with small spikes on top. A glowing red crest bar sits on the chest. Big shoulder plates cap the arms. In its right hand it swings a jagged chaos blade made of a dark handle, a crimson guard and a long glowing red-orange blade with glowing side spikes. A red-orange ground glow (0xff3a2a, radius 2.3) appears once it evolves.',
    motion: 'It marches forward with a steady hop (0.07) and swinging arms. When it winds up, it raises its glowing sword and leans back under a red "!" warning. On the strike it swings the blade down fast and leans forward. It can swing three times in a row before it rests.',
    attacks: 'A heavy sword swing at close range, repeated up to three times per combo at level 1. Each 7 seconds it slams out a shockwave: a red-orange warning circle (0xff4a2a) fills for 0.55 seconds and bursts in a 3.6 m radius. Each 12 seconds, if its health is below 90%, it guards itself: a pulsing red-orange bubble (0xff7a5a) covers it for 3 seconds and blocks 45% of damage, with a red shock ring at the start.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two crimson spikes on the shoulders. Step 2 adds a glowing red bar across the chest. Step 3 adds a tall dark spike on the helm with two crimson spikes beside it. Step 4 adds a glowing red crystal on the sword arm. Its body grows up to 15% larger over 10 steps. Combos get longer, shockwaves wider and the guard stronger. The red-orange glow gets 30% stronger per step, and the ground aura grows 14% per step up to step 12.',
  },
};
