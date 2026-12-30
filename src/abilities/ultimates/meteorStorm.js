// Meteor Storm — ultimate (manual).
// Calls a barrage of meteors that leave burning craters.

export default {
  id: 'meteorStorm',
  name: 'Meteor Storm',
  icon: '☄️',
  tier: 3,
  base: 3,
  max: Infinity,
  active: false,
  activation: 'manual',
  color: 0xff6a1e,
  description: 'Ultimate. Calls a barrage of meteors down on a wide area. Each meteor explodes and leaves a burning crater for 60 seconds. Each level adds one meteor and raises damage, blast size and cooldown speed. Press Q, E or the Ultimate button to use it.',
  blurb: 'ULTIMATE. Calls down a barrage of meteors on a wide area, each leaving a burning crater. Very long cooldown.',
  count: (l) => 3 + l,
  radius: (l) => 2.6 + 0.3 * (l - 1),
  dmg: (l) => 3 + l,
  cooldown: (l) => Math.max(30, 100 - 0.8 * (l - 1)),
  detail(l) { return `Ultimate · ${this.count(l)} meteors · ${this.radius(l).toFixed(1)} m blast · ${this.dmg(l).toFixed(1)} dmg · crater 60s · cooldown ${this.cooldown(l).toFixed(0)}s`; },
  upgrade(l) { return `Meteors ${this.count(l)} → ${this.count(l + 1)} · blast ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m · dmg ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)} · cooldown ${this.cooldown(l).toFixed(0)} → ${this.cooldown(l + 1).toFixed(0)}s`; },
  visual: {
    look: 'A sky full of burning rocks, each identical in style to Meteor Strike: a tumbling charred icosahedron with orange-red emissive heat, an orange glow, an amber core glow, an orange comet tail with a cream core, and a spinning star flare (0xffd08a). Each target is marked by a bright orange rune circle (0xff6a1e) that draws inward from blast x 2.0 to blast x 1.05 over the warning time. At level 1, 4 meteors fall.',
    motion: 'The ultimate opens with the summoning sigil and fire column around the player (meteor cast pulse, 2 m) plus camera shake 0.4 and the "bossRoar" sound. Meteors launch one after another every 0.12 s at up to 3 + level different enemies (nearest first) and fall from 14 m at 30 m/s, tumbling with large white-to-red embers every 16 ms and dark smoke every 45 ms.',
    impact: 'Each meteor lands with the heavy meteor blast from Meteor Strike: warm spark burst, two bloom layers, star flare, shock rings, a rune circle, a rune-lit ground glow, 46k embers, 12k smoke billows, a ring of 9 flame tongues, an orange flash light (85k, 0.55 s), camera shake (0.3 + 0.07k) and the "fireboom" sound. A 60-second crater (blast x 0.82 m) with 9 hopping rim rocks, cracks, glowing specks and drifting embers and smoke stays behind.',
    levelUp: 'Each level adds one more meteor (3 + level, limited by the meteor pool of 10 and by the number of enemies in range), +0.3 m blast, +1 damage, and shortens the cooldown (100 s at level 1, -0.8 s per level, minimum 30 s). More meteors mean more warning circles, more falling rocks and more craters at once, and a bigger blast grows every impact bloom, ring, flame pillar, crater and light.',
  },
};
