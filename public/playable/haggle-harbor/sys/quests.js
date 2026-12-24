// Quest machine and free trade. Pure. Stream 10. Rules: story-quests.
import { reject } from '../core/actions.js';
import { PORT_IDS, QUEST_IDS } from '../core/ids.js';
import { STAGES } from '../data/enemies.js';
import { QUESTS } from '../data/quests.js';
import { TIERS } from '../data/trust.js';
import { owned, removeCargo } from './cargo.js';
import { earliestArrival } from './routes.js';
import { addTrust, hasTier } from './trust.js';

/** @typedef {import('../core/types.js').State} State */
/** @typedef {import('../core/types.js').Emit} Emit */
const LAST = 'q_ch2_03', PACT_TIER = 'trust_regular';

const value = (state, questId, stepId) => state.quests[questId].steps[stepId] ?? 0;
const isDone = (state, questId, stepId) => value(state, questId, stepId) >= QUESTS[questId].steps[stepId].target;
const portsAt = (state, tierId) => PORT_IDS.filter(portId => hasTier(state, portId, tierId));
/** Steps of the active quest that are still open, in order. @param {State} state @returns {[string, any][]} */
function openSteps(state) {
  const questId = currentQuest(state);
  return questId && state.quests[questId].state === 'active' ? Object.entries(QUESTS[questId].steps).filter(([id]) => !isDone(state, questId, id)) : [];
}

/** Quest table of a new campaign: q_ch1_01 active, others locked. @returns {State['quests']} */
export function initQuests() {
  return Object.fromEntries(QUEST_IDS.map((id, i) => [id, { state: i ? 'locked' : 'active', steps: Object.fromEntries(Object.keys(QUESTS[id].steps).map(s => [s, 0])) }]));
}
/** @param {State} state @returns {'ch1' | 'ch2' | 'free_trade'} */
export function stageOf(state) { return state.quests[LAST].state === 'done' ? 'free_trade' : state.quests.q_ch1_03.state === 'done' ? 'ch2' : 'ch1'; }
/** The one quest that is active or ready. @param {State} state @returns {string | null} null in free trade */
export function currentQuest(state) { return QUEST_IDS.find(id => ['active', 'ready'].includes(state.quests[id].state)) ?? null; }

/** Fields that fill the text of each step type; qty is the target. */
const FIELDS = { buy: ['goodId', 'portId'], sell: ['portId'], arrive: ['portId'], deliver: ['qty', 'goodId', 'portId'], contract: ['qty'], trust: ['tierId', 'qty'], encounter: ['enemyId'], defeat: ['enemyId'] };
const describe = (state, questId, stepId) => {
  const step = QUESTS[questId].steps[stepId], all = { ...step, qty: step.target };
  return { stepId, key: `story.step.${step.type}`, vars: Object.fromEntries(FIELDS[step.type].map(k => [k, all[k]])), value: value(state, questId, stepId), target: step.target };
};
/** Next thing to do; turn-in when ready. vars holds IDs, the caller turns them into names: goodId fills {good}, portId {port}, enemyId {enemy}, tierId {tier}; qty is a number.
 * portId is null when the step belongs to no single port.
 * @param {State} state @returns {{questId: string, stepId: string | null, key: string, vars: object, value: number, target: number, portId: string | null} | null} */
export function objective(state) {
  const questId = currentQuest(state), next = openSteps(state)[0];
  if (!questId) return null;
  if (next) return { questId, ...describe(state, questId, next[0]), portId: next[1].portId ?? null };
  const portId = QUESTS[questId].turnInPortId;
  return { questId, stepId: null, key: 'story.step.turnin', vars: { portId }, value: 0, target: 1, portId };
}
/** Every step for the ledger; a step with `after` waits for the one before it. vars as in objective(). @param {State} state @param {string} questId @returns {{stepId: string, key: string, vars: object, value: number, target: number, done: boolean}[]} */
export function questSteps(state, questId) {
  return Object.entries(QUESTS[questId].steps).filter(([, s]) => !s.after || isDone(state, questId, s.after)).map(([id]) => ({ ...describe(state, questId, id), done: isDone(state, questId, id) }));
}

/** First deliver step that is open. At its own port it counts even while the ledger hides it, so goods brought early are never refused. @param {State} state */
const deliverStep = state => openSteps(state).find(([, s]) => s.type === 'deliver' && (s.portId === state.portId || !s.after || isDone(state, currentQuest(state), s.after)));
/** Hand-over button of the quest card at the docked port. @param {State} state
 * @returns {null | {goodId: string, n: number, blocked: import('../core/types.js').Reject | null}} null when no deliver step is open; n = units the button takes now */
