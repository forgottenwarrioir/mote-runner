// VFXSystem: the real-time effects runtime the abilities draw with.
//
//  * GPU particle layers (additive + smoke), one draw call each.
//  * Pooled "items": decals, energy volumes, beams, Blender models, all with
//    life / fade envelopes, follow targets and per-frame callbacks.
//  * A fixed pool of point lights (no shader recompiles when effects come and go).
//  * Camera-facing ribbons for lightning and trails.
//  * Screen-space distortion sources and a global tint/flash/darken channel.
//  * Instanced status overlays on enemies (frozen, slowed, marked, poisoned, pulled, burning).
//  * Automatic quality scaling from frame time and enemy count.

import * as THREE from 'three';
import { ParticleLayer, Shape } from './particles.js';
import { decalMaterial, energyMaterial, beamMaterial, ribbonMaterial, glowMaterial, voidMaterial, DecalStyle } from './materials.js';
import { AssetLibrary } from './assets.js';
import { createPost, MAX_DISTORT, DistortKind } from './post.js';
import { evo } from './evolution.js';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const SPRITE_CAP = 9, SPRITE_CAP_SMOKE = 10, VOLUME_CAP = 9, TORUS_CAP = 14, FLASH_CAP = 0.35;
const GLARE_BUDGET = 2.5, GLARE_FLOOR = 0.12;
/** Rough share of a top-down view (about 25 m across) that a glow of radius r covers. */
const cover = (r) => Math.min(1, (Math.min(r, 25) / 16) ** 2);
const UP = new THREE.Vector3(0, 1, 0);
const colorCache = new Map();
export const C = (hex) => {
  let c = colorCache.get(hex);
  if (!c) { c = new THREE.Color(hex); colorCache.set(hex, c); }
  return c;
};
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export function posOf(target, out = new THREE.Vector3()) {
  if (!target) return out.set(0, 0, 0);
  if (typeof target === 'function') return out.copy(target());
  if (target.isVector3) return out.copy(target);
  if (target.position) return out.copy(target.position);
  return out.set(target.x || 0, target.y || 0, target.z || 0);
}

const SHARED_GEO = {
  plane: (() => { const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); return g; })(),
  quad: new THREE.PlaneGeometry(2, 2),
  sphere: new THREE.IcosahedronGeometry(1, 4),
  sphereLo: new THREE.IcosahedronGeometry(1, 2),
  cylinder: (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 24, 8, true); g.translate(0, 0.5, 0); return g; })(),
  cone: (() => { const g = new THREE.CylinderGeometry(1, 0.08, 1, 24, 10, true); g.translate(0, -0.5, 0); g.rotateX(Math.PI / 2); return g; })(),
  torus: new THREE.TorusGeometry(1, 0.03, 6, 96),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 4, 12),
};
export { SHARED_GEO };

class Item {
  constructor(sys, obj, mats, opt) {
    this.sys = sys; this.obj = obj; this.mats = mats;
    this.reset(opt);
  }
  reset(opt) {
    this.t = 0;
    this.life = opt.life ?? 1;
    this.fadeIn = opt.fadeIn ?? 0.1;
    this.fadeOut = opt.fadeOut ?? 0.3;
    this.opacity = opt.opacity ?? 1;
    this.follow = opt.follow || null;
    this.offset = opt.offset ? opt.offset.clone() : null;
    this.onUpdate = opt.update || null;
    this.onEnd = opt.onEnd || null;
    this.rotSpeed = opt.rotSpeed || 0;
    this.spin = opt.spin || 0;
    this.spinAxis = opt.spinAxis || null;
    this.scaleFn = opt.scaleFn || null;
    this.baseScale = opt.scale ?? 1;
    this.progressFn = opt.progress || null;
    this.killing = -1; this.cancelled = false;
    this.alive = true;
    this.data = opt.data || {};
    this.obj.visible = true;
  }
  kill(fade = this.fadeOut) {
    if (this.killing >= 0) return;
    this.fadeOut = fade;
    this.killing = this.t;
    this.life = this.t + fade;
  }
  envelope() {
    const fi = this.fadeIn > 0 ? Math.min(1, this.t / this.fadeIn) : 1;
    const remain = this.life - this.t;
    const fo = this.fadeOut > 0 && Number.isFinite(this.life) ? Math.min(1, Math.max(0, remain / this.fadeOut)) : 1;
    return fi * fo * this.opacity;
  }
}

class Ribbon {
  constructor(maxPts, material) {
    this.max = maxPts;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(maxPts * 2 * 3);
    this.uv = new Float32Array(maxPts * 2 * 2);
    this.alpha = new Float32Array(maxPts * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < maxPts - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.geo = g;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
  }
  /** pts: Vector3[], width(i,u) or number, alpha(i,u) or number. Faces the camera. */
  build(pts, camPos, width, alpha) {
    const n = Math.min(pts.length, this.max);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      _v.subVectors(b, a);
      _v2.subVectors(camPos, p);
      _v.cross(_v2).normalize();
      const u = n > 1 ? i / (n - 1) : 0;
      const w = (typeof width === 'function' ? width(i, u) : width) * 0.5;
      const j = i * 6;
      this.pos[j] = p.x - _v.x * w; this.pos[j + 1] = p.y - _v.y * w; this.pos[j + 2] = p.z - _v.z * w;
      this.pos[j + 3] = p.x + _v.x * w; this.pos[j + 4] = p.y + _v.y * w; this.pos[j + 5] = p.z + _v.z * w;
      const k = i * 4;
      this.uv[k] = 0; this.uv[k + 1] = u; this.uv[k + 2] = 1; this.uv[k + 3] = u;
      const al = typeof alpha === 'function' ? alpha(i, u) : alpha;
      this.alpha[i * 2] = al; this.alpha[i * 2 + 1] = al;
    }
    this.geo.setDrawRange(0, Math.max(0, (n - 1) * 6));
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.uv.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }
}

