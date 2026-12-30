// Animated shader materials shared by every ability.
// Each factory returns a fresh ShaderMaterial whose program is shared with
// every other instance of the same factory (identical source => one program).

import * as THREE from 'three';
import { NOISE, COMMON } from './glsl.js';

export const DecalStyle = Object.freeze({
  SHOCK: 0, RUNES: 1, CLOCK: 2, VORTEX: 3, SIGIL: 4, STAIN: 5, FROST: 6, CRACKS: 7, GLOW: 8, SPIRAL_RINGS: 9, HEX: 10, SCORCH: 11,
});

const DECAL_VERT = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv * 2.0 - 1.0;
  vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * p;
}`;

// One shader, many styles. Drawn on a flat quad scaled to the effect radius
// (the quad spans -1..1, so r = 1 is the effect radius).
const DECAL_FRAG = /* glsl */ `
${COMMON}
${NOISE}
uniform int uStyle;
uniform float uTime, uProgress, uOpacity, uRot, uCount, uSides, uSeed, uIntensity, uDetail, uInner, uWidth, uRadius;
uniform vec3 uColA, uColB;
varying vec2 vUv;

float glyphBand(vec2 p, float r0, float r1, float count, float seed){
  float r = length(p);
  if (r < r0 || r > r1) return 0.0;
  float ang = atan(p.y, p.x) / TAU + 0.5;
  float cell = floor(ang * count);
  float fx = fract(ang * count);
  float fy = (r - r0) / (r1 - r0);
  vec2 g = vec2(fx, fy) * vec2(3.0, 3.0);
  vec2 gc = floor(g); vec2 gf = fract(g) - 0.5;
  float h1 = hash21(gc + cell * 7.1 + seed), h2 = hash21(gc * 3.3 + cell * 1.9 + seed);
  float l = max(smoothstep(0.14, 0.05, abs(gf.y)) * step(0.45, h1), smoothstep(0.14, 0.05, abs(gf.x)) * step(0.5, h2));
  float gap = smoothstep(0.0, 0.08, fx) * smoothstep(1.0, 0.92, fx);
  return l * gap * smoothstep(0.0, 0.1, fy) * smoothstep(1.0, 0.9, fy);
}
float polyLines(vec2 p, float sides, float rad, float w){
  float a = atan(p.y, p.x);
  float seg = TAU / sides;
  float d = cos(floor(0.5 + a / seg) * seg - a) * length(p);
  return ring(d, rad, w);
}
float starLines(vec2 p, float n, float rad, float w){
  // n-pointed star polygon {n/2}: lines connecting every second vertex.
  float acc = 0.0;
  for (int i = 0; i < 12; i++){
    if (float(i) >= n) break;
    float a0 = TAU * float(i) / n, a1 = TAU * float(i + 2) / n;
    vec2 A = vec2(cos(a0), sin(a0)) * rad, B = vec2(cos(a1), sin(a1)) * rad;
    vec2 pa = p - A, ba = B - A;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    acc = max(acc, smoothstep(w, 0.0, length(pa - ba * h)));
  }
  return acc;
}

