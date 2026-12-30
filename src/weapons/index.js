// Unique weapons, wired together. main.js only talks to this object.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CHESTS, DROP_TABLE, QUALITY } from './config.js';
import { validateTable, openChest as rollChest } from './chest.js';
import { createInventory } from './inventory.js';
import { ARSENAL, weaponById } from './arsenal/index.js';
import { createCombat } from './combat.js';
import { createViewer } from './viewer.js';
import { createChestView } from './chest-view.js';
import { createUi, keyName } from './ui.js';
import { loadGlb } from './model.js';
import { pose } from './poses.js';
import { slash, tipTrail } from './fxkit.js';
import { chestSound } from './sound.js';

// The original sword is free and always usable; it is not in the arsenal, so it gets a minimal combo.
const SWORD_DEF = { id: 'sword', name: "Knight's Sword", rarity: 'common', colors: [0xb9c6d4, 0x9fb6cc, 0xe8f1ff], accent: 'shard', passive: { name: 'Blade', desc: 'Basic attacks', mods: () => ({}) }, autos: [], ultimate: { name: 'None', desc: '', cooldown: 999, charge: 1, hold: 0.1, poses: [], start: () => {}, release: () => {} }, combo: [
  { dmg: 1.5, dur: 0.44, hitAt: 0.18, lunge: 1.6, knock: 5, swing: (w, c) => w.fx('swing', (fx) => { tipTrail(fx, w, c.dur * 0.5, { colA: 0xb9c6d4, colB: 0xe8f1ff, width: 0.35, life: 0.15 }); const p = w.P.setY(w.P.y + 1.0); fx.after(c.hitAt * 0.5, () => slash(fx, { pos: p, yaw: w.yaw, r: w.range(1.8), w: 0.9, arc: 2.2, cols: [0xb9c6d4, 0x9fb6cc, 0xe8f1ff], life: 0.25 })); }), pose: pose([[0, { R: [-1.2, 0.9], g: -0.3, yaw: 0.5, lean: -0.05 }], [0.35, { R: [-1.8, 0.4], yaw: 0.7 }], [0.75, { R: [-0.9, -1.0], yaw: -0.8, lean: 0.15, ease: 'out' }], [1, { yaw: -0.7 }]]), strike: (w, c) => w.arc(w.range(1.6), 1.1, w.normal(c.dmg), { kind: 'normal', knock: c.knock }) },
  { dmg: 2.2, dur: 0.5, hitAt: 0.24, lunge: 2.0, knock: 7, swing: (w, c) => w.fx('swing', (fx) => { tipTrail(fx, w, c.dur * 0.5, { colA: 0xb9c6d4, colB: 0xe8f1ff, width: 0.35, life: 0.15 }); const p = w.P.setY(w.P.y + 1.0); fx.after(c.hitAt * 0.5, () => slash(fx, { pos: p, yaw: w.yaw, r: w.range(1.8), w: 0.9, arc: 2.2, cols: [0xb9c6d4, 0x9fb6cc, 0xe8f1ff], life: 0.25 })); }), pose: pose([[0, { R: [-0.9, -1.0], g: 0, yaw: -0.7 }], [0.35, { R: [-1.8, -0.4], yaw: -0.8 }], [0.75, { R: [-1.2, 0.9], yaw: 0.8, lean: -0.15, ease: 'out' }], [1, { yaw: 0.7 }]]), strike: (w, c) => w.arc(w.range(1.8), 1.2, w.normal(c.dmg), { kind: 'normal', knock: c.knock }) },
  { dmg: 3.0, dur: 0.6, hitAt: 0.3, lunge: 2.4, knock: 9, swing: (w, c) => w.fx('swing', (fx) => { tipTrail(fx, w, c.dur * 0.5, { colA: 0xb9c6d4, colB: 0xe8f1ff, width: 0.35, life: 0.15 }); const p = w.P.setY(w.P.y + 1.0); fx.after(c.hitAt * 0.5, () => slash(fx, { pos: p, yaw: w.yaw, r: w.range(1.8), w: 0.9, arc: 2.2, cols: [0xb9c6d4, 0x9fb6cc, 0xe8f1ff], life: 0.25 })); }), pose: pose([[0, { R: [-2.2, 0.2], L: 'two', g: -0.4, yaw: 0.3 }], [0.4, { R: [-2.8, -0.2], yaw: 0.5, lean: -0.1 }], [0.75, { R: [-0.7, -1.3], yaw: -1.0, lean: 0.3, ease: 'snap' }], [1, { yaw: -0.9, lean: 0.15 }]]), strike: (w, c) => w.arc(w.range(2.0), 1.3, w.normal(c.dmg), { kind: 'normal', knock: c.knock }) },
] };

