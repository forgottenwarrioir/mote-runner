// Thunder Ring — automatic ability (hotbar slot 4).
// Sends a shock ring out from the nearest enemy group when its cooldown is ready.

export default {
  id: 'ring',
  name: 'Thunder Ring',
  icon: '💥',
  tier: 2,
  base: 6.5,
  max: Infinity,
  active: true,
  slot: 4,
  activation: 'auto',
  color: 0xbfe6ff,
  description: 'Automatic ability. Sends a shock ring out from the nearest group of enemies when the cooldown is ready. The ring hits every enemy near the spot and pushes them back. Each level raises damage, ring radius and knockback, and shortens the cooldown.',
  blurb: 'Sends a shock ring out from the nearest group of enemies on its own. It hits every enemy around the spot and knocks them back. Higher levels grow the ring and the knockback.',
  dmg: (l) => 1 + l,
  radius: (l) => 3.2 + 0.4 * (l - 1),
  knock: (l) => 9 + 1.5 * (l - 1),
  cooldown: (l) => Math.max(2.0, 4.2 - 0.3 * (l - 1)),
  detail(l) { return `Automatic · Damage ${this.dmg(l)} · ${this.radius(l).toFixed(1)} m ring · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) { return `Damage ${this.dmg(l)} → ${this.dmg(l + 1)} · radius ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m · stronger knockback · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`; },
  visual: {
    look: 'A circular thunder shockwave: a bright cyan energy dome rises from the ground as an open cylinder (48 sides) with a streaky rising-light texture, brightest at its foot, blended additively and drawn on both sides. At level 1 the dome is 1.9 m tall with a 3.2 m radius. Inside it lie a white rune circle (0xfff4d0), a cyan ground glow (0x00f0ff) and two shock rings. Crackling lightning arcs (6 + one per 3 levels) jump from the centre out to the rim, and white-to-blue sparks are thrown outward along the ring.',
    motion: 'The dome grows from 18% to 102% of its radius with a quick ease-out, rises from 30% to 100% of its height and fades as its 0.6 s life ends. The rune circle spins slowly for 1.15 s, the shock rings expand in 0.46 s, and a vortex of sparks spirals up the inside of the dome for 0.35 s. The ground rings and the dome start at the same moment on the target cluster.',
    impact: 'At the centre a white star flare (0.6R to 2.6R) and a white-to-blue bloom (0.3R to 1.7R) open as the ring expands. A cyan flash light (intensity 74, 0.5 s) and camera shake 0.2 sell the hit, with the "nova" sound. Each arc is 0.26 + 0.02 x level m wide and lasts 0.26 s with one fork. The spark count is 34 + 3R (about 44 at level 1), thrown outward at a speed that scales with R/3.6.',
    levelUp: 'Each level adds +1 damage, +0.4 m radius and +1.5 knockback, and cuts 0.3 s from the cooldown (minimum 2.0 s). Visually the dome grows wider and taller (height = 1.9 + 0.3 x (R - 3.2) m), the rune circle, glow discs and shock rings scale with R, the spark count rises with R (+3 per metre), every 3 levels adds one more crackling arc around the rim, and each arc grows thicker by 0.02 m per level.',
  },
};
