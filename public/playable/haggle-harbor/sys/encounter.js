// Encounters at sea: odds, toll, evade, jettison, outcomes. Pure. Stream 8. Rules: sea-encounters.
import { reject } from '../core/actions.js';
import { BOSS_ID, CHOICE_IDS, ENEMY_IDS, GOOD_IDS, SETTLE_ID, STANCE_IDS } from '../core/ids.js';
import { nextRand, streamSeed } from '../core/rng.js';
import { ceilE, clamp, floorE } from '../core/round.js';
import { CAPTAINS } from '../data/captains.js';
import { ENCOUNTER_TABLE, ENEMIES, PHASE_RISK, ROUTE_RISK, STAGES } from '../data/enemies.js';
import { GOODS } from '../data/goods.js';
import { QUESTS } from '../data/quests.js';
import { battleSpeed, enemyPower, jettisonChunk, replayBattle, slotsOf } from './battle.js';
import { phaseOf } from './calendar.js';
import { addCargo, cargoValue, dropOrder, holdUsed, owned, removeCargo, sealedSlots } from './cargo.js';
import { pactProgress, stageOf } from './quests.js';
import { shipStats } from './ship.js';

// COMBAT_TABLES sections 5 to 7
const RISK_MAX = 0.45, EVADE_BASE = 0.6, EVADE_PER_SPEED = 0.03, EVADE_MIN = 0.1, EVADE_MAX = 0.95, EVADE_FAIL_HULL = 0.12, JETTISON_MAX = 3, JETTISON_EVADE = 0.25;
const TOLL_MAX = 0.7, LOOT_CARGO = 0.08, TOW_CARGO = 0.25, TOW_COINS = 0.1, TOW_COINS_CAP = 0.7, TOW_HULL = 0.3;
const SCRIPT_RAIDER_HULL = 0.8, SCRIPT_CUTTER_HULL = 0.85, BOSS_EASE = 0.94;

/** @typedef {import('../core/types.js').State} State */
/** @typedef {import('../core/types.js').Reject} Reject */
/** @typedef {import('../core/types.js').Stack} Stack */
/** @typedef {import('../core/types.js').Encounter} Encounter */
/** @typedef {{coinDelta?: number, cargoLost?: Stack[], loot?: Stack[], leftBehind?: number, hullBefore?: number, turnedBack?: boolean}} Result */

/** factor to the power of losses, at most `most`. */
const eased = (factor, losses, most) => Array(Math.min(losses, most)).fill(factor).reduce((a, b) => a * b, 1);
/** The fight a quest puts on this trip. @returns {[string, Encounter['script'], number] | null} enemy, script, hullMul */
function scripted({ quests, flags, losses }, routeId, toPortId) {
  const open = id => quests[id].state === 'active' && (quests[id].steps.s1 ?? 0) < QUESTS[id].steps.s1.target;
  if (toPortId === 'blue_kiln' && !flags.metRaider && open('q_ch1_03')) return ['reef_raider', 'raider', SCRIPT_RAIDER_HULL];
  if (toPortId === 'agar_bay' && open('q_ch2_01')) return ['black_wave_cutter', 'cutter', eased(SCRIPT_CUTTER_HULL, losses.cutter, 3)];
  return routeId === 'salt_dune__agar_bay' && open('q_ch2_03') ? [BOSS_ID, 'boss', eased(BOSS_EASE, losses.boss, 4)] : null;
}
const odds = (state, routeId, phaseId) => clamp(ROUTE_RISK[routeId].risk * PHASE_RISK[phaseId] * CAPTAINS[state.captainId].encounterMul, 0, RISK_MAX);

/** Label and odds on the sea map; same p as rollEncounter. @param {State} state @param {string} toPortId
 * @returns {{p: number, level: 'low' | 'medium' | 'high', enemyId: string | null}} enemyId only for the boss */
export function riskOf(state, toPortId) {
  const { portId } = state, routeId = [`${portId}__${toPortId}`, `${toPortId}__${portId}`].find(id => Object.hasOwn(ROUTE_RISK, id));
  const script = routeId && scripted(state, routeId, toPortId);
  if (script) return { p: 1, level: 'high', enemyId: script[1] === 'boss' ? BOSS_ID : null };
  const p = !routeId || state.quests.q_ch1_02.state !== 'done' || state.encounterImmune ? 0 : odds(state, routeId, phaseOf(state.day));
  return { p, level: p < 0.12 ? 'low' : p < 0.25 ? 'medium' : 'high', enemyId: null };
}

