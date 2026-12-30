// Boss 8: The Frost Titan. Appears on wave 80, then returns in the endless boss rotation.
// Model: tools/blender/frost.py -> assets/models/frost.glb. Attacks: src/bosses2.js.
export default {
  id: 'frost', name: 'The Frost Titan', title: 'The Glacier That Walks', tier: 'boss', boss: true, pool: 1, points: 1500,
  desc: 'A gigantic humanoid of ancient ice and frozen stone with a glowing chest crystal.',
  hp: 2100, speed: 1.7, dmg: 3, radius: 3.0, mass: 480, barY: 8.4,
  style: 'chase', meleeGap: 5.5, recover: 0.5, hover: 0, color: 0x8ad8ff,
  phases: [0.6, 0.3], phaseSpeed: 1.12,
};
