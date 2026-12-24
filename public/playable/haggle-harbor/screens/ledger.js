// screen_ledger. Stream 4. Layout: design/SCREEN_SPECS.md section 12. Shows only what the player has seen or heard, with its day.
import { CHAPTER_IDS, GOOD_IDS, LEDGER_TABS, PORT_IDS, QUEST_IDS } from '../core/ids.js';
import { draw } from '../art/draw.js';
import { QUESTS } from '../data/quests.js';
import { TIERS } from '../data/trust.js';
import { fx } from '../fx/fx.js';
import { owned } from '../sys/cargo.js';
import { isOld, notedDay, priceRow, promises } from '../sys/ledger.js';
import { isSold, marketGoods, netWorth } from '../sys/market.js';
import { isOpen } from '../sys/ports.js';
import { currentQuest, objective, pactProgress, questSteps } from '../sys/quests.js';
import { liveRumors, rumorText } from '../sys/rumors.js';
import { shipStats } from '../sys/ship.js';
import { announce, button, card, h, meter, reveal, svg, tabs } from '../ui/widgets.js';
import { debtText, placeName, stepText, trustMeter } from './port.js';

/** Last tab of this session. */
let lastTab = 'prices';

/** @typedef {import('../core/types.js').State} State */
/** What one cell shows. Pure.
 * @param {State} state @param {string} portId @param {string} goodId
 * @returns {{price: number | null, day: number | null, old: boolean, rumor: boolean, lowest: boolean, highest: boolean, sold: boolean}} */
export function cellFacts(state, portId, goodId) {
  const { cells, low, high } = priceRow(state, goodId), cell = cells[portId], same = id => Boolean(cell && id && cells[id].sell === cell.sell);
  return {
    price: cell?.sell ?? null, day: cell?.day ?? null, old: isOld(state, portId, goodId), rumor: cell?.source === 'rumor',
    lowest: same(low), highest: same(high), sold: isOpen(state, portId) && isSold(state, portId, goodId),
  };
}

/** Where a promise is kept: the guild hall when it is this port, else the map with the port chosen. */
const placeOf = (state, portId) => (portId === state.portId ? { to: 'screen_guild_hall', params: {} } : toMap(isOpen(state, portId) ? { portId } : {}));
const toMap = params => ({ to: 'screen_sea_map', params });

