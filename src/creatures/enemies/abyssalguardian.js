// Abyssal Guardian: Tier 4 advanced elite floating knight.
export default {
  id: 'abyssalguardian', name: 'Abyssal Guardian', tier: 4, role: 'Advanced elite',
  desc: 'A floating knight from another dimension. It fires dark-energy fans, pulls the player in with gravity pulses, teleports and raises a shield.',
  evo: 'Stronger abilities, wider gravity wells, stronger shields and more shots.',
  hp: 18, speed: 1.9, dmg: 2, points: 70, ranged: true, radius: 0.85, mass: 2.6,
  windup: 0.6, strike: 0, lunge: 0, recover: 1.3, keepMin: 5.5, keepMax: 8, shootRange: 10,
  barY: 3.1, hop: 0.05, growSize: 0.4, pool: 2, unlock: 25, weight: 6, ramp: 0.09,
  proj: { color: 0xc08cff, emissive: 0x8a4cff, speed: 9.5, life: 2.6, count: 3, spread: 0.3, dmgMul: 1 },
  abilities: [
    { id: 'teleport', cd: 6, first: 4, min: 4, max: 15, landMin: 2.6, landMax: 4.5, color: 0x9a5cff },
    { id: 'gravity', cd: 8.5, first: 5.5, radius: 8, life: 2.4, pull: 2.6, tick: 0.8, mult: 0.5, color: 0x9a5cff },
    { id: 'shield', cd: 11, first: 7, time: 3.5, dr: 0.5, color: 0xc08cff, below: 0.9 },
  ],
  g: { hp: 0.2, dmg: 0.08, spd: 0.04, range: 0.03, aoe: 0.06, cd: 0.03, shield: 0.02, pcountStep: 7 },
  visual: {
    look: 'A floating armoured knight from another dimension. Its body is dark violet armour (0x2c2450) with purple trim (0x6a3c9a) and dark joints. Instead of legs, five purple and dark tentacles hang below it like a skirt. A pointed helm holds one large eye: a white sphere with a glowing gold-orange centre (0xffb020) and a glowing violet ring (0x7a5cff). A glowing halo ring with three floating shards slowly turns behind its head. Its left arm carries a round shield plate with a glowing violet crystal, and its right hand ends in a stone fist. A purple ground glow (0x9a5cff, radius 2.5) appears once it evolves.',
    motion: 'It hovers and floats with a small hop (0.05), keeping 5.5 m to 8 m from the player. When it winds up, it raises its arms, the aim orb glows, and a red "!" warning appears above its head. Its halo and shards spin faster while it casts. When it teleports, a violet shock ring (0x9a5cff) flashes at the old and new spots.',
    attacks: 'It fires three dark violet darts in a fan with a purple halo (color 0xc08cff, glow 0x8a4cff) at level 1. Each 8.5 seconds it opens a gravity well: a purple zone (0x9a5cff) covers an 8 m radius around itself for 2.4 seconds and pulls the player towards the centre. A smaller purple warning circle flashes in the middle, and the well pulses damage every 0.8 seconds. Each 6 seconds, from 4 m to 15 m away, it teleports near the player. Each 11 seconds, if its health is below 90%, it raises a shield: a pulsing violet bubble (0xc08cff) covers it for 3.5 seconds and blocks 50% of damage.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two purple shoulder spikes. Step 2 adds a large glowing ring around its torso. Step 3 adds a dark spike on the helm and a gold shard in the halo. Step 4 adds a gold shard in the halo and a glowing shard on its right arm. Its body grows up to 20% larger over 10 steps. Every 7 waves it fires one more dart per shot (up to 9). Its gravity well grows wider, its shield blocks more, and its abilities hit harder. The violet and gold glows get 30% stronger per step, and the ground aura grows 14% per step up to step 12.',
  },
};