export function createWeaponSystem(host) {
  validateTable();
  const inventory = createInventory(), { player, ground, scene, abilityFx } = host;
  let envMap = null;
  const env = () => { if (scene.environment) return null; if (!envMap) { const pm = new THREE.PMREMGenerator(host.renderer); envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } return envMap; };
  const combat = createCombat({ ...host, inventory, env });

  // The preview renderer is only created when a weapon screen is first opened.
  let viewerObj = null, chestView = null;
  const viewer = new Proxy({}, { get: (_, k) => { viewerObj ||= createViewer(); const v = viewerObj[k]; return typeof v === 'function' ? v.bind(viewerObj) : v; } });
  const ui = createUi({ arsenal: ARSENAL, inventory, viewer, actions: { openChest: () => openChest(), openCollection: () => openCollection(), closeCollection: () => closeCollection(), ultimate: () => ultimate() } });

  const applyQuality = () => abilityFx.setWeaponQuality(QUALITY[inventory.data.quality], host.reducedMotion);
  const equipped = () => { const id = inventory.equipped; const d = id === 'sword' ? SWORD_DEF : (id ? weaponById[id] : null); if (combat.def !== d) combat.equip(d); else combat.refresh(); };
  inventory.onChange((what) => { if (what === 'settings') applyQuality(); else equipped(); ui.refresh(); host.onChange?.(); });
  applyQuality(); equipped();

  // ---------- chests in the field ----------
  const field = [];
  const nearChest = () => { let best = null, d0 = CHESTS.openRadius; for (const c of field) { const d = Math.hypot(c.x - player.pos.x, c.z - player.pos.z); if (d < d0 && c.t > 0.5) { d0 = d; best = c; } } return best; };
  // One chest on the field, a little way from (x, z), on the ground and inside the play ring.
  function placeChest(x, z) {
    const a = Math.random() * 6.283, r = 2.6 + (field.length % CHESTS.maxOnField) * 0.8, c = { x: (x ?? player.pos.x) + Math.cos(a) * r, z: (z ?? player.pos.z) + Math.sin(a) * r, t: 0, obj: new THREE.Group() }, lim = host.fieldRadius - 2, l = Math.hypot(c.x, c.z);
    if (l > lim) { c.x *= lim / l; c.z *= lim / l; }
    for (const o of host.obstacles) { const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz) || 1; if (d < o.r + 1) { c.x = o.x + dx / d * (o.r + 1); c.z = o.z + dz / d * (o.r + 1); } }
    scene.add(c.obj); field.push(c);
    loadGlb('chest').then((g) => { const m = g.scene.clone(true); m.traverse((o) => { if (o.isMesh) { o.castShadow = true; const e = env(); if (e) { o.material = o.material.clone(); o.material.envMap = e; } } }); c.obj.add(m); }).catch((e) => console.warn('[weapons] chest model', e));
    return c;
  }
  // Waiting chests come onto the field near (x, z), up to the field limit. This runs only after a boss drop or when a chest is opened, never at the start of a run.
  function syncField(x, z) {
    if (DROP_TABLE.length === 0) { clearField(); return; } // no chests when they have no reward
    const want = Math.min(inventory.chests, CHESTS.maxOnField);
    while (field.length < want) placeChest(x, z);
  }
  function award(n, x, z) {
    inventory.addChests(n); // saved at once: a chest can never be lost by dying or reloading
    syncField(x, z);
    if (inventory.chests > CHESTS.maxOnField) host.showBanner('Extra chest saved', 1800);
    chestSound('drop');
  }
  const removeField = (c) => { c.obj.removeFromParent(); const i = field.indexOf(c); if (i >= 0) field.splice(i, 1); };
  const clearField = () => { while (field.length) removeField(field[0]); };
  syncField(player.pos.x, player.pos.z);

  // ---------- screens ----------
  let menu = false;
  const enter = () => { if (!menu) { menu = true; host.openMenu(); } }, leave = () => { if (menu) { menu = false; host.closeMenu(); } };
  const mayOpen = () => menu || ['lobby', 'ready', 'playing'].includes(host.phase());
  function openCollection() { if (!mayOpen()) return; enter(); ui.openCollection(); }
  function closeCollection() { ui.closeCollection(); if (!chestView?.active) leave(); }
  // A chest only opens when the runner stands next to it on the field.
  function openChest() {
    const c = nearChest();
    if (!c) return;
    const r = rollChest(inventory); // the reward is decided, applied and saved here, before anything is shown
    if (!r) return;
    removeField(c);
    syncField(); // a chest that was still waiting can take its place on the field now
    if (ui.open) ui.closeCollection(); enter();
    chestView ||= createChestView({ root: ui.chestBox, viewer, byId: weaponById, reducedMotion: host.reducedMotion });
    chestView.open(r, { equipped: () => inventory.equipped, equip: (id) => inventory.equip(id), close: () => { chestView.close(); leave(); } });
  }
  function ultimate() { if (host.canAct() && combat.ultimate()) host.onUltimate?.(combat.def); }

  // A fault in one weapon must never stop the game: report it once and carry on.
  const reported = new Set();
  const safe = (name, fallback, fn) => (...args) => {
    try { return fn(...args); } catch (err) { if (!reported.has(name + err.message)) { reported.add(name + err.message); console.error(`[weapons] ${name}`, err); } return fallback; }
  };

  const api = {
    inventory, combat, arsenal: ARSENAL, award, openChest, openCollection, ultimate,
    get active() { return combat.active; }, get busy() { return combat.busy; }, get menuOpen() { return menu; },
    setRig: (r) => combat.setRig(r),
    combo: () => combat.combo(), swing: (c) => combat.swing(c), begin: (c) => combat.begin(c), strike: (c) => combat.strike(c), spin: (c) => combat.spin(c),
    onKill: (e) => combat.onKill(e), blocks: () => combat.blocks(), skillMul: () => combat.skillMul(), slowOf: (e) => combat.slowOf(e),
    onBossKilled(e) { if (Math.random() < CHESTS.bossChance) award(1, e.x, e.z); },
    reset() { combat.reset(); clearField(); },
    update(dt) { combat.update(dt); },
    /** Runs every frame, also in menus. */
    frame(dt, playing) {
      combat.animate(playing ? dt : dt * 0.6); const near = playing && !menu ? nearChest() : null;
      for (const c of field) { c.t += dt; const k = Math.min(1, c.t / 0.5); c.obj.position.set(c.x, ground(c.x, c.z) + 5 * (1 - k) ** 2 + (c === near ? Math.abs(Math.sin(c.t * 5)) * 0.08 : 0), c.z); c.obj.rotation.y = Math.atan2(player.pos.x - c.x, player.pos.z - c.z); }
      const touch = document.body.classList.contains('touch-ui');
      ui.prompt(near ? (touch ? 'Open chest' : `Open chest (${keyName(inventory.data.keys.chest)})`) : ''); ui.drawHud(combat.hud(), !menu);
      if (chestView?.active) chestView.update(dt); else if (ui.open) viewer.update(dt);
    },
    /** Returns true when the key belongs to the weapon system. */
    key(e) {
      const K = inventory.data.keys;
      if (chestView?.active) { if (!e.repeat) { if (chestView.done) { if (e.code === 'Escape') { chestView.close(); leave(); } } else if (['Space', 'Enter', 'Escape', K.chest].includes(e.code)) { e.preventDefault(); chestView.skip(); } } return true; }
      if (ui.open) { if (!e.repeat && !ui.bind(e.code) && (e.code === 'Escape' || e.code === K.collection)) closeCollection(); return true; }
      if (e.repeat || !mayOpen()) return false;
      if (e.code === K.collection) { openCollection(); return true; }
      if (e.code === K.chest) { openChest(); return true; }
      if (e.code === K.ultimate) { ultimate(); return true; }
      return false;
    },
  };
  const FALLBACK = { strike: [], spin: [], combo: null, swing: null, blocks: false, skillMul: 1, slowOf: 1, key: false };
  for (const [name, d] of Object.entries(Object.getOwnPropertyDescriptors(api))) if (typeof d.value === 'function') api[name] = safe(name, FALLBACK[name], d.value);
  return api;
}
