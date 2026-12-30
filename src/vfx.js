// Pooled, zero-allocation visual effects.
// Pickup burst uses a short 5-beat shape: implosion dip (anticipation), then a fast
// expanding ring + halo + sparks + one pooled flash light, then a soft fade.
// All motion is a pure function of effect age, so pause and reset cannot drift.

import * as THREE from 'three';
import { heightAt } from './world.js';

let sharedGlow = null;

export function makeGlowTexture() {
  if (sharedGlow) return sharedGlow;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,238,180,0.85)');
  grad.addColorStop(0.55, 'rgba(255,196,96,0.28)');
  grad.addColorStop(1.0, 'rgba(255,170,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedGlow = tex;
  return tex;
}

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
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const PICKUP_VFX = {
  count: 14, delay: 0.055, speed: 4.4, up: 4.4, sparkLife: 0.62, size: 1, grav: 13,
  ring: true, ringLife: 0.5, ringScale: 4.4,
  halo: true, haloLife: 0.42, haloSize: 3.2,
  light: 24,
};

export const HIT_VFX = {
  count: 8, delay: 0, speed: 3.6, up: 2.8, sparkLife: 0.32, size: 0.8, grav: 10,
  ring: true, ringLife: 0.26, ringScale: 2.2,
  halo: true, haloLife: 0.16, haloSize: 1.8,
  light: 14,
};

export const DUST_VFX = {
  count: 6, delay: 0, speed: 2.1, up: 1.3, sparkLife: 0.36, size: 0.7, grav: 6,
  ring: true, ringLife: 0.34, ringScale: 2.0,
  halo: true, haloLife: 0.2, haloSize: 1.5,
  light: 0,
};

