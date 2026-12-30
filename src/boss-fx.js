// Elemental effects that give each boss its own look in play: drifting particles
// (embers, frost, toxic spores, souls, sparks ...), crackling arcs for the storm
// and machine bosses, bursts on phase changes and death, and the Nightmare King's
// darkness. One pooled particle system and one pooled arc set serve every boss,
// so nothing is created while a fight is running.
import * as THREE from 'three';
import { makeGlowTexture } from './vfx.js';

// rate = particles per second at phase 0; rise = upward speed; spread = radius
// around the boss (in boss-size units); size in metres; drift = sideways wander.
const STYLES = {
  devourer:      { colors: [0xff2a1a, 0x8a0a10], rate: 14, rise: 0.6, spread: 1.2, size: 0.5, drift: 0.4, life: 1.8 },
  infernal:      { colors: [0xffb040, 0xff5a10, 0xffe08a], rate: 34, rise: 2.4, spread: 1.0, size: 0.35, drift: 0.6, life: 1.6 },          // embers
  voidking:      { colors: [0xb07cff, 0x6a2aff], rate: 18, rise: 0.3, spread: 1.4, size: 0.55, drift: 1.2, life: 2.2, swirl: 1.4 },
  colossus:      { colors: [0x5fe8ff, 0x8a7a6a], rate: 10, rise: 0.2, spread: 1.2, size: 0.45, drift: 0.2, life: 2.0, fall: true }, // dust + rune motes
  worldender:    { colors: [0x4a8aff, 0xb050ff, 0xffd060], rate: 30, rise: 0.8, spread: 1.6, size: 0.6, drift: 0.8, life: 2.4, swirl: 0.9 },
  plague:        { colors: [0x9aff3a, 0x5aaa1a], rate: 26, rise: 0.7, spread: 1.3, size: 0.5, drift: 0.9, life: 2.6 },              // spores
  celestial:     { colors: [0xfff0b0, 0xffd060, 0xffffff], rate: 24, rise: 1.0, spread: 1.2, size: 0.35, drift: 0.4, life: 2.0, swirl: 0.6 },
  frost:         { colors: [0xd8f4ff, 0x8ad8ff, 0xffffff], rate: 28, rise: -0.6, spread: 1.6, size: 0.3, drift: 0.7, life: 2.4 },     // snowfall
  storm:         { colors: [0x9ae0ff, 0x5ac8ff, 0xffffff], rate: 22, rise: 0.4, spread: 1.4, size: 0.3, drift: 2.2, life: 0.8, arcs: 0x9ae0ff },
  bloodrevenant: { colors: [0xff1a2a, 0x7a0a14], rate: 20, rise: 0.5, spread: 0.9, size: 0.45, drift: 0.5, life: 1.6 },
  crystal:       { colors: [0xc8dcff, 0x7ad0ff, 0xffffff], rate: 16, rise: 0.5, spread: 1.3, size: 0.3, drift: 0.3, life: 1.8, twinkle: true },
  nightmare:     { colors: [0x2a0a4a, 0xa040ff, 0x14081e], rate: 30, rise: 0.4, spread: 1.1, size: 0.8, drift: 0.6, life: 2.4, dark: true }, // smoke
  dreadnought:   { colors: [0xffb040, 0x4af0ff, 0xffffff], rate: 18, rise: 1.5, spread: 1.0, size: 0.22, drift: 1.6, life: 0.7, arcs: 0x4af0ff, gravity: true }, // sparks
  souleater:     { colors: [0x4af8ff, 0x8a7aff], rate: 16, rise: 0.9, spread: 1.4, size: 0.5, drift: 0.5, life: 2.6, swirl: 1.2 },  // souls
  abyssal:       { colors: [0x3af0ff, 0x1a4a8a], rate: 22, rise: 0.6, spread: 1.6, size: 0.5, drift: 0.7, life: 2.2 },
};

const MAX = 900, ARCS = 10, ARC_PTS = 8;

