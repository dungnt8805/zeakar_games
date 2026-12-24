// Canonical event table (closes C-07). LOCKED: only the tech lead changes it. Meaning and order: tech/ARCHITECTURE.md section 6.
// Each entry lists the exact payload fields. An event is a flat plain object: { type, ...payload }.
const table = t => Object.freeze(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Object.freeze(v)])));

/** Rule events: returned by dispatch() in play order, then sent to the bus. */
export const EVENTS = table({
  campaignStarted: ['captainId', 'seed'],
  goodsBought: ['goodId', 'qty', 'cost', 'credit', 'coinBefore', 'coinAfter', 'holdUsed', 'hold'],
  goodsSold: ['goodId', 'qty', 'revenue', 'costBasis', 'profit', 'coinBefore', 'coinAfter', 'holdUsed', 'hold'],
  coinChanged: ['before', 'after', 'cause'],
  trustChanged: ['portId', 'before', 'after', 'tierBefore', 'tierAfter', 'cause'],
  contractAccepted: ['contractId', 'templateId', 'portId', 'rewardCoin'],
  contractCompleted: ['contractId', 'templateId', 'portId', 'rewardCoin', 'trustDelta'],
  contractFailed: ['contractId', 'templateId', 'portId', 'rewardCoin', 'trustDelta'],
  debtOverdue: ['portId', 'trustDelta'],
  rumorHeard: ['rumor'],
  upgradeBought: ['upgradeId', 'level'],
  shipChanged: ['fromShipId', 'toShipId'],
  shipRepaired: ['hullBefore', 'hullAfter'],
  voyageStarted: ['routeId', 'fromPortId', 'toPortId', 'days', 'windByDay', 'upkeep', 'holdUsed', 'hold', 'encounterDay'],
  encounterStarted: ['enemyId', 'isBoss', 'day'],
  cargoJettisoned: ['items', 'slots', 'holdUsed', 'hold'],
  evadeFailed: ['enemyId', 'hullBefore', 'hullAfter'],
  encounterResolved: ['enemyId', 'isBoss', 'choiceId', 'outcome', 'coinDelta', 'cargoLost', 'loot', 'leftBehind', 'hullBefore', 'hullAfter', 'turnedBack'],
  voyageResumed: ['enemyId', 'isBoss', 'outcome', 'returning'],
  arrived: ['portId', 'towed', 'turnedBack', 'day', 'phaseId'],
  questProgressed: ['questId', 'stepId', 'value', 'target', 'goodId', 'qty'],
  questStateChanged: ['questId', 'state', 'rewardCoin', 'chapterDone'],
  portUnlocked: ['portId'],
  sceneRequested: ['questId', 'scene'],
  campaignFinished: ['ending'],
});

/** Per-tick events returned by stepBattle(). They go straight to the battle scene, not through dispatch(). */
export const BATTLE_EVENTS = table({
  shot: ['from', 'hit', 'dmg', 'heavy', 'skill'],
  stance: ['id'],
  skill: ['id', 'healed'],
  mode: ['mode', 'ticks'],
  rage: [],
  phase2: [],
  jettison: ['units', 'items'],
  end: ['outcome'],
});

/** Events of the shell. Rules never see them. */
export const UI_EVENTS = table({
  actionRejected: ['action', 'reason', 'data'],
  settingsChanged: ['settings'],
  saveFailed: [],
  screenChanged: ['screenId'],
  overlayChanged: ['overlayId'],
});

/**
 * Compares an event with its table row. Used by tests and by ?debug=1.
 * @param {{type: string}} event
 * @param {Readonly<Record<string, readonly string[]>>} [rows]
 * @returns {string[]} problems; empty when the event is well formed
 */
export function eventProblems(event, rows = EVENTS) {
  const row = Object.hasOwn(rows, event.type) ? rows[event.type] : null;
  if (!row) return [`unknown event ${event.type}`];
  const keys = Object.keys(event).filter(k => k !== 'type');
  return [...row.filter(k => !keys.includes(k)).map(k => `${event.type}: missing ${k}`),
    ...keys.filter(k => !row.includes(k)).map(k => `${event.type}: extra ${k}`)];
}