void main(){
  vec2 p = vUv;
  float r = length(p);
  if (r > 1.0) discard;
  float a = 0.0;
  vec3 col = uColA;
  float t = uTime;
  vec2 pr = rot2(uRot) * p;
  float ang = atan(pr.y, pr.x);

  if (uStyle == 0) {          // SHOCK: travelling ring with a noisy leading edge and a soft wake
    // band width, wake and wobble are capped in metres so huge rings stay crisp lines
    float R = uProgress, wr = max(uRadius, 1.0);
    float n = fbm2(vec2(ang * 3.0, t * 2.0) + uSeed) * 0.08 * min(1.0, 6.0 / wr);
    float edge = ring(r + n, R, min(uWidth, 0.45 / wr));
    float wl = min(0.35, 1.5 / wr);
    // a short band trailing just inside the front (not a filled disc)
    float wake = smoothstep(R - wl, R, r) * step(r, R) * 0.35 * (1.0 - uProgress);
    // very large rings are dimmer: they sweep the whole view, so they read as a line, not a flash
    a = (edge + wake) * mix(1.0, 0.5, smoothstep(10.0, 60.0, wr));
    col = mix(uColB, uColA, edge);
  } else if (uStyle == 1) {   // RUNES: double circle, rotating glyph band, inner polygon / star
    a += ring(r, 0.97, 0.012) + ring(r, 0.80, 0.01) + ring(r, 0.58, 0.008);
    a += glyphBand(pr, 0.82, 0.95, uCount, uSeed) * 0.9;
    vec2 pin = rot2(-uRot * 2.0) * p;
    a += polyLines(pin, uSides, 0.56, 0.008) * 0.8;
    a += starLines(pin, uSides, 0.78, 0.007) * 0.7 * step(1.0, uDetail);
    a += glyphBand(rot2(uRot * 1.5) * p, 0.36, 0.46, uCount * 0.6, uSeed + 3.0) * 0.7 * step(2.0, uDetail);
    a += ring(r, 0.34, 0.006) * step(2.0, uDetail);
    a += smoothstep(0.25, 0.0, r) * 0.25;
    col = mix(uColB, uColA, 0.5 + 0.5 * sin(ang * 3.0 + t * 2.0));
  } else if (uStyle == 2) {   // CLOCK: dial, minute ticks, roman-ish hour bars, two hands, inner gear ring
    a += ring(r, 0.96, 0.012) + ring(r, 0.88, 0.006);
    float hour = fract(ang / TAU * 12.0 + 0.5) - 0.5;
    float minute = fract(ang / TAU * 60.0 + 0.5) - 0.5;
    a += smoothstep(0.08, 0.0, abs(minute)) * step(0.88, r) * step(r, 0.95) * 0.6;
    a += smoothstep(0.035, 0.0, abs(hour)) * step(0.74, r) * step(r, 0.95);
    a += glyphBand(pr, 0.62, 0.72, 12.0, uSeed) * 0.6;
    vec2 h1 = vec2(cos(-t * 3.0), sin(-t * 3.0)), h2 = vec2(cos(-t * 0.6 + 1.0), sin(-t * 0.6 + 1.0));
    float al1 = dot(p, h1), al2 = dot(p, h2);
    a += smoothstep(0.012, 0.0, abs(dot(p, vec2(-h1.y, h1.x)))) * step(0.0, al1) * step(al1, 0.8);
    a += smoothstep(0.02, 0.0, abs(dot(p, vec2(-h2.y, h2.x)))) * step(0.0, al2) * step(al2, 0.5);
    float gear = ring(r, 0.25 + 0.02 * step(0.5, fract(ang / TAU * 16.0 + t * 0.2)), 0.012);
    a += gear * step(1.0, uDetail);
    a += ring(r, 0.45, 0.006) * step(2.0, uDetail) * (0.5 + 0.5 * sin(ang * 30.0 - t * 6.0));
    a += smoothstep(0.08, 0.0, r);
    col = mix(uColA, uColB, smoothstep(0.2, 1.0, r));
  } else if (uStyle == 3) {   // VORTEX: logarithmic spiral arms rushing inward, hot rim
    float arms = uCount;
    float sp = ang * arms + log(max(r, 0.01)) * 6.0 + t * 5.0;
    float s = 0.5 + 0.5 * sin(sp);
    s = pow(s, 3.0);
    float n = fbm2(vec2(ang * 2.0, r * 4.0 - t * 2.0) + uSeed);
    a = s * smoothstep(1.0, 0.6, r) * smoothstep(uInner * 0.8, uInner + 0.1, r) * (0.6 + 0.8 * n);
    a += ring(r, uInner, 0.04) * 1.4;
    a += ring(r, 0.98, 0.02) * 0.6;
    col = mix(uColA, uColB, smoothstep(uInner, 1.0, r));
  } else if (uStyle == 4) {   // SIGIL: celestial formation, many rings, rays and star polygons
    a += ring(r, 0.98, 0.01) + ring(r, 0.9, 0.006) + ring(r, 0.62, 0.008) + ring(r, 0.4, 0.006);
    a += glyphBand(pr, 0.75, 0.88, uCount, uSeed) * 0.8;
    a += starLines(rot2(-uRot) * p, 8.0, 0.6, 0.006);
    a += starLines(rot2(uRot * 1.3) * p, 6.0, 0.38, 0.006) * step(1.0, uDetail);
    float rays = smoothstep(0.03, 0.0, abs(fract(ang / TAU * 24.0) - 0.5) * r) * step(0.42, r) * step(r, 0.6);
    a += rays * 0.5;
    a += smoothstep(0.3, 0.0, r) * 0.5;
    col = mix(uColA, uColB, r);
  } else if (uStyle == 5) {   // STAIN: toxic pool, bubbling noise blotches
    float n = fbm2(p * 3.0 + vec2(t * 0.15, -t * 0.1) + uSeed);
    float edge = smoothstep(1.0, 0.55, r + (n - 0.5) * 0.6);
    float cells = 1.0 - smoothstep(0.0, 0.08, voronoiEdge(p * 5.0 + t * 0.2));
    float bubbles = smoothstep(0.75, 0.95, vnoise2(p * 9.0 + vec2(0.0, t * 0.8)));
    a = edge * (0.25 + 0.4 * n + 0.35 * cells + 0.6 * bubbles);
    col = mix(uColB, uColA, n + bubbles);
  } else if (uStyle == 6) {   // FROST: crystalline cracks radiating from the centre
    vec2 q = vec2(ang * 3.0, log(max(r, 0.02)) * 2.0);
    float cf = 6.0 * max(1.0, uRadius / 3.0);
    float v = voronoiEdge(p * cf + uSeed);
    float cracks = smoothstep(0.06, 0.0, v);
    float radial = smoothstep(0.08, 0.0, abs(fract(ang / TAU * uCount + fbm2(q) * 0.3) - 0.5) * r * 4.0);
    float spread = smoothstep(uProgress, uProgress - 0.2, r);
    radial *= min(1.0, 4.0 / max(uRadius, 1.0));   // radial streaks thin out on very large fields
    a = (cracks * 0.45 + radial * 0.6 + 0.02) * spread * smoothstep(1.0, 0.85, r);
    a += ring(r, uProgress, 0.03) * 1.2;
    col = mix(uColA, uColB, cracks);
  } else if (uStyle == 7) {   // CRACKS: glowing fractures (reality break / impacts)
    float v = voronoiEdge(p * (3.0 + uDetail) * max(1.0, uRadius / 4.0) + uSeed);
    float c1 = smoothstep(0.05, 0.0, v);
    float radial = smoothstep(0.04, 0.0, abs(sin(ang * uCount + fbm2(vec2(r * 4.0, uSeed)) * 2.0)) * r);
    float reach = smoothstep(uProgress, uProgress - 0.15, r);
    a = (c1 + radial * 0.8) * reach * (0.7 + 0.3 * sin(t * 8.0 + r * 10.0));
    col = mix(uColB, uColA, c1);
  } else if (uStyle == 8) {   // GLOW: soft radial pool of light
    a = exp(-r * r * 3.0) * (1.0 - smoothstep(0.8, 1.0, r));
  } else if (uStyle == 9) {   // SPIRAL_RINGS: concentric rings drifting inward (gravity)
    float k = fract(r * uCount + t * 0.6);
    a = smoothstep(0.1, 0.0, abs(k - 0.5) - 0.38) * smoothstep(1.0, 0.7, r) * smoothstep(uInner, uInner + 0.15, r);
    a *= 0.5 + 0.5 * sin(ang * 3.0 + r * 8.0 - t * 2.0);
    a += ring(r, uInner, 0.03) * 1.2;
    col = mix(uColA, uColB, r);
  } else if (uStyle == 10) {  // HEX: geometric lattice shimmer (dimension walker / barrier floor)
    vec2 h = p * 6.0;
    vec2 g = vec2(h.x + h.y * 0.57735, h.y * 1.1547);
    vec2 f = fract(g) - 0.5;
    float line = smoothstep(0.06, 0.0, abs(max(abs(f.x), abs(f.y)) - 0.45));
    a = line * smoothstep(1.0, 0.3, r) * (0.5 + 0.5 * sin(t * 4.0 + r * 12.0));
    a += ring(r, 0.95, 0.03);
  } else {                    // SCORCH: burned ground with embers (normal-blend use)
    float n = fbm2(p * 4.0 + uSeed);
    a = smoothstep(1.0, 0.3, r + (n - 0.5) * 0.5);
    float glow = smoothstep(0.6, 0.85, fbm2(p * 7.0 + uSeed + 2.0)) * (1.0 - uProgress);
    col = mix(uColB, uColA, glow);
    a = max(a * 0.85, glow);
  }
  a *= uOpacity * uIntensity;
  if (a < 0.002) discard;
  gl_FragColor = vec4(col * (1.0 + 0.6 * uIntensity), clamp(a, 0.0, 1.0));
}`;

export function decalMaterial({ style = 0, colA = 0xffffff, colB = 0x8888ff, blending = THREE.AdditiveBlending } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uStyle: { value: style }, uTime: { value: 0 }, uProgress: { value: 0 }, uOpacity: { value: 1 }, uRot: { value: 0 },
      uCount: { value: 12 }, uSides: { value: 6 }, uSeed: { value: Math.random() * 10 }, uIntensity: { value: 1 }, uRadius: { value: 1 },
      uDetail: { value: 0 }, uInner: { value: 0.2 }, uWidth: { value: 0.05 },
      uColA: { value: new THREE.Color(colA) }, uColB: { value: new THREE.Color(colB) },
    },
    vertexShader: DECAL_VERT, fragmentShader: DECAL_FRAG,
    transparent: true, depthWrite: false, blending, side: THREE.DoubleSide,
  });
}

// Energy volume: fresnel rim + scrolling fbm + dissolve + vertex displacement.
// Used for cores, barriers, auras, cloud puffs and clone bodies.
const ENERGY_VERT = /* glsl */ `
${NOISE}
uniform float uTime, uDisplace, uNoiseScale;
varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
void main(){
  vec3 p = position;
  float n = vnoise3(p * uNoiseScale + vec3(0.0, uTime * 1.3, uTime * 0.7));
  p += normal * (n - 0.5) * uDisplace;
  vec3 nn = normal;
  vec4 lp = vec4(p, 1.0);
  #ifdef USE_INSTANCING
  lp = instanceMatrix * lp;
  nn = mat3(instanceMatrix) * nn;
  #endif
  vec4 wp = modelMatrix * lp;
  vP = p;
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * nn);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const ENERGY_FRAG = /* glsl */ `
${COMMON}
${NOISE}
uniform float uTime, uOpacity, uFresnel, uNoiseScale, uDissolve, uFlow, uCore, uBands;
uniform vec3 uColA, uColB, uEdge;
varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
void main(){
  float f = 1.0 - abs(dot(normalize(vN), vV));
  float rim = pow(f, uFresnel);
  float n = fbm3(vP * uNoiseScale + vec3(0.0, -uTime * uFlow, uTime * 0.3));
  float bands = uBands > 0.0 ? 0.5 + 0.5 * sin(vP.y * uBands - uTime * 4.0 + n * 4.0) : 1.0;
  vec3 col = mix(uColB, uColA, rim + n * 0.4);
  float a = rim * (0.6 + 0.8 * n) * bands + uCore * (1.0 - f) * n;
  // dissolve: burn away with a hot edge
  float d = n + (1.0 - vUv.y) * 0.05;
  if (uDissolve > 0.0) {
    if (d < uDissolve) discard;
    float e = smoothstep(uDissolve + 0.08, uDissolve, d);
    col = mix(col, uEdge, e);
    a += e * 1.5;
  }
  a *= uOpacity;
  if (a < 0.003) discard;
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
}`;

