// GPU particle system.
//
// Every particle in the game lives in one of a few ring buffers (one per
// blend mode). The CPU only writes a particle once, when it is born; all
// motion (velocity, drag, gravity, swirl around an attractor, inward pull,
// turbulence), colour/size/alpha over life and the procedural sprite shape
// are evaluated in the vertex/fragment shader. One draw call per layer, no
// per-frame CPU work per particle, no allocation, no textures.

import * as THREE from 'three';
import { NOISE, COMMON } from './glsl.js';

export const Shape = Object.freeze({
  GLOW: 0, SPARK: 1, SMOKE: 2, SHARD: 3, STAR: 4, FEATHER: 5, RUNE: 6, BUBBLE: 7, FLAKE: 8, EMBER: 9, WISP: 10, CLOCK: 11,
});

const VERT = /* glsl */ `
uniform float uTime;
uniform float uSizeScale;
attribute vec2 corner;
attribute vec3 aPos;
attribute vec3 aVel;
attribute vec3 aCenter;
attribute vec4 aTime;   // birth, life, rotation, spin
attribute vec4 aSize;   // size0, size1, stretch, shape
attribute vec4 aCol0;
attribute vec4 aCol1;
attribute vec4 aPhys;   // gravity, drag, swirl (rad/s), pull (0..1 of radius consumed by end of life)
attribute vec4 aExtra;  // turbulence, fadeIn, fadeOutPow, seed
varying vec4 vCol;
varying vec2 vUv;
varying float vShape;
varying float vT;
varying float vSeed;
void main(){
  float age = uTime - aTime.x;
  float t = age / aTime.y;
  if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float drag = aPhys.y;
  float k = drag > 0.0 ? (1.0 - exp(-drag * age)) / drag : age;
  vec3 p = aPos + aVel * k;
  p.y -= 0.5 * aPhys.x * age * age;
  vec3 rel = p - aCenter;
  float ang = aPhys.z * age;
  float c = cos(ang), s = sin(ang);
  rel.xz = mat2(c, -s, s, c) * rel.xz;
  rel.xz *= 1.0 - aPhys.w * t * t;
  p = aCenter + rel;
  if (aExtra.x > 0.0) {
    float sd = aExtra.w * 37.0;
    p += aExtra.x * vec3(sin(age * 3.1 + sd), sin(age * 2.3 + sd * 1.7) * 0.6, cos(age * 2.7 + sd * 0.7)) * min(1.0, age * 2.0);
  }
  float size = mix(aSize.x, aSize.y, t) * uSizeScale;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec2 cr = corner;
  if (aSize.z > 0.0) {
    vec3 vel = aVel * exp(-drag * age) + vec3(0.0, -aPhys.x * age, 0.0);
    vec3 vv = (modelViewMatrix * vec4(vel, 0.0)).xyz;
    float l = length(vv.xy);
    vec2 d = l > 1e-4 ? vv.xy / l : vec2(1.0, 0.0);
    cr.x *= 1.0 + aSize.z * l * 0.12;
    cr = mat2(d.x, d.y, -d.y, d.x) * cr;
  } else {
    float r = aTime.z + aTime.w * age;
    cr = mat2(cos(r), sin(r), -sin(r), cos(r)) * cr;
  }
  mv.xy += cr * size;
  gl_Position = projectionMatrix * mv;
  vCol = mix(aCol0, aCol1, t);
  float fin = aExtra.y > 0.0 ? min(1.0, t / aExtra.y) : 1.0;
  vCol.a *= fin * pow(1.0 - t, aExtra.z);
  vUv = corner;
  vShape = aSize.w;
  vT = t;
  vSeed = aExtra.w;
}`;

