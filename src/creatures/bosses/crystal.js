// Boss 11: The Crystal Overlord. Appears on wave 110, then returns in the endless boss rotation.
// Model: tools/blender/crystal.py -> assets/models/crystal.glb. Attacks: src/bosses2.js.
export default {
  id: 'crystal', name: 'The Crystal Overlord', title: 'Keeper of the Shattered Heart', tier: 'boss', boss: true, pool: 1, points: 1950,
  desc: 'A crystalline giant whose armour shields a glowing core, ringed by floating shards.',
  hp: 2800, speed: 2.0, dmg: 3, radius: 2.8, mass: 480, barY: 7.8,
  style: 'keep', keepMin: 6.5, keepMax: 11.0, recover: 0.5, hover: 0, color: 0x7ad0ff,
  phases: [0.6, 0.3], phaseSpeed: 1.12,
};
