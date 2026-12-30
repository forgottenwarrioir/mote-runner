// Boss 10: The Blood Revenant. Appears on wave 100, then returns in the endless boss rotation.
// Model: tools/blender/bloodrevenant.py -> assets/models/bloodrevenant.glb. Attacks: src/bosses2.js.
export default {
  id: 'bloodrevenant', name: 'The Blood Revenant', title: 'Blade of the Crimson Oath', tier: 'boss', boss: true, pool: 1, points: 1800,
  desc: 'A tall crimson-armoured warrior with a horned helm and a huge spectral blade.',
  hp: 2500, speed: 3.2, dmg: 3, radius: 2.0, mass: 480, barY: 7.0,
  style: 'chase', meleeGap: 3.6, recover: 0.5, hover: 0, color: 0xff1a2a,
  phases: [0.6, 0.25], phaseSpeed: 1.12,
};
