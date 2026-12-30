// Flame Imp: Tier 1 explosive attacker.
export default {
  id: 'flameimp', name: 'Flame Imp', tier: 1, role: 'Explosive attacker',
  desc: 'A fiery imp that rushes at the player and bursts into flames when it gets close.',
  evo: 'Runs faster and its explosion grows larger and stronger.',
  hp: 4, speed: 3.2, dmg: 2, points: 14, kind: 'exploder', radius: 0.45, mass: 1,
  reach: 0, windup: 0.5, strike: 0, lunge: 0, recover: 0.5, barY: 1.65, hop: 0.12,
  explodeR: 2.7,
  // Short fire burst around itself when close.
  abilities: [{ id: 'shockwave', cd: 5, first: 1.0, range: 3.2, radius: 1.9, delay: 0.5, mult: 1, color: 0xff7a2a }],
  pool: 6, unlock: 4, weight: 16, ramp: 0.01,
  g: { hp: 0.12, dmg: 0.08, spd: 0.07, aoe: 0.09, cd: 0.02 },
  visual: {
    look: 'A small red-orange imp in painted toon style. The body is a glowing red sphere (0xb83a22) with a round head. Two dark horns curl up from the head, and a bright fire tuft (0xffc24a, glow 0xff6a10) burns on top. Pale eyes hold glowing yellow pupils (0xffd020). Dark ember dots sit on the body. A dark tail ends in a glowing flame tip. It has short arms and legs. A warm orange ground glow (0xff7a2a, radius 1.5) appears once it evolves.',
    motion: 'It runs fast at the player with strong hops (0.12) and flailing arms. When it gets close it stops, shivers and puffs up in place for 0.5 seconds while the red "!" warning shows. Then it explodes and is removed from the field.',
    attacks: 'A suicide burst. A red-orange warning circle (0xff8a2a) at its feet flashes almost at once, a larger orange shock ring (0xffb040) spreads outward over 0.45 seconds, and a boom sound plays. The blast covers 2.7 m at level 1 and hits the player if they are inside.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two glowing fire horns. Step 2 adds a fire spine on the back. Step 3 adds two more fire spines on the sides. Step 4 adds a glowing orb above the head. The explosion radius grows every wave, it runs faster and hits harder. The fire and eye glows get 30% stronger per step, and the orange aura grows 14% per step up to step 12. The body does not grow in size.',
  },
};
