// Celestial Judgement — ultimate (manual).
// Calls a large beam of celestial energy down onto an area.

export default {
  id: 'celestialJudgement',
  name: 'Celestial Judgement',
  icon: '☀️',
  tier: 3,
  base: 3,
  max: Infinity,
  active: false,
  activation: 'manual',
  color: 0xfff4d0,
  description: 'Ultimate. Calls a large beam of celestial energy down from the sky onto an area. Each level raises beam width, area radius and damage. Every ten levels add one more strike. Press Q, E or the Ultimate button to use it.',
  blurb: 'ULTIMATE. Calls a massive beam of celestial energy from above onto a chosen area. Very long cooldown.',
  width: (l) => 1 + 0.1 * l,
  radius: (l) => 3 + 0.5 * (l - 1),
  dmg: (l) => 4 + l,
  duration: (l) => 1 + 0.2 * (l - 1),
  strikes: (l) => 1 + Math.floor(l / 10),
  cooldown: (l) => Math.max(30, 90 - 0.8 * (l - 1)),
  detail(l) { return `Ultimate · ${this.strikes(l)} strike${this.strikes(l) > 1 ? 's' : ''} · ${this.width(l).toFixed(1)} m beam · ${this.radius(l).toFixed(1)} m · ${this.dmg(l).toFixed(1)} dmg · ${this.duration(l).toFixed(1)} s · cooldown ${this.cooldown(l).toFixed(0)}s`; },
  upgrade(l) { const s = this.strikes(l + 1) > this.strikes(l) ? ` · ${this.strikes(l + 1)} strikes` : ''; return `Beam ${this.width(l).toFixed(1)} → ${this.width(l + 1).toFixed(1)} m · radius ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m · dmg ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)}${s} · cooldown ${this.cooldown(l).toFixed(0)} → ${this.cooldown(l + 1).toFixed(0)}s`; },
  visual: {
    look: 'Golden judgement from the sky. On the player: a golden spiral cast pulse (2 m), a white-gold rune circle (0xfff4d0, 0.4 m to 1.8 m) and a golden star flare (0xffc070, 2 m to 8 m). Each strike zone gets its own white-gold rune circle (0xfff4d0, 0.4 m to 1.6 x area radius) that spins slowly for the whole wind-up, and 2 cream-to-blue embers (0xfff4d0 to 0x1a4cff) fall from 12 m above the spot. In the last 0.5 s before impact, a white-gold star flare pulses at the spot and grows from 1 m to impact radius x 2, which is the visible beam flash.',
    motion: 'At level 1 one strike lands at a random spot 2-6 m from the player after 1 s. The rune circle marks the whole wait. When the timer ends, the golden blast opens for about 0.5 s and the ring, glow and embers fade out.',
    impact: 'Each impact is a gold-and-white celestial blast: cream-to-gold sparks, gold-to-orange blooms, a white flare, white-gold shock rings, a gold rune circle (0xffd35a), a golden ground glow, 32k embers, 8k smoke billows, a gold flash light (62k, 0.42 s), camera shake (0.14 + 0.07k) and the "fireboom" sound. Knockback is 12. The cast gives camera shake 0.3 and the "cast" sound.',
    levelUp: 'Each level adds +0.1 m to the beam width (the impact radius is width x 1.4), +0.5 m to the area radius (the warning rune circle grows), +1 damage and +0.2 s wind-up time, and shortens the cooldown (90 s at level 1, -0.8 s per level, minimum 30 s). Every 10 levels adds one more strike, scattered 2-6 m around the player. Visually each level makes the impact flare and golden blast bigger and the warning rune circle larger, and high levels call several golden strikes in a row.',
  },
};
