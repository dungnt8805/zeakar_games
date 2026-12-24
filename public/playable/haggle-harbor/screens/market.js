// screen_market. Stream 3. Layout: design/SCREEN_SPECS.md section 4.
import { reject } from '../core/actions.js';
import { GOOD_IDS } from '../core/ids.js';
import { draw } from '../art/draw.js';
import { GOODS } from '../data/goods.js';
import { fx } from '../fx/fx.js';
import { fairAt } from '../sys/calendar.js';
import { holdUsed, owned } from '../sys/cargo.js';
import { bestKnown } from '../sys/ledger.js';
import { askPrice, bidPrice, isSold, marketGoods, maxBuy, priceLevel, quoteBuy, quoteSell } from '../sys/market.js';
import { contractNeed, openContracts, questNeed, spareUnits } from '../sys/quests.js';
import { voyageReserve } from '../sys/routes.js';
import { shipStats } from '../sys/ship.js';
import { creditState, debtAfter } from '../sys/trust.js';
import { tutorialFits, tutorialStep } from '../sys/tutorial.js';
import { moved } from '../ui/frame.js';
import { button, h, newId, reveal, segment, stepper, svg, toggle } from '../ui/widgets.js';

/** @typedef {import('../core/types.js').State} State */
/** @typedef {'buy' | 'sell'} Side */
/** The motion of a trade has read its anchor by then. */
const SETTLE_MS = 500;
const TRENDS = { cheap: 'ico_trend_down', fair: 'ico_trend_flat', dear: 'ico_trend_up' };
const icon = (id, px) => svg(draw.icon(id, px), { px });
const sells = (state, id) => isSold(state, state.portId, id);
const unitCost = (state, id) => Math.round(state.cargo[id].cost / state.cargo[id].qty);
/** Profit on the next unit sold, against average cost. */
const unitProfit = (state, id) => bidPrice(state, state.portId, id) - unitCost(state, id);
/** Side shown when a row is chosen. Units that a quest needs are no reason to sell. @returns {Side} */
export const sideFor = (state, id) => (spareUnits(state, id) && (!sells(state, id) || unitProfit(state, id) > 0) ? 'sell' : 'buy');

/** Units that the quest and the contracts still miss. */
const missing = (state, id) => (questNeed(state, id)?.n ?? 0) + (contractNeed(state, id)?.total ?? 0) - owned(state, id);
/** Open contracts that come up short with so many units on board, the one due first at the front. Goods go to the quest first, then to the contracts in the order they are due. */
const shortOf = (state, id, units) => {
  let left = units - (questNeed(state, id)?.n ?? 0);
  return openContracts(state, id).filter(c => (left -= c.qty) < 0);
};
/** Goods on sale here, the cheapest first. @returns {string[]} */
const onSale = state => GOOD_IDS.filter(id => sells(state, id)).sort((a, b) => askPrice(state, state.portId, a) - askPrice(state, state.portId, b));
/** Quantity shown when a good or a side is chosen; paint() limits it by coins and hold. Sell leaves out what a quest or a contract needs, Buy offers what they miss. The tutorial cargo is a full one: a single unit does not pay for the trip. @type {(state: State, id: string, side: Side) => number} */
export function firstQty(state, id, side) {
  if (side === 'sell') {
    const all = spareUnits(state, id), fee = voyageReserve(state);
    if (all < 2 || quoteSell(state, id, all).profit >= 0) return Math.max(1, all);
    // Only a loss to make: no more units than the upkeep asks for, one when it is covered.
    let n = 1;
    while (n < all && state.coins + quoteSell(state, id, n).total < fee) n++;
    return n;
  }
  return id === 'fish_sauce' && tutorialStep(state, 'screen_market') === 2 && tutorialFits(2, state.portId) ? maxBuy(state, id, false).n : Math.max(1, missing(state, id));
}

