// Arcane Overload — automatic ability (hotbar slot 10).
// Builds arcane energy and erupts in periodic overloads.

export default {
  id: 'arcaneOverload',
  name: 'Arcane Overload',
  icon: '✨',
  tier: 3,
  base: 4,
  max: Infinity,
  active: true,
  slot: 10,
  activation: 'auto',
  color: 0xbfe6ff,
  description: 'Automatic ability. Arcane energy builds up and erupts after a set time. During the overload your abilities deal more damage, and an arcane burst hits nearby enemies. Each level raises the power boost, the overload time and burst damage, and shortens the time between overloads.',
  blurb: 'Energy builds up and periodically erupts, empowering your abilities with unstable magic. Higher levels amplify power, extend overloads and add arcane bursts.',
  powerAmp: (l) => 1 + 0.15 * l,
  duration: (l) => 3 + 0.4 * (l - 1),
  burstDmg: (l) => 2 + l,
  cooldown: (l) => Math.max(5.0, 15.0 - 0.3 * (l - 1)),
  detail(l) { return `Automatic · overload every ${this.cooldown(l).toFixed(0)}s · power ×${this.powerAmp(l).toFixed(2)} · ${this.duration(l).toFixed(1)} s · arcane burst ${this.burstDmg(l).toFixed(1)} dmg`; },
  upgrade(l) { return `Power ×${this.powerAmp(l).toFixed(2)} → ×${this.powerAmp(l + 1).toFixed(2)} · overload ${this.cooldown(l).toFixed(0)} → ${this.cooldown(l + 1).toFixed(0)} s · burst ${this.burstDmg(l).toFixed(1)} → ${this.burstDmg(l + 1).toFixed(1)} dmg`; },
  visual: {
    look: 'A violet arcane eruption on the player: a large violet star flare (0xc0a0ff, 2 m to 8 m), a violet bloom (0xc0a0ff to 0x4a2a8a) and a second pale blue bloom (0xbfe6ff to 0x6a8ee6) both opening to 6 m, a violet rune circle (0xc0a0ff, 0.5 m to 2.2 m), a blue-violet ground glow (0x6a8ee6) and a two-arm violet cast spiral (2 m, 0.72 s). While the overload is active, two pale blue motes circle the player at a 1.5 m radius.',
    motion: 'The burst is a single flash that hits everything within 5.5 m and knocks it back. For the overload time (3 s at level 1) the two motes rotate at 6 rad/s and rise as they fade, giving a steady aura around the player. The eruption repeats automatically when the energy bar fills again (every 15 s at level 1, 0.3 s less per level, minimum 5 s).',
    impact: 'The burst ends with the "cast" sound. There is no camera shake and no flash light on the burst; the bright violet flare and double bloom carry the moment.',
    levelUp: 'Each level raises the power boost (x(1 + 0.15 x level)), adds +0.4 s overload time and +1 burst damage. The visuals do not grow with level: the flare, blooms, rune circle, ground glow and orbiting motes look the same at every level. Higher levels only make the overload aura last longer and the eruption happen more often.',
  },
};
