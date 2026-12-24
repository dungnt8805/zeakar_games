// Trust per port, debts. Pure. Stream 6. Rules: trust-contracts sections 2, 5.
import { reject } from '../core/actions.js';
import { PORT_IDS, TIER_IDS } from '../core/ids.js';
import { ceilE, clamp } from '../core/round.js';
import { CREDIT_DAYS, CREDIT_FEE, CREDIT_TIER, LATE_DAYS, LATE_FIRST, LATE_NEXT, TIERS, TRADE_TRUST, TRUST_MAX } from '../data/trust.js';

/** @typedef {import('../core/types.js').State} State */
/** @typedef {import('../core/types.js').Emit} Emit */
/** @typedef {import('../core/types.js').Reject} Reject */
/** @param {number} points @returns {string} tier ID */
export const tierOf = points => TIER_IDS.findLast(id => points >= TIERS[id].min) ?? TIER_IDS[0];
/** @param {State} state @param {string} [portId] @returns {string} tier ID at a port */
export const tierAt = (state, portId = state.portId) => tierOf(state.trust[portId] ?? 0);
/** @param {State} state @param {string} portId @param {string} tierId @returns {boolean} */
export const hasTier = (state, portId, tierId) => TIER_IDS.indexOf(tierAt(state, portId)) >= TIER_IDS.indexOf(tierId);

/** What delta really changes at a port, after the 0..TRUST_MAX limits. @param {State} state @param {string} portId @param {number} delta @returns {number} */
export const trustChange = (state, portId, delta) => clamp((state.trust[portId] ?? 0) + delta, 0, TRUST_MAX) - (state.trust[portId] ?? 0);

/** Clamped to 0..TRUST_MAX; emits trustChanged when points move. The only writer of state.trust.
 * @param {State} draft @param {string} portId @param {number} delta @param {string} cause one of TRUST_CAUSES @param {Emit} emit @returns {number} real change */
export function addTrust(draft, portId, delta, cause, emit) {
  const before = draft.trust[portId] ?? 0, after = before + trustChange(draft, portId, delta);
  if (after === before) return 0;
  draft.trust[portId] = after;
  emit('trustChanged', { portId, before, after, tierBefore: tierOf(before), tierAfter: tierOf(after), cause });
  return after - before;
}

const owed = principal => ceilE(principal * (1 + CREDIT_FEE));
/** Largest principal whose debt stays within a limit. */
function maxPrincipal(limit) {
  let n = limit;
  while (n > 0 && owed(n) > limit) n--;
  return n;
}

/** Credit at the docked port. room = principal that can still be added. @param {State} state
 * @returns {{available: boolean, blocked: Reject | null, room: number}} available false = tier too low, hide the switch */
export function creditState(state) {
  if (!hasTier(state, state.portId, CREDIT_TIER)) return { available: false, blocked: reject('needTier', { tierId: CREDIT_TIER }), room: 0 };
  const debt = state.debts[state.portId];
  // A ship cannot leave and return on the same day, so a debt dated today belongs to this visit.
  if (Object.values(state.debts).some(d => state.day > d.due) || (debt && debt.day !== state.day)) return { available: true, blocked: reject('creditBlocked'), room: 0 };
  return { available: true, blocked: null, room: Math.max(0, maxPrincipal(TIERS[tierAt(state)].creditLimit) - (debt?.principal ?? 0)) };
}

/** Debt after adding principal; market.buy writes it. @param {State} state @param {number} principal @returns {import('../core/types.js').Debt} */
export function debtAfter(state, principal) {
  const old = state.debts[state.portId], sum = (old?.principal ?? 0) + principal, day = old?.day ?? state.day;
  return { principal: sum, amount: owed(sum), due: old?.due ?? day + CREDIT_DAYS, latePenalties: old?.latePenalties ?? 0, day };
}

/** Cast-off step: trade trust of this visit, then visitTrade = 0. @param {State} draft @param {Emit} emit */
export function settleVisit(draft, emit) {
  const row = TRADE_TRUST.find(([coins]) => draft.visitTrade >= coins);
  draft.visitTrade = 0;
  if (row) addTrust(draft, draft.portId, row[1], 'trade', emit);
}

/** Arrival step: missing late penalties of every debt. @param {State} draft @param {Emit} emit */
export function checkDebts(draft, emit) {
  for (const portId of PORT_IDS) {
    const debt = draft.debts[portId];
    if (!debt || draft.day <= debt.due) continue;
    const n = 1 + Math.floor((draft.day - debt.due - 1) / LATE_DAYS);
    if (n <= debt.latePenalties) continue;
    const trustDelta = (n - debt.latePenalties) * LATE_NEXT + (debt.latePenalties ? 0 : LATE_FIRST - LATE_NEXT);
    debt.latePenalties = n;
    emit('debtOverdue', { portId, trustDelta: trustChange(draft, portId, trustDelta) });
    addTrust(draft, portId, trustDelta, 'debt', emit);
  }
}

/** @param {State} state */
function payBlock(state) {
  const debt = state.debts[state.portId];
  if (!debt) return reject('invalid');
  return state.coins < debt.amount ? reject('needCoins', { n: debt.amount - state.coins }) : null;
}
/** Debt card of the docked port. @param {State} state @returns {null | {amount: number, due: number, blocked: Reject | null}} null = nothing owed here */
export function debtQuote(state) {
  const debt = state.debts[state.portId];
  return debt ? { amount: debt.amount, due: debt.due, blocked: payBlock(state) } : null;
}

/** @type {import('../core/types.js').ActionTable} */
export const actions = {
  'guild.payDebt': {
    check: payBlock,
    apply(draft, action, emit) {
      const before = draft.coins;
      draft.coins -= draft.debts[draft.portId].amount;
      delete draft.debts[draft.portId];
      emit('coinChanged', { before, after: draft.coins, cause: 'debt' });
    },
    list: state => (payBlock(state) ? [] : [{ type: 'guild.payDebt' }]),
  },
};
