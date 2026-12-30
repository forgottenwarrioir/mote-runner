// Toxic Evolution — passive ability.
// Releases a toxic cloud that spreads and damages enemies over time.

export default {
  id: 'toxicEvolution',
  name: 'Toxic Evolution',
  icon: '☠️',
  tier: 2,
  base: 6,
  max: Infinity,
  active: false,
  activation: 'passive',
  color: 0x6ad04a,
  description: 'Passive ability. Releases a toxic cloud that damages enemies over time and spreads to new enemies. Each level raises cloud radius, damage, spread distance and duration. Every ten levels add one more cloud.',
  blurb: 'Releases a spreading toxic cloud that damages enemies over time and jumps to new foes. Higher levels grow the cloud, its damage, spread and duration.',
  radius: (l) => 2.5 + 0.4 * (l - 1),
  dotDmg: (l) => 0.5 + 0.1 * l,
  spreadDistance: (l) => 3 + 0.5 * (l - 1),
  duration: (l) => 4 + l,
  clouds: (l) => 1 + Math.floor(l / 10),
  detail(l) { return `Passive · ${this.radius(l).toFixed(1)} m cloud · ${this.dotDmg(l).toFixed(2)} dmg/tick · spread ${this.spreadDistance(l).toFixed(1)} m · ${this.duration(l).toFixed(1)} s · ${this.clouds(l)} cloud${this.clouds(l) > 1 ? 's' : ''}`; },
  upgrade(l) { const c = this.clouds(l + 1) > this.clouds(l) ? ` · ${this.clouds(l + 1)} clouds` : ''; return `Radius ${this.radius(l).toFixed(1)} → ${this.radius(l + 1).toFixed(1)} m · dot ${this.dotDmg(l).toFixed(2)} → ${this.dotDmg(l + 1).toFixed(2)} · spread ${this.spreadDistance(l).toFixed(1)} → ${this.spreadDistance(l + 1).toFixed(1)} m${c}`; },
  visual: {
    look: 'A sickly green cloud on the ground: a soft green glow disc (0x33aa44, alpha 0.25, up to the cloud radius) refreshed every frame, plus a brighter yellow-green shock ring (0x6ad04a, alpha 0.3) that expands to 0.9 times the radius and fades in 0.2 s. The overlapping refreshed discs make the pool look like it slowly breathes. At level 1 the cloud has a 2.5 m radius and lasts 5 s.',
    motion: 'A new cloud drops on the player every 2.5 s at level 1 (0.05 s sooner per level, minimum 0.4 s) while fewer than 1 + one per 10 levels clouds are alive. Each cloud drifts in a small wandering circle (side to side by about 0.15 m per step). It pulses damage every 0.3 s, and a random enemy inside can pass the cloud on by growing a new green pool at its feet.',
    impact: 'There is no sound, light flash or camera shake. The only feedback is the green pool, the soft ring pulse and the enemy damage ticks.',
    levelUp: 'Each level adds +0.4 m cloud radius, +0.1 damage per tick, +0.5 m spread distance and +1 s duration. Every 10 levels adds one more cloud that can exist at the same time (2 at level 10, 3 at level 20 and so on). Visually the green pools cover wider ground and stay longer, and at level 10 and above a second pool can sit next to the first.',
  },
};
