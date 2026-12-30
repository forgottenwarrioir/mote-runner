// Boss 12: The Nightmare King. Appears on wave 120, then returns in the endless boss rotation.
// Model: tools/blender/nightmare.py -> assets/models/nightmare.glb. Attacks: src/bosses2.js.
export default {
  id: 'nightmare', name: 'The Nightmare King', title: 'Lord of the Waking Dark', tier: 'boss', boss: true, pool: 1, points: 2100,
  desc: 'A tall, thin, long-armed horror with glowing purple eyes and a body of smoke.',
  hp: 3100, speed: 3.0, dmg: 3, radius: 2.4, mass: 480, barY: 8.2,
  style: 'keep', keepMin: 5.0, keepMax: 10.0, recover: 0.5, hover: 0, color: 0xa040ff,
  phases: [0.66, 0.33], phaseSpeed: 1.12,
};
