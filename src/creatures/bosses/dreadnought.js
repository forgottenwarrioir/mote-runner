// Boss 13: The Mechanical Dreadnought. Appears on wave 130, then returns in the endless boss rotation.
// Model: tools/blender/dreadnought.py -> assets/models/dreadnought.glb. Attacks: src/bosses2.js.
export default {
  id: 'dreadnought', name: 'The Mechanical Dreadnought', title: 'Engine of the Last War', tier: 'boss', boss: true, pool: 1, points: 2250,
  desc: 'A four-legged war machine with heavy arms, rotating turbines and a glowing reactor.',
  hp: 3500, speed: 1.9, dmg: 3, radius: 3.0, mass: 480, barY: 7.6,
  style: 'chase', meleeGap: 5.0, recover: 0.5, hover: 0, color: 0x4af0ff,
  phases: [0.6, 0.3], phaseSpeed: 1.12,
};
