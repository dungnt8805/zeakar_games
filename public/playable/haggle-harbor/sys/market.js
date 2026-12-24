// Prices and trading. Pure. Stream 3. Rules: trading-market.
import { reject } from '../core/actions.js';
import { GOOD_IDS } from '../core/ids.js';
import { rand01 } from '../core/rng.js';
import { ceilE, floorE } from '../core/round.js';
import { GOODS } from '../data/goods.js';
import { SHIPS, UPGRADES } from '../data/ships.js';
import { TIERS } from '../data/trust.js';
import { fairAt, phaseOf } from './calendar.js';
import { addCargo, cargoValue, costOut, holdFree, holdUsed, owned, removeCargo } from './cargo.js';
import { isOpen } from './ports.js';
import { voyageReserve } from './routes.js';
import { shipStats } from './ship.js';
import { creditState, debtAfter, tierAt } from './trust.js';

/** @typedef {import('../core/types.js').State} State */
/** @typedef {(state: State, portId: string, goodId: string, day?: number) => number} PriceAt any port and day; today when left out */
/** @typedef {{total: number, first: number, last: number}} Quote first, last = unit prices */
// ECONOMY_TABLES section 3
const PRESSURE_MAX = 0.5, RECOVER = 0.92, FAIR_MULT = 1.35, LEVEL_CHEAP = 0.85, LEVEL_DEAR = 1.15;
const NOISE_AMP = 0.08, NOISE_AMP_STORM = 0.16, NOISE_BUCKET = 4, NOISE_CALM = 1;

/** Pressure on a day, with recovery. @type {PriceAt} */
export function pressureAt(state, portId, goodId, day = state.day) {
  let { p: x, day: d } = state.pressure[portId]?.[goodId] ?? { p: 0, day };
  // Day by day, not a power, so that every browser gets the same number.
  for (; d < day; d++) x *= RECOVER;
  return x;
}

/** 1.35 while the great fair at this port wants the good, else 1. The calendar is public, so notes may use it too. @param {string} portId @param {string} goodId @param {number} day @returns {number} */
export function fairFactor(portId, goodId, day) {
  const { catId, madeAt } = GOODS[goodId];
  return madeAt !== portId && fairAt(portId, day) === catId ? FAIR_MULT : 1;
}

/** mid before pressure. */
function basePrice(state, portId, goodId, day) {
  const { base } = GOODS[goodId], k = Math.floor((day - 1) / NOISE_BUCKET), t = ((day - 1) % NOISE_BUCKET) / NOISE_BUCKET;
  const h = i => (i <= NOISE_CALM ? 0 : rand01(`${state.seed}|noise|${portId}|${goodId}|${i}`) * 2 - 1);
  const noise = h(k) * (1 - t) + h(k + 1) * t, amp = phaseOf(day) === 'phase_storm' ? NOISE_AMP_STORM : NOISE_AMP;
  return base[portId] * fairFactor(portId, goodId, day) * (1 + amp * noise);
}

/** Each call of the result prices one more unit; x = pressure after it. Buying is priced before the push and selling after it,
 * so a unit bought and sold back loses the spread. @type {(state: State, portId: string, goodId: string, side: 'buy' | 'sell', day?: number) => () => {price: number, x: number}} */
export function unitPrices(state, portId, goodId, side, day = state.day) {
  const base = basePrice(state, portId, goodId, day), { spread } = TIERS[tierAt(state, portId)], step = 1 / GOODS[goodId].depth;
  let x = pressureAt(state, portId, goodId, day), price;
  return () => {
    if (side === 'buy') { price = ceilE(base * (1 + x) * (1 + spread)); x = Math.min(PRESSURE_MAX, x + step); }
    else { x = Math.max(-PRESSURE_MAX, x - step); price = floorE(base * (1 + x) * (1 - spread)); }
    return { x, price: Math.max(1, price) };
  };
}

/** mid price including fair, noise and pressure. @type {PriceAt} */
export function midPrice(state, portId, goodId, day = state.day) { return basePrice(state, portId, goodId, day) * (1 + pressureAt(state, portId, goodId, day)); }
/** What the player pays for the first unit. @type {PriceAt} */
export function askPrice(state, portId, goodId, day) { return unitPrices(state, portId, goodId, 'buy', day)().price; }
/** What the player gets for the first unit. @type {PriceAt} */
export function bidPrice(state, portId, goodId, day) { return unitPrices(state, portId, goodId, 'sell', day)().price; }
/** The port sells it and its maker is open. @type {(state: State, portId: string, goodId: string) => boolean} */
export function isSold(state, portId, goodId) { return GOODS[goodId].soldAt.includes(portId) && isOpen(state, GOODS[goodId].madeAt); }

/** qty units at the docked port; x = pressure after them. */
function trade(state, goodId, qty, side) {
  const next = unitPrices(state, state.portId, goodId, side);
  let total = 0, first = 0, last = 0, x = 0;
  for (let i = 0; i < qty; i++) {
    ({ price: last, x } = next());
    first ||= last;
    total += last;
  }
  return { total, first, last, x };
}
/** @type {(state: State, goodId: string, qty: number) => Quote} */
export function quoteBuy(state, goodId, qty) { const { x, ...quote } = trade(state, goodId, qty, 'buy'); return quote; }
/** @type {(state: State, goodId: string, qty: number) => Quote & {costBasis: number, profit: number}} */
export function quoteSell(state, goodId, qty) {
  const { x, ...quote } = trade(state, goodId, qty, 'sell'), costBasis = costOut(state, goodId, qty);
  return { ...quote, costBasis, profit: quote.total - costBasis };
}

