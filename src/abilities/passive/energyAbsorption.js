// Energy Absorption — passive ability.
// Stores part of incoming damage and releases it as a counterattack.

export default {
  id: 'energyAbsorption',
  name: 'Energy Absorption',
  icon: '🛡️',
  tier: 2,
  base: 6,
  max: Infinity,
  active: false,
  activation: 'passive',
  color: 0x00d4ff,
  description: 'Passive ability. You absorb a share of incoming damage as stored energy. When the store is full, it releases as a counterattack around you. Each level raises capacity, absorbed share, counter damage and counter radius.',
  blurb: 'Absorbs a share of incoming damage into stored energy, then releases it as a powerful counterattack when full. Higher levels raise capacity, conversion and counter power.',
  capacity: (l) => 20 + l * 5,
  conversion: (l) => Math.min(1, 0.4 + 0.06 * l),
  counterDmg: (l) => 3 + l,
  counterRadius: (l) => 3 + 0.5 * (l - 1),
  detail(l) { return `Passive · capacity ${this.capacity(l)} · absorb ${Math.round(this.conversion(l) * 100)}% · counter ${this.counterDmg(l).toFixed(1)} dmg · ${this.counterRadius(l).toFixed(1)} m`; },
  upgrade(l) { return `Capacity ${this.capacity(l)} → ${this.capacity(l + 1)} · absorb ${Math.round(this.conversion(l) * 100)}% → ${Math.round(this.conversion(l + 1) * 100)}% · counter ${this.counterDmg(l).toFixed(1)} → ${this.counterDmg(l + 1).toFixed(1)} dmg`; },
  visual: {
    look: 'When the stored energy fills, a violet-pink arcane blast opens on the player: lavender sparks (0xe0a8ff to 0x6a4c93), violet blooms (0xb0a8f0 to 0x4a2a8a), a pale violet star flare (0xd4a8ff), lavender shock rings, a purple rune circle (0x6a2a93), a violet ground glow, 8k violet smoke billows and a violet flash light (62k, 0.42 s), all in the arcane palette. A second bright blue rune circle (0x1a4cff, 0.5 m to counter radius x 1.1) and 8 cyan-blue embers (0x00d4ff to 0x005a8a) burst out from the player. At level 1 the blast has a 3 m radius.',
    motion: 'The charge has no world effect: absorbed hits just fill a hidden store. When it is full the arcane blast fires once with a 10 knockback, then the next charge starts. The blast and the blue rune circle each play for about 0.6 s.',
    impact: 'The counterattack shakes the camera by 0.2 and plays the "nova" sound. The enemy knockback and the violet burst make the release easy to spot.',
    levelUp: 'Each level adds +5 capacity, +6 percentage points of absorbed damage (up to 100%), +1 counter damage and +0.5 m counter radius. Visually the blast rings, blooms and the blue rune circle grow with the counter radius; the charge itself stays invisible at all levels.',
  },
};