/** Choice when the screen opens; wanted = good asked for by another screen. @type {(state: State, goods: string[], wanted?: string) => {goodId: string, side: Side}} */
export function firstPick(state, goods, wanted) {
  const best = goods.find(id => spareUnits(state, id) && quoteSell(state, id, spareUnits(state, id)).profit > 0), ask = id => askPrice(state, state.portId, id), buy = goodId => ({ goodId, side: /** @type {Side} */ ('buy') });
  if (tutorialStep(state, 'screen_market') === 2 && goods.includes('fish_sauce')) return buy('fish_sauce');
  if (wanted && goods.includes(wanted)) return { goodId: wanted, side: sideFor(state, wanted) };
  if (best) return { goodId: best, side: 'sell' };
  const sold = onSale(state), [cheapest] = sold, room = id => maxBuy(state, id, false).n;
  // What the quest still misses, then the contract due first; one unit that can be paid and stowed is a start.
  const due = sold.flatMap(id => {
    const task = questNeed(state, id), [first] = shortOf(state, id, owned(state, id));
    return task && task.n > owned(state, id) ? [{ id, by: 0 }] : first ? [{ id, by: first.due }] : [];
  }).filter(({ id }) => room(id)).sort((a, b) => a.by - b.by)[0];
  if (due) return buy(due.id);
  // Too few coins for anything: selling with the smallest loss is the way out, best with a good that pays the upkeep. A full hold is no reason to sell at a loss, unless the upkeep is missing.
  if (state.coins < voyageReserve(state) || maxBuy(state, cheapest, false).blocked?.reason === 'needCoins') {
    const deal = id => quoteSell(state, id, firstQty(state, id, 'sell')), pays = id => Number(state.coins + deal(id).total >= voyageReserve(state));
    const [spare] = goods.filter(id => spareUnits(state, id)).sort((a, b) => pays(b) - pays(a) || deal(b).profit - deal(a).profit);
    if (spare) return { goodId: spare, side: 'sell' };
  }
  // The cheapest, unless the ledger knows only a loss for it and a profit for another good.
  const gain = id => (bestKnown(state, id)?.price ?? ask(id)) - ask(id);
  return buy((gain(cheapest) < 0 && sold.find(id => gain(id) > 0 && room(id))) || cheapest);
}

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_market', dock: true,
  mount(el, ctx, params) {
    const { t, fmt, store } = ctx, { name, num } = fmt, buy = t('market.buy'), sell = t('market.sell');
    let state = /** @type {State} */ (store.getState()), visit = '', goodId = '', side = /** @type {Side} */ ('buy'), qty = 1, max = 0, credit = false;
    /** @typedef {{el: HTMLElement, update: () => void}} Row */
    /** @type {Map<string, Row>} */
    const rows = new Map();
    /** Row of a listed good. */
    const rowOf = id => /** @type {Row} */ (rows.get(id));
    /** Timer that runs just after a trade. */
    let settling = 0;
    const tone = n => (n > 0 ? 'is-up' : n < 0 ? 'is-down' : ''), part = (cls, ...children) => h('span', { class: cls }, ...children);
    const say = (node, text) => { node.textContent = text; node.hidden = !text; }, focus = node => node.focus({ preventScroll: true }), line = cls => h('p', { class: cls });
    /** A key press that only moves the focus here: the rest of a double press must not trade. */
    const toTrade = () => { focus(action.el); moved(); };

    const needText = (key, { n, portId }) => t(key, { qty: num(n), port: name(portId) });
    function makeRow(id) {
      const { bulk, catId, madeAt } = GOODS[id], fair = icon('ico_great_fair', 18), ask = part('good-price num'), bid = part('good-price num');
      const note = part('good-note'), trend = part('good-trend'), level = part(''), gain = part(''), sealedText = part(''), sealed = part('good-sealed', icon('ico_lock', 16), sealedText), needMark = part('good-need');
      const row = h('div', { class: 'good', role: 'option', 'data-good': id, onclick: () => choose(id) }, svg(draw.good(id), { px: 32 }),
        part('good-name', fair, name(id), bulk > 1 && part('good-bulk', icon('ico_hold', 16), String(bulk))), ask, bid, note, part('good-worth', trend, level, gain), sealed, needMark);
      const update = () => {
        const { portId } = state, sold = sells(state, id), have = owned(state, id), profit = have ? unitProfit(state, id) : 0;
        const rate = priceLevel(state, portId, id), wanted = madeAt !== portId && fairAt(portId, state.day) === catId;
        const locked = state.contracts.reduce((n, c) => n + (c.sealed && c.goodId === id ? c.qty : 0), 0);
        ask.textContent = sold ? num(askPrice(state, portId, id)) : '\u2014';
        ask.classList.toggle('is-none', !sold);
        bid.textContent = num(bidPrice(state, portId, id));
        fair.hidden = !wanted;
        note.textContent = have ? t('market.held', { qty: num(have), cost: num(unitCost(state, id)) }) : madeAt === portId ? t('market.local') : '';
        row.dataset.level = rate;
        trend.replaceChildren(icon(TRENDS[rate], 16));
        level.textContent = t(`market.${rate}`);
        say(gain, have ? fmt.signed(profit) : '');
        gain.className = `good-gain ${tone(profit)}`;
        say(sealedText, locked ? t('market.reserved', { qty: num(locked) }) : '');
        sealed.hidden = !locked;
        const task = questNeed(state, id), short = shortOf(state, id, have), order = short.length ? contractNeed({ ...state, contracts: short }, id) : null, quest = task && task.n > have;
        needMark.replaceChildren(...(quest || order ? [icon(quest ? 'ico_ledger' : 'ico_contract_procure', 16)] : []));
        row.setAttribute('aria-label', [
          name(id), wanted && name('great_fair'), bulk > 1 && `${name('hold')} ${bulk}`, sold ? `${buy} ${ask.textContent}` : t('market.not_sold'), `${sell} ${bid.textContent}`,
          level.textContent, note.textContent, have && fmt.result(profit), sealedText.textContent,
          quest && needText('market.needed', task), order && needText('market.promised', order),
        ].filter(Boolean).join(', '));
      };
      return { el: row, update };
    }
    const title = h('h1', { id: newId() }), fairLine = line('market-fair'), listbox = h('div', { class: 'goods', role: 'listbox', 'aria-labelledby': title.id, onkeydown: listKeys });
    const head = h('div', { class: 'goods-head', 'aria-hidden': true }, part('', buy), part('', sell));

    function listKeys(event) {
      const { key } = event, ids = [...rows.keys()], at = ids.indexOf(goodId), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: ids.length - 1 }[key];
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (to !== undefined) choose(ids[to] ?? goodId);
      else if (key !== 'Enter' && key !== ' ') return;
      else if (!event.repeat) { if (side === 'buy' && max) focus(amount.el.querySelector('[role="spinbutton"]')); else toTrade(); }
      event.preventDefault();
    }

    const heading = h('h2', { id: newId() }), portrait = part('tray-picture'), mark = part('tray-mark'), result = part(''), resultLine = h('p', null, mark, result);
    const slide = line(''), after = line('tray-after'), debt = line('tray-debt'), need = line('tray-need'), promised = line('tray-need'), info = h('div', { class: 'tray-info' }, need, promised, resultLine, slide, after);
    /** The line that gives way in fitNeeds(). */
    let yields = need;
    const sideItems = (...locks) => ['buy', 'sell'].map((id, i) => ({ id, label: t(`market.${id}`), blocked: locks[i] ?? null }));
    const sides = segment({ label: t('name.market'), items: sideItems(), value: side, onChange: id => { setSide(id); paint(); fx.motion(info, 'M06'); } });
    const amount = stepper({ value: 1, max: 1, tut: 'market-qty', onChange: n => { qty = n; paint(); }, onEnter: toTrade });
    const onCredit = toggle({ label: t('market.credit'), value: false, action: 'credit', onChange: on => { credit = on; paint(); } });
    // A toggle cannot be locked with a reason, a button can.
    const noCredit = button({ label: t('market.credit'), action: 'credit-locked', icon: 'ico_lock', onPress() {} });
    const creditBox = h('div', { class: 'tray-credit' }, onCredit.el, noCredit.el, debt), body = h('div', { class: 'tray-body' }, sides.el, amount.el, info, creditBox);
    /** One unit at a time stays fast. After a larger trade the rest of a double press is dropped (ARCHITECTURE section 7). */
    const trade = () => {
      const many = qty > 1, { ok } = store.dispatch({ type: `market.${side}`, goodId, qty, ...(side === 'buy' && { credit }) });
      if (ok && many) moved();
    };
    const action = button({ label: '', kind: 'primary', action: 'trade', tut: 'market-action', quiet: true, onPress: trade });
    const tray = h('section', { class: 'panel tray', 'aria-labelledby': heading.id }, h('div', { class: 'tray-head' }, portrait, heading), body, action.el);
    el.append(title, fairLine, h('div', { class: 'split market' }, h('div', { class: 'panel market-list' }, head, listbox), tray));

    function setSide(next) { side = next; qty = firstQty(state, goodId, side); }
    function choose(id) {
      const { el: row } = rowOf(id);
      if (id !== goodId) { goodId = id; setSide(sideFor(state, id)); paint(); }
      focus(row);
      reveal(row);
    }

    /** Anchor of the tutorial ring and of the buy and sell motion: the chosen row. While step 2 speaks of fish sauce it is that row,
     * but not right after a trade: selling out goes back to step 2, and the motion of that sale still has to start from the row of the good sold. */
    function placeAnchor() {
      const at = !settling && tutorialStep(state, 'screen_market') === 2 && tutorialFits(2, state.portId) && rows.has('fish_sauce') ? 'fish_sauce' : goodId;
      for (const [key, { el: row }] of rows) if (key === at) row.dataset.tut = 'market-row'; else delete row.dataset.tut;
    }

    /** Selection and tray, from the state, the good, the side and the quantity. */
    function paint() {
      const id = goodId, have = owned(state, id), buying = side === 'buy', noBuy = sells(state, id) ? null : reject('notSold'), noSell = have ? null : reject('noneOwned');
      Object.assign(el.dataset, { good: id, side });
      for (const [key, { el: row }] of rows) {
        row.setAttribute('aria-selected', String(key === id));
        row.tabIndex = key === id ? 0 : -1;
      }
      placeAnchor();
      const { available, blocked: shut } = creditState(state), cash = maxBuy(state, id, false);
      credit &&= !shut;
      const deal = !buying ? { n: have, blocked: noSell } : credit ? maxBuy(state, id, true) : cash, keep = voyageReserve(state);
      // The rules answer needCoins; here the player also learns where the coins went.
      const blocked = buying && !credit && deal.blocked?.reason === 'needCoins' && keep > 0 ? reject('needReserve', { n: deal.blocked.data.n, keep }) : deal.blocked;
      max = deal.n;
      qty = Math.min(max, Math.max(1, qty));
      heading.textContent = name(id);
      portrait.replaceChildren(svg(draw.good(id), { px: 40 }));
      // Neither on sale nor owned: the button stays, with the reason and the focus.
      body.hidden = Boolean(noBuy && noSell);
      sides.set({ value: side, items: sideItems(noBuy, noSell) });
      amount.set({ value: qty, max, blocked });

      const sale = quoteSell(state, id, buying ? 0 : qty), { total, first, last } = buying ? quoteBuy(state, id, qty) : sale, sign = buying ? 1 : -1, known = buying && bestKnown(state, id), mood = tone(sale.profit);
      // Selling: what to keep. Buying: the lines stay until there is enough for the quest and all contracts together.
      // The contract named is the first one that comes up short with what is on board, on Sell with what the chosen quantity leaves there.
      const task = questNeed(state, id), keeps = buying ? have : have - qty, short = shortOf(state, id, keeps), order = contractNeed(short.length ? { ...state, contracts: short } : state, id);
      const shown = buying ? missing(state, id) > 0 : have > 0, taskShort = Boolean(task && keeps < task.n);
      say(need, shown && task ? needText('market.needed', task) : '');
      say(promised, shown && order ? needText('market.promised', order) : '');
      need.classList.toggle('is-warn', !buying && taskShort);
      promised.classList.toggle('is-warn', !buying && short.length > 0);
      yields = !buying && short.length && !taskShort ? need : promised;
      // A need says more than a price elsewhere, and the tray keeps its height.
      say(result, known && !need.textContent && !promised.textContent ? t('market.best_known', { port: name(known.portId), price: num(known.price), n: num(known.day) }) : !buying && qty ? fmt.result(sale.profit) : '');
      resultLine.hidden = result.hidden;
      resultLine.className = `tray-result ${mood}`;
      mark.replaceChildren(mood && icon(mood === 'is-up' ? TRENDS.dear : TRENDS.cheap, 18));
      say(slide, first === last ? '' : t('market.slide', { from: num(first), to: num(last) }));
      say(after, buying && credit ? '' : t('market.after', { coins: num(state.coins - sign * total), used: num(holdUsed(state) + sign * qty * GOODS[id].bulk), max: num(shipStats(state).hold) }));

      creditBox.hidden = !(buying && !noBuy && (available || cash.blocked?.reason === 'needCoins'));
      onCredit.set({ value: credit });
      onCredit.el.hidden = !(noCredit.el.hidden = !shut);
      noCredit.set({ blocked: shut });
      const owed = credit && (qty ? debtAfter(state, total) : state.debts[state.portId]);
      say(debt, owed ? t('common.debt', { n: num(owed.amount), day: num(owed.due) }) : '');
      // Units that the quest or a contract needs are sold only by a second press. The line above the button says why; the button repeats it for screen readers only, so its height stays the same.
      const why = buying ? '' : [taskShort && need.textContent, short.length && promised.textContent].filter(Boolean).join('. ');
      action.set({ blocked, label: qty ? t(`market.${side}_n`, { qty: num(qty), total: num(total) }) : t(`market.${side}`), confirm: why });
      fitNeeds();
    }

    /** With a quest and a contract for the same good, one line gives way when the tray or the screen would have to scroll: the contract's, but the quest's when a sale would only leave the contract short. */
    function fitNeeds() {
      if (!need.textContent || !promised.textContent) return;
      yields.hidden = false;
      yields.hidden = [body, el].some(box => box.scrollHeight > box.clientHeight + 1);
      if (!yields.hidden) return;
      // The scrollbar of the longer text makes the rows narrower and could keep itself alive, so the tray is laid out once without it.
      body.style.overflow = 'hidden';
      void body.offsetHeight;
      body.style.overflow = '';
    }
    const resized = new ResizeObserver(() => requestAnimationFrame(fitNeeds));
    resized.observe(el);

    /** A new visit starts over; then the order stays put while trading. */
    function open(wanted) {
      const { portId } = state, catId = fairAt(portId, state.day);
      title.textContent = `${t('name.market')} \u00b7 ${name(portId)}`;
      say(fairLine, catId ? t('shell.fair', { port: name(portId), category: name(catId) }) : '');
      fairLine.prepend(icon('ico_great_fair', 18));
      rows.clear();
      listbox.replaceChildren();
      const pick = firstPick(state, marketGoods(state), wanted);
      goodId = pick.goodId;
      credit = false;
      setSide(pick.side);
    }

    return {
      update(next, events) {
        if (!next) return;
        state = next;
        const now = `${state.seed}|${state.portId}|${state.day}`, first = now !== visit;
        if (first) open(visit ? '' : params?.goodId);
        visit = now;
        for (const id of marketGoods(state)) if (!rows.has(id)) { rows.set(id, makeRow(id)); listbox.append(rowOf(id).el); }
        for (const e of events) {
          if (e.type === 'goodsBought') qty = 1;
          // Sold out: the tray stays on Sell, locked. A player who is still tapping must not start to buy.
          if (e.type === 'goodsSold' && side === 'sell') qty = Math.min(qty, firstQty(state, goodId, 'sell'));
        }
        if (events.some(e => e.type === 'goodsBought' || e.type === 'goodsSold')) {
          clearTimeout(settling);
          settling = window.setTimeout(() => { settling = 0; placeAnchor(); }, SETTLE_MS);
        }
        for (const row of rows.values()) row.update();
        paint();
        if (first) reveal(rowOf(goodId).el);
      },
      focusTarget: () => (side === 'sell' && max ? action.el : rows.get(goodId)?.el ?? null),
      destroy() { clearTimeout(settling); resized.disconnect(); },
    };
  },
};
