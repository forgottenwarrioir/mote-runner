// Stoneback: Tier 1 heavy tank creature with a ground slam.
export default {
  id: 'stoneback', name: 'Stoneback', tier: 1, role: 'Heavy tank',
  desc: 'A large creature covered in rock armour. It walks slowly but hits hard and takes many hits to stop.',
  evo: 'Grows larger and more armoured, with harder slams.',
  hp: 10, speed: 1.15, dmg: 2, points: 22, radius: 0.85, mass: 2.6,
  reach: 1.2, windup: 0.7, strike: 0.2, lunge: 4, recover: 0.9, barY: 2.6, hop: 0.05,
  armor: 0.22, growSize: 0.7, pool: 3, unlock: 3, weight: 14, ramp: 0.01,
  abilities: [{ id: 'shockwave', cd: 6, first: 3.5, range: 3.4, radius: 2.6, delay: 0.6, mult: 1, color: 0xd9b070 }],
  g: { hp: 0.22, dmg: 0.09, spd: 0.015, aoe: 0.06, armor: 0.02 },
  visual: {
    look: 'A big, slow tank with a round greenish-grey hide (0x6f7a63) and a mound of grey rock on its back (rock texture, 0x8d8f94 and 0x64666c). Boulder shapes made from dodecahedrons sit on the back and shoulders. A small head with pale eyes and glowing amber pupils (0xffa030) sticks out from the front, with a dark rock jaw. Its arms end in big stone fists, and its thick legs have flat dark rock feet. A pale sand ground glow (0xd9c9a0, radius 2.2) appears once it evolves.',
    motion: 'It walks with heavy, slow steps and a tiny hop (0.05). Its stone fists hang low and sway. On a windup it raises both arms high over its head and leans back, with a red "!" warning above; on the strike it slams forward and down. It turns slowly to face the player.',
    attacks: 'A heavy fist slam at close range. Each 6 seconds it can slam the ground: a red-orange warning circle with a filling centre (color 0xd9b070) appears around it for 0.6 seconds, then the circle flashes full and hits everyone inside for its damage. The slam covers a 2.6 m radius at level 1.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two rock spikes on its back. Step 2 adds a dark rock plate on its belly. Step 3 adds a tall rock spike in the middle of the back. Step 4 adds two rock shards on the shoulders. Its body grows up to 35% larger over 10 steps. Slam radius grows every wave, and its base armour (22%) gets stronger. The amber eye glow gets 30% stronger per step, and the sand aura grows 14% per step up to step 12.',
  },
};
