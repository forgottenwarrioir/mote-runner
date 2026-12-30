// Bridge between the game and the ability VFX module (src/abilities/vfx).
// The game keeps all ability mechanics (damage, cooldowns, pulls, slows) in
// skills.js. This file only draws the new effects for them: skills.js calls
// trigger(id, event, data) where an ability fires, main.js calls update(dt)
// every frame. The VFX module loads its Blender GLB assets in the background;
// until it is ready, trigger() does nothing and the old effects stay visible.
import * as THREE from 'three';
import { createAbilityVFX } from './vfx/index.js';

export function createAbilityFx({ renderer, scene, camera, enemies, player, groundAt = null }) {
  let vfx = null, weaponDensity = null;
  // The VFX module wants objects with a .position Vector3.
  const playerObj = { position: new THREE.Vector3(), facing: new THREE.Vector3(0, 0, 1) };
  const sync = () => {
    playerObj.position.set(player.pos.x, player.pos.y || 0, player.pos.z);
    const vx = player.vel?.x || 0, vz = player.vel?.z || 0;
    if (vx * vx + vz * vz > 0.04) playerObj.facing.set(vx, 0, vz).normalize();
  };
  // Pooled enemy adapters so enemy lookups do not allocate every call.
  const adapters = new WeakMap();
  const enemyObjs = () => {
    const out = [];
    for (const e of enemies.list) {
      if (!e.alive) continue;
      let a = adapters.get(e);
      if (!a) { a = { position: new THREE.Vector3(), src: e }; adapters.set(e, a); }
      a.position.set(e.x, e.group?.position?.y || 0, e.z);
      out.push(a);
    }
    return out;
  };

  const ready = createAbilityVFX({ renderer, scene, camera, post: false })
    .then((v) => { vfx = v; v.setEnemyProvider(enemyObjs); if (weaponDensity !== null) v.weaponDensity = weaponDensity; return v; })
    .catch((err) => { console.warn('[ability vfx] failed to load, keeping the old effects', err); return null; });

  const P = (x, z, y = 0) => new THREE.Vector3(x, y, z);
  const enemyObj = (e) => (e ? { position: P(e.x, e.z, e.group?.position?.y || 0), src: e } : null);

  return {
    ready,
    get loaded() { return !!vfx; },
    player: playerObj,
    P,
    enemyObj,
    trigger(id, event, data = {}) {
      if (!vfx) return null;
      sync();
      try { return vfx.trigger(id, event, { player: playerObj, groundAt, ...data }); }
      catch (err) { console.warn(`[ability vfx] ${id}.${event}`, err); return null; }
    },
    update(dt) {
      if (!vfx) return;
      sync();
      let n = 0;
      for (const e of enemies.list) if (e.alive) n++;
      vfx.setEnemyCount(n);
      vfx.update(dt);
    },
    /** Unique Weapons: run a weapon effect (same fx kit as the ability effects). */
    weapon(id, event, fn) {
      if (!vfx) return null;
      sync();
      try { return vfx.weapon(id, event, fn); } catch (err) { console.warn(`[ability vfx] weapon ${id}.${event}`, err); return null; }
    },
    /** One-off effect call that is not tied to an ability event. */
    raw(fn) {
      if (!vfx) return;
      sync();
      try { return vfx.raw(fn); } catch (err) { console.warn("[ability vfx] raw", err); }
    },
    /** Weapon effect quality preset (Low / Medium / High). */
    setWeaponQuality(q, reduced = false) {
      weaponDensity = Math.max(0.2, (q?.particles ?? 1) * (reduced ? 0.4 : 1));
      if (vfx) vfx.setWeaponQuality(q, reduced);
    },
    /** Opacity hint for the runner model while Dimension Walker is active. */
    get hints() { return vfx ? vfx.hints : null; },
    clear() { vfx?.clear(); },
  };
}
