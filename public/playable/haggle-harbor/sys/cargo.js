// The hold. Pure. Stream 3. Everyone changes cargo through this file.
import { GOOD_IDS } from '../core/ids.js';
import { GOODS } from '../data/goods.js';
import { shipStats } from './ship.js';

/** @typedef {import('../core/types.js').State} State */
/** @typedef {(state: State) => number} Count */
/** Sum over own goods of qty times a GOODS column. */
const total = (state, column) => Object.entries(state.cargo).reduce((n, [id, { qty }]) => n + qty * GOODS[id][column], 0);

/** Own and sealed slots. @type {Count} */
export function holdUsed(state) { return sealedSlots(state) + total(state, 'bulk'); }
/** Slots of sealed contract goods. @type {Count} */
export function sealedSlots(state) { return state.contracts.reduce((n, c) => n + (c.sealed ? c.slots : 0), 0); }
/** Hold size minus holdUsed. @type {Count} */
export function holdFree(state) { return shipStats(state).hold - holdUsed(state); }
/** Own units. @type {(state: State, goodId: string) => number} */
export function owned(state, goodId) { return state.cargo[goodId]?.qty ?? 0; }
/** Own cargo in reference prices. @type {Count} */
export function cargoValue(state) { return total(state, 'ref'); }
/** Own goods, cheapest per slot first (jettison order), ties in GLOSSARY order. @param {State} state @returns {import('../core/types.js').Stack[]} */
export function dropOrder(state) {
  const perSlot = ({ goodId }) => GOODS[goodId].ref / GOODS[goodId].bulk;
  return GOOD_IDS.filter(id => state.cargo[id]).map(goodId => ({ goodId, qty: state.cargo[goodId].qty })).sort((a, b) => perSlot(a) - perSlot(b));
}
/** Cost that leaves with qty units (trading-market section 3.5). @type {(state: State, goodId: string, qty: number) => number} */
export function costOut(state, goodId, qty) {
  const { qty: have, cost } = state.cargo[goodId] ?? { qty: 0, cost: 0 };
  return qty >= have ? cost : Math.round(cost * qty / have);
}
/** Adds what fits, with that part of the total cost; returns the units added. @type {(draft: State, goodId: string, qty: number, cost: number) => number} */
export function addCargo(draft, goodId, qty, cost) {
  const n = Math.min(qty, Math.floor(holdFree(draft) / GOODS[goodId].bulk));
  if (n <= 0) return 0;
  const stack = draft.cargo[goodId] ??= { qty: 0, cost: 0 };
  stack.qty += n;
  stack.cost += Math.round(cost * n / qty);
  return n;
}
/** Takes out at most what is owned; returns the cost that left. @type {(draft: State, goodId: string, qty: number) => number} */
export function removeCargo(draft, goodId, qty) {
  const out = costOut(draft, goodId, qty), stack = draft.cargo[goodId];
  if (!stack) return 0;
  stack.cost -= out;
  if ((stack.qty -= qty) <= 0) delete draft.cargo[goodId];
  return out;
}