/** Cast-off step, after voyageIndex += 1. Clears encounterImmune when it was used, sets nothing else.
 * @param {State} draft @param {{routeId: string, toPortId: string, phaseId: string, days: number}} trip @returns {Encounter | null} */
export function rollEncounter(draft, { routeId, toPortId, phaseId, days }) {
  let meeting = scripted(draft, routeId, toPortId);
  if (!meeting) {
    if (draft.quests.q_ch1_02.state !== 'done') return null;
    if (draft.encounterImmune) { draft.encounterImmune = false; return null; }
    const stream = { rng: streamSeed(draft.seed, 'encounter', draft.voyageIndex) };
    if (nextRand(stream) >= odds(draft, routeId, phaseId)) return null;
    const table = ENCOUNTER_TABLE[stageOf(draft)], weights = table[ROUTE_RISK[routeId].group] ?? table.northwest;
    let at = nextRand(stream) * 100;
    meeting = [ENEMY_IDS[weights.findIndex(w => (at -= w) < 0)], null, 1];
  }
  const [enemyId, script, hullMul] = meeting;
  return { enemyId, isBoss: script === 'boss', script, hullMul, day: Math.ceil(days / 2), droppedSlots: 0, choiceId: null, outcome: null };
}

const meetingOf = state => /** @type {Encounter} */ (state.voyage?.encounter);
/** null while the voyage is in this leg and still undecided. */
const legBlock = (state, leg) => (state.voyage?.leg === leg && !meetingOf(state).outcome ? null : reject('invalid'));
const profit = state => STAGES[stageOf(state)].t;

/** Price of a parley: coins first, then the cheapest units until their base prices cover the rest. @returns {{coins: number, cargo: Stack[]}} */
function tollOf(state) {
  const { enemyId, isBoss } = meetingOf(state), { tollRate, tollMin } = ENEMIES[enemyId], t = profit(state);
  if (isBoss) return { coins: 0, cargo: [] };
  const toll = Math.max(1, ceilE(clamp(tollRate * cargoValue(state), tollMin * t, TOLL_MAX * t) * CAPTAINS[state.captainId].tollMul)), coins = Math.min(toll, state.coins);
  let missing = toll - coins;
  const cargo = GOOD_IDS.map(goodId => ({ goodId, qty: owned(state, goodId) })).sort((a, b) => GOODS[a.goodId].ref - GOODS[b.goodId].ref).map(({ goodId, qty }) => {
    const n = Math.min(qty, Math.max(0, Math.ceil(missing / GOODS[goodId].ref)));
    missing -= n * GOODS[goodId].ref;
    return { goodId, qty: n };
  });
  return { coins, cargo: cargo.filter(i => i.qty) };
}
function evadeChance(state, extraSlots) {
  const { enemyId, droppedSlots } = meetingOf(state), { speed, hold } = shipStats(state), credit = Math.min(JETTISON_MAX, (droppedSlots + extraSlots) / jettisonChunk(hold));
  const load = clamp((holdUsed(state) - extraSlots) / hold, 0, 1);
  return clamp(EVADE_BASE + EVADE_PER_SPEED * (battleSpeed(speed, load) - ENEMIES[enemyId].speed) + JETTISON_EVADE * credit, EVADE_MIN, EVADE_MAX);
}
const dropBlock = state => legBlock(state, 'encounter') ?? (meetingOf(state).isBoss ? reject('noDrop') : dropOrder(state).length ? null : reject('nothingToDrop'));
function settleBlock(state) {
  const { need, have } = pactProgress(state);
  return state.flags.pactReady ? null : reject('pactNotReady', { tierId: 'trust_regular', need, have });
}

/** Numbers of screen_encounter. extra = goods picked in the tray but not dropped yet. @param {State} state @param {Stack[]} [extra]
 * @returns {{level: 'low' | 'medium' | 'high', toll: number, tollCargo: Stack[], evadePercent: number | null, turnBack: boolean, settle: null | {have: number, need: number, blocked: Reject | null}, drop: {blocked: Reject | null}}}
 *   toll = coins that will be taken, tollCargo = goods taken for the rest; evadePercent null and turnBack true for the boss; settle null for everyone else */
