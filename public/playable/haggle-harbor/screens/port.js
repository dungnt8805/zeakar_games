// screen_port. Stream 4. Layout: design/SCREEN_SPECS.md section 3.
import { TIER_IDS } from '../core/ids.js';
import { draw, scenery } from '../art/draw.js';
import { PORTS } from '../data/ports.js';
import { TIERS } from '../data/trust.js';
import { fairAt, phaseOf } from '../sys/calendar.js';
import { portCards, readyContract } from '../sys/ports.js';
import { deliverQuote, objective, questSteps } from '../sys/quests.js';
import { tierAt } from '../sys/trust.js';
import { button, card, h, meter, svg } from '../ui/widgets.js';

/** Quest step in words. @param {import('../core/types.js').Ctx} ctx @param {{key: string, vars: object}} step @returns {string} */
export function stepText({ t, fmt }, { key, vars }) {
  return t(key, Object.fromEntries(Object.entries(vars).map(([k, v]) => [k.replace(/Id$/, ''), typeof v === 'number' ? fmt.num(v) : fmt.name(v)])));
}
/** @param {import('../core/types.js').Ctx} ctx @param {{amount: number, due: number}} debt @returns {string} */
export const debtText = ({ t, fmt }, { amount, due }) => t('common.debt', { n: fmt.num(amount), day: fmt.num(due) });

/** Tier, bar towards the next tier, points left. @param {import('../core/types.js').Ctx} ctx */
export function trustMeter(ctx) {
  const { t, fmt } = ctx, knots = h('span', { class: 'trust-knots' }), tier = h('b'), left = h('p', { class: 'trust-left' }), bar = meter({ label: '', value: 0, max: 1, text: '' });
  return {
    el: h('div', { class: 'trust' }, h('div', { class: 'trust-tier' }, knots, tier), bar.el, left),
    /** @param {import('../core/types.js').State} state @param {string} portId */
    set(state, portId) {
      const id = tierAt(state, portId), at = TIER_IDS.indexOf(id), next = TIER_IDS[at + 1], points = state.trust[portId], goal = next && TIERS[next].min;
      knots.replaceChildren(svg(draw.trust(at + 1)));
      tier.textContent = fmt.name(id);
      bar.set({ label: `${fmt.name(portId)}, ${fmt.name('trust')}, ${fmt.name(id)}`, value: next ? points : 1, max: goal || 1, text: next ? `${fmt.num(points)}/${fmt.num(goal)}` : fmt.num(points) });
      left.hidden = !next;
      left.textContent = next ? t('port.trust_left', { n: fmt.num(goal - points), tier: fmt.name(next) }) : '';
    },
  };
}

/** Words of a suggestion card.
 * @param {import('../core/types.js').Ctx} ctx @param {import('../core/types.js').State} state @param {ReturnType<typeof portCards>[number]} item @returns {{title: string, icon: string, lines: string[]}} */
export function cardFace(ctx, state, item) {
  const { t, fmt } = ctx, port = fmt.name(state.portId);
  if (item.kind === 'handover') {
    const contract = readyContract(state), quote = deliverQuote(state), goal = objective(state), said = [];
    if (contract) said.push(t('guild.cargo_to', { qty: fmt.num(contract.qty), good: fmt.name(contract.goodId), port }));
    if (quote && !quote.blocked && goal) said.push(stepText(ctx, questSteps(state, goal.questId).find(s => !s.done && s.key === 'story.step.deliver') ?? goal));
    return { title: said[0] ?? t('guild.hand_over'), icon: draw.good(item.goodId ?? ''), lines: said.slice(1) };
  }
  const debt = state.debts[state.portId];
  if (item.kind === 'debt') return { title: debtText(ctx, debt), icon: debt.due < state.day ? 'ico_bad' : 'ico_tide_coin', lines: [] };
  if (item.kind === 'sell') return { title: t('port.sell_here', { good: fmt.name(item.goodId ?? ''), result: fmt.result(item.profit ?? 0) }), icon: draw.good(item.goodId ?? ''), lines: [] };
  if (item.kind === 'quest') {
    const goal = objective(state);
    return { title: t('port.next_task'), icon: 'ico_ledger', lines: goal ? [stepText(ctx, goal) + (goal.target > 1 ? ` · ${fmt.num(goal.value)}/${fmt.num(goal.target)}` : '')] : [] };
  }
  if (item.kind === 'fair') return { title: t('shell.fair', { port, category: fmt.name(fairAt(state.portId, state.day) ?? '') }), icon: 'ico_great_fair', lines: [] };
  if (item.kind === 'hull') return { title: t('port.hull_low'), icon: 'ico_crack', lines: [] };
  return { title: t('voyage.pick'), icon: 'ico_sea_map', lines: [] };
}

/** Name ID of a screen: the place itself, only the sea map is named as a screen. @param {string} to @returns {string} */
export const placeName = to => (to === 'screen_sea_map' ? to : to.slice(7));
/** The one moving thing of the scene (GAME_FEEL 4.5): the lanterns at lantern_wharf, the deep water elsewhere. */
function markMoving(scene, portId, phaseId) {
  const paths = [...scene.querySelectorAll('path')], deep = scenery.phase[phaseId]?.deep;
  const moving = portId === 'lantern_wharf' ? paths.filter(p => /^M[\d.]+ [\d.]+h[\d.]+q/.test(p.getAttribute('d') ?? '')) : paths.filter(p => p.getAttribute('fill') === deep);
  if (!moving.length) return;
  const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  group.setAttribute('class', 'bob');
  moving[0].before(group);
  group.append(...moving);
}

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_port', dock: true,
  mount(root, ctx) {
    const { fmt, router } = ctx;
    const title = h('h1', { tabIndex: -1 }), scene = h('div', { class: 'split-scene port-scene' }), badge = h('span', { class: 'port-badge' }), faction = h('span'), trust = trustMeter(ctx);
    const list = h('div', { class: 'port-cards' });
    root.append(h('div', { class: 'split port' }, scene, h('div', { class: 'split-panel' }, title, h('div', { class: 'port-head' }, h('p', { class: 'port-faction' }, badge, faction), trust.el), list)));
    const made = new Map();
    let shown = '';

    const show = (state, item) => {
      let one = /** @type {any} */ (made.get(item.kind));
      if (!one) {
        made.set(item.kind, one = { item });
        one.go = button({ label: '', action: `card-${item.kind}`, kind: 'icon', onPress: () => router.go(one.item.to, one.item.params) });
        one.card = card({ title: '', buttons: [one.go.el] });
        one.card.el.dataset.card = item.kind;
        if (item.kind === 'quest') one.card.el.dataset.tut = 'quest-card';
      }
      one.item = item;
      one.card.set(cardFace(ctx, state, item));
      one.go.set({ label: fmt.name(placeName(item.to)) });
      return one.card.el;
    };
    return {
      update(state) {
        if (!state) return;
        const { portId } = state, phaseId = phaseOf(state.day);
        if (shown !== portId + phaseId) {
          shown = portId + phaseId;
          scene.replaceChildren(svg(draw.port(portId, phaseId)));
          markMoving(scene, portId, phaseId);
          title.textContent = fmt.name(portId);
          badge.replaceChildren(svg(draw.badge(PORTS[portId].factionId), { px: 20 }));
          faction.textContent = fmt.name(PORTS[portId].factionId);
        }
        trust.set(state, portId);
        const cards = portCards(state).map(item => show(state, item));
        if (cards.length !== list.children.length || cards.some((el, i) => el !== list.children[i])) list.replaceChildren(...cards);
      },
      focusTarget: () => title,
      destroy() {},
    };
  },
};
