// One small 3D stage shared by the collection screen and the chest reveal: real models, lights, sparks and light rays.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWeaponModel } from './model.js';

const MAX = 700;
function sprite(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32); x.fillStyle = '#fff';
  if (kind === 'glow') { const g = x.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-32, -32, 64, 64); return c; }
  x.shadowColor = '#fff'; x.shadowBlur = 8; x.beginPath();
  if (kind === 'star') for (let i = 0; i < 8; i++) { const r = i % 2 ? 5 : 26, a = i * Math.PI / 4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  else if (kind === 'shard') [[0, -26], [8, 2], [0, 24], [-7, 0]].forEach((p) => x.lineTo(...p));
  else if (kind === 'flake') { x.lineWidth = 3; x.strokeStyle = '#fff'; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; x.moveTo(0, 0); x.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); } x.stroke(); }
  else if (kind === 'square') x.rect(-15, -15, 30, 30);
  else if (kind === 'rune') { x.lineWidth = 5; x.strokeStyle = '#fff'; x.moveTo(-8, 24); x.lineTo(-8, -24); x.lineTo(12, -8); x.lineTo(-8, 4); x.lineTo(12, 22); x.stroke(); }
  else if (kind === 'moon') { x.arc(0, 0, 24, 0.6, 5.2); x.arc(9, 0, 17, 5, 0.8, true); }
  x.closePath(); x.fill(); return c;
}

