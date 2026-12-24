// screen_guild_hall. Stream 6. Layout: design/SCREEN_SPECS.md section 6.
import { draw } from '../art/draw.js';
import { TIER_IDS } from '../core/ids.js';
import { MISSED_TRUST, TIERS } from '../data/trust.js';
import { costOfAccepting, handOverBlock, offers, usesPromised } from '../sys/contracts.js';
import { canReport, currentQuest, deliverQuote, objective, questSteps } from '../sys/quests.js';
import { listenBlock, liveRumors, rumorText } from '../sys/rumors.js';
import { debtQuote, tierOf, trustChange } from '../sys/trust.js';
import { button, card, h, meter, reveal, svg } from '../ui/widgets.js';
import { stepText } from './port.js';

/** @typedef {import('../core/types.js').State} State */
/** What the quest card offers here. Pure. A quest is never accepted by a button.
 * main: guild.report, or a hand-over of qty units with the reason when it is locked. extra: another screen that helps.
 * @param {State} state
 * @returns {null | {questId: string, main: null | {report: boolean, qty: number, goodId?: string, blocked: import('../core/types.js').Reject | null}, extra: null | {to: string, params: object}}} null in free trade */
export function questPanel(state) {
  const questId = currentQuest(state), goal = objective(state);
  if (!questId || !goal) return null;
  const map = portId => ({ to: 'screen_sea_map', params: { portId } });
  if (canReport(state)) return { questId, main: { report: true, qty: 0, blocked: null }, extra: null };
  if (state.quests[questId].state === 'ready') return { questId, main: null, extra: map(goal.portId) };
  const quote = deliverQuote(state);
  if (!quote) return { questId, main: null, extra: goal.key === 'story.step.defeat' ? { to: 'screen_ledger', params: { tab: 'journey' } } : null };
  const { goodId, n: qty, blocked } = quote;
  return { questId, main: { report: false, qty, goodId, blocked }, extra: blocked?.reason === 'wrongPort' ? map(/** @type {{portId: string}} */ (blocked.data).portId) : null };
}

/** Presses this close in time and place are one double press. */
const DOUBLE_MS = 500, DOUBLE_PX = 32;

/** Every action here moves the cards, so another control can land under the pointer or get the focus. After a press that did
 * something the rest of a double press therefore reaches no button. Another place, Tab, or a short pause is a new press.
 * @param {HTMLElement} root @returns {() => void} call it when a press did something */
