// Small helpers shared by the ability VFX handlers.
import * as THREE from 'three';
import { BY_ID } from '../../index.js';
import { posOf, C, rand, SHARED_GEO } from '../core/system.js';
import { Shape } from '../core/particles.js';
import { DecalStyle, glowMaterial, energyMaterial, fireMaterial, voidMaterial } from '../core/materials.js';
import { DistortKind } from '../core/post.js';

export { THREE, posOf, C, rand, Shape, DecalStyle, DistortKind, SHARED_GEO, glowMaterial, energyMaterial, fireMaterial, voidMaterial };

/** The game's own ability definition: visuals size and time themselves from these stats. */
export const stats = (id) => BY_ID[id];

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const ease = {
  out: (k) => 1 - Math.pow(1 - k, 3),
  in: (k) => k * k * k,
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  outBack: (k) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  pulse: (k) => Math.sin(Math.PI * k),
};

export const FEET_Y = 0.08; // ability effects sit just above the floor at character feet height

/** Where an event happens: explicit pos, else the player, else the origin. Returns a new Vector3. */
export function where(d) { const p = posOf(d.pos || d.player || d.origin || d.target); p.y += FEET_Y; return p; }

export function ringPoint(c, r, a, y = 0) { return V(c.x + Math.cos(a) * r, (c.y || 0) + y, c.z + Math.sin(a) * r); }
export function discPoint(c, r, y = 0) { const a = Math.random() * TAU, rr = r * Math.sqrt(Math.random()); return ringPoint(c, rr, a, y); }
export function randDir() { return V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); }

/** Unit horizontal direction from data (dir or facing), else +Z. */
export function dirOf(d) {
  const v = d.dir ? d.dir.clone() : (d.facing ? d.facing.clone() : V(0, 0, 1));
  v.y = 0;
  return v.lengthSq() < 1e-6 ? V(0, 0, 1) : v.normalize();
}

/** Particle count that grows with level tier but never explodes. */
export function dens(fx, ev, base) { return fx.n(base * ev.density); }

/** Endless-ascension accent: an extra rotating accent band that changes colour every ascension. */
export function ascensionBand(fx, ev, { pos, follow, radius, life, y = 0.06 }) {
  if (!ev.ascension) return null;
  return fx.decal({ pos, follow, y, radius: radius * (1.12 + 0.04 * Math.min(ev.ascension, 6)), style: DecalStyle.RUNES, colA: ev.accent, colB: 0xffffff,
    count: 16 + 4 * ev.ascension, sides: 5 + (ev.ascension % 4), detail: 3, life, fadeIn: 0.25, fadeOut: 0.4, rotSpeed: (ev.ascension % 2 ? 1 : -1) * 0.6, intensity: 0.8 });
}

/** A Blender mesh with its own material, managed as an fx item (disposes its material at the end). */
export function model(fx, name, material, opt = {}) {
  const mesh = fx.assets.mesh(name, material);
  mesh.renderOrder = opt.renderOrder ?? 9;
  const userEnd = opt.onEnd;
  return fx.object(mesh, [material], { ...opt, onEnd: (it) => { userEnd?.(it); material.dispose(); } });
}

/** Points on the line segment a->b. */
export function lerpV(a, b, t) { return a.clone().lerp(b, t); }

/** Spiralling energy stream particles converging on a centre (uses GPU swirl + pull). */
export function inwardStream(fx, center, radius, n, { colA, colB, life = 0.9, swirl = 2.5, size = 0.12, y0 = 0.1, y1 = 0.6, shape = Shape.SPARK, rise = 0.3 } = {}) {
  fx.burst(n, () => {
    const a = Math.random() * TAU, r = radius * rand(0.55, 1.05);
    const p = V(center.x + Math.cos(a) * r, (center.y || 0) + rand(y0, y1), center.z + Math.sin(a) * r);
    return { pos: p, vel: V(0, rise, 0), center, swirl, pull: 0.98, life: life * rand(0.7, 1.2), size, size1: size * 0.25,
      stretch: shape === Shape.SPARK ? 0.6 : 0, shape, color: C(colA), color1: C(colB), fadeIn: 0.15 };
  });
}