export function deliverQuote(state) {
  const open = deliverStep(state);
  if (!open) return null;
  const [stepId, { goodId, portId, target }] = open, left = target - value(state, currentQuest(state), stepId), n = Math.min(left, owned(state, goodId));
  return { goodId, n, blocked: portId !== state.portId ? reject('wrongPort', { portId }) : n < 1 ? reject('missingGoods', { n: left }) : null };
}
/** What the open deliver step that the ledger shows still needs of a good (ARCHITECTURE 8.7). @param {State} state @param {string} goodId @returns {{n: number, portId: string} | null} */
export function questNeed(state, goodId) {
  const questId = currentQuest(state), found = openSteps(state).find(([, s]) => s.type === 'deliver' && s.goodId === goodId && (!s.after || isDone(state, questId, s.after)));
  return found ? { n: found[1].target - value(state, questId, found[0]), portId: found[1].portId } : null;
}
/** Accepted procurement contracts for a good that today's ship can still meet, the one due first at the front. While no route leads to the port, only the due day counts.
 * @param {State} state @param {string} goodId @returns {import('../core/types.js').Contract[]} */
export function openContracts(state, goodId) {
  return state.contracts.filter(c => !c.sealed && c.goodId === goodId && (earliestArrival(state, state.portId, c.toPortId, state.day) ?? state.day) <= c.due).sort((a, b) => a.due - b.due);
}
/** What openContracts() need of a good. Reads the state itself, because contracts.js imports this file.
 * @param {State} state @param {string} goodId @returns {{n: number, portId: string, total: number} | null} portId = where the one due first goes; n = units needed at that port; total = units needed at all ports */
export function contractNeed(state, goodId) {
  const open = openContracts(state, goodId);
  if (!open.length) return null;
  const [{ toPortId: portId }] = open, sum = list => list.reduce((n, c) => n + c.qty, 0);
  return { n: sum(open.filter(c => c.toPortId === portId)), portId, total: sum(open) };
}
/** Own units that neither the quest nor a contract needs. Only advice: selling all of them stays allowed. @param {State} state @param {string} goodId @returns {number} */
export function spareUnits(state, goodId) { return Math.max(0, owned(state, goodId) - (questNeed(state, goodId)?.n ?? 0) - (contractNeed(state, goodId)?.total ?? 0)); }
/** Would a contract for this good and port double a quest: an unfinished step of the current one, shown or not, or any step of the next. @param {State} state @param {string} goodId @param {string} portId @returns {boolean} */
export function isQuestDelivery(state, goodId, portId) {
  const questId = currentQuest(state), next = questId && QUEST_IDS[QUEST_IDS.indexOf(questId) + 1];
  return [...openSteps(state).map(([, s]) => s), ...(next ? Object.values(QUESTS[next].steps) : [])].some(s => s.type === 'deliver' && s.goodId === goodId && s.portId === portId);
}
/** @param {State} state @returns {boolean} guild.report works here now */
export function canReport(state) {
  const questId = currentQuest(state);
  return questId !== null && state.quests[questId].state === 'ready' && QUESTS[questId].turnInPortId === state.portId;
}
/** Ports at trust_regular or above. Once ready, every port counts for good. @param {State} state @returns {{ready: boolean, ports: Record<string, boolean>, have: number, need: number}} */
export function pactProgress(state) {
  const ready = state.flags.pactReady, good = ready ? PORT_IDS : portsAt(state, PACT_TIER);
  return { ready, ports: Object.fromEntries(PORT_IDS.map(id => [id, good.includes(id)])), have: good.length, need: PORT_IDS.length };
}
/** @param {string} questId @param {string} scene @returns {{key: string, speaker: string}[]} */
export function sceneLines(questId, scene) { return QUESTS[questId]?.scenes[scene] ?? []; }

/** Sets a step of the active quest and makes the quest ready after the last one. */
function advance(draft, questId, stepId, to, emit, goodId = null, qty = null) {
  const { steps } = QUESTS[questId], { target, covers } = steps[stepId], quest = draft.quests[questId], next = Math.min(target, to), before = value(draft, questId, stepId);
  quest.steps[stepId] = next;
  if (next > before) emit('questProgressed', { questId, stepId, value: next, target, goodId, qty });
  if (next >= target && covers && !isDone(draft, questId, covers)) advance(draft, questId, covers, steps[covers].target, emit);
  else if (quest.state === 'active' && Object.keys(steps).every(id => isDone(draft, questId, id))) {
    quest.state = 'ready';
    emit('questStateChanged', { questId, state: 'ready', rewardCoin: 0, chapterDone: false });
  }
}
/** Adds n to every open step that matches. */
function count(draft, matches, n, emit) {
  const questId = currentQuest(draft);
  for (const [stepId, step] of openSteps(draft)) if (matches(step)) advance(draft, questId, stepId, value(draft, questId, stepId) + n, emit);
}
/** Trust steps follow the state: the number may fall until the step is done. */
function checkTrust(draft, emit) {
  const questId = currentQuest(draft);
  for (const [stepId, s] of openSteps(draft)) if (s.type === 'trust') advance(draft, questId, stepId, portsAt(draft, s.tierId).length, emit);
  if (questId === LAST && draft.quests[LAST].state === 'active' && portsAt(draft, PACT_TIER).length === PORT_IDS.length) draft.flags.pactReady = true;
}
function reach(draft, portId, emit) {
  const questId = currentQuest(draft);
  if (!questId || !openSteps(draft).some(([, s]) => s.type === 'arrive' && s.portId === portId)) return;
  if (QUESTS[questId].scenes.arrive) emit('sceneRequested', { questId, scene: 'arrive' });
  count(draft, s => s.type === 'arrive', 1, emit);
}

