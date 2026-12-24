// Ship stats, repair, upgrades, swap. Pure. Stream 7. Rules: ships-upgrades.
import { reject } from '../core/actions.js';
import { SHIP_IDS, UPGRADE_IDS } from '../core/ids.js';
import { ceilE, floorE, statInt, statReal, statTenth } from '../core/round.js';
import { HULL_WEAK, SHIPS, TRADE_IN, UPGRADES } from '../data/ships.js';
import { holdUsed } from './cargo.js';
import { hasTier } from './trust.js';

/** @typedef {import('../core/types.js').State} State */
/** @typedef {import('../core/types.js').Reject} Reject */
/** @typedef {{hull: number, speed: number, hold: number, firepower: number}} Stats hull is the maximum; no captain factor */
const MAX_LEVEL = 3;

/** @param {string} shipId @param {Record<string, number>} upgrades @returns {Stats} */
export function statsFor(shipId, upgrades) {
  const base = SHIPS[shipId], add = id => UPGRADES[id].add[upgrades[id]];
  return {
    hull: statInt(base.hull, add('upg_hull')), speed: statTenth(base.speed, add('upg_sail')),
    hold: statInt(base.hold, add('upg_hold')), firepower: statReal(base.firepower, add('upg_cannon')),
  };
}
/** @param {State} state @returns {Stats} */
export function shipStats(state) { return statsFor(state.shipId, state.upgrades); }
/** Below HULL_WEAK. @param {State} state @returns {boolean} */
export function hullWeak(state) { return state.hull / shipStats(state).hull < HULL_WEAK; }

const short = (state, cost) => (state.coins < cost ? reject('needCoins', { n: cost - state.coins }) : null);

/** All missing points, or as many as the coins pay for. @param {State} state @returns {{n: number, cost: number, blocked: Reject | null}} */
export function repairQuote(state) {
  const rate = SHIPS[state.shipId].repairRate, missing = shipStats(state).hull - state.hull;
  if (missing <= 0) return { n: 0, cost: 0, blocked: reject('hullSound') };
  const n = ceilE(missing * rate) <= state.coins ? missing : floorE(state.coins / rate);
  return { n, cost: ceilE(n * rate), blocked: n ? null : short(state, ceilE(rate)) };
}
/** @param {State} state @param {string} upgradeId @returns {{level: number, cost: number, from: number, to: number, blocked: Reject | null}} from, to = value of the stat */
export function upgradeQuote(state, upgradeId) {
  if (!UPGRADE_IDS.includes(upgradeId)) return { level: 0, cost: 0, from: 0, to: 0, blocked: reject('invalid') };
  const row = UPGRADES[upgradeId], level = state.upgrades[upgradeId], from = shipStats(state)[row.stat];
  if (level >= MAX_LEVEL) return { level, cost: 0, from, to: from, blocked: reject('maxed') };
  const next = level + 1, cost = row.price[next], tierId = row.tier[next];
  const to = statsFor(state.shipId, { ...state.upgrades, [upgradeId]: next })[row.stat];
  return { level, cost, from, to, blocked: tierId && !hasTier(state, state.portId, tierId) ? reject('needTier', { tierId }) : short(state, cost) };
}
/** @param {State} state @param {string} shipId @returns {{cost: number, stats: Stats, blocked: Reject | null}} cost below 0 = coins back */
export function swapQuote(state, shipId) {
  if (!SHIP_IDS.includes(shipId) || shipId === state.shipId) return { cost: 0, stats: shipStats(state), blocked: reject('invalid') };
  const cost = SHIPS[shipId].price - floorE(TRADE_IN * SHIPS[state.shipId].price), stats = statsFor(shipId, state.upgrades);
  const over = holdUsed(state) - stats.hold;
  return { cost, stats, blocked: over > 0 ? reject('tooMuchCargo', { n: over }) : short(state, cost) };
}

/** @param {State} draft @param {number} cost @param {string} cause @param {import('../core/types.js').Emit} emit */
function pay(draft, cost, cause, emit) {
  const before = draft.coins;
  draft.coins = before - cost;
  emit('coinChanged', { before, after: draft.coins, cause });
}

/** @type {import('../core/types.js').ActionTable} */
export const actions = {
  'shipyard.repair': {
    check: state => repairQuote(state).blocked,
    apply(draft, _, emit) {
      const { n, cost } = repairQuote(draft), hullBefore = draft.hull;
      draft.hull += n;
      emit('shipRepaired', { hullBefore, hullAfter: draft.hull });
      pay(draft, cost, 'repair', emit);
    },
    list: state => (repairQuote(state).blocked ? [] : [{ type: 'shipyard.repair' }]),
  },
  'shipyard.upgrade': {
    check: (state, { upgradeId }) => upgradeQuote(state, upgradeId).blocked,
    apply(draft, { upgradeId }, emit) {
      const { level, cost, from, to } = upgradeQuote(draft, upgradeId);
      draft.upgrades[upgradeId] = level + 1;
      // A sound hull stays sound; a damaged one keeps the same damage.
      if (upgradeId === 'upg_hull') draft.hull += to - from;
      emit('upgradeBought', { upgradeId, level: level + 1 });
      pay(draft, cost, 'upgrade', emit);
    },
    list: state => UPGRADE_IDS.filter(id => !upgradeQuote(state, id).blocked).map(upgradeId => ({ type: 'shipyard.upgrade', upgradeId })),
  },
  'shipyard.swap': {
    check: (state, { shipId }) => swapQuote(state, shipId).blocked,
    apply(draft, { shipId }, emit) {
      const { cost, stats } = swapQuote(draft, shipId), fromShipId = draft.shipId;
      draft.shipId = shipId;
      draft.hull = stats.hull;
      emit('shipChanged', { fromShipId, toShipId: shipId });
      pay(draft, cost, 'ship', emit);
    },
    list: state => SHIP_IDS.filter(id => !swapQuote(state, id).blocked).map(shipId => ({ type: 'shipyard.swap', shipId })),
  },
};