function onePress(root) {
  /** @typedef {{at: number, x: number, y: number, byKey: boolean}} Press */
  let press = /** @type {Press | null} */ (null), acted = /** @type {Press | null} */ (null);
  const read = event => ({ at: event.timeStamp, x: event.clientX, y: event.clientY, byKey: event.detail === 0 });
  const isRest = (now, count) => acted && acted.byKey === now.byKey && (now.byKey || Math.hypot(now.x - acted.x, now.y - acted.y) <= DOUBLE_PX) && (now.at - acted.at < DOUBLE_MS || count > 1);
  root.addEventListener('click', event => {
    const now = read(event);
    if (acted && isRest(now, event.detail)) { acted.at = now.at; event.stopPropagation(); } else { press = now; acted = null; }
  }, true);
  // The rest of a double press may land on text, which would take the focus away.
  root.addEventListener('mousedown', event => { if (isRest(read(event), event.detail)) event.preventDefault(); }, true);
  root.addEventListener('keydown', event => { if (event.key !== 'Enter' && event.key !== ' ') acted = null; }, true);
  return () => { acted = press; };
}
const seen = el => el.isConnected && el.getClientRects().length > 0;

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_guild_hall', dock: true,
  mount(el, ctx) {
    const { t, fmt, store, router } = ctx;
    const { num, name } = fmt, p = (cls, ...inside) => h('p', { class: cls }, ...inside);
    const pic = (id, px = 24) => svg(draw.icon(id, px), { px });
    const area = (id, title, ...inside) => h('section', { class: `guild-${id}` }, h('h2', null, title), ...inside);
    const press = (action, props = {}, args = {}) => button({ label: '', action, onPress: () => act({ type: action, ...args }), ...props });
    const act = action => { done(); store.dispatch(action); };

    const h1 = h('h1', { tabIndex: -1 }, name('guild_hall')), badge = h('span', { class: 'guild-badge' }), tierName = h('strong'), trustLeft = p('guild-note');
    const trust = meter({ label: '', value: 0, max: 1, text: '' });

    let panel = /** @type {ReturnType<typeof questPanel>} */ (null);
    const main = press('quest.deliver', { onPress: () => act({ type: panel?.main?.report ? 'quest.report' : 'quest.deliver' }) });
    const extra = press('quest-extra', { onPress: () => { if (panel?.extra) router.go(panel.extra.to, panel.extra.params); } });
    const questCard = card({ title: '', buttons: [main.el, extra.el] }), steps = h('ul', { class: 'guild-steps' });
    questCard.el.lastElementChild?.before(steps);
    const quest = area('quest', t('port.next_task'), questCard.el);

    const debtLine = h('p'), pay = press('guild.payDebt'), debt = h('section', { class: 'card guild-debt' }, debtLine, h('div', { class: 'card-buttons' }, pay.el));
    const activeBox = h('div', { class: 'guild-list' }), offerBox = h('div', { class: 'guild-list' }), none = p('guild-note', t('guild.none')), active = area('active', t('guild.active'), activeBox);
    const news = h('p', { class: 'guild-news', 'aria-live': 'polite' }), listen = press('guild.listen', { label: t('guild.listen'), icon: 'ico_rumor' });

    const split = h('div', { class: 'split' },
      h('div', { class: 'split-scene guild-col' }, h1, h('div', { class: 'guild-trust' }, badge, tierName, trust.el, trustLeft), quest, debt, active),
      h('div', { class: 'split-panel guild-col' }, area('board', t('guild.contracts'), none, offerBox), area('rumors', t('ledger.rumors'), news, listen.el))), done = onePress(split);
    el.append(split);

    function contractCard(action, { contractId, templateId }) {
      const go = press(action, { label: t('guild.accept'), quiet: true }, { contractId }), box = card({ title: name(templateId), icon: `ico_${templateId}`, buttons: [go.el] });
      const good = h('span', { class: 'guild-good' }), cargo = p('guild-cargo'), due = h('span'), dueLine = p('guild-due', pic('ico_warn', 16), due), reward = h('p'), who = p('guild-note');
      const late = h('span'), lateLine = p('guild-late is-warn', pic('ico_warn', 16), late);
      const info = h('div', { class: 'guild-info' }, good, cargo, dueLine, reward, ...(action === 'guild.accept' ? [who, lateLine] : [])), row = /** @type {HTMLElement} */ (box.el.lastElementChild);
      row.before(info);
      // The hand-over button can be pinned, so what it asks for stays beside it.
      if (action === 'guild.handOver') box.el.append(h('div', { class: 'guild-ask' }, cargo, row));
      if (templateId === 'contract_rush') { box.el.classList.add('is-rush'); box.el.firstElementChild?.append(pic('ico_wind_change')); }
      return {
        el: box.el,
        set(c, left, look) {
          good.replaceChildren(svg(draw.good(c.goodId), { px: 32 }));
          cargo.textContent = t('guild.cargo_to', { qty: num(c.qty), good: name(c.goodId), port: name(c.toPortId) });
          due.textContent = t('guild.due', { day: num(c.due), days: fmt.days(left) });
          dueLine.classList.toggle('is-warn', left <= 1);
          reward.textContent = t('guild.reward', { coins: num(c.rewardCoin), trust: num(c.trustDelta) });
          who.textContent = t(c.sealed ? 'guild.supplied' : 'guild.you_buy');
          late.textContent = look.confirm ?? '';
          lateLine.hidden = !look.confirm;
          go.set(look);
        },
      };
    }
    /** Cards stay the same elements while their contract is listed, so the focus stays where it was. */
    const listOf = (box, action) => {
      const cards = new Map();
      return (list, paintCard) => {
        for (const [id, made] of cards) if (!list.some(c => c.contractId === id)) { made.el.remove(); cards.delete(id); }
        list.forEach((c, i) => {
          const made = cards.get(c.contractId) ?? contractCard(action, c);
          cards.set(c.contractId, made);
          if (box.children[i] !== made.el) box.insertBefore(made.el, box.children[i] ?? null);
          paintCard(made, c);
        });
      };
    };
    const paintActive = listOf(activeBox, 'guild.handOver'), paintOffers = listOf(offerBox, 'guild.accept');
    /** Look of a hand-over button, for quests and contracts. Goods that somebody else was promised take a second press.
     * @param {ReturnType<typeof usesPromised>} other */
    const handOver = (qty, blocked, primary, other) => ({ blocked, confirm: !blocked && other ? t(other.by === 'quest' ? 'market.needed' : 'market.promised', { qty: num(other.n), port: name(other.portId) }) : undefined, kind: primary ? 'primary' : 'plain', label: blocked ? t('guild.hand_over') : t('guild.hand_over_n', { qty: num(qty) }) });

    /** Which contract an offer would cost. @param {State} state @param {import('../sys/contracts.js').Offer} c */
    const lateText = (state, c) => {
      const lost = c.blocked ? null : costOfAccepting(state, c);
      return lost ? t('voyage.late', { good: name(lost.goodId), port: name(lost.toPortId), from: name(lost.fromPortId), trust: num(Math.abs(trustChange(state, lost.fromPortId, MISSED_TRUST))) }) : undefined;
    };

    function paintTrust(points) {
      const tierId = tierOf(points), level = TIER_IDS.indexOf(tierId) + 1, next = TIER_IDS[level], goal = next && TIERS[next].min;
      badge.replaceChildren(svg(draw.trust(level)));
      tierName.textContent = name(tierId);
      trust.set({ label: `${name('trust')} · ${name(tierId)}`, value: next ? points : 1, max: goal || 1, text: next ? `${num(points)}/${num(goal)}` : num(points) });
      trustLeft.hidden = !next;
      trustLeft.textContent = next ? t('port.trust_left', { n: num(goal - points), tier: name(next) }) : '';
    }

    /** @param {State} state */
    function paintQuest(state) {
      const goal = objective(state);
      panel = questPanel(state);
      quest.hidden = !panel;
      if (!panel || !goal) return;
      const { questId, main: now, extra: way } = panel;
      questCard.set({ title: t(`story.${questId}.title`) });
      const rows = questSteps(state, questId);
      if (!goal.stepId) rows.push({ ...goal, stepId: '', done: false });
      steps.replaceChildren(...rows.map(s => h('li', { class: s.done && 'is-done' },
        s.done ? svg(draw.icon('ico_ok', 16), { px: 16, label: t('ledger.done') }) : h('i'), h('span', null, stepText(ctx, s)), s.target > 1 && h('b', { class: 'num' }, `${num(s.value)}/${num(s.target)}`))));
      main.el.hidden = !now;
      if (now?.report) main.set({ kind: 'primary', blocked: null, confirm: undefined, action: 'quest.report', quiet: false, label: t('guild.report') });
      else if (now) main.set({ ...handOver(now.qty, now.blocked, !now.blocked, now.goodId ? usesPromised(state, now.goodId, now.qty) : null), action: 'quest.deliver', quiet: true });
      extra.el.hidden = !way;
      if (way) extra.set(way.to === 'screen_ledger' ? { label: name('ledger'), icon: 'ico_ledger' } : { label: name('screen_sea_map'), icon: 'ico_sea_map' });
    }

    /** @param {State} state */
    function paint(state) {
      const { day, portId } = state, owe = debtQuote(state), list = offers(state), last = liveRumors(state)[0], text = last ? rumorText(last, day, t, fmt) : '';
      paintTrust(state.trust[portId]);
      paintQuest(state);
      debt.hidden = !owe;
      if (owe) {
        debtLine.textContent = t('common.debt', { n: num(owe.amount), day: num(owe.due) });
        debtLine.classList.toggle('is-warn', owe.due - day <= 1);
        pay.set({ label: t('guild.pay_debt', { n: num(owe.amount) }), blocked: owe.blocked });
      }

      // The one primary button is the first thing that can be done now: the quest, else a contract.
      let free = !panel?.main || Boolean(panel.main.blocked);
      const mine = state.contracts.filter(c => !c.sealed && c.toPortId === portId);
      active.hidden = !mine.length;
      paintActive(mine, (made, c) => {
        const blocked = handOverBlock(state, c.contractId);
        made.set(c, c.due - day, handOver(c.qty, blocked, free && !blocked, usesPromised(state, c.goodId, c.qty, c.contractId)));
        free &&= Boolean(blocked);
      });
      none.hidden = list.length > 0;
      paintOffers(list, (made, c) => made.set(c, c.due - day, { blocked: c.blocked, confirm: lateText(state, c) }));

      if (news.textContent !== text) news.textContent = text;
      listen.set({ blocked: listenBlock(state) });
    }

    return {
      update(state) {
        if (!state) return;
        const had = /** @type {HTMLElement} */ (document.activeElement), order = el.contains(had) ? [...el.querySelectorAll('button')] : null;
        paint(state);
        if (!order || (document.activeElement === had && seen(had))) return;
        // The pressed card is gone: on to the next button, or to the heading.
        const next = seen(had) ? had : order.slice(order.findIndex(b => b === had) + 1).find(seen) ?? h1;
        next.focus({ preventScroll: true });
        reveal(next);
      },
      focusTarget: () => /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.btn--primary')]).find(seen) ?? null,
      destroy() {},
    };
  },
};
