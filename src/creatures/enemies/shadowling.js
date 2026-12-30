// Shadowling: Tier 1 basic melee creature.
export default {
  id: 'shadowling', name: 'Shadowling', tier: 1, role: 'Basic melee',
  desc: 'A small dark creature that follows the player and bites at close range. Weak alone, dangerous in groups.',
  evo: 'Grows darker, faster and tougher, and gains horns and smoky spines.',
  hp: 2, speed: 2.6, dmg: 1, points: 8, radius: 0.42, mass: 0.8,
  reach: 0.8, windup: 0.36, strike: 0.12, lunge: 6, recover: 0.6, barY: 1.5, hop: 0.1,
  pool: 9, unlock: 1, weight: 30, ramp: 0,
  g: { hp: 0.12, dmg: 0.06, spd: 0.05 },
  visual: {
    look: 'A small hunched creature in painted toon style. The body is a dark violet-black sphere (0x2b2440) scaled taller than wide, with a round head of the same hide. Two pale eye whites hold small glowing violet pupils (0xb388ff). Darker, near-black limbs (0x171226) form two thin capsule arms, two short legs, a curved cone tail and two small cone horns on the head. Three tiny cone spikes run down the back. A soft purple ground glow (0x8a5cff, radius 1.3) sits under its feet once it evolves.',
    motion: 'It scurries to the player and hops on its short legs (hop height 0.1). In a chase its small arms swing back and forth and its body rolls slightly side to side. When it winds up, it leans back and shakes in place for a moment; its body puffs up slightly and a red "!" warning pops above its head. On the strike it leans forward and lunges. It always turns its face towards the player.',
    attacks: 'A short close-range bite with a cone lunge. There is no projectile and no glow on the bite itself. When the bite lands, the hide flashes bright white for a moment and the player takes damage. The Shadowling has no special ability and no ranged shot.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two glowing violet horns to the head. Step 2 adds a dark smoky spine on the upper back. Step 3 adds two more dark spines on the sides. The eye glow gets 30% stronger per step (up to 14 steps). The purple ground aura appears at step 1 (wave 5) and grows 14% per step up to step 12. The body does not grow in size. Stats rise every wave with more health, damage and speed.',
  },
};
