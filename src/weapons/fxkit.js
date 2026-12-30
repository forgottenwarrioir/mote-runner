// Building blocks for weapon effects, on top of the game's own VFX system (src/abilities/vfx).
// Every weapon combines these with its own shapes, colours, motion and timing.
import * as THREE from 'three';
import { C, rand, Shape, DecalStyle, DistortKind, glowMaterial, energyMaterial, fireMaterial, voidMaterial, V, TAU, ease, randDir, discPoint, ringPoint, inwardStream } from '../abilities/vfx/abilities/_kit.js';
export { THREE, C, rand, Shape, DecalStyle, DistortKind, glowMaterial, energyMaterial, fireMaterial, voidMaterial, V, TAU, ease, randDir, discPoint, ringPoint, inwardStream };

export const UP = new THREE.Vector3(0, 1, 0);
export const yawQ = (dir) => new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(dir.x, dir.z));
export const aimQ = (dir, axis = UP) => new THREE.Quaternion().setFromUnitVectors(axis, dir.clone().normalize());
export const turn = (dir, a) => { const c = Math.cos(a), s = Math.sin(a); return V(dir.x * c + dir.z * s, 0, dir.z * c - dir.x * s); };

// ---- crescent slash: a swept arc built in the vertex shader
export const Slash = Object.freeze({ ENERGY: 0, FIRE: 1, CRYSTAL: 2, SHADOW: 3, SUN: 4 });
const arcGeo = new THREE.PlaneGeometry(1, 1, 48, 5);
const slashMat = () => new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uHead: { value: 0 }, uLen: { value: 1 }, uArc: { value: 2 }, uR: { value: 2 }, uW: { value: 1 }, uSign: { value: 1 }, uBend: { value: 0 }, uMode: { value: 0 }, uSeed: { value: 0 },
    uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() } },
  vertexShader: `uniform float uArc,uR,uW,uSign,uBend; varying vec2 vUv;
    void main(){ vUv=uv; float a=(uv.x-0.5)*uArc*uSign; float w=uW*pow(max(sin(3.14159*clamp(uv.x,0.001,0.999)),0.0),0.7);
      float r=uR-w*(1.0-uv.y); vec3 p=vec3(sin(a)*r, uBend*cos(a*1.4)*(1.0-uv.y), cos(a)*r); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
  fragmentShader: `uniform float uTime,uOpacity,uHead,uLen,uMode,uSeed; uniform vec3 uA,uB,uC; varying vec2 vUv;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} 
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ float u=vUv.x,v=vUv.y; if(u>uHead) discard; float age=clamp((uHead-u)/uLen,0.0,1.0); float a=pow(1.0-age,1.4);
      float body=pow(v,1.8), edge=smoothstep(0.78,0.95,v)*smoothstep(1.0,0.97,v), k=1.0; vec3 col=mix(uC,uB,v);
      if(uMode<0.5){ k=0.55+0.7*n(vec2(u*26.0-uTime*3.0,v*3.0+uSeed)); }
      else if(uMode<1.5){ float f=n(vec2(u*12.0+uSeed,v*4.0-uTime*7.0))*0.6+n(vec2(u*28.0,v*9.0-uTime*11.0))*0.4; k=smoothstep(0.25+age*0.4,0.7,f+v*0.35)*1.5; col=mix(col,uA,smoothstep(0.65,1.0,f+v*0.3)); }
      else if(uMode<2.5){ vec2 c=vec2(u*16.0+v*3.0,v*3.0); float f=h(floor(c)+uSeed); k=0.35+1.1*f; col=mix(uB,uC,f); edge+=0.6*step(0.94,fract(c.x))*v; }
      else if(uMode<3.5){ float f=n(vec2(u*9.0+uSeed,v*5.0+uTime)); k=smoothstep(0.3,0.75,f+0.25*v); col=mix(uC*0.4,uB,f); }
      else { k=0.45+0.8*pow(abs(sin(u*46.0+uSeed)),4.0)*v+0.3*v; }
      float al=(body*k*0.9+edge*1.4)*a*uOpacity; if(al<0.004) discard; gl_FragColor=vec4(mix(col,uA,clamp(edge,0.0,1.0))*1.5,clamp(al,0.0,1.0)); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});