export function energyMaterial({ colA = 0xffffff, colB = 0x4466ff, edge = 0xffffff, fresnel = 2.0, noiseScale = 2.0, displace = 0.0,
  flow = 1.0, core = 0.0, bands = 0.0, opacity = 1, blending = THREE.AdditiveBlending, side = THREE.FrontSide, depthTest = true } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: opacity }, uFresnel: { value: fresnel }, uNoiseScale: { value: noiseScale },
      uDisplace: { value: displace }, uDissolve: { value: 0 }, uFlow: { value: flow }, uCore: { value: core }, uBands: { value: bands },
      uColA: { value: new THREE.Color(colA) }, uColB: { value: new THREE.Color(colB) }, uEdge: { value: new THREE.Color(edge) },
    },
    vertexShader: ENERGY_VERT, fragmentShader: ENERGY_FRAG,
    transparent: true, depthWrite: false, blending, side, depthTest,
  });
}

// Beam: cylinder or cone. Bright core where the surface faces the camera,
// scrolling plasma along its length (uv.y), tapered ends.
const BEAM_FRAG = /* glsl */ `
${COMMON}
${NOISE}
uniform float uTime, uOpacity, uScroll, uFreq, uTaper;
uniform vec3 uColA, uColB;
varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
void main(){
  float facing = abs(dot(normalize(vN), vV));
  float core = pow(facing, 6.0);
  float glow = pow(facing, 1.5);
  float n = fbm2(vec2(vUv.x * 4.0, vUv.y * uFreq - uTime * uScroll));
  float streaks = smoothstep(0.45, 0.9, vnoise2(vec2(vUv.x * 12.0, vUv.y * uFreq * 2.0 - uTime * uScroll * 1.6)));
  float ends = smoothstep(0.0, uTaper, vUv.y) * smoothstep(1.0, 1.0 - uTaper, vUv.y);
  vec3 col = mix(uColB, uColA, core + streaks * 0.5);
  float a = (glow * (0.4 + 0.8 * n) + core * 1.5 + streaks * 0.4 * glow) * ends * uOpacity;
  if (a < 0.003) discard;
  gl_FragColor = vec4(col + vec3(core * 0.6), clamp(a, 0.0, 1.0));
}`;