export function createBossFx(scene) {
  // ---- particles
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX);
  const P = [];
  for (let i = 0; i < MAX; i++) P.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, s: 1, c: new THREE.Color(), g: 0 });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: makeGlowTexture() }, scale: { value: 420 } },
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC;
      void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0);
      gl_PointSize = size * 420.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC;
      void main(){ vec4 t = texture2D(map, gl_PointCoord); if (t.a < 0.02) discard; gl_FragColor = vec4(vC * t.a, t.a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  // Dark smoke (Nightmare King) needs normal blending, so it gets its own small system.
  const dpos = new Float32Array(240 * 3), dsize = new Float32Array(240), dcol = new Float32Array(240 * 3);
  const D = [];
  for (let i = 0; i < 240; i++) D.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, s: 1, c: new THREE.Color() });
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dgeo.setAttribute('color', new THREE.BufferAttribute(dcol, 3));
  dgeo.setAttribute('size', new THREE.BufferAttribute(dsize, 1));
  const dmat = mat.clone();
  dmat.blending = THREE.NormalBlending;
  dmat.fragmentShader = `uniform sampler2D map; varying vec3 vC;
      void main(){ vec4 t = texture2D(map, gl_PointCoord); if (t.a < 0.02) discard; gl_FragColor = vec4(vC, t.a * 0.55); }`;
  const dpoints = new THREE.Points(dgeo, dmat);
  dpoints.frustumCulled = false;
  scene.add(dpoints);

  // ---- lightning arcs (storm, machine)
  const arcs = [];
  for (let i = 0; i < ARCS; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_PTS * 3), 3));
    const m = new THREE.LineBasicMaterial({ color: 0x9ae0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const l = new THREE.Line(g, m); l.frustumCulled = false; l.visible = false;
    scene.add(l);
    arcs.push({ line: l, t: 0 });
  }

  let cursor = 0, dcursor = 0, acc = 0, arcAcc = 0, darkness = 0, darkHold = 0;
  let lastPhase = -1, lastBoss = null;

  function spawn(st, e, k = 1, burst = false) {
    const sc = (e.sizeScale || 2) * 1.2;
    const dark = st.dark && Math.random() < 0.7;
    const p = dark ? D[dcursor = (dcursor + 1) % D.length] : P[cursor = (cursor + 1) % MAX];
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * st.spread * sc;
    p.on = true; p.age = 0; p.life = st.life * (0.7 + Math.random() * 0.6);
    p.x = e.x + Math.cos(a) * r; p.z = e.z + Math.sin(a) * r;
    p.y = (e.group ? e.group.position.y : 0) + (st.rise < 0 ? 2.5 * sc : Math.random() * 1.8 * sc);
    const sp = burst ? 6 * k : 1;
    p.vx = (Math.random() - 0.5) * st.drift * sp + (burst ? Math.cos(a) * 5 : 0);
    p.vz = (Math.random() - 0.5) * st.drift * sp + (burst ? Math.sin(a) * 5 : 0);
    p.vy = st.rise * (0.6 + Math.random() * 0.8) * (burst ? 2 : 1);
    p.s = st.size * (0.6 + Math.random() * 0.8) * (burst ? 1.6 : 1) * k;
    p.c.setHex(st.colors[Math.floor(Math.random() * st.colors.length)]);
    p.g = st.gravity ? 1 : 0;
    p.swirl = st.swirl || 0; p.cx = e.x; p.cz = e.z;
    p.twinkle = !!st.twinkle;
  }

  function fireArc(e, color) {
    const a = arcs.find((x) => x.t <= 0);
    if (!a) return;
    const sc = (e.sizeScale || 2);
    const arr = a.line.geometry.attributes.position.array;
    const y0 = (e.group ? e.group.position.y : 0) + (0.8 + Math.random() * 2) * sc;
    const ang = Math.random() * Math.PI * 2, len = (1 + Math.random() * 1.5) * sc;
    let x = e.x + Math.cos(ang) * 0.5 * sc, z = e.z + Math.sin(ang) * 0.5 * sc, y = y0;
    for (let i = 0; i < ARC_PTS; i++) {
      arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      x += Math.cos(ang) * len / ARC_PTS + (Math.random() - 0.5) * 0.5;
      z += Math.sin(ang) * len / ARC_PTS + (Math.random() - 0.5) * 0.5;
      y += (Math.random() - 0.6) * 0.6;
    }
    a.line.geometry.attributes.position.needsUpdate = true;
    a.line.material.color.setHex(color);
    a.t = 0.12 + Math.random() * 0.1;
    a.line.visible = true;
  }

  function update(dt, boss) {
    // boss: the live boss enemy or null.
    if (boss && boss.alive && boss.entrance <= 0) {
      const st = STYLES[boss.typeId];
      if (st) {
        const phase = boss.ai ? boss.ai.phase : 0;
        const charging = boss.ai && boss.ai.act && boss.ai.cur && boss.state === 'windup';
        if (boss !== lastBoss) { lastBoss = boss; lastPhase = phase; }
        if (phase !== lastPhase) { lastPhase = phase; for (let i = 0; i < 60; i++) spawn(st, boss, 1.2, true); }
        acc += dt * st.rate * (1 + 0.6 * phase) * (charging ? 1.8 : 1);
        while (acc >= 1) { acc -= 1; spawn(st, boss); }
        if (st.arcs) {
          arcAcc += dt * (4 + phase * 3) * (charging ? 2 : 1);
          while (arcAcc >= 1) { arcAcc -= 1; fireArc(boss, st.arcs); }
        }
        // Nightmare Realm darkens the arena while it is cast and for a few seconds after.
        if (boss.typeId === 'nightmare' && boss.ai && boss.ai.act && boss.ai.cur === 'realm') darkHold = 6.5;
      }
    } else if (boss && !boss.alive && boss !== null && lastBoss === boss) {
      const st = STYLES[boss.typeId];
      if (st) for (let i = 0; i < 120; i++) spawn(st, boss, 1.4, true);   // death burst
      lastBoss = null;
    }
    if (!boss || !boss.alive) darkHold = 0;
    darkHold = Math.max(0, darkHold - dt);
    darkness += ((darkHold > 0 ? 1 : 0) - darkness) * (1 - Math.exp(-2.5 * dt));

    // Move particles.
    for (const [list, arr, carr, sarr] of [[P, pos, col, size], [D, dpos, dcol, dsize]]) {
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!p.on) { sarr[i] = 0; continue; }
        p.age += dt;
        if (p.age >= p.life) { p.on = false; sarr[i] = 0; continue; }
        if (p.swirl) {
          const dx = p.x - p.cx, dz = p.z - p.cz;
          p.x += -dz * p.swirl * dt; p.z += dx * p.swirl * dt;
        }
        if (p.g) p.vy -= 9 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vx *= 1 - 0.8 * dt; p.vz *= 1 - 0.8 * dt;
        const k = p.age / p.life, fade = Math.min(1, p.age * 6) * (1 - k);
        const tw = p.twinkle ? 0.5 + 0.5 * Math.sin(p.age * 25 + i) : 1;
        arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z;
        carr[i * 3] = p.c.r * fade * tw; carr[i * 3 + 1] = p.c.g * fade * tw; carr[i * 3 + 2] = p.c.b * fade * tw;
        sarr[i] = p.s * (0.6 + 0.4 * (1 - k));
      }
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.attributes.size.needsUpdate = true;
    dgeo.attributes.position.needsUpdate = true; dgeo.attributes.color.needsUpdate = true; dgeo.attributes.size.needsUpdate = true;

    for (const a of arcs) {
      if (a.t <= 0) { a.line.visible = false; continue; }
      a.t -= dt;
      a.line.material.opacity = Math.max(0, a.t * 7) * (Math.random() < 0.3 ? 0.3 : 1);
    }
    return darkness;   // 0..1, used by main.js to dim the scene
  }

  function clear() {
    for (const p of P) p.on = false;
    for (const p of D) p.on = false;
    for (const a of arcs) { a.t = 0; a.line.visible = false; }
    darkHold = 0; darkness = 0; lastBoss = null;
  }

  return { update, clear };
}
