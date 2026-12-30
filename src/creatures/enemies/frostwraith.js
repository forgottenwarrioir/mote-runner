// Frost Wraith: Tier 2 freezing ranged creature.
export default {
  id: 'frostwraith', name: 'Frost Wraith', tier: 2, role: 'Freezing enemy',
  desc: 'An icy spirit that fires freezing shards. A hit slows the player, and the shard bursts into a small frost blast.',
  evo: 'Shoots more often, with a wider freezing burst and a stronger slow.',
  hp: 3, speed: 1.9, dmg: 1, points: 20, ranged: true, radius: 0.5, mass: 0.9,
  windup: 0.6, strike: 0, lunge: 0, recover: 1.3, keepMin: 5, keepMax: 7, shootRange: 9,
  barY: 2.0, hop: 0.05, pool: 3, unlock: 6, weight: 14, ramp: 0.04,
  proj: { color: 0xcfefff, emissive: 0x66c8ff, speed: 8.5, life: 2.6, count: 1, spread: 0.15, dmgMul: 1, status: 'slow', statusV: 0.5, statusT: 2.0, explodeR: 1.8 },
  g: { hp: 0.1, dmg: 0.05, spd: 0.04, range: 0.03, aoe: 0.07, pcountStep: 8, cd: 0.03 },
  visual: {
    look: 'A floating spirit of ice. Its body is a tall cone of pale frost blue (0xbfe6f5) with a deep blue head (0x4f86b8). Pale eyes hold glowing ice-blue pupils (0x66c8ff). Ice crystals made from small octahedrons sit on the chest, a crystal spike and two side spikes form a crown on the head, and thin arms end in ice cone hands. Four glowing ice shards orbit slowly around its waist in a ring that keeps turning. A cold blue ground glow (0x8fd8ff, radius 1.7) appears once it evolves.',
    motion: 'It hovers above the ground with a small bob (hop 0.05). It keeps 5 m to 7 m from the player, backing away if the player gets closer. Its orbiting shard ring turns faster (2.2 times) while it aims. When it winds up, it raises its arms and a pale blue orb glows in its hand under a red "!" warning.',
    attacks: 'It fires a pale icy dart with a bright blue halo (color 0xcfefff, glow 0x66c8ff). A direct hit slows the player for 2 seconds. If the shard lands without a direct hit, it bursts into a small frost ring that still slows a nearby player. The burst radius is 1.8 m at level 1.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two more ice shards to the orbiting ring. Step 2 adds two ice spikes on the sides of the head. Step 3 adds two more shards to the ring. Step 4 adds two large frost spikes at the base. Every 8 waves it fires one more shard per shot (up to 9). The slow grows stronger, the frost burst grows wider, and it shoots more often. The ice glow gets 30% stronger per step, and the blue aura grows 14% per step up to step 12. The body does not grow in size.',
  },
};
