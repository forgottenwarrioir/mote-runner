// Tiny synthesized sound effects with the Web Audio API. No audio files needed.
// The context starts on the first key press, as browsers require a user gesture.

let ctx = null;
let volume = 1; // 0 = silent, 1 = full volume. Set by the lobby settings.

export function setVolume(v) {
  volume = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1));
}

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    // Sound is optional. The game still works without it.
  }
}

export function tone({ f0, f1 = f0, dur = 0.12, type = 'sine', gain = 0.07, delay = 0 }) {
  if (!ctx || volume <= 0) return;
  gain *= volume;
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  } catch {
    // Ignore a failed blip.
  }
}

export function playPickup(n) {
  const base = 560 + Math.min(n, 12) * 35;
  tone({ f0: base, f1: base * 1.5, dur: 0.14, type: 'triangle', gain: 0.08 });
  tone({ f0: base * 2, f1: base * 2.6, dur: 0.18, type: 'sine', gain: 0.045, delay: 0.05 });
}

export function playJump() {
  tone({ f0: 260, f1: 640, dur: 0.16, type: 'sine', gain: 0.06 });
}

export function playLand() {
  tone({ f0: 150, f1: 62, dur: 0.13, type: 'sine', gain: 0.09 });
}

export function playSlash(heavy = false) {
  tone({ f0: heavy ? 440 : 640, f1: heavy ? 150 : 240, dur: heavy ? 0.2 : 0.1, type: 'triangle', gain: 0.05 });
  if (heavy) {
    tone({ f0: 900, f1: 300, dur: 0.12, type: 'sine', gain: 0.035, delay: 0.03 });
    noise({ dur: 0.2, gain: 0.07, f: 1100, f1: 260, q: 0.9 });
    noise({ dur: 0.14, gain: 0.05, f: 180, q: 0.7, kind: 'lowpass' });
  } else {
    noise({ dur: 0.11, gain: 0.05, f: 900, f1: 3200, q: 1.1 });
  }
}

export function playSpin() {
  tone({ f0: 300, f1: 780, dur: 0.28, type: 'triangle', gain: 0.055 });
  tone({ f0: 600, f1: 300, dur: 0.2, type: 'sine', gain: 0.035, delay: 0.14 });
  noise({ dur: 0.3, gain: 0.055, f: 600, f1: 2400, q: 1.2 });
  noise({ dur: 0.18, gain: 0.03, f: 2400, f1: 700, q: 1.2, delay: 0.16 });
}

export function playHit() {
  tone({ f0: 250, f1: 120, dur: 0.09, type: 'square', gain: 0.045 });
  noise({ dur: 0.08, gain: 0.06, f: 700, f1: 180, q: 0.7, kind: 'lowpass' });
}

export function playEnemyDie() {
  tone({ f0: 540, f1: 110, dur: 0.3, type: 'sawtooth', gain: 0.045 });
  tone({ f0: 800, f1: 220, dur: 0.22, type: 'triangle', gain: 0.04, delay: 0.04 });
}

export function playHurt() {
  tone({ f0: 210, f1: 70, dur: 0.2, type: 'square', gain: 0.055 });
}

export function playWaveStart() {
  tone({ f0: 330, f1: 494, dur: 0.2, type: 'triangle', gain: 0.06 });
  tone({ f0: 494, f1: 660, dur: 0.24, type: 'triangle', gain: 0.055, delay: 0.13 });
}

export function playWaveClear() {
  [659.25, 783.99, 987.77].forEach((f, i) =>
    tone({ f0: f, dur: 0.22, type: 'sine', gain: 0.06, delay: i * 0.09 }),
  );
}

export function playFire() {
  tone({ f0: 190, f1: 560, dur: 0.2, type: 'sawtooth', gain: 0.045 });
}

export function playFireBoom() {
  tone({ f0: 170, f1: 48, dur: 0.32, type: 'sine', gain: 0.1 });
  tone({ f0: 95, f1: 40, dur: 0.24, type: 'square', gain: 0.04 });
}

export function playZap() {
  tone({ f0: 1500, f1: 380, dur: 0.09, type: 'square', gain: 0.035 });
  tone({ f0: 900, f1: 2200, dur: 0.07, type: 'sawtooth', gain: 0.03, delay: 0.05 });
}

export function playNova() {
  tone({ f0: 230, f1: 70, dur: 0.36, type: 'triangle', gain: 0.09 });
  tone({ f0: 700, f1: 180, dur: 0.2, type: 'sine', gain: 0.04 });
}

export function playBlade() {
  tone({ f0: 1150, f1: 620, dur: 0.055, type: 'triangle', gain: 0.03 });
}

export function playCast() {
  tone({ f0: 600, f1: 150, dur: 0.3, type: 'sawtooth', gain: 0.03 });
}