/** Status overlays on enemies, instanced per type so a 500-enemy wave is a handful of draw calls. */
const STATUS_TYPES = {
  frozen: { geo: 'crystal', color: 0x9fe8ff, color2: 0xffffff, scale: 1.0, particles: 'frost' },
  slowed: { geo: 'clock', color: 0x6fe6ff, color2: 0xd8f6ff, scale: 1.0, particles: 'time' },
  marked: { geo: 'shell', color: 0x7dffd0, color2: 0xe8fff6, scale: 1.08, particles: 'soul' },
  poisoned: { geo: 'shell', color: 0x9dff2a, color2: 0xe6ff6a, scale: 1.05, particles: 'toxic' },
  pulled: { geo: 'shell', color: 0x9a6bff, color2: 0x3a1a8a, scale: 1.1, particles: 'pull' },
  burning: { geo: 'shell', color: 0xff7a1e, color2: 0xffd27a, scale: 1.04, particles: 'fire' },
};

class StatusLayer {
  constructor(sys, type, def, cap = 768) {
    this.sys = sys; this.type = type; this.def = def; this.cap = cap;
    this.entries = new Map(); // target -> { until, center }
    let geo, mat;
    if (def.geo === 'crystal') {
      geo = sys.assets.geometry('Cluster', () => new THREE.OctahedronGeometry(0.4, 0));
      mat = glowMaterial({ color: def.color, color2: def.color2, opacity: 0.55, blending: THREE.NormalBlending });
      mat.depthWrite = false;
    } else if (def.geo === 'clock') {
      geo = SHARED_GEO.plane;
      mat = decalMaterial({ style: DecalStyle.CLOCK, colA: def.color2, colB: def.color });
    } else {
      geo = SHARED_GEO.capsule;
      mat = energyMaterial({ colA: def.color2, colB: def.color, fresnel: 2.2, noiseScale: 3, flow: 1.5, opacity: 0.8 });
    }
    this.mat = mat;
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sys.root.add(this.mesh);
    this.emitAcc = 0;
  }
  clear() { this.entries.clear(); }
  set(target, duration, opt = {}) {
    const e = this.entries.get(target);
    const until = this.sys.time + duration;
    if (e) { e.until = Math.max(e.until, until); if (opt.center) e.center = opt.center; return; }
    if (this.entries.size >= this.cap) return;
    this.entries.set(target, { until, center: opt.center || null, born: this.sys.time, seed: Math.random() });
  }
  update(dt) {
    const sys = this.sys;
    let i = 0;
    const doEmit = (this.emitAcc += dt) > 0.12;
    if (doEmit) this.emitAcc = 0;
    for (const [target, e] of this.entries) {
      if (sys.time > e.until || target.dead || target.alive === false) { this.entries.delete(target); continue; }
      const p = posOf(target, _v);
      const h = target.height || 1.6, rad = target.radius || 0.45;
      const age = sys.time - e.born, remain = e.until - sys.time;
      const grow = Math.min(1, age * 6) * Math.min(1, remain * 4);
      const s = this.def.scale * Math.max(0.01, grow);
      if (this.def.geo === 'crystal') {
        _q.setFromAxisAngle(UP, e.seed * 6.28);
        _m.compose(_v2.set(p.x, p.y, p.z), _q, new THREE.Vector3(rad * 2.2 * s, h * 0.75 * s, rad * 2.2 * s));
      } else if (this.def.geo === 'clock') {
        _q.setFromAxisAngle(UP, sys.time * 1.5 + e.seed * 6.28);
        const r = rad * 2.0 * s;
        _m.compose(_v2.set(p.x, p.y + 0.04, p.z), _q, new THREE.Vector3(r, 1, r));
      } else {
        _q.identity();
        _m.compose(_v2.set(p.x, p.y + h * 0.5, p.z), _q, new THREE.Vector3(rad * 2.1 * s, h * 0.62 * s, rad * 2.1 * s));
      }
      this.mesh.setMatrixAt(i++, _m);
      if (doEmit && sys.q > 0.35) this.particles(p, h, rad, e);
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mat.uniforms.uTime) this.mat.uniforms.uTime.value = sys.time;
  }
  particles(p, h, rad, e) {
    const sys = this.sys;
    const kind = this.def.particles;
    if (Math.random() > 0.55) return;
    const at = _v2.set(p.x + rand(-rad, rad), p.y + rand(0.2, h), p.z + rand(-rad, rad));
    if (kind === 'frost') sys.emit({ pos: at, vel: new THREE.Vector3(0, -0.3, 0), life: 0.9, size: 0.12, size1: 0.05, shape: Shape.FLAKE, color: C(0xe6fbff), color1: C(0x7fd8ff), spin: 2 });
    else if (kind === 'time') sys.emit({ pos: at, vel: new THREE.Vector3(0, 0.1, 0), life: 0.8, size: 0.35, size1: 0.6, shape: Shape.GLOW, color: C(0x7fe8ff), alpha: 0.35, fadeOut: 1.5 });
    else if (kind === 'soul') sys.emit({ pos: _v2.set(p.x, p.y + h + 0.35, p.z), vel: new THREE.Vector3(rand(-0.2, 0.2), 0.6, rand(-0.2, 0.2)), life: 0.9, size: 0.18, size1: 0.05, shape: Shape.WISP, color: C(0xd9fff1), color1: C(0x3dffb0), turb: 0.2 });
    else if (kind === 'toxic') {
      sys.emit({ pos: at, vel: new THREE.Vector3(0, 0.5, 0), life: 0.8, size: 0.1, size1: 0.18, shape: Shape.BUBBLE, color: C(0xd8ff4a), color1: C(0x4aff2a), turb: 0.15 });
      if (Math.random() < 0.4) sys.emit({ pos: _v2.set(p.x + rand(-rad, rad), p.y + h * 0.6, p.z + rand(-rad, rad)), vel: new THREE.Vector3(0, -0.2, 0), gravity: 6, life: 0.5, size: 0.06, shape: Shape.GLOW, color: C(0xb8ff2a) });
    } else if (kind === 'pull' && e.center) {
      const c = posOf(e.center);
      _v.subVectors(c, at).setY(0).normalize().multiplyScalar(3);
      sys.emit({ pos: at, vel: _v.clone(), drag: 1, life: 0.5, size: 0.09, stretch: 1.5, shape: Shape.SPARK, color: C(0xc8a8ff), color1: C(0x5a2aff) });
    } else if (kind === 'fire') sys.emit({ pos: at, vel: new THREE.Vector3(0, 1.4, 0), life: 0.5, size: 0.25, size1: 0.05, shape: Shape.EMBER, color: C(0xffe29a), color1: C(0xff3a00) });
  }
}

