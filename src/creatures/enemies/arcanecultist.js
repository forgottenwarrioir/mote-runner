// Arcane Cultist: Tier 2 ranged magic attacker.
export default {
  id: 'arcanecultist', name: 'Arcane Cultist', tier: 2, role: 'Ranged magic attacker',
  desc: 'A robed mage that fires charged arcane bolts. It also releases a ring of energy in an emergency.',
  evo: 'Bolts fly faster and hit harder, and the energy burst fires more shots.',
  hp: 3, speed: 1.8, dmg: 1, points: 22, ranged: true, radius: 0.5, mass: 0.9,
  windup: 0.95, strike: 0, lunge: 0, recover: 1.5, keepMin: 5.5, keepMax: 7.5, shootRange: 10,
  barY: 2.0, hop: 0.05, pool: 3, unlock: 7, weight: 14, ramp: 0.04,
  proj: { color: 0x9fe8ff, emissive: 0x4fc8ff, speed: 11.5, life: 2.6, count: 1, spread: 0.1, dmgMul: 1 },
  abilities: [{ id: 'burst', cd: 7, first: 4.5, count: 5, color: 0x9fe8ff }],
  g: { hp: 0.09, dmg: 0.08, spd: 0.04, range: 0.03, pspd: 0.05, pcountStep: 6, cd: 0.03 },
  visual: {
    look: 'A tall robed mage. A long blue cone robe (0x2c3f8e) reaches the ground, with thin gold trim rings (0xe8c25a) at the waist, hem and collar. A darker blue collar and a rounded hood sit above a dark face void with pale eyes and glowing cyan pupils (0x4fc8ff). A tall hood tip points backward. Its arms are raised forward: one hand holds a long gold staff topped with a glowing crystal, and the other holds a cyan aim orb. A cyan ground glow (0x5fc8ff, radius 1.5) appears once it evolves.',
    motion: 'It walks slowly and keeps 5.5 m to 7.5 m from the player. When it winds up, its raised arms lift higher, the aim orb in its hand flickers bright cyan, and a red "!" warning pops above its head. Then it casts.',
    attacks: 'It fires a fast cyan arcane dart with a bright blue halo (color 0x9fe8ff, glow 0x4fc8ff). Every 7 seconds it also casts an energy burst: a ring of five glowing cyan darts shoots out in all directions around it, plus a cyan shock ring (0x9fe8ff) expands from its body.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two glowing crystal shards on the shoulders. Step 2 adds a glowing cyan halo ring above the hood. Step 3 adds two glowing shards at the hips. Step 4 adds two gold horn spikes on the hood. Every 6 waves it fires one more bolt per shot (up to 9), and the burst fires one more dart. Bolts fly faster and hit harder. The cyan glow gets 30% stronger per step, and the blue aura grows 14% per step up to step 12. The body does not grow in size.',
  },
};
