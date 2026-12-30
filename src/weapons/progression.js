// The central progression framework: level + rarity -> every number a weapon uses.
// Rarity is applied here and nowhere else, so it can never stack.
import { RARITY, GROWTH, STAGES, CHESTS } from './config.js';

const slow = (rate, L) => 1 + rate * Math.log2(1 + (L - 1) / 10);
export const clampLevel = (L) => Math.max(1, Math.floor(Number.isFinite(L) ? L : 1));

export function stageOf(level) {
  const L = clampLevel(level);
  let i = 0;
  while (i + 1 < STAGES.length && L >= STAGES[i + 1].min) i++;
  const ascension = L > 500 ? Math.floor(Math.log2(L / 501)) + 1 : 0; // 501, 1002, 2004 ... without end
  return { index: i, name: STAGES[i].name + (ascension > 1 ? ` ${ascension}` : ''), ascension, next: i + 1 < STAGES.length ? STAGES[i + 1].min : 501 * 2 ** ascension };
}

/** True when going from a to b enters a new visual stage or a round-number level. */
export function milestone(a, b) {
  const A = stageOf(a), B = stageOf(b);
  if (B.index !== A.index || B.ascension !== A.ascension) return 'stage';
  return b >= 25 && b % 25 === 0 ? 'round' : null;
}

export function extraCount(level) {
  const L = clampLevel(level);
  let n = GROWTH.countEvery.filter((m) => L >= m).length;
  if (GROWTH.countDoubling && L > 501) n += Math.floor(Math.log2(L / 501));
  return n;
}

const cache = new Map();
/** All multipliers for one weapon at one level. */
export function scaling(rarity, level) {
  const L = clampLevel(level), key = rarity + L;
  const hit = cache.get(key);
  if (hit) return hit;
  const R = RARITY[rarity];
  const out = Object.freeze({
    level: L, stage: stageOf(L),
    power: R.power * (1 + GROWTH.damage * (L - 1)),      // normal attacks
    ability: R.ability * (1 + GROWTH.damage * (L - 1)),  // automatic abilities and ultimates
    passive: slow(GROWTH.passive, L) * (1 + (R.ability - 1) * 0.5),
    radius: slow(GROWTH.radius, L), duration: slow(GROWTH.duration, L), speed: slow(GROWTH.speed, L),
    cooldown: 1 / slow(GROWTH.cooldown, L), frequency: slow(GROWTH.frequency, L),
    critDamage: GROWTH.critDamage * Math.log2(L + 1),
    count: extraCount(L),
  });
  if (cache.size > 2048) cache.clear();
  cache.set(key, out);
  return out;
}

/** n base objects plus the level bonus. Anything over the object budget becomes damage instead. */
export function counted(base, per, s) {
  const want = Math.round(base + per * s.count);
  const n = Math.min(GROWTH.maxCount, want);
  return { n, mul: want / n };
}
/** Hits needed for an "every N hits" trigger. */
export const everyHits = (base, s) => Math.max(2, Math.round(base / s.frequency));

export { CHESTS };
