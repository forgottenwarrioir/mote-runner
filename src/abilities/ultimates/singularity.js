// Singularity — ultimate (manual).
// Opens a black hole that pulls enemies in, then implodes.

export default {
  id: 'singularity',
  name: 'Singularity',
  icon: '●',
  tier: 3,
  base: 3,
  max: Infinity,
  active: false,
  activation: 'manual',
  color: 0x2a1a4a,
  description: 'Ultimate. Opens a miniature black hole that pulls enemies and projectiles inward, then implodes in a large explosion. Each level raises damage, size, pull and explosion radius, and shortens the cooldown. Every 30 levels add one more black hole. Press Q, E or the Ultimate button to use it.',
  blurb: 'ULTIMATE. Opens a miniature black hole that pulls enemies and projectiles inward, then implodes in a massive explosion. Very long cooldown.',
  radius: (l) => 2.5 + 0.5 * (l - 1),
  pull: (l) => 2 + 0.5 * (l - 1),
  explosion: (l) => 4 + 0.8 * (l - 1),
  dmg: (l) => 3 + l,
  duration: (l) => 2 + 0.3 * (l - 1),
  count: (l) => 1 + Math.floor(l / 30),
  cooldown: (l) => Math.max(25, 70 - 0.6 * (l - 1)),
  detail(l) { return `Ultimate · ${this.count(l)} black hole${this.count(l) > 1 ? 's' : ''} · ${this.radius(l).toFixed(1)} m · pull ${this.pull(l).toFixed(1)} · ${this.explosion(l).toFixed(1)} m blast · ${this.dmg(l).toFixed(1)} dmg · ${this.duration(l).toFixed(1)} s · cooldown ${this.cooldown(l).toFixed(0)}s`; },
  upgrade(l) { const c = this.count(l + 1) > this.count(l) ? ` · ${this.count(l + 1)} holes` : ''; return `Radius ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m${c} · pull ${this.pull(l).toFixed(1)} → ${this.pull(l + 1).toFixed(1)} · blast ${this.explosion(l).toFixed(1)} → ${this.explosion(l + 1).toFixed(1)} m · dmg ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)} · cooldown ${this.cooldown(l).toFixed(0)} → ${this.cooldown(l + 1).toFixed(0)}s`; },
  visual: {
    look: 'A miniature black hole: a deep indigo rune circle (0x2a1a4a) that reaches twice the hole radius, an indigo ground glow (0x4a2a8a), a dark purple bloom (0x6a4c93 to 0x2a1a4a) and a steady swirl of dark violet embers (0x6a4c93 to 0x2a1a4a) pulled toward the centre. The hole sits 2-3.5 m from the player; at level 30 and above a second hole opens on the other side. At level 1 the hole has a 2.5 m radius and lasts 2 s.',
    motion: 'An opening cast spiral of void sparks rises around the player (2 m, 0.72 s) with a strong camera shake (0.4) and the "bossRoar" sound. While the hole is open, one ember is born every 40 ms at 30-100% of the radius and falls inward at 1.5 m/s with a slight lift, shrinking away. Enemies inside are pulled in and hit every 0.4 s.',
    impact: 'When the hole closes it implodes with the void palette in the shape of a fire blast: lavender sparks (0xb0a8f0 to 0x6a4c93), purple bloom layers (0x8a6fb0 to 0x3a2e4a), a violet star flare (0x9f7aea), indigo shock rings, a dark violet rune circle (0x4a2a8a), a violet ground glow, 32k embers, 8k dark smoke billows, a violet flash light (62k, 0.42 s), camera shake (0.14 + 0.07k) and the "fireboom" sound. The blast radius is the explosion stat (4 m at level 1) with double damage and a strong 14 knockback.',
    levelUp: 'Each level adds +0.5 m hole radius, +0.5 pull, +0.8 m explosion radius, +1 damage and +0.3 s duration, and shortens the cooldown (70 s at level 1, -0.6 s per level, minimum 25 s). Every 30 levels adds one more black hole. Visually the swirl covers a wider area and lasts longer, and the closing implosion grows in bloom size, ring radius, ember and smoke counts and flash light as the explosion radius grows.',
  },
};
