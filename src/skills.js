// Runtime logic for the level-up skills.
// The ability and ultimate definitions live in ./abilities/, one file each, grouped by
// category (auto, passive, ultimates). Each definition has its own description.
// Each level-up offers three cards. You pick one. Taking the same card again levels it up.
// Skills have a tier (1 common, 2 rare, 3 epic). Better skills start rare, and their
// chance to appear grows faster as your level goes up.
// Automatic abilities fire on their own when their cooldown is ready. Passive abilities
// work on their own too. Ultimates fire when the player presses Q/E or the Ultimate button.
// Every level makes an active skill bigger, stronger and faster, and some levels add
// extra fireballs or meteors.

import * as THREE from 'three';
import { makeGlowTexture } from './vfx.js';

// Ability and ultimate definitions live in ./abilities/, one file each, grouped by
// category (auto, passive, ultimates), with a description on each one.
// Re-export the lists here so code that imports from skills.js keeps working.
import { SKILLS, ACTIVE_SKILLS, PASSIVE_SKILLS, ULTIMATE_SKILLS, BY_ID } from './abilities/index.js';
export { SKILLS, ACTIVE_SKILLS, PASSIVE_SKILLS, ULTIMATE_SKILLS };

// Chance weight of a skill at a player level. Better skills (higher tier) are rare at
// low level, but the level bonus grows with tier, so they show up more often later.
export function skillWeight(def, playerLevel) {
  return def.base * (1 + 0.15 * (playerLevel - 1) * def.tier);
}

// Pick up to `count` different skills to offer as cards. Maxed skills are left out.
// `allow(id)` (optional) hides skills that cannot be used right now (weapon-bound
// spells whose weapon is not equipped).
export function rollChoices(playerLevel, levels, count = 3, rnd = Math.random, allow = null) {
  const pool = SKILLS.filter((s) => (levels[s.id] || 0) < (s.max ?? Infinity) && (!allow || allow(s.id)));
  const out = [];
  while (out.length < count && pool.length) {
    let total = 0;
    for (const s of pool) total += skillWeight(s, playerLevel);
    let r = rnd() * total;
    let idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= skillWeight(pool[i], playerLevel);
      if (r <= 0) { idx = i; break; }
    }
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

// ---------- small helpers ----------
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function makeTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- procedural effect textures ----------
let sharedTex = null;
function getTextures() {
  if (sharedTex) return sharedTex;

  // Star flare for impacts and lightning hits.
  const flareTex = makeTex(128, 128, (g, s) => {
    const c = s / 2;
    const grad = g.createRadialGradient(c, c, 0, c, c, c * 0.52);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.22, 'rgba(255,244,214,0.85)');
    grad.addColorStop(0.6, 'rgba(255,206,130,0.22)');
    grad.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'lighter';
    const spike = (angle, len, thick) => {
      g.save();
      g.translate(c, c);
      g.rotate(angle);
      const lg = g.createLinearGradient(0, 0, len, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0.95)');
      lg.addColorStop(0.35, 'rgba(255,236,196,0.5)');
      lg.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(0, -thick); g.lineTo(len, 0); g.lineTo(0, thick);
      g.closePath();
      g.fill();
      g.restore();
    };
    for (let i = 0; i < 4; i++) spike((i * Math.PI) / 2, c * 0.98, 4.2);
    for (let i = 0; i < 4; i++) spike(Math.PI / 4 + (i * Math.PI) / 2, c * 0.58, 2.4);
  });

  // Hot blob for embers and flame tongues.
  const flameTex = makeTex(64, 64, (g, s) => {
    const c = s / 2;
    const grad = g.createRadialGradient(c, c * 1.08, 0, c, c, c);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,246,204,0.95)');
    grad.addColorStop(0.55, 'rgba(255,186,88,0.55)');
    grad.addColorStop(0.82, 'rgba(255,112,30,0.2)');
    grad.addColorStop(1, 'rgba(255,80,10,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });

  // Billowing smoke puff: a cluster of soft blobs.
  const smokeTex = makeTex(128, 128, (g, s) => {
    const rnd = mulberry32(7);
    for (let i = 0; i < 10; i++) {
      const x = s * 0.5 + (rnd() - 0.5) * s * 0.4;
      const y = s * 0.5 + (rnd() - 0.5) * s * 0.4;
      const r = s * (0.2 + rnd() * 0.17);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.32)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.17)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
    }
  });

  // Soft ring for shockwaves on the ground.
  const ringTex = makeTex(256, 256, (g, s) => {
    const c = s / 2;
    const gr = g.createRadialGradient(c, c, c * 0.5, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    gr.addColorStop(0.78, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.88, 'rgba(255,255,255,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });

  // Fantasy rune circle for ground magic, meteor warnings and blast marks.
  const runeTex = makeTex(256, 256, (g, s) => {
    const c = s / 2;
    g.strokeStyle = 'rgba(255,255,255,1)';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const circle = (r, lw) => { g.lineWidth = lw; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); };
    circle(118, 6); circle(110, 2); circle(80, 3); circle(74, 1.5); circle(22, 4);
    const poly = (r, sides, rot) => {
      g.lineWidth = 3;
      g.beginPath();
      for (let i = 0; i <= sides; i++) {
        const a = rot + (i / sides) * Math.PI * 2;
        const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    };
    poly(104, 4, Math.PI / 4); poly(104, 4, 0);
    poly(74, 3, -Math.PI / 2); poly(74, 3, Math.PI / 2);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.lineWidth = i % 3 === 0 ? 4 : 2;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 82, c + Math.sin(a) * 82);
      g.lineTo(c + Math.cos(a) * 107, c + Math.sin(a) * 107);
      g.stroke();
    }
    const rnd = mulberry32(31);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      g.save();
      g.translate(c + Math.cos(a) * 50, c + Math.sin(a) * 50);
      g.rotate(a + Math.PI / 2);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-8, -8 + rnd() * 6);
      g.lineTo((rnd() - 0.5) * 16, rnd() * 16 - 8);
      g.lineTo(rnd() * 16 - 8, 8);
      if (rnd() > 0.5) { g.moveTo(-8, 8); g.lineTo(-8, -8); }
      g.stroke();
      g.restore();
    }
  });

  // Scorch mark left on the grass after a blast.
  const scorchTex = makeTex(128, 128, (g, s) => {
    const c = s / 2;
    const rnd = mulberry32(11);
    for (let i = 0; i < 7; i++) {
      const x = c + (rnd() - 0.5) * s * 0.24;
      const y = c + (rnd() - 0.5) * s * 0.24;
      const r = s * (0.26 + rnd() * 0.18);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(16,10,8,0.62)');
      gr.addColorStop(0.6, 'rgba(22,14,10,0.42)');
      gr.addColorStop(1, 'rgba(30,20,14,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
    }
  });

  // Streaky energy wall for the Thunder Ring shock dome.
  const wallTex = makeTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.22)');
    gr.addColorStop(0.85, 'rgba(255,255,255,0.85)');
    gr.addColorStop(1, 'rgba(255,255,255,0.95)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    const rnd = mulberry32(5);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const x = rnd() * w;
      const top = rnd() * h * 0.55;
      const lg = g.createLinearGradient(0, top, 0, h);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(1, 'rgba(255,255,255,0.45)');
      g.fillStyle = lg;
      g.fillRect(x, top, 1 + rnd() * 2.5, h - top);
    }
  });

  // Burnt crater left by a meteor: dark pit, cracked rim, charred stones and faint embers.
  const craterTex = makeTex(512, 512, (g, s) => {
    const c = s / 2, R = s * 0.47;
    const rnd = mulberry32(77);
    const blob = (rOuter, jag, stops) => {
      const gr = g.createRadialGradient(c, c, 0, c, c, rOuter);
      for (const [p, col] of stops) gr.addColorStop(p, col);
      g.fillStyle = gr;
      g.beginPath();
      const n = 44;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const j = 1 + Math.sin(a * 9 + 0.7) * 0.03 + (rnd() - 0.5) * jag;
        const x = c + Math.cos(a) * rOuter * j, y = c + Math.sin(a) * rOuter * j;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
      g.fill();
    };
    // Scorched ground fading out into the grass.
    blob(R, 0.035, [[0, 'rgba(26,18,14,0.9)'], [0.5, 'rgba(26,18,14,0.9)'], [0.66, 'rgba(30,20,14,0.62)'], [0.86, 'rgba(24,16,12,0.85)'], [0.96, 'rgba(28,18,12,0.4)'], [1, 'rgba(30,20,14,0)']]);
    // The pit: near-black centre, warm charred walls.
    const pit = g.createRadialGradient(c, c, 0, c, c, R * 0.76);
    pit.addColorStop(0, 'rgba(7,6,7,0.98)');
    pit.addColorStop(0.4, 'rgba(18,12,10,0.97)');
    pit.addColorStop(0.7, 'rgba(52,31,18,0.96)');
    pit.addColorStop(0.9, 'rgba(104,60,28,0.92)');
    pit.addColorStop(1, 'rgba(40,25,16,0)');
    g.fillStyle = pit;
    g.beginPath();
    const n2 = 40;
    for (let i = 0; i <= n2; i++) {
      const a = (i / n2) * Math.PI * 2;
      const j = 1 + Math.sin(a * 7 + 1.3) * 0.05 + (rnd() - 0.5) * 0.05;
      const x = c + Math.cos(a) * R * 0.82 * j, y = c + Math.sin(a) * R * 0.82 * j;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
    g.fill();
    // Cracks running out from the pit, each with a faint hot lip.
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < 24; i++) {
      const a0 = (i / 24) * Math.PI * 2 + rnd() * 0.2;
      let rr = R * (0.16 + rnd() * 0.14), a = a0;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
      const end = R * (0.84 + rnd() * 0.14);
      while (rr < end) {
        rr += R * (0.07 + rnd() * 0.09);
        a += (rnd() - 0.5) * 0.18;
        g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
      }
      g.lineWidth = 2.5 + rnd() * 3.5;
      g.strokeStyle = 'rgba(5,4,5,0.82)';
      g.stroke();
      g.lineWidth = 1.3;
      g.strokeStyle = 'rgba(255,120,36,0.2)';
      g.stroke();
    }
    // A few embers still glowing in the pit.
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 28; i++) {
      const a = rnd() * Math.PI * 2, rr = R * (0.12 + rnd() * 0.58);
      const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr, rad = 2 + rnd() * 6;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,150,60,0.5)');
      gr.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    // Charred stones kicked up around the rim.
    for (let i = 0; i < 30; i++) {

      const a = (i / 30) * Math.PI * 2 + (rnd() - 0.5) * 0.2;
      const rr = R * (0.8 + rnd() * 0.11);
      g.save();
      g.translate(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
      g.rotate(a + Math.PI / 2 + (rnd() - 0.5) * 0.7);
      const w = s * (0.028 + rnd() * 0.034), h = s * (0.02 + rnd() * 0.028);
      g.beginPath();
      g.moveTo(-w, 0); g.lineTo(-w * 0.5, -h); g.lineTo(w * 0.5, -h * 0.8); g.lineTo(w, h * 0.1); g.lineTo(w * 0.3, h * 0.5); g.lineTo(-w * 0.5, h * 0.4);
      g.closePath();
      g.fillStyle = i % 3 === 0 ? 'rgba(46,35,30,0.96)' : 'rgba(30,23,20,0.96)';
      g.fill();
      g.strokeStyle = 'rgba(126,92,66,0.5)';
      g.lineWidth = 2;
      g.stroke();
      g.restore();
    }
  });

  // Ice crystal flake: delicate frost pattern for frostNova and cold skills.
  const iceTex = makeTex(256, 256, (g, s) => {
    const c = s / 2;
    g.strokeStyle = 'rgba(220,240,255,1)';
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let arm = 0; arm < 6; arm++) {
      const base = (arm / 6) * Math.PI * 2;
      const len = c * 0.9;
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(base) * len, c + Math.sin(base) * len); g.stroke();
      for (let b = 0; b < 3; b++) {
        const t = 0.35 + b * 0.3;
        const bx = c + Math.cos(base) * len * t, by = c + Math.sin(base) * len * t;
        const ba = base + Math.PI / 2;
        const bl = c * 0.22;
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(bx - Math.cos(ba) * bl * 0.5, by - Math.sin(ba) * bl * 0.5); g.lineTo(bx + Math.cos(ba) * bl * 0.5, by + Math.sin(ba) * bl * 0.5); g.stroke();
        g.beginPath(); g.moveTo(bx - Math.cos(ba) * bl * 0.5, by - Math.sin(ba) * bl * 0.5); g.lineTo(bx - Math.cos(base) * bl * 0.5, by - Math.sin(base) * bl * 0.5); g.stroke();
      }
    }
    g.beginPath(); g.arc(c, c, c * 0.18, 0, Math.PI * 2); g.fillStyle = 'rgba(220,240,255,0.9)'; g.fill();
  });

  // Void vortex: deep indigo/purple swirling energy for void/gravity/singularity/reality skills.
  const voidTex = makeTex(256, 256, (g, s) => {
    const c = s / 2;
    const rnd = mulberry32(99);
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, 'rgba(60,40,120,1)');
    grad.addColorStop(0.45, 'rgba(30,15,70,0.85)');
    grad.addColorStop(0.8, 'rgba(12,8,40,0.5)');
    grad.addColorStop(1, 'rgba(5,4,25,0)');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rnd() * 0.4;
      const r1 = c * (0.3 + rnd() * 0.2);
      const r2 = c * (0.85 + rnd() * 0.15);
      const lg = g.createLinearGradient(c + Math.cos(a) * r1, c + Math.sin(a) * r1, c + Math.cos(a) * r2, c + Math.sin(a) * r2);
      lg.addColorStop(0, 'rgba(120,90,255,0.35)');
      lg.addColorStop(1, 'rgba(120,90,255,0)');
      g.strokeStyle = lg; g.lineWidth = 3 + rnd() * 2;
      g.beginPath(); g.arc(c, c, c * 0.35 + rnd() * 0.2, a - 0.5, a + 0.5); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  });

  // Volt bolt: jagged yellow-white lightning for lightning/thunderGod.
  const voltTex = makeTex(128, 256, (g, w, h) => {
    const c = w / 2, ch = h / 2;
    g.fillStyle = 'rgba(255,255,255,0)'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    const bolt = (x, y, len, wid, ang) => {
      const lg = g.createLinearGradient(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      lg.addColorStop(0, 'rgba(255,255,220,0.95)');
      lg.addColorStop(0.5, 'rgba(255,240,120,0.55)');
      lg.addColorStop(1, 'rgba(200,220,255,0)');
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(x, y - wid);
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len - wid * 0.4);
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len + wid * 0.4);
      g.lineTo(x, y + wid);
      g.closePath(); g.fill();
    };
    for (let i = 0; i < 3; i++) {
      const a = (Math.random() - 0.5) * 0.8;
      bolt(c - 8, ch - h * 0.45 + i * h * 0.3, h * 0.5, 5 + i * 2, a);
    }
    g.globalCompositeOperation = 'source-over';
  });

  // Toxic cloud: sickly green/yellow for toxicEvolution.
  const toxicTex = makeTex(128, 128, (g, s) => {
    const c = s / 2;
    const rnd = mulberry32(42);
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, 'rgba(180,230,120,0.9)');
    grad.addColorStop(0.45, 'rgba(100,180,60,0.6)');
    grad.addColorStop(0.8, 'rgba(50,110,40,0.25)');
    grad.addColorStop(1, 'rgba(30,70,25,0)');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) {
      const x = c + (rnd() - 0.5) * s * 0.5;
      const y = c + (rnd() - 0.5) * s * 0.5;
      const r = s * (0.18 + rnd() * 0.15);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(220,255,150,0.35)');
      gr.addColorStop(1, 'rgba(220,255,150,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
    g.globalCompositeOperation = 'source-over';
  });

  // Celestial burst: gold/white radiant for celestialJudgement/phoenixRebirth.
  const celestialTex = makeTex(256, 256, (g, s) => {
    const c = s / 2;
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, 'rgba(255,245,180,1)');
    grad.addColorStop(0.3, 'rgba(255,210,90,0.8)');
    grad.addColorStop(0.65, 'rgba(255,160,40,0.35)');
    grad.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = c * 0.95;
      const lg = g.createLinearGradient(c, c, c + Math.cos(a) * len, c + Math.sin(a) * len);
      lg.addColorStop(0, 'rgba(255,255,200,0.9)');
      lg.addColorStop(1, 'rgba(255,200,60,0)');
      g.fillStyle = lg;
      g.beginPath(); g.moveTo(c, c - 3); g.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len - 3); g.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len + 3); g.lineTo(c, c + 3); g.closePath(); g.fill();
    }
    g.beginPath(); g.arc(c, c, c * 0.25, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,220,0.95)'; g.fill();
    g.globalCompositeOperation = 'source-over';
  });

  // Arcane energy: unstable violet/pink for arcane/soul/blood skills.
  const arcaneTex = makeTex(128, 128, (g, s) => {
    const c = s / 2;
    const rnd = mulberry32(77);
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, 'rgba(220,140,255,0.95)');
    grad.addColorStop(0.45, 'rgba(140,80,220,0.65)');
    grad.addColorStop(0.8, 'rgba(80,40,140,0.3)');
    grad.addColorStop(1, 'rgba(50,20,90,0)');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2;
      const r = c * (0.3 + rnd() * 0.4);
      const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      const gr = g.createRadialGradient(x, y, 0, x, y, c * 0.15);
      gr.addColorStop(0, 'rgba(240,180,255,0.45)');
      gr.addColorStop(1, 'rgba(240,180,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
    g.globalCompositeOperation = 'source-over';
  });

  sharedTex = { flareTex, flameTex, smokeTex, ringTex, runeTex, scorchTex, wallTex, craterTex, iceTex, voidTex, voltTex, toxicTex, celestialTex, arcaneTex };
  return sharedTex;
}

const FIRE_SPEED_MIN = 17;
const BLAST_VFX = { count: 22, delay: 0, speed: 5.6, up: 3.6, sparkLife: 0.55, size: 1, grav: 11, ring: true, ringLife: 0.42, ringScale: 3.8, halo: true, haloLife: 0.3, haloSize: 3.2, light: 0 };
const BIG_BLAST_VFX = { ...BLAST_VFX, count: 30, speed: 6.6, up: 4.4, ringScale: 5.2, haloSize: 4.6 };

// Palette (hex) for particles. Hot -> cool.
const HOT_WHITE = 0xfff4d0, HOT_YELLOW = 0xffd35a, HOT_ORANGE = 0xff8a2a, HOT_RED = 0xff3a0c, HOT_DEEP = 0x8a1a06;
const ICE_WHITE = 0xeefaff, ICE_BLUE = 0x8fd4ff, ICE_DEEP = 0x2a6cff;
const SMOKE_LIGHT = 0x5a5049, SMOKE_DARK = 0x1b1919;

// Element palettes for boom() explosions. Keys: sparkC0, sparkC1, bloomC0, bloomC1, flare, shock,
// rune, fill, smokeC0, smokeC1, emberC0, emberC1, light.
const PALETTE_FIRE = {
  sparkC0: HOT_WHITE, sparkC1: HOT_YELLOW, bloomC0: 0xffe6a8, bloomC1: 0xff5a10, flare: 0xffc070,
  shock: 0xff9a40, rune: 0xff7a22, fill: 0xff8a2e, smokeC0: SMOKE_LIGHT, smokeC1: SMOKE_DARK,
  emberC0: HOT_YELLOW, emberC1: HOT_RED, light: 0xff8a2e,
};
const PALETTE_ICE = {
  sparkC0: ICE_WHITE, sparkC1: ICE_BLUE, bloomC0: 0xeefaff, bloomC1: 0x3a8ee6, flare: 0xbfe6ff,
  shock: 0x8fd4ff, rune: 0x2a6cff, fill: 0x5aa8ff, smokeC0: 0x9fb3d6, smokeC1: 0x4a6fa5,
  emberC0: ICE_WHITE, emberC1: ICE_DEEP, light: 0x8fd4ff,
};
const PALETTE_VOID = {
  sparkC0: 0xb0a8f0, sparkC1: 0x6a4c93, bloomC0: 0x8a6fb0, bloomC1: 0x3a2e4a, flare: 0x9f7aea,
  shock: 0x6a4c93, rune: 0x4a2a8a, fill: 0x6a4c93, smokeC0: 0x3a2e4a, smokeC1: 0x1a142a,
  emberC0: 0xb0a8f0, emberC1: 0x4a2a8a, light: 0x6a4c93,
};
const PALETTE_VOLT = {
  sparkC0: 0xfff4d0, sparkC1: 0xffd35a, bloomC0: 0xfff4d0, bloomC1: 0x1a4cff, flare: 0xfff4d0,
  shock: 0xfff4d0, rune: 0x1a4cff, fill: 0x00f0ff, smokeC0: 0x3a3a4a, smokeC1: 0x1a1a2a,
  emberC0: 0xfff4d0, emberC1: 0x1a4cff, light: 0x00f0ff,
};
const PALETTE_TOXIC = {
  sparkC0: 0xd4ff9a, sparkC1: 0x6ad04a, bloomC0: 0xa8e06a, bloomC1: 0x33aa44, flare: 0x6ad04a,
  shock: 0x6ad04a, rune: 0x2d8a22, fill: 0x33aa44, smokeC0: 0x6a8a4a, smokeC1: 0x2a4a2a,
  emberC0: 0xd4ff9a, emberC1: 0x2d8a22, light: 0x6ad04a,
};
const PALETTE_CELESTIAL = {
  sparkC0: 0xfff4d0, sparkC1: 0xffd35a, bloomC0: 0xffe6a8, bloomC1: 0xff8a2a, flare: 0xfff4d0,
  shock: 0xfff4d0, rune: 0xffd35a, fill: 0xffd35a, smokeC0: 0xd6b85a, smokeC1: 0x8a5a2a,
  emberC0: 0xfff4d0, emberC1: 0xff8a2a, light: 0xffd35a,
};
const PALETTE_ARCANE = {
  sparkC0: 0xe0a8ff, sparkC1: 0x6a4c93, bloomC0: 0xb0a8f0, bloomC1: 0x4a2a8a, flare: 0xd4a8ff,
  shock: 0xb0a8f0, rune: 0x6a2a93, fill: 0xb0a8f0, smokeC0: 0x4a2a8a, smokeC1: 0x1a142a,
  emberC0: 0xe0a8ff, emberC1: 0x6a2a93, light: 0xb0a8f0,
};

