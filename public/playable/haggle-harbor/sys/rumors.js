// Rumours at the guild hall. Pure. Stream 6. Rules: port-services section 5.
import { reject } from '../core/actions.js';
import { GOOD_IDS, RUMOR_IDS } from '../core/ids.js';
import { rand01 } from '../core/rng.js';
import { GOODS } from '../data/goods.js';
import { daysLeft, fairAt, fairDaysUntil } from './calendar.js';
import { boardEnd, offers } from './contracts.js';
import { askPrice, bidPrice, isSold, midPrice } from './market.js';
import { isOpen, openPorts } from './ports.js';

/** @typedef {import('../core/types.js').State} State */
/** @typedef {import('../core/types.js').Rumor} Rumor */
const KEEP = 8, TOP = 3, FAIR_AHEAD = 14;
/** RUMOR_IDS is also the order in which a template without candidates is replaced. */
const typeOf = r => RUMOR_IDS[r < 0.4 ? 0 : r < 0.6 ? 1 : r < 0.8 ? 2 : 3];
const phaseEnd = day => day + daysLeft(day) - 1;

/** Candidates of one template, all of them true today. @returns {object[]} */
function candidates(state, templateId, ports) {
  const { day } = state, goods = GOOD_IDS.filter(id => isOpen(state, GOODS[id].madeAt));
  if (templateId === 'high' || templateId === 'low') {
    const high = templateId === 'high', score = (p, g) => (high ? midPrice(state, p, g) / GOODS[g].avg : -midPrice(state, p, g) / GOODS[g].base[p]);
    return ports.flatMap(portId => goods.filter(g => high || isSold(state, portId, g)).map(goodId => ({ portId, goodId, score: score(portId, goodId) })))
      .sort((x, y) => y.score - x.score).slice(0, TOP)
      .map(({ portId, goodId }) => ({ portId, goodId, price: (high ? bidPrice : askPrice)(state, portId, goodId), expires: phaseEnd(day) }));
  }
  if (templateId === 'fair') {
    return ports.map(portId => ({ portId, fairDay: day + fairDaysUntil(portId, day) })).filter(({ fairDay }) => fairDay > day && fairDay <= day + FAIR_AHEAD)
      .map(({ portId, fairDay }) => ({ portId, fairDay, catId: fairAt(portId, fairDay), expires: fairDay - 1 }));
  }
  return ports.flatMap(portId => offers(state, portId).filter(o => o.templateId === 'contract_procure')
    .map(({ goodId, qty, rewardCoin }) => ({ portId, goodId, qty, price: rewardCoin, expires: boardEnd(day) })));
}

/** What guild.listen would tell now. @param {State} state @returns {Rumor | null} null when already heard */
export function nextRumor(state) {
  if (state.rumorHeard) return null;
  const { seed, portId: here, day } = state, r = k => rand01(`${seed}|rumor|${here}|${day}|${k}`), ports = openPorts(state).filter(id => id !== here);
  for (const templateId of [typeOf(r('type')), ...RUMOR_IDS]) {
    const list = candidates(state, templateId, ports);
    if (list.length) return { templateId, portId: '', goodId: null, catId: null, price: null, qty: null, fairDay: null, day, expires: day, ...list[Math.floor(r('item') * list.length)] };
  }
  return null;
}

/** Rumours still valid today, newest first. @param {State} state @returns {Rumor[]} */
export const liveRumors = state => state.rumors.filter(r => r.expires >= state.day);

/** Text of a rumour. @param {Rumor} rumor @param {number} today @param {(key: string, vars: object) => string} t @param {import('../core/i18n.js').Format} fmt @returns {string} */
export function rumorText(rumor, today, t, fmt) {
  const { templateId, portId, goodId, catId, price, qty, fairDay } = rumor, vars = { port: fmt.name(portId) };
  if (goodId !== null) vars.good = fmt.name(goodId);
  if (catId !== null) vars.category = fmt.name(catId);
  if (price !== null) vars.price = fmt.num(price);
  if (qty !== null) vars.qty = fmt.num(qty);
  if (fairDay !== null) vars.days = fmt.days(Math.max(0, fairDay - today));
  return t(`guild.rumor.${templateId}`, vars);
}

/** @param {State} state @returns {import('../core/types.js').Reject | null} */
export const listenBlock = state => (nextRumor(state) ? null : reject('noNews'));

/** @type {import('../core/types.js').ActionTable} */
export const actions = {
  'guild.listen': {
    check: listenBlock,
    apply(draft, action, emit) {
      const rumor = /** @type {Rumor} */ (nextRumor(draft)), { templateId, portId, goodId, day } = rumor;
      // The price book always holds selling prices, so a "cheap" rumour notes the bid as well.
      if (goodId && (templateId === 'high' || templateId === 'low')) {
        (draft.ledger[portId] ??= {})[goodId] = { sell: bidPrice(draft, portId, goodId), day, source: 'rumor' };
      }
      draft.rumors = [rumor, ...liveRumors(draft)].slice(0, KEEP);
      draft.rumorHeard = true;
      emit('rumorHeard', { rumor });
    },
    list: state => (listenBlock(state) ? [] : [{ type: 'guild.listen' }]),
  },
};
