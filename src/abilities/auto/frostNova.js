// Frost Nova — automatic ability (hotbar slot 9).
// Releases freezing waves around you when its cooldown is ready.

export default {
  id: 'frostNova',
  name: 'Frost Nova',
  icon: '❄️',
  tier: 1,
  base: 8,
  max: Infinity,
  active: true,
  slot: 9,
  activation: 'auto',
  color: 0x8fd4ff,
  description: 'Automatic ability. Releases a freezing wave around you when the cooldown is ready. The wave damages and freezes nearby enemies. Each level raises damage, radius and freeze time, and shortens the cooldown. Every ten levels add one more wave.',
  blurb: 'Releases an expanding wave of freezing energy that damages and freezes nearby enemies. Higher levels grow the radius, deepen the freeze and add more waves.',
  radius: (l) => 3 + 0.5 * (l - 1),
  freezeDuration: (l) => 1 + 0.2 * (l - 1),
  dmg: (l) => 1 + 0.5 * l,
  waves: (l) => 1 + Math.floor(l / 10),
  cooldown: (l) => Math.max(2.0, 5.0 - 0.25 * (l - 1)),
  detail(l) { return `Automatic · ${this.radius(l).toFixed(1)} m nova · damage ${this.dmg(l).toFixed(1)} · freeze ${this.freezeDuration(l).toFixed(1)} s · ${this.waves(l)} wave${this.waves(l) > 1 ? 's' : ''} · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) { const w = this.waves(l + 1) > this.waves(l) ? ` · ${this.waves(l + 1)} waves` : ''; return `Radius ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m · dmg ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)} · freeze ${this.freezeDuration(l).toFixed(1)} → ${this.freezeDuration(l + 1).toFixed(1)} s${w} · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`; },
  visual: {
    look: 'An icy ring of frost: a pale blue shock ring (0x8fd4ff), a deep blue rune circle (0x3a8ee6) and an ice-blue bloom (0xbfe6ff to 0x3a8ee6) open on the ground, while a band of frost motes (0xbfe6ff to 0x3a8ee6) rises and expands outward from the centre. At the start 10 frost shards (white to deep blue, 0xeefaff to 0x2a6cff) burst out from 0.8 m height. At level 1 the nova has a 3 m radius and freezes for 1 s.',
    motion: 'The frost wave grows at 4 m/s from the centre to its full radius and lives for radius/4 seconds, so the ring of rising motes visibly travels outward and hits enemies as it passes them. One mote appears every 30 ms at 70% of the current wave radius and floats up 1.2 m/s. Extra waves (level 10 and beyond) start 0.35 s after the first and repeat the rings, rune circle and bloom.',
    impact: 'Frozen enemies stop moving (slow multiplier 0) for the freeze time. The cast gives camera shake 0.16 and the "nova" sound.',
    levelUp: 'Each level adds +0.5 damage, +0.5 m radius and +0.2 s freeze, and shortens the cooldown (5.0 s at level 1, -0.25 s per level, minimum 2.0 s). Every 10 levels adds one more wave. Visually the shock rings, rune circle and bloom get larger with the radius (bloom = 3 + 0.3 x level), the rising ring of motes covers a wider circle, and each extra wave repeats the whole icy bloom 0.35 s later.',
  },
};
