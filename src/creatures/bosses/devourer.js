// Boss 1: The Devourer. Appears on wave 10, then returns in the endless boss rotation.
export default {
  id: 'devourer', name: 'The Devourer', tier: 'boss', boss: true, pool: 1, points: 300,
  desc: 'A gigantic mutated creature with a massive mouth and glowing red energy running through its body.',
  hp: 110, speed: 2.4, dmg: 2, radius: 2.2, mass: 400, barY: 5.5,
  style: 'chase', meleeGap: 4.0, recover: 0.5, hover: 0, color: 0xff3a2a,
  phases: [0.66, 0.33], phaseSpeed: 1.18,   // phase 2 at 66% health, enraged phase 3 at 33%
  title: 'The Ravenous Deep',
  visual: {
    look: 'A towering mound of dark red flesh (0x4a1e26) with darker lumps (0x2a1018) on the back and darker limbs (0x120608). The front is one huge round mouth: a thick dark ring around a black opening, lined with twelve bone-white cone teeth (0xe8dcc0) and six glowing red inner teeth (0xff1a10). Two small pale eyes with glowing red pupils sit above the mouth. Bright red glowing veins (0xff6a5a, glow 0xff1a10) run across the chest, arms and back. Thick arms end in lumpy fists with bone claws, and short stubby legs hold it up. Dark spines line the back. A large red-orange ground glow (0xff3a2a, radius 5.5) is always on under it.',
    motion: 'It is huge and heavy. It walks straight at the player and leans its mass from side to side. On a wind-up it pulls back and shakes with a red "!" warning. On an attack it lunges forward. When it uses its charge it lowers its head and barrels in a straight line, smashing through houses, trees and rocks. When it meets the field it lands from the sky over 2 seconds in a burst of red shock rings and cannot be hurt while it lands.',
    attacks: 'Bite: a wide close hit in front of the mouth with a swipe sound. Slam: a red warning circle (0xff3b2a) fills under it for 0.85 seconds, then a red shock ring (0xff5a3a) bursts out and hits. Charge: it roars, then runs at 4.6 times its speed for about a second and hits once on contact. Ring: it roars, then a red shock ring (0xff5a3a, 8.5 m at base size) expands from its body and hits anyone it reaches. Summon: a purple shock ring (0x9b6cff) puffs out and it calls Shadowlings (2 at first, more at higher cycles) around it, up to six at once.',
    levelUp: 'It comes back every 10 waves in the boss cycle and gets stronger each cycle: more health (110 at cycle 1), more damage, a wider area (up to 2.2 times), faster attacks and extra summoned Shadowlings every two cycles. Its body also gets bigger (up to 1.5 times its start scale over 14 cycles). Evolution steps add parts: step 1 adds two glowing red back spikes, step 2 adds a red glowing ring around its waist, step 3 adds a tall dark spine on the back, step 4 adds a glowing red lump on the back and two red side spikes. Its red glow gets 30% stronger per step, and its ground aura grows with every step.',
  },
};
