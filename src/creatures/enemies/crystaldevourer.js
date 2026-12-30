// Crystal Devourer: Tier 4 regenerating ranged tank.
export default {
  id: 'crystaldevourer', name: 'Crystal Devourer', tier: 4, role: 'Regenerating tank',
  desc: 'A giant crystalline beast that fires crystal shards and slowly heals itself. It can raise crystal armour to block damage.',
  evo: 'Heals faster, fires more shards and grows thicker armour and crystals.',
  hp: 18, speed: 1.3, dmg: 2, points: 50, ranged: true, radius: 0.95, mass: 2.8,
  windup: 0.65, strike: 0, lunge: 0, recover: 1.5, keepMin: 4.5, keepMax: 6.5, shootRange: 9,
  barY: 3.0, hop: 0.04, regen: 0.015, growSize: 0.55, pool: 2, unlock: 18, weight: 7, ramp: 0.08,
  proj: { color: 0xbff6ff, emissive: 0x58e0ff, speed: 9, life: 2.6, count: 3, spread: 0.3, dmgMul: 1 },
  abilities: [{ id: 'shield', cd: 10, first: 5, time: 3.5, dr: 0.6, color: 0x7fe8ff, below: 1 }],
  g: { hp: 0.2, dmg: 0.06, spd: 0.02, aoe: 0.05, regen: 0.06, shield: 0.025, pcountStep: 7, cd: 0.02 },
  visual: {
    look: 'A huge beast of dark grey rock (0x3d4650 and 0x232a32) shaped like a boulder with a heavy head and jaw. Its pale eyes hold glowing cyan pupils (0x4fe0ff). A cluster of glowing cyan (0x4fe0ff) and pink-magenta (0xd04cff) crystals grows from its back, with smaller crystal bumps on its sides. Thick rock arms end in stone fists, and it stands on stubby rock legs. A cyan ground glow (0x6fe8ff, radius 2.6) appears once it evolves.',
    motion: 'It walks slowly with tiny hops (0.04) and heavy arms. It keeps 4.5 m to 6.5 m from the player. When it winds up, it lifts its arms and a glowing cyan orb grows in its hand under a red "!" warning. Its crystal glow pulses while it heals and casts.',
    attacks: 'It fires three pale cyan crystal shard darts in a fan with a cyan halo (color 0xbff6ff, glow 0x58e0ff) at level 1. Each 10 seconds it raises crystal armour: a pulsing cyan bubble (0x7fe8ff) covers it for 3.5 seconds and blocks 60% of damage, with a cyan shock ring at the start. It slowly heals itself over time, and its health bar creeps back up.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds three more crystals to the back. Step 2 adds a big magenta crystal on top. Step 3 adds crystals on both arms. Step 4 adds a glowing cyan ring around its body. Its body grows up to about 27% larger over 10 steps. Every 7 waves it fires one more shard per shot (up to 9). It heals faster, and its armour blocks more. The crystal glow gets 30% stronger per step, and the ground aura grows 14% per step up to step 12.',
  },
};
