// Bonecrawler: Tier 1 fast melee creature.
export default {
  id: 'bonecrawler', name: 'Bonecrawler', tier: 1, role: 'Fast melee',
  desc: 'A skeletal creature that crawls very fast towards the player. Weak hits, hard to avoid in a crowd.',
  evo: 'Becomes faster and more aggressive, with extra spine spikes and sudden pounces.',
  hp: 1, speed: 4.4, dmg: 1, points: 10, radius: 0.38, mass: 0.6,
  reach: 0.75, windup: 0.28, strike: 0.1, lunge: 9, recover: 0.45, barY: 1.15, hop: 0.14,
  pool: 5, unlock: 1, weight: 26, ramp: 0,
  abilities: [{ id: 'dash', cd: 4.5, first: 2.5, min: 4, mult: 2.1, dur: 0.32 }],
  g: { hp: 0.1, dmg: 0.07, spd: 0.13, cd: 0.03 },
  visual: {
    look: 'A low, fast skeleton in pale bone white (0xe9e1cc) with painted toon shading. A box-shaped spine forms the body with three bone torus ribs wrapped around it. A round skull sits at the front with a small box jaw, pale eye whites and glowing lime-green pupils (0x7dff3a). Four long bone legs with dark box feet carry it on the ground. Small bone cone ridges line the spine. A lime ground glow (0x9dff5a, radius 1.1) shows under it once it evolves.',
    motion: 'It gallops quickly on four legs with a strong hop (0.14). The two front legs are the arms of the model: they swing and lift when it winds up, then snap forward on the strike. It crouches and leans back before it lunges. During a dash it stretches low and moves in a fast burst with a bigger hop (0.16). It keeps facing the player.',
    attacks: 'A quick bite at close range. Each 4.5 seconds it can dash at the player from 4 m away. The dash leaves no aura or trail, but the body leans far forward and hops. A hit flashes the bones bright white.',
    levelUp: 'Evolution steps come at waves 5, 10, 16, 24, 34, 46, 60, 80, 105 and 135. Step 1 adds a bone horn on the skull. Step 2 adds two bone spines on the back. Step 3 adds a glowing lime box plate on the skull. Step 4 adds a forward-pointing bone horn. The green eye glow gets 30% stronger per step. The lime ground aura appears at step 1 and grows 14% per step up to step 12. The body does not grow in size. It gets faster, hits harder and dashes more often.',
  },
};