export function playLevelUp() {
  [392, 523.25, 659.25, 783.99].forEach((f, i) =>
    tone({ f0: f, dur: 0.2, type: 'triangle', gain: 0.07, delay: i * 0.09 }),
  );
}

export function playSkillPick() {
  tone({ f0: 659.25, f1: 987.77, dur: 0.16, type: 'sine', gain: 0.07 });
}

export function playBossIntro() {
  // Deep horn, then a bright warning chord.
  tone({ f0: 82, f1: 110, dur: 0.7, type: 'sawtooth', gain: 0.09 });
  tone({ f0: 123, f1: 165, dur: 0.7, type: 'square', gain: 0.05, delay: 0.1 });
  [392, 523.25, 659.25].forEach((f, i) =>
    tone({ f0: f, dur: 0.4, type: 'triangle', gain: 0.06, delay: 0.75 + i * 0.05 }),
  );
}

export function playBossRoar() {
  tone({ f0: 140, f1: 55, dur: 0.6, type: 'sawtooth', gain: 0.08 });
  tone({ f0: 70, f1: 40, dur: 0.7, type: 'square', gain: 0.045, delay: 0.05 });
}

export function playBossDie() {
  tone({ f0: 300, f1: 40, dur: 1.2, type: 'sawtooth', gain: 0.1 });
  tone({ f0: 150, f1: 30, dur: 1.4, type: 'square', gain: 0.055, delay: 0.15 });
  [523.25, 392, 261.63].forEach((f, i) =>
    tone({ f0: f, f1: f * 0.5, dur: 0.5, type: 'triangle', gain: 0.06, delay: 0.9 + i * 0.18 }),
  );
}

export function playWin() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
    tone({ f0: f, dur: 0.26, type: 'triangle', gain: 0.075, delay: i * 0.12 }),
  );
  tone({ f0: 1046.5, dur: 0.6, type: 'sine', gain: 0.05, delay: 0.5 });
}

// ---------------------------------------------------------------------------
// Boss voices. Each boss has its own sound identity built from a short profile:
// base pitch, oscillator colour, a noise texture (fire crackle, ice hiss, static)
// and a chord for its special. playBossSound(id, kind) is the integration point:
// kind = intro | roar | attack | heavy | cast | special | phase | hurt | die | ambient.
// To use recorded audio instead, load it here and play it for the same kinds.
// ---------------------------------------------------------------------------
const BOSS_VOICE = {
  devourer:      { base: 55,  type: 'sawtooth', noise: 'low',    chord: [110, 131, 165] },
  infernal:      { base: 70,  type: 'sawtooth', noise: 'crackle', chord: [147, 175, 220] },
  voidking:      { base: 98,  type: 'sine',     noise: 'whoosh', chord: [196, 233, 277], warble: 9 },
  colossus:      { base: 41,  type: 'square',   noise: 'rumble', chord: [82, 98, 123] },
  worldender:    { base: 49,  type: 'sawtooth', noise: 'whoosh', chord: [98, 147, 185, 247], warble: 4 },
  plague:        { base: 120, type: 'square',   noise: 'hiss',   chord: [185, 196, 233], warble: 14 },
  celestial:     { base: 220, type: 'triangle', noise: 'chime',  chord: [440, 554, 659, 880] },
  frost:         { base: 65,  type: 'triangle', noise: 'hiss',   chord: [262, 330, 392] },
  storm:         { base: 110, type: 'sawtooth', noise: 'static', chord: [220, 277, 330], warble: 20 },
  bloodrevenant: { base: 92,  type: 'sawtooth', noise: 'slash',  chord: [185, 220, 262] },
  crystal:       { base: 175, type: 'triangle', noise: 'chime',  chord: [523, 659, 784, 1047] },
  nightmare:     { base: 62,  type: 'sine',     noise: 'whoosh', chord: [124, 131, 185], warble: 6 },
  dreadnought:   { base: 52,  type: 'square',   noise: 'static', chord: [104, 156, 208] },
  souleater:     { base: 130, type: 'sine',     noise: 'whoosh', chord: [262, 311, 392], warble: 7 },
  abyssal:       { base: 38,  type: 'sawtooth', noise: 'rumble', chord: [76, 114, 152, 228] },
};

// Procedural noise burst: t = Math.random() * 2 - 1 with a band-pass/low-pass/high-pass filter.
// f is the start filter frequency, f1 the end frequency for a sweep (f1 = f: no sweep).
// Great for sword whooshes, impacts, hiss, rumble and fire crackle - no audio files needed.
export function noise({ dur = 0.3, gain = 0.06, delay = 0, f = 1200, f1 = f, q = 0.8, kind = 'bandpass' }) {
  if (!ctx || volume <= 0) return;
  try {
    const t0 = ctx.currentTime + delay;
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const flt = ctx.createBiquadFilter(); flt.type = kind; flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(20, f), t0);
    if (f1 !== f) flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain * volume, t0 + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt).connect(g).connect(ctx.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  } catch { /* optional */ }
}

