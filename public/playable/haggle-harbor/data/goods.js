// Goods and base prices. Stream 3. Numbers: ECONOMY_TABLES section 3.
import { GOOD_IDS, PORT_IDS } from '../core/ids.js';

/** In GOOD_IDS order: group, REF_PRICE, BULK, DEPTH, AVG_PRICE, maker, other sellers, then B in PORT_IDS order. */
const ROWS = [
  ['cat_provisions', 10, 1, 600, 16, 'lotus_float', ['lantern_wharf', 'blue_kiln'], 15, 10, 16, 18, 21],
  ['cat_provisions', 14, 1, 540, 22, 'lantern_wharf', ['lotus_float', 'agar_bay'], 14, 22, 21, 26, 27],
  ['cat_provisions', 12, 2, 360, 22, 'salt_dune', ['lantern_wharf'], 20, 21, 12, 29, 26],
  ['cat_spices', 42, 1, 360, 62, 'agar_bay', ['salt_dune'], 63, 71, 63, 69, 42],
  ['cat_spices', 34, 2, 360, 52, 'blue_kiln', ['lotus_float'], 52, 53, 63, 34, 56],
  ['cat_spices', 120, 2, 100, 168, 'agar_bay', [], 172, 182, 172, 192, 120],
  ['cat_fine', 58, 3, 260, 89, 'blue_kiln', [], 88, 86, 106, 58, 107],
  ['cat_fine', 46, 1, 300, 68, 'lotus_float', ['blue_kiln'], 67, 46, 66, 75, 87],
  ['cat_fine', 17, 2, 330, 28, 'lantern_wharf', ['salt_dune'], 17, 28, 27, 33, 35],
  ['cat_fine', 90, 1, 90, 127, 'salt_dune', ['agar_bay'], 128, 132, 90, 146, 138],
];

/** base = B[port][good]; soldAt = ports that sell it to the player, maker included. @type {Readonly<Record<string, {catId: string, madeAt: string, ref: number, avg: number, bulk: number, depth: number, base: Record<string, number>, soldAt: string[]}>>} */
export const GOODS = Object.freeze(Object.fromEntries(GOOD_IDS.map((id, i) => {
  const [catId, ref, bulk, depth, avg, madeAt, transit, ...prices] = /** @type {any[]} */ (ROWS[i]);
  return [id, Object.freeze({
    catId, madeAt, ref, avg, bulk, depth,
    base: Object.freeze(Object.fromEntries(PORT_IDS.map((p, k) => [p, prices[k]]))),
    soldAt: Object.freeze(PORT_IDS.filter(p => p === madeAt || transit.includes(p))),
  })];
})));
export const START_COINS = 300;
export const BEST_CAP = 10_000_000;
