// Ships and upgrades. Stream 7. Numbers: ECONOMY_TABLES section 6.
const table = rows => Object.freeze(Object.fromEntries(rows.map(([id, row]) => [id, Object.freeze(row)])));
const ship = (id, price, hull, speed, hold, firepower, upkeep, repairRate) => [id, { price, hull, speed, hold, firepower, upkeep, repairRate }];
const branch = (id, stat, add, price) => [id, { stat, add: [0, ...add], price: [0, ...price], tier: [null, null, 'trust_regular', 'trust_friend'] }];

/** @type {Readonly<Record<string, {price: number, hull: number, speed: number, hold: number, firepower: number, upkeep: number, repairRate: number}>>} */
export const SHIPS = table([
  ship('reed_skiff', 300, 80, 10, 20, 8, 4, 0.5),
  ship('swallow_runner', 900, 110, 14, 32, 11, 12, 1),
  ship('whale_barge', 3600, 170, 8, 60, 13, 20, 1.25),
]);
/** add[level] and price[level] for level 0..3; level 0 is 0; tier[level] = tier needed at the docked port.
 * add is the total at that level, on the base stat of the ship in use.
 * @type {Readonly<Record<string, {stat: string, add: number[], price: number[], tier: (string | null)[]}>>} */
export const UPGRADES = table([
  branch('upg_hull', 'hull', [0.15, 0.3, 0.45], [180, 700, 2200]),
  branch('upg_sail', 'speed', [0.06, 0.12, 0.18], [200, 750, 2300]),
  branch('upg_hold', 'hold', [0.2, 0.4, 0.6], [250, 900, 2800]),
  branch('upg_cannon', 'firepower', [0.15, 0.3, 0.45], [200, 750, 2300]),
]);
/** Share of the old ship's price that counts towards the new one. */
export const TRADE_IN = 0.6;
/** Below this share of the maximum the game suggests a repair. */
export const HULL_WEAK = 0.35;
