// Meteor Strike — automatic ability (hotbar slot 2).
// Calls meteors down on its own when its cooldown is ready.

export default {
  id: 'meteor',
  name: 'Meteor Strike',
  icon: '☄️',
  tier: 3,
  base: 3.5,
  max: Infinity,
  active: true,
  slot: 2,
  activation: 'auto',
  color: 0xff6a1e,
  description: 'Automatic ability. Calls burning meteors down on the nearest group of enemies when the cooldown is ready. Each meteor explodes and leaves a burning crater for 60 seconds. Enemies in a crater move slower. Each level raises damage, blast size and fall speed, and shortens the cooldown. Every two levels add one more meteor.',
  blurb: 'Calls burning meteors down on the nearest group of enemies on its own. Each one explodes, breaks the ground and leaves a burning crater for 60 seconds. Enemies in a crater move slower. Higher levels add more meteors, a bigger blast and a faster fall.',
  dmg: (l) => 3 + l,
  count: (l) => 1 + Math.floor(l / 2),
  blast: (l) => 2.6 + 0.3 * (l - 1),
  fall: (l) => 26 + 2 * (l - 1),
  cooldown: (l) => Math.max(2.6, 6.0 - 0.5 * (l - 1)),
  detail(l) {
    const c = this.count(l);
    return `Automatic · Damage ${this.dmg(l)} · ${c} meteor${c > 1 ? 's' : ''} · blast ${this.blast(l).toFixed(1)} m · crater 60s · cooldown ${this.cooldown(l).toFixed(1)}s`;
  },
  upgrade(l) {
    const c = this.count(l + 1) > this.count(l) ? ` · +1 meteor (${this.count(l + 1)})` : '';
    return `Damage ${this.dmg(l)} → ${this.dmg(l + 1)}${c} · blast ${this.blast(l).toFixed(1)} → ${this.blast(l + 1).toFixed(1)} m · falls faster · crater 60s · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`;
  },
  visual: {
    look: 'A faceted, flat-shaded rock (0.62 m icosahedron, charred 0x2c1c14) glowing with orange-red emissive heat (0xff4a10) tumbles down from the sky. It is wrapped in an orange glow (4.6 m) and an amber inner glow (2.4 m), with a comet tail above it: an orange bar (1.9 x 8.5 m) and a hot cream core bar (0.75 x 5.6 m), plus a spinning star flare (0xffd08a, 4.2 m). The whole meteor pulses and scales with blast (0.9 + 0.35 x blast/2.6). It carries an orange point light (0xff6a1e, 26-34 intensity, 14 m range). The landing spot is marked by an orange rune circle (0xff7a22) that draws inward from blast x 2.0 to blast x 1.05 while slowly turning.',
    motion: 'The meteor appears 16 m above its target and falls at 26 m/s at level 1, tumbling on all axes, trailing large white-to-red embers every 16 ms and dark smoke billows every 45 ms (0.5 m growing to 2.0 m). Extra meteors appear in a ring 1.4-2.3 m around the first target and start 0.16 s apart, each with its own warning circle.',
    impact: 'The cast at the player shows a summoning sigil: an orange rune circle (0.4 m to 1.45 m) with an orange ground glow, a star flare (1.5 m to 6 + level), a bloom (1 m to 5 + level) and a column of fire that pours straight up for 0.55 s (white to red embers rising 3-5.6 m/s). The impact is the heavier meteor version of the fire blast: warm sparks, two bloom layers, a star flare, wider shock rings, a rune circle that lasts 0.9 s, 46k embers, 12k smoke billows, a pillar of 9 flame tongues (1.1-1.8k size, rising 4.5-9 m/s in a staggered ring), an orange flash light (85k, 0.55 s), a strong camera shake (0.3 + 0.07k, k = blast/2.6 x 1.22) and the "fireboom" sound. A 60-second crater opens at blast x 0.82 m: a dark burnt pit with cracks and glowing ember specks, 9 tumbling rim rocks in dark earth colours that hop on impact and sink when the crater closes, 12 thrown orange embers and 5 smoke puffs, plus thin embers and smoke that keep rising from the crater while it is open. The last 2.5 s fade it out.',
    levelUp: 'Every level adds +1 damage, +0.3 m blast and +2 m/s fall speed, and cuts 0.5 s from the cooldown (minimum 2.6 s). Every 2 levels adds one more meteor (1 at level 1, 2 at level 2, 3 at level 4 and so on, up to the pool of 10), so more warning circles, more falling rocks and more craters appear together. A bigger blast grows the rock and tail, the ember and smoke trail, the impact blooms, rings, embers and flame pillar, the crater and the flash light. The cast flare and bloom also grow with level (6 + level and 5 + level).',
  },
};
