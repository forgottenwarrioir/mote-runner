// Night Terror: Tier 4 ambush creature.
export default {
  id: 'nightterror', name: 'Night Terror', tier: 4, role: 'Ambush creature',
  desc: 'A lanky masked stalker. It dashes in sudden bursts, blinks closer when the player looks away and fades into shadow.',
  evo: 'Faster ambushes, stronger hits and longer invisibility.',
  hp: 8, speed: 3.6, dmg: 2, points: 44, radius: 0.55, mass: 1,
  reach: 0.95, windup: 0.36, strike: 0.12, lunge: 10, recover: 0.5, barY: 2.25, hop: 0.1,
  pool: 3, unlock: 20, weight: 8, ramp: 0.08,
  abilities: [
    { id: 'dash', cd: 4, first: 2, min: 3.5, mult: 2.3, dur: 0.32, dmg: true },
    { id: 'teleport', cd: 7, first: 4.5, min: 4.5, max: 15, landMin: 2.2, landMax: 4, color: 0x8a2cff },
    { id: 'invis', cd: 8.5, first: 6, time: 2.5 },
  ],
  g: { hp: 0.13, dmg: 0.09, spd: 0.09, range: 0.04, cd: 0.03 },
  visual: {
    look: 'A tall, lanky stalker with a near-black body (0x15121e) and darker limbs. A pale ivory mask (0xe8e4dc) covers its face, with pale eyes and glowing red-pink pupils (0xff2a3a). Dark cone spines stand on its back. Its long thin arms end in dark claws, and its long legs have flat dark feet. A dark crest spike sits on top of the head. A violet ground glow (0x8a2cff, radius 1.8) appears once it evolves.',
    motion: 'It runs very fast with a long stride and a strong hop (0.1). It leans back and raises its long arms before a lunge or a dash. It can turn itself invisible: its body fades to about 22% opacity and shimmers quickly in place, so only a faint outline remains. When its invisibility ends, it turns solid again.',
    attacks: 'A quick slash with a lunge at close range. Each 4 seconds it dashes and deals damage on contact. Each 7 seconds, from 4.5 m to 15 m away, it teleports: a violet shock ring (0x8a2cff) flashes where it left and where it lands near the player. Each 8.5 seconds, if the player is within 15 m, it fades into shadow for 2.5 seconds with a small violet shock ring (0x8a2cff) at the start.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two dark spikes on the head. Step 2 adds two dark spikes on the upper back. Step 3 adds two dark shoulder spikes. Step 4 adds two glowing red dots on the torso. The red eye glow gets 30% stronger per step, and the violet ground aura grows 14% per step up to step 12. The body does not grow in size. It moves faster, hits harder and stays invisible for longer.',
  },
};
