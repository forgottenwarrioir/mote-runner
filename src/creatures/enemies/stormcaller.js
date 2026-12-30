// Stormcaller: Tier 3 hovering lightning ranged attacker.
export default {
  id: 'stormcaller', name: 'Stormcaller', tier: 3, role: 'Lightning ranged attacker',
  desc: 'A hovering storm spirit. It fires crackling bolts and calls lightning down on the player. Bolt hits arc to nearby creatures.',
  evo: 'Calls more lightning strikes, with more chain arcs and stronger bolts.',
  hp: 4, speed: 2.0, dmg: 1, points: 30, ranged: true, radius: 0.5, mass: 0.9,
  windup: 0.55, strike: 0, lunge: 0, recover: 1.25, keepMin: 6, keepMax: 8, shootRange: 10,
  barY: 2.3, hop: 0.04, pool: 3, unlock: 14, weight: 12, ramp: 0.06,
  proj: { color: 0xf2fbff, emissive: 0x7fd8ff, speed: 12, life: 1.8, count: 1, spread: 0.1, dmgMul: 1, status: 'chain' },
  abilities: [{ id: 'lightning', cd: 4.5, first: 3, count: 1, radius: 1.8, delay: 0.65, spread: 2.5, color: 0xaee8ff }],
  g: { hp: 0.1, dmg: 0.08, spd: 0.04, range: 0.03, aoe: 0.05, pspd: 0.05, pcountStep: 8, cd: 0.03 },
  visual: {
    look: 'A hovering storm spirit that floats on a small cloud. The body is a blue cone robe (0x3a5a8e) with a dark hood and dark face. Pale eyes hold glowing blue-white pupils (0x6fd8ff). Three glowing cone spikes on the head make a crackling crown. A pile of pale grey-white cloud puffs (0xc9d6e8) sits under it instead of legs. Its raised arms hold a dark staff topped with a glowing crystal and a blue-white aim orb. A pale blue ground glow (0x8fe2ff, radius 1.8) appears once it evolves.',
    motion: 'It bobs in the air with a small hop (0.04) and hovers on its cloud. It keeps 6 m to 8 m from the player. When it winds up, it lifts its arms and the aim orb glows bright under a red "!" warning. When it calls lightning, a casting pose starts and a zap sound plays.',
    attacks: 'It fires a crackling white-blue dart with a bright blue halo (color 0xf2fbff, glow 0x7fd8ff). When the bolt hits the player, it arcs to up to two nearby creatures, shown as small pale shock rings (0xbfeeff). Each 4.5 seconds it calls lightning: pale blue warning circles (0xaee8ff) appear around the player, the first right on the player and the others within 2.5 m. Each fills for 0.65 seconds and then strikes, 1.8 m across at level 1.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two glowing shards at its sides. Step 2 adds a glowing ring around its waist. Step 3 adds two more glowing crown spikes. Step 4 adds two more cloud puffs under it. Every 8 waves it fires one more bolt per shot (up to 9), and its lightning calls add one more strike. Bolts fly faster and hit harder. The blue-white glow gets 30% stronger per step, and the blue ground aura grows 14% per step up to step 12. The body does not grow in size.',
  },
};