const FRAG = /* glsl */ `
${COMMON}
${NOISE}
uniform float uTime;
uniform float uAdditive;
uniform float uGain;   // global glare governor (1 = normal)
varying vec4 vCol;
varying vec2 vUv;
varying float vShape;
varying float vT;
varying float vSeed;
void main(){
  vec2 uv = vUv;
  float r = length(uv);
  float a = 0.0;
  vec3 col = vCol.rgb;
  int sh = int(vShape + 0.5);
  if (sh == 0) {            // GLOW: soft core + halo
    a = exp(-r * r * 5.0) + 0.35 * exp(-r * r * 1.6);
    a *= 1.0 - smoothstep(0.85, 1.0, r);
    col += vec3(0.6) * exp(-r * r * 30.0);
  } else if (sh == 1) {     // SPARK: streak (quad already stretched along velocity)
    a = exp(-uv.y * uv.y * 10.0) * (1.0 - uv.x * uv.x);
    col += vec3(0.5) * exp(-uv.y * uv.y * 40.0);
  } else if (sh == 2) {     // SMOKE: noisy billow
    float n = fbm2(uv * 1.6 + vec2(vSeed * 13.0, vSeed * 7.0 - vT * 0.8));
    a = smoothstep(1.0, 0.25, r) * smoothstep(0.25, 0.75, n + 0.25 * (1.0 - r));
  } else if (sh == 3) {     // SHARD: faceted diamond with bright edge
    float d = abs(uv.x) * 1.6 + abs(uv.y);
    a = smoothstep(1.0, 0.92, d);
    col *= 0.55 + 0.9 * smoothstep(0.7, 0.98, d) + 0.3 * step(0.0, uv.x * uv.y);
  } else if (sh == 4) {     // STAR: four-point flare
    float s = exp(-abs(uv.x) * 14.0) * (1.0 - abs(uv.y)) + exp(-abs(uv.y) * 14.0) * (1.0 - abs(uv.x));
    a = s + exp(-r * r * 9.0);
    col += vec3(0.6) * exp(-r * r * 40.0);
  } else if (sh == 5) {     // FEATHER: leaf shape with quill
    float y = uv.y;
    float w = 0.38 * (1.0 - y * y) * (1.0 - 0.3 * y);
    float edge = abs(uv.x) / max(w, 1e-3);
    a = smoothstep(1.0, 0.7, edge) * smoothstep(1.0, 0.9, abs(y));
    a *= 0.7 + 0.3 * sin(uv.y * 40.0 + sign(uv.x) * 6.0);
    col += vec3(0.7) * exp(-uv.x * uv.x * 300.0) * (1.0 - abs(y));
  } else if (sh == 6) {     // RUNE: procedural glyph on a 3x3 grid
    vec2 g = (uv * 0.5 + 0.5) * 3.0;
    vec2 cell = floor(g); vec2 f = fract(g) - 0.5;
    float h = hash21(cell + floor(vSeed * 97.0));
    float hb = hash21(cell * 1.7 + floor(vSeed * 53.0));
    float lineH = smoothstep(0.12, 0.04, abs(f.y)) * step(0.5, h);
    float lineV = smoothstep(0.12, 0.04, abs(f.x)) * step(0.5, hb);
    a = max(lineH, lineV) * (1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y))));
    a = max(a, ring(r, 0.92, 0.06) * 0.8);
    a += 0.25 * exp(-r * r * 3.0);
  } else if (sh == 7) {     // BUBBLE: rim + highlight
    a = ring(r, 0.78, 0.16) * 0.9 + 0.15 * smoothstep(0.8, 0.0, r);
    a += exp(-dot(uv - vec2(-0.3, 0.35), uv - vec2(-0.3, 0.35)) * 40.0);
    a *= 1.0 - smoothstep(0.95, 1.0, r);
  } else if (sh == 8) {     // FLAKE: six-arm snow crystal
    float ang = atan(uv.y, uv.x);
    float arm = abs(sin(ang * 3.0));
    float spine = smoothstep(0.12, 0.0, arm * r);
    float twig = smoothstep(0.1, 0.0, abs(sin(ang * 3.0 + 0.9)) * r) * step(0.35, r) * step(r, 0.7);
    a = max(spine, twig) * (1.0 - smoothstep(0.85, 1.0, r)) + 0.6 * exp(-r * r * 20.0);
  } else if (sh == 9) {     // EMBER: hot speck that flickers
    a = exp(-r * r * 9.0) * (0.75 + 0.25 * sin(uTime * 30.0 + vSeed * 50.0));
    col = mix(col, vec3(1.0, 0.95, 0.8), exp(-r * r * 30.0));
  } else if (sh == 10) {    // WISP: ghost head with tail
    vec2 q = uv; q.y += 0.3;
    float head = exp(-dot(q, q) * 6.0);
    float tail = exp(-q.x * q.x * 20.0 / max(0.05, 1.0 - (uv.y + 1.0) * 0.5)) * smoothstep(-0.2, 0.9, uv.y) * (1.0 - smoothstep(0.8, 1.0, uv.y));
    a = head + 0.6 * tail;
    float eyes = exp(-dot(q - vec2(0.13, -0.05), q - vec2(0.13, -0.05)) * 400.0) + exp(-dot(q - vec2(-0.13, -0.05), q - vec2(-0.13, -0.05)) * 400.0);
    col = mix(col, vec3(0.02, 0.06, 0.05), eyes * 0.9);
  } else {                  // CLOCK: tiny dial with ticks and a hand
    float ang = atan(uv.y, uv.x);
    a = ring(r, 0.82, 0.07);
    a = max(a, smoothstep(0.08, 0.0, abs(fract(ang / TAU * 12.0 + 0.5) - 0.5)) * step(0.6, r) * step(r, 0.82));
    vec2 hd = vec2(cos(uTime * 4.0 + vSeed * 10.0), sin(uTime * 4.0 + vSeed * 10.0));
    float along = dot(uv, hd); float across = abs(dot(uv, vec2(-hd.y, hd.x)));
    a = max(a, smoothstep(0.05, 0.0, across) * step(0.0, along) * step(along, 0.6));
    a *= 1.0 - smoothstep(0.92, 1.0, r);
  }
  a *= vCol.a;
  if (a < 0.003) discard;
  gl_FragColor = vec4(col, a * uGain);
}`;

