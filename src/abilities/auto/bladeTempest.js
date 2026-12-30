// Blade Tempest — automatic ability (hotbar slot 13).
// Summons orbiting energy blades that fly at nearby enemies.

export default {
  id: 'bladeTempest',
  name: 'Blade Tempest',
  icon: '🌪️',
  tier: 2,
  base: 7,
  max: Infinity,
  active: true,
  slot: 13,
  activation: 'auto',
  color: 0x00f0ff,
  description: 'Automatic ability. Summons floating energy blades that orbit you, then fly at nearby enemies when the cooldown is ready. Each level adds one blade and raises damage, orbit radius and range. The cooldown gets shorter with each level.',
  blurb: 'Summons floating energy blades that orbit you, then launch at nearby enemies. Higher levels add blades, damage, orbit radius and targeting range.',
  count: (l) => 3 + l,
  dmg: (l) => 1 + 0.4 * l,
  orbitRadius: (l) => 2 + 0.1 * l,
  range: (l) => 6 + 0.5 * l,
  cooldown: (l) => Math.max(1.0, 3.0 - 0.1 * (l - 1)),
  detail(l) { return `Automatic · ${this.count(l)} blades · dmg ${this.dmg(l).toFixed(1)} · orbit ${this.orbitRadius(l).toFixed(1)} m · range ${this.range(l).toFixed(1)} m · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) { return `Blades ${this.count(l)} → ${this.count(l + 1)} · dmg ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)} · orbit ${this.orbitRadius(l).toFixed(1)} → ${this.orbitRadius(l + 1).toFixed(1)} m · range ${this.range(l).toFixed(1)} → ${this.range(l + 1).toFixed(1)} m`; },
  visual: {
    look: 'A fan of thin glowing cyan blades (0.06 x 0.9 x 0.06 m boxes, additive 0x00f0ff, opacity 0.8). At level 1 there are 4 blades, fired in a cone of +-0.8 rad toward the target. They fly flat at 0.5 m height, orientated along their travel direction, and pulse in size (0.6 to 1.0) at 20 rad/s, so they shimmer like spinning energy shards. Each blade starts in a small violet bloom (0xc0a0ff to 0x4a2a8a) with 3 violet embers; the player gets an arcane spiral pulse (1 m), a lavender rune circle (0xc0a0ff, 0.3 m to 1.3 m) and a violet star flare (1.5 m to 6 m).',
    motion: 'The blades spread evenly across the cone and fly straight for 1.2 s at 7 + 0.3 x level m/s, reaching about 8-10 m. The first enemy on a blade path is hit once; the blade then keeps flying and fading without hitting again. Blades leave no trail behind them.',
    impact: 'The cast gives camera shake 0.14 and the "cast" sound. Hits are shown by the enemy recoil and damage; there is no explosion per blade.',
    levelUp: 'Each level adds one more blade (3 + level: 4 at level 1, 5 at level 2 and so on, up to the pool of 24), +0.4 damage and +0.3 m/s blade speed per level, and shortens the cooldown (3.0 s at level 1, -0.1 s per level, minimum 1.0 s). The range stat (6 + 0.5 x level) sets the targeting range. Visually each level fills the fan with one more shimmering cyan blade, more opening blooms and embers, and makes the blades travel a little faster.',
  },
};
