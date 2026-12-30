// Iron Brute: Tier 2 heavy armoured attacker.
export default {
  id: 'ironbrute', name: 'Iron Brute', tier: 2, role: 'Heavy attacker',
  desc: 'A massive armoured brute. It charges at the player, slams the ground and sometimes braces behind its armour.',
  evo: 'Charges faster, slams wider, and its armour blocks more damage.',
  hp: 12, speed: 1.7, dmg: 2, points: 34, radius: 0.8, mass: 2.4,
  reach: 1.15, windup: 0.7, strike: 0.2, lunge: 5, recover: 0.85, barY: 2.5, hop: 0.05,
  growSize: 0.4, pool: 3, unlock: 8, weight: 14, ramp: 0.04,
  abilities: [
    { id: 'dash', cd: 6.5, first: 3.5, min: 3.5, max: 13, mult: 2.9, dur: 0.55, dmg: true },
    { id: 'shockwave', cd: 8, first: 5, range: 3.6, radius: 3.2, delay: 0.6, mult: 1, color: 0xffb060 },
    { id: 'shield', cd: 12, first: 7, time: 3, dr: 0.5, color: 0xffc080, below: 1 },
  ],
  g: { hp: 0.2, dmg: 0.09, spd: 0.04, aoe: 0.06, cd: 0.03, shield: 0.015 },
  visual: {
    look: 'A massive armoured brute in painted toon style. Its body is a wide steel-grey box (0x4a5260) with rivets and darker steel plates (0x2f3642) on the waist, shoulders and neck. A box helm holds a glowing orange visor slit (0xff5a10), with two dark horns on the sides. It has thick arms with box gauntlets and a heavy hammer in the right hand: a long dark shaft and a big box head with a glowing orange band. Its legs are thick plated boxes with dark boots. A warm orange ground glow (0xff8a3a, radius 2.4) appears once it evolves.',
    motion: 'It walks with slow, heavy steps and tiny hops (0.05). When it winds up it lifts its arms and hammer high over its head and leans back. On a strike it swings the hammer down hard. It leans far forward during a charge and moves in a fast straight line. It turns to face the player.',
    attacks: 'A hammer smash at close range. Each 6.5 seconds it can charge at the player with its body and deal damage on contact. Each 8 seconds it slams the ground, showing an orange warning circle (0xffb060) that fills for 0.6 seconds before it bursts in a 3.2 m radius. Each 12 seconds it braces behind armour: a pulsing orange bubble (0xffc080) covers it for 3 seconds and blocks half of all damage.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two steel spikes on the shoulders. Step 2 adds a glowing orange belt across the chest. Step 3 adds a tall dark spike on the helm. Step 4 adds a glowing plate on the right arm. Its body grows up to 20% larger over 10 steps. The armour bubble gets stronger, charges get faster and slams get wider. The orange glow gets 30% stronger per step, and the aura grows 14% per step up to step 12.',
  },
};