const slashPool = [];
/** o: {pos, yaw, r, arc, w, sign, tilt, bend, mode, cols:[hot, mid, deep], life, move:Vector3 per s, grow, blend} */
export function slash(fx, o) {
  const m = slashPool.pop() || new THREE.Mesh(arcGeo, slashMat());
  m.frustumCulled = false; m.renderOrder = 12;
  const u = m.material.uniforms, life = o.life ?? 0.3, start = o.pos.clone();
  u.uArc.value = o.arc ?? 2.4; u.uR.value = o.r ?? 2.6; u.uW.value = o.w ?? 1; u.uSign.value = -(o.sign ?? 1); // sign 1 = from the weapon side across the body u.uBend.value = o.bend ?? 0; u.uMode.value = o.mode ?? 0; u.uSeed.value = Math.random() * 20; u.uLen.value = o.len ?? 1;
  u.uA.value.set(o.cols[0]); u.uB.value.set(o.cols[1]); u.uC.value.set(o.cols[2] ?? o.cols[1]);
  m.material.blending = o.blend ?? THREE.AdditiveBlending;
  m.rotation.set(o.pitch ?? 0, o.yaw ?? 0, o.tilt ?? 0, 'YXZ');
  // Every slash flashes a light in its own colour so it brightens the ground and enemies.
  if (fx.light) fx.light({ pos: start.clone().add(V(0, 0.9, 0)), color: o.cols[0], intensity: 22 * (o.w ?? 1), distance: 10, life: Math.min(0.35, life), attack: 0.01 });
  return fx.object(m, [m.material], { pos: start, scale: 1, life, fadeIn: 0, fadeOut: life * 0.55, onEnd: () => { if (slashPool.length < 24) slashPool.push(m); },
    update: (k) => { u.uHead.value = Math.min(1.001, ease.out(Math.min(1, k / (o.sweep ?? 0.45)))); if (o.move) m.position.copy(start).addScaledVector(o.move, k * life); m.scale.setScalar(1 + (o.grow ?? 0.08) * k); } });
}