export function beamMaterial({ colA = 0xffffff, colB = 0x22aaff, scroll = 4, freq = 6, taper = 0.06, opacity = 1 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: opacity }, uScroll: { value: scroll }, uFreq: { value: freq }, uTaper: { value: taper },
      uColA: { value: new THREE.Color(colA) }, uColB: { value: new THREE.Color(colB) },
      uDisplace: { value: 0 }, uNoiseScale: { value: 1 },
    },
    vertexShader: ENERGY_VERT, fragmentShader: BEAM_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

// Fire surface for creature meshes (phoenix / dragon). Supports skinning,
// upward licking flames, fresnel-bright edges and a dissolve into embers.
export function fireMaterial({ colA = 0xfff1b0, colB = 0xff5a10, colC = 0x8a1000, opacity = 1, scale = 2.0 } = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: opacity }, uDissolve: { value: 0 }, uScale: { value: scale }, uHeat: { value: 1 },
      uColA: { value: new THREE.Color(colA) }, uColB: { value: new THREE.Color(colB) }, uColC: { value: new THREE.Color(colC) },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      ${NOISE}
      uniform float uTime, uScale;
      varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
      void main(){
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <beginnormal_vertex>
        #include <skinning_vertex>
        #include <skinnormal_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        float lick = vnoise3(wp.xyz * uScale * 1.5 + vec3(0.0, -uTime * 3.0, 0.0));
        wp.y += lick * 0.06 * uScale;
        vP = position * uScale;
        vUv = uv;
        vN = normalize(mat3(modelMatrix) * objectNormal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${NOISE}
      uniform float uTime, uOpacity, uDissolve, uHeat;
      uniform vec3 uColA, uColB, uColC;
      varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
      void main(){
        float f = 1.0 - abs(dot(normalize(vN), vV));
        float n = fbm3(vP * 1.3 + vec3(0.0, -uTime * 2.5, uTime * 0.4));
        float flame = smoothstep(0.25, 0.85, n + f * 0.5);
        vec3 col = mix(uColC, uColB, flame);
        col = mix(col, uColA, smoothstep(0.6, 1.0, n + f * 0.6) * uHeat);
        float a = (0.35 + 0.9 * f + 0.6 * flame) * uOpacity;
        if (uDissolve > 0.0) {
          float d = n;
          if (d < uDissolve) discard;
          float e = smoothstep(uDissolve + 0.1, uDissolve, d);
          col = mix(col, vec3(1.0, 0.9, 0.6), e);
          a += e;
        }
        if (a < 0.003) discard;
        gl_FragColor = vec4(col * (1.2 + uHeat * 0.6), clamp(a, 0.0, 1.0));
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  return m;
}

// Lava rock for meteors: dark crust with glowing cracks, heated leading face.
export function lavaRockMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uHeat: { value: 1 }, uDir: { value: new THREE.Vector3(0, -1, 0) } },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${NOISE}
      uniform float uTime, uHeat; uniform vec3 uDir;
      varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){
        float v = voronoiEdge(vP.xy * 2.5 + vP.z * 1.7);
        float cracks = smoothstep(0.08, 0.0, v);
        float n = fbm3(vP * 3.0 + uTime * 0.5);
        float lead = sat(dot(normalize(vN), normalize(uDir)));
        vec3 crust = vec3(0.09, 0.05, 0.04) * (0.6 + 0.6 * n);
        vec3 hot = mix(vec3(1.0, 0.25, 0.02), vec3(1.0, 0.85, 0.4), n);
        vec3 col = mix(crust, hot * 2.5, cracks * uHeat + pow(lead, 3.0) * uHeat * 0.8);
        float light = 0.35 + 0.65 * sat(dot(normalize(vN), normalize(vec3(0.3, 1.0, 0.2))));
        gl_FragColor = vec4(col * (cracks > 0.5 ? 1.0 : light), 1.0);
      }`,
  });
}

// Accretion disk: swirling hot plasma, Doppler-ish brightening on one side.
export function accretionMaterial({ colA = 0xffd8ff, colB = 0x9b4dff, colC = 0x200040 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uSpin: { value: 1.6 },
      uColA: { value: new THREE.Color(colA) }, uColB: { value: new THREE.Color(colB) }, uColC: { value: new THREE.Color(colC) } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${NOISE}
      uniform float uTime, uOpacity, uSpin; uniform vec3 uColA, uColB, uColC;
      varying vec2 vUv; varying vec3 vP;
      void main(){
        float rr = vUv.y;            // 0 inner edge .. 1 outer edge (from Blender UVs)
        float ang = vUv.x * TAU;
        float swirl = ang + uTime * uSpin * (1.6 - rr) + rr * 5.0;
        float n = fbm2(vec2(swirl * 1.5, rr * 6.0 - uTime * 0.5));
        float streak = pow(0.5 + 0.5 * sin(swirl * 9.0 + n * 6.0), 4.0);
        float heat = pow(1.0 - rr, 1.6);
        float doppler = 0.6 + 0.6 * cos(ang - 0.8);
        vec3 col = mix(uColC, uColB, n + heat * 0.5);
        col = mix(col, uColA, heat * (0.6 + 0.4 * streak));
        float a = (0.25 + 0.8 * n + 0.6 * streak * heat) * smoothstep(1.0, 0.7, rr) * smoothstep(0.0, 0.05, rr) * doppler * uOpacity;
        gl_FragColor = vec4(col * (1.0 + heat * 2.0), clamp(a, 0.0, 1.0));
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

// Solid emissive glow with a scanning shimmer, for Blender rings/sigils/blades.
export function glowMaterial({ color = 0xffffff, color2 = null, opacity = 1, shimmer = 1.0, side = THREE.DoubleSide, blending = THREE.AdditiveBlending } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: opacity }, uShimmer: { value: shimmer },
      uColA: { value: new THREE.Color(color) }, uColB: { value: new THREE.Color(color2 ?? color) }, uDissolve: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        vP = position; vec4 lp = vec4(position, 1.0); vec3 nn = normal;
        #ifdef USE_INSTANCING
        lp = instanceMatrix * lp; nn = mat3(instanceMatrix) * nn;
        #endif
        vec4 w = modelMatrix * lp; vN = normalize(mat3(modelMatrix) * nn); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${NOISE}
      uniform float uTime, uOpacity, uShimmer, uDissolve; uniform vec3 uColA, uColB;
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        float n = vnoise3(vP * 3.0 + uTime);
        if (uDissolve > 0.0 && n < uDissolve) discard;
        float scan = 0.5 + 0.5 * sin(length(vP.xz) * 6.0 - uTime * 5.0 + vP.y * 3.0);
        float f = 1.0 - abs(dot(normalize(vN), vV));
        vec3 col = mix(uColA, uColB, scan * uShimmer);
        float a = (0.7 + 0.3 * scan * uShimmer + f * 0.5) * uOpacity;
        gl_FragColor = vec4(col * 1.6, clamp(a, 0.0, 1.0));
      }`,
    transparent: true, depthWrite: false, blending, side,
  });
}

