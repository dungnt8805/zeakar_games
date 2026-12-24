// Contract board. Pure. Stream 6. Rules: trust-contracts sections 3, 4.
import { reject } from '../core/actions.js';
import { GOOD_IDS } from '../core/ids.js';
import { mulRound, round5 } from '../core/round.js';
import { rand01 } from '../core/rng.js';
import { CAPTAINS } from '../data/captains.js';
import { GOODS } from '../data/goods.js';
import { QUESTS } from '../data/quests.js';
import { ROUTES } from '../data/routes.js';
import { SHIPS } from '../data/ships.js';
import * as T from '../data/trust.js';
import { phaseOf } from './calendar.js';
import { cargoValue, holdFree, owned, removeCargo } from './cargo.js';
import { isSold } from './market.js';
import { isOpen } from './ports.js';
import { contractNeed, questNeed, spareUnits } from './quests.js';
import { neighbors, routeBetween, travelDays } from './routes.js';
import { shipStats } from './ship.js';
import { addTrust, hasTier, tierAt, trustChange } from './trust.js';

/** @typedef {import('../core/types.js').State} State */
/** @typedef {import('../core/types.js').Contract} Contract */
/** @typedef {import('../core/types.js').Reject} Reject */
/** @typedef {import('../core/types.js').Emit} Emit */
/** @typedef {Contract & {blocked: Reject | null}} Offer */

const boardOf = day => Math.floor((day - 1) / T.BOARD_DAYS);
/** Last day of the board that hangs today. @param {number} day @returns {number} */
export const boardEnd = day => (boardOf(day) + 1) * T.BOARD_DAYS;
const pick = (list, r) => list[Math.floor(r * list.length)];
const isConsign = c => c.templateId === 'contract_consign';

/** Goods no contract brings to a port: a quest delivers them there, or a report there opens their home port. Done or not, so no card changes. */
const storyGood = (goodId, to) => Object.values(QUESTS).some(q => q.turnInPortId === to && q.opens.includes(GOODS[goodId].madeAt)
  || Object.values(q.steps).some(s => s.type === 'deliver' && s.goodId === goodId && s.portId === to));

/** @param {State} state @param {Contract} c */
function acceptBlock(state, c) {
  if (!isConsign(c) && state.contracts.filter(x => !isConsign(x)).length >= T.MAX_ACTIVE) return reject('slotsFull');
  const n = c.sealed ? c.slots - holdFree(state) : 0;
  return n > 0 ? reject('needSpace', { n }) : null;
}

/** Offers at any open port today, consignment first; rewards already include the captain factor. A sealed one that the current ship, sailing directly today, would
 * bring too late is not listed; a faster ship brings it back while the board hangs.
 * @param {State} state @param {string} [portId] @returns {Offer[]} */
export function offers(state, portId = state.portId) {
  if (!isOpen(state, portId)) return [];
  const { seed, day, coins, takenOffers } = state, board = boardOf(day), tier = T.TIERS[tierAt(state, portId)], phase = phaseOf(day);
  const near = neighbors(state, portId), made = GOOD_IDS.filter(id => GOODS[id].madeAt === portId), { upkeep } = SHIPS[state.shipId];
  const routeTo = toPortId => ROUTES[/** @type {string} */ (routeBetween(portId, toPortId))];
  const add = (templateId, contractId, toPortId, goodId, qty, slots, reward, days) => {
    if (templateId !== 'contract_procure' && travelDays(portId, toPortId, phase, shipStats(state).speed) > days) return;
    const c = {
      contractId, templateId, fromPortId: portId, toPortId, goodId, qty, slots, sealed: templateId !== 'contract_procure',
      rewardCoin: mulRound(round5(reward), CAPTAINS[state.captainId].contractRewardMul), trustDelta: T.CONTRACT_TRUST[templateId], due: day + days,
    };
    list.push({ ...c, blocked: acceptBlock(state, c) });
  };
  const list = /** @type {Offer[]} */ ([]);

  // The way out without money or goods.
  if (coins + cargoValue(state) < T.CONSIGN_FLOOR + T.CONSIGN_FLOOR_DAYS * upkeep && !Object.keys(state.cargo).length && !state.contracts.some(isConsign)) {
    const to = pick(near, rand01(`${seed}|consign|${portId}|${day}`)), { refDays } = routeTo(to);
    add('contract_consign', `consign|${portId}|${day}`, to, made[0], Math.floor(T.CONSIGN_SLOTS / GOODS[made[0]].bulk), T.CONSIGN_SLOTS,
      T.CONSIGN_BASE + refDays * (T.CONSIGN_PER_DAY + upkeep), refDays + T.CONSIGN_SLACK);
  }
  for (const slot of hasTier(state, portId, T.RUSH_TIER) ? [0, 1, 2] : [0, 1]) {
    const id = `${portId}|${board}|${slot}`, key = k => rand01(`${seed}|contract|${id}|${k}`);
    if (takenOffers.board === board && takenOffers.ids.includes(id)) continue;
    // Slot 1 is procurement, the others are sealed.
    const to = slot === 1 ? portId : pick(near, key('dest'));
    const goodId = pick((slot === 1 ? GOOD_IDS.filter(g => !GOODS[g].soldAt.includes(portId) && isOpen(state, GOODS[g].madeAt)) : made).filter(g => !storyGood(g, to)), key('good'));
    const { bulk, base } = GOODS[goodId], most = Math.floor(tier.slots / bulk);
    if (slot === 1) {
      const qty = Math.max(1, Math.min(most, Math.floor(tier.procureCap / base[portId])));
      add('contract_procure', id, portId, goodId, qty, qty * bulk, qty * base[portId] * T.PROCURE_MULT, T.PROCURE_DAYS);
      continue;
    }
    const { dist, refDays } = routeTo(to), slots = most * bulk;
    const reward = (T.REWARD_BASE + slots * dist / 10 * tier.rate) * (0.9 + 0.2 * key('reward'));
    if (slot) add('contract_rush', id, to, goodId, most, slots, reward * T.RUSH_MULT, travelDays(portId, to, phase, T.RUSH_SPEED));
    else add('contract_deliver', id, to, goodId, most, slots, reward, refDays + T.DELIVER_SLACK);
  }
  return list;
}

