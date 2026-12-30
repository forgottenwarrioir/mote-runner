// Orbit Sword — passive ability.
// Flying swords always circle your body and cut enemies they touch.

export default {
  id: 'orbit',
  name: 'Orbit Sword',
  icon: '🗡️',
  tier: 1,
  base: 10,
  max: Infinity,
  active: false,
  activation: 'passive',
  description: 'Passive ability. Summons flying swords that circle your body and cut every enemy they touch. Each level adds one sword, raises sword damage and makes the swords spin faster. The swords circle 2.45 m from you.',
  blurb: 'Summons flying swords that circle your body and cut every enemy they touch. Each new level adds another sword.',
  dmg: (l) => 1 + l,
  blades: (l) => l,
  spin: (l) => 3.0 + 0.25 * (l - 1),
  radius: 2.45,
  detail(l) { return `Damage ${this.dmg(l)} · ${this.blades(l)} sword${this.blades(l) > 1 ? 's' : ''} · circles ${this.radius} m out`; },
  upgrade(l) {
    return `+1 sword (${this.blades(l + 1)}) · damage ${this.dmg(l)} → ${this.dmg(l + 1)} · spins faster`;
  },
  visual: {
    look: 'Floating swords circle the player: each sword has a dark wooden grip (0x4a3524), a crossguard, a steel-blue blade (0xdfe9f5, metal shine 0.6, glowing with 0x6fb6ff) and a pointed tip, wrapped in a soft blue glow sprite (1.9 m). A thin glowing blue ring (0x8fd0ff, radius 2.45 m, tube 0.035 m) shows the orbit path, and each sword drags a blue afterimage arc (0x7fd0ff, 0.95 rad long) behind it. At level 1 one sword circles; the mesh pool holds 5 swords, so up to 5 are drawn.',
    motion: 'The swords circle at 3.0 rad/s at level 1 (+0.25 rad/s per level) at chest height (1.05 m above the feet), evenly spaced, bobbing up and down by 0.07 m and leaning outward at 0.3 rad. The orbit ring pulses in opacity (0.38-0.50) and the afterimage arcs shimmer. Each sword cuts an enemy at most once every 0.45 s, which shows 3 lavender sparks (0xc0a0ff to 0x4a2a8a) and plays the "blade" sound (limited to one every 0.09 s).',
    impact: 'When a new sword joins on level up, it pops in with an overshoot scale bounce, a short spin-in, a violet-blue star flare (0.8 m to 3.2 m) and 8 lavender embers (0xc0a0ff to 0x4a2a8a). Hits push enemies away from the player. There is no screen shake.',
    levelUp: 'Each level adds +1 sword (1 at level 1, 2 at level 2 and so on, up to 5 drawn), +1 damage and +0.25 rad/s spin speed. Every new sword pops in with its own flash and ember burst, the swords are spaced evenly around the circle, and the faster spin makes the blue afterimage arcs chase each other quicker. The orbit radius stays 2.45 m, and levels above 5 add damage and spin only.',
  },
};
