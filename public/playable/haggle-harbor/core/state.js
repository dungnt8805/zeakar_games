// Campaign creation and invariants (TR-03). Stream 1.
import { reject } from './actions.js';
import * as ID from './ids.js';
import { START_COINS } from '../data/goods.js';
import { QUESTS } from '../data/quests.js';
import { holdUsed } from '../sys/cargo.js';
import { recordPort } from '../sys/ledger.js';
import { isOpen } from '../sys/ports.js';
import { initQuests } from '../sys/quests.js';
import { shipStats, statsFor } from '../sys/ship.js';

const each = (ids, value) => Object.fromEntries(ids.map(id => [id, value]));

/**
 * New campaign on day 1 at lantern_wharf: 300 coins, full reed_skiff, ledger prefilled (port-services section 4), q_ch1_01 active.
 * Calls ship.statsFor, quests.initQuests and ledger.recordPort.
 * @param {{captainId: string, seed: number}} options seed is a uint32
 * @returns {import('./types.js').State}
 */
export function createCampaign({ captainId, seed }) {
  const shipId = 'reed_skiff', upgrades = each(ID.UPGRADE_IDS, 0);
  const state = {
    v: ID.SAVE_VERSION, seed: seed >>> 0, captainId, day: 1, portId: 'lantern_wharf', coins: START_COINS,
    shipId, hull: statsFor(shipId, upgrades).hull, upgrades, cargo: {}, trust: each(ID.PORT_IDS, 0), visitTrade: 0, pressure: {},
    ledger: {}, rumors: [], rumorHeard: false, contracts: [], takenOffers: { board: 0, ids: [] }, debts: {},
    quests: initQuests(),
    flags: { metRaider: false, bossMet: false, pactReady: false, seenHeavyHint: false }, losses: { cutter: 0, boss: 0 },
    ending: null, tutorialOff: false, voyageIndex: 0, encounterImmune: false, voyage: null,
  };
  recordPort(state);
  state.ledger.lotus_float = { fish_sauce: { sell: 20, day: 1, source: 'rumor' } };
  return state;
}

// Shape checks: (value, path, out) pushes one line per problem and never throws, because save files go through here.
const say = (ok, path, out) => { if (!ok) out.push(path); };
/** Plain object, not null and not an array; sys/save.js uses it too. @param {unknown} v @returns {v is Record<string, any>} */
export const isObject = v => typeof v === 'object' && v !== null && !Array.isArray(v);
const int = (min = 0, max = Number.MAX_SAFE_INTEGER) => (v, p, out) => say(Number.isSafeInteger(v) && v >= min && v <= max, p, out);
const real = (min, max) => (v, p, out) => say(Number.isFinite(v) && v >= min && v <= max, p, out);
const one = ids => (v, p, out) => say(ids.includes(v), p, out);
const bool = (v, p, out) => say(typeof v === 'boolean', p, out);
const text = (v, p, out) => say(typeof v === 'string', p, out);
const maybe = part => (v, p, out) => { if (v !== null) part(v, p, out); };
const list = (part, max = Infinity) => (v, p, out) => {
  if (!Array.isArray(v) || v.length > max) say(false, p, out);
  else v.forEach((x, i) => part(x, `${p}[${i}]`, out));
};
const shape = parts => (v, p, out) => {
  if (!isObject(v)) say(false, p, out);
  else for (const [k, part] of Object.entries(parts)) part(v[k], p ? `${p}.${k}` : k, out);
};
/** Object keyed by IDs; all = every ID must be there. */
const map = (ids, part, all = false) => (v, p, out) => {
  if (!isObject(v)) { say(false, p, out); return; }
  for (const k of Object.keys(v)) if (ids.includes(k)) part(v[k], `${p}.${k}`, out); else say(false, `${p}.${k}`, out);
  if (all) for (const id of ids) say(Object.hasOwn(v, id), `${p}.${id}`, out);
};

