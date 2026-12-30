// Chest opening and evolution show. Presentation only: it is handed a reward that was already rolled and saved.
import * as THREE from 'three';
import { RARITY } from './config.js';
import { stageOf } from './progression.js';
import { loadGlb } from './model.js';
import { chestSound, weaponSound } from './sound.js';

// How each weapon announces itself: particle shape + motion.
const MOTIF = { soulrender: ['glow', 'souls'], worldbreaker: ['square', 'erupt'], voidpiercer: ['shard', 'lance'], phantomskiss: ['shard', 'flicker'], titansgrief: ['square', 'orbit'], starfall: ['star', 'rain'], infernalcrown: ['glow', 'crown'], wintersend: ['flake', 'snow'], stormcaller: ['shard', 'arc'], codex: ['rune', 'pages'], dragonfang: ['glow', 'breath'], eclipse: ['moon', 'drain'], aetherfang: ['shard', 'shatter'], sunbreaker: ['star', 'sunburst'], oblivion: ['square', 'collapse'] };
const R = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
const MOVES = {
  souls: (i, t) => ({ x: Math.sin(t * 3 + i) * 0.9, y: 0.2, z: Math.cos(t * 3 + i) * 0.9, vy: R(0.8, 1.6), swirl: 2, life: 1.5 }),
  erupt: () => ({ x: R(-0.3, 0.3), y: 0.3, z: R(-0.3, 0.3), vx: R(-1.6, 1.6), vy: R(2.4, 4.6), vz: R(-1, 1), g: 7, life: 1.3 }),
  lance: (i) => ({ x: i % 2 ? -2.6 : 2.6, y: R(0.7, 1.6), z: R(-0.4, 0.4), vx: i % 2 ? 6 : -6, life: 0.8 }),
  flicker: () => ({ x: R(-1.2, 1.2), y: R(0.3, 2), z: R(-0.6, 0.6), vx: R(-3, 3), life: 0.3 }),
  orbit: (i, t) => { const a = i * 0.7 + t * 2; return { x: Math.cos(a) * 1.3, y: 1.15 + Math.sin(i) * 0.5, z: Math.sin(a) * 1.3, vx: -Math.sin(a) * 2, vz: Math.cos(a) * 2, life: 0.8 }; },
  rain: () => ({ x: R(-1.7, 1.7), y: 3.2, z: R(-1, 0.4), vx: -0.6, vy: -3.6, life: 0.95 }),
  crown: (i) => { const a = i / 12 * TAU; return { x: Math.cos(a) * 1.05, y: 0.35, z: Math.sin(a) * 1.05, vy: i % 2 ? 2.6 : 1.4, life: 0.8 }; },
  snow: () => ({ x: R(-1.8, 1.8), y: R(1.6, 2.8), z: R(-1, 1), vx: R(-0.3, 0.3), vy: -0.7, swirl: 0.6, life: 2 }),
  arc: () => { const a = R(0, TAU); return { x: 0, y: 1.2, z: 0, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, life: 0.2 }; },
  pages: (i, t) => { const a = i * 0.9 - t; return { x: Math.cos(a) * 0.5, y: 0.4, z: Math.sin(a) * 0.5, vy: 1.1, swirl: 3, life: 1.6 }; },
  breath: (i, t) => ({ x: -1.6, y: 0.8 + 0.4 * Math.sin(t * 4), z: 0, vx: R(3, 5), vy: R(-0.2, 1.1), vz: R(-0.6, 0.6), life: 0.9 }),
  drain: () => { const a = R(0, TAU); return { x: Math.cos(a) * 2.1, y: 1.15 + Math.sin(a) * 1.4, z: 0, pull: 7, vx: -Math.sin(a) * 1.6, vy: Math.cos(a) * 1.6, life: 0.9 }; },
  shatter: () => ({ x: 0, y: 1.15, z: 0, vx: R(-3, 3), vy: R(-2, 3), vz: R(-2, 2), g: 1.5, life: 0.8 }),
  sunburst: (i) => { const a = i * TAU / 16; return { x: Math.cos(a) * 0.4, y: 1.15 + Math.sin(a) * 0.4, z: -0.4, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, life: 0.7 }; },
  collapse: () => { const a = R(0, TAU), b = R(-1, 1); return { x: Math.cos(a) * 2, y: 1.15 + b * 1.5, z: Math.sin(a) * 1.3, pull: 5, swirl: 4, life: 1.1 }; },
};
const TIMING = { legendary: { build: 0.9 }, mythic: { build: 1.5 }, secret: { build: 2.7 } };
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