export class VFXSystem {
  /**
   * @param {object} o
   * @param {THREE.WebGLRenderer} o.renderer
   * @param {THREE.Scene} o.scene
   * @param {THREE.Camera} o.camera
   * @param {string} [o.assetBase] folder holding the Blender GLBs
   * @param {boolean} [o.post] create the composer (bloom + distortion). Set false to use your own.
   * @param {object} [o.handlers] ability handlers keyed by id
   */
  constructor({ renderer, scene, camera, assetBase = new URL('../assets/', import.meta.url).href, post = true, bloom = true, handlers = {} }) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.root = new THREE.Group();
    this.root.name = 'VFX';
    scene.add(this.root);
    this.assets = new AssetLibrary(assetBase);
    this.handlers = handlers;
    this.time = 0;
    this.q = 1;              // live quality multiplier (0.3..1)
    this.weaponDensity = 1;  // quality preset chosen in the weapon settings
    this.glare = 1;          // global glare governor (1 = no dimming)
    this._load = 0;
    this.crowd = 1;          // reduces density in big waves
    this.dtAvg = 1 / 60;
    this.shakeAmt = 0;
    this.items = [];
    this.pools = new Map();
    this.ribbons = [];
    this.ribbonPool = [];
    this.trails = [];
    this.distorts = [];
    this.screens = [];
    this.tasks = [];
    this.groups = {};        // ability id -> live cast groups (oldest first)
    this._group = null;      // group that new items/tasks/trails join
    this.stats = { items: 0, particlesPerSec: 0, lights: 0 };
    this._emitCount = 0;
    this.add = new ParticleLayer(32768, { blending: THREE.AdditiveBlending, renderOrder: 14 });
    this.smoke = new ParticleLayer(6144, { blending: THREE.NormalBlending, renderOrder: 13 });
    this.root.add(this.smoke.mesh, this.add.mesh);
    this.lights = [];
    for (let i = 0; i < 8; i++) {
      const L = new THREE.PointLight(0xffffff, 0, 10, 1.6);
      L.userData = { t: 0, life: 0, peak: 0, follow: null };
      this.root.add(L);
      this.lights.push(L);
    }
    this.status = {};
    // Hints the host may apply to its own player model (e.g. Dimension Walker translucency).
    this.hints = { playerOpacity: 1, playerTint: null, playerTintAmt: 0 };
    this.enemyProvider = null;
    if (post) {
      const p = createPost(renderer, scene, camera, { bloom });
      this.composer = p.composer; this.distortionPass = p.distortion; this.bloomPass = p.bloomPass;
    }
  }

  async load(onProgress) {
    await this.assets.load(onProgress);
    for (const [type, def] of Object.entries(STATUS_TYPES)) this.status[type] = new StatusLayer(this, type, def);
    for (const h of Object.values(this.handlers)) h.init?.(this);
    return this;
  }

  // ------------------------------------------------------------ public API
  /** Quality preset from the weapon settings (particles, distortion): gameplay never changes. */
  setWeaponQuality(q, reducedMotion = false) { this.weaponDensity = Math.max(0.2, (q?.particles ?? 1) * (reducedMotion ? 0.4 : 1)); }

  /** Weapon effects: run fn with this system as the fx kit, grouped and capped like an ability event. */
  weapon(id, event, fn) {
    const key = id + "." + event, list = (this.groups[key] ||= []);
    for (let i = list.length - 1; i >= 0; i--) if (this._groupEmpty(list[i])) list.splice(i, 1);
    while (list.length >= 6) this._killGroup(list.shift());
    const g = { key, items: new Set(), tasks: new Set(), trails: new Set() };
    list.push(g);
    const prev = this._group;
    this._group = g;
    try { return fn(this); } catch (err) { console.warn("[vfx] weapon fx " + key, err); } finally { this._group = prev; }
  }

  /** One-off effect call that is not tied to an ability event. */
  raw(fn) { try { return fn(this); } catch (err) { console.warn("[vfx] raw fx", err); } }

  /** Fire an ability event: vfx.trigger('voidRift', 'cast', { level, pos }) */
  trigger(id, event, data = {}) {
    const h = this.handlers[id];
    const fn = h?.[event];
    if (!fn) { console.warn(`[vfx] no handler for ${id}.${event}`); return null; }
    // Everything the handler spawns now, or later from its tasks and item
    // callbacks, belongs to this cast's group. Old casts past the ability's
    // cap fade out, so huge high-level durations can't pile up without bound.
    const key = id + '.' + event;
    const list = (this.groups[key] ||= []);
    for (let i = list.length - 1; i >= 0; i--) if (this._groupEmpty(list[i])) list.splice(i, 1);
    const cap = h.maxLive?.[event] ?? h.maxLive?.default ?? 6;
    while (list.length >= cap) this._killGroup(list.shift());
    const g = { key, items: new Set(), tasks: new Set(), trails: new Set() };
    list.push(g);
    const prev = this._group;
    this._group = g;
    try { return fn.call(h, this, { level: 1, ...data }); } finally { this._group = prev; }
  }

  /** Huge ground patterns (everything except thin shock rings) dim as they grow so they mark
   * the true area without burying the battlefield. Rings/shockwaves keep full strength. */
  _patternFade(style, radius) {
    if (style === DecalStyle.SHOCK) return 1;
    return radius <= 9 ? 1 : Math.max(0.25, Math.pow(9 / radius, 0.75));
  }

  /** Fade out every live effect and cancel pending work. */
  clear(fade = 0.25) {
    for (const list of Object.values(this.groups)) { for (const g of list) this._killGroup(g, fade); list.length = 0; }
    for (const it of this.items) { it.kill(fade); it.cancelled = true; }
    for (const tk of this.tasks) { tk.done = true; tk.cancelled = true; }
    for (const tr of this.trails) tr.stopped = true;
    for (const st of Object.values(this.status)) st.clear?.();
    this.screens.length = 0; this.distorts.length = 0; this.shakeAmt = 0;
    for (const L of this.lights) L.userData.life = 0;
    this.hints.playerOpacity = 1; this.hints.playerTintAmt = 0;
  }
  _groupEmpty(g) { return !g.items.size && !g.tasks.size && !g.trails.size; }
  _killGroup(g, fade = 0.35) {
    for (const it of g.items) { it.kill(fade); it.cancelled = true; }
    for (const tk of g.tasks) { tk.done = true; tk.cancelled = true; }
    for (const tr of g.trails) tr.stopped = true;
  }

  /** Apply a status overlay to an enemy (any object with .position). */
  setStatus(target, type, duration, opt) { this.status[type]?.set(target, duration, opt); }

  /** Optional: fn() -> array of enemies ({ position, radius?, height?, dead? }). Lets effects react to enemies. */
  setEnemyProvider(fn) { this.enemyProvider = fn; }

  /** Enemies within r of p (XZ distance), at most max. */
  enemiesNear(p, r, max = Infinity) {
    const out = [];
    const list = this.enemyProvider?.();
    if (!list) return out;
    const r2 = r * r;
    for (const e of list) {
      if (e.dead || e.alive === false) continue;
      const q = e.position;
      const dx = q.x - p.x, dz = q.z - p.z;
      if (dx * dx + dz * dz <= r2) { out.push(e); if (out.length >= max) break; }
    }
    return out;
  }

  setEnemyCount(n) { this.crowd = n > 600 ? 0.5 : n > 350 ? 0.65 : n > 180 ? 0.8 : 1; }

  setSize(w, h) {
    this.composer?.setSize(w, h);
    this.bloomPass?.setSize?.(w, h);
  }

  evo(level) { return evo(level); }

  /** Scale a particle count by live quality and crowd factor. */
  n(count, min = 1) { return Math.max(min, Math.round(count * this.q * this.crowd * this.weaponDensity)); }
  /** Live particle density multiplier (used by the weapon effect kit). */
  get particles() { return Math.max(0.15, this.q * this.crowd * this.weaponDensity); }

  shake(a) { this.shakeAmt = Math.min(1.2, Math.max(this.shakeAmt, a)); }

  /** Offsets a camera by the current shake (call after your own camera update). */
  applyShake(camera) {
    const s = this.shakeAmt;
    if (s <= 0.001) return;
    camera.position.x += (Math.random() - 0.5) * s * 0.5;
    camera.position.y += (Math.random() - 0.5) * s * 0.35;
    camera.position.z += (Math.random() - 0.5) * s * 0.5;
  }

  // ------------------------------------------------------------ particles
  emit(o, layer = 'add') {
    this._emitCount++;
    // Readability guard: no single sprite may grow big enough to blanket the
    // view, however large a high-level radius gets (true areas use decals).
    const cap = layer === 'smoke' ? SPRITE_CAP_SMOKE : SPRITE_CAP;
    if ((o.size ?? 0) > cap || (o.size1 ?? 0) > cap) o = { ...o, size: Math.min(o.size ?? 0.2, cap), size1: Math.min(o.size1 ?? o.size ?? 0.2, cap) };
    (layer === 'smoke' ? this.smoke : this.add).emit(o, this.time);
  }
  smokePuff(o) { this.emit({ shape: Shape.SMOKE, fadeIn: 0.15, fadeOut: 1.4, ...o }, 'smoke'); }

  /** Emit n particles, gen(i, n) returns the particle description. Count is quality-scaled. */
  burst(n, gen, layer = 'add') {
    const k = this.n(n);
    for (let i = 0; i < k; i++) this.emit(gen(i, k), layer);
  }

  // ------------------------------------------------------------ items
  _acquire(key, make) {
    const pool = this.pools.get(key);
    if (pool && pool.length) return pool.pop();
    const it = make();
    it.poolKey = key;
    return it;
  }
  _release(it) {
    if (it.group) { it.group.items.delete(it); it.group = null; }
    it.obj.visible = false;
    it.obj.removeFromParent();
    if (!it.poolKey) return;
    let pool = this.pools.get(it.poolKey);
    if (!pool) this.pools.set(it.poolKey, (pool = []));
    if (pool.length < 48) pool.push(it);
  }
  _register(it, parent = this.root) {
    if (this._group) { it.group = this._group; this._group.items.add(it); }
    parent.add(it.obj);
    this.items.push(it);
    return it;
  }

  /**
   * Ground / sky / billboard decal using the multi-style decal shader.
   * opt: { pos, y, radius, style, colA, colB, life, fadeIn, fadeOut, rotSpeed, count, sides, detail, inner, width,
   *        intensity, progress(k), scaleFn(k), follow, orient: 'ground'|'sky'|'billboard'|'up'|Quaternion, blending, renderOrder, tilt }
   */
  decal(opt) {
    const blending = opt.blending ?? THREE.AdditiveBlending;
    const key = 'decal:' + blending;
    const it = this._acquire(key, () => {
      const mat = decalMaterial({ blending });
      const mesh = new THREE.Mesh(SHARED_GEO.plane, mat);
      mesh.frustumCulled = false;
      return new Item(this, mesh, [mat], opt);
    });
    it.reset(opt);
    const u = it.mats[0].uniforms;
    u.uStyle.value = opt.style ?? DecalStyle.RUNES;
    u.uColA.value.set(opt.colA ?? 0xffffff);
    u.uColB.value.set(opt.colB ?? opt.colA ?? 0x8888ff);
    u.uCount.value = opt.count ?? 12; u.uSides.value = opt.sides ?? 6; u.uDetail.value = opt.detail ?? 0;
    u.uInner.value = opt.inner ?? 0.2; u.uWidth.value = opt.width ?? 0.05; u.uIntensity.value = (opt.intensity ?? 1) * this._patternFade(u.uStyle.value, opt.radius ?? 1);
    if (u.uRadius) u.uRadius.value = opt.radius ?? 1;
    u.uSeed.value = opt.seed ?? Math.random() * 10; u.uRot.value = opt.rot ?? Math.random() * 6.28; u.uProgress.value = 0;
    const m = it.obj;
    m.renderOrder = opt.renderOrder ?? 5;
    m.quaternion.identity();
    if (opt.orient === 'sky') m.quaternion.setFromAxisAngle(_v.set(1, 0, 0), Math.PI);
    else if (opt.orient === 'up') m.quaternion.setFromAxisAngle(_v.set(1, 0, 0), Math.PI / 2);
    else if (opt.orient?.isQuaternion) m.quaternion.copy(opt.orient);
    if (opt.tilt) m.quaternion.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), opt.tilt));
    it.billboard = opt.orient === 'billboard';
    it.y = opt.y ?? 0.03;
    it.baseScale = opt.radius ?? 1;
    if (opt.pos) m.position.copy(opt.pos).setY((opt.pos.y || 0) + it.y);
    it.kind = 'decal';
    return this._register(it);
  }

  /** Energy volume (sphere/cylinder/capsule/any geometry) with fresnel + noise + dissolve. */
  volume(opt) {
    const geoName = opt.geo || 'sphere';
    // spheres and cones must never swallow the camera: cap their radius (rings stay free)
    // (a torus's tube thickens with its scale, so rings get a looser cap rather than none)
    const volCap = opt.maxScale ?? (geoName === 'torus' ? TORUS_CAP : VOLUME_CAP);
    const key = 'vol:' + (typeof geoName === 'string' ? geoName : geoName.uuid) + ':' + (opt.blending ?? 'add');
    const it = this._acquire(key, () => {
      const mat = energyMaterial({ blending: opt.blending ?? THREE.AdditiveBlending });
      const geo = typeof geoName === 'string' ? SHARED_GEO[geoName] : geoName;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      return new Item(this, mesh, [mat], opt);
    });
    it.reset(opt);
    it.volCap = volCap;
    const u = it.mats[0].uniforms;
    u.uColA.value.set(opt.colA ?? 0xffffff); u.uColB.value.set(opt.colB ?? 0x4466ff); u.uEdge.value.set(opt.edge ?? 0xffffff);
    u.uFresnel.value = opt.fresnel ?? 2; u.uNoiseScale.value = opt.noiseScale ?? 2; u.uDisplace.value = opt.displace ?? 0;
    u.uFlow.value = opt.flow ?? 1; u.uCore.value = opt.core ?? 0; u.uBands.value = opt.bands ?? 0; u.uDissolve.value = 0;
    it.mats[0].side = opt.side ?? THREE.FrontSide;
    it.dissolveFn = opt.dissolve || null;
    if (!it.spinAxis) it.spinAxis = geoName === 'torus' ? new THREE.Vector3(0, 0, 1) : UP;
    const m = it.obj;
    m.renderOrder = opt.renderOrder ?? 9;
    m.quaternion.copy(opt.quat || _q.identity());
    if (opt.pos) m.position.copy(opt.pos);
    it.baseScale = opt.scale ?? 1;
    it.kind = 'volume';
    return this._register(it);
  }

  /** Beam along a direction (cylinder) or cone. opt: { from, dir, length, width, colA, colB, cone } */
  beam(opt) {
    const geo = opt.cone ? 'cone' : 'cylinder';
    const it = this._acquire('beam:' + geo, () => {
      const mat = beamMaterial();
      const mesh = new THREE.Mesh(SHARED_GEO[geo], mat);
      mesh.frustumCulled = false;
      return new Item(this, mesh, [mat], opt);
    });
    it.reset(opt);
    const u = it.mats[0].uniforms;
    u.uColA.value.set(opt.colA ?? 0xffffff); u.uColB.value.set(opt.colB ?? 0x22aaff);
    u.uScroll.value = opt.scroll ?? 4; u.uFreq.value = opt.freq ?? 6; u.uTaper.value = opt.taper ?? 0.06;
    it.obj.renderOrder = 11;
    it.kind = 'beam';
    it.beam = { from: opt.from.clone(), dir: (opt.dir || UP).clone().normalize(), length: opt.length ?? 5, width: opt.width ?? 0.3, cone: !!opt.cone };
    this._placeBeam(it);
    return this._register(it);
  }
  _placeBeam(it) {
    const b = it.beam, m = it.obj;
    m.position.copy(b.from);
    if (b.cone) {
      _q.setFromUnitVectors(_v.set(0, 0, 1), b.dir);
      m.quaternion.copy(_q);
      m.scale.set(b.width, b.width, b.length);
      m.position.addScaledVector(b.dir, b.length);
    } else {
      _q.setFromUnitVectors(UP, b.dir);
      m.quaternion.copy(_q);
      m.scale.set(b.width, b.length, b.width);
    }
  }

  /** Any Object3D (e.g. a Blender model) with its shader materials driven by the item envelope. */
  object(obj, mats, opt = {}) {
    const it = new Item(this, obj, mats, opt);
    it.kind = 'object';
    it.baseScale = opt.scale ?? 1;
    if (typeof opt.scale === 'number') obj.scale.setScalar(opt.scale);
    else if (opt.scale?.isVector3) obj.scale.copy(opt.scale);
    if (opt.pos) obj.position.copy(opt.pos);
    return this._register(it, opt.parent || this.root);
  }

  /** Point light flash from the fixed pool. */
  light({ pos, color = 0xffffff, intensity = 30, distance = 10, life = 0.4, follow = null, attack = 0.05 }) {
    let L = this.lights[0];
    for (const l of this.lights) if (l.userData.life - l.userData.t < L.userData.life - L.userData.t) L = l;
    L.color.set(color);
    L.distance = distance;
    L.userData.t = 0; L.userData.life = life; L.userData.peak = intensity; L.userData.follow = follow; L.userData.attack = attack;
    if (pos) L.position.copy(pos);
    return L;
  }

  /** Jagged lightning bolt (midpoint displacement) with optional branches. */
  bolt(a, b, { colA = 0xffffff, colB = 0x6aa8ff, width = 0.25, life = 0.25, jag = 0.18, depth = 5, branches = 0, flicker = 0.6, regen = 0.05 } = {}) {
    const mat = ribbonMaterial({ colA, colB, core: 0.16, flicker });
    const make = () => {
      let pts = [a.clone(), b.clone()];
      const len = a.distanceTo(b);
      let amp = len * jag;
      for (let d = 0; d < depth; d++) {
        const next = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const mid = pts[i].clone().lerp(pts[i + 1], 0.5);
          mid.x += rand(-amp, amp); mid.y += rand(-amp, amp) * 0.6; mid.z += rand(-amp, amp);
          next.push(mid, pts[i + 1]);
        }
        pts = next; amp *= 0.55;
      }
      return pts;
    };
    const ribs = [];
    const mainR = this._ribbon(mat);
    ribs.push({ r: mainR, gen: make, w: width });
    for (let k = 0; k < branches; k++) {
      const br = this._ribbon(mat);
      ribs.push({
        r: br, w: width * 0.45, gen: () => {
          const s = a.clone().lerp(b, rand(0.15, 0.7));
          const dir = _v.subVectors(b, a).normalize();
          const e = s.clone().addScaledVector(dir, a.distanceTo(b) * rand(0.15, 0.4)).add(new THREE.Vector3(rand(-1, 1), rand(-0.6, 0.2), rand(-1, 1)).multiplyScalar(a.distanceTo(b) * 0.25));
          let pts = [s, e]; let amp = s.distanceTo(e) * jag;
          for (let d = 0; d < depth - 1; d++) {
            const next = [pts[0]];
            for (let i = 0; i < pts.length - 1; i++) { const mid = pts[i].clone().lerp(pts[i + 1], 0.5); mid.x += rand(-amp, amp); mid.y += rand(-amp, amp) * 0.5; mid.z += rand(-amp, amp); next.push(mid, pts[i + 1]); }
            pts = next; amp *= 0.55;
          }
          return pts;
        },
      });
    }
    const cam = this.camera.position;
    let acc = regen;
    this.task((t, dt) => {
      acc += dt;
      const k = t / life;
      mat.uniforms.uOpacity.value = (1 - k) * (k < 0.1 ? 1.3 : 1) * (0.45 + 0.55 * this.glare);
      mat.uniforms.uTime.value = this.time;
      if (acc >= regen) {
        acc = 0;
        for (const R of ribs) { const pts = R.gen(); R.r.build(pts, cam, (i, u) => R.w * (1 - 0.4 * u), 1); }
      }
      return t < life;
    }, () => { for (const R of ribs) this._freeRibbon(R.r); mat.dispose(); });
  }

  _ribbon(mat) {
    const r = this.ribbonPool.pop() || new Ribbon(80, mat);
    r.mesh.material = mat;
    r.mesh.visible = true;
    this.root.add(r.mesh);
    return r;
  }
  _freeRibbon(r) { r.mesh.removeFromParent(); r.mesh.visible = false; if (this.ribbonPool.length < 64) this.ribbonPool.push(r); }

  /**
   * Ribbon trail that follows a target. Returns a handle; call handle.stop() to let it fade.
   * opt: { target, width, life (seconds a point lives), colA, colB, minDist, widthFn(u), core }
   */
  trail(opt) {
    const mat = ribbonMaterial({ colA: opt.colA ?? 0xffffff, colB: opt.colB ?? 0x8888ff, core: opt.core ?? 0.22 });
    const r = this._ribbon(mat);
    const tr = { r, mat, pts: [], times: [], opt, stopped: false, minDist: opt.minDist ?? 0.08, group: this._group, stop() { this.stopped = true; } };
    tr.group?.trails.add(tr);
    this.trails.push(tr);
    return tr;
  }

  /** Screen-space distortion source. kind: DistortKind.LENS | RIPPLE | TEAR */
  distort({ pos, radius = 3, strength = 0.3, kind = DistortKind.RIPPLE, life = 0.6, follow = null, strengthFn = null }) {
    const d = { pos: pos ? pos.clone() : new THREE.Vector3(), radius, strength, kind, life, t: 0, follow, strengthFn };
    this.distorts.push(d);
    return d;
  }

  /** Global screen channel: { tint, tintAmt, flash, flashAmt, darken, invert, chroma, life, curve(k) } */
  screen(opt) {
    const s = { t: 0, life: opt.life ?? 0.5, curve: opt.curve || ((k) => 1 - k), ...opt };
    // full-screen feedback stays a hint: it must never hide the battlefield
    if (s.flashAmt) s.flashAmt = Math.min(s.flashAmt, FLASH_CAP);
    if (s.invert) s.invert = Math.min(s.invert, 0.5);
    if (s.darken) s.darken = Math.min(s.darken, 0.5);
    s.tintC = new THREE.Color(opt.tint ?? 0xffffff);
    s.flashC = new THREE.Color(opt.flash ?? 0xffffff);
    this.screens.push(s);
    return s;
  }

  /** Per-frame task: fn(t, dt) returns false to finish. Returns a handle with stop(). */
  task(fn, onEnd) {
    const tk = { fn, onEnd, t: 0, done: false, group: this._group, stop() { this.done = true; } };
    tk.group?.tasks.add(tk);
    this.tasks.push(tk);
    return tk;
  }
  /** Run fn after `delay` seconds. */
  after(delay, fn) { this.task((t) => { if (t >= delay) { fn(); return false; } return true; }); }

  // ------------------------------------------------------------ shared building blocks
  /** Expanding ground shockwave: decal ring + refraction ripple. */
  shockwave(pos, radius, { colA = 0xffffff, colB = 0x88aaff, life = 0.6, width = 0.05, distort = 0.6, y = 0.05, intensity = 1.2, orient } = {}) {
    this.decal({ pos, y, radius, style: DecalStyle.SHOCK, colA, colB, life, fadeIn: 0, fadeOut: life * 0.5, width, intensity, orient, progress: (k) => 1 - Math.pow(1 - k, 2.2) });
    if (distort > 0) this.distort({ pos, radius: radius * 1.05, strength: distort, kind: DistortKind.RIPPLE, life });
  }

  /** Classic radial spark burst. */
  sparks(pos, n, { colA = 0xffffff, colB = 0xffaa55, speed = 8, life = 0.5, size = 0.1, up = 0.4, gravity = 6, spread = 1 } = {}) {
    this.burst(n, () => {
      const d = new THREE.Vector3(rand(-1, 1), rand(-0.2, 1) * up + up * 0.5, rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1) * spread);
      return { pos, vel: d, drag: 2.2, gravity, life: life * rand(0.6, 1.2), size, size1: size * 0.3, stretch: 1.2, shape: Shape.SPARK, color: C(colA), color1: C(colB) };
    });
  }

  // ------------------------------------------------------------ frame
  update(dt) {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.dtAvg += (dt - this.dtAvg) * 0.05;
    if (this.dtAvg > 1 / 42) this.q = Math.max(0.3, this.q - dt * 0.5);
    else if (this.dtAvg < 1 / 56) this.q = Math.min(1, this.q + dt * 0.25);

    // tasks first: abilities move their pieces before items are integrated
    for (let i = this.tasks.length - 1; i >= 0; i--) {
      const tk = this.tasks[i];
      tk.t += dt;
      let keep = !tk.done;
      this._group = tk.group;
      if (keep) { try { keep = tk.fn(tk.t, dt) !== false; } catch (e) { console.error('[vfx] task error', e); keep = false; } }
      if (!keep) { this.tasks.splice(i, 1); tk.group?.tasks.delete(tk); try { if (!tk.cancelled) tk.onEnd?.(); } catch (e) { console.error('[vfx] task end error', e); } }
      this._group = null;
    }

    const cam = this.camera;
    // Glare governor: when many large glowing effects overlap (e.g. every ability
    // at a high level at once), dim them all together so the field stays readable.
    // The load is last frame's estimate of how much of the view is covered by glow.
    const target = Math.max(GLARE_FLOOR, 1 / Math.max(1, (this._load || 0) / GLARE_BUDGET));
    this.glare += (target - this.glare) * Math.min(1, dt * (target < this.glare ? 8 : 2));
    const g = this.glare;
    this.add.uniforms.uGain.value = 0.25 + 0.75 * g;
    let load = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      const k = Number.isFinite(it.life) ? Math.min(1, it.t / it.life) : 0;
      if (it.follow) {
        posOf(it.follow, it.obj.position);
        if (it.offset) it.obj.position.add(it.offset);
        if (it.kind === 'decal') it.obj.position.y += it.y;
      }
      if (it.onUpdate) {
        this._group = it.group;
        try { if (it.onUpdate(k, dt, it) === false) it.kill(); } catch (e) { console.error('[vfx] item error', e); it.life = 0; }
      }
      this._group = null;
      const env = it.envelope();
      const s = it.scaleFn ? it.scaleFn(k, it) : it.baseScale;
      if (it.kind === 'decal') {
        const u = it.mats[0].uniforms;
        u.uTime.value = this.time; u.uOpacity.value = env * g; u.uRot.value += it.rotSpeed * dt;
        if (it.mats[0].blending === THREE.AdditiveBlending) load += env * u.uIntensity.value * cover(s);
        u.uProgress.value = it.progressFn ? it.progressFn(k, it) : k;
        it.obj.scale.set(s, s, s);
        if (it.billboard) it.obj.quaternion.copy(cam.quaternion).multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), Math.PI / 2));
      } else if (it.kind === 'volume') {
        const u = it.mats[0].uniforms;
        u.uTime.value = this.time; u.uOpacity.value = env * g;
        load += env * 0.5 * cover(typeof s === 'number' ? Math.min(s, it.volCap ?? Infinity) : Math.min(s.x, it.volCap ?? Infinity));
        if (it.dissolveFn) u.uDissolve.value = it.dissolveFn(k, it);
        const cap = it.volCap ?? Infinity;
        if (typeof s === 'number') it.obj.scale.setScalar(Math.min(s, cap));
        else it.obj.scale.set(Math.min(s.x, cap), Math.min(s.y, cap), Math.min(s.z, cap));
        if (it.spin) it.obj.rotateOnAxis(it.spinAxis || UP, it.spin * dt);
      } else if (it.kind === 'beam') {
        const u = it.mats[0].uniforms;
        u.uTime.value = this.time; u.uOpacity.value = env * (0.4 + 0.6 * g);
        this._placeBeam(it);
      } else {
        for (const m of it.mats) {
          if (m.uniforms?.uTime) m.uniforms.uTime.value = this.time;
          if (m.uniforms?.uOpacity) m.uniforms.uOpacity.value = env * (0.4 + 0.6 * g);
        }
        if (it.scaleFn) { if (typeof s === 'number') it.obj.scale.setScalar(s); else it.obj.scale.copy(s); }
        if (it.spin) it.obj.rotateOnAxis(it.spinAxis || UP, it.spin * dt);
      }
      if (it.t >= it.life) {
        this.items.splice(i, 1);
        it.alive = false;
        this._group = it.group;
        try { if (!it.cancelled) it.onEnd?.(it); } catch (e) { console.error('[vfx] item end error', e); }
        this._group = null;
        this._release(it);
      }
    }
    this._load = load;

    // trails
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const tr = this.trails[i], o = tr.opt, life = o.life ?? 0.4;
      if (!tr.stopped) {
        const p = posOf(o.target, new THREE.Vector3());
        if (o.offset) p.add(o.offset);
        const last = tr.pts[tr.pts.length - 1];
        if (!last || last.distanceToSquared(p) > tr.minDist * tr.minDist) { tr.pts.push(p); tr.times.push(this.time); }
        else { last.copy(p); tr.times[tr.times.length - 1] = this.time; }
      }
      while (tr.times.length && this.time - tr.times[0] > life) { tr.pts.shift(); tr.times.shift(); }
      if (tr.pts.length > 64) { tr.pts.splice(0, tr.pts.length - 64); tr.times.splice(0, tr.times.length - 64); }
      if (tr.pts.length < 2) {
        tr.r.geo.setDrawRange(0, 0);
        if (tr.stopped) { this._freeRibbon(tr.r); tr.mat.dispose(); this.trails.splice(i, 1); tr.group?.trails.delete(tr); }
        continue;
      }
      tr.mat.uniforms.uTime.value = this.time;
      const w = o.width ?? 0.3;
      tr.r.build(tr.pts, cam.position, (j, u) => w * (o.widthFn ? o.widthFn(u) : u), (j) => Math.max(0, 1 - (this.time - tr.times[j]) / life) * (o.alpha ?? 1));
    }

    // lights
    let lit = 0;
    for (const L of this.lights) {
      const d = L.userData;
      if (d.life <= 0) { L.intensity = 0; continue; }
      d.t += dt;
      if (d.follow) posOf(d.follow, L.position);
      const k = d.t / d.life;
      L.intensity = k >= 1 ? 0 : d.peak * Math.min(1, d.t / Math.max(0.001, d.attack)) * (1 - k) * (1 - k) * (0.25 + 0.75 * this.glare);
      if (k >= 1) d.life = 0; else lit++;
    }

    for (const st of Object.values(this.status)) st.update(dt);

    this.add.flush(this.time);
    this.smoke.flush(this.time);
    this._updatePost(dt);

    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.2);
    this.stats.items = this.items.length;
    this.stats.lights = lit;
    this.stats.particlesPerSec += (this._emitCount / Math.max(dt, 1e-3) - this.stats.particlesPerSec) * 0.05;
    this._emitCount = 0;
  }

  _updatePost(dt) {
    if (!this.distortionPass) return;
    const U = this.distortionPass.uniforms;
    const cam = this.camera;
    const size = this.renderer.getSize(new THREE.Vector2());
    U.uAspect.value = size.x / Math.max(1, size.y);
    U.uTime.value = this.time;
    // distortions: project to screen, keep the strongest MAX_DISTORT
    const active = [];
    for (let i = this.distorts.length - 1; i >= 0; i--) {
      const d = this.distorts[i];
      d.t += dt;
      if (d.t >= d.life) { this.distorts.splice(i, 1); continue; }
      if (d.follow) posOf(d.follow, d.pos);
      const k = d.t / d.life;
      _v.copy(d.pos).project(cam);
      if (_v.z > 1 || Math.abs(_v.x) > 1.6 || Math.abs(_v.y) > 1.6) continue;
      const edge = _v2.copy(d.pos).add(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(d.radius)).project(cam);
      const rScreen = Math.abs(edge.x - _v.x) * 0.5 * U.uAspect.value;
      const strength = (d.strengthFn ? d.strengthFn(k) : (d.kind === DistortKind.RIPPLE ? 1 - k : Math.sin(Math.PI * k))) * d.strength;
      active.push({ x: _v.x * 0.5 + 0.5, y: _v.y * 0.5 + 0.5, r: rScreen, s: strength, kind: d.kind, phase: k });
    }
    active.sort((a, b) => b.s * b.r - a.s * a.r);
    const n = Math.min(MAX_DISTORT, active.length);
    for (let i = 0; i < n; i++) {
      const a = active[i];
      U.uPts.value[i].set(a.x, a.y, Math.min(a.r, 1.2), a.s);
      U.uKind.value[i] = a.kind;
      U.uPhase.value[i] = a.phase;
    }
    U.uCount.value = n;
    // screen channel
    let tintA = 0, flashA = 0, dark = 0, inv = 0, chroma = 0;
    const tint = new THREE.Color(0, 0, 0), flash = new THREE.Color(0, 0, 0);
    for (let i = this.screens.length - 1; i >= 0; i--) {
      const s = this.screens[i];
      s.t += dt;
      if (s.t >= s.life) { this.screens.splice(i, 1); continue; }
      const c = s.curve(s.t / s.life);
      if (s.tintAmt) { const a = s.tintAmt * c; tint.lerp(s.tintC, a / Math.max(1e-3, tintA + a)); tintA = Math.min(0.6, tintA + a); }
      if (s.flashAmt) { flash.add(s.flashC.clone().multiplyScalar(s.flashAmt * c * (0.4 + 0.6 * this.glare))); flashA = 1; }
      if (s.darken) dark = Math.max(dark, s.darken * c);
      if (s.invert) inv = Math.max(inv, s.invert * c);
      if (s.chroma) chroma += s.chroma * c;
    }
    U.uTint.value.set(tint.r, tint.g, tint.b, tintA);
    U.uFlash.value.set(Math.min(flash.r, 0.9), Math.min(flash.g, 0.9), Math.min(flash.b, 0.9), flashA);
    U.uDarken.value = Math.min(0.75, dark);
    U.uInvert.value = Math.min(0.85, inv);
    U.uChroma.value = Math.min(1.5, chroma);
  }

  render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}

export { Shape, DecalStyle, DistortKind };
