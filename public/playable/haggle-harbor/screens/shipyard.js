// screen_shipyard. Stream 7. Layout: design/SCREEN_SPECS.md section 5.
import { draw } from '../art/draw.js';
import { SHIP_IDS, STAT_IDS, UPGRADE_IDS } from '../core/ids.js';
import { CAPTAINS } from '../data/captains.js';
import { SHIPS, UPGRADES } from '../data/ships.js';
import { fx } from '../fx/fx.js';
import { neighbors, tripQuote } from '../sys/routes.js';
import { hullWeak, repairQuote, shipStats, swapQuote, upgradeQuote } from '../sys/ship.js';
import { moved } from '../ui/frame.js';
import { announce, button, card, h, meter, newId, svg, tabs } from '../ui/widgets.js';

const MAX_LEVEL = 3;
/** Firepower is a real number; every stat is shown with at most one decimal. Pure. @param {number} x @returns {number} */
export const shown = x => Math.round(x * 10 + 1e-6) / 10;
/** Difference of the two numbers on screen, so that the player's own sum agrees. Pure. @param {number} to @param {number} from @returns {number} */
export const change = (to, from) => shown(shown(to) - shown(from)) + 0;
/** Coins a day at sea with this ship, with the captain's share off; one decimal, because the rules round the whole trip. Pure.
 * @param {string} shipId @param {string} captainId @returns {number} */
export const dayUpkeep = (shipId, captainId) => shown(SHIPS[shipId].upkeep * CAPTAINS[captainId].upkeepMul);
/** Would the player be unable to pay for any trip right after this swap? The sea map's own rule decides, so an empty hold, which may
 * always sail, gives no warning. Pure. @param {import('../core/types.js').State} state @param {string} shipId @returns {boolean} */
export function strands(state, shipId) {
  const { cost, stats } = swapQuote(state, shipId), after = { ...state, shipId, hull: stats.hull, coins: state.coins - cost };
  return neighbors(after, after.portId).every(id => tripQuote(after, id).blocked?.reason === 'noUpkeep');
}
/** The ship in use first, the others in GLOSSARY order. Pure. @param {string} shipId @returns {string[]} */
export const shipOrder = shipId => [shipId, ...SHIP_IDS.filter(id => id !== shipId)];