// Black disc (normal blending) for voids and event horizons seen from above.
export function voidMaterial({ opacity = 1, edge = 0x7a3cff } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: opacity }, uEdge: { value: new THREE.Color(edge) } },
    vertexShader: DECAL_VERT,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${NOISE}
      uniform float uTime, uOpacity; uniform vec3 uEdge; varying vec2 vUv;
      void main(){
        float r = length(vUv);
        float ang = atan(vUv.y, vUv.x);
        float n = fbm2(vec2(ang * 2.0 + uTime * 1.5, r * 3.0 - uTime));
        float edge = 0.78 + (n - 0.5) * 0.25;
        float a = smoothstep(edge + 0.05, edge - 0.1, r);
        vec3 col = mix(vec3(0.0), uEdge * 0.4, smoothstep(edge - 0.25, edge, r));
        if (a * uOpacity < 0.01) discard;
        gl_FragColor = vec4(col, a * uOpacity);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

// Camera-facing ribbon for lightning, trails and arcs. uv.x across, uv.y along.
export function ribbonMaterial({ colA = 0xffffff, colB = 0x66aaff, opacity = 1, core = 0.18, flicker = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: opacity }, uCore: { value: core }, uFlicker: { value: flicker },
      uColA: { value: new THREE.Color(colA) }, uColB: { value: new THREE.Color(colB) } },
    vertexShader: /* glsl */ `attribute float aAlpha; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${NOISE}
      uniform float uTime, uOpacity, uCore, uFlicker; uniform vec3 uColA, uColB;
      varying vec2 vUv; varying float vA;
      void main(){
        float x = abs(vUv.x * 2.0 - 1.0);
        float core = smoothstep(uCore, 0.0, x);
        float glow = pow(1.0 - x, 2.2);
        float fl = 1.0 - uFlicker * vnoise2(vec2(uTime * 40.0, vUv.y * 3.0));
        vec3 col = mix(uColB, uColA, core);
        float a = (glow * 0.7 + core) * vA * uOpacity * fl;
        if (a < 0.003) discard;
        gl_FragColor = vec4(col * (1.0 + core), clamp(a, 0.0, 1.0));
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