const port = one(ID.PORT_IDS), good = one(ID.GOOD_IDS), phase = one(ID.PHASE_IDS);
const STATE = shape({
  v: one([ID.SAVE_VERSION]), seed: int(0, 0xffffffff), captainId: one(ID.CAPTAIN_IDS), day: int(1), portId: port, coins: int(),
  shipId: one(ID.SHIP_IDS), hull: int(1), upgrades: map(ID.UPGRADE_IDS, int(0, 3), true),
  cargo: map(ID.GOOD_IDS, shape({ qty: int(1), cost: int() })), trust: map(ID.PORT_IDS, int(0, 120), true), visitTrade: int(),
  pressure: map(ID.PORT_IDS, map(ID.GOOD_IDS, shape({ p: real(-0.5, 0.5), day: int(1) }))),
  ledger: map(ID.PORT_IDS, map(ID.GOOD_IDS, shape({ sell: int(), day: int(1), source: one(['seen', 'rumor']) }))),
  rumors: list(shape({
    templateId: one(ID.RUMOR_IDS), portId: port, goodId: maybe(good), catId: maybe(one(ID.CATEGORY_IDS)), price: maybe(int()), qty: maybe(int()),
    fairDay: maybe(int(1)), day: int(1), expires: int(),
  }), 8),
  rumorHeard: bool,
  contracts: list(shape({
    contractId: text, templateId: one(ID.CONTRACT_IDS), fromPortId: port, toPortId: port, goodId: good, qty: int(1), slots: int(),
    sealed: bool, rewardCoin: int(), trustDelta: int(), due: int(),
  })),
  takenOffers: shape({ board: int(), ids: list(text) }),
  debts: map(ID.PORT_IDS, shape({ principal: int(), amount: int(), due: int(), latePenalties: int(), day: int(1) })),
  quests: map(ID.QUEST_IDS, shape({ state: one(ID.QUEST_STATES), steps: map(['s1', 's2'], int()) }), true),
  flags: shape({ metRaider: bool, bossMet: bool, pactReady: bool, seenHeavyHint: bool }), losses: shape({ cutter: int(), boss: int() }),
  ending: maybe(one(ID.ENDINGS)), tutorialOff: bool, voyageIndex: int(), encounterImmune: bool,
  voyage: maybe(shape({
    routeId: one(ID.ROUTE_IDS), fromPortId: port, toPortId: port, landPortId: port, days: int(1), phaseId: phase, leg: one(ID.VOYAGE_LEGS),
    towed: bool, turnedBack: bool,
    encounter: maybe(shape({
      enemyId: one(ID.ENEMY_IDS), isBoss: bool, script: maybe(one(ID.ENCOUNTER_SCRIPTS)), hullMul: real(0, 10), day: int(1), droppedSlots: int(),
      choiceId: maybe(one([...ID.CHOICE_IDS, ID.SETTLE_ID])), outcome: maybe(one(ID.OUTCOMES)),
    })),
  })),
});

/**
 * Every rule of tech/DATA_SCHEMA.md section 4. Never throws, also for text that was never a campaign.
 * @param {import('./types.js').State} state
 * @returns {string[]} broken invariants; empty when the state is sound
 */
export function checkInvariants(state) {
  const out = [];
  STATE(state, '', out);
  if (out.length) return out.map(p => `bad value: ${p || 'state'}`);

  const rule = (ok, line) => { if (!ok) out.push(line); };
  const { voyage: v, contracts } = state, stats = shipStats(state), used = holdUsed(state);
  rule(state.hull <= stats.hull, `hull ${state.hull} above ${stats.hull}`);
  rule(used >= 0 && used <= stats.hold, `hold ${used} of ${stats.hold}`);

  const consigned = contracts.filter(c => c.templateId === 'contract_consign').length;
  rule(consigned <= 1 && contracts.length - consigned <= 3, 'too many contracts');
  rule(new Set(contracts.map(c => c.contractId)).size === contracts.length, 'duplicate contract');
  rule(v || contracts.every(c => c.due >= state.day), 'overdue contract in port');

  const states = ID.QUEST_IDS.map(id => state.quests[id].state), now = states.findIndex(s => s !== 'done');
  rule(now < 0 || (states[now] !== 'locked' && states.slice(now + 1).every(s => s === 'locked')), 'quest order');
  const last = state.quests.q_ch2_03, target = QUESTS.q_ch2_03.steps.s1?.target ?? 1;
  rule((state.ending !== null) === ((last.steps.s1 ?? 0) >= target || last.state === 'done'), 'ending and q_ch2_03 disagree');

  rule(isOpen(state, state.portId), `closed port ${state.portId}`);
  if (v) {
    rule([`${v.fromPortId}__${v.toPortId}`, `${v.toPortId}__${v.fromPortId}`].includes(v.routeId), 'route and ports disagree');
    rule([v.fromPortId, v.toPortId].includes(v.landPortId), 'landing port is off the route');
    rule(v.encounter || !['encounter', 'battle', 'result'].includes(v.leg), `leg ${v.leg} without an encounter`);
  }
  // Shapes above name the known fields; this catches anything else that a save would lose.
  rule(survivesJson(state), 'does not survive JSON');
  return out;
}

const survivesJson = v => (typeof v === 'number' ? Number.isFinite(v) && !Object.is(v, -0)
  : typeof v === 'object' && v !== null ? Object.values(v).every(survivesJson) : v === null || ['string', 'boolean'].includes(typeof v));

/** @type {import('./types.js').ActionTable} */
export const actions = {
  'campaign.start': {
    check: (_, { captainId, seed }) => (ID.CAPTAIN_IDS.includes(captainId) && Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff ? null : reject('invalid')),
    apply(draft, { captainId, seed }, emit) {
      Object.assign(draft, createCampaign({ captainId, seed }));
      emit('campaignStarted', { captainId, seed });
      emit('sceneRequested', { questId: 'q_ch1_01', scene: 'start' });
    },
    list: state => (state ? [] : ID.CAPTAIN_IDS.map(captainId => ({ type: 'campaign.start', captainId, seed: 1 }))),
  },
};
