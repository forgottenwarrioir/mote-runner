// Phoenix Rebirth — ultimate (manual).
// Wraps you in a flame shield, then erupts in a fiery explosion.

export default {
  id: 'phoenixRebirth',
  name: 'Phoenix Rebirth',
  icon: '🐦‍🔥',
  tier: 3,
  base: 3,
  max: Infinity,
  active: false,
  activation: 'manual',
  color: 0xff6a1e,
  description: 'Ultimate. Wraps you in flames that protect you for a short time, then erupts into a large fiery explosion. Each level lengthens the flame shield, raises eruption damage and radius, and shortens the cooldown. Press Q, E or the Ultimate button to use it.',
  blurb: 'ULTIMATE. Surrounds you in flames that protect you, then erupts into an enormous fiery explosion. Very long cooldown.',
  duration: (l) => 3 + 0.4 * (l - 1),
  explosionRadius: (l) => 4 + 0.6 * (l - 1),
  explosionDmg: (l) => 4 + l,
  cooldown: (l) => Math.max(30, 90 - 0.8 * (l - 1)),
  detail(l) { return `Ultimate · ${this.duration(l).toFixed(1)} s flame shield · ${this.explosionRadius(l).toFixed(1)} m eruption · ${this.explosionDmg(l).toFixed(1)} dmg · cooldown ${this.cooldown(l).toFixed(0)}s`; },
  upgrade(l) { return `Shield ${this.duration(l).toFixed(1)} → ${this.duration(l + 1).toFixed(1)} s · eruption ${this.explosionRadius(l).toFixed(1)} → ${this.explosionRadius(l + 1).toFixed(1)} m · dmg ${this.explosionDmg(l).toFixed(1)} → ${this.explosionDmg(l + 1).toFixed(1)} · cooldown ${this.cooldown(l).toFixed(0)} → ${this.cooldown(l + 1).toFixed(0)}s`; },
  visual: {
    look: 'A living ring of fire around the player: an orange shock ring (0xff6a1e) and dark red-orange rune circle (0x8a1a06) on the ground, a big golden star flare (0xffc070, 2 m to 8 m) at cast, and during the shield two orbiting flame tongues that circle at 1.6 m radius with a gentle wobble, rising and fading from white-gold to orange (0xfff4d0 to 0xff6a1e). At level 1 the shield lasts 3 s.',
    motion: 'A golden spiral cast pulse (2 m) opens the ultimate. While the shield runs, flame motes rotate around the player at 8 rad/s, bobbing between 1.2 m and 2.0 m, and enemies within 2.2 m burn. Six fiery embers spiral inward at the moment of casting. When the shield ends, the player erupts.',
    impact: 'The eruption uses the celestial (gold and white) palette: gold sparks, gold-to-orange blooms, a white flare, golden shock rings, a gold rune circle (0xffd35a), a golden ground glow, 32k cream-to-orange embers, 8k smoke billows, a gold flash light (62k, 0.42 s), camera shake (0.14 + 0.07k) and the "fireboom" sound. Knockback is 16. The cast shakes the camera by 0.3 and plays "cast".',
    levelUp: 'Each level adds +0.4 s shield time, +0.6 m eruption radius and +1 eruption damage, and shortens the cooldown (90 s at level 1, -0.8 s per level, minimum 30 s). Visually the flame ring stays on the player longer, and the final golden explosion grows in bloom, shock rings, ember and smoke counts, ground glow and flash light as the radius grows.',
  },
};