/** What may be spent. The fee of the next trip stays in the purse. */
const budgetOf = (state, credit) => (credit ? creditState(state).room : state.coins - voyageReserve(state));

/** The first reason, in the order of ARCHITECTURE section 4. @param {State} state @param {Record<string, any>} trade */
function buyBlock(state, { goodId, qty, credit }) {
  if (!isSold(state, state.portId, goodId)) return reject('notSold');
  if (credit) {
    const { blocked } = creditState(state);
    if (blocked) return blocked;
  }
  if (qty * GOODS[goodId].bulk > holdFree(state)) return reject('holdFull');
  const short = trade(state, goodId, qty, 'buy').total - budgetOf(state, credit);
  // A debt of this visit used up the limit; paying it makes room again.
  return short <= 0 ? null : credit && state.debts[state.portId] ? reject('creditBlocked') : reject('needCoins', { n: short });
}

/** blocked is set when n is 0. @type {(state: State, goodId: string, credit: boolean) => {n: number, blocked: import('../core/types.js').Reject | null}} */
export function maxBuy(state, goodId, credit) {
  const blocked = buyBlock(state, { goodId, qty: 1, credit });
  const room = blocked ? 0 : Math.floor(holdFree(state) / GOODS[goodId].bulk), budget = budgetOf(state, credit), next = unitPrices(state, state.portId, goodId, 'buy');
  let n = 0;
  for (let spent = next().price; n < room && spent <= budget; spent += next().price) n++;
  return { n, blocked };
}

/** @type {(state: State, portId: string, goodId: string) => 'cheap' | 'fair' | 'dear'} */
export function priceLevel(state, portId, goodId) {
  const ratio = midPrice(state, portId, goodId) / GOODS[goodId].avg;
  return ratio < LEVEL_CHEAP ? 'cheap' : ratio > LEVEL_DEAR ? 'dear' : 'fair';
}

/** Rows of screen_market in order: own goods by profit, then what the port sells, its own produce first. @type {(state: State) => string[]} */
export function marketGoods(state) {
  const { portId } = state, rank = id => (owned(state, id) ? 1e9 + quoteSell(state, id, owned(state, id)).profit : Number(GOODS[id].madeAt === portId));
  return GOOD_IDS.filter(id => owned(state, id) || isSold(state, portId, id)).sort((a, b) => rank(b) - rank(a));
}

/** ECONOMY_TABLES section 9. May be below 0. @type {(state: State) => number} */
export function netWorth(state) {
  const sum = list => list.reduce((a, b) => a + b, 0), spent = Object.entries(state.upgrades).flatMap(([id, level]) => UPGRADES[id].price.slice(1, level + 1));
  return floorE(state.coins + 0.6 * SHIPS[state.shipId].price + 0.5 * sum(spent) + cargoValue(state) - sum(Object.values(state.debts).map(d => d.amount)));
}

/** @param {Record<string, any>} action */
const isTrade = ({ goodId, qty }) => GOOD_IDS.includes(goodId) && Number.isSafeInteger(qty) && qty > 0;
/** 1, half and all, without repeats. */
const amounts = max => (max ? [...new Set([1, Math.ceil(max / 2), max])] : []);
/** Writes pressure and visitTrade; returns the fields both events share. */
function settle(draft, goodId, qty, { total, x }, coinBefore) {
  (draft.pressure[draft.portId] ??= {})[goodId] = { p: x, day: draft.day };
  draft.visitTrade += total;
  return { goodId, qty, coinBefore, coinAfter: draft.coins, holdUsed: holdUsed(draft), hold: shipStats(draft).hold };
}

/** @type {import('../core/types.js').ActionTable} */
export const actions = {
  'market.buy': {
    check: (state, a) => (isTrade(a) && typeof a.credit === 'boolean' ? buyBlock(state, a) : reject('invalid')),
    apply(draft, { goodId, qty, credit }, emit) {
      const deal = trade(draft, goodId, qty, 'buy'), { coins } = draft;
      if (credit) draft.debts[draft.portId] = debtAfter(draft, deal.total); else draft.coins -= deal.total;
      addCargo(draft, goodId, qty, deal.total);
      emit('goodsBought', { ...settle(draft, goodId, qty, deal, coins), cost: deal.total, credit });
    },
    list: state => GOOD_IDS.flatMap(goodId => [false, true].flatMap(credit => amounts(maxBuy(state, goodId, credit).n).map(qty => ({ type: 'market.buy', goodId, qty, credit })))),
  },
  'market.sell': {
    check(state, a) {
      const short = isTrade(a) ? a.qty - owned(state, a.goodId) : NaN;
      return short <= 0 ? null : short ? reject('missingGoods', { n: short }) : reject('invalid');
    },
    apply(draft, { goodId, qty }, emit) {
      const deal = trade(draft, goodId, qty, 'sell'), { coins } = draft, costBasis = removeCargo(draft, goodId, qty);
      draft.coins += deal.total;
      emit('goodsSold', { ...settle(draft, goodId, qty, deal, coins), revenue: deal.total, costBasis, profit: deal.total - costBasis });
    },
    list: state => GOOD_IDS.flatMap(goodId => amounts(owned(state, goodId)).map(qty => ({ type: 'market.sell', goodId, qty }))),
  },
};
