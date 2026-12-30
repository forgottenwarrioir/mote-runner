// Boss 6: The Plague Matriarch. Appears on wave 60, then returns in the endless boss rotation.
// Model: tools/blender/plague.py -> assets/models/plague.glb. Attacks: src/bosses2.js.
export default {
  id: 'plague', name: 'The Plague Matriarch', title: 'Mother of the Blight', tier: 'boss', boss: true, pool: 1, points: 1200,
  desc: 'A massive six-legged insect queen with a swollen abdomen and glowing toxic sacs.',
  hp: 1500, speed: 2.3, dmg: 2, radius: 2.6, mass: 480, barY: 6.0,
  style: 'chase', meleeGap: 4.5, recover: 0.5, hover: 0, color: 0x9aff3a,
  phases: [0.6, 0.3], phaseSpeed: 1.12,
};
