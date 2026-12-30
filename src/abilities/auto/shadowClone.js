// Shadow Clone — automatic ability (hotbar slot 8).
// Summons orbiting clones that copy your attacks.

export default {
  id: 'shadowClone',
  name: 'Shadow Clone',
  icon: '🌫️',
  tier: 2,
  base: 7,
  max: Infinity,
  active: true,
  slot: 8,
  activation: 'auto',
  color: 0x5a4a6a,
  description: 'Automatic ability. Summons shadow clones that orbit you and copy your attacks. Each level raises clone damage and attack speed, and shortens the cooldown. Every three levels add one more clone.',
  blurb: 'Summons shadow duplicates that orbit you and mirror your attacks. Higher levels add clones, raise their damage and improve their attack rate.',
  count: (l) => 1 + Math.floor(l / 3),
  dmg: (l) => 1 + 0.4 * l,
  cooldown: (l) => Math.max(0.8, 2.0 - 0.1 * (l - 1)),
  detail(l) { return `Automatic · ${this.count(l)} shadow clone${this.count(l) > 1 ? 's' : ''} · damage ${this.dmg(l).toFixed(1)} · mirror your attacks · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) { const c = this.count(l + 1) > this.count(l) ? ` · +1 clone (${this.count(l + 1)})` : ''; return `Clones ${this.count(l)}${c} · damage ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)} · faster attacks · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`; },
  visual: {
    look: 'Shadow clones are small dark violet cubes (0.3 m, colour 0x3a2e4a, metal shine 0.5, faint violet glow 0x2a1a4a) each wrapped in a soft violet glow sprite (1.4 m). They float at chest height and line up evenly around the player at a 2.5 m radius. At level 1 one clone orbits; at level 3 a second joins, at level 6 a third, and so on up to 16 clones in the mesh pool.',
    motion: 'The clones circle the player together at 2.2 rad/s, tilting to face along the orbit, with a gentle scale pulse (0.9-1.0). Each clone sheds a faint violet ember (0xc0a0ff to 0x4a2a8a) now and then that drifts toward the player. Clones deal contact damage and knock enemies back when they touch them.',
    impact: 'There is no cast flash, screen shake or sound: the clones are a permanent quiet effect that stays on once learned. The only hit feedback is the enemy knockback and the small violet embers.',
    levelUp: 'There is no size or colour change. Every 3 levels adds one more clone (levels 1-2: 1 clone, levels 3-5: 2 clones, levels 6-8: 3 clones and so on), so the orbiting ring fills up. Levels between clone upgrades add +0.4 damage per clone and shorten the listed cooldown (2.0 s down to 0.8 s), which does not change the look.',
  },
};