// ---- solid pieces: crystals, rocks, blades ... instanced so a whole eruption is one draw call
export const GEO = {
  crystal: new THREE.CylinderGeometry(0.0, 0.5, 1, 6, 1).translate(0, 0.5, 0),
  prism: (() => { const a = new THREE.CylinderGeometry(0.42, 0.5, 0.68, 6, 1).translate(0, 0.34, 0).toNonIndexed(), b = new THREE.CylinderGeometry(0, 0.42, 0.32, 6, 1).translate(0, 0.84, 0).toNonIndexed(); const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array([...a.attributes[k].array, ...b.attributes[k].array]), a.attributes[k].itemSize)); return g; })(),
  rock: (() => { const g = new THREE.DodecahedronGeometry(0.5, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.3 * Math.abs(Math.sin(p.getX(i) * 9 + p.getY(i) * 7 + p.getZ(i) * 11)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; })(),
  slab: new THREE.BoxGeometry(1, 1, 0.35).translate(0, 0.5, 0),
  shard: new THREE.OctahedronGeometry(0.5, 0).scale(0.45, 1.4, 0.3),
  page: new THREE.PlaneGeometry(0.8, 1.1, 4, 1),
  cube: new THREE.BoxGeometry(1, 1, 1),
};
const solids = new Map();
/** Shared lit material. */
export function solid(color, { emissive = 0, glow = 1, metal = 0.1, rough = 0.4, opacity = 1, flat = true, side = THREE.FrontSide } = {}) {
  const key = [color, emissive, glow, metal, rough, opacity, flat, side].join();
  if (!solids.has(key)) solids.set(key, new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: glow, metalness: metal, roughness: rough, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, flatShading: flat, side }));
  return solids.get(key);
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function instanced(fx, geo, mat, n, life, step) {
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false; mesh.renderOrder = 7;
  step(mesh, 0, 0); mesh.instanceMatrix.needsUpdate = true;
  return fx.object(mesh, [], { life, update: (k, dt, it) => { step(mesh, it.t, dt); mesh.instanceMatrix.needsUpdate = true; }, onEnd: () => mesh.dispose() });
}
/** Pieces that burst out of the ground and sink back. list: [{pos, h, r, lean:Vector3, delay}] */
export function spikes(fx, list, { geo = GEO.crystal, mat, life = 1.6, rise = 0.16, sink = 0.35, over = true } = {}) {
  if (!list.length) return null;
  const qs = list.map((s) => aimQ(V(s.lean?.x || 0, 1, s.lean?.z || 0)).multiply(_q.setFromAxisAngle(UP, Math.random() * TAU)));
  const max = Math.max(...list.map((s) => s.delay || 0));
  return instanced(fx, geo, mat, list.length, life + max, (mesh, t) => list.forEach((s, i) => {
    const a = t - (s.delay || 0), up = a <= 0 ? 0 : over ? ease.outBack(Math.min(1, a / rise)) : ease.out(Math.min(1, a / rise)), dn = Math.min(1, Math.max(0, (life - a) / sink)), k = Math.max(0.0001, up * dn);
    mesh.setMatrixAt(i, _m.compose(_p.copy(s.pos), qs[i], _s.set(s.r * (0.4 + 0.6 * k), s.h * k, s.r * (0.4 + 0.6 * k))));
  }));
}
/** Ballistic chunks that land, bounce once and shrink. */
export function debris(fx, pos, n, { geo = GEO.rock, mat, speed = 6, up = 7, size = 0.25, life = 1.3, gravity = 18, spread = 0.4, ground = pos.y } = {}) {
  n = Math.max(3, fx.n(n));
  const b = Array.from({ length: n }, () => { const a = Math.random() * TAU, s = speed * rand(0.3, 1); return { p: pos.clone().add(V(Math.cos(a) * spread, 0.1, Math.sin(a) * spread)), v: V(Math.cos(a) * s, up * rand(0.5, 1.1), Math.sin(a) * s), ax: randDir(), w: rand(3, 11), s: size * rand(0.4, 1.3) }; });
  return instanced(fx, geo, mat, n, life, (mesh, t, dt) => b.forEach((o, i) => {
    o.v.y -= gravity * dt; o.p.addScaledVector(o.v, dt);
    if (o.p.y < ground + o.s * 0.3 && o.v.y < 0) { o.p.y = ground + o.s * 0.3; o.v.y *= -0.3; o.v.x *= 0.5; o.v.z *= 0.5; o.w *= 0.5; }
    mesh.setMatrixAt(i, _m.compose(o.p, _q2.setFromAxisAngle(o.ax, o.w * t), _s.setScalar(Math.max(0.0001, o.s * Math.min(1, (life - t) / 0.35)))));
  }));
}
/** Pieces circling a moving centre. at(i, n, t) -> {x,y,z,s,rx} relative to centre() */
export function swarm(fx, n, { geo, mat, life, centre, at }) {
  return instanced(fx, geo, mat, n, life, (mesh, t) => { const c = centre(); for (let i = 0; i < n; i++) { const o = at(i, n, t); _q2.setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)); mesh.setMatrixAt(i, _m.compose(_p.set(c.x + o.x, c.y + o.y, c.z + o.z), _q2, _s.setScalar(Math.max(0.0001, o.s)))); } });
}

