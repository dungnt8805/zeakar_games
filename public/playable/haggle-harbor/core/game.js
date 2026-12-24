// The single entry point of the rules (TR-02). Pure, runs in Node. Stream 1. Algorithm: tech/ARCHITECTURE.md section 4.
import { ACTIONS, reject } from './actions.js';
import * as campaign from './state.js';
import * as market from '../sys/market.js';
import * as contracts from '../sys/contracts.js';
import * as trust from '../sys/trust.js';
import * as rumors from '../sys/rumors.js';
import * as ship from '../sys/ship.js';
import * as quests from '../sys/quests.js';
import * as tutorial from '../sys/tutorial.js';
import * as voyage from '../sys/voyage.js';
import * as encounter from '../sys/encounter.js';
import * as ledger from '../sys/ledger.js';

/** Every action handler, merged from the owners. A function, so that import order between modules cannot matter.
 * @returns {import('./types.js').ActionTable} */
export const handlers = () => ({
  ...campaign.actions, ...market.actions, ...contracts.actions, ...trust.actions, ...rumors.actions, ...ship.actions,
  ...quests.actions, ...tutorial.actions, ...voyage.actions, ...encounter.actions,
});

/** Functions that react to each event, in this order. */
export const reactors = () => [ledger.onEvent, quests.onEvent];

/**
 * Never throws for a bad action and never changes its input.
 * @param {import('./types.js').State | null} state null only for campaign.start
 * @param {import('./types.js').Action} action
 * @returns {import('./types.js').DispatchResult}
 */
export function dispatch(state, action) {
  const refuse = ({ reason, data = {} }) => ({ ok: false, state, events: [], persist: null, reason, data });
  const type = action?.type, starting = type === 'campaign.start';
  if (typeof type !== 'string' || !Object.hasOwn(ACTIONS, type)) return refuse(reject('invalid'));
  const { args } = ACTIONS[type], fields = Object.keys(action).filter(k => k !== 'type');
  if (fields.length !== args.length || !args.every(k => Object.hasOwn(action, k))) return refuse(reject('invalid'));
  if (!starting && (!state || PORT_ACTION.test(type) === Boolean(state.voyage))) return refuse(reject('invalid'));

  // Only campaign.start gets here without a state, and it starts from an empty draft.
  const now = /** @type {import('./types.js').State} */ (state), handler = handlers()[type], blocked = handler.check(now, action);
  if (blocked) return refuse(blocked);
  const draft = /** @type {import('./types.js').State} */ (starting ? {} : structuredClone(state)), events = /** @type {import('./types.js').GameEvent[]} */ ([]);
  const emit = (name, payload = {}) => { events.push({ type: name, ...payload }); };
  handler.apply(draft, action, emit);
  for (let i = 0; i < events.length; i++) for (const react of reactors()) react(draft, events[i], emit);
  return { ok: true, state: draft, events, persist: toPersist(state, draft, type) };
}

/** Actions that need a docked ship; the others need a voyage. */
const PORT_ACTION = /^(market|guild|shipyard|quest|tutorial)\.|^voyage\.castOff$/;

/** Which state to save, ARCHITECTURE section 5. */
function toPersist(before, after, type) {
  if (type === 'voyage.castOff') return before;
  if (!after.voyage) return after;
  if (!after.ending || before?.ending) return null;
  // The ending was just decided at sea: save the state the player will have after landing, reached through the same rules.
  let end = after;
  for (const next of after.voyage.leg === 'result' ? ['voyage.resume', 'voyage.arrive'] : ['voyage.arrive']) {
    const r = dispatch(end, { type: next });
    if (!r.ok) return null;
    end = r.state;
  }
  return end;
}

/**
 * Actions that dispatch() would accept now, built from every handler's list().
 * @param {import('./types.js').State | null} state
 * @returns {import('./types.js').Action[]}
 */
export function legalActions(state) {
  const table = state ? handlers() : campaign.actions;
  return Object.entries(table).filter(([type]) => !state || PORT_ACTION.test(type) !== Boolean(state.voyage)).flatMap(([, handler]) => handler.list(/** @type {import('./types.js').State} */ (state)));
}
