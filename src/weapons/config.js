// Unique Weapons: every tunable number of the system lives here.
// Weapon behaviour is in arsenal/<id>.js, the maths that uses these in progression.js.

export const RARITY = {
  common:    { name: 'Common',    power: 1.0, ability: 1.0, autos: 0, color: '#b0b0b0', glow: '#808080', order: -1 },
  legendary: { name: 'Legendary', power: 1.0, ability: 1.0, autos: 1, color: '#ffb23e', glow: '#ff4a2a', order: 0 },
  mythic:    { name: 'Mythic',    power: 1.35, ability: 1.5, autos: 2, color: '#d66bff', glow: '#5b8cff', order: 1 },
  secret:    { name: 'Secret',    power: 1.8, ability: 2.0, autos: 3, color: '#8a5cff', glow: '#1a0836', order: 2 },
};

/** Chest drop table in percent. Must add up to exactly 100 (checked when the game starts).
 * The fifteen original weapons are the chest rewards. */
export const DROP_TABLE = [
  { id: 'soulrender', chance: 15 },
  { id: 'worldbreaker', chance: 8 },
  { id: 'voidpiercer', chance: 12 },
  { id: 'phantomskiss', chance: 7 },
  { id: 'titansgrief', chance: 10 },
  { id: 'starfall', chance: 12 },
  { id: 'infernalcrown', chance: 6 },
  { id: 'wintersend', chance: 10 },
  { id: 'stormcaller', chance: 5 },
  { id: 'codex', chance: 4 },
  { id: 'dragonfang', chance: 3 },
  { id: 'eclipse', chance: 3 },
  { id: 'aetherfang', chance: 2 },
  { id: 'sunbreaker', chance: 2 },
  { id: 'oblivion', chance: 1 },
];

/** Where chests come from. Boss kills drop chests; waves do not. */
export const CHESTS = {
  starter: 0,        // no starter chest: chests come from bosses only
  bossChance: 0.4,   // a boss kill drops one chest on the field with this chance (40 %)
  maxOnField: 4,     // more than this and the extras wait until a chest is opened
  openRadius: 2.2,   // metres
};

/** One growth framework for all fifteen weapons. L is the weapon level, there is no maximum. */
export const GROWTH = {
  damage: 0.08,        // +8% of base damage per level, forever
  radius: 0.12,        // x(1 + r * log2(1 + (L-1)/10)): keeps growing, ever more slowly
  duration: 0.12,
  speed: 0.06,         // projectile speed
  cooldown: 0.10,      // cooldowns are divided by the same kind of curve
  frequency: 0.10,     // "every N hits" triggers
  passive: 0.22,       // passive strength
  critDamage: 0.05,
  countEvery: [11, 26, 51, 101, 251, 501], // +1 projectile / target / copy at each stage ...
  countDoubling: true,                     // ... and again at every doubling after 501
  maxCount: 26,                            // object budget, not a level cap: extra counts become damage
};

export const COMBAT = {
  critChance: 0.08, critDamage: 1.75,
  ultRefundPerHit: 0.12,    // seconds taken off the ultimate cooldown per enemy hit
  freezeBossSlow: 0.6,      // bosses are slowed to this speed instead of frozen
};

export const STAGES = [
  { min: 1, name: 'Base' }, { min: 11, name: 'Enhanced' }, { min: 26, name: 'Advanced' }, { min: 51, name: 'Ascended' },
  { min: 101, name: 'Legendary' }, { min: 251, name: 'Mythic' }, { min: 501, name: 'Infinite' },
];

export const DEFAULT_KEYS = { ultimate: 'KeyF', chest: 'KeyG', collection: 'KeyB' };

/** Visual-quality presets: gameplay never changes, only decoration. */
export const QUALITY = {
  low:    { particles: 0.4, distortion: 0, lights: 0.4, aura: 0.35, floaters: 0.6 },
  medium: { particles: 0.7, distortion: 0.6, lights: 0.75, aura: 0.7, floaters: 1 },
  high:   { particles: 1, distortion: 1, lights: 1, aura: 1, floaters: 1 },
};
