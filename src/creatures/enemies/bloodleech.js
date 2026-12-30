// Blood Leech: Tier 2 life-stealing creature.
export default {
  id: 'bloodleech', name: 'Blood Leech', tier: 2, role: 'Life-stealing creature',
  desc: 'A parasite that lunges at the player in short bursts. Each bite heals it a little.',
  evo: 'Heals more from each bite, lunges faster and survives longer.',
  hp: 5, speed: 2.2, dmg: 1, points: 18, radius: 0.55, mass: 1.1,
  reach: 0.9, windup: 0.42, strike: 0.14, lunge: 6, recover: 0.6, barY: 1.3, hop: 0.06,
  leech: 0.5, pool: 3, unlock: 6, weight: 14, ramp: 0.04,
  abilities: [{ id: 'dash', cd: 4, first: 2.2, min: 3.5, mult: 2.2, dur: 0.35 }],
  g: { hp: 0.13, dmg: 0.09, spd: 0.06, heal: 0.05, cd: 0.03 },
  visual: {
    look: 'A bloated crimson parasite. Its body is three lumpy spheres of dark red flesh (0x7a2230) that make a fat oval shape. The round head faces forward and carries a ring-shaped dark mouth (0x2c0d14) lined with six glowing red cone teeth (0xff2040). Pale eyes hold glowing red pupils. Bright red veins run along the body, two short arms stick out at the sides, and a cone tail points back. A red-pink ground glow (0xff3a5a, radius 1.7) appears once it evolves.',
    motion: 'It waddles quickly with a small hop (0.06) and swinging arms. Before a bite it rears back and lifts its arms. Every 4 seconds it can dash at the player from 3.5 m away, stretching forward in a fast burst with a bigger hop (0.16).',
    attacks: 'A bite with a forward lunge. When the bite hits the player, the Leech heals a small amount of its own health (life steal). The heal has no extra particle effect, but its health bar rises. The dash deals no damage on its own.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds two dark horns on the head. Step 2 adds a glowing red bump on the back. Step 3 adds two dark spikes on the sides. Step 4 adds a glowing red ring around the mouth. The red glow gets 30% stronger per step, and the pink-red aura grows 14% per step up to step 12. The body does not grow in size. It heals more from each bite, dashes more often and has more health.',
  },
};
