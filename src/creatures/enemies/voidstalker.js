// Void Stalker: Tier 2 teleporting attacker.
export default {
  id: 'voidstalker', name: 'Void Stalker', tier: 2, role: 'Teleporting attacker',
  desc: 'A shadow creature that vanishes and reappears close to the player, then strikes at once.',
  evo: 'Teleports more often and farther, and hits harder.',
  hp: 4, speed: 2.4, dmg: 1, points: 20, radius: 0.5, mass: 1,
  reach: 0.9, windup: 0.4, strike: 0.12, lunge: 7, recover: 0.55, barY: 2.05, hop: 0.04,
  pool: 3, unlock: 5, weight: 14, ramp: 0.04,
  abilities: [{ id: 'teleport', cd: 5, first: 2.5, min: 3.5, max: 14, landMin: 2.2, landMax: 4, color: 0x9a5cff }],
  g: { hp: 0.11, dmg: 0.08, spd: 0.05, range: 0.04, cd: 0.04 },
  visual: {
    look: 'A tall, thin hooded shadow. A long dark violet cone cloak (0x2a2142) forms the body from the ground up, with a dark trim ring at the waist. The head is a dark sphere inside a pointed hood. Pale eye whites hold glowing violet pupils (0x8a3cff), and a bright violet core (0xd0a8ff) glows in the chest. Two cloak points stick out at the bottom, and thin arms end in dark cone claws. A purple ground glow (0x9b5cff, radius 1.8) appears once it evolves.',
    motion: 'It glides slowly towards the player with a slight sway and a small hop (0.04). Before a teleport it leans back and raises its arms. It vanishes and reappears in a burst of violet energy near the player, then turns and strikes.',
    attacks: 'A curved claw swipe at close range. Each 5 seconds, if the player is between 3.5 m and 14 m away, it teleports: a thin violet shock ring (0x9a5cff) flashes at its old spot and a second ring flashes where it lands, 2.2 m to 4 m from the player. A cast sound plays.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two dark hood spikes. Step 2 adds two glowing violet dots on the lower cloak. Step 3 adds three dark spines down the back of the cloak. The violet core glow gets 30% stronger per step, and the purple ground aura grows 14% per step up to step 12. The body does not grow in size. It hits harder, its reach grows slightly, and it teleports more often.',
  },
};
