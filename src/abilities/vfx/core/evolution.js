// Visual evolution that follows the existing ability levels, with no cap.
//
// The ability's *mechanics* already scale every stat; this module only
// decides how the *look* develops. It returns discrete milestones (new visual
// layers switch on at 11, 26, 51, 101, 251, 501) plus an endless "ascension"
// counter that keeps adding variation past 500 (at 1000, 2000, 4000, ...),
// and smooth log-scaled values for things that should grow gradually.

export const TIERS = [
  { min: 1, name: 'Initial' },
  { min: 11, name: 'Enhanced' },
  { min: 26, name: 'Advanced' },
  { min: 51, name: 'Elite' },
  { min: 101, name: 'Extraordinary' },
  { min: 251, name: 'Mythic' },
  { min: 501, name: 'Endless' },
];

// Accent hues cycled through by each endless ascension so level 1000 and
// level 4000 do not just look like bigger versions of level 500.
const ASCENSION_ACCENTS = [0xffffff, 0xffd36b, 0x7df9ff, 0xff6bd6, 0xb6ff6b, 0xff9a3c, 0x9d8cff];

const cache = new Map();

export function evo(level) {
  const L = Math.max(1, Math.floor(level || 1));
  const hit = cache.get(L);
  if (hit) return hit;
  let tier = 0;
  for (let i = TIERS.length - 1; i >= 0; i--) if (L >= TIERS[i].min) { tier = i; break; }
  const ascension = L > 500 ? Math.floor(Math.log2(L / 500)) + 1 : 0;     // 501..999 -> 1, 1000..1999 -> 2, ...
  // e: 0 at level 1, 1 at level 500, keeps rising slowly forever (log scale).
  const e = Math.log(L) / Math.log(500);
  const out = Object.freeze({
    level: L,
    tier,                                   // 0..6 (6 = endless)
    name: ascension ? `${TIERS[6].name} ${roman(ascension)}` : TIERS[tier].name,
    ascension,
    e,
    // Particle density multiplier: grows with tier but flattens, the global budget caps it anyway.
    density: Math.min(3.2, 1 + 0.45 * tier + 0.15 * ascension),
    // Number of decorative layers (rings, rune bands, orbiting pieces) to draw.
    layers: 1 + tier + Math.min(4, ascension),
    // Brightness / saturation push.
    intensity: Math.min(2.2, 1 + 0.12 * tier + 0.05 * ascension),
    // Rune/shader detail flag (0..3) for decal shaders.
    detail: Math.min(3, Math.floor(tier / 2) + (ascension ? 1 : 0)),
    accent: ASCENSION_ACCENTS[ascension % ASCENSION_ACCENTS.length],
    // Smooth 0..1 progress inside the current tier, for gentle growth between milestones.
    within: tierProgress(L, tier),
  });
  if (cache.size > 4096) cache.clear();
  cache.set(L, out);
  return out;
}

function tierProgress(L, tier) {
  const lo = TIERS[tier].min;
  const hi = tier + 1 < TIERS.length ? TIERS[tier + 1].min : lo * 2;
  return Math.min(1, (L - lo) / (hi - lo));
}

function roman(n) {
  const map = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, r] of map) while (n >= v) { s += r; n -= v; }
  return s;
}

/** Visual size for stats that grow without limit (radius at level 500 is 200 m+). */
export function visualRadius(r, cap = 60) {
  return r <= cap * 0.5 ? r : cap * 0.5 + (cap * 0.5) * (1 - Math.exp(-(r - cap * 0.5) / (cap * 0.5)));
}
