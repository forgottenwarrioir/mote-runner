// Dragon's Wrath — ultimate (manual).
// Summons a spectral dragon that sweeps the field in flame waves.

export default {
  id: 'dragonsWrath',
  name: "Dragon's Wrath",
  icon: '🐉',
  tier: 3,
  base: 3,
  max: Infinity,
  active: false,
  activation: 'manual',
  color: 0xff8a2a,
  description: 'Ultimate. Summons a spectral dragon that sweeps the battlefield in waves of flame. Each level makes the dragon bigger and raises damage and range. Every eight levels add one more flame wave. Press Q, E or the Ultimate button to use it.',
  blurb: 'ULTIMATE. Summons a spectral dragon that sweeps the battlefield in waves of flame. Very long cooldown.',
  size: (l) => 1 + 0.2 * l,
  flameDmg: (l) => 3 + l,
  range: (l) => 12 + l,
  waves: (l) => 1 + Math.floor(l / 8),
  cooldown: (l) => Math.max(30, 100 - 0.8 * (l - 1)),
  detail(l) { return `Ultimate · dragon ×${this.size(l).toFixed(1)} · ${this.waves(l)} flame wave${this.waves(l) > 1 ? 's' : ''} · ${this.range(l).toFixed(1)} m · ${this.flameDmg(l).toFixed(1)} dmg · cooldown ${this.cooldown(l).toFixed(0)}s`; },
  upgrade(l) { const w = this.waves(l + 1) > this.waves(l) ? ` · ${this.waves(l + 1)} waves` : ''; return `Size ×${this.size(l).toFixed(1)} → ×${this.size(l + 1).toFixed(1)} · dmg ${this.flameDmg(l).toFixed(1)} → ${this.flameDmg(l + 1).toFixed(1)} · range ${this.range(l).toFixed(1)} → ${this.range(l + 1).toFixed(1)} m${w} · cooldown ${this.cooldown(l).toFixed(0)} → ${this.cooldown(l + 1).toFixed(0)}s`; },
  visual: {
    look: 'Fire waves roll forward from the player in the facing direction. Each wave is a wide rolling fire front (radius 1.6 + 0.3 x size, about 1.96 m at level 1) made of dense flame embers (0xfff4d0 to 0xff3a0c) pushing outward and forward, plus repeated orange shock rings (0xff8a2a) on the ground that chase the wave. There is no dragon model: the dragon is suggested by the fire trail. The cast shows a 2 m flame vortex, an orange rune circle (0xff8a2a), a big golden star flare (0xffc070, 2 m to 8 m) and a small fire burst 2 m ahead at the start point.',
    motion: 'Waves start 2 m in front of the player and travel at 9 m/s along the facing direction for range/8 seconds (range = 12 + level, so 1.6 s at level 1). Extra waves (level 8 and beyond) follow 0.4 s apart. Along the path a wave sheds flame embers every 25 ms and spawns a fresh orange ground ring each frame it updates, so it reads as a rushing fire front.',
    impact: 'Enemies touched by the wave take flame damage and are knocked back. The cast gives camera shake 0.4 and the "bossRoar" sound.',
    levelUp: 'Each level adds +0.2 size (wider fire front), +1 flame damage and +1 m range (the wave travels farther), and shortens the cooldown (100 s at level 1, -0.8 s per level, minimum 30 s). Every 8 levels adds one more flame wave, so higher levels sweep the field with several fire fronts one after another.',
  },
};
