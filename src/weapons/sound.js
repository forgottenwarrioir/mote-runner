// Synthesised weapon and chest sounds, built from the game's own tone() and noise() so the volume setting applies.
// [f0, f1, duration, type, gain, delay]
import { tone, noise } from '../audio.js';

const S = {
  sword: { swing: [[900, 300, 0.12, 'triangle', 0.04], [1800, 600, 0.08, 'sine', 0.02]] },
  soulrender: { swing: [[620, 180, 0.14, 'sawtooth', 0.035], [1200, 500, 0.1, 'triangle', 0.02]], auto: [[300, 900, 0.22, 'sawtooth', 0.035]], charge: [[70, 240, 0.9, 'sawtooth', 0.045], [420, 840, 0.9, 'sine', 0.025]], ult: [[900, 60, 0.7, 'sawtooth', 0.08], [140, 36, 1.0, 'square', 0.06], [1500, 300, 0.5, 'triangle', 0.03, 0.05]] },
  worldbreaker: { swing: [[120, 40, 0.3, 'square', 0.06], [70, 30, 0.35, 'sine', 0.1, 0.06]], auto: [[90, 34, 0.4, 'sawtooth', 0.06]], charge: [[36, 110, 1.1, 'sawtooth', 0.07]], ult: [[80, 22, 1.4, 'square', 0.1], [160, 30, 0.9, 'sawtooth', 0.08], [240, 50, 0.6, 'triangle', 0.05, 0.2]] },
  voidpiercer: { swing: [[900, 1800, 0.09, 'triangle', 0.03], [260, 90, 0.16, 'sine', 0.05]], auto: [[1400, 220, 0.25, 'sine', 0.045]], charge: [[1600, 200, 1.0, 'sine', 0.04], [100, 60, 1.0, 'triangle', 0.05]], ult: [[2200, 70, 0.6, 'sawtooth', 0.06], [60, 30, 1.2, 'sine', 0.12]] },
  phantomskiss: { swing: [[1700, 900, 0.06, 'triangle', 0.03]], auto: [[800, 1500, 0.1, 'triangle', 0.03], [1500, 700, 0.12, 'triangle', 0.025, 0.07]], charge: [[500, 90, 0.6, 'sine', 0.05]], ult: [[1900, 600, 0.09, 'sawtooth', 0.03], [2100, 700, 0.09, 'sawtooth', 0.03, 0.15], [2300, 800, 0.09, 'sawtooth', 0.03, 0.3]] },
  titansgrief: { swing: [[180, 60, 0.28, 'triangle', 0.09], [1300, 1250, 0.3, 'sine', 0.015, 0.08]], auto: [[520, 130, 0.35, 'triangle', 0.05], [1760, 1740, 0.4, 'sine', 0.02]], charge: [[110, 330, 1.1, 'triangle', 0.06], [880, 1760, 1.1, 'sine', 0.02]], ult: [[130, 28, 1.3, 'triangle', 0.14], [2100, 1050, 0.9, 'sine', 0.035, 0.05], [1570, 780, 1.0, 'sine', 0.03, 0.12]] },
  starfall: { swing: [[1100, 1650, 0.08, 'triangle', 0.035], [2200, 2600, 0.14, 'sine', 0.02, 0.02]], auto: [[1760, 2640, 0.16, 'sine', 0.03]], charge: [[660, 1320, 1.0, 'sine', 0.035], [990, 1980, 1.0, 'sine', 0.025]], ult: [[2640, 880, 0.5, 'sine', 0.04], [1980, 660, 0.6, 'sine', 0.04, 0.12], [1320, 440, 0.8, 'triangle', 0.045, 0.24]] },
  infernalcrown: { swing: [[210, 90, 0.22, 'sawtooth', 0.045], [500, 150, 0.16, 'square', 0.02]], auto: [[130, 320, 0.3, 'sawtooth', 0.045]], charge: [[55, 160, 1.1, 'sawtooth', 0.07], [220, 330, 1.1, 'square', 0.015]], ult: [[70, 30, 1.6, 'sawtooth', 0.11], [330, 60, 1.0, 'square', 0.04, 0.1]] },
  wintersend: { swing: [[2400, 1500, 0.14, 'sine', 0.03], [3100, 2500, 0.1, 'triangle', 0.012, 0.03]], auto: [[1500, 2900, 0.3, 'sine', 0.03]], charge: [[300, 1200, 1.1, 'sine', 0.035], [2000, 2400, 1.1, 'triangle', 0.012]], ult: [[3200, 400, 0.8, 'triangle', 0.045], [180, 50, 1.2, 'sine', 0.1], [2600, 1300, 0.9, 'sine', 0.03, 0.25]] },
  stormcaller: { swing: [[1900, 160, 0.1, 'square', 0.03], [900, 120, 0.16, 'sawtooth', 0.03]], auto: [[2400, 90, 0.16, 'square', 0.035]], charge: [[60, 90, 1.1, 'square', 0.05], [1200, 2400, 1.1, 'sawtooth', 0.01]], ult: [[3000, 60, 0.25, 'square', 0.06], [90, 28, 1.6, 'sawtooth', 0.11, 0.05]] },
  codex: { swing: [[780, 1170, 0.1, 'sine', 0.035], [1560, 1755, 0.14, 'triangle', 0.015, 0.04]], auto: [[586, 1172, 0.2, 'triangle', 0.035]], charge: [[293, 586, 1.2, 'sine', 0.04], [440, 880, 1.2, 'triangle', 0.02]], ult: [[293, 294, 1.2, 'sine', 0.05], [440, 441, 1.2, 'sine', 0.05, 0.08], [587, 588, 1.2, 'sine', 0.045, 0.16], [1174, 300, 1.0, 'triangle', 0.03, 0.24]] },
  dragonfang: { swing: [[260, 70, 0.24, 'sawtooth', 0.06], [700, 200, 0.14, 'triangle', 0.02]], auto: [[180, 420, 0.3, 'sawtooth', 0.05]], charge: [[48, 150, 1.1, 'sawtooth', 0.08]], ult: [[140, 330, 0.5, 'sawtooth', 0.09], [330, 55, 1.4, 'sawtooth', 0.1, 0.45]] },
  eclipse: { swing: [[420, 90, 0.26, 'sine', 0.06], [840, 300, 0.2, 'triangle', 0.02]], auto: [[200, 60, 0.4, 'sine', 0.07]], charge: [[220, 55, 1.0, 'sine', 0.08], [233, 58, 1.0, 'triangle', 0.03]], ult: [[110, 27, 2.0, 'sine', 0.13], [116, 29, 2.0, 'triangle', 0.05]] },
  aetherfang: { swing: [[2093, 3136, 0.07, 'triangle', 0.025], [1046, 700, 0.1, 'sine', 0.03]], auto: [[2637, 1318, 0.18, 'triangle', 0.03]], charge: [[523, 2093, 1.0, 'triangle', 0.03]], ult: [[4186, 1046, 0.5, 'triangle', 0.035], [2093, 130, 0.9, 'sine', 0.07, 0.05], [3136, 784, 0.6, 'triangle', 0.03, 0.2]] },
  sunbreaker: { swing: [[880, 1320, 0.07, 'sawtooth', 0.022], [1760, 1320, 0.08, 'triangle', 0.02]], auto: [[660, 1320, 0.16, 'sawtooth', 0.028]], charge: [[220, 880, 1.0, 'sawtooth', 0.035], [330, 1320, 1.0, 'sine', 0.03]], ult: [[440, 110, 1.2, 'sawtooth', 0.07], [880, 220, 1.2, 'sine', 0.06], [1320, 330, 1.2, 'sine', 0.04, 0.05]] },
  oblivion: { swing: [[90, 700, 0.12, 'sine', 0.06], [1300, 60, 0.14, 'square', 0.015]], auto: [[50, 1000, 0.25, 'sine', 0.05], [1000, 45, 0.3, 'sawtooth', 0.02, 0.1]], charge: [[1200, 24, 1.5, 'sine', 0.09], [37, 41, 1.5, 'sawtooth', 0.07]], ult: [[24, 2400, 0.5, 'sine', 0.08], [2400, 20, 2.2, 'sawtooth', 0.07, 0.5], [41, 20, 2.4, 'square', 0.08, 0.5]] },
};
const CHEST = {
  drop: [[300, 90, 0.25, 'triangle', 0.08], [120, 50, 0.3, 'square', 0.04, 0.05]], rattle: [[140, 90, 0.08, 'square', 0.03]], build: [[90, 420, 1.0, 'sawtooth', 0.03], [180, 840, 1.0, 'sine', 0.03]],
  legendary: [[523, 524, 0.5, 'triangle', 0.06], [659, 660, 0.5, 'triangle', 0.06, 0.1], [784, 785, 0.9, 'triangle', 0.07, 0.2]],
  mythic: [[392, 393, 0.6, 'sine', 0.07], [587, 588, 0.6, 'triangle', 0.05, 0.1], [880, 881, 0.7, 'sine', 0.06, 0.2], [1174, 1176, 1.3, 'triangle', 0.05, 0.32], [98, 49, 1.4, 'sawtooth', 0.05]],
  secret: [[1200, 30, 1.4, 'sine', 0.1], [31, 62, 2.6, 'sawtooth', 0.08], [622, 311, 2.0, 'triangle', 0.04, 0.8], [740, 370, 2.2, 'sine', 0.05, 0.9], [2217, 55, 1.6, 'sine', 0.05, 1.1]],
  evolve: [[440, 880, 0.4, 'triangle', 0.06], [660, 1320, 0.5, 'sine', 0.05, 0.12], [880, 1760, 0.7, 'sine', 0.05, 0.24]], milestone: [[110, 440, 0.8, 'sawtooth', 0.05], [554, 1108, 1.0, 'triangle', 0.05, 0.3], [1108, 2217, 1.2, 'sine', 0.045, 0.5]],
};
const play = (list) => { for (const [f0, f1, dur, type, gain, delay = 0] of list || []) tone({ f0, f1, dur, type, gain, delay }); };
// A band-pass noise whoosh that follows the pitch of the weapon's first tone: light and high for fast blades,
// low and heavy for hammers. One sweep per swing; the tone list stays the pitch/character of the weapon.
const whoosh = (list) => {
  const [f0, f1, dur, , gain, delay = 0] = list?.[0] || [];
  if (!f0 || !dur) return;
  const c = Math.min(3200, Math.max(140, Math.sqrt(Math.max(20, f0) * Math.max(20, f1 || f0))));
  const up = (f1 || f0) >= f0;
  noise({ dur: Math.max(0.1, dur), gain: Math.min(0.07, gain * 1.1 + 0.012), f: up ? c * 0.6 : c * 1.5, f1: up ? c * 1.9 : c * 0.5, q: 1.1, delay });
};
export const weaponSound = (id, kind) => { const list = S[id]?.[kind]; play(list); if (kind === 'swing' || kind === 'auto') whoosh(list); };
export const chestSound = (kind) => play(CHEST[kind]);
