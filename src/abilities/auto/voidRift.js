// Void Rift — automatic ability (hotbar slot 5).
// Opens a pulling rift at a dense enemy cluster when its cooldown is ready.

export default {
  id: 'voidRift',
  name: 'Void Rift',
  icon: '🌀',
  tier: 2,
  base: 7,
  max: Infinity,
  active: true,
  slot: 5,
  activation: 'auto',
  color: 0x6a4c93,
  description: 'Automatic ability. Opens a void rift at a dense enemy cluster when the cooldown is ready. The rift pulls enemies toward its center and damages them. Each level raises damage, radius, pull strength and duration, and shortens the cooldown. Every eight levels add one more rift.',
  blurb: 'Opens a dimensional rift at a dense enemy cluster that pulls foes toward its center and damages them. Higher levels grow the rift, strengthen the pull and add more rifts.',
  dmg: (l) => 1 + 0.5 * l,
  radius: (l) => 2 + 0.4 * (l - 1),
  pull: (l) => 1.5 + 0.35 * (l - 1),
  duration: (l) => 1.5 + 0.3 * (l - 1),
  count: (l) => 1 + Math.floor(l / 8),
  cooldown: (l) => Math.max(1.5, 4.0 - 0.2 * (l - 1)),
  detail(l) { const c = this.count(l); return `Automatic · Damage ${this.dmg(l).toFixed(1)} · ${this.radius(l).toFixed(1)} m rift · pull ${this.pull(l).toFixed(1)} · ${c} rift${c > 1 ? 's' : ''} · ${this.duration(l).toFixed(1)} s · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) { const c = this.count(l + 1) > this.count(l) ? ` · +1 rift (${this.count(l + 1)})` : ''; return `Damage ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)} · radius ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m${c} · pull ${this.pull(l).toFixed(1)} → ${this.pull(l + 1).toFixed(1)} · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`; },
  visual: {
    look: 'A violet-blue rift on the ground: an expanding lavender shock ring (0xb0a8f0), a dark violet rune circle (0x4a2a8a) that turns slowly, a soft purple bloom (0x8a6fb0 to 0x3a2e4a) and a stream of violet embers (0xb0a8f0 to 0x4a2a8a) spiraling inward. The shock ring fades over the whole rift duration, so the zone keeps a visible border while it is open. At level 1 the rift has a 2 m radius and lasts 1.5 s.',
    motion: 'At cast, 4 embers spiral toward the centre. After that, one ember is born every 40 ms between 30% and 100% of the radius and is pulled inward at 1.4 m/s with a slight upward drift, shrinking to a point: a slow purple whirlpool. Extra rifts (at level 8 and beyond) appear in a loose circle 0.8-2.2 m around the first.',
    impact: 'Each rift deals a hit every 0.4 s to every enemy inside and drags them toward its centre. The cast gives a light camera shake (0.15) and the "cast" sound. There is no explosion at the end; the ring and embers simply fade with the duration.',
    levelUp: 'Each level adds +0.5 damage, +0.4 m radius, +0.35 pull strength and +0.3 s duration, and cuts 0.2 s from the cooldown (minimum 1.5 s). Every 8 levels adds one more rift (2 rifts at level 8, 3 at level 16 and so on). Visually the shock ring, rune circle and inward ember swirl cover a larger area and stay on the field longer.',
  },
};