// Boss voice noise textures still use the old call shape (f, no sweep).
function noiseBurst(o) { noise(o); }

function texture(v, dur, gain, delay = 0) {
  switch (v.noise) {
    case 'crackle': for (let i = 0; i < 4; i++) noiseBurst({ dur: 0.08, gain, f: 2500 + i * 600, q: 2, delay: delay + i * dur / 5 }); break;
    case 'hiss': noiseBurst({ dur, gain: gain * 0.8, f: 5000, q: 0.6, kind: 'highpass', delay }); break;
    case 'static': for (let i = 0; i < 6; i++) noiseBurst({ dur: 0.04, gain, f: 3500, q: 3, delay: delay + i * dur / 7 }); break;
    case 'chime': [3, 4, 5].forEach((m, i) => tone({ f0: v.base * m * 2, dur: dur * 1.4, type: 'sine', gain: gain * 0.5, delay: delay + i * 0.04 })); break;
    case 'rumble': noiseBurst({ dur: dur * 1.3, gain: gain * 1.4, f: 120, q: 0.7, kind: 'lowpass', delay }); break;
    case 'slash': noiseBurst({ dur: 0.18, gain, f: 2600, f1: 900, q: 1.2, delay }); break;
    case 'whoosh': noiseBurst({ dur, gain: gain * 0.9, f: 600, q: 0.5, delay }); break;
    default: noiseBurst({ dur, gain: gain * 0.8, f: 300, q: 0.6, kind: 'lowpass', delay });
  }
}

export function playBossSound(id, kind) {
  const v = BOSS_VOICE[id];
  if (!v) return false;
  const b = v.base, w = v.warble || 0;
  switch (kind) {
    case 'intro':
      tone({ f0: b, f1: b * 1.5, dur: 0.9, type: v.type, gain: 0.09 });
      v.chord.forEach((f, i) => tone({ f0: f, dur: 0.6, type: 'triangle', gain: 0.05, delay: 0.8 + i * 0.06 }));
      texture(v, 0.9, 0.05, 0.1);
      break;
    case 'roar':
      tone({ f0: b * 2.6 + w, f1: b, dur: 0.65, type: v.type, gain: 0.08 });
      tone({ f0: b * 1.3, f1: b * 0.7, dur: 0.7, type: 'square', gain: 0.04, delay: 0.05 });
      texture(v, 0.6, 0.05);
      break;
    case 'attack': tone({ f0: b * 4, f1: b * 2, dur: 0.15, type: v.type, gain: 0.05 }); texture(v, 0.18, 0.05); break;
    case 'heavy': tone({ f0: b * 2, f1: b * 0.6, dur: 0.45, type: v.type, gain: 0.08 }); texture(v, 0.4, 0.07); break;
    case 'cast': tone({ f0: b * 3, f1: b * 5 + w * 4, dur: 0.3, type: 'triangle', gain: 0.05 }); texture(v, 0.3, 0.04); break;
    case 'special':
      tone({ f0: b, f1: b * 2, dur: 1.2, type: v.type, gain: 0.07 });
      v.chord.forEach((f, i) => tone({ f0: f, f1: f * 1.02, dur: 1.0, type: 'triangle', gain: 0.04, delay: 0.2 + i * 0.08 }));
      texture(v, 1.2, 0.05, 0.1);
      break;
    case 'phase':
      tone({ f0: b * 3, f1: b * 0.8, dur: 1.0, type: v.type, gain: 0.09 });
      v.chord.slice().reverse().forEach((f, i) => tone({ f0: f, dur: 0.5, type: 'square', gain: 0.03, delay: 0.5 + i * 0.07 }));
      texture(v, 0.9, 0.06);
      break;
    case 'hurt': tone({ f0: b * 3, f1: b * 2.2, dur: 0.12, type: v.type, gain: 0.03 }); break;
    case 'die':
      tone({ f0: b * 4, f1: b * 0.5, dur: 1.4, type: v.type, gain: 0.1 });
      texture(v, 1.4, 0.07);
      v.chord.slice().reverse().forEach((f, i) => tone({ f0: f, f1: f * 0.5, dur: 0.5, type: 'triangle', gain: 0.05, delay: 1.0 + i * 0.16 }));
      break;
    case 'ambient': tone({ f0: b * 0.9, f1: b * 1.05, dur: 1.6, type: 'sine', gain: 0.025 }); texture(v, 1.2, 0.015); break;
    default: return false;
  }
  return true;
}
