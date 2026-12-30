// Venomling: Tier 1 poison ranged creature.
export default {
  id: 'venomling', name: 'Venomling', tier: 1, role: 'Poison attacker',
  desc: 'A small creature that spits poison globs from a distance. The poison keeps hurting for a few seconds.',
  evo: 'Spits farther and faster, with stronger poison and more globs per shot.',
  hp: 2, speed: 1.9, dmg: 1, points: 12, ranged: true, radius: 0.4, mass: 0.8,
  windup: 0.6, strike: 0, lunge: 0, recover: 1.3, keepMin: 4.5, keepMax: 6.5, shootRange: 8,
  barY: 1.35, hop: 0.06,
  // Small poison cloud (kept small so it never floods the screen).
  abilities: [{ id: 'cloud', cd: 7, first: 3, radius: 1.6, life: 3, tick: 0.6, poisonT: 2, color: 0x9aff3a }],
  pool: 4, unlock: 2, weight: 20, ramp: 0,
  proj: { color: 0xd4ff6a, emissive: 0x7dff3a, speed: 8.5, life: 2.3, count: 1, spread: 0.2, dmgMul: 1, status: 'poison', statusT: 3, statusV: 1 },
  g: { hp: 0.09, dmg: 0.06, spd: 0.04, range: 0.02, pspd: 0.03, pcountStep: 7, cd: 0.03 },
  visual: {
    look: 'A small green spitter in painted toon style. Its round body is swamp green (0x4f8f3a) with a dark green mouth box and four dark green legs. A glowing acid sac (0xc8ff5a) bulges on its back. The head is a smaller green sphere with pale eyes and glowing yellow pupils (0xffd020). Small skin bumps dot its face, and a short cone tail sticks out behind. A lime ground glow (0x9dff4a, radius 1.2) shows once it evolves.',
    motion: 'It walks slowly and keeps its distance: it backs away if the player gets within 4.5 m and follows if the player is farther than 6.5 m. It bobs with a small hop (0.06). When it winds up, it leans back, raises its arms and a glowing green orb grows in its hand while a red "!" warning appears over its head. Then it spits.',
    attacks: 'It fires a glowing green dart with a bright lime halo (color 0xd4ff6a, glow 0x7dff3a) that flies straight at the player. A hit poisons the player for 3 seconds, so the screen keeps taking small damage after the hit. Each shot has a 0.2 rad spread.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds a small glowing acid spike on top of the sac. Step 2 adds two glowing acid bumps on its sides. Step 3 adds a dark cone spike on its back. Step 4 adds a larger acid orb on the sac. Every 7 waves it fires one more glob per shot (up to 9). Projectiles also grow slightly faster with evolution steps. The acid and eye glows get 30% stronger per step, and the lime ground aura grows 14% per step. The body does not grow in size.',
  },
};