export function encounterQuote(state, extra = []) {
  const { enemyId, isBoss, hullMul } = meetingOf(state), enemy = enemyPower(enemyId, stageOf(state), state.shipId, hullMul), { coins, cargo } = tollOf(state);
  const ratio = shipStats(state).firepower * CAPTAINS[state.captainId].firepowerMul * state.hull / (enemy.fire * enemy.hull), { need, have } = pactProgress(state), blocked = settleBlock(state);
  return {
    level: ratio >= 0.95 ? 'low' : ratio >= 0.6 ? 'medium' : 'high', toll: coins, tollCargo: cargo,
    evadePercent: isBoss ? null : floorE(100 * evadeChance(state, slotsOf(extra))), turnBack: isBoss,
    settle: isBoss ? { have: blocked ? have : need, need, blocked } : null, drop: { blocked: dropBlock(state) },
  };
}

/** @param {State} state in leg 'battle' @returns {import('../core/types.js').BattleConfig} */
export function battleConfig(state) {
  const { enemyId, isBoss, hullMul } = meetingOf(state), { shipId, hull, captainId } = state, stats = shipStats(state);
  return {
    enemyId, captainId, stage: stageOf(state), storm: state.voyage?.phaseId === 'phase_storm', seed: streamSeed(state.seed, 'battle', state.voyageIndex), hullMul,
    ship: { ...stats, shipId, hull, hullMax: stats.hull }, cargo: dropOrder(state), sealedSlots: sealedSlots(state), canJettison: !isBoss,
  };
}

const take = (draft, items) => { for (const { goodId, qty } of items) removeCargo(draft, goodId, qty); };

/** Writes the outcome once: where the voyage lands, the calm next trip, the events.
 * @param {State} draft @param {import('../core/types.js').Emit} emit @param {string} outcome @param {Result} [result] */
function resolve(draft, emit, outcome, { coinDelta = 0, cargoLost = [], loot = [], leftBehind = 0, hullBefore = draft.hull, turnedBack = false } = {}) {
  const voyage = /** @type {import('../core/types.js').Voyage} */ (draft.voyage), encounter = meetingOf(draft), { enemyId, isBoss, choiceId } = encounter;
  const towed = outcome === 'lose', returning = turnedBack || towed, quiet = outcome === 'passed' || outcome === 'settled';
  encounter.outcome = outcome;
  Object.assign(voyage, { turnedBack, towed, leg: !quiet ? 'result' : returning ? 'returning' : 'sailing' });
  if (returning) voyage.landPortId = voyage.fromPortId;
  draft.encounterImmune = true;
  emit('encounterResolved', { enemyId, isBoss, choiceId, outcome, coinDelta, cargoLost, loot, leftBehind, hullBefore, hullAfter: draft.hull, turnedBack });
  if (quiet) emit('voyageResumed', { enemyId, isBoss, outcome, returning });
}

/** @returns {Result} */
function lootFor(draft, outcome, stance) {
  const { loot, lootGoods } = ENEMIES[meetingOf(draft).enemyId], stream = { rng: streamSeed(draft.seed, 'loot', draft.voyageIndex) };
  const coinDelta = Math.round(loot * profit(draft) * (0.9 + 0.2 * nextRand(stream)));
  if (outcome === 'rout') return { coinDelta: Math.round(coinDelta / 2) };
  if (stance !== 'stance_close') return { coinDelta };
  const goodId = lootGoods[nextRand(stream) < 0.5 ? 0 : 1], units = Math.max(1, ceilE(LOOT_CARGO * shipStats(draft).hold)), qty = addCargo(draft, goodId, units, 0);
  return { coinDelta, loot: qty ? [{ goodId, qty }] : [], leftBehind: units - qty };
}
/** The boss takes nothing. @returns {Result} */
function towHome(draft, isBoss) {
  draft.hull = Math.max(1, Math.round(TOW_HULL * shipStats(draft).hull));
  if (isBoss) return {};
  const cargoLost = dropOrder(draft).map(({ goodId, qty }) => ({ goodId, qty: Math.ceil(TOW_CARGO * qty) }));
  take(draft, cargoLost);
  return { coinDelta: 0 - Math.min(floorE(TOW_COINS * draft.coins), Math.round(TOW_COINS_CAP * profit(draft))), cargoLost };
}

/**
 * This file is the only writer of encounterImmune = true: every action that emits encounterResolved sets it, whatever the outcome.
 * battle.end replays action.log through sys/battle.js, so the UI cannot report a wrong result, and sets flags.seenHeavyHint when the replay ends with heavySeen. @type {import('../core/types.js').ActionTable} */