/** Goods that the quest, or a contract due before this one, needs do not count as already there in the number still needed; they can be handed over all the same.
 * @param {State} state @param {string} contractId an accepted contract @returns {Reject | null} null = can be handed over now */
export function handOverBlock(state, contractId) {
  const c = state.contracts.find(x => x.contractId === contractId);
  // Sealed goods are delivered by arriving.
  if (!c || c.sealed || state.day > c.due) return reject('invalid');
  if (c.toPortId !== state.portId) return reject('wrongPort', { portId: c.toPortId });
  const have = owned(state, c.goodId);
  if (have >= c.qty) return null;
  const earlier = state.contracts.filter(x => state.day <= x.due).sort((a, b) => a.due - b.due), before = { ...state, contracts: earlier.slice(0, earlier.indexOf(c)) };
  return reject('missingGoods', { n: c.qty - spareUnits(before, c.goodId) });
}

/** Who else needs the goods that a hand-over would use: the quest, else another open contract. Only advice. Pure.
 * @param {State} state @param {string} goodId @param {number} qty units to hand over @param {string} [contractId] the contract that gets them; without it the quest gets them
 * @returns {{by: 'quest' | 'contract', n: number, portId: string} | null} */
export function usesPromised(state, goodId, qty, contractId) {
  const left = owned(state, goodId) - qty, task = contractId ? questNeed(state, goodId) : null;
  if (task && left < task.n) return { by: 'quest', ...task };
  const order = contractNeed({ ...state, contracts: state.contracts.filter(c => c.contractId !== contractId) }, goodId);
  return order && left < order.total + (task?.n ?? 0) ? { by: 'contract', n: order.n, portId: order.portId } : null;
}

/** What the accepted contracts pay for landing at a port on a day: sealed ones by themselves, procurement when the goods that the quest does not need are
 * enough, earliest due first. gain = coins less the cost of the procured goods. Pure.
 * @param {State} state @param {string} portId @param {number} day @returns {{coins: number, gain: number}} */
export function tripReward(state, portId, day) {
  const hold = { ...state, cargo: Object.fromEntries(Object.entries(state.cargo).map(([id, stack]) => [id, { ...stack }])) };
  let coins = 0, cost = 0;
  for (const c of state.contracts.filter(x => x.toPortId === portId && day <= x.due).sort((a, b) => a.due - b.due)) {
    if (!c.sealed) {
      if (owned(hold, c.goodId) - (questNeed(state, c.goodId)?.n ?? 0) < c.qty) continue;
      cost += removeCargo(hold, c.goodId, c.qty);
    }
    coins += c.rewardCoin;
  }
  return { coins, gain: coins - cost };
}

/** The most contracts that one route from a port and day can keep; of equally many, those due first, then listed first. Follows every chain of trips day
 * by day. Goods that are missing, after what the quest needs, wait for a port that sells them, the first included. Money and hold are left out.
 * @param {State} state @param {Contract[]} list @param {string} [from] @param {number} [start] @returns {Contract[]} those kept, in list order */
