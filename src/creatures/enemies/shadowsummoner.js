// Shadow Summoner: Tier 3 enemy summoner.
export default {
  id: 'shadowsummoner', name: 'Shadow Summoner', tier: 3, role: 'Enemy summoner',
  desc: 'A dark mage that fires shadow bolts and summons Shadowlings. It also wraps itself in a shadow barrier that blocks damage.',
  evo: 'Summons more and stronger Shadowlings, with a stronger barrier.',
  hp: 6, speed: 1.8, dmg: 1, points: 34, ranged: true, radius: 0.55, mass: 1.1,
  windup: 0.6, strike: 0, lunge: 0, recover: 1.5, keepMin: 6, keepMax: 8.5, shootRange: 10,
  barY: 2.25, hop: 0.04, pool: 2, unlock: 15, weight: 8, ramp: 0.06,
  proj: { color: 0x8a6cff, emissive: 0x6a3cff, speed: 9, life: 2.6, count: 1, spread: 0.1, dmgMul: 1 },
  abilities: [
    { id: 'summon', cd: 8, first: 2.5, of: 'shadowling', count: 2, cap: 4, color: 0x9b6cff },
    { id: 'shield', cd: 11, first: 6, time: 3, dr: 0.4, color: 0xb07cff, below: 0.85 },
  ],
  g: { hp: 0.11, dmg: 0.06, spd: 0.03, range: 0.02, summon: 0.07, shield: 0.02, cd: 0.02 },
  visual: {
    look: 'A dark robed mage. A long deep-purple cone robe (0x3a2458) reaches the ground, with a darker purple collar and hood (0x26163c). A dark face void holds pale eyes with glowing violet-pink pupils (0xc03cff). Two dark horns curve up from the sides of the head, with a glowing purple spike between them. A glowing ring sits at the neck. Three glowing crystals orbit slowly around its waist. Its raised arms hold a glowing purple aim orb. A purple ground glow (0xc04cff, radius 1.9) appears once it evolves.',
    motion: 'It walks slowly and keeps 6 m to 8.5 m from the player. When it winds up, it lifts its arms, the aim orb in its hand pulses, and a red "!" warning appears above its head. When it summons, a purple shock ring (0x9b6cff) spreads from its feet and Shadowlings appear around it. Its orbiting crystals spin faster while it casts.',
    attacks: 'It fires a dark violet shadow dart with a purple halo (color 0x8a6cff, glow 0x6a3cff). Each 8 seconds it summons two Shadowlings near itself, up to four at once. Each 11 seconds, if its health is below 85%, it raises a shadow barrier: a pulsing violet bubble (0xb07cff) covers it for 3 seconds and blocks 40% of damage. A violet shock ring flashes when the barrier starts.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two more orbiting crystals. Step 2 adds two dark side spikes. Step 3 adds a glowing waist ring. Step 4 adds two glowing shards on its shoulders. The violet glow gets 30% stronger per step, and the ground aura grows 14% per step up to step 12. The body does not grow in size. It summons more and stronger Shadowlings, and its barrier blocks more damage.',
  },
};
