// The only rounding rule in the game (closes C-15). LOCKED. Keep the order of operations: other orders change results.
// `+ 0` turns -0 into 0 so saved state and tests compare equal.

/** Prices paid, fees, debts. */
export const ceilE = x => Math.ceil(x - 1e-6) + 0;
/** Prices received, net worth. */
export const floorE = x => Math.floor(x + 1e-6) + 0;
/** Contract rewards. */
export const round5 = x => 5 * Math.round(x / 5);
/** An integer times a captain or quest factor: contract reward, upkeep, trust. */
export const mulRound = (n, factor) => Math.round(n * factor);
/** hull and hold after an upgrade; add is 0, 0.15, 0.3... Matches every cell of ECONOMY_TABLES section 6. */
export const statInt = (base, add) => Math.round(base * (1 + add));
/** speed after an upgrade, one decimal. */
export const statTenth = (base, add) => Math.round(base * (1 + add) * 10) / 10;
/** firepower after an upgrade, never rounded by rules. */
export const statReal = (base, add) => base * (1 + add);
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
