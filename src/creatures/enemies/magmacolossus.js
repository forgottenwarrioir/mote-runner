// Magma Colossus: Tier 4 heavy area-damage creature.
export default {
  id: 'magmacolossus', name: 'Magma Colossus', tier: 4, role: 'Heavy area damage',
  desc: 'A giant creature of molten rock. It throws burning projectiles, blasts the ground and leaves lava pools that stay dangerous.',
  evo: 'Larger lava pools, bigger blasts and more molten shots.',
  hp: 20, speed: 1.2, dmg: 2, points: 60, radius: 1.0, mass: 3.0,
  reach: 1.4, windup: 0.75, strike: 0.22, lunge: 4, recover: 0.9, barY: 2.95, hop: 0.05,
  growSize: 0.6, pool: 2, unlock: 22, weight: 6, ramp: 0.08,
  abilities: [
    { id: 'lava', cd: 6.5, first: 3, radius: 2.9, life: 5, tick: 0.7, mult: 1, color: 0xff7a2a },
    { id: 'mortar', cd: 4.5, first: 2, count: 2, radius: 2.0, delay: 0.95, spread: 2.6, mult: 1, color: 0xffb24a },
  ],
  g: { hp: 0.22, dmg: 0.1, spd: 0.02, aoe: 0.07, cd: 0.03, pcountStep: 8 },
  visual: {
    look: 'A giant humanoid made of dark basalt rock (0x2e2a2c and 0x40383a). Its wide torso holds a glowing molten orange core (0xffc060, glow 0xff5a10) on the chest, with bright molten cracks running down the front. A rocky dodecahedron head has a glowing orange eye slit. Huge boulder shoulders sit over thick arms with glowing molten knuckles. Its heavy legs have broad rock feet. A fiery orange ground glow (0xff6a20, radius 2.8) appears once it evolves.',
    motion: 'It walks slowly with heavy stomps and small hops (0.05). When it winds up, it raises its huge fists and leans back under a red "!" warning. On the strike it slams the ground and leans forward. Its molten core glows brighter as it evolves.',
    attacks: 'A heavy fist smash at close range. Each 6.5 seconds it casts lava at the player: an orange warning circle (0xff7a2a) appears, then a lasting lava pool covers a 2.9 m radius for 5 seconds with an orange disc and a bright orange ring. It burns the player every 0.7 seconds while they stand inside. Each 4.5 seconds it throws two burning mortars: two orange warning circles (0xffb24a) appear around the player, each 2.0 m across. They fill for 0.95 seconds and then hit.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two glowing molten shoulder horns. Step 2 adds a glowing molten belt. Step 3 adds a dark helm spike and two glowing horns. Step 4 adds a large glowing crack down the chest. Its body grows up to 30% larger over 10 steps. Lava pools and blasts get wider, and every 8 waves it throws one more mortar. The molten glow gets 30% stronger per step, and the orange ground aura grows 14% per step up to step 12.',
  },
};