const small = (id, px = 16) => svg(draw.icon(id, px), { px });
/** Card with rows of our own. */
const box = (className, tag, icon, title, ...rows) => h('article', { class: `card ${className}` }, h('div', { class: 'card-head' }, small(icon, 24), h(tag, null, title)), rows);
/** Line with a tick, a lock or nothing in front. */
const line = (icon, ...children) => h('p', { class: `row-line${icon === 'ico_ok' ? ' is-done' : ''}` }, h('span', { class: 'row-mark' }, icon ? small(icon) : null), h('span', null, ...children));

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_ledger', dock: true,
  mount(root, ctx, params) {
    const { t, fmt, router } = ctx, name = fmt.name;
    if (LEDGER_TABS.includes(params?.tab)) lastTab = params.tab;
    /** @type {State | null} */
    let state = null;
    const picked = { goodId: '', portId: '', head: false };
    const scrolls = {};
    const noted = day => (day ? t('ledger.noted', { n: fmt.num(day) }) : t('ledger.unseen')), join = (list, by) => list.filter(Boolean).join(by);
    /** Button to another screen. */
    const goTo = ({ to, params: args }) => button({ label: name(placeName(to)), action: `to-${to}`, icon: to.replace('screen', 'ico'), onPress: () => router.go(to, args) }).el;

    // Prices: one table that is a single Tab stop; arrows move from cell to cell, Enter chooses.
    const table = h('table', { class: 'prices', role: 'grid', 'aria-label': t('ledger.prices') }), detail = h('section', { class: 'book-detail', 'aria-live': 'off' });
    /** @type {HTMLElement[][]} */
    let grid = [];
    const at = { row: 1, col: 1 };
    const stand = (row, col, focus) => {
      grid[at.row]?.[at.col]?.setAttribute('tabindex', '-1');
      at.row = row; at.col = col;
      const cell = grid[row][col];
      cell.tabIndex = 0;
      if (focus) { cell.focus({ preventScroll: true }); show(cell); }
    };
    /** Brings a cell out from under the sticky head. */
    const show = cell => {
      reveal(cell);
      const cover = grid[0][1].getBoundingClientRect().bottom - cell.getBoundingClientRect().top;
      if (cover > 0 && cell.parentElement !== grid[0][1].parentElement) page.scrollTop -= cover;
    };
    const choose = (row, col) => {
      if (row) picked.goodId = GOOD_IDS[row - 1];
      if (col) picked.portId = PORT_IDS[col - 1];
      picked.head = !row;
      paintPick();
      announce(detail.innerText.replace(/\s*\n\s*/g, ', '));
    };
    table.addEventListener('click', event => {
      const cell = /** @type {HTMLElement} */ (event.target).closest('td, th'), row = grid.findIndex(r => r.includes(/** @type {HTMLElement} */ (cell))), col = grid[row]?.indexOf(/** @type {HTMLElement} */ (cell));
      if (row < 0 || (!row && !col)) return;
      stand(row, col, true);
      choose(row, col);
    });
    table.addEventListener('keydown', event => {
      let { row, col } = at;
      const { key } = event, step = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0], Home: [0, -9], End: [0, 9] }[key];
      if (step) {
        // The corner cell is empty.
        row = Math.min(10, Math.max(col ? 0 : 1, row + step[0]));
        col = Math.min(5, Math.max(row ? 0 : 1, col + step[1]));
      } else if (key === 'Enter' || key === ' ') choose(row, col);
      else return;
      event.preventDefault();
      if (row !== at.row || col !== at.col) stand(row, col, true);
    });

    function buildTable(s) {
      const head = PORT_IDS.map(portId => {
        const day = notedDay(s, portId), open = isOpen(s, portId), here = portId === s.portId;
        return h('th', { scope: 'col', tabIndex: -1, class: here ? 'is-here' : '', 'aria-label': join([name(portId), !open && t('common.locked'), noted(day), here && t('voyage.here')], ', ') }, h('span', { class: `head-mark${open ? '' : ' is-shut'}` }, svg(draw.mark(portId), { px: 28 }), !open && small('ico_lock', 14)), h('span', { class: 'head-day' }, day ? fmt.num(day) : '\u2014'));
      });
      const body = GOOD_IDS.map(goodId => [
        h('th', { scope: 'row', tabIndex: -1 }, h('span', { class: 'good' }, svg(draw.good(goodId)), h('span', null, name(goodId)))),
        ...PORT_IDS.map(portId => {
          const f = cellFacts(s, portId, goodId), known = f.price !== null;
          const label = join([known ? fmt.full(f.price ?? 0) : t('ledger.unseen'), f.old && t('ledger.old'), f.rumor && t('ledger.rumors'), f.lowest && t('common.low'), f.highest && t('common.high'), f.sold && t('market.buy')], ', ');
          return h('td', { tabIndex: -1, 'aria-label': label, class: join([portId === s.portId && 'is-here', f.old && 'is-old', f.highest && 'is-high'], ' ') },
            h('b', { class: 'price-n' }, known ? fmt.num(f.price ?? 0) : '\u2014'),
            h('span', { class: 'price-marks' }, f.lowest && small('ico_trend_down', 10), f.highest && small('ico_trend_up', 10), f.rumor && h('i', { class: 'mark-rumor' }), f.sold && h('i', { class: 'mark-sold' })));
        }),
      ]);
      grid = [[h('th', { class: 'corner', 'aria-hidden': true }), ...head], ...body];
      table.replaceChildren(h('thead', null, h('tr', null, grid[0])), h('tbody', null, body.map(row => h('tr', null, row))));
      stand(at.row, at.col, false);
    }

    function paintPick() {
      const s = /** @type {State} */ (state), { goodId, portId, head } = picked;
      grid.forEach((row, i) => {
        const on = !head && GOOD_IDS[i - 1] === goodId;
        row[0].parentElement?.classList.toggle('is-picked', on);
        row.forEach((cell, c) => {
          const cross = PORT_IDS[c - 1] === portId && (i ? on : head);
          cell.classList.toggle('is-cell', cross);
          if (i || c) cell.setAttribute('aria-selected', String(on || cross));
        });
      });
      const naming = (pic, label, ...lines) => detail.replaceChildren(h('h2', { class: 'pick-name' }, svg(pic, { px: 28 }), label), h('div', { class: 'pick-lines' }, lines));
      if (head) { naming(draw.mark(portId), name(portId), !isOpen(s, portId) && h('p', null, small('ico_lock'), t('common.locked')), h('p', null, noted(notedDay(s, portId)))); return; }
      const { cells, low, high } = priceRow(s, goodId), f = cellFacts(s, portId, goodId);
      const extreme = (id, key, icon) => id && h('p', null, small(icon, 14), t(key, { port: name(id), price: fmt.num(cells[id].sell) }));
      naming(draw.good(goodId), name(goodId), extreme(low, 'ledger.low', 'ico_trend_down'), extreme(high, 'ledger.high', 'ico_trend_up'),
        h('p', { class: 'pick-cell' }, h('b', null, name(portId)), f.price !== null && h('b', { class: 'price-n' }, fmt.num(f.price)), h('span', null, noted(f.day)), f.old && h('span', { class: 'is-warn' }, t('ledger.old')), f.rumor && h('span', null, t('ledger.rumors'))));
      if (marketGoods(s).includes(goodId)) detail.append(goTo({ to: 'screen_market', params: { goodId } }));
    }

    const empty = key => h('div', { class: 'book-empty' }, svg(draw.face('ledger'), { px: 72 }), h('p', null, t(key)));

    const rumorCards = s => liveRumors(s).map(r => card({
      title: rumorText(r, s.day, t, fmt), icon: 'ico_rumor', lines: [noted(r.day)],
      buttons: r.portId !== s.portId && isOpen(s, r.portId) ? [goTo(placeOf(s, r.portId))] : [],
    }).el);

    const promiseCards = s => promises(s).map(p => {
      const left = p.due - s.day, late = left < 0, tone = late ? 'is-bad' : left <= 1 ? 'is-warn' : '', buttons = [goTo(placeOf(s, p.portId))];
      const due = text => h('span', { class: `due ${tone}` }, tone && small(late ? 'ico_bad' : 'ico_warn'), text);
      if (p.kind === 'debt') return card(/** @type {any} */ ({ title: name(p.portId), icon: 'ico_tide_coin', lines: [due(debtText(ctx, s.debts[p.portId]))], buttons })).el;
      const c = s.contracts.find(x => x.contractId === p.contractId), short = c.sealed ? 0 : c.qty - owned(s, c.goodId);
      return card(/** @type {any} */ ({
        title: name(c.templateId), icon: `ico_${c.templateId}`, buttons,
        lines: [t('guild.cargo_to', { qty: fmt.num(c.qty), good: name(c.goodId), port: name(c.toPortId) }), due(t('guild.due', { day: fmt.num(c.due), days: fmt.days(Math.max(0, left)) })), ...(short > 0 ? [t('guild.missing', { n: fmt.num(short) })] : [])],
      })).el;
    });

    /** Both ways to end q_ch2_03; after one is taken only that one stays. */
    function endings(s, ready) {
      const pact = pactProgress(s), stats = shipStats(s), level = s.upgrades.upg_cannon, need = TIERS.trust_regular.min;
      const way = (id, icon, title, ...rest) => { const el = box('way', 'h3', icon, title, ready ? line('ico_ok', t('ledger.done')) : rest); el.dataset.way = id; return el; };
      const fight = way('fight', 'ico_firepower', t('story.step.defeat', { enemy: name('black_wave_flagship') }),
        h('p', null, `${name('hull')} ${fmt.num(s.hull)}/${fmt.num(stats.hull)}`),
        h('p', { class: 'way-level' }, name('upg_cannon'), h('span', { class: 'level', role: 'img', 'aria-label': `${fmt.num(level)}/${fmt.num(3)}` }, [1, 2, 3].map(n => h('i', { class: n <= level ? 'is-on' : '' })))));
      const have = pact.ready ? pact.need : pact.have;
      const trade = way('pact', 'ico_market', t('encounter.settle'),
        line(pact.ready ? 'ico_ok' : '', t('story.step.trust', { tier: name('trust_regular'), qty: fmt.num(pact.need) })),
        meter({ label: t('encounter.settle'), value: have, max: pact.need, text: `${fmt.num(have)}/${fmt.num(pact.need)}` }).el,
        h('div', { class: 'way-ports' }, PORT_IDS.map(id => (pact.ready || pact.ports[id] ? line('ico_ok', name(id)) : line('', h('b', null, name(id)), ' ', t('port.trust_left', { n: fmt.num(Math.max(0, need - s.trust[id])), tier: name('trust_regular') }))))));
      if (ready) return h('div', { class: 'ways' }, s.ending === 'pact' ? trade : fight);
      return h('div', { class: 'ways' }, fight, trade);
    }

    function questCard(s) {
      const id = currentQuest(s);
      if (!id) return box('quest-now', 'h2', 'ico_sea_map', name('free_trade'));
      const ready = s.quests[id].state === 'ready', last = id === 'q_ch2_03', goal = objective(s), body = [];
      if (last && !ready) {
        // The meeting is on the way between these two ports.
        const target = s.portId === 'salt_dune' ? 'agar_bay' : 'salt_dune';
        body.push(h('p', null, t('ledger.two_ways')), endings(s, false), goTo(toMap({ portId: target })));
      } else {
        for (const step of questSteps(s, id)) if (!last) body.push(line(step.done ? 'ico_ok' : '', stepText(ctx, step), step.target > 1 ? h('b', { class: 'count' }, ` ${fmt.num(step.value)}/${fmt.num(step.target)}`) : null));
        if (last) body.push(endings(s, true));
        if (ready && goal) body.push(line('', stepText(ctx, goal)), goTo(placeOf(s, goal.portId ?? s.portId)));
      }
      return box('quest-now', 'h2', 'ico_ledger', t(`story.${id}.title`), body);
    }

    function journeyParts(s) {
      const best = ctx.store.best();
      const worth = h('div', { class: 'worth' }, h('h2', null, name('net_worth')), h('b', { class: 'num' }, fmt.num(netWorth(s))), best > 0 ? h('span', { class: 'worth-best' }, t('common.best_worth', { n: fmt.num(best) })) : null);
      const chapters = CHAPTER_IDS.map(ch => h('section', { class: 'chapter' }, h('h3', null, name(ch)), QUEST_IDS.filter(id => QUESTS[id].chapterId === ch).map(id => {
        const { state: at } = s.quests[id];
        if (at === 'locked') return line('ico_lock', t('common.locked'));
        return at === 'done' ? line('ico_ok', `${t(`story.${id}.title`)} · ${t('ledger.done')}`) : line('ico_ledger', t(`story.${id}.title`));
      })));
      const ports = h('section', { class: 'chapter ports' }, h('h3', null, name('trust')), PORT_IDS.map(id => {
        const open = isOpen(s, id), bar = trustMeter(ctx);
        if (open) bar.set(s, id);
        return h('div', { class: 'port-trust' }, svg(draw.mark(id), { px: 28 }), h('b', null, name(id)), open ? bar.el : line('ico_lock', t('common.locked')));
      }));
      return [worth, questCard(s), ...chapters, ports];
    }

    const title = h('h1', { tabIndex: -1 }, name('ledger'));
    const close = button({ label: t('common.close'), action: 'close-ledger', kind: 'icon', icon: 'ico_close', back: true, onPress: () => router.close('screen_ledger') });
    const bar = tabs({ label: name('ledger'), items: LEDGER_TABS.map(id => ({ id, label: t(`ledger.${id}`) })), value: lastTab, onChange: id => { scrolls[lastTab] = page.scrollTop; lastTab = id; paint(); page.scrollTop = scrolls[id] ?? 0; fx.motion(page, 'M06'); } });
    const page = h('div', { class: 'book-page', role: 'tabpanel' });
    // Reading order is close, tabs, content; the grid of the screen puts them in place.
    root.append(h('div', { class: 'book' }, title, close.el, bar.el, page, detail));

    function paint() {
      if (!state) return;
      const s = state, prices = lastTab === 'prices';
      /** @type {HTMLElement} */ (root.firstElementChild).dataset.tab = lastTab;
      page.setAttribute('aria-label', t(`ledger.${lastTab}`));
      if (prices) page.removeAttribute('tabindex'); else page.tabIndex = 0;
      detail.hidden = !prices;
      if (!prices) { const made = { rumors: rumorCards, promises: promiseCards, journey: journeyParts }[lastTab](s); page.replaceChildren(...(made.length ? made : [empty(`ledger.no_${lastTab}`)])); return; }
      picked.portId ||= s.portId;
      picked.goodId ||= GOOD_IDS.find(id => priceRow(s, id).high) ?? GOOD_IDS[0];
      at.row = Math.max(at.row, 1);
      const had = table.contains(document.activeElement);
      buildTable(s);
      page.replaceChildren(table);
      paintPick();
      if (had) stand(at.row, at.col, true);
    }
    return {
      update(next) { if (next && next !== state) { state = next; paint(); } },
      focusTarget: () => bar.el.querySelector('[aria-selected="true"]'),
      destroy() {},
    };
  },
};
