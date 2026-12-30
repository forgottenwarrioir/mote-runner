// Boss 7: The Celestial Judge. Appears on wave 70, then returns in the endless boss rotation.
// Model: tools/blender/celestial.py -> assets/models/celestial.glb. Attacks: src/bosses2.js.
export default {
  id: 'celestial', name: 'The Celestial Judge', title: 'Herald of the Last Light', tier: 'boss', boss: true, pool: 1, points: 1350,
  desc: 'A floating silver-armoured warrior with wings of light and a radiant halo.',
  hp: 1700, speed: 2.8, dmg: 2, radius: 2.4, mass: 480, barY: 8.0,
  style: 'keep', keepMin: 7.0, keepMax: 11.0, recover: 0.5, hover: 0, color: 0xffe08a,
  phases: [0.66, 0.33], phaseSpeed: 1.12,
};
