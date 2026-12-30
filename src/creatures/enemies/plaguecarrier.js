// Plague Carrier: Tier 3 area-denial creature.
export default {
  id: 'plaguecarrier', name: 'Plague Carrier', tier: 3, role: 'Area denial',
  desc: 'A bloated, diseased brute that leaves toxic clouds behind it. The clouds poison anyone who stands in them.',
  evo: 'Leaves larger clouds that last longer and poison harder.',
  hp: 8, speed: 1.4, dmg: 1, points: 30, radius: 0.75, mass: 1.9,
  reach: 1.0, windup: 0.55, strike: 0.16, lunge: 4, recover: 0.8, barY: 2.1, hop: 0.05,
  pool: 3, unlock: 13, weight: 10, ramp: 0.06,
  abilities: [{ id: 'cloud', cd: 5.5, first: 2.5, radius: 2.8, life: 4.5, tick: 0.5, poisonT: 3, color: 0xb8f03a }],
  g: { hp: 0.14, dmg: 0.06, spd: 0.03, aoe: 0.07, cd: 0.03 },
  visual: {
    look: 'A bloated, hunched brute. Its big round body is sickly olive green (0x6a6a3a) with a hunched back, a small head, pale eyes and glowing red pupils (0xff5040). A dark mouth bar sits on its face. It has thick arms ending in round fists and short dark legs. Several glowing yellow-green pustules (0xe8ff8a, glow 0xa8e82a) bulge on its back and shoulders. A sickly green ground glow (0xb8f03a, radius 2.2) appears once it evolves.',
    motion: 'It walks slowly with heavy hops (0.05) and swaying arms. When it uses its cloud, it lifts its arms, a green shock ring spreads around it, and a dark green cast pose starts. It keeps walking after casting.',
    attacks: 'Each 5.5 seconds, if the player is within 12 m, it releases a toxic cloud at its own feet. A flat yellow-green disc with a bright green ring (color 0xb8f03a) covers a 2.8 m radius and stays for 4.5 seconds. It pulses a weaker green ring when it starts and fades out at the end. Anyone standing inside is poisoned for 3 seconds and takes damage every 0.5 seconds.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two more glowing pustules. Step 2 adds a larger pustule and a dark spike. Step 3 adds another dark spike and a pustule. Step 4 adds a glowing green ring around its belly. The cloud grows wider, lasts longer and poisons harder. The pustule and eye glows get 30% stronger per step, and the green ground aura grows 14% per step up to step 12. The body does not grow in size.',
  },
};
