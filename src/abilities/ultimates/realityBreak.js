// Reality Break — ultimate (manual).
// Distorts reality around you with unstable waves and anomalies.

export default {
  id: 'realityBreak',
  name: 'Reality Break',
  icon: '✨',
  tier: 3,
  base: 3,
  max: Infinity,
  active: false,
  activation: 'manual',
  color: 0xb060ff,
  description: 'Ultimate. Distorts reality around you and sends out unstable energy waves that damage enemies in the area. Each level raises radius, damage and duration. Every eight levels add one more anomaly. Press Q, E or the Ultimate button to use it.',
  blurb: 'ULTIMATE. Distorts reality around you, unleashing unstable energy waves and spatial anomalies. Very long cooldown.',
  radius: (l) => 3 + 0.6 * (l - 1),
  dmg: (l) => 3 + l,
  duration: (l) => 3 + 0.4 * (l - 1),
  anomalies: (l) => 1 + Math.floor(l / 8),
  cooldown: (l) => Math.max(30, 100 - 0.8 * (l - 1)),
  detail(l) { return `Ultimate · ${this.radius(l).toFixed(1)} m · ${this.dmg(l).toFixed(1)} dmg · ${this.duration(l).toFixed(1)} s · ${this.anomalies(l)} anomaly${this.anomalies(l) > 1 ? 'ies' : ''} · cooldown ${this.cooldown(l).toFixed(0)}s`; },
  upgrade(l) { const a = this.anomalies(l + 1) > this.anomalies(l) ? ` · ${this.anomalies(l + 1)} anomalies` : ''; return `Radius ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m · dmg ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)} · duration ${this.duration(l).toFixed(1)} → ${this.duration(l + 1).toFixed(1)} s${a} · cooldown ${this.cooldown(l).toFixed(0)} → ${this.cooldown(l + 1).toFixed(0)}s`; },
  visual: {
    look: 'A violet distortion field around the player: a purple shock ring (0xb060ff) opening from 0.4 m to 1.9R, a dark violet rune circle (0x4a2a8a) reaching 0.9R, a big violet star flare (0xc0a0ff, 2 m to 8 m) and a two-arm arcane cast spiral (2 m). While it is open, magenta-violet embers (0xb060ff to 0x6a2a93) spawn all round the player and drift up and sideways. At level 1 the field has a 3 m radius and lasts 3 s.',
    motion: 'The cast plays with camera shake 0.3 and the "bossRoar" sound. For the whole duration, one ember appears every 50 ms between 30% and 100% of the radius and floats upward at 1.5 m/s with random sideways drift up to 3 m/s, so the area looks unstable. Enemies inside are damaged and knocked back every 0.5 s.',
    impact: 'There is no closing explosion: the purple ring, rune circle and drifting embers simply fade out with the duration. Damage pulses are shown by the enemy recoil, not by extra flashes.',
    levelUp: 'Each level adds +0.6 m radius, +1 damage and +0.4 s duration, and shortens the cooldown (100 s at level 1, -0.8 s per level, minimum 30 s). Every 8 levels adds one more listed anomaly. Visually the purple ring and rune circle cover a wider area, the drifting embers fill a larger circle and continue for longer, and the cast flare stays the same size.',
  },
};
