// Boss 15: The Abyssal Dragon. Appears on wave 150, then returns in the endless boss rotation.
// Model: tools/blender/abyssal.py -> assets/models/abyssal.glb. Attacks: src/bosses2.js.
export default {
  id: 'abyssal', name: 'The Abyssal Dragon', title: 'Sovereign of the Deep Abyss', tier: 'boss', boss: true, pool: 1, points: 2550,
  desc: 'An enormous ancient dragon of blue-black scales with a blazing chest core.',
  hp: 4400, speed: 2.6, dmg: 3, radius: 3.4, mass: 480, barY: 9.4,
  style: 'chase', meleeGap: 6.0, recover: 0.5, hover: 0, color: 0x3af0ff,
  phases: [0.66, 0.33], phaseSpeed: 1.12,
};