const won = e => ['win', 'settled'].includes(e.outcome);
/** What each event does to the open steps. @type {Record<string, (draft: State, event: import('../core/types.js').GameEvent, emit: Emit) => void>} */
const REACT = {
  goodsBought: (draft, e, emit) => count(draft, s => s.type === 'buy' && s.goodId === e.goodId && s.portId === draft.portId, e.qty, emit),
  goodsSold: (draft, e, emit) => count(draft, s => s.type === 'sell' && s.portId === draft.portId, e.qty, emit),
  contractCompleted: (draft, _, emit) => count(draft, s => s.type === 'contract', 1, emit),
  trustChanged: (draft, _, emit) => checkTrust(draft, emit),
  arrived(draft, e, emit) { if (!e.towed) reach(draft, e.portId, emit); },
  encounterStarted(draft, e, emit) {
    if (!e.isBoss || draft.flags.bossMet) return;
    draft.flags.bossMet = true;
    emit('sceneRequested', { questId: LAST, scene: 'boss_intro' });
  },
  encounterResolved(draft, e, emit) {
    const script = draft.voyage?.encounter?.script, to = draft.voyage?.toPortId;
    if (script === 'raider') draft.flags.metRaider = true;
    if (e.outcome === 'lose') {
      if (script === 'cutter' || script === 'boss') draft.losses[script] += 1;
      return;
    }
    // Only a cutter met on the way to the port of the step counts.
    count(draft, s => s.type === 'encounter' && s.enemyId === e.enemyId && s.portId === to, 1, emit);
    if (!won(e) || !openSteps(draft).some(([, s]) => s.type === 'defeat' && s.enemyId === e.enemyId)) return;
    draft.ending = e.outcome === 'win' ? 'fight' : 'pact';
    count(draft, s => s.type === 'defeat', 1, emit);
    emit('campaignFinished', { ending: draft.ending });
  },
  voyageResumed(draft, e, emit) {
    if (e.isBoss && won(e)) for (const scene of [e.outcome === 'win' ? 'boss_win' : 'pact', 'ending']) emit('sceneRequested', { questId: LAST, scene });
  },
};
/** Reactor: step progress, metRaider, bossMet, pactReady, losses, ending, active -> ready, scenes. @param {State} draft @param {import('../core/types.js').GameEvent} event @param {import('../core/types.js').Emit} emit */
export function onEvent(draft, event, emit) {
  if (Object.hasOwn(REACT, event.type)) REACT[event.type](draft, event, emit);
}

/** @type {import('../core/types.js').ActionTable} */
export const actions = {
  'quest.deliver': {
    check: state => { const quote = deliverQuote(state); return quote ? quote.blocked : reject('invalid'); },
    apply(draft, _, emit) {
      const questId = currentQuest(draft), [stepId] = /** @type {[string, any]} */ (deliverStep(draft)), { goodId, n } = /** @type {any} */ (deliverQuote(draft));
      removeCargo(draft, goodId, n);
      advance(draft, questId, stepId, value(draft, questId, stepId) + n, emit, goodId, n);
    },
    list: state => (deliverQuote(state)?.blocked === null ? [{ type: 'quest.deliver' }] : []),
  },
  'quest.report': {
    check(state) {
      if (canReport(state)) return null;
      const questId = currentQuest(state);
      return questId && state.quests[questId].state === 'ready' ? reject('wrongPort', { portId: QUESTS[questId].turnInPortId }) : reject('invalid');
    },
    // Everything is paid before a scene is asked for, so closing the page in the middle of one loses nothing.
    apply(draft, _, emit) {
      const questId = /** @type {string} */ (currentQuest(draft)), quest = QUESTS[questId], next = QUEST_IDS[QUEST_IDS.indexOf(questId) + 1];
      const rewardCoin = Math.round(quest.rewardT * STAGES[quest.chapterId].t), points = Math.round(quest.rewardG * (TIERS.trust_regular.min - TIERS.trust_stranger.min));
      draft.coins += rewardCoin;
      draft.quests[questId].state = 'done';
      emit('questStateChanged', { questId, state: 'done', rewardCoin, chapterDone: !next || QUESTS[next].chapterId !== quest.chapterId });
      for (const portId of quest.rewardPorts) addTrust(draft, portId, points, 'quest', emit);
      for (const portId of quest.opens) emit('portUnlocked', { portId });
      emit('sceneRequested', { questId, scene: 'turnin' });
      if (!next) return;
      draft.quests[next] = { ...initQuests()[next], state: 'active' };
      emit('questStateChanged', { questId: next, state: 'active', rewardCoin: 0, chapterDone: false });
      if (QUESTS[next].scenes.start) emit('sceneRequested', { questId: next, scene: 'start' });
      checkTrust(draft, emit);
      reach(draft, draft.portId, emit);
    },
    list: state => (canReport(state) ? [{ type: 'quest.report' }] : []),
  },
};