export function createVfx(scene, { reducedMotion = false } = {}) {
  const glowTex = makeGlowTexture();

  // ---- pooled sparks: one InstancedMesh, pre-allocated ----
  const MAX_SPARKS = 24;
  const sparks = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.085, 0),
    new THREE.MeshBasicMaterial({
      color: 0xfff2a8, blending: THREE.AdditiveBlending, transparent: true,
      depthWrite: false, toneMapped: false,
    }),
    MAX_SPARKS,
  );
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparks.frustumCulled = false;
  sparks.renderOrder = 2;
  sparks.castShadow = false;

  const dummy = new THREE.Object3D();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX_SPARKS; i++) sparks.setMatrixAt(i, zero);
  scene.add(sparks);

  const sparkState = Array.from({ length: MAX_SPARKS }, () => ({
    active: false, age: 0, delay: 0, life: 0,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grav: 13,
  }));
  let sparkCursor = 0;

  // ---- ambient motes: soft glowing specks that drift over the field ----
  const MOTES = 120;
  const moteGeo = new THREE.BufferGeometry();
  {
    let s = 9137;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s & 0x7fffffff) / 2147483647; };
    const p = new Float32Array(MOTES * 3), c = new Float32Array(MOTES * 3), ph = new Float32Array(MOTES);
    for (let i = 0; i < MOTES; i++) {
      const a = rnd() * Math.PI * 2, r = 3 + Math.sqrt(rnd()) * 42;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      p[i * 3] = x; p[i * 3 + 1] = heightAt(x, z) + 0.5 + rnd() * 2.8; p[i * 3 + 2] = z;
      const warm = rnd() < 0.75;
      c[i * 3] = warm ? 1.0 : 0.62; c[i * 3 + 1] = warm ? 0.86 : 0.84; c[i * 3 + 2] = warm ? 0.5 : 1.0;
      ph[i] = rnd() * 6.283;
    }
    moteGeo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    moteGeo.setAttribute('aCol', new THREE.BufferAttribute(c, 3));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  }
  const moteMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: { value: 0 }, uDrift: { value: reducedMotion ? 0.25 : 1 } },
    vertexShader: /* glsl */`
      attribute vec3 aCol; attribute float aPhase; uniform float uTime, uDrift; varying vec3 vCol; varying float vTw;
      void main(){
        vec3 p = position + uDrift*vec3(sin(uTime*.45 + aPhase)*1.5, sin(uTime*.9 + aPhase*2.3)*.5, cos(uTime*.37 + aPhase*1.7)*1.5);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = .5 + .5*sin(uTime*2.1 + aPhase*6.0);
        vTw = tw; vCol = aCol;
        gl_PointSize = (0.05 + 0.08*tw) * 700.0 / max(1.0, -mv.z);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol; varying float vTw;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .04, d); a *= a;
        gl_FragColor = vec4(vCol * (0.45 + 0.55*vTw), a * 0.8);
      }`,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 1;
  scene.add(motes);

  // ---- pooled ground rings ----
  const RING_COUNT = 2;
  const ringGeo = new THREE.TorusGeometry(1, 0.05, 8, 44);
  const rings = [];
  for (let i = 0; i < RING_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffdc7a, blending: THREE.AdditiveBlending, transparent: true,
      depthWrite: false, toneMapped: false, opacity: 0,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.visible = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    rings.push({ active: false, age: 0, delay: 0, life: 0.5, scale: 4, x: 0, z: 0, mesh });
  }
  let ringCursor = 0;

  // ---- pooled halo sprites (billboards) ----
  const HALO_COUNT = 3;
  const halos = [];
  for (let i = 0; i < HALO_COUNT; i++) {
    const mat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xffd27a, blending: THREE.AdditiveBlending,
      transparent: true, depthWrite: false, toneMapped: false, opacity: 0,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    sprite.renderOrder = 1;
    scene.add(sprite);
    halos.push({ active: false, age: 0, delay: 0, life: 0.45, size: 3, x: 0, y: 1, z: 0, sprite });
  }
  let haloCursor = 0;

  // ---- pooled sword arcs: a flat glowing arc that flashes along the swing ----
  // The arc shapes lie in the XZ plane, centered on +Z in local space (see slash()).
  const arcSlashGeo = new THREE.RingGeometry(0.45, 1.85, 20, 1, Math.PI / 2 - 1.2, 2.4).rotateX(-Math.PI / 2);
  const arcBigGeo = new THREE.RingGeometry(0.45, 2.1, 22, 1, Math.PI / 2 - 1.55, 3.1).rotateX(-Math.PI / 2);
  const arcRingGeo = new THREE.RingGeometry(1.25, 2.65, 40, 1).rotateX(-Math.PI / 2);
  const ARC_COUNT = 3;
  const arcs = [];
  for (let i = 0; i < ARC_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfff1c4, blending: THREE.AdditiveBlending, transparent: true,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, opacity: 0,
    });
    const mesh = new THREE.Mesh(arcSlashGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    arcs.push({ active: false, age: 0, life: 0.2, mesh, x: 0, y: 1.05, z: 0, yaw: 0, spin: 0 });
  }
  let arcCursor = 0;

  // pos: world point, facing: same angle as the player's facing, opts: { ring, big, spin, life, color, y }
  function slash(pos, facing, opts = {}) {
    const a = arcs[arcCursor];
    arcCursor = (arcCursor + 1) % ARC_COUNT;
    a.active = true;
    a.age = 0;
    a.life = opts.life ?? 0.2;
    a.x = pos.x; a.y = (opts.y ?? 1.05) + pos.y; a.z = pos.z; // pos.y is the runner's ground height
    a.yaw = facing + Math.PI + (opts.turn ?? 0);
    a.spin = opts.spin ?? 0;
    a.mesh.geometry = opts.ring ? arcRingGeo : opts.big ? arcBigGeo : arcSlashGeo;
    a.mesh.material.color.setHex(opts.color ?? 0xfff1c4);
    a.mesh.visible = false;
    // Each swing arc emits a short light in its own colour.
    if (opts.light !== 0) emitFlash(a.x, a.y + 0.2, a.z, opts.color ?? 0xfff1c4, opts.light ?? 16, 0, 0.35, 9);
  }

  // ---- pooled flash lights (3), so a slash, a hit burst and a pickup can glow together ----
  const flashes = [];
  for (let i = 0; i < 3; i++) {
    const light = new THREE.PointLight(0xffd88a, 0, 11, 2);
    scene.add(light);
    flashes.push({ light, active: false, age: 0, delay: 0, life: 0.6, peak: 0 });
  }
  // Take the flash that is closest to finishing, then set it off.
  function emitFlash(x, y, z, color, peak, delay, life = 0.6, distance = 11) {
    let f = flashes[0], best = Infinity;
    for (const q of flashes) {
      const rem = q.active ? q.peak * Math.max(0, 1 - q.age / Math.max(0.01, q.life)) : -1;
      if (rem < best) { best = rem; f = q; }
    }
    f.active = true; f.age = 0; f.delay = delay; f.life = life; f.peak = peak;
    f.light.color.setHex(color);
    f.light.distance = distance;
    f.light.position.set(x, y, z);
    f.light.intensity = 0;
    return f;
  }

  let seedCounter = 1;

  function burst(pos, opts = {}) {
    const count = opts.count ?? PICKUP_VFX.count;
    const delay = opts.delay ?? PICKUP_VFX.delay;
    const life = opts.sparkLife ?? PICKUP_VFX.sparkLife;
    const speed = opts.speed ?? PICKUP_VFX.speed;
    const up = opts.up ?? PICKUP_VFX.up;
    const size = opts.size ?? PICKUP_VFX.size;
    const grav = opts.grav ?? PICKUP_VFX.grav;
    const rnd = mulberry32((0x9e3779b9 ^ (seedCounter++ * 2654435761)) | 0);

    for (let i = 0; i < count; i++) {
      const s = sparkState[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + rnd() * 0.7;
      const sp = speed * (0.45 + rnd() * 0.75);
      s.active = true;
      s.age = 0;
      s.delay = delay;
      s.life = life * (0.7 + rnd() * 0.5);
      s.x = pos.x; s.y = pos.y; s.z = pos.z;
      s.vx = Math.cos(ang) * sp;
      s.vz = Math.sin(ang) * sp;
      s.vy = up * (0.5 + rnd() * 0.8);
      s.size = size * (0.7 + rnd() * 0.6);
      s.grav = grav;
    }

    if (opts.ring ?? PICKUP_VFX.ring) {
      const r = rings[ringCursor];
      ringCursor = (ringCursor + 1) % RING_COUNT;
      r.active = true;
      r.age = 0;
      r.delay = delay;
      r.life = opts.ringLife ?? PICKUP_VFX.ringLife;
      r.scale = opts.ringScale ?? PICKUP_VFX.ringScale;
      r.x = pos.x;
      r.z = pos.z;
      r.mesh.visible = false;
    }

    if (opts.halo ?? PICKUP_VFX.halo) {
      const h = halos[haloCursor];
      haloCursor = (haloCursor + 1) % HALO_COUNT;
      h.active = true;
      h.age = 0;
      h.delay = delay;
      h.life = opts.haloLife ?? PICKUP_VFX.haloLife;
      h.size = opts.haloSize ?? PICKUP_VFX.haloSize;
      h.x = pos.x; h.y = pos.y; h.z = pos.z;
      h.sprite.visible = false;
    }

    const light = opts.light ?? PICKUP_VFX.light;
    if (light > 0) emitFlash(pos.x, pos.y + 0.3, pos.z, opts.lightColor ?? 0xffd88a, light, delay);
  }

  function update(dt) {
    moteMat.uniforms.uTime.value += dt;
    // Sparks: analytic projectile path, floor clamp, shrink to zero.
    let anySpark = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparkState[i];
      if (!s.active) continue;
      s.age += dt;
      const t = s.age - s.delay;
      if (t >= s.life) {
        s.active = false;
        sparks.setMatrixAt(i, zero);
        anySpark = true;
        continue;
      }
      anySpark = true;
      if (t < 0) {
        const u = clamp01(s.age / Math.max(s.delay, 1e-4));
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(s.size * (0.15 + 0.55 * u));
      } else {
        const px = s.x + s.vx * t;
        const pz = s.z + s.vz * t;
        const py = Math.max(heightAt(px, pz) + 0.07, s.y + s.vy * t + 0.5 * s.grav * t * t);
        dummy.position.set(px, py, pz);
        dummy.rotation.set(t * 5, t * 7, 0);
        dummy.scale.setScalar(s.size * Math.pow(Math.max(0, 1 - t / s.life), 0.7));
      }
      dummy.updateMatrix();
      sparks.setMatrixAt(i, dummy.matrix);
    }
    if (anySpark) sparks.instanceMatrix.needsUpdate = true;

    // Expanding ground rings.
    for (const r of rings) {
      if (!r.active) continue;
      r.age += dt;
      const t = r.age - r.delay;
      if (t >= r.life) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      if (t < 0) {
        r.mesh.visible = false;
        continue;
      }
      const u = t / r.life;
      r.mesh.visible = true;
      r.mesh.position.set(r.x, heightAt(r.x, r.z) + 0.07, r.z);
      r.mesh.scale.setScalar(0.35 + easeOutCubic(u) * r.scale);
      r.mesh.material.opacity = Math.pow(1 - u, 1.4) * (reducedMotion ? 0.3 : 0.85);
    }

    // Halo: pulls inward during the short anticipation, then blooms and fades.
    for (const h of halos) {
      if (!h.active) continue;
      h.age += dt;
      const t = h.age - h.delay;
      if (t >= h.life) {
        h.active = false;
        h.sprite.visible = false;
        continue;
      }
      h.sprite.visible = true;
      if (t < 0) {
        const u = clamp01(h.age / Math.max(h.delay, 1e-4));
        h.sprite.position.set(h.x, h.y, h.z);
        h.sprite.scale.setScalar(h.size * (0.62 - 0.34 * u));
        h.sprite.material.opacity = 0.45 + 0.5 * u;
      } else {
        const u = t / h.life;
        h.sprite.position.set(h.x, h.y + u * 0.25, h.z);
        h.sprite.scale.setScalar(h.size * (0.26 + easeOutCubic(u) * 0.95));
        h.sprite.material.opacity = Math.pow(1 - u, 1.6) * (reducedMotion ? 0.35 : 1);
      }
    }

    // Sword arcs: flash in at once, drift along the swing and fade out.
    for (const a of arcs) {
      if (!a.active) continue;
      a.age += dt;
      const u = a.age / a.life;
      if (u >= 1) {
        a.active = false;
        a.mesh.visible = false;
        continue;
      }
      const e = easeOutCubic(u);
      a.mesh.visible = true;
      a.mesh.position.set(a.x, a.y, a.z);
      a.mesh.rotation.y = a.yaw + a.spin * (e - 0.5);
      a.mesh.scale.setScalar(0.72 + 0.34 * e);
      a.mesh.material.opacity = Math.sin(Math.min(1, u * 1.1) * Math.PI) * (reducedMotion ? 0.35 : 0.85);
    }

    // Flash lights: quick ramp to peak, exponential decay to zero.
    for (const f of flashes) {
      if (!f.active) continue;
      f.age += dt;
      const t = f.age - f.delay;
      if (t < 0) {
        f.light.intensity = f.peak * 0.6 * clamp01(f.age / Math.max(f.delay, 1e-4));
      } else {
        f.light.intensity = f.peak * Math.exp(-t * 11);
        if (t > f.life) {
          f.active = false;
          f.light.intensity = 0;
        }
      }
    }
  }

  function clear() {
    for (let i = 0; i < MAX_SPARKS; i++) {
      sparkState[i].active = false;
      sparks.setMatrixAt(i, zero);
    }
    sparks.instanceMatrix.needsUpdate = true;
    for (const r of rings) { r.active = false; r.mesh.visible = false; }
    for (const h of halos) { h.active = false; h.sprite.visible = false; }
    for (const a of arcs) { a.active = false; a.mesh.visible = false; }
    for (const f of flashes) { f.active = false; f.light.intensity = 0; }
  }

  return { burst, slash, update, clear, sparks };
}
