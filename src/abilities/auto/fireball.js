// Fireball — automatic ability (hotbar slot 1).
// Fires on its own at nearby enemies when its cooldown is ready.

export default {
  id: 'fireball',
  name: 'Fireball',
  icon: '🔥',
  tier: 1,
  base: 10,
  max: Infinity,
  active: true,
  slot: 1,
  activation: 'auto',
  color: 0xff8a2a,
  description: 'Automatic ability. Fires burning fireballs at nearby enemies when the cooldown is ready. Each fireball bursts on impact and hits all enemies in the blast. Each level raises damage, blast size and flight speed, and shortens the cooldown. Every two levels add one more fireball.',
  blurb: 'Fires burning fireballs at nearby enemies on its own. Each one bursts and hits every enemy in the blast. Higher levels add more fireballs, a bigger blast and faster flight.',
  dmg: (l) => 1 + l,
  count: (l) => 1 + Math.floor(l / 2),
  blast: (l) => 2.2 + 0.35 * (l - 1),
  speed: (l) => 17 + 1.5 * (l - 1),
  cooldown: (l) => Math.max(1.0, 2.4 - 0.2 * (l - 1)),
  detail(l) {
    const c = this.count(l);
    return `Automatic · Damage ${this.dmg(l)} · ${c} fireball${c > 1 ? 's' : ''} · blast ${this.blast(l).toFixed(1)} m · cooldown ${this.cooldown(l).toFixed(1)}s`;
  },
  upgrade(l) {
    const extra = this.count(l + 1) > this.count(l) ? ` · +1 fireball (${this.count(l + 1)})` : '';
    return `Damage ${this.dmg(l)} → ${this.dmg(l + 1)}${extra} · blast ${this.blast(l).toFixed(1)} → ${this.blast(l + 1).toFixed(1)} m · flies faster · cooldown ${this.cooldown(l).toFixed(1)} → ${this.cooldown(l + 1).toFixed(1)}s`;
  },
  visual: {
    look: 'A blazing bolt made of three layers: a white-hot core sphere (0xfff4d6, 0.3 m), a translucent additive orange shell (0xff7a1e, 0.52 m) that pulses in size, and a soft orange glow sprite (3.4 m). A spinning star-shaped flare (0xffe0a0, 2.6 m) sits on top and turns at 7 rad/s. The whole fireball scales with its blast (0.85 + 0.3 x blast/2.2), so a level 1 fireball with a 2.2 m blast is drawn at 1.15x. It flies at chest height with a small up-down bob (+-0.06 m at 11 rad/s) and carries an orange point light (0xff8a2a, about 22-28 intensity, 9 m range).',
    motion: 'Fireballs leave the player 0.75 m ahead, one every 0.09 s. Each one heads straight for its target at the current speed (17 m/s at level 1) and leaves a dense trail: a white or yellow to orange fire tongue every 18 ms (0.55-0.9 m, rising as it shrinks) and a thin grey smoke wisp every 70 ms (0.35 m growing to 1.2 m, 28% alpha).',
    impact: 'The cast at the player opens with a 3-arm flame vortex that spirals upward for 0.42 s (white, yellow and orange embers climbing 1.75 m as the ring tightens from 1.47 m to 0.22 m), an orange ground glow, a contracting orange shock ring (1.5 m to 0.35 m), a star flare (1.2 m to 4.4 m), a bloom (1 m to 3 + 0.5 x level) and 2 + level extra embers (capped at 8). The launch sound is "fire". On impact the blast uses the fire palette: a warm spark burst, two soft bloom layers (white-gold to orange, then deep orange to yellow), a white-gold star flare (1.8k to 8.5k, k = blast/2.2), a shock ring out to blast x 2.2 m, a spinning orange rune circle on the ground for 0.65 s, an orange ground glow, a dark scorch mark that fades over 6 s, 32k embers that arc out and cool from white to red, 8k grey smoke billows, an orange flash light (62k, 0.42 s), a small camera shake (0.14 + 0.07k) and the "fireboom" sound.',
    levelUp: 'Every level adds +0.35 m blast, +1.5 m/s flight speed and -0.2 s cooldown (minimum 1.0 s), and every 2 levels adds one more fireball (1 at level 1, 2 at level 2, 3 at level 4, 4 at level 6 and so on, up to the pool of 12). Visually, higher levels mean more fireballs flying at once, a faster streak, a larger projectile (scale follows blast/2.2), bigger and denser blast blooms, shock rings, ember and smoke counts and a stronger flash light, plus a bigger launch bloom and a few more launch embers (2 + level, capped at 8). Each extra fireball is staggered by 0.09 s and flies at a different enemy or scatters around the first target.',
  },
};
