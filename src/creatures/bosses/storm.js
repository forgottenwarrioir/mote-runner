// Boss 9: The Storm Devourer. Appears on wave 90, then returns in the endless boss rotation.
// Model: tools/blender/storm.py -> assets/models/storm.glb. Attacks: src/bosses2.js.
export default {
  id: 'storm', name: 'The Storm Devourer', title: 'Wyrm of the Endless Tempest', tier: 'boss', boss: true, pool: 1, points: 1650,
  desc: 'A huge floating serpent dragon wrapped in lightning, with a bright storm core.',
  hp: 2300, speed: 3.4, dmg: 2, radius: 2.6, mass: 480, barY: 8.0,
  style: 'keep', keepMin: 6.0, keepMax: 12.0, recover: 0.5, hover: 0, color: 0x5ac8ff,
  phases: [0.66, 0.33], phaseSpeed: 1.12,
};
