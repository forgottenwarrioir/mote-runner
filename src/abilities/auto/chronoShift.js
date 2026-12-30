// Chrono Shift — automatic ability (hotbar slot 6).
// Slows enemies around a cluster when its cooldown is ready.

export default {
  id: 'chronoShift',
  name: 'Chrono Shift',
  icon: '⏱️',
  tier: 2,
  base: 7,
  max: Infinity,
  active: true,
  slot: 6,
  activation: 'auto',
  color: 0x8fd4ff,
  description: 'Automatic ability. Slows time around a cluster of enemies when the cooldown is ready, while you keep full speed. Each level widens the area, makes the slow stronger, lengthens the effect and shortens the cooldown.',
  blurb: 'Slows time around a cluster of enemies while you move freely. Higher levels widen the area, deepen the slow and lengthen the effect.',
  radius: (l) => 3 + 0.5 * (l - 1),
  slowMul: (l) => Math.max(0.1, 0.55 - 0.045 * (l - 1)),
  duration: (l) => 2 + 0.4 * (l - 1),
  cooldown: (l) => Math.max(2.0, 5.0 - 0.25 * (l - 1)),
  detail(l) { return `Automatic · ${this.radius(l).toFixed(1)} m radius · enemies move ${Math.round((1 - this.slowMul(l)) * 100)}% slower · ${this.duration(l).toFixed(1)} s · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) { return `Radius ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m · slow ${Math.round((1 - this.slowMul(l)) * 100)}% → ${Math.round((1 - this.slowMul(l + 1)) * 100)}% · duration ${this.duration(l).toFixed(1)} → ${this.duration(l + 1).toFixed(1)} s · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`; },
  visual: {
    look: 'A calm pale-blue time field: a shock ring (0x8fd4ff) and a deep blue rune circle (0x3a8ee6) spread on the ground, a soft ice-blue bloom (0xbfe6ff to 0x3a8ee6) opens at the centre, and pale blue embers drift slowly upward inside the area. The look is quiet and cold: no flashes, no bright sparks, and only a small 0.1 camera nudge.',
    motion: 'The shock ring opens from 0.4 m to 1.9R and turns slowly (0.6 rad/s) for the whole duration; the rune circle turns at 1.2 rad/s. From the start, one ember appears every 50 ms somewhere in the zone, rises at 0.6 m/s with a gentle float, and fades in 0.5 s. Enemies inside are slow (at level 1 they move at 55% of normal speed).',
    impact: 'The cast plays the "cast" sound and nudges the camera by 0.1. The zone has no hit flash; the slow is shown by the slowed enemies inside the pale ring.',
    levelUp: 'Each level adds +0.5 m radius, +4.5 percentage points of slow (up to 90% slower at high levels), +0.4 s duration, and cuts 0.25 s from the cooldown (minimum 2.0 s). Visually the ring, rune circle and bloom grow with the radius and the field stays on the ground longer; the ember look and colour do not change.',
  },
};