export function createChestView({ root, viewer, byId, reducedMotion }) {
  root.innerHTML = `<div class="cv-stage"></div><div class="cv-flash"></div>
    <div class="cv-card" aria-live="polite"><div class="cv-rarity"></div><div class="cv-name"></div><div class="cv-level"></div><div class="cv-info"></div>
      <div class="cv-btns"><button type="button" data-a="equip">Equip</button><button type="button" data-a="close">Continue</button></div></div>
    <button type="button" class="cv-skip">Skip</button>`;
  const $ = (s) => root.querySelector(s), stage = $('.cv-stage'), card = $('.cv-card'), flashEl = $('.cv-flash'), skipEl = $('.cv-skip');
  let chest = null, lid = null, mixer = null, st = null, cbs = null;
  loadGlb('chest').then((g) => { chest = g.scene; mixer = new THREE.AnimationMixer(chest); const c = THREE.AnimationClip.findByName(g.animations, 'Open'); if (c) { lid = mixer.clipAction(c); lid.setLoop(THREE.LoopOnce, 1); lid.clampWhenFinished = true; } }).catch((e) => console.warn('[weapons] chest model', e));

  const flash = (color, a = 0.8) => { if (reducedMotion) a *= 0.25; flashEl.style.background = color; flashEl.style.transition = 'none'; flashEl.style.opacity = a; requestAnimationFrame(() => { flashEl.style.transition = 'opacity .7s ease-out'; flashEl.style.opacity = 0; }); };
  const burst = (n, cols, sp = 4) => { for (let i = 0; i < n; i++) { const a = R(0, TAU), b = R(-0.3, 1), v = sp * R(0.3, 1); viewer.spark({ x: 0, y: 0.9, z: 0.1, vx: Math.cos(a) * v, vy: b * v, vz: Math.sin(a) * v, g: 2.5, life: R(0.6, 1.5), color: cols[i % cols.length] }); } };

  function open(result, callbacks) {
    const def = byId[result.id], rar = RARITY[def.rarity];
    cbs = callbacks; viewer.clear(); viewer.attach(stage); card.classList.remove('show'); skipEl.hidden = false;
    root.className = `cv open ${def.rarity}`; root.style.setProperty('--c', rar.color); root.style.setProperty('--g', rar.glow);
    st = { t: 0, phase: 'drop', result, def, rar, build: TIMING[def.rarity].build, acc: 0, n: 0, model: null, flags: {}, loaded: false };
    const mine = st;
    // A repeat shows the weapon at its old level first, so the change is visible.
    viewer.show(def, result.isNew ? 1 : result.from).then((m) => { if (st !== mine) return; mine.model = m; viewer.holder.visible = mine.phase === 'reveal' || mine.phase === 'done'; }).catch((e) => console.warn('[weapons] reveal model', e)).finally(() => { mine.loaded = true; });
    viewer.holder.visible = false; viewer.cam.position.set(0, 1.9, 5.4); viewer.cam.lookAt(0, 0.95, 0); viewer.shape('glow', 0.12); viewer.rays.uA.value = 0; viewer.rays.uDark.value = 0;
    if (chest) { lid?.stop(); mixer.setTime(0); viewer.scene.add(chest); chest.visible = true; chest.scale.setScalar(1.15); }
    $('.cv-rarity').textContent = `${rar.name} weapon`;
  }
  function fillCard() {
    const { result: r, def } = st, stg = stageOf(r.to);
    $('.cv-name').textContent = r.isNew ? def.name : `${def.name} evolved!`;
    $('.cv-level').innerHTML = r.isNew ? '<b>New weapon unlocked</b> · Level 1' : `Level ${r.from} <span>→</span> <b>Level ${r.to}</b>${r.milestone ? `<em>${r.milestone === 'stage' ? `${stg.name} evolution` : 'Milestone'}</em>` : ''}`;
    $('.cv-info').innerHTML = `<div><i class="tag auto">Auto</i> <b>${def.autos[0].name}</b> ${def.autos[0].desc}</div><div><i class="tag ult">Ultimate</i> <b>${def.ultimate.name}</b> ${def.ultimate.desc}</div>`;
    const eq = $('[data-a=equip]'); eq.hidden = cbs.equipped() === def.id; card.classList.add('show'); skipEl.hidden = true; $('[data-a=close]').focus({ preventScroll: true });
  }
  function reveal() {
    st.phase = 'reveal'; st.t = 0; const { def, rar } = st; viewer.holder.visible = !!st.model; if (chest) chest.visible = true;
    viewer.shape(MOTIF[def.id][0], def.rarity === 'secret' ? 0.16 : 0.13); viewer.rays.uC.value.set(rar.color); viewer.rays.uD.value.set(rar.glow); viewer.rays.uN.value = def.rarity === 'legendary' ? 9 : 14; viewer.rays.uDark.value = def.rarity === 'secret' ? 1 : 0; viewer.rim.color.set(def.colors[1]);
    flash(def.rarity === 'secret' ? '#12001f' : rar.color, 0.85); burst(def.rarity === 'legendary' ? 90 : 150, [rar.color, rar.glow, def.colors[1]], def.rarity === 'secret' ? 2.5 : 4.6); viewer.ring(rar.color); chestSound(def.rarity); if (def.rarity !== 'legendary') setTimeout(() => st?.def === def && viewer.ring(rar.glow), 180);
  }
  function evolve() {
    const { result: r, def, rar } = st; st.flags.evolved = true; st.model?.setLevel(r.to); chestSound('evolve'); viewer.ring(def.colors[1]); flash('#fff', r.milestone ? 0.7 : 0.35); burst(r.milestone ? 160 : 60, [def.colors[1], def.colors[2]], r.milestone ? 5.5 : 3.5);
    if (r.milestone) { chestSound('milestone'); weaponSound(def.id, 'ult'); st.surge = r.milestone === 'stage' ? 1.8 : 1; for (let i = 1; i < 4; i++) setTimeout(() => st?.result === r && viewer.ring(i % 2 ? rar.color : def.colors[1]), i * 170); }
  }
  function skip() {
    if (!st) return;
    if (st.phase === 'drop' || st.phase === 'build') { chestOpen(); reveal(); }
    if (!st.result.isNew && !st.flags.evolved) evolve();
    if (st.phase !== 'done') { st.phase = 'done'; fillCard(); }
  }
  const chestOpen = () => { if (!st.flags.lid) { st.flags.lid = true; lid?.reset().play(); } };
  function close() { root.className = 'cv'; st = null; viewer.scene.remove(chest || new THREE.Object3D()); viewer.holder.visible = true; viewer.clear(); }

  skipEl.addEventListener('click', skip); stage.addEventListener('click', () => st && st.phase !== 'done' && skip());
  card.addEventListener('click', (e) => { const a = e.target.dataset?.a; if (!a || !st) return; if (a === 'equip') { cbs.equip(st.def.id); e.target.hidden = true; } else cbs.close(); });

  function update(dt) {
    if (!st) return;
    st.t += dt; mixer?.update(dt); const { def, rar } = st, secret = def.rarity === 'secret', t = st.t;
    if (st.phase === 'drop') { const k = Math.min(1, t / 0.42); if (chest) { chest.position.set(0, 2.6 * (1 - k * k), 0); chest.rotation.set(0, 0, 0); } if (k === 1) { chestSound('drop'); burst(16, ['#b89a70'], 1.8); st.phase = 'build'; st.t = 0; chestSound('build'); } }
    else if (st.phase === 'build') {
      const k = Math.min(1, t / st.build), sh = reducedMotion ? 0 : 0.05 * k; if (chest) { chest.position.set(R(-sh, sh) * 0.4, Math.abs(Math.sin(t * 17)) * sh, 0); chest.rotation.z = Math.sin(t * 38) * sh; }
      if ((st.beat = (st.beat || 0) + dt) > 0.32 - 0.18 * k) { st.beat = 0; chestSound('rattle'); }
      viewer.front.color.set(0xffffff).lerp(new THREE.Color(rar.glow), k); viewer.front.intensity = 4 + 26 * k * k; viewer.rays.uC.value.set(rar.color); viewer.rays.uD.value.set(rar.glow); viewer.rays.uA.value = 0.5 * k * k; root.style.setProperty('--dark', secret ? 0.96 * smooth(k * 1.4) : 0.25 * k);
      st.acc += dt * (40 + 130 * k); while (st.acc > 1) { st.acc--; const a = R(0, TAU), r = 2.3; viewer.spark(secret ? { x: Math.cos(a) * r, y: 1.15 + R(-1.3, 1.3), z: Math.sin(a) * 1.2, pull: 6, swirl: 3, life: 0.9, color: Math.random() < 0.5 ? rar.color : '#e0b8ff' } : { x: Math.cos(a) * 0.55, y: 0.75, z: Math.sin(a) * 0.35, vy: R(0.6, 2.4), swirl: def.rarity === 'mythic' ? 5 : 1, life: 0.8, color: Math.random() < 0.6 ? rar.color : rar.glow }); }
      if (k === 1 && (st.loaded || t > st.build + 4)) { chestOpen(); reveal(); }
    } else {
      const k = smooth(t / 0.9), key = st.phase === 'reveal'; if (chest) { chest.position.y = -2.4 * smooth((t - 0.5) / 0.7); chest.rotation.z = 0; if (chest.position.y < -2.3) chest.visible = false; }
      st.surge = Math.max(0, (st.surge || 0) - dt * 1.4); viewer.holder.position.set(0, 0.6 + 0.62 * k + Math.sin(t * 1.6) * 0.04, 0); viewer.holder.scale.setScalar(Math.max(0.01, k) * (1 + 0.22 * Math.sin(Math.min(1, st.surge) * Math.PI))); viewer.rays.uA.value = Math.min(0.9, 0.55 * k + 0.4 * st.surge); viewer.front.intensity = 30 * (1 - k) + 5 + 30 * st.surge; viewer.rim.intensity = 18 * k + 30 * st.surge; if (key) viewer.holder.rotation.y += dt * 5 * (1 - k);
      const move = MOVES[MOTIF[def.id][1]]; st.acc += dt * (key ? 70 : 30) * (1 + st.surge); while (st.acc > 1) { st.acc--; viewer.spark({ life: 1, color: def.colors[1 + (st.n % 2)], ...move(st.n++, t) }); }
      if (key && !st.result.isNew && !st.flags.evolved && t > 1.0) evolve();
      if (key && t > (st.result.isNew ? 0.95 : st.result.milestone ? 1.9 : 1.45)) { st.phase = 'done'; fillCard(); }
    }
    viewer.update(dt);
  }
  return { open, skip, close, update, get active() { return !!st; }, get done() { return st?.phase === 'done'; } };
}
