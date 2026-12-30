// Chest reward logic only. Animations live in chest-view.js and never influence the result.
import { DROP_TABLE } from './config.js';

export function validateTable(table = DROP_TABLE) {
  const total = table.reduce((a, r) => a + r.chance, 0);
  if (table.length === 0) return 0;
  if (Math.abs(total - 100) > 1e-9) throw new Error(`Chest table adds up to ${total}%, not 100%`);
  if (new Set(table.map((r) => r.id)).size !== table.length) throw new Error('Chest table lists a weapon twice');
  if (table.some((r) => !(r.chance > 0))) throw new Error('Chest table has a chance that is not above 0');
  return total;
}

function secureRandom() {
  const c = globalThis.crypto;
  if (!c?.getRandomValues) return Math.random();
  const b = new Uint32Array(2);
  c.getRandomValues(b);
  return (b[0] * 2 ** 21 + (b[1] >>> 11)) / 2 ** 53;
}

/** One weighted roll, exactly the displayed odds: no pity, no streak breaking, no hidden weights. */
export function rollWeapon(table = DROP_TABLE, rng = secureRandom) {
  let x = rng() * table.reduce((a, r) => a + r.chance, 0);
  for (const row of table) { if (x < row.chance) return row.id; x -= row.chance; }
  return table[table.length - 1].id;
}

export const chanceOf = (id, table = DROP_TABLE) => table.find((r) => r.id === id)?.chance ?? 0;

/** Spend one chest, roll once, apply the reward once. Returns null when there is no chest. */
export function openChest(inventory, { table = DROP_TABLE, rng } = {}) {
  if (!table || table.length === 0) return null;
  if (!inventory.spendChest()) return null;
  return inventory.grant(rollWeapon(table, rng));
}