export function bestRoute(state, list, from = state.portId, start = state.day) {
  const order = [...list].reverse().sort((a, b) => b.due - a.due);
  const { speed } = shipStats(state), size = list.length, all = (1 << size) - 1;
  const spare = order.map(c => owned(state, c.goodId) - (questNeed(state, c.goodId)?.n ?? 0));
  const worth = set => order.reduce((sum, _, k) => sum + (set >> k & 1) * (all + 1), set);
  // A plan is bits: the contracts kept, the one due first highest, then those whose goods were on sale along the way.
  const days = Array.from({ length: Math.max(1, ...list.map(c => c.due - start + 1)) }, (_, i) => new Map(i ? [] : [[from, new Set([0])]]));
  let best = 0;
  for (const [i, ports] of days.entries()) {
    const day = start + i;
    for (const [port, plans] of ports) {
      const sold = order.reduce((bits, c, k) => (isSold(state, port, c.goodId) ? bits | 1 << size + k : bits), 0);
      let now = [...new Set([...plans].map(p => p | sold))];
      order.forEach((c, k) => {
        if (c.toPortId !== port || day > c.due) return;
        const free = p => order.reduce((n, x, j) => (!x.sealed && x.goodId === c.goodId && p >> j & 1 ? n - x.qty : n), spare[k]);
        // Goods aboard may wait for another contract.
        now = now.flatMap(p => (p >> k & 1 ? p : c.sealed || p >> size + k & 1 ? p | 1 << k : free(p) >= c.qty ? [p, p | 1 << k] : p));
      });
      for (const p of now) if (worth(p & all) > worth(best)) best = p & all;
      if (best === all) return list;
      for (const id of neighbors(state, port)) {
        const next = days[i + travelDays(port, id, phaseOf(day), speed)];
        next?.set(id, new Set([...next.get(id) ?? [], ...now]));
      }
    }
  }
  return list.filter(c => best >> order.indexOf(c) & 1);
}

/** The contract that an offer would cost: null when one route keeps it and as many others as before. Only advice. Pure.
 * @param {State} state @param {Contract} offer @returns {Contract | null} */
export function costOfAccepting(state, offer) {
  // Consignment, the way out without money, does not cost a contract whose goods cannot be paid for.
  const held = state.contracts.filter(c => !isConsign(offer) || c.sealed || (c.qty - owned(state, c.goodId)) * GOODS[c.goodId].ref <= state.coins);
  const kept = bestRoute(state, [...held, offer]), before = kept.length > held.length ? [] : bestRoute(state, held);
  if (kept.length > before.length) return null;
  return [offer, ...before].find(c => !kept.includes(c)) ?? null;
}

/** Takes a contract off the list, then pays or punishes. @param {State} draft @param {Contract} c @param {boolean} kept @param {Emit} emit */
function close(draft, c, kept, emit) {
  const trustDelta = kept ? c.trustDelta : T.MISSED_TRUST;
  draft.contracts = draft.contracts.filter(x => x !== c);
  if (kept) draft.coins += c.rewardCoin;
  emit(kept ? 'contractCompleted' : 'contractFailed', { contractId: c.contractId, templateId: c.templateId, portId: c.fromPortId, rewardCoin: c.rewardCoin, trustDelta: trustChange(draft, c.fromPortId, trustDelta) });
  addTrust(draft, c.fromPortId, trustDelta, kept ? 'contract' : 'contractFailed', emit);
}

/** Arrival steps: delivers sealed contracts for this port, then fails overdue ones. @param {State} draft @param {Emit} emit */
export function settleArrival(draft, emit) {
  for (const c of draft.contracts.filter(x => x.sealed && x.toPortId === draft.portId && draft.day <= x.due)) close(draft, c, true, emit);
  for (const c of draft.contracts.filter(x => draft.day > x.due)) close(draft, c, false, emit);
}

/** @type {import('../core/types.js').ActionTable} */
export const actions = {
  'guild.accept': {
    check(state, { contractId }) {
      const offer = offers(state).find(o => o.contractId === contractId);
      return offer ? offer.blocked : reject('invalid');
    },
    apply(draft, { contractId }, emit) {
      const { blocked, ...c } = /** @type {Offer} */ (offers(draft).find(o => o.contractId === contractId)), board = boardOf(draft.day);
      draft.contracts.push(c);
      if (!isConsign(c)) draft.takenOffers = { board, ids: [...(draft.takenOffers.board === board ? draft.takenOffers.ids : []), contractId] };
      emit('contractAccepted', { contractId, templateId: c.templateId, portId: c.fromPortId, rewardCoin: c.rewardCoin });
    },
    list: state => offers(state).filter(o => !o.blocked).map(({ contractId }) => ({ type: 'guild.accept', contractId })),
  },
  'guild.handOver': {
    check: (state, { contractId }) => handOverBlock(state, contractId),
    apply(draft, { contractId }, emit) {
      const c = /** @type {Contract} */ (draft.contracts.find(x => x.contractId === contractId));
      removeCargo(draft, c.goodId, c.qty);
      close(draft, c, true, emit);
    },
    list: state => state.contracts.filter(c => !handOverBlock(state, c.contractId)).map(({ contractId }) => ({ type: 'guild.handOver', contractId })),
  },
};
