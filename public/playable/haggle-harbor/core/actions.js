// Canonical action table and reject reasons. LOCKED: only the tech lead changes it. See tech/ARCHITECTURE.md sections 4 and 5.
const table = t => Object.freeze(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Object.freeze(v)])));

/** type -> { args: exact fields besides type, module: file in sys/ whose `actions` table implements it }. */
export const ACTIONS = table({
  'campaign.start': { args: ['captainId', 'seed'], module: 'core/state' },
  'market.buy': { args: ['goodId', 'qty', 'credit'], module: 'sys/market' },
  'market.sell': { args: ['goodId', 'qty'], module: 'sys/market' },
  'guild.accept': { args: ['contractId'], module: 'sys/contracts' },
  'guild.handOver': { args: ['contractId'], module: 'sys/contracts' },
  'guild.payDebt': { args: [], module: 'sys/trust' },
  'guild.listen': { args: [], module: 'sys/rumors' },
  'shipyard.repair': { args: [], module: 'sys/ship' },
  'shipyard.upgrade': { args: ['upgradeId'], module: 'sys/ship' },
  'shipyard.swap': { args: ['shipId'], module: 'sys/ship' },
  'quest.deliver': { args: [], module: 'sys/quests' },
  'quest.report': { args: [], module: 'sys/quests' },
  'tutorial.off': { args: [], module: 'sys/tutorial' },
  'voyage.castOff': { args: ['toPortId'], module: 'sys/voyage' },
  'voyage.meet': { args: [], module: 'sys/voyage' },
  'voyage.resume': { args: [], module: 'sys/voyage' },
  'voyage.arrive': { args: [], module: 'sys/voyage' },
  'encounter.jettison': { args: ['items'], module: 'sys/encounter' },
  'encounter.choose': { args: ['choiceId'], module: 'sys/encounter' },
  'encounter.settle': { args: [], module: 'sys/encounter' },
  'battle.end': { args: ['log'], module: 'sys/encounter' },
});

/** reason -> { data: fields in the reject's data, text: i18n key that explains it }. */
export const REASONS = table({
  notReady: { data: [], text: 'common.action_failed' },
  invalid: { data: [], text: 'common.action_failed' },
  portLocked: { data: [], text: 'common.locked' },
  needTier: { data: ['tierId'], text: 'common.need_trust' },
  holdFull: { data: [], text: 'market.hold_full' },
  needCoins: { data: ['n'], text: 'common.need_coins' },
  needReserve: { data: ['n', 'keep'], text: 'market.need_reserve' },
  notSold: { data: [], text: 'market.not_sold' },
  noneOwned: { data: [], text: 'market.none_owned' },
  creditBlocked: { data: [], text: 'market.credit_blocked' },
  slotsFull: { data: [], text: 'guild.slots_full' },
  needSpace: { data: ['n'], text: 'guild.need_space' },
  missingGoods: { data: ['n'], text: 'guild.missing' },
  wrongPort: { data: ['portId'], text: 'guild.wrong_port' },
  noNews: { data: [], text: 'guild.no_news' },
  hullSound: { data: [], text: 'shipyard.sound_hull' },
  maxed: { data: [], text: 'shipyard.maxed' },
  tooMuchCargo: { data: ['n'], text: 'shipyard.too_much_cargo' },
  noRoute: { data: ['viaPortId'], text: 'voyage.via' },
  noUpkeep: { data: [], text: 'voyage.no_upkeep' },
  nothingToDrop: { data: [], text: 'encounter.nothing_to_drop' },
  noDrop: { data: [], text: 'encounter.no_drop' },
  dropUsed: { data: [], text: 'battle.used' },
  needStance: { data: ['stanceId'], text: 'common.need_trust' },
  pactNotReady: { data: ['tierId', 'need', 'have'], text: 'story.step.trust' },
});

/**
 * Reject data -> slot of its text. name: true = the value is an ID, shown through fmt.name(). `have` has no slot: screens show it as progress.
 * ui/widgets.reasonText() is the only code that applies this.
 */
export const REASON_SLOTS = table({
  n: { slot: 'n', name: false },
  need: { slot: 'qty', name: false },
  keep: { slot: 'keep', name: false },
  tierId: { slot: 'tier', name: true },
  stanceId: { slot: 'tier', name: true },
  portId: { slot: 'port', name: true },
  viaPortId: { slot: 'port', name: true },
});

/**
 * @param {string} reason key of REASONS
 * @param {object} [data]
 * @returns {import('./types.js').Reject}
 */
export const reject = (reason, data = {}) => ({ reason, data });

/** Placeholder used by contract stubs: always refuses, changes nothing. @returns {import('./types.js').ActionHandler} */
export const stubAction = () => ({ check: () => reject('notReady'), apply() {}, list: () => [] });
