// Soul Reaver: Tier 3 spectral ranged attacker.
export default {
  id: 'soulreaver', name: 'Soul Reaver', tier: 3, role: 'Spectral attacker',
  desc: 'A ghostly reaper that fires spectral bolts. It can phase through the field, and bursts with spectral energy when the player gets close.',
  evo: 'Phases for longer, shoots more often and its bursts grow stronger.',
  hp: 5, speed: 2.5, dmg: 1, points: 28, ranged: true, radius: 0.55, mass: 1,
  windup: 0.5, strike: 0, lunge: 0, recover: 1.2, keepMin: 5.5, keepMax: 7.5, shootRange: 9,
  barY: 2.15, hop: 0.04, pool: 3, unlock: 11, weight: 12, ramp: 0.06,
  proj: { color: 0xa8ffe0, emissive: 0x4cffc0, speed: 10, life: 2.2, count: 1, spread: 0.1, dmgMul: 1 },
  abilities: [
    { id: 'phase', cd: 7, first: 3, time: 2.4, color: 0x4cffc0 },
    { id: 'nova', cd: 6.5, first: 4, range: 3.6, radius: 2.8, delay: 0.4, mult: 1, color: 0x4cffc0 },
  ],
  g: { hp: 0.12, dmg: 0.08, spd: 0.05, range: 0.03, aoe: 0.06, cd: 0.03 },
  visual: {
    look: 'A floating ghostly reaper. A long teal-green cone cloak (0x1f5a58) hides the body, with a dark wisp cone tail hanging below instead of legs. A dark hood covers a dark face with pale eyes and glowing teal pupils (0x4cffc0). A thin glowing teal ring circles the neck, and two small glowing tendrils hang from the cloak. Thin arms hold a dark scythe with a long glowing teal blade in the right hand. A teal ground glow (0x4cffc0, radius 1.9) appears once it evolves.',
    motion: 'It hovers and glides with a tiny hop (0.04), keeping 5.5 m to 7.5 m from the player. When it winds up, it raises its arms and a glowing teal orb appears in its hand under a red "!" warning. When it phases, its whole body turns semi-transparent (about 55% visible) and it moves 1.5 times faster while passing through houses, trees and rocks.',
    attacks: 'It fires a pale mint spectral dart with a bright teal halo (color 0xa8ffe0, glow 0x4cffc0). Each 7 seconds it phases for 2.4 seconds: it takes half damage, moves faster and a teal shock ring (0x4cffc0) puffs out when it starts. Each 6.5 seconds, if the player is within 3.6 m, it makes a nova: a teal warning circle (0x4cffc0) fills for 0.4 seconds and then bursts in a 2.8 m radius.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two glowing orbs on the cloak. Step 2 adds two dark hood spikes. Step 3 adds a glowing teal ring around the waist. Step 4 adds two glowing shards by the arms. The teal glow gets 30% stronger per step, and the ground aura grows 14% per step up to step 12. The body does not grow in size. It phases for longer, shoots more often and its nova grows wider.',
  },
};
