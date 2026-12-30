// Soul Harvest — passive ability.
// Marks enemies; fallen marked enemies give you spectral power.

export default {
  id: 'soulHarvest',
  name: 'Soul Harvest',
  icon: '👻',
  tier: 2,
  base: 6,
  max: Infinity,
  active: false,
  activation: 'passive',
  color: 0x8a1a06,
  description: 'Passive ability. Marks enemies near you. When a marked enemy falls, you gather spectral energy that strikes nearby enemies. Each level marks more enemies, gathers more energy and raises spectral damage.',
  blurb: 'Marks enemies in an area; when a marked enemy falls, you gather spectral power that lashes out at nearby foes. Higher levels mark more, gather more and strike harder.',
  markRadius: (l) => 3 + 0.5 * (l - 1),
  markCount: (l) => 1 + Math.floor(l / 4),
  energyPerKill: (l) => 1 + l,
  spectralDmg: (l) => 2 + l,
  detail(l) { return `Passive · mark ${this.markRadius(l).toFixed(1)} m · ${this.markCount(l)} marked · ${this.energyPerKill(l)} energy per kill · spectral ${this.spectralDmg(l).toFixed(1)} dmg`; },
  upgrade(l) { return `Radius ${this.markRadius(l).toFixed(1)} → ${this.markRadius(l + 1).toFixed(1)} m · marks ${this.markCount(l)} → ${this.markCount(l + 1)} · energy ${this.energyPerKill(l)} → ${this.energyPerKill(l + 1)} · spectral ${this.spectralDmg(l).toFixed(1)} → ${this.spectralDmg(l + 1).toFixed(1)} dmg`; },
  visual: {
    look: 'A dark spectral burst on the player: a dark red shock ring (0x8a1a06) spreading from 0.4 m to 1.7 times the mark radius, a dark brown-red rune circle (0x3a1a06) reaching 0.9 times the mark radius, and a dark red star flare (0x8a1a06) opening from 1.2 m to 5 m. At level 1 the mark radius is 3 m.',
    motion: 'The ring, rune circle and flare play together for 0.4-0.6 s around the player, then fade. The burst fires each time the hidden soul energy fills: energy rises by 1 with every enemy you damage, and the store needs 6 hits at level 1 (6 - 0.15 x level, minimum 1 hit at high levels).',
    impact: 'Every enemy inside the mark radius takes spectral damage from the burst. The cast gives a small camera shake (0.12). There is no sound and no light flash.',
    levelUp: 'Each level adds +1 m mark radius (the ring, rune circle and flare grow with it) and +1 spectral damage, and needs fewer hits to trigger (threshold 6 - 0.15 x level, minimum 1). Mark count (+1 every 4 levels) and energy per kill are listed stats. Visually the burst looks the same apart from the wider ring and rune circle, and it fires more often.',
  },
};
