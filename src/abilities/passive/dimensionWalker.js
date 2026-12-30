// Dimension Walker — passive ability.
// Leaves a damaging energy trail while you move.

export default {
  id: 'dimensionWalker',
  name: 'Dimension Walker',
  icon: '🌀',
  tier: 2,
  base: 6,
  max: Infinity,
  active: false,
  activation: 'passive',
  color: 0x9f7aea,
  description: 'Passive ability. When you move, you slip between dimensions and leave a damaging energy trail behind you. Each level raises trail damage, width, shift duration and your move speed.',
  blurb: 'While you move swiftly you slip between dimensions, leaving a damaging energy trail behind you. Higher levels extend the trail, its damage and your speed.',
  duration: (l) => 2 + 0.3 * (l - 1),
  trailDmg: (l) => 1 + 0.5 * l,
  trailWidth: (l) => 0.5 + 0.1 * l,
  speedMul: (l) => 1 + 0.08 * l,
  detail(l) { return `Passive · trail ${this.trailWidth(l).toFixed(2)} m · dmg ${this.trailDmg(l).toFixed(1)} · ${this.duration(l).toFixed(1)} s shift · move speed ×${this.speedMul(l).toFixed(2)}`; },
  upgrade(l) { return `Width ${this.trailWidth(l).toFixed(2)} → ${this.trailWidth(l + 1).toFixed(2)} m · dmg ${this.trailDmg(l).toFixed(1)} → ${this.trailDmg(l + 1).toFixed(1)} · shift ${this.duration(l).toFixed(1)} → ${this.duration(l + 1).toFixed(1)} s · speed ×${this.speedMul(l).toFixed(2)}`; },
  visual: {
    look: 'A violet slipstream trail on the ground under the running player: each step leaves a soft violet glow disc (0x9f7aea, alpha 0.5, radius equal to the trail width, 0.6 m at level 1) and a pale lavender shock ring (0xc0a0ff, alpha 0.4) that expands to 0.8 times that width. The discs fade over 0.9 s and the rings over 0.4 s, so a moving player draws a dotted violet path behind them.',
    motion: 'While the player moves faster than 1.5 m/s, a new glow disc and ring are placed every 0.12 s at the player position and grow from 0.1-0.2 m to their full width. Each placement also gives 0.18 s of invulnerability, so the player slips through hits while moving.',
    impact: 'Enemies touching the trail take damage. There is no sound, no flash light and no camera shake; the look is soft and low to the ground.',
    levelUp: 'Each level adds +0.1 m trail width, so every disc and ring is wider, plus +0.5 trail damage and +8% move speed (x(1 + 0.08 x level)). The faster you run, the farther apart the violet discs sit. The look and colours stay the same.',
  },
};