export const actions = {
  'encounter.jettison': {
    check(state, { items }) {
      const good = i => i && GOOD_IDS.includes(i.goodId) && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= owned(state, i.goodId);
      return dropBlock(state) ?? (Array.isArray(items) && items.length && items.every(good) && new Set(items.map(i => i.goodId)).size === items.length ? null : reject('invalid'));
    },
    apply(draft, action, emit) {
      const items = action.items.map(({ goodId, qty }) => ({ goodId, qty })), slots = slotsOf(items);
      take(draft, items);
      meetingOf(draft).droppedSlots += slots;
      emit('cargoJettisoned', { items, slots, holdUsed: holdUsed(draft), hold: shipStats(draft).hold });
    },
    list: state => (dropBlock(state) ? [] : [{ type: 'encounter.jettison', items: [dropOrder(state)[0]] }, { type: 'encounter.jettison', items: [{ ...dropOrder(state)[0], qty: 1 }] }]),
  },
  'encounter.choose': {
    check: (state, { choiceId }) => legBlock(state, 'encounter') ?? (CHOICE_IDS.includes(choiceId) && !(choiceId === 'enc_parley' && meetingOf(state).isBoss) ? null : reject('invalid')),
    apply(draft, { choiceId }, emit) {
      const encounter = meetingOf(draft), { enemyId } = encounter, hullBefore = draft.hull;
      encounter.choiceId = choiceId;
      if (choiceId === 'enc_parley') {
        const { coins, cargo } = tollOf(draft);
        draft.coins -= coins;
        take(draft, cargo);
        return resolve(draft, emit, 'passed', { coinDelta: 0 - coins, cargoLost: cargo });
      }
      if (choiceId === 'enc_evade') {
        if (encounter.isBoss) return resolve(draft, emit, 'passed', { turnedBack: true });
        if (nextRand({ rng: streamSeed(draft.seed, 'evade', draft.voyageIndex) }) < evadeChance(draft, 0)) return resolve(draft, emit, 'passed');
        draft.hull = Math.max(1, hullBefore - Math.round(EVADE_FAIL_HULL * shipStats(draft).hull));
        emit('evadeFailed', { enemyId, hullBefore, hullAfter: draft.hull });
      }
      Object.assign(/** @type {object} */ (draft.voyage), { leg: 'battle' });
    },
    list: state => (legBlock(state, 'encounter') ? [] : CHOICE_IDS.slice(meetingOf(state).isBoss ? 1 : 0).map(choiceId => ({ type: 'encounter.choose', choiceId }))),
  },
  'encounter.settle': {
    check: state => legBlock(state, 'encounter') ?? (meetingOf(state).isBoss ? settleBlock(state) : reject('invalid')),
    apply(draft, _, emit) {
      meetingOf(draft).choiceId = SETTLE_ID;
      resolve(draft, emit, 'settled');
    },
    list: state => (actions['encounter.settle'].check(state, { type: '' }) ? [] : [{ type: 'encounter.settle' }]),
  },
  'battle.end': {
    check: (state, { log }) => legBlock(state, 'battle') ?? (replayBattle(battleConfig(state), log) ? null : reject('invalid')),
    apply(draft, { log }, emit) {
      const { outcome, heavySeen, dropped, hull, stance } = /** @type {import('../core/types.js').Battle} */ (replayBattle(battleConfig(draft), log)), { isBoss } = meetingOf(draft), hullBefore = draft.hull;
      if (heavySeen) draft.flags.seenHeavyHint = true;
      take(draft, dropped);
      draft.hull = hull;
      const result = outcome === 'lose' ? towHome(draft, isBoss) : !isBoss && (outcome === 'win' || outcome === 'rout') ? lootFor(draft, outcome, stance) : {}, lost = new Map();
      for (const { goodId, qty } of [...dropped, ...(result.cargoLost ?? [])]) lost.set(goodId, (lost.get(goodId) ?? 0) + qty);
      draft.coins += result.coinDelta ?? 0;
      resolve(draft, emit, outcome ?? '', { ...result, cargoLost: [...lost].map(([goodId, qty]) => ({ goodId, qty })), hullBefore, turnedBack: isBoss && (outcome === 'escape' || outcome === 'timeout') });
    },
    list: state => (legBlock(state, 'battle') ? [] : STANCE_IDS.map(id => ({ type: 'battle.end', log: [[0, 'stance', id]] }))),
  },
};
