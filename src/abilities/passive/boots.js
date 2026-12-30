// Swift Boots — passive ability.
// Raises your move speed for the rest of the run.

export default {
  id: 'boots',
  name: 'Swift Boots',
  icon: '👟',
  tier: 1,
  base: 8,
  max: Infinity,
  active: false,
  activation: 'passive',
  description: 'Passive ability. Makes you run faster for the rest of the run. Each level adds 12% to your move speed.',
  blurb: 'Light feet. You run faster for the rest of the run.',
  speed: (l) => 1 + 0.12 * l,
  detail(l) { return `Move speed +${Math.round((this.speed(l) - 1) * 100)}%`; },
  upgrade(l) { return `Move speed +${Math.round((this.speed(l) - 1) * 100)}% → +${Math.round((this.speed(l + 1) - 1) * 100)}%`; },
  visual: {
    look: 'None. Swift Boots adds no particles, glow, trail or mesh. The only visible effect is the runner moving faster: the player travels 12% farther per second at level 1, and the walk and run animation plays at the same rate.',
    motion: 'No ability animation plays. The runner simply covers more ground with each step and reaches enemies or escapes danger sooner.',
    impact: 'No screen effect, sound, light or camera change. No dust puff, ring, glow or speed lines are drawn when the card is picked or when the player starts to run; the only feedback is the faster movement itself.',
    levelUp: 'There is no visual change at any level. Each level adds 12% to the move speed multiplier (x1.12 at level 1, x1.24 at level 2, x1.36 at level 3 and so on), so the only thing that changes is how fast the runner crosses the field.',
  },
};
