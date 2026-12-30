// Ownership, levels, equipped weapon, chests, settings and saving.
// Own localStorage key, like the game's best score and settings, so older saves are untouched.
import { CHESTS, DEFAULT_KEYS, DROP_TABLE, QUALITY } from './config.js';
import { clampLevel, stageOf, milestone } from './progression.js';

export const SAVE_KEY = 'mote-runner-weapons';
const IDS = new Set(DROP_TABLE.map((r) => r.id));
const HISTORY = 50;

/** The original sword is free and always usable; it is not in `owned` until picked up. */
export const ORIGINAL_WEAPON = 'sword';
export const isOriginalWeapon = (id) => id === ORIGINAL_WEAPON;
export const isOwnedOrOriginal = (owned, id) => isOriginalWeapon(id) || !!owned[id];

export function createInventory(storage = globalThis.localStorage) {
  const data = { v: 1, owned: {}, equipped: null, chests: CHESTS.starter, opened: 0, history: [], cooldowns: {}, keys: { ...DEFAULT_KEYS }, quality: 'high' };
  const listeners = new Set();

  function load() {
    let raw;
    try { raw = JSON.parse(storage?.getItem(SAVE_KEY) ?? 'null'); } catch { raw = null; }
    if (!raw || typeof raw !== 'object') return;
    for (const [id, w] of Object.entries(raw.owned || {})) if (IDS.has(id)) data.owned[id] = { level: clampLevel(w?.level) };
    data.equipped = isOwnedOrOriginal(data.owned, raw.equipped) ? raw.equipped : null;
    if (!data.equipped) data.equipped = ORIGINAL_WEAPON;
    const whole = (v, d) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
    data.chests = whole(raw.chests, CHESTS.starter);
    data.opened = whole(raw.opened, 0);
    if (Array.isArray(raw.history)) data.history = raw.history.filter((h) => IDS.has(h?.id)).slice(0, HISTORY);
    for (const [id, t] of Object.entries(raw.cooldowns || {})) if (data.owned[id] && Number.isFinite(t) && t > 0) data.cooldowns[id] = t;
    for (const k of Object.keys(DEFAULT_KEYS)) if (typeof raw.keys?.[k] === 'string') data.keys[k] = raw.keys[k];
    if (QUALITY[raw.quality]) data.quality = raw.quality;
  }
  function save() {
    // Stage and unlocked abilities follow from the level; they are written for readability, never read back.
    const owned = {};
    for (const [id, w] of Object.entries(data.owned)) owned[id] = { level: w.level, stage: stageOf(w.level).index, abilityLevel: w.level };
    try { storage?.setItem(SAVE_KEY, JSON.stringify({ ...data, owned })); return true; } catch { return false; }
  }
  const changed = (what) => { save(); for (const fn of listeners) fn(what); };
  load();
  if (!data.equipped) data.equipped = ORIGINAL_WEAPON;

  return {
    data, save,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    owns: (id) => !!data.owned[id],
    level: (id) => data.owned[id]?.level ?? 0,
    get equipped() { return data.equipped; },
    get chests() { return data.chests; },
    addChests(n) { data.chests += n; changed('chests'); },
    spendChest() { if (data.chests < 1) return false; data.chests -= 1; data.opened += 1; save(); return true; },
    /** New weapon: unlock at level 1. Owned weapon: +1 level. Never a second copy, never a lower level. */
    grant(id) {
      if (!IDS.has(id)) throw new Error(`Unknown weapon ${id}`);
      const from = data.owned[id]?.level ?? 0, to = from + 1;
      data.owned[id] = { level: to };
      if (!data.equipped) data.equipped = id;
      data.history.unshift({ id, level: to, at: Date.now() });
      data.history.length = Math.min(data.history.length, HISTORY);
      changed('grant');
      return { id, isNew: from === 0, from, to, milestone: from ? milestone(from, to) : null };
    },
    equip(id) { if (id !== null && !isOwnedOrOriginal(data.owned, id)) return false; data.equipped = id; changed('equip'); return true; },
    setCooldown(id, t) { if (t > 0) data.cooldowns[id] = Math.round(t * 10) / 10; else delete data.cooldowns[id]; },
    setKey(action, code) { data.keys[action] = code; changed('settings'); },
    setQuality(q) { if (QUALITY[q]) { data.quality = q; changed('settings'); } },
  };
}
