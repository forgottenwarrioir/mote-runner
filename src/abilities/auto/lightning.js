// Chain Lightning — automatic ability (hotbar slot 3).
// Calls a bolt that jumps from enemy to enemy when its cooldown is ready.

export default {
  id: 'lightning',
  name: 'Chain Lightning',
  icon: '⚡',
  tier: 2,
  base: 6,
  max: Infinity,
  active: true,
  slot: 3,
  activation: 'auto',
  color: 0xaee8ff,
  description: 'Automatic ability. Calls a lightning bolt down on the nearest enemy when the cooldown is ready. The bolt jumps from enemy to enemy. Each level raises damage and chain reach. Every two levels let the bolt hit one more enemy. The cooldown gets shorter with each level.',
  blurb: 'Calls a bolt down on the nearest enemy on its own. The bolt jumps from one enemy to the next. Higher levels hit more enemies and reach farther.',
  dmg: (l) => 1 + l,
  targets: (l) => 1 + Math.ceil(l / 2),
  jump: (l) => 5.5 + 0.5 * (l - 1),
  cooldown: (l) => Math.max(1.5, 3.2 - 0.25 * (l - 1)),
  detail(l) { return `Automatic · Damage ${this.dmg(l)} · jumps to ${this.targets(l)} enemies · chain reach ${this.jump(l).toFixed(1)} m · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) {
    const t = this.targets(l + 1) > this.targets(l) ? ` · jumps to ${this.targets(l + 1)} enemies` : '';
    return `Damage ${this.dmg(l)} → ${this.dmg(l + 1)}${t} · chain reach ${this.jump(l).toFixed(1)} → ${this.jump(l + 1).toFixed(1)} m · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`;
  },
  visual: {
    look: 'A jagged lightning bolt drawn as a glowing ribbon: 33 zigzag points (5 levels of roughness) with a wide electric-blue glow strip (0x3f9cff) wrapped around a thin white-blue hot core (0xd4eeff, 26% of the width). The strip is thicker in the middle and fades at the tips. Every bolt flickers as it dies. A sky bolt starts at a random spot about 2.2 m around the enemy, 11.5 m up, and strikes down to 1.0 m above the enemy, with 2 forks. A second, thinner bolt links the player (or the previous enemy) to the target, and chained links add one-fork bolts between enemies.',
    motion: 'On the first target, a small static storm crawls for 0.35 s: short zigzag arcs circle a ring that tightens from 1.7 m, with white-to-blue sparks, while a white shock ring shrinks from 2.3 m to 0.3 m. The chain then jumps from enemy to enemy in order of distance. Each sky bolt lasts 0.24 + 0.01 x level seconds and each chain bolt 0.2 + 0.01 x level seconds, all flickering with a 90 rad/s shimmer as they fade.',
    impact: 'Every enemy hit flashes a white star flare (1.6 m to 4.8 m), a white-to-blue bloom (0.5 m to 3.2 m), a cyan ground glow (0x00f0ff, 0.2 m to 1.5 m) and shock ring, a cyan flash light (intensity 64, 0.3 s), and throws 11 white-to-deep-blue embers (0xfff4d0 to 0x1a4cff). Camera shake is 0.12 and the sound is "zap".',
    levelUp: 'Each level adds +1 damage, +0.5 m chain reach and a shorter cooldown (-0.25 s, minimum 1.5 s). Every 2 levels adds one more enemy to the chain: level 1 hits 2 enemies, level 3 hits 3, level 5 hits 4 and so on. Visually, every level widens all bolt ribbons by 0.045 m (x1.25 on the sky bolts) and adds 0.01 s to each bolt flash. Each extra chain target adds another sky bolt, another chain bolt, and another impact flare, bloom, ring, light and ember burst, so higher levels build a thicker, brighter web of bolts across the whole group.',
  },
};