export function createViewer() {
  const canvas = document.createElement('canvas'); canvas.className = 'wpn-canvas';
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(); scene.environment = pm.fromScene(room, 0.04).texture; scene.environmentIntensity = 0.55; pm.dispose();
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(2.5, 4, 4);
  const rim = new THREE.PointLight(0xffffff, 0, 14, 1.4); rim.position.set(-1.5, 1.6, -1.6);
  const front = new THREE.PointLight(0xffffff, 0, 14, 1.4); front.position.set(0, 1.4, 1.8);
  scene.add(key, rim, front);
  const holder = new THREE.Group(), fit = new THREE.Group(); holder.add(fit); scene.add(holder);

  // light rays behind the weapon
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color() }, uD: { value: new THREE.Color() }, uN: { value: 9 }, uDark: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uT,uA,uN,uDark; uniform vec3 uC,uD; varying vec2 v; void main(){ float r=length(v),a=atan(v.y,v.x);
      float s=0.5+0.5*sin(a*uN+uT*0.7), q=0.5+0.5*sin(a*(uN*2.0-1.0)-uT*1.1); float k=pow(s*0.6+q*0.4,3.0)*smoothstep(1.0,0.12,r)+0.5*exp(-r*r*14.0);
      k+=uDark*(exp(-pow((r-0.34)/0.018,2.0))*1.6); k*=mix(1.0,smoothstep(0.30,0.36,r),uDark); gl_FragColor=vec4(mix(uD,uC,k),k*uA); }` }));
  rays.position.set(0, 1.15, -1.6); scene.add(rays);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.014, 6, 96), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); ring.visible = false; scene.add(ring);

  // sparks
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), P = Array.from({ length: MAX }, () => ({ life: 0 }));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const tex = {}, pmat = new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geo, pmat); points.frustumCulled = false; scene.add(points); let next = 0;

  let model = null, spin = 0.5, drag = 0, time = 0, W = 0, H = 0, ringT = 1, tint = new THREE.Color(1, 1, 1);
  const frame = (m, def, size = 2.1) => {
    if (m.hands.L) { m.hands.R.position.x = 0.28; m.hands.L.position.x = -0.28; m.hands.R.rotation.z = -0.32; m.hands.L.rotation.z = 0.32; }
    fit.clear(); fit.position.set(0, 0, 0); fit.scale.setScalar(1); fit.rotation.set(0, 0, 0); fit.add(m.root); holder.rotation.set(0, 0, 0); holder.position.set(0, 0, 0); holder.scale.setScalar(1); fit.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m.root), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = size / Math.max(s.x, s.y, s.z);
    fit.scale.setScalar(k); m.root.position.copy(c).negate(); fit.rotation.z = def.floating || m.hands.L ? 0 : -0.5; if (def.floating) fit.rotation.x = 0.35;
  };
  const drop = () => { model?.dispose(); model = null; fit.clear(); };
  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX || 1; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (drag) { holder.rotation.y += (e.clientX - drag) * 0.012; drag = e.clientX; spin = 0; } });
  canvas.addEventListener('pointerup', () => { drag = 0; spin = 0.5; }); canvas.addEventListener('pointercancel', () => { drag = 0; });

  return {
    canvas, scene, cam, holder, renderer, rays: rays.material.uniforms, rim, front,
    get model() { return model; },
    attach(el) { el.prepend(canvas); W = 0; },
    async show(def, level) { const m = await createWeaponModel(def); drop(); model = m; m.setLevel(level); frame(m, def); tint.set(def.colors[1]); rim.color.copy(tint); front.color.set(0xffffff); return m; },
    clear() { drop(); for (const p of P) p.life = 0; rays.material.uniforms.uA.value = 0; rim.intensity = front.intensity = 0; ring.visible = false; },
    idle() { rays.material.uniforms.uC.value.copy(tint); rays.material.uniforms.uD.value.copy(tint).multiplyScalar(0.3); rays.material.uniforms.uA.value = 0.22; rays.material.uniforms.uDark.value = 0; rim.intensity = 16; front.intensity = 3; holder.position.set(0, 1.15, 0); cam.position.set(0, 1.25, 5); cam.lookAt(0, 1.15, 0); },
    shape(kind, size = 0.13) { pmat.map = tex[kind] ||= new THREE.CanvasTexture(sprite(kind)); pmat.size = size; pmat.needsUpdate = true; },
    spark(o) { const p = P[next]; next = (next + 1) % MAX; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.g = o.g || 0; p.pull = o.pull || 0; p.swirl = o.swirl || 0; p.life = p.max = o.life || 1; p.c = (p.c || new THREE.Color()).set(o.color); },
    ring(color) { ring.visible = true; ring.material.color.set(color); ringT = 0; ring.position.set(0, 1.15, -0.3); },
    /** Still picture of a weapon for the collection grid. */
    async thumb(def, level) {
      const m = await createWeaponModel(def), keep = model; m.setLevel(level); const save = [holder.rotation.clone(), holder.position.clone(), cam.position.clone()];
      const parent = keep?.root.parent; frame(m, def, 2.0); holder.position.set(0, 1.15, 0); holder.rotation.y = 0.35; cam.position.set(0, 1.15, 4.1); cam.aspect = 1; cam.updateProjectionMatrix(); cam.lookAt(0, 1.15, 0);
      const a = rays.material.uniforms.uA.value; rays.material.uniforms.uA.value = 0; points.visible = ring.visible = false; rim.color.set(def.colors[1]); rim.intensity = 16;
      renderer.setPixelRatio(1); renderer.setSize(176, 176, false); renderer.render(scene, cam); const url = canvas.toDataURL('image/png');
      points.visible = true; rays.material.uniforms.uA.value = a; W = 0; m.dispose(); fit.clear(); holder.rotation.copy(save[0]); holder.position.copy(save[1]); cam.position.copy(save[2]);
      return { url, restore: keep && parent };
    },
    update(dt) {
      const r = canvas.parentElement?.getBoundingClientRect(); if (!r || r.width < 2) return;
      if (r.width !== W || r.height !== H) { W = r.width; H = r.height; renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); renderer.setSize(W, H, false); cam.aspect = W / H; cam.fov = cam.aspect < 0.8 ? 44 : 32; cam.updateProjectionMatrix(); }
      time += dt; rays.material.uniforms.uT.value = time; holder.rotation.y += spin * dt; model?.update(dt);
      if (ringT < 1) { ringT = Math.min(1, ringT + dt * 1.5); ring.scale.setScalar(0.3 + 3.4 * (1 - (1 - ringT) ** 3)); ring.material.opacity = 1 - ringT; if (ringT === 1) ring.visible = false; }
      for (let i = 0; i < MAX; i++) { const p = P[i], j = i * 3; if (p.life <= 0) { col[j] = col[j + 1] = col[j + 2] = 0; pos[j + 1] = -99; continue; }
        p.life -= dt; p.vy -= p.g * dt; if (p.pull) { p.vx -= p.x * p.pull * dt; p.vy -= (p.y - 1.15) * p.pull * dt; p.vz -= p.z * p.pull * dt; } if (p.swirl) { p.vx += -p.z * p.swirl * dt; p.vz += p.x * p.swirl * dt; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = Math.max(0, p.life / p.max); pos[j] = p.x; pos[j + 1] = p.y; pos[j + 2] = p.z; col[j] = p.c.r * k * 1.6; col[j + 1] = p.c.g * k * 1.6; col[j + 2] = p.c.b * k * 1.6; }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; renderer.render(scene, cam);
    },
  };
}
