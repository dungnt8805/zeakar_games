// Price book. Pure. Stream 4. Rules: port-services section 4.
import { GOOD_IDS, PORT_IDS } from '../core/ids.js';
import { floorE } from '../core/round.js';
import { GOODS } from '../data/goods.js';
import { phaseStart } from './calendar.js';
import { costOut } from './cargo.js';
import { bidPrice, fairFactor } from './market.js';
import { spareUnits } from './quests.js';
import { earliestArrival } from './routes.js';

/** @typedef {import('../core/types.js').State} State */
/** Notes today's bid price of all 10 goods at the docked port. @param {State} draft */
export function recordPort(draft) {
  const { portId, day } = draft;
  draft.ledger[portId] = Object.fromEntries(GOOD_IDS.map(goodId => [goodId, { sell: bidPrice(draft, portId, goodId), day, source: 'seen' }]));
}
/** Best noted price at another port; one noted at a fair that is over before the ship can be there is left out. @param {State} state @param {string} goodId @returns {{portId: string, price: number, day: number} | null} */
export function bestKnown(state, goodId) {
  let best = null;
  for (const portId of PORT_IDS) {
    const cell = state.ledger[portId]?.[goodId];
    if (!cell || portId === state.portId || cell.sell <= (best?.price ?? 0)) continue;
    const there = earliestArrival(state, state.portId, portId, state.day) ?? state.day;
    if (fairFactor(portId, goodId, there) >= fairFactor(portId, goodId, cell.day)) best = { portId, price: cell.sell, day: cell.day };
  }
  return best;
}
/** Noted before the current phase began. @param {State} state @param {string} portId @param {string} goodId @returns {boolean} */
export function isOld(state, portId, goodId) {
  const cell = state.ledger[portId]?.[goodId];
  return Boolean(cell) && cell.day < phaseStart(state.day);
}
/** voyage.cargo: spare cargo sold at noted prices of a port, minus cost. A fair price is moved to the day of arrival. Goods without a noted price there are left out.
 * @param {State} state @param {string} portId @param {number} [day] @returns {number | null} null when nothing counts */
export function cargoEstimate(state, portId, day = state.day) {
  let sum = null;
  for (const goodId of Object.keys(state.cargo)) {
    const cell = state.ledger[portId]?.[goodId], qty = spareUnits(state, goodId);
    if (!cell || !qty) continue;
    const price = cell.sell * fairFactor(portId, goodId, day) / fairFactor(portId, goodId, cell.day);
    sum = (sum ?? 0) - costOut(state, goodId, qty);
    for (let i = 0; i < qty; i++) sum += Math.max(0, floorE(price * (1 - i / GOODS[goodId].depth)));
  }
  return sum;
}
/** Contracts and debts, nearest due day first. portId is where to go: the target of a contract, the lender of a debt. @param {State} state
 * @returns {{kind: 'contract' | 'debt', due: number, portId: string, contractId?: string, amount?: number}[]} */
export function promises(state) {
  /** @type {ReturnType<typeof promises>} */
  const list = state.contracts.map(c => ({ kind: 'contract', due: c.due, portId: c.toPortId, contractId: c.contractId }));
  for (const portId of PORT_IDS) if (state.debts[portId]) list.push({ kind: 'debt', due: state.debts[portId].due, portId, amount: state.debts[portId].amount });
  return list.sort((a, b) => a.due - b.due);
}
/** One line of the price table, port by port. low and high are set only when two noted prices differ.
 * @param {State} state @param {string} goodId @returns {{cells: Record<string, import('../core/types.js').LedgerCell>, low: string | null, high: string | null}} */
export function priceRow(state, goodId) {
  const cells = /** @type {any} */ ({});
  for (const portId of PORT_IDS) if (state.ledger[portId]?.[goodId]) cells[portId] = state.ledger[portId][goodId];
  const known = Object.keys(cells), by = (/** @type {number} */ sign) => known.reduce((a, b) => (sign * (cells[b].sell - cells[a].sell) > 0 ? b : a), known[0]);
  const low = known.length ? by(-1) : null, high = known.length ? by(1) : null;
  return low && high && cells[low].sell < cells[high].sell ? { cells, low, high } : { cells, low: null, high: null };
}
/** Last day on which something was noted at a port. @param {State} state @param {string} portId @returns {number | null} */
export function notedDay(state, portId) {
  const days = Object.values(state.ledger[portId] ?? {}).map(cell => cell.day);
  return days.length ? Math.max(...days) : null;
}
/** Reactor: goodsBought, goodsSold and trustChanged at the docked port call recordPort. @param {State} draft @param {import('../core/types.js').GameEvent} event @param {import('../core/types.js').Emit} emit */
export function onEvent(draft, event, emit) {
  void emit;
  const priced = event.type === 'goodsBought' || event.type === 'goodsSold' || (event.type === 'trustChanged' && event.portId === draft.portId);
  if (priced) recordPort(draft);
}
