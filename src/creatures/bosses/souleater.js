// Boss 14: The Soul Eater. Appears on wave 140, then returns in the endless boss rotation.
// Model: tools/blender/souleater.py -> assets/models/souleater.glb. Attacks: src/bosses2.js.
export default {
  id: 'souleater', name: 'The Soul Eater', title: 'The Hunger Between Worlds', tier: 'boss', boss: true, pool: 1, points: 2400,
  desc: 'A floating hooded spectre with glowing cyan eyes, trailing stolen souls.',
  hp: 3800, speed: 2.6, dmg: 3, radius: 2.4, mass: 480, barY: 7.8,
  style: 'keep', keepMin: 6.0, keepMax: 11.0, recover: 0.5, hover: 0, color: 0x4af8ff,
  phases: [0.66, 0.33], phaseSpeed: 1.12,
};
