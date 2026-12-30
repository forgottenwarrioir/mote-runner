// Gravity Well — automatic ability (hotbar slot 11).
// Pulls enemies together in an area and damages them in pulses.

export default {
  id: 'gravityWell',
  name: 'Gravity Well',
  icon: '🌌',
  tier: 2,
  base: 7,
  max: Infinity,
  active: true,
  slot: 11,
  activation: 'auto',
  color: 0x6a4c93,
  description: 'Automatic ability. Crushes an area with gravity, pulling enemies together and damaging them. Each level raises damage, radius, pull and duration, and shortens the cooldown. Every six levels add one more pulse.',
  blurb: 'Crushes an area with gravity, pulling enemies together and damaging them. Higher levels widen the well, strengthen the pull and add pulses.',
  radius: (l) => 3 + 0.5 * (l - 1),
  pull: (l) => 2 + 0.4 * (l - 1),
  dmg: (l) => 1 + 0.4 * l,
  duration: (l) => 2 + 0.3 * (l - 1),
  pulses: (l) => 1 + Math.floor(l / 6),
  cooldown: (l) => Math.max(2.0, 5.0 - 0.2 * (l - 1)),
  detail(l) { return `Automatic · ${this.radius(l).toFixed(1)} m well · pull ${this.pull(l).toFixed(1)} · dmg ${this.dmg(l).toFixed(1)} · ${this.pulses(l)} pulse${this.pulses(l) > 1 ? 's' : ''} · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) { const p = this.pulses(l + 1) > this.pulses(l) ? ` · ${this.pulses(l + 1)} pulses` : ''; return `Radius ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m · pull ${this.pull(l).toFixed(1)} → ${this.pull(l + 1).toFixed(1)} · dmg ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)}${p} · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`; },
  visual: {
    look: 'A heavy purple gravity well: a lavender shock ring (0xb0a8f0) and a dark violet rune circle (0x4a2a8a) mark the area, a dark purple bloom (0x8a6fb0 to 0x3a2e4a) opens at the centre, and violet embers (0xb0a8f0 to 0x4a2a8a) are dragged inward. At level 1 the well has a 3 m radius and lasts 2 s.',
    motion: 'At cast, 8 embers are pulled toward the centre. While the well is open, one ember is born every 50 ms at 30-100% of the radius and slides inward at 1.2 m/s while drifting up at 0.9 m/s: a slow, heavy vortex that looks like the air is being crushed into the middle. Enemies inside are pulled together and hit every 0.45 s.',
    impact: 'The cast gives camera shake 0.15 and the "cast" sound. There is no closing explosion; the ring, rune circle and inward embers fade out with the duration.',
    levelUp: 'Each level adds +0.4 damage, +0.5 m radius, +0.4 pull and +0.3 s duration, and cuts 0.2 s from the cooldown (minimum 2.0 s). Every 6 levels adds one more listed pulse. Visually the shock ring, rune circle and inward ember swirl cover a larger area and stay on the field longer; the colours and particle style stay the same.',
  },
};