export class ParticleLayer {
  constructor(capacity, { blending = THREE.AdditiveBlending, renderOrder = 10 } = {}) {
    this.capacity = capacity;
    this.cursor = 0;
    this.lo = Infinity;
    this.hi = -1;
    this.wrapped = false;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('corner', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.attrs = {
      aPos: mk(3), aVel: mk(3), aCenter: mk(3), aTime: mk(4), aSize: mk(4), aCol0: mk(4), aCol1: mk(4), aPhys: mk(4), aExtra: mk(4),
    };
    for (const [k, a] of Object.entries(this.attrs)) g.setAttribute(k, a);
    // Initialise births far in the past so unused slots are culled in the vertex shader.
    this.attrs.aTime.array.fill(-1e6);
    for (let i = 0; i < capacity; i++) this.attrs.aTime.array[i * 4 + 1] = 1;
    g.instanceCount = capacity;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    this.uniforms = { uTime: { value: 0 }, uSizeScale: { value: 1 }, uAdditive: { value: blending === THREE.AdditiveBlending ? 1 : 0 }, uGain: { value: 1 } };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.geometry = g;
  }

  /**
   * Spawn one particle. All fields optional except pos.
   * o: { pos, vel, center, life, size, size1, stretch, shape, color, color1, alpha, alpha1,
   *      gravity, drag, swirl, pull, turb, fadeIn, fadeOut, rot, spin, seed, delay }
   */
  emit(o, now) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    if (this.cursor === 0) this.wrapped = true;
    if (i < this.lo) this.lo = i;
    if (i > this.hi) this.hi = i;
    const A = this.attrs;
    const p = o.pos, v = o.vel, c = o.center || p;
    let j = i * 3;
    A.aPos.array[j] = p.x; A.aPos.array[j + 1] = p.y; A.aPos.array[j + 2] = p.z;
    A.aVel.array[j] = v ? v.x : 0; A.aVel.array[j + 1] = v ? v.y : 0; A.aVel.array[j + 2] = v ? v.z : 0;
    A.aCenter.array[j] = c.x; A.aCenter.array[j + 1] = c.y; A.aCenter.array[j + 2] = c.z;
    j = i * 4;
    const T = A.aTime.array;
    T[j] = now + (o.delay || 0); T[j + 1] = o.life || 1; T[j + 2] = o.rot ?? Math.random() * 6.283; T[j + 3] = o.spin || 0;
    const S = A.aSize.array;
    S[j] = o.size ?? 0.3; S[j + 1] = o.size1 ?? S[j]; S[j + 2] = o.stretch || 0; S[j + 3] = o.shape || 0;
    const c0 = o.color || WHITE, c1 = o.color1 || c0;
    const C0 = A.aCol0.array, C1 = A.aCol1.array;
    C0[j] = c0.r; C0[j + 1] = c0.g; C0[j + 2] = c0.b; C0[j + 3] = o.alpha ?? 1;
    C1[j] = c1.r; C1[j + 1] = c1.g; C1[j + 2] = c1.b; C1[j + 3] = o.alpha1 ?? (o.alpha ?? 1);
    const P = A.aPhys.array;
    P[j] = o.gravity || 0; P[j + 1] = o.drag || 0; P[j + 2] = o.swirl || 0; P[j + 3] = o.pull || 0;
    const E = A.aExtra.array;
    E[j] = o.turb || 0; E[j + 1] = o.fadeIn ?? 0.08; E[j + 2] = o.fadeOut ?? 1.2; E[j + 3] = o.seed ?? Math.random();
  }

  flush(now) {
    this.uniforms.uTime.value = now;
    if (this.hi < 0) return;
    for (const a of Object.values(this.attrs)) {
      a.clearUpdateRanges();
      if (this.wrapped) {
        a.addUpdateRange(0, this.capacity * a.itemSize);
      } else {
        a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize);
      }
      a.needsUpdate = true;
    }
    this.lo = Infinity; this.hi = -1; this.wrapped = false;
  }
}

const WHITE = new THREE.Color(1, 1, 1);