const BOLT_PTS = 33;
const BOLT_LEVELS = 5;

function aliveList(ctx) {
  return ctx.enemies.list.filter((e) => e.alive);
}

function boltPoints(ax, ay, az, bx, by, bz) {
  let pts = [[ax, ay, az], [bx, by, bz]];
  let offset = Math.hypot(bx - ax, by - ay, bz - az) * 0.2;
  for (let lvl = 0; lvl < BOLT_LEVELS; lvl++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      next.push([
        (a[0] + b[0]) / 2 + (Math.random() - 0.5) * offset * 2,
        (a[1] + b[1]) / 2 + (Math.random() - 0.5) * offset * 1.1,
        (a[2] + b[2]) / 2 + (Math.random() - 0.5) * offset * 2,
      ], b);
    }
    pts = next;
    offset *= 0.55;
  }
  return pts;
}

// ctx: { player, enemies, vfx, fieldRadius, groundAt(x, z), hitEnemy(e, dmg, kx, kz), sound(name), addTrauma(n), reducedMotion }
export function createSkills(scene, ctx) {
  const levels = {};
  // Weapon-bound spell gate: setSpellGate((id) => boolean) says if the equipped
  // weapon can use spell `id`. Spells stay learned when the weapon changes; they
  // are just unavailable until the right weapon is equipped again.
  let spellGate = null;
  function gateOk(id) { return !spellGate || !!spellGate(id); }
  // Learned and allowed right now.
  function canUse(id) { return (levels[id] || 0) > 0 && gateOk(id); }
  // Level to use in runtime checks: 0 when the spell is not learned or not allowed.
  function usable(id) { return canUse(id) ? levels[id] : 0; }
  const cooldowns = { fireball: 0, lightning: 0, ring: 0, meteor: 0, voidRift: 0, chronoShift: 0, thunderGod: 0, frostNova: 0, gravityWell: 0, plasmaBeam: 0, bladeTempest: 0 };
  let clock = 0;
  let orbitAngle = 0;
  let lastBladeSfx = -1;
  let bladeReadyAt = new WeakMap();
  // ---------- new ability state ----------
  const ultimateCooldowns = {};
  const rifts = [];      // {x,z,r,pull,dmg,life,age}
  const wells = [];      // gravity wells
  const beams = [];      // plasma beams {x,z,tx,tz,life,age,dmg,width}
  const tempestBlades = []; // orbiting blades {angle,life,dmg}
  const toxicClouds = [];   // {x,z,r,life,age,dot}
  const clones = [];   // shadow clones {angle,offset,dmg,life}
  let arcaneEnergy = 0;
  let arcaneActiveUntil = 0;
  let absorptionStored = 0;
let cloneOrbit = 0;
let orbitFxLevel = 0, orbitFxHandle = null, cloneFxAt = 0, cloneFxCount = 0, walkerFxOn = false;
let dimensionWalkerT = 0;
let toxicTimer = 0;
  const glowTex = makeGlowTexture();
  const T = getTextures();
  const reduced = !!ctx.reducedMotion;
  const fxScale = reduced ? 0.6 : 1;

  const def = (id) => BY_ID[id];
  // New ability effects (src/abilities/vfx via vfx-bridge.js). Mechanics stay here.
  const FX = ctx.abilityFx;
  const fx = (id, ev, d = {}) => FX ? FX.trigger(id, ev, { level: levels[id] || 1, ...d }) : null;
  const P = (x, z) => (FX ? FX.P(x, z, ctx.groundAt ? ctx.groundAt(x, z) : 0) : null);
  const nearestN = (x, z, n) => aliveList(ctx).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, n).map((e) => P(e.x, e.z));
  const alive = () => aliveList(ctx);
  // Ground height, so ground effects sit on the hills as well as the flat field.
  const gY = (x, z) => (ctx.groundAt ? ctx.groundAt(x, z) : 0);

  // Scratch objects for particle colours.
  const _ca = new THREE.Color();
  const _cb = new THREE.Color();

  function glowSprite(color, scale, opacity = 0.92) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color, blending: THREE.AdditiveBlending,
      transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity,
    }));
    s.scale.setScalar(scale);
    return s;
  }

  // =====================================================================
  // Pooled point lights: fireball flight, falling meteors and every impact.
  // =====================================================================
  const LIGHT_SLOTS = 5;
  const lights = [];
  for (let i = 0; i < LIGHT_SLOTS; i++) {
    const light = new THREE.PointLight(0xffffff, 0, 12, 2);
    light.position.set(0, 1, 0);
    scene.add(light);
    lights.push({ light, owner: null, active: false, age: 0, life: 0, peak: 0 });
  }
  function claimLight(owner, color, peak, distance = 11) {
    let best = lights[0], bestScore = Infinity;
    for (const s of lights) {
      let score;
      if (s.owner) score = 2000 + s.light.intensity;
      else if (s.active) score = s.peak * Math.max(0, 1 - s.age / Math.max(s.life, 0.01));
      else score = -1;
      if (score < bestScore) { bestScore = score; best = s; }
    }
    best.owner = owner;
    best.active = true; best.age = 0; best.life = 0; best.peak = peak;
    best.light.color.setHex(color);
    best.light.distance = distance;
    best.light.intensity = peak;
    return best;
  }
  function flareLight(slot, x, y, z, color, peak, life) {
    const s = slot || claimLight(null, color, peak, 13);
    s.owner = null;
    s.active = true; s.age = 0; s.life = life; s.peak = peak;
    s.light.color.setHex(color);
    s.light.position.set(x, y, z);
    s.light.distance = 14;
    s.light.intensity = peak;
    return s;
  }

  // =====================================================================
  // Particle pools: additive hot embers and soft dark smoke (THREE.Points).
  // =====================================================================
  function makeParticles(max, tex, additive) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(max * 3);
    const col = new Float32Array(max * 3);
    const siz = new Float32Array(max);
    const alp = new Float32Array(max);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uScale: { value: 430 } },
      vertexShader: `
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        varying vec3 vColor; varying float vAlpha; uniform float uScale;
        void main() {
          vColor = aColor; vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uScale / max(0.6, -mv.z);
        }`,
      fragmentShader: additive
        ? `uniform sampler2D map; varying vec3 vColor; varying float vAlpha;
           void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha); }`
        : `uniform sampler2D map; varying vec3 vColor; varying float vAlpha;
           void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vColor, t.a * vAlpha); }`,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = additive ? 5 : 4;
    scene.add(points);
    const P = [];
    for (let i = 0; i < max; i++) P.push({ active: false });
    return { geo, pos, col, siz, alp, P, cursor: 0, max };
  }
  const emberPool = makeParticles(420, T.flameTex, true);
  const smokePool = makeParticles(140, T.smokeTex, false);

  function spawnP(smoke, o) {
    const pool = smoke ? smokePool : emberPool;
    const i = pool.cursor;
    pool.cursor = (pool.cursor + 1) % pool.max;
    const p = pool.P[i];
    p.active = true;
    p.age = 0;
    p.delay = o.delay || 0;
    p.life = o.life || 0.6;
    p.x = o.x; p.y = o.y; p.z = o.z;
    p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.grav = o.grav || 0; p.buoy = o.buoy || 0; p.drag = o.drag ?? 0;
    p.s0 = o.s0 ?? 0.5; p.s1 = o.s1 ?? 0.05;
    _ca.setHex(o.c0 ?? HOT_YELLOW);
    _cb.setHex(o.c1 ?? HOT_RED);
    p.r0 = _ca.r; p.g0 = _ca.g; p.b0 = _ca.b;
    p.r1 = _cb.r; p.g1 = _cb.g; p.b1 = _cb.b;
    p.a = (o.a ?? 1) * fxScale;
    p.pow = o.pow ?? 1.2;
    p.fadeIn = o.fadeIn ?? 0;
    p.floor = o.floor ?? 0.04;
    return p;
  }
  const ember = (o) => spawnP(false, o);
  const smoke = (o) => spawnP(true, o);

  function updateParticles(pool, dt) {
    let any = false;
    const { P, pos, col, siz, alp, max } = pool;
    for (let i = 0; i < max; i++) {
      const p = P[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        alp[i] = 0; siz[i] = 0;
        any = true;
        continue;
      }
      any = true;
      if (p.age >= p.delay) {
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vz *= d;
        p.vy = p.vy * d + (p.buoy + p.grav) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.floor) { p.y = p.floor; p.vy = -p.vy * 0.3; p.vx *= 0.7; p.vz *= 0.7; }
      }
      const u = clamp01((p.age - p.delay) / Math.max(0.01, p.life - p.delay));
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      col[i * 3] = lerp(p.r0, p.r1, u);
      col[i * 3 + 1] = lerp(p.g0, p.g1, u);
      col[i * 3 + 2] = lerp(p.b0, p.b1, u);
      siz[i] = lerp(p.s0, p.s1, u);
      let a = p.a * Math.pow(1 - u, p.pow);
      if (p.fadeIn > 0) a *= Math.min(1, u / p.fadeIn);
      alp[i] = a;
    }
    if (any) {
      pool.geo.attributes.position.needsUpdate = true;
      pool.geo.attributes.aColor.needsUpdate = true;
      pool.geo.attributes.aSize.needsUpdate = true;
      pool.geo.attributes.aAlpha.needsUpdate = true;
    }
  }

  // =====================================================================
  // Sprite pools: star flares and fire blooms.
  // =====================================================================
  function makeSpritePool(n, tex, additive, renderOrder) {
    const pool = [];
    for (let i = 0; i < n; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false, fog: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false; sp.renderOrder = renderOrder;
      scene.add(sp);
      pool.push({ sp, mat, active: false, age: 0, life: 0, x: 0, y: 0, z: 0, s0: 1, s1: 2, c0: new THREE.Color(), c1: new THREE.Color(), alpha: 1, spin: 0, rot: 0, mode: 'bloom', rise: 0 });
    }
    return pool;
  }
  const flarePool = makeSpritePool(12, T.flareTex, true, 6);
  const bloomPool = makeSpritePool(16, glowTex, true, 5);

  function spawnSprite(pool, o) {
    const s = pool.find((p) => !p.active) || pool[0];
    s.active = true; s.age = 0;
    s.life = o.life ?? 0.3;
    s.x = o.x; s.y = o.y ?? 1; s.z = o.z;
    s.s0 = o.s0 ?? 1; s.s1 = o.s1 ?? 3;
    s.c0.setHex(o.c0 ?? 0xffffff);
    s.c1.setHex(o.c1 ?? o.c0 ?? 0xffffff);
    s.alpha = (o.alpha ?? 1) * fxScale;
    s.spin = o.spin ?? 0;
    s.rot = o.rot ?? Math.random() * Math.PI * 2;
    s.rise = o.rise ?? 0;
    s.mode = o.mode || 'bloom';
    s.sp.visible = false;
    s.sp.material.rotation = s.rot;
    return s;
  }
  function updateSprites(pool, dt) {
    for (const s of pool) {
      if (!s.active) continue;
      s.age += dt;
      const u = s.age / s.life;
      if (u >= 1) { s.active = false; s.sp.visible = false; continue; }
      s.sp.visible = true;
      const e = easeOutCubic(u);
      const sc = lerp(s.s0, s.s1, s.mode === 'flare' ? Math.pow(u, 0.55) : e);
      s.sp.position.set(s.x, s.y + s.rise * e, s.z);
      s.sp.scale.set(sc, sc, 1);
      if (s.spin) s.mat.rotation = s.rot + s.spin * s.age;
      if (s.mode === 'bloom') s.mat.color.copy(s.c0).lerp(s.c1, Math.min(1, u * 1.2));
      else s.mat.color.copy(s.c0);
      s.mat.opacity = s.mode === 'flare'
        ? s.alpha * Math.pow(1 - u, 2.2)
        : s.alpha * Math.min(1, u * 18) * Math.pow(1 - u, 1.5);
    }
  }

  // =====================================================================
  // Flat ground decals: shockwave rings, rune circles, glow fills, scorch marks.
  // =====================================================================
  const decalGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function makeDecalPool(n, tex, additive, renderOrder) {
    const pool = [];
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: tex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        toneMapped: false, fog: false, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(decalGeo, mat);
      mesh.visible = false; mesh.renderOrder = renderOrder;
      scene.add(mesh);
      pool.push({ mesh, mat, active: false, age: 0, delay: 0, life: 1, x: 0, y: 0.07, z: 0, r0: 1, r1: 2, mode: 'expand', alpha: 1, spin: 0, rot: 0 });
    }
    return pool;
  }
  const shockDecals = makeDecalPool(8, T.ringTex, true, 2);
  const runeDecals = makeDecalPool(8, T.runeTex, true, 2);
  const fillDecals = makeDecalPool(6, glowTex, true, 1);
  const scorchDecals = makeDecalPool(6, T.scorchTex, false, 1);

  function spawnDecal(pool, o) {
    const d = pool.find((p) => !p.active) || pool[0];
    d.active = true; d.age = 0;
    d.delay = o.delay || 0;
    d.life = o.life ?? 0.4;
    d.x = o.x; d.z = o.z; d.y = (o.y ?? 0.07) + gY(o.x, o.z);
    d.r0 = o.r0 ?? 0.2; d.r1 = o.r1 ?? 2;
    d.mode = o.mode || 'expand';
    d.alpha = (o.alpha ?? 0.9) * fxScale;
    d.spin = o.spin ?? 0;
    d.rot = o.rot ?? Math.random() * Math.PI * 2;
    d.mat.color.setHex(o.color ?? 0xffffff);
    d.mesh.position.set(d.x, d.y, d.z);
    d.mesh.rotation.y = d.rot;
    d.mesh.visible = false;
    return d;
  }
  function updateDecals(pool, dt) {
    for (const d of pool) {
      if (!d.active) continue;
      d.age += dt;
      const t = d.age - d.delay;
      if (t < 0) { d.mesh.visible = false; continue; }
      const u = t / d.life;
      if (u >= 1) { d.active = false; d.mesh.visible = false; continue; }
      d.mesh.visible = true;
      d.mesh.rotation.y = d.rot + d.spin * t;
      const e = easeOutCubic(u);
      if (d.mode === 'expand') {
        const r = lerp(d.r0, d.r1, e);
        d.mesh.scale.set(r * 2, 1, r * 2);
        d.mat.opacity = d.alpha * Math.pow(1 - u, 1.4);
      } else if (d.mode === 'summon') {
        // Sigil draws in from wide, then holds and pulses while the meteor falls.
        const q = Math.min(1, t / 0.5);
        const r = lerp(d.r0, d.r1, easeOutCubic(q)) * (q >= 1 ? 0.96 + 0.04 * Math.sin(t * 16) : 1);
        d.mesh.scale.set(r * 2, 1, r * 2);
        d.mat.opacity = d.alpha * (0.55 + 0.45 * q) * Math.min(1, t / 0.08) * (q >= 1 ? 0.72 + 0.28 * Math.abs(Math.sin(t * 11)) : 1);
      } else if (d.mode === 'hold') {
        const r = d.r1 * (0.95 + 0.05 * Math.sin(t * 15));
        d.mesh.scale.set(r * 2, 1, r * 2);
        d.mat.opacity = d.alpha * (0.5 + 0.5 * Math.abs(Math.sin(t * 10))) * Math.min(1, u * 12);
      } else { // scorch: fade in quick, hold, fade out slow
        d.mesh.scale.set(d.r1 * 2, 1, d.r1 * 2);
        const fade = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
        d.mat.opacity = d.alpha * Math.min(1, t / 0.12) * fade;
      }
    }
  }

  // =====================================================================
  // Meteor craters: real ground scars that last 60 seconds and slow enemies.
  // =====================================================================
  const CRATER_LIFE = 60;
  const CRATER_FADE = 2.5;
  const CRATER_COUNT = 72; // 3 level-5 meteors every 2.6s for 60s still fit
  const CRATER_ROCKS = 9;
  const craterDisc = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: T.craterTex, transparent: true, depthWrite: false, toneMapped: false }),
    CRATER_COUNT,
  );
  craterDisc.frustumCulled = false;
  craterDisc.renderOrder = 1;
  craterDisc.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(craterDisc);
  const craterRocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, flatShading: true, emissive: 0x2a0e04, emissiveIntensity: 0.55 }),
    CRATER_COUNT * CRATER_ROCKS,
  );
  craterRocks.frustumCulled = false;
  craterRocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(craterRocks);
  const craters = [];
  const craterRockData = [];
  const _cm = new THREE.Matrix4(), _cq = new THREE.Quaternion(), _cp = new THREE.Vector3(), _cs = new THREE.Vector3(), _ce = new THREE.Euler();
  const _rc = new THREE.Color();
  const ROCK_COLORS = [0x3a2b24, 0x2b211d, 0x4a362b, 0x35261f, 0x40302a];
  for (let i = 0; i < CRATER_COUNT; i++) {
    craters.push({ active: false, age: CRATER_LIFE, x: 0, z: 0, r: 1, rot: 0, seed: 3 + i * 1.7, gy: 0 });
    const rnd = mulberry32(1000 + i * 37);
    const rocks = [];
    for (let k = 0; k < CRATER_ROCKS; k++) {
      rocks.push({
        ang: (k / CRATER_ROCKS) * Math.PI * 2 + (rnd() - 0.5) * 0.55,
        rad: 0.72 + rnd() * 0.16,
        size: 0.075 + rnd() * 0.085,
        rx: rnd() * 3, ry: rnd() * 6, rz: rnd() * 3,
        spin: (rnd() - 0.5) * 0.3,
        jump: 0.3 + rnd() * 0.7,
      });
      _rc.setHex(ROCK_COLORS[(i + k) % ROCK_COLORS.length]);
      craterRocks.setColorAt(i * CRATER_ROCKS + k, _rc);
    }
    craterRockData.push(rocks);
  }
  if (craterRocks.instanceColor) craterRocks.instanceColor.needsUpdate = true;
  let craterFxT = 0;

  function spawnCrater(x, z, r) {
    let c = craters.find((k) => !k.active);
    if (!c) {
      c = craters[0];
      for (const k of craters) if (k.age > c.age) c = k; // reuse the oldest
    }
    c.active = true; c.age = 0; c.x = x; c.z = z; c.r = r; c.rot = Math.random() * Math.PI * 2;
    c.gy = gY(x, z); // craters sit on the ground, on hills too
    // Debris kicked out when the rock hits.
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, rr = r * (0.55 + Math.random() * 0.35);
      ember({
        x: x + Math.cos(a) * rr, y: c.gy + 0.3, z: z + Math.sin(a) * rr,
        vx: Math.cos(a) * (2.5 + Math.random() * 4), vy: 2.5 + Math.random() * 4.5, vz: Math.sin(a) * (2.5 + Math.random() * 4),
        grav: -13, drag: 0.6, life: 0.55 + Math.random() * 0.6, s0: 0.3 + Math.random() * 0.35, s1: 0.06,
        c0: HOT_ORANGE, c1: HOT_DEEP, a: 0.95, pow: 1.1,
      });
    }
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2, rr = r * (0.4 + Math.random() * 0.45);
      smoke({
        x: x + Math.cos(a) * rr, y: c.gy + 0.4, z: z + Math.sin(a) * rr,
        vx: Math.cos(a) * 0.8, vy: 1.2 + Math.random(), vz: Math.sin(a) * 0.8,
        buoy: 0.7, drag: 1.0, life: 1.4 + Math.random(), s0: 0.7, s1: 2.4,
        c0: SMOKE_LIGHT, c1: SMOKE_DARK, a: 0.42, pow: 1.1, fadeIn: 0.12,
      });
    }
  }

  function updateCraters(dt) {
    for (let i = 0; i < CRATER_COUNT; i++) {
      const c = craters[i];
      let s = 0, fade = 1, kick = 0;
      if (c.active) {
        c.age += dt;
        if (c.age >= CRATER_LIFE) c.active = false;
        else {
          fade = Math.min(1, (CRATER_LIFE - c.age) / CRATER_FADE); // last seconds: crack closes
          s = (0.6 + 0.4 * easeOutCubic(Math.min(1, c.age / 0.3))) * (0.86 + 0.14 * fade);
          kick = Math.sin(Math.min(1, c.age / 0.34) * Math.PI); // rim stones hop out on impact
        }
      }
      // Crater floor (the burnt disc).
      _ce.set(0, c.rot, 0); _cq.setFromEuler(_ce);
      _cp.set(c.x, c.gy + 0.04, c.z);
      const ds = Math.max(0.0001, c.r * 2 * s);
      _cs.set(ds, 1, ds);
      _cm.compose(_cp, _cq, _cs);
      craterDisc.setMatrixAt(i, _cm);
      // Rim stones: raised, tilted and slowly sinking when the crater closes.
      const rocks = craterRockData[i];
      const dirt = c.active ? 1 - fade : 0;
      for (let k = 0; k < CRATER_ROCKS; k++) {
        const rk = rocks[k];
        const a = rk.ang + c.rot;
        const rr = c.r * rk.rad;
        const sc = Math.max(0.0001, c.r * rk.size * s);
        _cp.set(c.x + Math.cos(a) * rr, c.gy + sc * 0.42 + kick * rk.jump - dirt * c.r * 0.3, c.z + Math.sin(a) * rr);
        _ce.set(rk.rx + c.age * rk.spin, rk.ry + c.rot, rk.rz + c.age * rk.spin * 0.7);
        _cq.setFromEuler(_ce);
        _cs.set(sc * 1.15, sc * 0.8, sc);
        _cm.compose(_cp, _cq, _cs);
        craterRocks.setMatrixAt(i * CRATER_ROCKS + k, _cm);
      }
    }
    craterDisc.instanceMatrix.needsUpdate = true;
    craterRocks.instanceMatrix.needsUpdate = true;

    // Thin embers and smoke keep drifting up from open craters.
    craterFxT += dt;
    if (craterFxT >= 0.11) {
      craterFxT = 0;
      const start = Math.floor(Math.random() * CRATER_COUNT);
      for (let j = 0; j < CRATER_COUNT; j++) {
        const c = craters[(start + j) % CRATER_COUNT];
        if (!c.active || c.age <= 0.6 || c.age >= CRATER_LIFE - CRATER_FADE) continue;
        const a = Math.random() * Math.PI * 2, rr = Math.random() * c.r * 0.6;
        ember({
          x: c.x + Math.cos(a) * rr, y: c.gy + 0.15, z: c.z + Math.sin(a) * rr,
          vx: (Math.random() - 0.5) * 0.5, vy: 0.8 + Math.random() * 1.1, vz: (Math.random() - 0.5) * 0.5,
          buoy: 0.9, drag: 0.7, life: 0.9 + Math.random() * 0.8, s0: 0.2 + Math.random() * 0.2, s1: 0.03,
          c0: i2(c) % 3 === 0 ? HOT_YELLOW : HOT_ORANGE, c1: HOT_RED, a: 0.75, pow: 1.2, floor: c.gy + 0.08,
        });
        if (i2(c) % 4 === 0) {
          smoke({
            x: c.x + Math.cos(a) * rr, y: c.gy + 0.3, z: c.z + Math.sin(a) * rr,
            vx: 0.2, vy: 0.6, vz: 0.1, buoy: 0.4, drag: 0.8, life: 1.6 + Math.random(), s0: 0.5, s1: 1.8,
            c0: SMOKE_LIGHT, c1: SMOKE_DARK, a: 0.22, pow: 1.1, fadeIn: 0.2,
          });
        }
        break;
      }
    }
  }

  // Enemies standing on a crater find rough, hot ground and move at half speed.
  function slowAt(x, z) {
    for (const c of craters) {
      if (!c.active || c.age < 0.15 || c.age > CRATER_LIFE - 0.4) continue;
      const rr = c.r * 0.8;
      const dx = x - c.x, dz = z - c.z;
      if (dx * dx + dz * dz < rr * rr) return 0.5;
    }
    return 1;
  }

  // =====================================================================
  // Energy dome for the Thunder Ring.
  // =====================================================================
  const domeGeo = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0);
  const domes = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: T.wallTex, color: 0xbfe6ff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
    });
    const mesh = new THREE.Mesh(domeGeo, mat);
    mesh.visible = false; mesh.renderOrder = 3;
    scene.add(mesh);
    domes.push({ mesh, mat, active: false, age: 0, life: 0.55, x: 0, z: 0, r: 3, h: 2, alpha: 0.85 });
  }
  function updateDomes(dt) {
    for (const d of domes) {
      if (!d.active) continue;
      d.age += dt;
      const u = d.age / d.life;
      if (u >= 1) { d.active = false; d.mesh.visible = false; continue; }
      const e = easeOutCubic(u);
      const rad = d.r * (0.18 + 0.84 * e);
      d.mesh.visible = true;
      d.mesh.position.set(d.x, gY(d.x, d.z) + 0.03, d.z);
      d.mesh.scale.set(rad, d.h * (0.3 + 0.7 * e), rad);
      d.mat.opacity = d.alpha * Math.pow(1 - u, 1.6);
    }
  }

  // =====================================================================
  // Signature cast animations: each skill has its own motion at the caster or target.
  //   fire    - a flame vortex spirals up around the caster
  //   meteor  - a summoning sigil pours fire up under the caster
  //   light   - static crawls in a tightening ring on the first target
  //   ring    - sparks spiral up the shock dome like a small storm
  // =====================================================================
  const castFx = [];
  for (let i = 0; i < 8; i++) castFx.push({ active: false, kind: '', age: 0, life: 0.4, x: 0, z: 0, r: 1, emit: 0, seed: 0, tick: 0, gy: 0 });
  function castPulse(kind, x, z, r) {
    const p = castFx.find((c) => !c.active) || castFx[0];
    p.active = true; p.kind = kind; p.age = 0; p.x = x; p.z = z; p.r = r; p.gy = gY(x, z);
    p.emit = 0; p.tick = 0; p.seed = Math.random() * Math.PI * 2;
    p.life = kind === 'fire' ? 0.42 : kind === 'meteor' ? 0.55 : kind === 'light' ? 0.35 : kind === 'volt' ? 0.35 : kind === 'ice' ? 0.35 : 0.72;
  }
  function updateCastFx(dt) {
    for (const p of castFx) {
      if (!p.active) continue;
      p.age += dt;
      p.emit -= dt; p.tick -= dt;
      if (p.age >= p.life) { p.active = false; continue; }
      const u = p.age / p.life;
      if (p.kind === 'fire') {
        while (p.emit <= 0) {
          p.emit += 0.014; p.tick += 0.014;
          const arm = Math.floor(p.tick * 1000) % 3;
          const ang = p.seed + arm * 2.094 + p.age * 15;
          const rad = 1.25 * (1 - u) + 0.22;
          const y = p.gy + 0.15 + u * 1.75 + Math.random() * 0.2;
          const sp = 2.4 + Math.random() * 1.6;
          ember({
            x: p.x + Math.cos(ang) * rad, y, z: p.z + Math.sin(ang) * rad,
            vx: -Math.sin(ang) * sp, vy: 1.2 + Math.random() * 1.4, vz: Math.cos(ang) * sp,
            buoy: 1.6, drag: 2.4, life: 0.24 + Math.random() * 0.2, s0: 0.42 + Math.random() * 0.3, s1: 0.05,
            c0: arm === 0 ? HOT_WHITE : HOT_YELLOW, c1: HOT_ORANGE, a: 0.95, pow: 1.1, floor: 0.05 + p.gy,
          });
        }
      } else if (p.kind === 'meteor') {
        while (p.emit <= 0) {
          p.emit += 0.02; p.tick += 0.02;
          const ang = Math.random() * Math.PI * 2, rad = 0.24 + Math.random() * 0.34;
          ember({
            x: p.x + Math.cos(ang) * rad, y: p.gy + 0.1, z: p.z + Math.sin(ang) * rad,
            vx: Math.cos(ang) * 0.3, vy: 3.0 + Math.random() * 2.6, vz: Math.sin(ang) * 0.3,
            buoy: 1.8, drag: 1.1, life: 0.36 + Math.random() * 0.3, s0: 0.34 + Math.random() * 0.38, s1: 0.05,
            c0: HOT_WHITE, c1: HOT_RED, a: 0.9, pow: 0.95, floor: 0.06 + p.gy,
          });
        }
      } else if (p.kind === 'light') {
        const rr = p.r * (1 - 0.82 * easeOutCubic(u));
        while (p.tick <= 0) {
          p.tick += 0.05;
          const a0 = Math.random() * Math.PI * 2;
          const ax = p.x + Math.cos(a0) * rr, az = p.z + Math.sin(a0) * rr;
          const a1 = a0 + 0.6 + Math.random() * 0.9;
          zapArc([ax, p.gy + 0.2 + Math.random() * 0.5, az], [p.x + Math.cos(a1) * rr, p.gy + 0.25 + Math.random() * 0.8, p.z + Math.sin(a1) * rr], 0.2, 0.16, 0);
          for (let k = 0; k < 2; k++) {
            const a = Math.random() * Math.PI * 2, sp = 1.6 + Math.random() * 3;
            ember({
              x: ax, y: p.gy + 0.25 + Math.random() * 0.8, z: az,
              vx: Math.cos(a) * sp, vy: 1 + Math.random() * 2.6, vz: Math.sin(a) * sp,
              grav: -7, drag: 1.6, life: 0.22 + Math.random() * 0.26, s0: 0.22 + Math.random() * 0.2, s1: 0.03,
              c0: ICE_WHITE, c1: ICE_DEEP, a: 1, pow: 1.1,
            });
          }
        }
      } else if (p.kind === 'volt') {
        const rr = p.r * (1 - 0.82 * easeOutCubic(u));
        while (p.tick <= 0) {
          p.tick += 0.04;
          const a0 = Math.random() * Math.PI * 2;
          const ax = p.x + Math.cos(a0) * rr, az = p.z + Math.sin(a0) * rr;
          const a1 = a0 + 0.6 + Math.random() * 0.9;
          zapArc([ax, p.gy + 0.2 + Math.random() * 0.5, az], [p.x + Math.cos(a1) * rr, p.gy + 0.25 + Math.random() * 0.8, p.z + Math.sin(a1) * rr], 0.22, 0.16, 1);
          for (let k = 0; k < 2; k++) {
            const a = Math.random() * Math.PI * 2, sp = 1.6 + Math.random() * 3;
            ember({
              x: ax, y: p.gy + 0.25 + Math.random() * 0.8, z: az,
              vx: Math.cos(a) * sp, vy: 1 + Math.random() * 2.6, vz: Math.sin(a) * sp,
              grav: -7, drag: 1.6, life: 0.22 + Math.random() * 0.26, s0: 0.22 + Math.random() * 0.2, s1: 0.03,
              c0: 0xfff4d0, c1: 0x1a4cff, a: 1, pow: 1.1,
            });
          }
        }
      } else if (p.kind === 'ice') {
        const rr = p.r * (1 - 0.82 * easeOutCubic(u));
        while (p.tick <= 0) {
          p.tick += 0.05;
          const a0 = Math.random() * Math.PI * 2;
          const ax = p.x + Math.cos(a0) * rr, az = p.z + Math.sin(a0) * rr;
          const a1 = a0 + 0.6 + Math.random() * 0.9;
          for (let k = 0; k < 2; k++) {
            const a = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * 2.5;
            ember({
              x: ax, y: p.gy + 0.25 + Math.random() * 0.8, z: az,
              vx: Math.cos(a) * sp, vy: 1 + Math.random() * 2.6, vz: Math.sin(a) * sp,
              grav: -8, drag: 1.7, life: 0.25 + Math.random() * 0.3, s0: 0.26 + Math.random() * 0.22, s1: 0.03,
              c0: ICE_WHITE, c1: ICE_DEEP, a: 1, pow: 1.1,
            });
          }
        }
      } else if (p.kind === 'void') {
        const rr = p.r * (1 - 0.82 * easeOutCubic(u));
        while (p.emit <= 0) {
          p.emit += 0.016; p.tick += 0.016;
          const arm = Math.floor(p.tick * 1000) % 2;
          const ang = p.seed + arm * Math.PI + p.age * 7;
          ember({
            x: p.x + Math.cos(ang) * rr, y: p.gy + 0.12 + u * 2.5 + Math.random() * 0.25, z: p.z + Math.sin(ang) * rr,
            vx: -Math.sin(ang) * 2.6, vy: 1.6 + Math.random() * 1.6, vz: Math.cos(ang) * 2.6,
            buoy: 0.9, drag: 1.3, life: 0.34 + Math.random() * 0.26, s0: 0.3 + Math.random() * 0.26, s1: 0.04,
            c0: 0xb0a8f0, c1: 0x4a2a8a, a: 0.95, pow: 1.1, floor: 0.05 + p.gy,
          });
        }
      } else if (p.kind === 'arcane') {
        const rr = p.r * (1 - 0.82 * easeOutCubic(u));
        while (p.emit <= 0) {
          p.emit += 0.016; p.tick += 0.016;
          const arm = Math.floor(p.tick * 1000) % 2;
          const ang = p.seed + arm * Math.PI + p.age * 7;
          ember({
            x: p.x + Math.cos(ang) * rr, y: p.gy + 0.12 + u * 2.5 + Math.random() * 0.25, z: p.z + Math.sin(ang) * rr,
            vx: -Math.sin(ang) * 2.6, vy: 1.6 + Math.random() * 1.6, vz: Math.cos(ang) * 2.6,
            buoy: 0.9, drag: 1.3, life: 0.34 + Math.random() * 0.26, s0: 0.3 + Math.random() * 0.26, s1: 0.04,
            c0: 0xc0a0ff, c1: 0x4a2a8a, a: 0.95, pow: 1.1, floor: 0.05 + p.gy,
          });
        }
      } else if (p.kind === 'celestial') {
        const rr = p.r * (1 - 0.82 * easeOutCubic(u));
        while (p.emit <= 0) {
          p.emit += 0.016; p.tick += 0.016;
          const arm = Math.floor(p.tick * 1000) % 2;
          const ang = p.seed + arm * Math.PI + p.age * 7;
          ember({
            x: p.x + Math.cos(ang) * rr, y: p.gy + 0.12 + u * 2.5 + Math.random() * 0.25, z: p.z + Math.sin(ang) * rr,
            vx: -Math.sin(ang) * 2.6, vy: 1.6 + Math.random() * 1.6, vz: Math.cos(ang) * 2.6,
            buoy: 0.9, drag: 1.3, life: 0.34 + Math.random() * 0.26, s0: 0.3 + Math.random() * 0.26, s1: 0.04,
            c0: 0xfff4d0, c1: 0x1a4cff, a: 0.95, pow: 1.1, floor: 0.05 + p.gy,
          });
        }
      } else if (p.kind === 'toxic') {
        const rr = p.r * (1 - 0.82 * easeOutCubic(u));
        while (p.emit <= 0) {
          p.emit += 0.016; p.tick += 0.016;
          const arm = Math.floor(p.tick * 1000) % 2;
          const ang = p.seed + arm * Math.PI + p.age * 7;
          ember({
            x: p.x + Math.cos(ang) * rr, y: p.gy + 0.12 + u * 2.5 + Math.random() * 0.25, z: p.z + Math.sin(ang) * rr,
            vx: -Math.sin(ang) * 2.6, vy: 1.6 + Math.random() * 1.6, vz: Math.cos(ang) * 2.6,
            buoy: 0.9, drag: 1.3, life: 0.34 + Math.random() * 0.26, s0: 0.3 + Math.random() * 0.26, s1: 0.04,
            c0: 0x6ad04a, c1: 0x2a5a1a, a: 0.95, pow: 1.1, floor: 0.05 + p.gy,
          });
        }
      } else {
        const rad = p.r * (0.72 + 0.1 * Math.sin(u * 9));
        while (p.emit <= 0) {
          p.emit += 0.016; p.tick += 0.016;
          const arm = Math.floor(p.tick * 1000) % 2;
          const ang = p.seed + arm * Math.PI + p.age * 7;
          ember({
            x: p.x + Math.cos(ang) * rad, y: p.gy + 0.12 + u * 2.5 + Math.random() * 0.25, z: p.z + Math.sin(ang) * rad,
            vx: -Math.sin(ang) * 2.6, vy: 1.6 + Math.random() * 1.6, vz: Math.cos(ang) * 2.6,
            buoy: 0.9, drag: 1.3, life: 0.34 + Math.random() * 0.26, s0: 0.3 + Math.random() * 0.26, s1: 0.04,
            c0: ICE_WHITE, c1: ICE_DEEP, a: 0.95, pow: 1.1, floor: 0.05 + p.gy,
          });
        }
      }
    }
  }

  // =====================================================================
  // Lightning bolt ribbons: thick glowing strips with a white-hot core.
  // =====================================================================
  const boltIndex = [];
  for (let i = 0; i < BOLT_PTS - 1; i++) {
    const a = i * 2;
    boltIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  function makeRibbonPool(n, color, width) {
    const pool = [];
    for (let i = 0; i < n; i++) {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(BOLT_PTS * 2 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setIndex(boltIndex);
      const mat = new THREE.MeshBasicMaterial({
        color, blending: THREE.AdditiveBlending, transparent: true, opacity: 0,
        depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 4;
      scene.add(mesh);
      pool.push({ mesh, geo, pos, mat, active: false, age: 0, life: 0.22, w: width, flicker: 1 });
    }
    return pool;
  }
  const boltGlow = makeRibbonPool(28, 0x3f9cff, 0.44);
  const boltCore = makeRibbonPool(28, 0xd4eeff, 0.12);
  const sxA = new Float32Array(BOLT_PTS), syA = new Float32Array(BOLT_PTS), szA = new Float32Array(BOLT_PTS);

  function drawRibbon(pool, pts, width, life) {
    const item = pool.find((p) => !p.active) || pool[0];
    // Sample the zigzag to BOLT_PTS points.
    const m = pts.length - 1;
    for (let i = 0; i < BOLT_PTS; i++) {
      const f = (i / (BOLT_PTS - 1)) * m;
      const i0 = Math.floor(f), i1 = Math.min(m, i0 + 1), t = f - i0;
      const a = pts[i0], b = pts[i1];
      sxA[i] = lerp(a[0], b[0], t);
      syA[i] = lerp(a[1], b[1], t);
      szA[i] = lerp(a[2], b[2], t);
    }
    const pos = item.pos;
    for (let i = 0; i < BOLT_PTS; i++) {
      const j0 = Math.max(0, i - 1), j1 = Math.min(BOLT_PTS - 1, i + 1);
      let dx = sxA[j1] - sxA[j0], dz = szA[j1] - szA[j0];
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl; dz /= dl;
      const px = -dz, pz = dx;
      const env = 0.28 + 0.72 * Math.pow(Math.sin(Math.PI * (i / (BOLT_PTS - 1))), 0.6);
      const hw = width * 0.5 * env;
      const k = i * 6;
      pos[k] = sxA[i] + px * hw; pos[k + 1] = syA[i]; pos[k + 2] = szA[i] + pz * hw;
      pos[k + 3] = sxA[i] - px * hw; pos[k + 4] = syA[i]; pos[k + 5] = szA[i] - pz * hw;
    }
    item.geo.attributes.position.needsUpdate = true;
    item.active = true;
    item.age = 0;
    item.life = life;
    item.flicker = 0.78 + Math.random() * 0.22;
    item.mat.opacity = 1;
    item.mesh.visible = true;
    return item;
  }
  function updateRibbons(pool, dt) {
    for (const b of pool) {
      if (!b.active) continue;
      b.age += dt;
      const u = b.age / b.life;
      if (u >= 1) { b.active = false; b.mesh.visible = false; continue; }
      const flick = 0.82 + 0.18 * Math.sin(b.age * 90 + b.flicker * 30);
      b.mat.opacity = Math.pow(1 - u, 1.3) * b.flicker * flick;
    }
  }

  // One lightning arc with optional forks. Builds the glow strip and the hot core.
  function zapArc(a, b, width, life, forks) {
    const pts = boltPoints(a[0], a[1], a[2], b[0], b[1], b[2]);
    drawRibbon(boltGlow, pts, width, life);
    drawRibbon(boltCore, pts, width * 0.26, life);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (let f = 0; f < forks; f++) {
      const k = 4 + Math.floor(Math.random() * Math.max(1, pts.length - 14));
      const base = pts[k];
      const ang = Math.random() * Math.PI * 2;
      const reach = len * (0.22 + Math.random() * 0.22);
      const fx = base[0] + Math.cos(ang) * reach;
      const fy = Math.max(0.15, base[1] - reach * (0.2 + Math.random() * 0.5));
      const fz = base[2] + Math.sin(ang) * reach;
      const fpts = boltPoints(base[0], base[1], base[2], fx, fy, fz);
      drawRibbon(boltGlow, fpts, width * 0.55, life * 0.85);
    }
  }

  // =====================================================================
  // Fireballs
  // =====================================================================
  const fireCoreGeo = new THREE.SphereGeometry(0.3, 12, 10);
  const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false, fog: false });
  const fireShellGeo = new THREE.SphereGeometry(0.52, 14, 10);
  const fireShellMat = new THREE.MeshBasicMaterial({ color: 0xff7a1e, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const fireballs = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(fireShellGeo, fireShellMat);
    const core = new THREE.Mesh(fireCoreGeo, fireCoreMat);
    const glow = glowSprite(0xff7a1e, 3.4);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.flareTex, color: 0xffe0a0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0.95 }));
    flare.scale.setScalar(2.6);
    g.add(glow, shell, core, flare);
    g.visible = false;
    scene.add(g);
    fireballs.push({
      g, shell, flare, active: false, launched: false, delay: 0, x: 0, z: 0, tx: 0, tz: 0, vx: 0, vz: 0,
      left: 0, life: 0, dmg: 0, blast: 2.2, speed: FIRE_SPEED_MIN, power: 1, slot: null, spin: 0, seed: Math.random() * 10, trail: 0, smokeT: 0,
    });
  }

  // =====================================================================
  // Meteors
  // =====================================================================
  const meteorGeo = new THREE.IcosahedronGeometry(0.62, 1);
  const meteorMat = new THREE.MeshStandardMaterial({
    color: 0x2c1c14, roughness: 0.92, metalness: 0.05, flatShading: true,
    emissive: 0xff4a10, emissiveIntensity: 1.0,
  });
  const meteors = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(meteorGeo, meteorMat);
    rock.castShadow = true;
    const glow = glowSprite(0xff6a1e, 4.6);
    const glow2 = glowSprite(0xffb040, 2.4);
    // Long comet tail streaming up behind the falling rock.
    const tail = glowSprite(0xff6a1e, 1, 0.75);
    tail.scale.set(1.9, 8.5, 1);
    tail.position.y = 3.4;
    const tailCore = glowSprite(0xffe2a8, 1, 0.85);
    tailCore.scale.set(0.75, 5.6, 1);
    tailCore.position.y = 2.3;
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.flareTex, color: 0xffd08a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0.9 }));
    flare.scale.setScalar(4.2);
    g.add(tail, tailCore, glow, glow2, flare, rock);
    g.visible = false;
    scene.add(g);
    meteors.push({
      g, rock, flare, active: false, x: 0, z: 0, y: 0, gy: 0, vy: 26, dmg: 0, blast: 2.6, power: 1, delay: 0, slot: null, warn: null, trailT: 0, smokeT: 0, seed: Math.random() * 10,
    });
  }

  // =====================================================================
  // Orbit Swords
  // =====================================================================
  const swordMat = new THREE.MeshStandardMaterial({ color: 0xdfe9f5, metalness: 0.6, roughness: 0.3, emissive: 0x6fb6ff, emissiveIntensity: 0.9 });
  const hiltMat = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.8 });
  const bladeGroups = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.11), hiltMat); grip.position.y = -0.5;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.14), hiltMat); guard.position.y = -0.31;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.0, 0.22), swordMat); blade.position.y = 0.24; blade.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 4), swordMat); tip.position.y = 0.89; tip.rotation.y = Math.PI / 4; tip.scale.z = 1.6;
    const glow = glowSprite(0x6fb6ff, 1.9, 0.75); glow.position.y = 0.25;
    g.add(grip, guard, blade, tip, glow);
    g.visible = false;
    scene.add(g);
    bladeGroups.push(g);
  }
  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(def('orbit').radius, 0.035, 6, 72).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x8fd0ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false, fog: false }),
  );
  orbitRing.visible = false;
  orbitRing.renderOrder = 2;
  scene.add(orbitRing);
  // Blue afterimage arc behind each sword, plus a spawn pop when a new sword joins.
  const ORBIT_TRAIL_ARC = 0.95;
  const orbitTrailGeo = new THREE.TorusGeometry(def('orbit').radius, 0.05, 5, 18, ORBIT_TRAIL_ARC).rotateX(Math.PI / 2);
  const bladeTrails = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(orbitTrailGeo, new THREE.MeshBasicMaterial({ color: 0x7fd0ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, fog: false }));
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    bladeTrails.push(m);
  }
  const bladeSpawnAt = [-1, -1, -1, -1, -1];
  let shownBlades = 0;

  // ---------- Shadow Clone pool: orbiting dark sprites that deal contact damage ----------
  const cloneGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  const cloneMat = new THREE.MeshStandardMaterial({ color: 0x3a2e4a, metalness: 0.5, roughness: 0.4, emissive: 0x2a1a4a, emissiveIntensity: 0.6 });
  const cloneMeshes = [];
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(cloneGeo, cloneMat);
    const glow = glowSprite(0x6a4c93, 1.4, 0.7);
    g.add(m, glow);
    g.visible = false;
    scene.add(g);
    cloneMeshes.push({ g, m, glow, active: false, angle: 0, radius: 0, dmg: 1, life: 0, x: 0, z: 0 });
  }

  // ---------- Blade Tempest pool: energy blades that orbit then launch ----------
  const tempestMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, fog: false });
  const tempestBladeMeshes = [];
  for (let i = 0; i < 24; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), tempestMat);
    blade.visible = false;
    blade.renderOrder = 2;
    scene.add(blade);
    tempestBladeMeshes.push({ mesh: blade, active: false, angle: 0, radius: 0, speed: 4, dmg: 1, tx: 0, tz: 0, state: 'orbit', life: 0 });
  }

  // =====================================================================
  // Explosions
  // =====================================================================
  // Shared blast: damage, fireball/meteor fireworks, rune circle, shockwave, scorch and light.
  function boom(x, z, radius, dmg, knock, kind, power, slot, palette) {
    for (const e of alive()) {
      const dx = e.x - x, dz = e.z - z;
      const d = Math.hypot(dx, dz) || 1e-4;
      if (d <= radius + e.radius * 0.6) ctx.hitEnemy(e, dmg, (dx / d) * knock, (dz / d) * knock);
    }
    const meteor = kind === 'meteor';
    const k = clamp01(radius / (meteor ? 2.6 : 2.2)) * (meteor ? 1.22 : 1); // visual size 1 .. ~2
    const pal = palette || PALETTE_FIRE;
    const col = pal.fill;
    const gy = gY(x, z);

    // Warm sparks from the shared effects pool.
    ctx.vfx.burst({ x, y: gy + 1.0, z }, {
      ...(meteor ? BIG_BLAST_VFX : BLAST_VFX),
      count: Math.round((meteor ? 28 : 22) * k),
      speed: 5.4 + 1.4 * k,
      ringScale: radius * 2.1 + 1.4,
      haloSize: radius * 1.45,
      haloLife: 0.34,
      ringLife: 0.44,
      sparkLife: 0.6,
    });

    // Element bloom: core, body, edge.
    spawnSprite(bloomPool, { x, y: gy + 1.0, z, mode: 'bloom', life: 0.34, s0: 0.7 * k, s1: 4.4 * k, c0: pal.bloomC0, c1: pal.bloomC1, alpha: 0.9, rise: 0.6 });
    spawnSprite(bloomPool, { x, y: gy + 1.3, z, mode: 'bloom', life: 0.6, s0: 0.6 * k, s1: 6.2 * k, c0: pal.bloomC1, c1: pal.sparkC1, alpha: 0.5, rise: 1.3 });
    spawnSprite(flarePool, { x, y: gy + 1.1, z, mode: 'flare', life: 0.22, s0: 1.8 * k, s1: 8.5 * k, c0: pal.flare, alpha: 0.85, spin: 2.5 });

    // Ground: shock ring, fantasy rune circle, glowing centre and a lasting scorch.
    spawnDecal(shockDecals, { x, z, r0: 0.4, r1: radius * 2.2, life: 0.46, alpha: 0.9, color: pal.shock });
    spawnDecal(shockDecals, { x, z, r0: 0.2, r1: radius * 1.5, life: 0.34, alpha: 0.6, color: pal.flare, delay: 0.05 });
    spawnDecal(runeDecals, { x, z, r0: radius * 0.5, r1: radius * 1.6, life: meteor ? 0.9 : 0.65, alpha: 0.7, color: pal.rune, spin: (Math.random() > 0.5 ? 1 : -1) * 1.1, y: 0.09 });
    spawnDecal(fillDecals, { x, z, r0: radius * 0.4, r1: radius * 1.6, life: 0.5, alpha: 0.55, color: col, y: 0.08 });
    if (meteor) {
      spawnCrater(x, z, radius * 0.82); // lasts 1 minute and slows enemies inside
    } else {
      spawnDecal(scorchDecals, { x, z, r1: radius * 1.05, life: 6, alpha: 0.72, rot: Math.random() * 6, y: 0.05 });
    }

    // Embers: hot fragments that arc out, cool from white to red and fall.
    const nEmber = Math.round((meteor ? 46 : 32) * k);
    for (let i = 0; i < nEmber; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * radius * 0.65;
      const sp = (2.5 + Math.random() * 6.5) * (0.7 + 0.4 * k);
      const up = 2 + Math.random() * (meteor ? 7.5 : 5.5);
      const useIce = pal === PALETTE_ICE;
      ember({
        x: x + Math.cos(a) * rr, y: gy + 0.35 + Math.random() * 0.9, z: z + Math.sin(a) * rr,
        vx: Math.cos(a) * sp, vy: up, vz: Math.sin(a) * sp,
        grav: -12, drag: 0.9,
        life: 0.55 + Math.random() * 0.75,
        s0: (0.28 + Math.random() * 0.34) * (0.9 + 0.3 * k), s1: 0.05,
        c0: i % 4 === 0 ? pal.sparkC0 : pal.emberC0, c1: i % 5 === 0 ? pal.emberC1 : pal.sparkC1,
        a: 1, pow: 0.9,
      });
    }

    // Element smoke billows rising from the blast.
    const nSmoke = Math.round((meteor ? 12 : 8) * k);
    for (let i = 0; i < nSmoke; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * radius * 0.6;
      smoke({
        x: x + Math.cos(a) * rr, y: gy + 0.5 + Math.random() * 0.7, z: z + Math.sin(a) * rr,
        vx: Math.cos(a) * (0.5 + Math.random() * 1.2), vy: 1.2 + Math.random() * 1.6, vz: Math.sin(a) * (0.5 + Math.random() * 1.2),
        buoy: 0.9, drag: 1.3,
        life: 1.1 + Math.random() * 1.1,
        s0: (0.7 + Math.random() * 0.5) * k, s1: (2.6 + Math.random() * 1.2) * k,
        c0: pal.smokeC0, c1: pal.smokeC1, a: 0.55, pow: 1.1, fadeIn: 0.12, delay: Math.random() * 0.08,
      });
    }

    if (meteor) {
      // Pillar of flame tongues rising from the crater.
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2;
        const rr = Math.random() * radius * 0.55;
        ember({
          x: x + Math.cos(a) * rr, y: gy + 0.5, z: z + Math.sin(a) * rr,
          vx: Math.cos(a) * (0.3 + Math.random() * 0.9), vy: 4.5 + Math.random() * 4.5, vz: Math.sin(a) * (0.3 + Math.random() * 0.9),
          buoy: 1.6, drag: 0.8,
          life: 0.42 + Math.random() * 0.3, delay: i * 0.025,
          s0: (1.1 + Math.random() * 0.7) * k, s1: 0.5 * k,
          c0: i % 2 ? pal.sparkC0 : pal.flare, c1: pal.emberC1, a: 0.9, pow: 0.7, floor: gy + 0.12,
        });
      }
    }

    flareLight(slot, x, gy + 1.3, z, pal.light, (meteor ? 85 : 62) * k, meteor ? 0.55 : 0.42);
    ctx.addTrauma?.((meteor ? 0.3 : 0.14) + 0.07 * k);
    ctx.sound('fireboom');
  }

  // =====================================================================
  // Casting (called by autoCast when a cooldown is ready)
  // =====================================================================

  function nearestEnemy(px, pz, maxDist) {
    let best = null, bd = maxDist;
    for (const e of ctx.enemies.list) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - px, e.z - pz) - e.radius * 0.5;
      if (d <= bd) { bd = d; best = e; }
    }
    return best;
  }

  // The enemy with the most neighbours inside `spread`, nearest to the player on a tie.
  function clusterEnemy(px, pz, maxDist, spread) {
    let best = null, bestScore = -1, bestD = Infinity;
    for (const e of ctx.enemies.list) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - px, e.z - pz);
      if (d > maxDist) continue;
      let score = 1;
      for (const o of ctx.enemies.list) {
        if (o !== e && o.alive && Math.hypot(o.x - e.x, o.z - e.z) <= spread) score += 1;
      }
      if (score > bestScore || (score === bestScore && d < bestD)) { bestScore = score; bestD = d; best = e; }
    }
    return best;
  }

  function castFireballs(l, px, pz, primary) {
    if (FX) fx('fireball', 'cast', { level: l, targets: [primary && primary.x !== undefined ? P(primary.x, primary.z) : null, ...nearestN(px, pz, def('fireball').count(l))].filter(Boolean).slice(0, def('fireball').count(l)) });
    const s = def('fireball');
    const n = s.count(l);
    const others = ctx.enemies.list
      .filter((e) => e.alive && e !== primary)
      .sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
    let started = 0;
    const lim = ctx.fieldRadius - 0.5;
    for (let i = 0; i < n; i++) {
      const b = fireballs.find((f) => !f.active);
      if (!b) break;
      let tx, tz;
      if (i === 0) { tx = primary.x; tz = primary.z; }
      else if (others[i - 1]) { tx = others[i - 1].x; tz = others[i - 1].z; }
      else {
        const a = i * 2.4 + Math.random() * 0.8;
        const rr = 0.9 + Math.random() * 1.3;
        tx = primary.x + Math.cos(a) * rr;
        tz = primary.z + Math.sin(a) * rr;
      }
      const rr = Math.hypot(tx, tz);
      if (rr > lim) { tx *= lim / rr; tz *= lim / rr; }
      b.active = true;
      b.launched = false;
      b.delay = i * 0.09;
      b.x = px; b.z = pz;
      b.tx = tx; b.tz = tz;
      b.life = 4;
      b.dmg = s.dmg(l);
      b.blast = s.blast(l);
      b.speed = s.speed(l);
      b.power = s.blast(l) / 2.2;
      b.slot = null;
      b.spin = Math.random() * 6;
      b.trail = 0; b.smokeT = 0;
      b.g.visible = false;
      started += 1;
    }
    if (started) {
      cooldowns.fireball = s.cooldown(l);
      // Signature: a flame vortex spirals up around the caster as the balls launch.
      castPulse('fire', px, pz, 1);
      spawnDecal(fillDecals, { x: px, z: pz, r0: 0.3, r1: 1.7, life: 0.38, alpha: 0.55, color: 0xff7a22, y: 0.08 });
      spawnDecal(shockDecals, { x: px, z: pz, r0: 1.5, r1: 0.35, life: 0.36, alpha: 0.75, color: 0xffb060, y: 0.1 });
      spawnSprite(flarePool, { x: px, y: gY(px, pz) + 1.4, z: pz, mode: 'flare', life: 0.22, s0: 1.2, s1: 4.4, c0: 0xffc070, alpha: 0.8, spin: 3 });
      // Level-scaled extra embers and a bigger launch flash.
      const gy = gY(px, pz);
      const nExtra = Math.min(8, 2 + l);
      for (let i = 0; i < nExtra; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 2 + Math.random() * 4;
        ember({ x: px + Math.cos(a) * 0.8, y: gy + 0.5, z: pz + Math.sin(a) * 0.8,
          vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * 2, vz: Math.sin(a) * sp,
          grav: -10, drag: 1.4, life: 0.35 + Math.random() * 0.25, s0: 0.35, s1: 0.04,
          c0: HOT_WHITE, c1: HOT_ORANGE, a: 0.95, pow: 1 });
      }
      spawnSprite(bloomPool, { x: px, y: gy + 1.2, z: pz, mode: 'bloom', life: 0.4, s0: 1, s1: 3 + l * 0.5, c0: 0xfff4d0, c1: 0xff6a1e, alpha: 0.7, rise: 0.5 });
    }
    return started > 0;
  }

  function castMeteor(l, tx, tz, px, pz) {
    fx('meteor', 'cast', { level: l, targets: [P(tx, tz)] });
    const s = def('meteor');
    const n = s.count(l);
    const lim = ctx.fieldRadius - 0.6;
    let started = 0;
    for (let i = 0; i < n; i++) {
      const m = meteors.find((mm) => !mm.active);
      if (!m) break;
      let x = tx, z = tz;
      if (i > 0) {
        // Extra meteors fall around the target so they cover more ground.
        const a = (i / (n - 1)) * Math.PI * 2 + Math.random() * 0.6;
        const rr = 1.4 + Math.random() * 0.9;
        x += Math.cos(a) * rr;
        z += Math.sin(a) * rr;
        const d2 = Math.hypot(x, z);
        if (d2 > lim) { x *= lim / d2; z *= lim / d2; }
      }
      const gy = gY(x, z); // the meteor lands on the ground height at its own spot
      m.active = true;
      m.x = x; m.z = z;
      m.gy = gy;
      m.y = gy + 16;
      m.vy = s.fall(l);
      m.dmg = s.dmg(l);
      m.blast = s.blast(l);
      m.power = s.blast(l) / 2.6;
      m.delay = i * 0.16;
      m.slot = null;
      m.trailT = 0; m.smokeT = 0;
      m.seed = Math.random() * 10;
      m.warn = spawnDecal(runeDecals, { x, z, mode: 'summon', r0: m.blast * 2.0, r1: m.blast * 1.05, life: 3, alpha: 0.95, color: 0xff7a2a, spin: 1.8, y: 0.09, delay: m.delay + 0.02 });
      m.g.visible = false;
      started += 1;
    }
    if (started) {
      cooldowns.meteor = s.cooldown(l);
      // Signature: a summoning sigil opens under the caster and fire pours up from it.
      castPulse('meteor', px, pz, 1);
      spawnDecal(runeDecals, { x: px, z: pz, mode: 'expand', r0: 0.4, r1: 1.45, life: 0.8, alpha: 0.75, color: 0xff7a22, spin: 2.2, y: 0.085 });
      spawnDecal(fillDecals, { x: px, z: pz, r0: 0.3, r1: 1.2, life: 0.5, alpha: 0.5, color: 0xff6a1e, y: 0.08 });
      spawnSprite(flarePool, { x: px, y: gY(px, pz) + 1.4, z: pz, mode: 'flare', life: 0.3, s0: 1.5, s1: 6 + l, c0: 0xffc070, alpha: 0.85, spin: 2 });
      spawnSprite(bloomPool, { x: px, y: gY(px, pz) + 1.0, z: pz, mode: 'bloom', life: 0.5, s0: 1, s1: 5 + l, c0: 0xff6a1e, c1: 0x8a1a06, alpha: 0.7, rise: 0.8 });
    }
    return started > 0;
  }

  function castLightning(l, px, pz, tx, tz) {
    fx('lightning', 'cast', { level: l, origin: P(px, pz) });
    const s = def('lightning');
    let first = null, bd = Math.max(1.5, s.jump(l) * 0.5);
    for (const e of ctx.enemies.list) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - tx, e.z - tz) - e.radius * 0.5;
      if (d <= bd) { bd = d; first = e; }
    }
    if (!first) return false;
    const hits = [first];
    let last = first;
    const max = s.targets(l);
    const jump = s.jump(l);
    while (hits.length < max) {
      let best = null, jd = jump;
      for (const e of ctx.enemies.list) {
        if (!e.alive || hits.includes(e)) continue;
        const d = Math.hypot(e.x - last.x, e.z - last.z);
        if (d < jd) { jd = d; best = e; }
      }
      if (!best) break;
      hits.push(best);
      last = best;
    }
    const wid = 0.34 + 0.045 * l;
    // Signature: static crawls in a tightening ring on the first target.
    castPulse('volt', first.x, first.z, 1.7);
    spawnDecal(shockDecals, { x: first.x, z: first.z, r0: 2.3, r1: 0.3, life: 0.34, alpha: 0.8, color: 0xfff4d0, y: 0.1 });
    let fromX = px, fromZ = pz, fromG = gY(px, pz);
    for (let hi = 0; hi < hits.length; hi++) {
      const e = hits[hi];
      const gy = gY(e.x, e.z);
      // Bolt from the sky, plus a chain bolt from the caster or the last enemy hit.
      const sx = e.x + (Math.random() - 0.5) * 2.2, sz = e.z + (Math.random() - 0.5) * 2.2;
      zapArc([sx, gy + 11.5, sz], [e.x, gy + 1.0, e.z], wid * 1.25, 0.24 + 0.01 * l, s.branches ? s.branches(l) : 2);
      zapArc([fromX, fromG + (hi === 0 ? 1.35 : 1.05), fromZ], [e.x, gy + 1.0, e.z], wid, 0.2 + 0.01 * l, 0);
      // Volt forks between consecutive chain targets.
      if (hi > 0) {
        const prev = hits[hi - 1];
        const pgy = gY(prev.x, prev.z);
        zapArc([prev.x, pgy + 1, prev.z], [e.x, gy + 1, e.z], wid * 0.9, 0.18 + 0.01 * l, 1);
      }
      // Impact flash, ground glow and volt sparks.
      spawnSprite(flarePool, { x: e.x, y: gy + 1.05, z: e.z, mode: 'flare', life: 0.24, s0: 1.6, s1: 4.8, c0: 0xfff4d0, alpha: 0.9, spin: 5 });
      spawnSprite(bloomPool, { x: e.x, y: gy + 1.0, z: e.z, mode: 'bloom', life: 0.3, s0: 0.5, s1: 3.2, c0: 0xfff4d0, c1: 0x1a4cff, alpha: 0.6 });
      spawnDecal(fillDecals, { x: e.x, z: e.z, r0: 0.2, r1: 1.5, life: 0.34, alpha: 0.65, color: 0x00f0ff, y: 0.09 });
      spawnDecal(shockDecals, { x: e.x, z: e.z, r0: 0.1, r1: 1.4, life: 0.3, alpha: 0.55, color: 0x00f0ff });
      flareLight(null, e.x, gy + 1.5, e.z, 0x00f0ff, 64, 0.3);
      for (let k = 0; k < 11; k++) {
        const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5.5;
        ember({
          x: e.x, y: gy + 1.0, z: e.z, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 4.5, vz: Math.sin(a) * sp,
          grav: -11, drag: 1.5, life: 0.3 + Math.random() * 0.4, s0: 0.3 + Math.random() * 0.2, s1: 0.04,
          c0: 0xfff4d0, c1: 0x1a4cff, a: 1, pow: 1,
        });
      }
      const fx = e.x - px, fz = e.z - pz;
      const fd = Math.hypot(fx, fz) || 1;
      ctx.hitEnemy(e, s.dmg(l), (fx / fd) * 2, (fz / fd) * 2);
      fromX = e.x; fromZ = e.z; fromG = gy;
    }
    cooldowns.lightning = s.cooldown(l);
    ctx.addTrauma?.(0.12);
    ctx.sound('zap');
    return true;
  }

  function castRing(l, tx, tz) {
    fx('ring', 'cast', { level: l, pos: P(tx, tz) });
    const s = def('ring');
    const R = s.radius(l);
    const knock = s.knock(l);
    const gy = gY(tx, tz);
    for (const e of alive()) {
      const dx = e.x - tx, dz = e.z - tz;
      const d = Math.hypot(dx, dz) || 1e-4;
      if (d <= R + e.radius) ctx.hitEnemy(e, s.dmg(l), (dx / d) * knock, (dz / d) * knock);
    }
    // Fantasy rune circle under a growing shock dome.
    spawnDecal(runeDecals, { x: tx, z: tz, r0: R * 0.45, r1: R, life: 1.15, alpha: 0.9, color: 0xfff4d0, spin: 0.7, y: 0.1 });
    spawnDecal(fillDecals, { x: tx, z: tz, r0: R * 0.3, r1: R * 1.05, life: 0.42, alpha: 0.6, color: 0x00f0ff, y: 0.08 });
    spawnDecal(shockDecals, { x: tx, z: tz, r0: R * 0.15, r1: R * 1.08, life: 0.46, alpha: 0.85, color: 0xfff4d0, y: 0.11 });
    spawnDecal(shockDecals, { x: tx, z: tz, r0: R * 0.1, r1: R * 0.72, life: 0.34, alpha: 0.65, color: 0x00f0ff, delay: 0.07, y: 0.11 });
    const dome = domes.find((d) => !d.active) || domes[0];
    dome.active = true; dome.age = 0; dome.life = 0.6; dome.x = tx; dome.z = tz; dome.r = R; dome.h = 1.9 + 0.3 * (R - 3.2); dome.alpha = 1;
    dome.mat.color.setHex(0x00f0ff);
    // Signature: sparks spiral up the dome like a small storm.
    castPulse('volt', tx, tz, R);
    spawnSprite(flarePool, { x: tx, y: gy + 1.0, z: tz, mode: 'flare', life: 0.26, s0: R * 0.6, s1: R * 2.6, c0: 0xfff4d0, alpha: 0.8, spin: 1.6 });
    spawnSprite(bloomPool, { x: tx, y: gy + 0.9, z: tz, mode: 'bloom', life: 0.45, s0: R * 0.3, s1: R * 1.7, c0: 0xfff4d0, c1: 0x1a4cff, alpha: 0.6, rise: 0.5 });
    // Crackling arcs across the ring (more at higher level).
    const nArcs = 6 + Math.floor(l / 3);
    for (let i = 0; i < nArcs; i++) {
      const a = (i / nArcs) * Math.PI * 2 + Math.random() * 0.6;
      const ex = tx + Math.cos(a) * R * (0.75 + Math.random() * 0.2);
      const ez = tz + Math.sin(a) * R * (0.75 + Math.random() * 0.2);
      const ix = tx + Math.cos(a + 0.5) * R * 0.15, iz = tz + Math.sin(a + 0.5) * R * 0.15;
      zapArc([ix, gy + 0.25 + Math.random() * 0.4, iz], [ex, gy + 0.2 + Math.random() * 0.7, ez], 0.26 + 0.02 * l, 0.26, 1);
    }
    // Volt-white sparks pushed out along the ring.
    const nSpark = Math.round(34 + R * 3);
    for (let i = 0; i < nSpark; i++) {
      const a = (i / nSpark) * Math.PI * 2 + Math.random() * 0.3;
      const sp = (3 + Math.random() * 5) * (R / 3.6);
      const rr = R * (0.55 + Math.random() * 0.35);
      ember({
        x: tx + Math.cos(a) * rr, y: gy + 0.25 + Math.random() * 0.9, z: tz + Math.sin(a) * rr,
        vx: Math.cos(a) * sp, vy: 1.2 + Math.random() * 3.4, vz: Math.sin(a) * sp,
        grav: -6, drag: 2.2, life: 0.45 + Math.random() * 0.5, s0: 0.3 + Math.random() * 0.3, s1: 0.04,
        c0: 0xfff4d0, c1: 0x1a4cff, a: 1, pow: 1,
      });
    }
    flareLight(null, tx, gy + 1.4, tz, 0x00f0ff, 74, 0.5);
    ctx.addTrauma?.(0.2);
    ctx.sound('nova');
    return true;
  }

  function autoCast(px, pz) {
    let l = usable('fireball');
    if (l && cooldowns.fireball <= 0) {
      const t = nearestEnemy(px, pz, 15);
      if (t) castFireballs(l, px, pz, t);
    }
    l = usable('meteor');
    if (l && cooldowns.meteor <= 0) {
      const s = def('meteor');
      const t = clusterEnemy(px, pz, 16, s.blast(l) + 0.4);
      if (t) castMeteor(l, t.x, t.z, px, pz);
    }
    l = usable('lightning');
    if (l && cooldowns.lightning <= 0) {
      const t = nearestEnemy(px, pz, 12.5);
      if (t) castLightning(l, px, pz, t.x, t.z);
    }
    l = usable('ring');
    if (l && cooldowns.ring <= 0) {
      const s = def('ring');
      const t = clusterEnemy(px, pz, 13, s.radius(l) * 0.55);
      if (t) { cooldowns.ring = s.cooldown(l); castRing(l, t.x, t.z); }
    }
    // --- new automatic skills ---
    l = usable('voidRift');
    if (l && cooldowns.voidRift <= 0) {
      const s = def('voidRift');
      const t = clusterEnemy(px, pz, 14, s.radius(l) * 0.6);
      if (t) { cooldowns.voidRift = s.cooldown(l); castVoidRift(l, t.x, t.z); }
    }
    l = usable('chronoShift');
    if (l && cooldowns.chronoShift <= 0) {
      const s = def('chronoShift');
      const t = clusterEnemy(px, pz, 15, s.radius(l) * 0.5);
      if (t) { cooldowns.chronoShift = s.cooldown(l); castChronoShift(l, t.x, t.z); }
    }
    l = usable('thunderGod');
    if (l && cooldowns.thunderGod <= 0) {
      const t = nearestEnemy(px, pz, 13);
      if (t) { cooldowns.thunderGod = def('thunderGod').cooldown(l); castThunderGod(l, t.x, t.z); }
    }
    l = usable('frostNova');
    if (l && cooldowns.frostNova <= 0) {
      const s = def('frostNova');
      const t = clusterEnemy(px, pz, 13, s.radius(l) * 0.5);
      if (t) { cooldowns.frostNova = s.cooldown(l); castFrostNova(l, t.x, t.z); }
    }
    l = usable('gravityWell');
    if (l && cooldowns.gravityWell <= 0) {
      const s = def('gravityWell');
      const t = clusterEnemy(px, pz, 14, s.radius(l) * 0.5);
      if (t) { cooldowns.gravityWell = s.cooldown(l); castGravityWell(l, t.x, t.z); }
    }
    l = usable('plasmaBeam');
    if (l && cooldowns.plasmaBeam <= 0) {
      const t = nearestEnemy(px, pz, 14);
      if (t) { cooldowns.plasmaBeam = def('plasmaBeam').cooldown(l); castPlasmaBeam(l, px, pz, t.x, t.z); }
    }
    l = usable('bladeTempest');
    if (l && cooldowns.bladeTempest <= 0) {
      const s = def('bladeTempest');
      const t = nearestEnemy(px, pz, s.range(l));
      if (t) { cooldowns.bladeTempest = s.cooldown(l); castBladeTempest(l, px, pz, t.x, t.z); }
    }
  }

  // =====================================================================
  // New automatic skill casts
  // =====================================================================
  function castVoidRift(l, x, z) {
    fx('voidRift', 'cast', { level: l, pos: P(x, z) });
    const s = def('voidRift');
    const n = s.count(l);
    const gy = gY(x, z);
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n - 1)) * Math.PI * 2;
      const rr = 0.8 + Math.random() * 1.4;
      const rx = x + Math.cos(a) * rr, rz = z + Math.sin(a) * rr;
      rifts.push({ x: rx, z: rz, r: s.radius(l), pull: s.pull(l), dmg: s.dmg(l), life: s.duration(l), age: 0, dmgT: 0 });
      spawnDecal(shockDecals, { x: rx, z: rz, r0: 0.4, r1: s.radius(l) * 1.8, life: s.duration(l), alpha: 0.7, color: 0xb0a8f0, y: 0.09, spin: 1 });
      spawnDecal(runeDecals, { x: rx, z: rz, r0: 0.3, r1: s.radius(l) * 0.9, life: s.duration(l), alpha: 0.5, color: 0x4a2a8a, y: 0.08, spin: 0.8 });
      spawnSprite(bloomPool, { x: rx, y: gy + 1, z: rz, mode: 'bloom', life: 0.4, s0: 0.8, s1: 3, c0: 0x8a6fb0, c1: 0x3a2e4a, alpha: 0.6 });
      // Void particles spiraling inward.
      for (let k = 0; k < 4; k++) {
        const aa = Math.random() * Math.PI * 2, rr2 = s.radius(l) * 0.5;
        ember({ x: rx + Math.cos(aa) * rr2, y: gy + 0.3, z: rz + Math.sin(aa) * rr2,
          vx: -Math.cos(aa) * 1.2, vy: 0.6, vz: -Math.sin(aa) * 1.2,
          grav: -8, drag: 1.2, life: 0.4, s0: 0.25, s1: 0.04, c0: 0xb0a8f0, c1: 0x4a2a8a, a: 0.9 });
      }
    }
    ctx.addTrauma?.(0.15);
    ctx.sound('cast');
  }
  function updateRifts(dt) {
    for (let i = rifts.length - 1; i >= 0; i--) {
      const r = rifts[i];
      r.age += dt; r.dmgT += dt;
      if (r.age >= r.life) { rifts.splice(i, 1); continue; }
      const gy = gY(r.x, r.z);
      r.emitT = (r.emitT || 0) + dt;
      while (r.emitT > 0.04) {
        r.emitT -= 0.04;
        const a = Math.random() * Math.PI * 2, rr = r.r * (0.3 + Math.random() * 0.7);
        ember({ x: r.x + Math.cos(a) * rr, y: gy + 0.5, z: r.z + Math.sin(a) * rr,
          vx: -Math.cos(a) * 1.4, vy: 0.8, vz: -Math.sin(a) * 1.4,
          grav: -9, drag: 1.3, life: 0.45, s0: 0.3, s1: 0.04, c0: 0xb0a8f0, c1: 0x4a2a8a, a: 0.9 });
      }
      if (r.dmgT > 0.4) {
        r.dmgT = 0;
        for (const e of alive()) {
          const dx = e.x - r.x, dz = e.z - r.z;
          const d = Math.hypot(dx, dz) || 1e-4;
          if (d <= r.r + e.radius) ctx.hitEnemy(e, r.dmg * 0.4, (dx / d) * (-r.pull * 2.5), (dz / d) * (-r.pull * 2.5));
        }
      }
    }
  }
  function castChronoShift(l, x, z) {
    fx('chronoShift', 'cast', { level: l, player: P(x, z) });
    const s = def('chronoShift');
    const gy = gY(x, z);
    spawnDecal(shockDecals, { x, z, r0: 0.4, r1: s.radius(l) * 1.9, life: s.duration(l), alpha: 0.6, color: 0x8fd4ff, y: 0.1, spin: 0.6 });
    spawnDecal(runeDecals, { x, z, r0: 0.3, r1: s.radius(l) * 0.9, life: s.duration(l), alpha: 0.4, color: 0x3a8ee6, y: 0.08, spin: 1.2 });
    spawnSprite(bloomPool, { x, y: gy + 0.8, z, mode: 'bloom', life: 0.5, s0: 1, s1: s.radius(l) * 1.4, c0: 0xbfe6ff, c1: 0x3a8ee6, alpha: 0.5 });
    // Time-distortion embers drifting upward.
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * Math.PI * 2, rr = s.radius(l) * 0.4;
      ember({ x: x + Math.cos(a) * rr, y: gy + 0.5, z: z + Math.sin(a) * rr,
        vx: 0, vy: 1.4, vz: 0, buoy: 0.5, drag: 1.2, life: 0.5, s0: 0.3, s1: 0.05, c0: 0xbfe6ff, c1: 0x3a8ee6, a: 0.8 });
    }
    chronoZones.push({ x, z, r: s.radius(l), slow: s.slowMul(l), life: s.duration(l), age: 0 });
    ctx.addTrauma?.(0.1);
    ctx.sound('cast');
  }
  const chronoZones = [];
  function updateChrono(dt) {
    for (let i = chronoZones.length - 1; i >= 0; i--) {
      const c = chronoZones[i];
      c.age += dt;
      if (c.age >= c.life) { chronoZones.splice(i, 1); continue; }
      const gy = gY(c.x, c.z);
      c.emitT = (c.emitT || 0) + dt;
      while (c.emitT > 0.05) {
        c.emitT -= 0.05;
        const a = Math.random() * Math.PI * 2, rr = c.r * (0.3 + Math.random() * 0.7);
        ember({ x: c.x + Math.cos(a) * rr, y: gy + 0.6, z: c.z + Math.sin(a) * rr,
          vx: 0, vy: 0.6, vz: 0, buoy: 0.4, drag: 1.5, life: 0.5, s0: 0.25, s1: 0.05, c0: 0xbfe6ff, c1: 0x3a8ee6, a: 0.8 });
      }
      // apply slow to enemies inside
      for (const e of alive()) {
        const dx = e.x - c.x, dz = e.z - c.z;
        if (Math.hypot(dx, dz) <= c.r + e.radius) {
          e.slowT = Math.max(e.slowT || 0, 0.35);
          e.slowMul = Math.min(e.slowMul || 1, c.slow);
        }
      }
    }
  }
  function castThunderGod(l, x, z) {
    fx('thunderGod', 'cast', { level: l, origin: P(ctx.player.pos.x, ctx.player.pos.z), targets: nearestN(x, z, def('thunderGod').targets(l)) });
    const s = def('thunderGod');
    let first = null, bd = s.jump(l) * 0.6;
    for (const e of alive()) {
      const d = Math.hypot(e.x - x, e.z - z) - e.radius * 0.5;
      if (d < bd) { bd = d; first = e; }
    }
    if (!first) return;
    const hits = [first];
    let last = first;
    while (hits.length < s.targets(l)) {
      let best = null, jd = s.jump(l);
      for (const e of alive()) {
        if (!e.alive || hits.includes(e)) continue;
        const d = Math.hypot(e.x - last.x, e.z - last.z);
        if (d < jd) { jd = d; best = e; }
      }
      if (!best) break;
      hits.push(best); last = best;
    }
    const gy = gY(x, z);
    spawnDecal(shockDecals, { x: first.x, z: first.z, r0: 1.5, r1: 0.3, life: 0.34, alpha: 0.8, color: 0xfff4d0, y: 0.1 });
    spawnDecal(runeDecals, { x: first.x, z: first.z, r0: 0.3, r1: 1.2, life: 0.4, alpha: 0.5, color: 0x1a4cff, y: 0.08, spin: 1.5 });
    let fromX = x, fromZ = z, fromG = gy;
    const wid = 0.34 + 0.045 * l;
    for (let hi = 0; hi < hits.length; hi++) {
      const e = hits[hi];
      const egy = gY(e.x, e.z);
      const sx = e.x + (Math.random() - 0.5) * 2.2, sz = e.z + (Math.random() - 0.5) * 2.2;
      zapArc([sx, egy + 10, sz], [e.x, egy + 1, e.z], wid * 1.3, 0.25 + 0.01 * l, s.branches(l));
      zapArc([fromX, fromG + 1.2, fromZ], [e.x, egy + 1, e.z], wid, 0.2 + 0.01 * l, 0);
      // Volt forks between consecutive chain targets.
      if (hi > 0) {
        const prev = hits[hi - 1];
        const pgy = gY(prev.x, prev.z);
        zapArc([prev.x, pgy + 1, prev.z], [e.x, egy + 1, e.z], wid * 0.9, 0.18 + 0.01 * l, 1);
      }
      spawnSprite(flarePool, { x: e.x, y: egy + 1.05, z: e.z, mode: 'flare', life: 0.24, s0: 1.6, s1: 4.8, c0: 0xfff4d0, alpha: 0.9, spin: 5 });
      spawnSprite(bloomPool, { x: e.x, y: egy + 1.0, z: e.z, mode: 'bloom', life: 0.3, s0: 0.5, s1: 3.2, c0: 0xfff4d0, c1: 0x1a4cff, alpha: 0.6 });
      flareLight(null, e.x, egy + 1.5, e.z, 0x00f0ff, 66, 0.3);
      const fx = e.x - x, fz = e.z - z; const fd = Math.hypot(fx, fz) || 1;
      ctx.hitEnemy(e, s.dmg(l), (fx / fd) * 2.5, (fz / fd) * 2.5);
      fromX = e.x; fromZ = e.z; fromG = egy;
    }
    ctx.addTrauma?.(0.14);
    ctx.sound('zap');
  }
  function castFrostNova(l, x, z) {
    fx('frostNova', 'cast', { level: l, pos: P(x, z) });
    const s = def('frostNova');
    const gy = gY(x, z);
    for (let w = 0; w < s.waves(l); w++) {
      frostWaves.push({ x, z, r: 0, rMax: s.radius(l), dmg: s.dmg(l), freeze: s.freezeDuration(l), life: s.radius(l) / 4, age: 0, delay: w * 0.35 });
      spawnDecal(shockDecals, { x, z, r0: 0.4, r1: s.radius(l) * 1.7, life: 0.6, alpha: 0.65, color: 0x8fd4ff, y: 0.09, delay: w * 0.35 });
      spawnDecal(runeDecals, { x, z, r0: 0.3, r1: s.radius(l) * 0.9, life: 0.5, alpha: 0.5, color: 0x3a8ee6, y: 0.08, spin: 1, delay: w * 0.35 });
      spawnSprite(bloomPool, { x, y: gy + 0.9, z, mode: 'bloom', life: 0.4, s0: 0.8, s1: 3 + l * 0.3, c0: 0xbfe6ff, c1: 0x3a8ee6, alpha: 0.6 });
    }
    // Frost crystal shards bursting outward at the center.
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 4;
      ember({ x, y: gy + 0.8, z, vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * 2, vz: Math.sin(a) * sp,
        grav: -10, drag: 1.6, life: 0.4 + Math.random() * 0.2, s0: 0.4, s1: 0.04, c0: 0xeefaff, c1: 0x2a6cff, a: 0.95 });
    }
    ctx.addTrauma?.(0.16);
    ctx.sound('nova');
  }
  const frostWaves = [];
  function updateFrostWaves(dt) {
    for (let i = frostWaves.length - 1; i >= 0; i--) {
      const w = frostWaves[i];
      w.delay -= dt;
      if (w.delay > 0) continue;
      w.age += dt; w.r = Math.min(w.rMax, w.age * 4);
      if (w.age >= w.life) { frostWaves.splice(i, 1); continue; }
      const gy = gY(w.x, w.z);
      for (const e of alive()) {
        const dx = e.x - w.x, dz = e.z - w.z;
        const d = Math.hypot(dx, dz) || 1e-4;
        const band = d <= w.r + e.radius && d > w.r - 0.9;
        if (band) {
          ctx.hitEnemy(e, w.dmg * 0.5, (dx / d) * 3, (dz / d) * 3);
          e.slowT = Math.max(e.slowT || 0, w.freeze);
          e.slowMul = 0;
        }
      }
      cemitT = (cemitT || 0) + dt;
      while (cemitT > 0.03) {
        cemitT -= 0.03;
        const a = Math.random() * Math.PI * 2, rr = w.r * 0.7;
        ember({ x: w.x + Math.cos(a) * rr, y: gy + 0.5, z: w.z + Math.sin(a) * rr,
          vx: 0, vy: 1.2, vz: 0, buoy: 0.5, drag: 1.4, life: 0.5, s0: 0.3, s1: 0.05, c0: 0xbfe6ff, c1: 0x3a8ee6, a: 0.85 });
      }
    }
  }
  let cemitT = 0;
  function castGravityWell(l, x, z) {
    fx('gravityWell', 'cast', { level: l, pos: P(x, z) });
    const s = def('gravityWell');
    const gy = gY(x, z);
    wells.push({ x, z, r: s.radius(l), pull: s.pull(l), dmg: s.dmg(l), life: s.duration(l), age: 0, dmgT: 0, pulseT: 0, pulses: s.pulses(l) });
    spawnDecal(shockDecals, { x, z, r0: 0.4, r1: s.radius(l) * 1.9, life: s.duration(l), alpha: 0.7, color: 0xb0a8f0, y: 0.09, spin: 0.9 });
    spawnDecal(runeDecals, { x, z, r0: 0.3, r1: s.radius(l) * 0.9, life: s.duration(l), alpha: 0.5, color: 0x4a2a8a, y: 0.08, spin: 1.4 });
    spawnSprite(bloomPool, { x, y: gy + 0.9, z, mode: 'bloom', life: 0.5, s0: 1, s1: s.radius(l) * 1.4, c0: 0x8a6fb0, c1: 0x3a2e4a, alpha: 0.6 });
    // Void particles being pulled into the well.
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * Math.PI * 2, rr = s.radius(l) * 0.3;
      ember({ x: x + Math.cos(a) * rr, y: gy + 0.4, z: z + Math.sin(a) * rr,
        vx: -Math.cos(a) * 1.5, vy: 1.1, vz: -Math.sin(a) * 1.5,
        grav: -9, drag: 1.3, life: 0.45, s0: 0.28, s1: 0.04, c0: 0xb0a8f0, c1: 0x4a2a8a, a: 0.9 });
    }
    ctx.addTrauma?.(0.15);
    ctx.sound('cast');
  }
  function updateWells(dt) {
    for (let i = wells.length - 1; i >= 0; i--) {
      const w = wells[i];
      w.age += dt; w.dmgT += dt; w.pulseT += dt;
      if (w.age >= w.life) { wells.splice(i, 1); continue; }
      const gy = gY(w.x, w.z);
      w.emitT = (w.emitT || 0) + dt;
      while (w.emitT > 0.05) {
        w.emitT -= 0.05;
        const a = Math.random() * Math.PI * 2, rr = w.r * (0.3 + Math.random() * 0.7);
        ember({ x: w.x + Math.cos(a) * rr, y: gy + 0.6, z: w.z + Math.sin(a) * rr,
          vx: -Math.cos(a) * 1.2, vy: 0.9, vz: -Math.sin(a) * 1.2,
          grav: -10, drag: 1.4, life: 0.5, s0: 0.3, s1: 0.04, c0: 0xb0a8f0, c1: 0x4a2a8a, a: 0.9 });
      }
      if (w.dmgT > 0.45) {
        w.dmgT = 0;
        for (const e of alive()) {
          const dx = e.x - w.x, dz = e.z - w.z;
          const d = Math.hypot(dx, dz) || 1e-4;
          if (d <= w.r + e.radius) ctx.hitEnemy(e, w.dmg * 0.4, (dx / d) * (-w.pull * 2.2), (dz / d) * (-w.pull * 2.2));
        }
      }
    }
  }
  function castPlasmaBeam(l, px, pz, tx, tz) {
    fx('plasmaBeam', 'fire', { level: l, dir: P(tx - px, tz - pz) });
    const s = def('plasmaBeam');
    const n = s.beams(l);
    const gy = gY(px, pz);
    castPulse('volt', px, pz, 1);
    spawnDecal(runeDecals, { x: px, z: pz, r0: 0.3, r1: 1.2, life: 0.5, alpha: 0.6, color: 0x1a4cff, spin: 1.5, y: 0.08 });
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(tz - pz, tx - px) + ((i - (n - 1) / 2) * 0.18);
      beams.push({ x: px, z: pz, tx: px + Math.cos(a) * s.length(l), tz: pz + Math.sin(a) * s.length(l), life: s.duration(l), age: 0, dmg: s.dmg(l), width: s.width(l), tickT: 0 });
      spawnSprite(flarePool, { x: px, y: gy + 1, z: pz, mode: 'flare', life: 0.2, s0: 1.2, s1: 4, c0: 0xfff4d0, alpha: 0.9, spin: 3 });
      spawnDecal(shockDecals, { x: px, z: pz, r0: 0.2, r1: 1.3, life: 0.25, alpha: 0.7, color: 0x00f0ff, y: 0.09 });
    }
    // Volt embers at the caster as beams fire.
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 3;
      ember({ x: px, y: gy + 0.8, z: pz, vx: Math.cos(a) * sp, vy: 1.5, vz: Math.sin(a) * sp,
        grav: -10, drag: 1.5, life: 0.35, s0: 0.3, s1: 0.04, c0: 0xfff4d0, c1: 0x1a4cff, a: 0.9 });
    }
    ctx.addTrauma?.(0.1);
    ctx.sound('zap');
  }
  function updatePlasmaBeams(dt) {
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      b.age += dt; b.tickT += dt;
      if (b.age >= b.life) { beams.splice(i, 1); continue; }
      // draw beam as a ribbon between endpoints
      const midX = (b.x + b.tx) / 2, midZ = (b.z + b.tz) / 2;
      const len = Math.hypot(b.tx - b.x, b.tz - b.z) || 1;
      zapArc([b.x, gY(b.x, b.z) + 1, b.z], [b.tx, gY(b.tx, b.tz) + 1, b.tz], b.width, 0.15, 0);
      if (b.tickT > 0.12) {
        b.tickT = 0;
        for (const e of alive()) {
          // distance from enemy to beam segment
          const ex = e.x, ez = e.z;
          const dx = b.tx - b.x, dz = b.tz - b.z;
          const t = Math.max(0, Math.min(1, ((ex - b.x) * dx + (ez - b.z) * dz) / (len * len)));
          const cx = b.x + dx * t, cz = b.z + dz * t;
          const d = Math.hypot(ex - cx, ez - cz) || 1e-4;
          if (d <= b.width * 1.4 + e.radius) ctx.hitEnemy(e, b.dmg * 0.35, 0, 0);
        }
      }
    }
  }
  function castBladeTempest(l, px, pz, tx, tz) {
    fx('bladeTempest', 'launch', { level: l, dir: P(tx - px, tz - pz) });
    const s = def('bladeTempest');
    const n = s.count(l);
    const gy = gY(px, pz);
    const base = Math.atan2(tz - pz, tx - px);
    castPulse('arcane', px, pz, 1);
    spawnDecal(runeDecals, { x: px, z: pz, r0: 0.3, r1: 1.3, life: 0.6, alpha: 0.7, color: 0xc0a0ff, spin: 2, y: 0.08 });
    spawnSprite(flarePool, { x: px, y: gy + 1, z: pz, mode: 'flare', life: 0.3, s0: 1.5, s1: 6, c0: 0xc0a0ff, alpha: 0.9, spin: 3 });
    for (let i = 0; i < n; i++) {
      const a = base + ((i / Math.max(1, n - 1)) - 0.5) * 1.6;
      tempestBlades.push({ x: px, z: pz, angle: a, speed: 7 + l * 0.3, dmg: s.dmg(l), life: 1.2, age: 0, state: 'fly', r: 0 });
      spawnSprite(bloomPool, { x: px, y: gy + 1, z: pz, mode: 'bloom', life: 0.25, s0: 0.8, s1: 2.6, c0: 0xc0a0ff, c1: 0x4a2a8a, alpha: 0.7, spin: 4 });
      // Arcane embers spiraling as blades launch.
      for (let k = 0; k < 3; k++) {
        const aa = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 2;
        ember({ x: px, y: gy + 0.8, z: pz, vx: Math.cos(aa) * sp, vy: 1.2 + Math.random() * 1.5, vz: Math.sin(aa) * sp,
          grav: -9, drag: 1.4, life: 0.3, s0: 0.28, s1: 0.04, c0: 0xc0a0ff, c1: 0x4a2a8a, a: 0.9 });
      }
    }
    ctx.addTrauma?.(0.14);
    ctx.sound('cast');
  }
  function updateBladeTempest(dt, px, pz) {
    const s = def('bladeTempest');
    for (const tb of tempestBladeMeshes) tb.mesh.visible = false;
    for (let i = tempestBlades.length - 1; i >= 0; i--) {
      const b = tempestBlades[i];
      b.age += dt;
      if (b.age >= b.life) { tempestBlades.splice(i, 1); continue; }
      b.x += Math.cos(b.angle) * b.speed * dt;
      b.z += Math.sin(b.angle) * b.speed * dt;
      const gy = gY(b.x, b.z);
      const tb = tempestBladeMeshes[i % tempestBladeMeshes.length];
      tb.mesh.visible = true;
      tb.mesh.position.set(b.x, gy + 0.5, b.z);
      tb.mesh.rotation.set(Math.PI / 2, b.angle, 0);
      tb.mesh.scale.setScalar(0.6 + 0.4 * Math.sin(b.age * 20));
      for (const e of alive()) {
        const d = Math.hypot(e.x - b.x, e.z - b.z) || 1e-4;
        if (d <= 0.5 + e.radius && b.state === 'fly') {
          ctx.hitEnemy(e, b.dmg, Math.cos(b.angle) * 4, Math.sin(b.angle) * 4);
          b.state = 'hit';
        }
      }
    }
  }

  // =====================================================================
  // Manual ultimate abilities (activated via Q/E or the ultimate touch button)
  // =====================================================================
  function castSingularity(l, ppos) {
    fx('singularity', 'cast', { level: l, pos: P(ppos.x, ppos.z) });
    const s = def('singularity');
    const n = s.count(l);
    const px = ppos.x, pz = ppos.z, gy = gY(px, pz);
    castPulse('void', px, pz, 2);
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n - 1)) * Math.PI * 2;
      const rr = 2 + Math.random() * 1.5;
      const x = px + Math.cos(a) * rr, z = pz + Math.sin(a) * rr;
      singularities.push({ x, z, r: s.radius(l), pull: s.pull(l), dmg: s.dmg(l), life: s.duration(l), lvl: l, age: 0, dmgT: 0, exploded: false, explR: s.explosion(l) });
      spawnDecal(runeDecals, { x, z, r0: 0.4, r1: s.radius(l) * 2, life: s.duration(l), alpha: 0.9, color: 0x2a1a4a, y: 0.1, spin: 1.4 });
      spawnDecal(fillDecals, { x, z, r0: 0.3, r1: s.radius(l) * 1.1, life: s.duration(l), alpha: 0.5, color: 0x4a2a8a, y: 0.09 });
      spawnSprite(bloomPool, { x, y: gy + 1, z, mode: 'bloom', life: 0.6, s0: 0.8, s1: s.radius(l) * 1.6, c0: 0x6a4c93, c1: 0x2a1a4a, alpha: 0.7 });
      // Void particles spiraling into each singularity.
      for (let k = 0; k < 4; k++) {
        const aa = Math.random() * Math.PI * 2, rr2 = s.radius(l) * 0.4;
        ember({ x: x + Math.cos(aa) * rr2, y: gy + 0.5, z: z + Math.sin(aa) * rr2,
          vx: -Math.cos(aa) * 1.2, vy: 0.8, vz: -Math.sin(aa) * 1.2,
          grav: -9, drag: 1.3, life: 0.45, s0: 0.28, s1: 0.04, c0: 0xb0a8f0, c1: 0x4a2a8a, a: 0.95 });
      }
    }
    ctx.addTrauma?.(0.4);
    ctx.sound('bossRoar');
  }
  const singularities = [];
  function updateSingularities(dt) {
    for (let i = singularities.length - 1; i >= 0; i--) {
      const s = singularities[i];
      s.age += dt; s.dmgT += dt;
      if (!s.exploded && s.age >= s.life) {
        s.exploded = true;
        boom(s.x, s.z, s.explR, s.dmg * 2, 14, 'fire', s.power || 1, null, PALETTE_VOID);
      }
      if (s.age >= s.life + 0.6) { singularities.splice(i, 1); continue; }
      const gy = gY(s.x, s.z);
      s.emitT = (s.emitT || 0) + dt;
      while (s.emitT > 0.04) {
        s.emitT -= 0.04;
        const a = Math.random() * Math.PI * 2, rr = s.r * (0.3 + Math.random() * 0.7);
        ember({ x: s.x + Math.cos(a) * rr, y: gy + 0.6, z: s.z + Math.sin(a) * rr,
          vx: -Math.cos(a) * 1.5, vy: 1, vz: -Math.sin(a) * 1.5,
          grav: -11, drag: 1.5, life: 0.5, s0: 0.3, s1: 0.04, c0: 0x6a4c93, c1: 0x2a1a4a, a: 0.95 });
      }
      if (s.dmgT > 0.4 && !s.exploded) {
        s.dmgT = 0;
        for (const e of alive()) {
          const dx = e.x - s.x, dz = e.z - s.z;
          const d = Math.hypot(dx, dz) || 1e-4;
          if (d <= s.r + e.radius) ctx.hitEnemy(e, s.dmg * 0.4, (dx / d) * (-s.pull * 3), (dz / d) * (-s.pull * 3));
        }
      }
    }
  }
  function castPhoenixRebirth(l, ppos) {
    fx('phoenixRebirth', 'cast', { level: l });
    const s = def('phoenixRebirth');
    const px = ppos.x, pz = ppos.z, gy = gY(px, pz);
    phoenixActive = { x: px, z: pz, life: s.duration(l), age: 0, dmg: s.explosionDmg(l), radius: s.explosionRadius(l) };
    castPulse('celestial', px, pz, 2);
    spawnDecal(shockDecals, { x: px, z: pz, r0: 0.4, r1: 2.2, life: s.duration(l), alpha: 0.8, color: 0xff6a1e, y: 0.1 });
    spawnDecal(runeDecals, { x: px, z: pz, r0: 0.3, r1: 1.1, life: s.duration(l), alpha: 0.6, color: 0x8a1a06, y: 0.09, spin: 1.8 });
    spawnSprite(flarePool, { x: px, y: gy + 1.2, z: pz, mode: 'flare', life: 0.4, s0: 2, s1: 8, c0: 0xffc070, alpha: 0.9, spin: 4 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ember({ x: px + Math.cos(a) * 1.4, y: gy + 0.8, z: pz + Math.sin(a) * 1.4,
        vx: -Math.cos(a) * 2, vy: 2 + Math.random() * 3, vz: -Math.sin(a) * 2,
        grav: -9, drag: 1.6, life: 0.4, s0: 0.8, s1: 0.05, c0: 0xfff4d0, c1: 0xff3a0c, a: 1 });
    }
    ctx.addTrauma?.(0.3);
    ctx.sound('cast');
  }
  let phoenixActive = null;
  function updatePhoenix(dt, px, pz) {
    if (!phoenixActive) return;
    phoenixActive.age += dt;
    if (phoenixActive.age >= phoenixActive.life) {
      boom(phoenixActive.x, phoenixActive.z, phoenixActive.radius, phoenixActive.dmg, 16, 'fire', 2, null, PALETTE_CELESTIAL);
      phoenixActive = null;
      return;
    }
    // protection: reduce incoming damage handled via onPlayerDamaged; here we just aura
    const gy = gY(px, pz);
    const t = phoenixActive.age;
    for (let i = 0; i < 2; i++) {
      const a = t * 8 + i * 2.094, rr = 1.6 + Math.sin(t * 5 + i) * 0.4;
      ember({ x: px + Math.cos(a) * rr, y: gy + 1, z: pz + Math.sin(a) * rr,
        vx: 0, vy: 1.4, vz: 0, buoy: 0.7, drag: 1.5, life: 0.25, s0: 0.6, s1: 0.04, c0: 0xfff4d0, c1: 0xff6a1e, a: 0.9 });
    }
    for (const e of alive()) {
      const d = Math.hypot(e.x - px, e.z - pz) || 1e-4;
      if (d <= 2.2) ctx.hitEnemy(e, phoenixActive.dmg * 0.25 * dt * 30, 0, 0);
    }
  }
  function castMeteorStorm(l, ppos) {
    fx('meteorStorm', 'cast', { level: l, targets: nearestN(ppos.x, ppos.z, def('meteorStorm').count(l)) });
    const s = def('meteorStorm');
    const px = ppos.x, pz = ppos.z;
    const targets = [];
    for (const e of alive()) targets.push(e);
    targets.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
    const n = Math.min(s.count(l), Math.max(1, targets.length));
    let started = 0;
    for (let i = 0; i < n && started < s.count(l); i++) {
      const t = targets[i % targets.length];
      if (!t) continue;
      const m = meteors.find((mm) => !mm.active);
      if (!m) continue;
      const gy = gY(t.x, t.z);
      m.active = true; m.x = t.x; m.z = t.z; m.gy = gy; m.y = gy + 14; m.vy = s.fall ? s.fall(l) : 30;
      m.dmg = s.dmg(l); m.blast = s.radius(l); m.power = s.radius(l) / 2.6;
      m.delay = started * 0.12; m.slot = null; m.trailT = 0; m.smokeT = 0; m.seed = Math.random() * 10;
      m.warn = spawnDecal(runeDecals, { x: t.x, z: t.z, mode: 'summon', r0: m.blast * 2, r1: m.blast * 1.05, life: 2, alpha: 0.95, color: 0xff6a1e, spin: 1.8, y: 0.09, delay: m.delay + 0.02 });
      m.g.visible = false;
      started += 1;
    }
    if (started) {
      cooldowns.meteor = s.cooldown(l);
      castPulse('meteor', px, pz, 2);
      ctx.addTrauma?.(0.4);
      ctx.sound('bossRoar');
    }
  }
  function castDragonWrath(l, ppos) {
    { const f = (ctx.player && ctx.player.facing) || 0; fx('dragonsWrath', 'cast', { level: l, dir: P(Math.sin(f), Math.cos(f)) }); }
    const s = def("dragonsWrath");
    const px = ppos.x, pz = ppos.z;
    const f = (ctx.player && ctx.player.facing) || 0;
    const dir = { x: Math.sin(f), z: Math.cos(f) };
    const n = s.waves(l);
    const gy = gY(px, pz);
    castPulse('fire', px, pz, 2);
    spawnDecal(runeDecals, { x: px, z: pz, r0: 0.4, r1: 1.6, life: 0.5, alpha: 0.8, color: 0xff8a2a, y: 0.08, spin: 2 });
    spawnSprite(flarePool, { x: px, y: gy + 1.2, z: pz, mode: 'flare', life: 0.4, s0: 2, s1: 8, c0: 0xffc070, alpha: 0.9, spin: 4 });
    for (let i = 0; i < n; i++) {
      dragonSweeps.push({ x: px + dir.x * 2, z: pz + dir.z * 2, dx: dir.x, dz: dir.z, r: 1.6 + s.size(l) * 0.3, dmg: s.flameDmg(l), life: s.range(l) / 8, age: 0, offset: i * 0.4 });
      spawnSprite(flarePool, { x: px + dir.x * 2, y: gy + 1, z: pz + dir.z * 2, mode: 'flare', life: 0.3, s0: 1.5, s1: 5, c0: 0xff8a2a, alpha: 0.9, spin: 3 });
      // Fire embers at the dragon breath origin.
      for (let k = 0; k < 3; k++) {
        const aa = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 2;
        ember({ x: px, y: gy + 0.8, z: pz, vx: Math.cos(aa) * sp, vy: 1.5 + Math.random(), vz: Math.sin(aa) * sp,
          grav: -8, drag: 1.5, life: 0.3, s0: 0.35, s1: 0.04, c0: HOT_WHITE, c1: HOT_ORANGE, a: 0.95 });
      }
    }
    ctx.addTrauma?.(0.4);
    ctx.sound('bossRoar');
  }
  const dragonSweeps = [];
  function updateDragonSweeps(dt) {
    for (let i = dragonSweeps.length - 1; i >= 0; i--) {
      const d = dragonSweeps[i];
      d.offset -= dt;
      if (d.offset > 0) continue;
      d.age += dt; d.x += d.dx * 9 * dt; d.z += d.dz * 9 * dt;
      if (d.age >= d.life) { dragonSweeps.splice(i, 1); continue; }
      const gy = gY(d.x, d.z);
      d.emitT = (d.emitT || 0) + dt;
      while (d.emitT > 0.025) {
        d.emitT -= 0.025;
        const a = Math.random() * Math.PI * 2, rr = d.r * 0.6;
        ember({ x: d.x + Math.cos(a) * rr, y: gy + 0.8, z: d.z + Math.sin(a) * rr,
          vx: d.dx * 1.5, vy: 1.6, vz: d.dz * 1.5,
          grav: -8, drag: 1.6, life: 0.35, s0: 0.5, s1: 0.04, c0: 0xfff4d0, c1: 0xff3a0c, a: 0.95 });
      }
      for (const e of alive()) {
        const dist = Math.hypot(e.x - d.x, e.z - d.z) || 1e-4;
        if (dist <= d.r + e.radius) ctx.hitEnemy(e, d.dmg * 0.5, (e.x - d.x) / dist * 3, (e.z - d.z) / dist * 3);
      }
      spawnDecal(shockDecals, { x: d.x, z: d.z, r0: 0.4, r1: d.r * 1.5, life: 0.25, alpha: 0.5, color: 0xff8a2a, y: 0.06 });
    }
  }
  function castCelestialJudgement(l, ppos) {
    fx('celestialJudgement', 'cast', { level: l, targets: nearestN(ppos.x, ppos.z, def('celestialJudgement').strikes(l)) });
    const s = def('celestialJudgement');
    const px = ppos.x, pz = ppos.z, gy = gY(px, pz);
    const n = s.strikes(l);
    castPulse('celestial', px, pz, 2);
    spawnDecal(runeDecals, { x: px, z: pz, r0: 0.4, r1: 1.8, life: 0.5, alpha: 0.8, color: 0xfff4d0, y: 0.08, spin: 2 });
    spawnSprite(flarePool, { x: px, y: gy + 1.2, z: pz, mode: 'flare', life: 0.4, s0: 2, s1: 8, c0: 0xffc070, alpha: 0.9, spin: 4 });
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = 2 + Math.random() * 4;
      const x = px + Math.cos(a) * rr, z = pz + Math.sin(a) * rr;
      celestialStrikes.push({ x, z, r: s.width(l) * 1.4, dmg: s.dmg(l), life: s.duration(l), age: 0, warn: null });
      celestialStrikes[celestialStrikes.length - 1].warn = spawnDecal(runeDecals, { x, z, r0: 0.4, r1: s.radius(l) * 1.6, life: s.duration(l), alpha: 0.85, color: 0xfff4d0, y: 0.1, spin: 1 });
      // Celestial embers falling at each strike zone.
      for (let k = 0; k < 2; k++) {
        const aa = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 3;
        ember({ x: x, y: gy + 12, z: z, vx: Math.cos(aa) * sp * 0.3, vy: -sp, vz: Math.sin(aa) * sp * 0.3,
          grav: -6, drag: 1.2, life: 0.6, s0: 0.4, s1: 0.04, c0: 0xfff4d0, c1: 0x1a4cff, a: 0.9 });
      }
    }
    ctx.addTrauma?.(0.3);
    ctx.sound('cast');
  }
  const celestialStrikes = [];
  function updateCelestialStrikes(dt) {
    for (let i = celestialStrikes.length - 1; i >= 0; i--) {
      const c = celestialStrikes[i];
      c.age += dt;
      if (c.age >= c.life) {
        if (c.warn) { c.warn.active = false; c.warn.mesh.visible = false; c.warn = null; }
        boom(c.x, c.z, c.r, c.dmg, 12, 'fire', 1.5, null, PALETTE_CELESTIAL);
        celestialStrikes.splice(i, 1);
        continue;
      }
      // beam flash as it nears impact
      if (c.life - c.age < 0.5) {
        spawnSprite(flarePool, { x: c.x, y: gY(c.x, c.z) + 1.2, z: c.z, mode: 'flare', life: 0.15, s0: 1, s1: c.r * 2, c0: 0xfff4d0, alpha: 0.9 });
      }
    }
  }
  function castRealityBreak(l, ppos) {
    fx('realityBreak', 'cast', { level: l });
    const s = def('realityBreak');
    const px = ppos.x, pz = ppos.z, gy = gY(px, pz);
    realityActive = { x: px, z: pz, r: s.radius(l), dmg: s.dmg(l), life: s.duration(l), age: 0, anomalies: s.anomalies(l) };
    castPulse('arcane', px, pz, 2);
    spawnDecal(shockDecals, { x: px, z: pz, r0: 0.4, r1: s.radius(l) * 1.9, life: s.duration(l), alpha: 0.7, color: 0xb060ff, y: 0.09, spin: 1.2 });
    spawnDecal(runeDecals, { x: px, z: pz, r0: 0.3, r1: s.radius(l) * 0.9, life: s.duration(l), alpha: 0.5, color: 0x4a2a8a, y: 0.08, spin: 1.6 });
    spawnSprite(flarePool, { x: px, y: gy + 1.2, z: pz, mode: 'flare', life: 0.4, s0: 2, s1: 8, c0: 0xc0a0ff, alpha: 0.9, spin: 4 });
    ctx.addTrauma?.(0.3);
    ctx.sound('bossRoar');
  }
  let realityActive = null;
  function updateRealityBreak(dt, px, pz) {
    if (!realityActive) return;
    realityActive.age += dt;
    if (realityActive.age >= realityActive.life) { realityActive = null; return; }
    const gy = gY(px, pz);
    realityActive.emitT = (realityActive.emitT || 0) + dt;
    while (realityActive.emitT > 0.05) {
      realityActive.emitT -= 0.05;
      const a = Math.random() * Math.PI * 2, rr = realityActive.r * (0.3 + Math.random() * 0.7);
      ember({ x: px + Math.cos(a) * rr, y: gy + 0.8, z: pz + Math.sin(a) * rr,
        vx: (Math.random() - 0.5) * 3, vy: 1.5, vz: (Math.random() - 0.5) * 3,
        grav: -9, drag: 1.6, life: 0.45, s0: 0.35, s1: 0.04, c0: 0xb060ff, c1: 0x6a2a93, a: 0.9 });
    }
    if (realityActive.dmgT > 0.5) {
      realityActive.dmgT = 0;
      for (const e of alive()) {
        const d = Math.hypot(e.x - px, e.z - pz) || 1e-4;
        if (d <= realityActive.r + e.radius) ctx.hitEnemy(e, realityActive.dmg * 0.5, (e.x - px) / d * 4, (e.z - pz) / d * 4);
      }
    }
    realityActive.dmgT = (realityActive.dmgT || 0) + dt;
  }
  function activateUltimate(ppos) {
    const lvl = (id) => levels[id] || 0;
    const cd = (id) => ultimateCooldowns[id] || 0;
    for (const s of SKILLS) {
      if (s.activation !== 'manual') continue;
      if (!canUse(s.id)) continue; // not learned, or its weapon is not equipped
      const l = lvl(s.id);
      if (cd(s.id) > 0) continue;
      ultimateCooldowns[s.id] = s.cooldown(l);
      if (s.id === 'singularity') castSingularity(l, ppos);
      else if (s.id === 'phoenixRebirth') castPhoenixRebirth(l, ppos);
      else if (s.id === 'meteorStorm') castMeteorStorm(l, ppos);
      else if (s.id === 'dragonsWrath') castDragonWrath(l, ppos);
      else if (s.id === 'celestialJudgement') castCelestialJudgement(l, ppos);
      else if (s.id === 'realityBreak') castRealityBreak(l, ppos);
      return true;
    }
    return false;
  }

  // =====================================================================
  // Public: cast `id` at (tx, tz). Kept for tests and manual calls.
  // =====================================================================
  function cast(id, tx, tz, ppos) {
    const s = def(id);
    if (!s || !s.active) return false;
    if (!canUse(id)) return false; // not learned, or its weapon is not equipped
    const l = levels[id] || 0;
    if ((cooldowns[id] || 0) > 0) return false;
    const lim = ctx.fieldRadius - 0.4;
    const r = Math.hypot(tx, tz);
    if (r > lim) { tx *= lim / r; tz *= lim / r; }
    let ok = false;
    if (id === 'fireball') ok = castFireballs(l, ppos.x, ppos.z, { x: tx, z: tz, radius: 0.5 });
    else if (id === 'meteor') ok = castMeteor(l, tx, tz, ppos.x, ppos.z);
    else if (id === 'lightning') ok = castLightning(l, ppos.x, ppos.z, tx, tz);
    else if (id === 'ring') { cooldowns.ring = s.cooldown(l); ok = castRing(l, tx, tz); }
    return ok;
  }

  function cooldown(id) {
    return cooldowns[id] || 0;
  }
  function ultimateCooldown(id) {
    return ultimateCooldowns[id] || 0;
  }
  function ultimateReady(id) {
    return canUse(id) && (ultimateCooldowns[id] || 0) <= 0;
  }
  function onEnemyDamaged(e, dmg) {
    if (onEnemyDamaged.guard) return;
    onEnemyDamaged.guard = true;
    try {
      // Blood Reaper: heal the player for a share of damage dealt.
    const l = usable('bloodReaper');
    if (l > 0) {
      const s = def('bloodReaper');
      const heal = dmg * s.healPct(l);
      ctx.player.hp = Math.min(5, ctx.player.hp + heal);
      if (heal > 0) {
        if ((bloodFxAt || 0) < clock) { bloodFxAt = clock + 0.35; fx('bloodReaper', 'proc', { level: l, target: e && e.x !== undefined ? P(e.x, e.z) : null }); }
        const gy = gY(ctx.player.pos.x, ctx.player.pos.z);
        spawnDecal(shockDecals, { x: ctx.player.pos.x, z: ctx.player.pos.z, r0: 0.3, r1: 1.6, life: 0.5, alpha: 0.7, color: 0xff3a0c, y: 0.08 });
        spawnDecal(runeDecals, { x: ctx.player.pos.x, z: ctx.player.pos.z, r0: 0.2, r1: 0.8, life: 0.4, alpha: 0.5, color: 0x5a0e04, y: 0.07, spin: 1.5 });
        spawnSprite(bloomPool, { x: ctx.player.pos.x, y: gy + 1.2, z: ctx.player.pos.z, mode: 'bloom', life: 0.3, s0: 1, s1: 3, c0: 0xff3a0c, c1: 0x5a0e04, alpha: 0.7 });
        for (let k = 0; k < 4; k++) {
          const a = Math.random() * Math.PI * 2;
          ember({ x: ctx.player.pos.x, y: gy + 1, z: ctx.player.pos.z, vx: Math.cos(a) * 1.5, vy: 1.2, vz: Math.sin(a) * 1.5,
            grav: -8, drag: 1.6, life: 0.3, s0: 0.25, s1: 0.04, c0: 0xff3a0c, c1: 0x5a0e04, a: 0.9 });
        }
      }
    }
    // Soul Harvest: mark nearby enemies and store energy on kill handled by caller passing died flag.
    const sh = usable('soulHarvest');
    if (sh > 0) {
      const s = def('soulHarvest');
      soulEnergy = (soulEnergy || 0) + 1;
      if (e && e.x !== undefined && Math.random() < 0.5) fx('soulHarvest', 'soul', { level: sh, from: P(e.x, e.z) });
      if (soulEnergy >= Math.max(1, 6 - sh * 0.15)) {
        soulEnergy = 0;
        releaseSoulHarvest(sh);
      }
    }
  } finally {
    onEnemyDamaged.guard = false;
  }
}
let soulEnergy = 0;
let bloodFxAt = 0;
  function releaseSoulHarvest(l) {
    fx('soulHarvest', 'burst', { level: l });
    const s = def('soulHarvest');
    const px = ctx.player.pos.x, pz = ctx.player.pos.z;
    const gy = gY(px, pz);
    spawnDecal(shockDecals, { x: px, z: pz, r0: 0.4, r1: s.markRadius(l) * 1.7, life: 0.6, alpha: 0.7, color: 0x8a1a06, y: 0.09 });
    spawnDecal(runeDecals, { x: px, z: pz, r0: 0.3, r1: s.markRadius(l) * 0.9, life: 0.5, alpha: 0.5, color: 0x3a1a06, y: 0.08, spin: 1.2 });
    spawnSprite(flarePool, { x: px, y: gy + 1, z: pz, mode: 'flare', life: 0.4, s0: 1.2, s1: 5, c0: 0x8a1a06, alpha: 0.9, spin: 3 });
    for (const e of alive()) {
      const d = Math.hypot(e.x - px, e.z - pz) || 1e-4;
      if (d <= s.markRadius(l)) ctx.hitEnemy(e, s.spectralDmg(l) * 0.6, 0, 0);
    }
    ctx.addTrauma?.(0.12);
  }
  function onPlayerDamaged(dmg) {
    // Energy Absorption: absorb a share into stored energy, release counterattack when full.
    const l = usable('energyAbsorption');
    if (l > 0) {
      const s = def('energyAbsorption');
      const absorb = dmg * s.conversion(l);
      absorptionStored = Math.min(s.capacity(l), (absorptionStored || 0) + absorb);
      if (absorptionStored < s.capacity(l)) fx('energyAbsorption', 'absorb', { level: l, fill: absorptionStored / s.capacity(l) });
      if (absorptionStored >= s.capacity(l)) {
        absorptionStored = 0;
        fx('energyAbsorption', 'counter', { level: l });
        const px = ctx.player.pos.x, pz = ctx.player.pos.z, gy = gY(px, pz);
        boom(px, pz, s.counterRadius(l), s.counterDmg(l), 10, 'fire', 1.5, null, PALETTE_ARCANE);
        spawnDecal(runeDecals, { x: px, z: pz, r0: 0.5, r1: s.counterRadius(l) * 1.1, life: 0.6, alpha: 0.7, color: 0x1a4cff, y: 0.08, spin: 2 });
        for (let i = 0; i < 8; i++) {
          const a = Math.random() * Math.PI * 2;
          ember({ x: px, y: gy + 1, z: pz, vx: Math.cos(a) * 3, vy: 2, vz: Math.sin(a) * 3,
            grav: -9, drag: 1.6, life: 0.45, s0: 0.4, s1: 0.04, c0: 0x00d4ff, c1: 0x005a8a, a: 1 });
        }
        ctx.addTrauma?.(0.2);
        ctx.sound('nova');
      }
    }
  }

  function cooldown(id) {
    return cooldowns[id] || 0;
  }

  function add(id) {
    const s = BY_ID[id];
    if (!s) return 0;
    if (!gateOk(id)) return 0; // weapon-bound spell and the weapon is not equipped
    levels[id] = (levels[id] || 0) + 1;
    return levels[id];
  }

  // Raise a spell to at least `lvl` (used when a weapon is obtained or a run
  // starts). A higher existing level is kept. Ignores the weapon gate so the
  // spell stays learned while another weapon is equipped.
  function setLevelMin(id, lvl) {
    if (!BY_ID[id] || !(lvl > 0)) return { id, from: levels[id] || 0, to: levels[id] || 0 };
    const from = levels[id] || 0;
    const to = Math.max(from, Math.floor(lvl));
    levels[id] = to;
    return { id, from, to };
  }

  function setSpellGate(fn) {
    spellGate = typeof fn === 'function' ? fn : null;
  }

  function canUse(id) {
    return (levels[id] || 0) > 0 && gateOk(id);
  }

  function reset() {
    for (const k of Object.keys(levels)) delete levels[k];
    for (const k of Object.keys(cooldowns)) cooldowns[k] = 0;
    clock = 0;
    orbitAngle = 0;
    lastBladeSfx = -1;
    bladeReadyAt = new WeakMap();
    for (const s of lights) { s.active = false; s.owner = null; s.light.intensity = 0; }
    for (const pool of [emberPool, smokePool]) {
      for (let i = 0; i < pool.max; i++) {
        pool.P[i].active = false;
        pool.alp[i] = 0; pool.siz[i] = 0;
      }
      pool.geo.attributes.aAlpha.needsUpdate = true;
      pool.geo.attributes.aSize.needsUpdate = true;
    }
    for (const pool of [flarePool, bloomPool]) for (const s of pool) { s.active = false; s.sp.visible = false; }
    for (const pool of [shockDecals, runeDecals, fillDecals, scorchDecals]) for (const d of pool) { d.active = false; d.mesh.visible = false; }
    for (const d of domes) { d.active = false; d.mesh.visible = false; }
    for (const pool of [boltGlow, boltCore]) for (const b of pool) { b.active = false; b.mesh.visible = false; }
    for (const b of fireballs) { b.active = false; b.g.visible = false; b.slot = null; }
    for (const m of meteors) { m.active = false; m.g.visible = false; m.slot = null; m.warn = null; }
    for (const p of castFx) p.active = false;
    for (const c of craters) { c.active = false; c.age = CRATER_LIFE; }
    craterFxT = 0;
    for (let i = 0; i < bladeGroups.length; i++) { bladeGroups[i].visible = false; bladeTrails[i].visible = false; bladeSpawnAt[i] = -1; }
    shownBlades = 0;
    orbitRing.visible = false;
    // clear new ability state
    rifts.length = 0; chronoZones.length = 0; frostWaves.length = 0; wells.length = 0;
    beams.length = 0; tempestBlades.length = 0; singularities.length = 0;
    dragonSweeps.length = 0; celestialStrikes.length = 0;
    for (const c of cloneMeshes) c.g.visible = false;
    for (const b of tempestBladeMeshes) b.mesh.visible = false;
    arcaneEnergy = 0; arcaneActiveUntil = 0; absorptionStored = 0; soulEnergy = 0;
    phoenixActive = null; realityActive = null; cloneOrbit = 0; dimensionWalkerT = 0; toxicTimer = 0; orbitFxLevel = 0; orbitFxHandle = null; cloneFxCount = 0; cloneFxAt = 0; walkerFxOn = false;
    for (const k of Object.keys(ultimateCooldowns)) ultimateCooldowns[k] = 0;
    updateCraters(0); // hide every crater instance at once
  }

  function speedMul() {
    return levels.boots ? def('boots').speed(levels.boots) : 1;
  }

  // =====================================================================
  // Per-frame update
  // =====================================================================
  function update(dt, ppos) {
    clock += dt;
    const px = ppos.x, pz = ppos.z;
    for (const k of Object.keys(cooldowns)) cooldowns[k] = Math.max(0, cooldowns[k] - dt);

    autoCast(px, pz);
    updateCastFx(dt);
    updateCraters(dt);

    // --- Lights: owner lights follow their source, flashes decay fast ---
    for (const s of lights) {
      if (!s.active) continue;
      if (s.owner) {
        if (!s.owner.active) flareLight(s, s.light.position.x, s.light.position.y, s.light.position.z, s.light.color.getHex(), s.peak * 0.8, 0.3);
        continue;
      }
      s.age += dt;
      const k = 1 - s.age / s.life;
      if (k <= 0) { s.active = false; s.light.intensity = 0; continue; }
      s.light.intensity = s.peak * k * k;
    }

    // --- Fireballs: launch, fly, trail fire, burst on an enemy or at the target ---
    for (const b of fireballs) {
      if (!b.active) continue;
      if (!b.launched) {
        b.delay -= dt;
        if (b.delay > 0) continue;
        const dx = b.tx - px, dz = b.tz - pz;
        const d = Math.hypot(dx, dz) || 1;
        b.x = px + (dx / d) * 0.75;
        b.z = pz + (dz / d) * 0.75;
        b.vx = (dx / d) * b.speed;
        b.vz = (dz / d) * b.speed;
        b.left = Math.max(0.1, d - 0.75);
        b.life = b.left / b.speed + 0.6;
        b.launched = true;
        b.g.visible = true;
        b.slot = claimLight(b, 0xff8a2a, 24, 9);
        b.slot.light.position.set(b.x, gY(b.x, b.z) + 1.3, b.z);
        ctx.sound('fire');
      }
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.left -= b.speed * dt;
      b.life -= dt;
      const y = gY(b.x, b.z) + 1.05 + Math.sin(clock * 11 + b.seed) * 0.06;
      b.g.position.set(b.x, y, b.z);
      b.g.scale.setScalar(0.85 + 0.3 * b.power);
      const pulse = 0.85 + 0.15 * Math.sin(clock * 34 + b.seed);
      b.shell.scale.setScalar(pulse);
      b.flare.material.rotation += dt * 7;
      b.flare.material.opacity = 0.8 + 0.2 * pulse;
      if (b.slot) {
        b.slot.light.position.set(b.x, y + 0.2, b.z);
        b.slot.light.intensity = 22 + 6 * pulse;
      }
      // Fire trail: hot tongues left behind, plus a thin smoke wisp.
      b.trail += dt;
      while (b.trail > 0.018) {
        b.trail -= 0.018;
        const a = Math.random() * Math.PI * 2;
        const sp = 0.4 + Math.random();
        ember({
          x: b.x + (Math.random() - 0.5) * 0.3, y: y + (Math.random() - 0.5) * 0.3, z: b.z + (Math.random() - 0.5) * 0.3,
          vx: -b.vx * 0.14 + Math.cos(a) * sp, vy: 0.6 + Math.random() * 1.4, vz: -b.vz * 0.14 + Math.sin(a) * sp,
          buoy: 1.2, drag: 1.6,
          life: 0.28 + Math.random() * 0.26, s0: (0.55 + Math.random() * 0.35) * (0.8 + 0.3 * b.power), s1: 0.06,
          c0: i2(b) % 3 === 0 ? HOT_WHITE : HOT_YELLOW, c1: 0xff4a10, a: 0.95, pow: 0.9,
        });
      }
      b.smokeT += dt;
      if (b.smokeT > 0.07) {
        b.smokeT = 0;
        smoke({
          x: b.x, y: y + 0.15, z: b.z, vx: -b.vx * 0.08, vy: 0.7, vz: -b.vz * 0.08,
          buoy: 0.5, drag: 1.2, life: 0.6 + Math.random() * 0.4, s0: 0.35, s1: 1.2,
          c0: SMOKE_LIGHT, c1: SMOKE_DARK, a: 0.28, pow: 1, fadeIn: 0.15,
        });
      }
      let hit = b.left <= 0 || b.life <= 0 || Math.hypot(b.x, b.z) > ctx.fieldRadius - 0.3;
      if (!hit) {
        for (const e of ctx.enemies.list) {
          if (e.alive && Math.hypot(e.x - b.x, e.z - b.z) < 0.6 + e.radius + 0.25) { hit = true; break; }
        }
      }
      if (hit) {
        b.active = false;
        b.g.visible = false;
        const slot = b.slot;
        b.slot = null;
        boom(b.x, b.z, b.blast, b.dmg, 7, 'fire', b.power, slot);
      }
    }

    // --- Meteors: warning circle, blazing fall, big explosion ---
    for (const m of meteors) {
      if (!m.active) continue;
      if (m.delay > 0) {
        m.delay -= dt;
        if (m.delay > 0) continue;
        m.g.visible = true;
        m.slot = claimLight(m, 0xff6a1e, 30, 14);
        ctx.sound('cast');
      }
      if (m.y > m.gy + 0.4) {
        m.y -= m.vy * dt;
        m.rock.rotation.x += dt * 7;
        m.rock.rotation.z += dt * 5;
        m.rock.rotation.y += dt * 3;
        m.g.position.set(m.x, m.y, m.z);
        const pulse = 0.9 + 0.1 * Math.sin(clock * 30 + m.seed);
        m.g.scale.setScalar((0.9 + 0.35 * m.power) * pulse);
        m.flare.material.rotation += dt * 5;
        if (m.slot) {
          m.slot.light.position.set(m.x, m.y + 0.5, m.z);
          m.slot.light.intensity = 26 + 8 * pulse;
        }
        // Fiery trail streaming behind the rock.
        m.trailT += dt;
        while (m.trailT > 0.016) {
          m.trailT -= 0.016;
          const a = Math.random() * Math.PI * 2;
          const sp = 0.5 + Math.random() * 1.3;
          ember({
            x: m.x + (Math.random() - 0.5) * 0.5, y: Math.max(m.gy + 0.2, m.y + (Math.random() - 0.3) * 0.5), z: m.z + (Math.random() - 0.5) * 0.5,
            vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * 3, vz: Math.sin(a) * sp,
            buoy: 1.4, drag: 1.1,
            life: 0.36 + Math.random() * 0.34, s0: (0.75 + Math.random() * 0.6) * (0.8 + 0.35 * m.power), s1: 0.1,
            c0: HOT_WHITE, c1: i2(m) % 2 ? HOT_RED : HOT_ORANGE, a: 0.95, pow: 0.85,
          });
        }
        m.smokeT += dt;
        if (m.smokeT > 0.045) {
          m.smokeT = 0;
          smoke({
            x: m.x + (Math.random() - 0.5) * 0.4, y: m.y + 0.3, z: m.z + (Math.random() - 0.5) * 0.4,
            vx: (Math.random() - 0.5) * 0.8, vy: 1 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.8,
            buoy: 0.7, drag: 0.9, life: 0.8 + Math.random() * 0.6, s0: 0.5, s1: 2.0,
            c0: SMOKE_LIGHT, c1: SMOKE_DARK, a: 0.34, pow: 1, fadeIn: 0.12,
          });
        }
        if (m.y > m.gy + 0.4) continue;
      }
      // Impact.
      m.active = false;
      m.g.visible = false;
      if (m.warn) { m.warn.active = false; m.warn.mesh.visible = false; m.warn = null; }
      const slot = m.slot;
      m.slot = null;
      boom(m.x, m.z, m.blast, m.dmg, 10, 'meteor', m.power, slot);
    }

    // --- Orbit Sword: blades circle the player and cut enemies they touch ---
    const orbL = levels.orbit || 0;
    if (FX && FX.loaded && orbL !== orbitFxLevel) {
      orbitFxHandle = orbL > 0 ? fx('orbit', 'start', { level: orbL, angle: orbitFxHandle?.angle ?? 0, prevBlades: orbitFxHandle?.count ?? 0 }) : null;
      orbitFxLevel = orbL;
      if (!orbL) FX.trigger('orbit', 'stop');
    }
    orbitRing.visible = orbL > 0;
    if (orbL > 0) {
      const s = def('orbit');
      const n = s.blades(orbL);
      const py = ctx.player.pos.y + 1.05; // the runner's feet height plus chest height
      // A new sword pops in with a flash and sparks when the skill is upgraded.
      if (n > shownBlades) {
        for (let i = shownBlades; i < n; i++) {
          bladeSpawnAt[i] = clock;
          const a = orbitAngle + (i * Math.PI * 2) / n;
          const bx = px + Math.cos(a) * s.radius, bz = pz + Math.sin(a) * s.radius;
          spawnSprite(flarePool, { x: bx, y: py, z: bz, mode: 'flare', life: 0.3, s0: 0.8, s1: 3.2, c0: 0xc0a0ff, alpha: 0.85, spin: 4 });
          for (let k = 0; k < 8; k++) {
            const aa = Math.random() * Math.PI * 2;
            ember({
              x: bx, y: py, z: bz, vx: Math.cos(aa) * 2.2, vy: 1 + Math.random() * 2.2, vz: Math.sin(aa) * 2.2,
              grav: -6, drag: 1.8, life: 0.3 + Math.random() * 0.25, s0: 0.26, s1: 0.04, c0: 0xc0a0ff, c1: 0x4a2a8a, a: 0.95,
            });
          }
        }
      }
      shownBlades = n;
      orbitAngle += dt * s.spin(orbL);
      orbitRing.position.set(px, py, pz);
      orbitRing.material.opacity = 0.38 + 0.12 * Math.sin(clock * 5);
      for (let i = 0; i < bladeGroups.length; i++) {
        const g = bladeGroups[i];
        const trail = bladeTrails[i];
        if (i >= n) { g.visible = false; trail.visible = false; continue; }
        const a = orbitAngle + (i * Math.PI * 2) / n;
        const bx = px + Math.cos(a) * s.radius, bz = pz + Math.sin(a) * s.radius;
        const age = bladeSpawnAt[i] < 0 ? 9 : clock - bladeSpawnAt[i];
        const pop = age < 0.45 ? easeOutBack(clamp01(age / 0.45)) : 1;
        const bob = Math.sin(clock * 4.5 + i * 1.7) * 0.07;
        g.visible = true;
        g.position.set(bx, py + bob, bz);
        g.rotation.set(0, -a, 0.3 + (age < 0.45 ? (1 - age / 0.45) * 6 : 0));
        g.scale.setScalar(Math.max(0.01, pop));
        // Afterimage arc trailing behind the blade.
        trail.visible = true;
        trail.position.set(px, py + bob, pz);
        trail.rotation.y = ORBIT_TRAIL_ARC - a;
        trail.material.opacity = 0.46 * clamp01(pop) * (0.85 + 0.15 * Math.sin(clock * 6 + i));
        for (const e of ctx.enemies.list) {
          if (!e.alive) continue;
          if (Math.hypot(e.x - bx, e.z - bz) > e.radius + 0.55) continue;
          if ((bladeReadyAt.get(e) || 0) > clock) continue;
          bladeReadyAt.set(e, clock + 0.45);
          const dx = e.x - px, dz = e.z - pz;
          const d = Math.hypot(dx, dz) || 1;
          ctx.hitEnemy(e, s.dmg(orbL), (dx / d) * 5, (dz / d) * 5);
          if (clock - lastBladeSfx > 0.09) { lastBladeSfx = clock; ctx.sound('blade'); }
          for (let k = 0; k < 3; k++) {
            const aa = Math.random() * Math.PI * 2;
            ember({
              x: bx, y: py, z: bz, vx: Math.cos(aa) * 2.5, vy: 1 + Math.random() * 2, vz: Math.sin(aa) * 2.5,
              grav: -8, drag: 1.5, life: 0.25 + Math.random() * 0.2, s0: 0.22, s1: 0.04,
              c0: 0xc0a0ff, c1: 0x4a2a8a, a: 0.9,
            });
          }
        }
      }
    }

    // --- new automatic skill updates ---
    updateRifts(dt);
    updateChrono(dt);
    updateFrostWaves(dt);
    updateWells(dt);
    updatePlasmaBeams(dt);
    updateBladeTempest(dt, px, pz);
    updateSingularities(dt);
    if (ctx.player) updatePhoenix(dt, ctx.player.pos.x, ctx.player.pos.z);
    updateDragonSweeps(dt);
    updateCelestialStrikes(dt);
    if (ctx.player) updateRealityBreak(dt, ctx.player.pos.x, ctx.player.pos.z);

    // --- Shadow Clones: orbit and deal contact damage ---
    const clL = usable('shadowClone');
    if (clL > 0) {
      const s = def('shadowClone');
      const n = s.count(clL);
      if (FX && FX.loaded && (n !== cloneFxCount || clock > cloneFxAt)) { cloneFxCount = n; cloneFxAt = clock + 2; fx('shadowClone', 'summon', { level: clL, duration: 3 }); }
      cloneOrbit += dt * 2.2;
      const py = ctx.player.pos.y + 1.05;
      for (let i = 0; i < n; i++) {
        const a = cloneOrbit + (i * Math.PI * 2) / n;
        const c = cloneMeshes[i];
        const bx = px + Math.cos(a) * 2.5, bz = pz + Math.sin(a) * 2.5;
        const gy = gY(bx, bz);
        c.g.visible = true;
        c.g.position.set(bx, py, bz);
        c.g.rotation.y = a;
        c.g.scale.setScalar(0.9 + 0.1 * Math.sin(clock * 6 + i));
        // Arcane shadow embers drifting off each clone.
        if (Math.random() < 0.3) {
          ember({ x: bx, y: gy + 0.8, z: bz, vx: -Math.cos(a) * 0.8, vy: 0.6, vz: -Math.sin(a) * 0.8,
            grav: -6, drag: 1.2, life: 0.35, s0: 0.25, s1: 0.04, c0: 0xc0a0ff, c1: 0x4a2a8a, a: 0.8 });
        }
        for (const e of alive()) {
          const d = Math.hypot(e.x - bx, e.z - bz) || 1e-4;
          if (d <= 0.7 + e.radius && (e.cloneHit || 0) < clock) {
            e.cloneHit = clock + 0.5;
            ctx.hitEnemy(e, s.dmg(clL), Math.cos(a) * 5, Math.sin(a) * 5);
          }
        }
      }
      for (let k = n; k < cloneMeshes.length; k++) cloneMeshes[k].g.visible = false;
    } else {
      for (const c of cloneMeshes) c.g.visible = false; // weapon changed: hide the clones
    }

    // --- Arcane Overload: energy builds and erupts, empowering the player ---
    const arL = usable('arcaneOverload');
    if (!arL) arcaneActiveUntil = 0; // weapon changed: the boost ends
    if (arL > 0) {
      const s = def('arcaneOverload');
      arcaneEnergy = (arcaneEnergy || 0) + dt * (1 / Math.max(0.4, s.cooldown(arL)));
      if (arcaneEnergy >= 1) {
        arcaneEnergy = 0;
        arcaneActiveUntil = clock + s.duration(arL);
        fx('arcaneOverload', 'cast', { level: arL });
        const gy = gY(px, pz);
        castPulse('arcane', px, pz, 2);
        spawnDecal(runeDecals, { x: px, z: pz, r0: 0.5, r1: 2.2, life: 0.6, alpha: 0.8, color: 0xc0a0ff, spin: 2.5, y: 0.08 });
        spawnDecal(fillDecals, { x: px, z: pz, r0: 0.4, r1: 1.8, life: 0.4, alpha: 0.5, color: 0x6a8ee6, y: 0.08 });
        spawnSprite(flarePool, { x: px, y: gy + 1.2, z: pz, mode: 'flare', life: 0.4, s0: 2, s1: 8, c0: 0xc0a0ff, alpha: 0.9, spin: 4 });
        spawnSprite(bloomPool, { x: px, y: gy + 1.2, z: pz, mode: 'bloom', life: 0.5, s0: 1, s1: 6, c0: 0xc0a0ff, c1: 0x4a2a8a, alpha: 0.8 });
        for (const e of alive()) {
          const d = Math.hypot(e.x - px, e.z - pz) || 1e-4;
          if (d <= 5.5) ctx.hitEnemy(e, s.burstDmg(arL), (e.x - px) / d * 3, (e.z - pz) / d * 3);
        }
        spawnSprite(bloomPool, { x: px, y: gy + 1.2, z: pz, mode: 'bloom', life: 0.5, s0: 1, s1: 6, c0: 0xbfe6ff, c1: 0x6a8ee6, alpha: 0.8 });
        ctx.sound('cast');
      }
      if (clock < arcaneActiveUntil) {
        const t = clock, gy = gY(px, pz);
        for (let i = 0; i < 2; i++) {
          const a = t * 6 + i * 2.094;
          ember({ x: px + Math.cos(a) * 1.5, y: gy + 1, z: pz + Math.sin(a) * 1.5,
            vx: 0, vy: 1, vz: 0, buoy: 0.6, drag: 1.5, life: 0.3, s0: 0.5, s1: 0.04, c0: 0xbfe6ff, c1: 0x6a8ee6, a: 0.8 });
        }
      }
    }

    // --- Dimension Walker: moving fast leaves a damaging trail and briefly phases ---
    const dwL = usable('dimensionWalker');
    if (!dwL && walkerFxOn) { walkerFxOn = false; fx('dimensionWalker', 'end', { level: levels.dimensionWalker || 1 }); }
    if (dwL > 0 && ctx.player) {
      const s = def('dimensionWalker');
      const speed = Math.hypot(ctx.player.vel.x, ctx.player.vel.z);
      dimensionWalkerT += dt;
      if (speed > 1.5 && !walkerFxOn) { walkerFxOn = true; fx('dimensionWalker', 'start', { level: dwL, duration: 1e6 }); }
      else if (speed <= 1.5 && walkerFxOn) { walkerFxOn = false; fx('dimensionWalker', 'end', { level: dwL }); }
      if (speed > 1.5 && dimensionWalkerT > 0.12) {
        dimensionWalkerT = 0;
        const gy = gY(ctx.player.pos.x, ctx.player.pos.z);
        spawnDecal(fillDecals, { x: ctx.player.pos.x, z: ctx.player.pos.z, r0: 0.2, r1: s.trailWidth(dwL), life: 0.9, alpha: 0.5, color: 0x9f7aea, y: 0.05 });
        spawnDecal(shockDecals, { x: ctx.player.pos.x, z: ctx.player.pos.z, r0: 0.1, r1: s.trailWidth(dwL) * 0.8, life: 0.4, alpha: 0.4, color: 0xc0a0ff, y: 0.05 });
        ctx.player.invuln = Math.max(ctx.player.invuln || 0, 0.18);
        for (const e of alive()) {
          const d = Math.hypot(e.x - ctx.player.pos.x, e.z - ctx.player.pos.z) || 1e-4;
          if (d <= s.trailWidth(dwL) + e.radius) ctx.hitEnemy(e, s.trailDmg(dwL) * 0.35, 0, 0);
        }
      }
    }

    // --- Toxic Evolution: spreading toxic clouds that damage over time ---
    const teL = usable('toxicEvolution');
    if (!teL && toxicClouds.length) toxicClouds.length = 0; // weapon changed: clear the clouds
    if (teL > 0) {
      const s = def('toxicEvolution');
      toxicTimer = (toxicTimer || 0) + dt;
      const spawnEvery = Math.max(0.4, 2.5 - teL * 0.05);
      if (toxicTimer >= spawnEvery) {
        toxicTimer = 0;
        const activeClouds = toxicClouds.filter((c) => c.life > 0);
        if (activeClouds.length < s.clouds(teL)) {
          const gy = gY(px, pz);
          toxicClouds.push({ x: px, z: pz, r: s.radius(teL), life: s.duration(teL), age: 0, dot: 0 });
          fx('toxicEvolution', 'cloud', { level: teL, pos: P(px, pz) });
        }
      }
      for (const c of toxicClouds) {
        if (c.life <= 0) continue;
        c.life -= dt; c.age += dt; c.dot += dt;
        c.x += (Math.sin(c.age * 1.3) * 0.15); c.z += (Math.cos(c.age * 1.1) * 0.15);
        const gy = gY(c.x, c.z);
        spawnDecal(fillDecals, { x: c.x, z: c.z, r0: 0.1, r1: c.r, life: 0.15, alpha: 0.25, color: 0x33aa44, y: 0.05 });
        spawnDecal(shockDecals, { x: c.x, z: c.z, r0: 0.1, r1: c.r * 0.9, life: 0.2, alpha: 0.3, color: 0x6ad04a, y: 0.05 });
        if (c.dot >= 0.3) {
          c.dot = 0;
          for (const e of alive()) {
            const d = Math.hypot(e.x - c.x, e.z - c.z) || 1e-4;
            if (d <= c.r + e.radius) {
              ctx.hitEnemy(e, s.dotDmg(teL), 0, 0);
              // spread to a new cloud on a fresh enemy
              if (Math.random() < 0.15 && toxicClouds.filter((cc) => cc.life > 0).length < s.clouds(teL)) {
                toxicClouds.push({ x: e.x, z: e.z, r: s.radius(teL), life: s.duration(teL), age: 0, dot: 0 });
              }
            }
          }
        }
      }
      // remove dead clouds
      for (let i = toxicClouds.length - 1; i >= 0; i--) {
        if (toxicClouds[i].life <= 0) toxicClouds.splice(i, 1);
      }
    }

    // --- ultimate cooldowns ---
    for (const k of Object.keys(ultimateCooldowns)) ultimateCooldowns[k] = Math.max(0, ultimateCooldowns[k] - dt);

    // --- Effect pools ---
    updateParticles(emberPool, dt);
    updateParticles(smokePool, dt);
    updateSprites(flarePool, dt);
    updateSprites(bloomPool, dt);
    updateDecals(shockDecals, dt);
    updateDecals(runeDecals, dt);
    updateDecals(fillDecals, dt);
    updateDecals(scorchDecals, dt);
    updateDomes(dt);
    updateRibbons(boltGlow, dt);
    updateRibbons(boltCore, dt);
  }
  function i2(m) { return Math.floor(m.seed + clock * 3); }

  return { levels, add, setLevelMin, setSpellGate, canUse, reset, update, speedMul, cast, cooldown, ultimateCooldown, ultimateReady, slowAt, onEnemyDamaged, onPlayerDamaged, activateUltimate, CRATER_LIFE, craters, castFx, bladeGroups, bladeTrails };
}
