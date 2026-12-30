// Thunder God — automatic ability (hotbar slot 7).
// Calls chaining lightning with forks when its cooldown is ready.

export default {
  id: 'thunderGod',
  name: 'Thunder God',
  icon: '⚡',
  tier: 2,
  base: 6,
  max: Infinity,
  active: true,
  slot: 7,
  activation: 'auto',
  color: 0xfff4d0,
  description: 'Automatic ability. Calls lightning on the nearest enemy when the cooldown is ready. The lightning chains to more enemies. Each level raises damage, chain reach and cooldown speed. Every two levels add one chain target. Every ten levels add one extra fork.',
  blurb: 'Calls lightning on the nearest enemy that chains to more foes as it grows. Higher levels add damage, chain targets, reach and extra electrical forks.',
  dmg: (l) => 1 + 0.6 * l,
  targets: (l) => 2 + Math.floor(l / 2),
  jump: (l) => 6 + 0.6 * (l - 1),
  branches: (l) => 1 + Math.floor(l / 10),
  cooldown: (l) => Math.max(1.5, 3.5 - 0.2 * (l - 1)),
  detail(l) { return `Automatic · Damage ${this.dmg(l).toFixed(1)} · chains to ${this.targets(l)} enemies · reach ${this.jump(l).toFixed(1)} m · ${this.branches(l)} fork${this.branches(l) > 1 ? 's' : ''} · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) { const t = this.targets(l + 1) > this.targets(l) ? ` · chains to ${this.targets(l + 1)}` : ''; const b = this.branches(l + 1) > this.branches(l) ? ` · ${this.branches(l + 1)} forks` : ''; return `Damage ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)}${t} · reach ${this.jump(l).toFixed(1)} → ${this.jump(l + 1).toFixed(1)} m${b} · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`; },
  visual: {
    look: 'A heavier version of Chain Lightning: thicker jagged ribbons with the same electric-blue glow (0x3f9cff) and white-hot core (0xd4eeff). Sky bolts start 10 m up at a random spot around the enemy and are 1.3x wider than the link bolts. The number of forks on each sky bolt is 1 + one per 10 levels. The first enemy also gets a white shock ring (1.5 m down to 0.3 m) and a blue rune circle (0x1a4cff, 0.3 m to 1.2 m, 0.4 s).',
    motion: 'Bolts strike one enemy after another along the chain (2 + one per 2 levels targets). A bolt links the player to the first enemy, then each next enemy gets a sky bolt and a direct link from the last enemy hit. The sky bolts last 0.25 + 0.01 x level seconds and the chain bolts 0.2 + 0.01 x level seconds, all flickering as they fade.',
    impact: 'Every hit pops a white star flare (1.6 m to 4.8 m), a white-to-blue bloom (0.5 m to 3.2 m) and a cyan flash light (intensity 66, 0.3 s). Camera shake is 0.14 with the "zap" sound.',
    levelUp: 'Each level adds +0.6 damage, +0.6 m reach and -0.2 s cooldown (minimum 1.5 s). Every 2 levels adds one more target (2 at level 1, 3 at level 3, 4 at level 5 and so on). Every 10 levels adds one more fork to every sky bolt. Visually all ribbons widen by 0.045 m per level, every extra target adds a full sky bolt, link bolt, flare, bloom and light, and the forks split into short side arcs, so high levels look like a branching storm.',
  },
};