const ticked = text => h('p', { class: 'yard-ok', tabIndex: -1 }, svg(draw.icon('ico_ok')), h('span', null, text));

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_shipyard', dock: true,
  mount(root, ctx) {
    const { t, fmt, store } = ctx, dispatch = action => store.dispatch(action);
    const has = el => el.contains(document.activeElement);

    // Ship block
    const picture = h('div', { class: 'yard-pic' }), name = h('h2');
    const hull = meter({ label: fmt.name('hull'), value: 0, max: 1, text: '' });
    const facts = h('dl', { class: 'yard-facts' }), fact = {};
    for (const stat of STAT_IDS.slice(1)) {
      fact[stat] = h('dd');
      facts.append(h('div', null, svg(draw.icon(`ico_${stat}`)), h('dt', null, fmt.name(stat)), fact[stat]));
    }
    const repair = button({ label: '', action: 'repair', quiet: true, onPress: () => { dispatch({ type: 'shipyard.repair' }); } });
    const sound = ticked(t('shipyard.sound_hull'));

    /** Card with room for more than plain lines between its head and its buttons. */
    const cardWith = (props, ...body) => {
      const made = card(props);
      made.el.lastElementChild?.before(...body);
      return { ...made, title: /** @type {HTMLElement} */ (made.el.querySelector('h3')), row: /** @type {HTMLElement} */ (made.el.querySelector('.card-buttons')) };
    };

    // Upgrades
    const upgrades = UPGRADE_IDS.map(id => {
      const { stat } = UPGRADES[id], pips = Array.from({ length: MAX_LEVEL }, () => h('i')), level = h('span'), values = h('p', { class: 'yard-values' }), done = ticked(t('shipyard.maxed'));
      const buy = button({ label: '', action: `upgrade-${id}`, quiet: true, onPress: () => { dispatch({ type: 'shipyard.upgrade', upgradeId: id }); } });
      const { el, title, row } = cardWith({ title: fmt.name(id), icon: `ico_${stat}`, buttons: [buy.el] }, h('p', { class: 'yard-level' }, h('span', { class: 'pips', 'aria-hidden': true }, pips), level), values, done);
      title.tabIndex = -1;
      return {
        el, title, pips, buy,
        set(state) {
          const q = upgradeQuote(state, id), top = q.level >= MAX_LEVEL, reason = q.blocked?.reason;
          pips.forEach((pip, i) => pip.classList.toggle('is-on', i < q.level));
          level.textContent = t('shipyard.level', { n: fmt.num(q.level), max: fmt.num(MAX_LEVEL) });
          values.textContent = `${fmt.name(stat)} ${fmt.num(shown(q.from))}${top ? '' : ` → ${fmt.num(shown(q.to))}`}`;
          const lost = top && has(buy.el);
          row.hidden = top;
          done.hidden = !top;
          if (!top) buy.set({ label: t('shipyard.upgrade', { cost: fmt.num(q.cost) }), blocked: q.blocked, icon: reason === 'needTier' ? 'ico_lock' : undefined });
          if (lost) title.focus({ preventScroll: true });
        },
      };
    });

    // Ships
    const ships = SHIP_IDS.map(id => {
      const rows = h('dl', { class: 'yard-stats' }), yours = ticked(t('shipyard.yours')), note = h('p', { class: 'yard-note' }, t('shipyard.trade_in'));
      const swap = button({ label: '', action: `swap-${id}`, quiet: true, onPress: () => { dispatch({ type: 'shipyard.swap', shipId: id }); } });
      const { el, title, row } = cardWith({ title: fmt.name(id), buttons: [swap.el] }, rows, yours);
      title.before(h('div', { class: 'yard-small' }, svg(draw.ship(id))));
      title.tabIndex = -1;
      el.append(note);
      return {
        el, title,
        set(state) {
          const mine = id === state.shipId, now = shipStats(state), q = swapQuote(state, id), stats = mine ? now : q.stats;
          rows.replaceChildren(...STAT_IDS.map(stat => {
            const by = change(stats[stat], now[stat]), way = by > 0 ? 'up' : by < 0 ? 'down' : '';
            return h('div', { class: way && `is-${way}` }, h('dt', null, fmt.name(stat)), way && svg(draw.icon(`ico_trend_${way}`, 16), { px: 16 }), h('dd', null, fmt.num(shown(stats[stat])), way && ` (${fmt.signed(by)})`));
          }));
          // Upkeep is a cost: the arrow says up or down, the colour better or worse.
          const paid = dayUpkeep(state.shipId, state.captainId), due = dayUpkeep(id, state.captainId);
          rows.append(h('div', { class: mine ? '' : due > paid ? 'is-down' : 'is-up', 'data-row': 'upkeep' }, h('dt', null, t('shipyard.upkeep')),
            !mine && svg(draw.icon(`ico_trend_${due > paid ? 'up' : 'down'}`, 16), { px: 16 }), h('dd', null, mine ? '' : `${fmt.num(paid)} \u2192 `, fmt.num(due))));
          yours.hidden = !mine;
          note.hidden = mine;
          row.hidden = mine;
          if (mine) return;
          const label = q.cost < 0 ? t('shipyard.swap_back', { n: fmt.num(-q.cost) }) : t('shipyard.swap', { cost: fmt.num(q.cost) });
          swap.set({ label, blocked: q.blocked, confirm: !q.blocked && strands(state, id) ? `${label} · ${t('voyage.no_upkeep')}` : label });
        },
      };
    });
    const shipList = h('div', { class: 'yard-list' }, ships.map(s => s.el));

    // Tabs: each keeps its own scroll position, in the wide layouts of the panel and in the tall ones of the whole screen.
    const lists = { upgrades: h('div', { class: 'yard-list' }, upgrades.map(u => u.el)), ships: shipList };
    let open = 'upgrades';
    /** @type {Record<string, number[]>} */
    const kept = {};
    const bar = tabs({ label: fmt.name('shipyard'), value: open, items: Object.keys(lists).map(id => ({ id, label: t(`shipyard.${id}`) })), onChange: showTab });
    const panel = h('div', { class: 'split-panel' }, h('div', { class: 'yard-tabs' }, bar.el), Object.values(lists));
    const boxes = [root, panel];
    for (const [id, list] of Object.entries(lists)) {
      const tab = bar.el.querySelector(`[data-value="${id}"]`);
      list.id = newId();
      list.hidden = id !== open;
      list.setAttribute('role', 'tabpanel');
      list.setAttribute('aria-label', t(`shipyard.${id}`));
      tab?.setAttribute('aria-controls', list.id);
    }
    /** Highest scroll position that keeps the tab bar where it is. */
    const topOf = box => (box === root ? panel.offsetTop : 0);
    function showTab(id) {
      kept[open] = boxes.map(box => box.scrollTop);
      open = id;
      for (const [key, list] of Object.entries(lists)) list.hidden = key !== id;
      boxes.forEach((box, i) => { box.scrollTop = kept[id]?.[i] ?? Math.min(box.scrollTop, topOf(box)); });
    }

    root.append(h('div', { class: 'split' },
      h('div', { class: 'split-scene yard-scene' }, h('h1', null, fmt.name('shipyard')),
        h('div', { class: 'yard-ship' }, picture, h('div', { class: 'yard-who' }, name, h('div', { class: 'yard-hull' }, h('span', { 'aria-hidden': true }, fmt.name('hull')), hull.el))),
        facts, repair.el, sound),
      panel));

    let ship = '';
    return {
      update(state, events) {
        if (!state) return;
        const stats = shipStats(state), fix = repairQuote(state), full = fix.blocked?.reason === 'hullSound', weak = hullWeak(state), value = `${fmt.num(state.hull)}/${fmt.num(stats.hull)}`;
        const seen = type => events.find(e => e.type === type);
        if (ship !== state.shipId) {
          ship = state.shipId;
          picture.replaceChildren(svg(draw.ship(ship)));
          name.textContent = fmt.name(ship);
          const order = shipOrder(ship).map(id => ships[SHIP_IDS.indexOf(id)].el);
          if (order.some((el, i) => el !== shipList.children[i])) shipList.replaceChildren(...order);
        }
        hull.set({ value: state.hull, max: stats.hull, text: value, bad: weak });
        for (const [stat, el] of Object.entries(fact)) el.textContent = fmt.num(shown(stats[stat]));

        const lost = full && has(repair.el);
        repair.el.hidden = full;
        sound.hidden = !full;
        if (!full) {
          // Too few coins for one point: the button shows that one point and its price.
          const [n, cost] = fix.blocked ? [1, state.coins + fix.blocked.data.n] : [fix.n, fix.cost];
          repair.set({ label: t('shipyard.repair', { n: fmt.num(n), cost: fmt.num(cost) }), blocked: fix.blocked, kind: weak ? 'primary' : 'plain' });
        }
        upgrades.forEach(u => u.set(state));
        ships.forEach(s => s.set(state));

        const bought = seen('upgradeBought'), swapped = seen('shipChanged');
        // A double press buys one level or one repair; a calm second press goes on.
        if (bought || seen('shipRepaired')) moved();
        // The hull bar grows by the transition of the shared meter; M24 is for the new level box.
        if (seen('shipRepaired')) {
          if (lost) sound.focus({ preventScroll: true }); else announce(`${fmt.name('hull')} ${value}`);
        }
        if (bought) {
          fx.motion(upgrades[UPGRADE_IDS.indexOf(bought.upgradeId)].pips[bought.level - 1], 'M24');
          ctx.notices.toast(`${fmt.name(bought.upgradeId)} · ${t('shipyard.level', { n: fmt.num(bought.level), max: fmt.num(MAX_LEVEL) })}`, 'good');
        }
        if (swapped) {
          fx.motion(picture, 'M25');
          boxes.forEach(box => { box.scrollTop = Math.min(box.scrollTop, topOf(box)); });
          if (open === 'ships') ships[SHIP_IDS.indexOf(ship)].title.focus({ preventScroll: true });
        }
      },
      focusTarget: () => (repair.el.hidden || repair.el.getAttribute('aria-disabled') ? bar.el.querySelector('[aria-selected="true"]') : repair.el),
      destroy() {},
    };
  },
};
