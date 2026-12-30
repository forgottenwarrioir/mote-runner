// Blood Reaper — passive ability.
// A spectral blade strikes when you deal damage and heals you.

export default {
  id: 'bloodReaper',
  name: 'Blood Reaper',
  icon: '🩸',
  tier: 2,
  base: 6,
  max: Infinity,
  active: false,
  activation: 'passive',
  color: 0xff3a0c,
  description: 'Passive ability. When you damage an enemy, a spectral blade strikes at nearby enemies and heals you for a share of the damage. Each level raises blade damage, healing share and range, and makes the blade strike more often.',
  blurb: 'Whenever you damage an enemy, a spectral blade strikes and heals you for a share of the damage. Higher levels increase blade damage, healing share and range.',
  dmg: (l) => 1 + 0.5 * l,
  healPct: (l) => Math.min(0.9, 0.15 + 0.05 * l),
  radius: (l) => 2 + 0.4 * (l - 1),
  proc: (l) => Math.max(0.25, 1.0 - 0.05 * (l - 1)),
  detail(l) { return `Passive · Blade damage ${this.dmg(l).toFixed(1)} · heal ${Math.round(this.healPct(l) * 100)}% of damage · ${this.radius(l).toFixed(1)} m range · proc every ${this.proc(l).toFixed(2)}s`; },
  upgrade(l) { return `Blade damage ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)} · heal ${Math.round(this.healPct(l) * 100)}% → ${Math.round(this.healPct(l + 1) * 100)}% · range ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m`; },
  visual: {
    look: 'A quick crimson pulse on the player whenever the heal triggers: a red-orange shock ring (0xff3a0c) growing from 0.3 m to 1.6 m, a dark red rune circle (0x5a0e04) growing from 0.2 m to 0.8 m, a red bloom (0xff3a0c to 0x5a0e04) opening to 3 m, and 4 red embers bursting outward from chest height. The effect is small and stays on the player, so it reads as a heal, not an attack.',
    motion: 'The ring, rune circle and bloom each play for 0.3-0.5 s at the player position, while the four embers fly out about 1.5 m and rise. The pulse fires on each enemy hit that triggers the heal (about every 1.0 s at level 1, faster at higher levels).',
    impact: 'There is no explosion, camera shake or sound of its own; the only cue is the red flash on the player and the small ember burst.',
    levelUp: 'There is no visual size change: the ring, rune circle, bloom and ember burst are the same at every level. What changes is frequency: the heal can trigger every 1.0 s at level 1 and 0.05 s sooner per level (minimum 0.25 s), so the red pulses appear more often as the skill levels. The heal share rises too (15% + 5% per level, up to 90%), so more of the health bar refills on each pulse.',
  },
};