/** A spectral copy of the equipped weapon in its current evolution. */
export function ghost(fx, w, { hand = 'R', colA = 0xffffff, colB = 0x8888ff, mat, ...opt }) {
  const geo = w.ghost(hand); if (!geo) return null;
  const m = mat || glowMaterial({ color: colA, color2: colB, opacity: opt.opacity ?? 0.8 });
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 11;
  if (opt.quat) mesh.quaternion.copy(opt.quat);
  return fx.object(mesh, [m], { ...opt, onEnd: (it) => { opt.onEnd?.(it); m.dispose(); } });
}
/** Ribbon that follows the weapon tip while it swings. */
export function tipTrail(fx, w, dur, { hand = 'R', colA, colB, width = 0.5, life = 0.2, back = 0.1 } = {}) {
  const tr = fx.trail({ target: () => w.tip(hand, 1 - back), width, life, colA, colB, minDist: 0.05, widthFn: (u) => 0.15 + 0.85 * u });
  fx.after(dur, () => tr.stop());
  return tr;
}
/** Glowing projectile body: core, ribbon and a per-frame emitter. */
export function bolt3(fx, shot, { colA, colB, size = 0.2, trail = 0.35, tlife = 0.25, geo = 'sphere', stretch = 1, core = 1, noise = 3, emit, rate = 40, spin = 0, body } = {}) {
  let acc = 0, litAcc = 0;
  const tr = trail ? fx.trail({ target: shot, width: trail, life: tlife, colA, colB }) : null;
  const q = () => aimQ(shot.vel, V(0, 0, 1));
  const b = body ? body(fx) : fx.volume({ geo, pos: shot.position, scale: stretch === 1 ? size : V(size, size, size * stretch), colA, colB, edge: colA, core, fresnel: 1.4, noiseScale: noise, flow: 2, life: 30, fadeIn: 0.03, fadeOut: 0.08 });
  fx.task((t, dt) => {
    if (b) { b.obj.position.copy(shot.position); b.obj.quaternion.copy(q()); if (spin) b.obj.rotateZ(spin * t); }
    if (emit) { acc += dt * rate * fx.particles; while (acc >= 1) { acc -= 1; emit(shot.position, t); } }
    // The flying bolt carries a light with it.
    if (fx.light) { litAcc += dt; if (litAcc > 0.07) { litAcc = 0; fx.light({ follow: shot, color: colA, intensity: 16, distance: 7, life: 0.16, attack: 0.02 }); } }
    return !shot.dead;
  }, () => { tr?.stop(); b?.kill(0.08); });
}
/** Rising motes / embers / flakes over a disc. */
export function motes(fx, c, r, n, { colA, colB, shape = Shape.GLOW, size = 0.14, up = 1.6, life = 1, turb = 0.3, y = 0.1, spin = 0, gravity = 0 } = {}) {
  fx.burst(n, () => ({ pos: discPoint(c, r, y), vel: V(rand(-0.3, 0.3), up * rand(0.5, 1.2), rand(-0.3, 0.3)), life: life * rand(0.6, 1.3), size: size * rand(0.6, 1.3), size1: size * 0.2, shape, color: C(colA), color1: C(colB), turb, spin: rand(-spin, spin), gravity, fadeIn: 0.15 }));
}
/** Outward burst. */
export function burst(fx, p, n, { colA, colB, shape = Shape.SPARK, speed = 7, size = 0.14, life = 0.5, up = 0.6, drag = 2.5, gravity = 0, stretch, spin = 0, flat = false } = {}) {
  fx.burst(n, () => { const d = randDir(); d.y = flat ? rand(0, 0.15) : Math.abs(d.y) * up + 0.1; return { pos: p, vel: d.multiplyScalar(speed * rand(0.35, 1)), drag, gravity, life: life * rand(0.6, 1.2), size: size * rand(0.7, 1.3), size1: size * 0.25, stretch: stretch ?? (shape === Shape.SPARK ? 1.2 : 0), shape, color: C(colA), color1: C(colB), spin: rand(-spin, spin) }; });
  // Bigger bursts also flash a short light in their main colour.
  if (fx.light && n >= 4) fx.light({ pos: p.clone().add(V(0, 0.6, 0)), color: colA, intensity: Math.min(45, 6 + n * 0.9), distance: Math.min(13, 5 + n * 0.25), life: 0.28, attack: 0.02 });
}
/** Column of energy that grows out of the ground. */
export function pillar(fx, pos, r, h, { colA, colB, life = 0.8, edge = colA, noise = 3, flow = 3, core = 0.4, bands = 0, rise = 0.18, taper = 0.6 } = {}) {
  if (fx.light) fx.light({ pos: pos.clone().add(V(0, h * 0.4, 0)), color: colA, intensity: 55, distance: Math.max(9, r * 6), life: Math.min(life, 0.7), attack: 0.03 });
  return fx.volume({ geo: 'cylinder', pos, scale: V(r, h, r), scaleFn: (k) => { const u = ease.out(Math.min(1, k / rise)); return V(r * (1 - taper * Math.max(0, k - 0.5) * 2), Math.max(0.01, h * u), r * (1 - taper * Math.max(0, k - 0.5) * 2)); },
    colA, colB, edge, noiseScale: noise, flow, core, bands, fresnel: 1.3, life, fadeIn: 0.04, fadeOut: life * 0.45, side: THREE.DoubleSide, maxScale: 40, dissolve: (k) => Math.max(0, k - 0.45) * 1.1 });
}
/** Large rune / magic circle on the ground. */
export const sigil = (fx, pos, r, o) => {
  if (fx.light) fx.light({ pos: pos.clone().add(V(0, 0.8, 0)), color: o.colA ?? 0xffffff, intensity: 20, distance: Math.max(7, r * 2.2), life: Math.min(o.life ?? 1.2, 1.4), attack: 0.12 });
  return fx.decal({ pos, y: 0.05, radius: r, style: DecalStyle.RUNES, fadeIn: 0.15, fadeOut: 0.4, progress: (k) => Math.min(1, k * 3), ...o });
};
