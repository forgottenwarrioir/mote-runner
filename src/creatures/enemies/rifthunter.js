// Rift Hunter: Tier 3 dimensional attacker.
export default {
  id: 'rifthunter', name: 'Rift Hunter', tier: 3, role: 'Dimensional attacker',
  desc: 'A sleek hunter that opens small rifts to jump next to the player. The rifts burst with dimensional energy shortly after.',
  evo: 'Jumps more often, with bigger rift bursts.',
  hp: 5, speed: 2.8, dmg: 2, points: 28, radius: 0.55, mass: 1.1,
  reach: 0.95, windup: 0.4, strike: 0.12, lunge: 8, recover: 0.55, barY: 1.6, hop: 0.08,
  pool: 3, unlock: 12, weight: 12, ramp: 0.06,
  abilities: [{ id: 'teleport', cd: 5, first: 2.5, min: 4, max: 15, landMin: 2.2, landMax: 3.8, boom: 2.2, color: 0x9a3cff }],
  g: { hp: 0.11, dmg: 0.09, spd: 0.05, range: 0.04, aoe: 0.08, cd: 0.04 },
  visual: {
    look: 'A sleek four-legged hunter with a dark violet hide (0x3a2c5c) and darker purple legs and feet (0x18102a). Its body is a long capsule shape with a round head, pale eye whites and glowing purple pupils (0x9a3cff). Three glowing purple fin blades stand along its back, a glowing core glows on its side, and its cone tail ends in a glowing purple tip. A purple ground glow (0xa64cff, radius 1.7) appears once it evolves.',
    motion: 'It runs fast on four legs with a lively hop (0.08) and a swaying tail. It leans back and raises its front legs before a jump. Every 5 seconds, from 4 m to 15 m away, it opens a purple rift and vanishes, then reappears 2.2 m to 3.8 m from the player.',
    attacks: 'A close bite with a forward lunge. When it jumps, a violet shock ring (0x9a3cff) flashes at its old spot and at its new spot. Two purple warning circles (0x9a3cff) also appear: one where it left and one where it lands, 2.2 m across at level 1. Each fills for about half a second, then bursts with dimensional energy.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two more glowing back fins. Step 2 adds another pair of glowing fins. Step 3 adds two dark back spines. Step 4 adds a glowing purple ring around its waist. The purple glow gets 30% stronger per step, and the ground aura grows 14% per step up to step 12. The body does not grow in size. It jumps more often, and the rift bursts grow wider and hit harder.',
  },
};
