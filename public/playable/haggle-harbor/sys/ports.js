// Open ports and the suggestion cards of screen_port. Pure. Stream 4. Rules: port-services section 3, SCREEN_SPECS section 3.
import { PORT_IDS, QUEST_STATES } from '../core/ids.js';
import { GOODS } from '../data/goods.js';
import { PORTS } from '../data/ports.js';
import { fairAt } from './calendar.js';
import { handOverBlock } from './contracts.js';
import { isSold, quoteSell } from './market.js';
import { canReport, deliverQuote, objective, spareUnits } from './quests.js';
import { hullWeak } from './ship.js';

/** @typedef {import('../core/types.js').State} State */
/** Derived from quest states. @param {State} state @param {string} portId @returns {boolean} */
export function isOpen(state, portId) {
  if (!Object.hasOwn(PORTS, portId)) return false;
  const { opens } = PORTS[portId];
  return !opens || QUEST_STATES.indexOf(state.quests?.[opens.questId]?.state) >= QUEST_STATES.indexOf(opens.state);
}
/** GLOSSARY order. @param {State} state @returns {string[]} */
export function openPorts(state) { return PORT_IDS.filter(id => isOpen(state, id)); }

/** Procurement contract that can be handed over here now, nearest due day first. @param {State} state @returns {import('../core/types.js').Contract | null} */
export function readyContract(state) {
  return state.contracts.filter(c => c.templateId === 'contract_procure' && c.toPortId === state.portId && !handOverBlock(state, c.contractId)).sort((a, b) => a.due - b.due)[0] ?? null;
}

/** Where the first open step of the quest is done. @param {State} state @param {any} goal objective(state) @returns {{to: string, params: object}} */
function questPlace(state, goal) {
  const kind = goal.key.split('.').pop(), here = goal.portId === state.portId, { goodId } = goal.vars, quote = deliverQuote(state);
  if (canReport(state) || (quote && !quote.blocked)) return { to: 'screen_guild_hall', params: {} };
  if (kind === 'trust' || kind === 'defeat') return { to: 'screen_ledger', params: { tab: 'journey' } };
  if (kind === 'contract') return { to: 'screen_guild_hall', params: {} };
  if (here && (kind === 'buy' || kind === 'sell')) return { to: 'screen_market', params: kind === 'buy' && goodId ? { goodId } : {} };
  if (here && kind === 'deliver' && goodId) {
    // At the right port without the goods: go and get them.
    if (isSold(state, state.portId, goodId)) return { to: 'screen_market', params: { goodId } };
    const maker = GOODS[goodId].madeAt;
    return { to: 'screen_sea_map', params: isOpen(state, maker) ? { portId: maker } : {} };
  }
  return { to: 'screen_sea_map', params: goal.portId && !here ? { portId: goal.portId } : {} };
}

/** At most 4, most urgent first. params go to router.go(to, params).
 * @param {State} state
 * @returns {{kind: 'handover' | 'debt' | 'sell' | 'quest' | 'fair' | 'hull' | 'sail', to: string, params: object, goodId?: string, profit?: number}[]} */
export function portCards(state) {
  /** @type {ReturnType<typeof portCards>} */
  const cards = [];
  const contract = readyContract(state), quote = deliverQuote(state), goal = objective(state);
  if (contract || (quote && !quote.blocked)) cards.push({ kind: 'handover', to: 'screen_guild_hall', params: {}, goodId: contract?.goodId ?? quote?.goodId });
  if (state.debts[state.portId]) cards.push({ kind: 'debt', to: 'screen_guild_hall', params: {} });
  let best = null;
  for (const goodId of Object.keys(GOODS)) {
    const qty = spareUnits(state, goodId), profit = qty ? quoteSell(state, goodId, qty).profit : 0;
    if (profit > (best?.profit ?? 0)) best = { goodId, profit };
  }
  if (best) cards.push({ kind: 'sell', to: 'screen_market', params: { goodId: best.goodId }, ...best });
  if (goal) cards.push({ kind: 'quest', ...questPlace(state, goal) });
  if (fairAt(state.portId, state.day)) cards.push({ kind: 'fair', to: 'screen_market', params: {} });
  if (hullWeak(state)) cards.push({ kind: 'hull', to: 'screen_shipyard', params: {} });
  if (!cards.length) cards.push({ kind: 'sail', to: 'screen_sea_map', params: {} });
  return cards.slice(0, 4);
}
