// Root grid: status bar, wind strip, dock, content slot, overlay slots. Stream 1.
import { DOCK_SCREENS } from '../core/ids.js';
import { draw } from '../art/draw.js';
import { PHASES } from '../data/calendar.js';
import { fx } from '../fx/fx.js';
import { daysLeft, nextPhase, phaseOf } from '../sys/calendar.js';
import { holdUsed } from '../sys/cargo.js';
import { handOverBlock } from '../sys/contracts.js';
import { canReport, deliverQuote } from '../sys/quests.js';
import { hullWeak, shipStats } from '../sys/ship.js';
import { button, h, moved, presses, svg } from './widgets.js';

export { moved };

const DOCK = [
  ['dock-market', 'name.market', 'ico_market'], ['dock-guild', 'name.guild_hall', 'ico_guild_hall'], ['dock-shipyard', 'name.shipyard', 'ico_shipyard'],
  ['dock-ledger', 'name.ledger', 'ico_ledger'], ['dock-sail', 'common.set_sail', 'ico_sea_map'],
];
let paintDay = (/** @type {number} */ day) => { void day; }, shown = 1;

const PRESS_MS = 350, PRESS_KEYS = ['Enter', 'NumpadEnter', 'Space'];
/** A press within 350 ms of the last accepted one, with new content in between, is dropped whole before anybody hears it. Enter and Space follow the
 * same rule when the same key comes twice in a row, and never repeat into new content while held. */
function guardPresses() {
  const [touched, typed] = presses;
  const stop = event => { event.stopImmediatePropagation(); if (event.cancelable) event.preventDefault(); };
  const press = (p, by, event, same = true) => {
    p.dropped = same && p.changed && event.timeStamp - p.at < PRESS_MS;
    // Time counts from the last accepted press, so a third press in the same burst is dropped too.
    if (!p.dropped) Object.assign(p, { at: event.timeStamp, changed: false });
    p.by = by;
  };
  const pointer = event => {
    const { type, pointerId } = event;
    if (type === 'pointerdown' && !event.button) press(touched, pointerId, event);
    // detail 0: a click made by a key
    if (touched.dropped && (type === 'click' ? event.detail : !type.startsWith('pointer') || pointerId === touched.by)) stop(event);
  };
  const key = event => {
    const { type, code } = event, down = type === 'keydown', known = PRESS_KEYS.includes(code);
    if (down && !event.repeat) press(typed, code, event, known && code === typed.by);
    if (!known || code !== typed.by) return;
    if (typed.dropped || (down && event.repeat && typed.changed)) stop(event);
    else if (!down && typed.changed) event.preventDefault(); // Space presses on its way up
  };
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick']) window.addEventListener(type, pointer, { capture: true, passive: false });
  for (const type of ['keydown', 'keyup']) window.addEventListener(type, key, true);
}

/** Shows a day of the voyage in the wind strip; it stays there until the ship lands. Only for screens/voyage.js. @param {number} day */
export const showDay = day => paintDay(day);
/** The day in the wind strip, which runs ahead of state.day at sea. Only for overlay_almanac. @returns {number} */
export const shownDay = () => shown;

/** Day that a state shows (ARCHITECTURE section 8.3). Pure.
 * @param {import('../core/types.js').State} state @param {number} last the day shown before @returns {number} */
export function dayOf({ day, voyage }, last) {
  if (!voyage) return day;
  if (voyage.encounter && ['encounter', 'battle', 'result'].includes(voyage.leg)) return day + voyage.encounter.day;
  return last >= day && last <= day + voyage.days ? last : day;
}

/**
 * main holds everything an overlay makes inert; notices is the banner slot over the content, toasts the slot above all layers.
 * @typedef {{main: HTMLElement, content: HTMLElement, overlays: HTMLElement, notices: HTMLElement, toasts: HTMLElement, placeToasts: () => void, arrange: () => void, update: (state: import('../core/types.js').State | null, screenId: string) => void}} Frame
 */
/**
 * @param {HTMLElement} root
 * @param {import('../core/types.js').Ctx} ctx
 * @returns {Frame}
 */
export function createFrame(root, ctx) {
  const { t, fmt, router } = ctx;
  guardPresses();
  for (const type of ['screenChanged', 'overlayChanged']) ctx.bus.on(type, moved);
  const icon = id => svg(draw.icon(id)), sr = () => h('span', { class: 'sr' });

  const home = button({ label: t('common.back_to_port'), action: 'back-to-port', kind: 'icon', back: true, onPress: () => router.go('screen_port') });
  const coinLabel = sr(), coinText = h('span', { class: 'num', 'aria-hidden': true });
  const coins = h('div', { class: 'stat', 'data-tut': 'coins' }, icon('ico_tide_coin'), coinLabel, coinText);
  const holdLabel = sr(), holdText = h('span', { class: 'num', 'aria-hidden': true }), holdFill = h('span', { class: 'meter-fill' });
  const hold = h('div', { class: 'stat', 'data-tut': 'hold' }, icon('ico_hold'), holdLabel, h('span', { class: 'stat-stack', 'aria-hidden': true }, holdText, h('span', { class: 'meter-bar' }, holdFill)));

  const day = h('b'), phase = h('b', { class: 'wind-phase' }), marks = h('span', { class: 'wind-marks' }), next = h('span', { class: 'wind-next' });
  const phaseIcon = h('span', { class: 'wind-icon' }), left = h('b', { class: 'wind-left' }), nextShort = h('span', { class: 'wind-short' }), flag = icon('ico_wind_change');
  const wind = button({ label: '', action: 'almanac', kind: 'text', tut: 'wind', onPress: () => { if (router.screen() !== 'screen_battle') router.open('overlay_almanac'); } });
  // The strip has its own two layouts, so its content replaces the usual label; aria-label carries the full sentence.
  wind.el.replaceChildren(h('span', { class: 'wind', 'aria-hidden': true }, phaseIcon, h('span', { class: 'wind-now' }, day, phase, marks), left, h('span', { class: 'wind-then' }, flag, next, nextShort)));
  const pause = button({ label: t('name.overlay_settings'), action: 'settings', kind: 'icon', icon: 'ico_pause', onPress: () => router.open('overlay_settings') });
  const status = h('header', { class: 'status' }, home.el, coins, hold, wind.el, pause.el);

  const dockItems = DOCK_SCREENS.map((screenId, i) => {
    const [tut, key, art] = DOCK[i], dot = h('span', { class: 'dock-dot', hidden: true }), label = t(key);
    const made = button({ label, action: tut, tut, hint: String(i + 1), icon: art, onPress: () => { if (screenId === 'screen_ledger' && router.screen() === screenId) router.close(screenId); else router.go(screenId); } });
    made.el.append(dot);
    return { screenId, label, dot, el: made.el };
  });
  const dock = h('nav', { class: 'dock' }, dockItems.map(d => d.el));

  const banners = h('div', { class: 'banners', 'aria-live': 'polite' }), content = h('main', { class: 'content' });
  const main = h('div', { class: 'frame' }, status, h('div', { class: 'stage' }, banners, content), dock);
  const overlays = h('div', { class: 'overlays' }), toasts = h('div', { class: 'toasts', role: 'status' });
  root.replaceChildren(main, overlays, toasts);

  const short = matchMedia('(min-aspect-ratio: 5/4) and (max-height: 419px)');
  /** Two banners at once, one on a short screen or where two would cover too much; the others wait hidden, the most important first.
   * The strip of a new tier (fx.js) has no data-rank, leaves by itself and goes ahead of them. */
  const arrange = () => {
    const all = /** @type {HTMLElement[]} */ ([...banners.children]), strips = all.filter(e => !e.dataset.rank);
    for (let most = short.matches ? 1 : 2; most; most--) {
      let room = most - strips.length;
      for (const el of all) if (el.dataset.rank) el.hidden = room-- <= 0;
      if (placeToasts()) return;
    }
  };
  /** Banners and toasts lie over the content and take no space in it, so nothing moves when they come or go. Beside two columns they keep to one,
   * off the trade tray and the main button. A toast goes under the banners, and at sea and in battle under the facts that no toast may hide.
   * @returns {boolean} nothing important is covered */
  const placeToasts = () => {
    // A new screen still slides or widens in (M01, M02, M05) while this measures: undo that, so that nothing is placed 16 px beside its goal.
    const rect = el => {
      const r = el.getBoundingClientRect(), screen = el.closest('.screen'), style = screen && getComputedStyle(screen);
      if (!style || style.transform === 'none') return r;
      const { a, e } = new DOMMatrixReadOnly(style.transform), still = screen.getBoundingClientRect().x - e + a * parseFloat(style.transformOrigin);
      return new DOMRect((r.x - e - still) / a + still, r.y, r.width / a, r.height);
    };
    const area = rect(content), here = q => [...content.querySelectorAll(`.screen:not(.is-under) ${q}`)].filter(e => e.getClientRects().length);
    const [a, b] = [...here('.split')[0]?.children ?? []].map(rect), beside = a && b && b.left >= a.right - 1;
    const keep = here(':is(.btn--primary, .tray, [data-action="repair"])').map(rect).sort((x, y) => x.top - y.top);
    const facts = here(':is(.chips, .bt-hud)').filter(e => e.closest('[data-screen="screen_voyage"], [data-screen="screen_battle"]')).map(rect)[0];
    const put = box => {
      Object.assign(banners.style, { left: `${box.left - area.left}px`, width: `${box.width}px` });
      const low = banners.childElementCount ? rect(banners).bottom : area.top, under = facts ?? box, inWay = keep.filter(r => r.left < box.right && r.right > box.left && r.bottom > area.top);
      Object.assign(toasts.style, { left: `${(under.left + under.right) / 2}px`, maxWidth: `${Math.min(420, under.width - 12)}px` });
      const first = Math.max(facts ? facts.bottom + 4 : area.top, low > area.top ? low + 4 : 0), tall = Math.max(44, rect(toasts).height);
      // The first gap that is high enough, from the top down.
      const top = inWay.reduce((y, r) => (r.top < y + tall && r.bottom > y ? r.bottom + 4 : y), first), fits = top + tall <= area.bottom;
      toasts.style.top = `${fits ? top : first}px`;
      return fits && !inWay.some(r => r.top < low);
    };
    return beside ? put(a) || put(b) || (put(a), false) : put(area);
  };
  new MutationObserver(arrange).observe(banners, { childList: true });
  short.addEventListener('change', arrange);
  // A press that takes a banner away must not go on to what lay below it. One that leaves by itself changes nothing for the next press.
  banners.addEventListener('click', event => { if (!(/** @type {Element} */ (event.target).closest('.banner')?.isConnected)) moved(); });
  ctx.bus.on('screenChanged', arrange);
  new ResizeObserver(placeToasts).observe(content);

  /** @type {{coins: number | null, portId: string | null, phaseId: string | null}} */
  const was = { coins: null, portId: null, phaseId: null };
  const homeIcon = /** @type {HTMLElement} */ (home.el.querySelector('.btn-icon'));
  paintDay = today => {
    shown = today;
    const phaseId = phaseOf(today), rest = daysLeft(today), total = Math.max(PHASES[phaseId].days, rest), done = total - rest;
    const turn = t('common.wind_next', { phase: fmt.name(nextPhase(phaseId)), days: fmt.days(rest) });
    document.documentElement.dataset.phase = phaseId;
    if (was.phaseId !== phaseId) {
      phaseIcon.replaceChildren(icon(`ico_${phaseId}`));
      if (was.phaseId) fx.motion(phaseIcon, 'M32');
      was.phaseId = phaseId;
    }
    day.textContent = t('common.day', { n: fmt.num(today) });
    phase.textContent = fmt.name(phaseId);
    next.textContent = turn;
    left.textContent = fmt.days(rest);
    nextShort.textContent = `\u2192 ${fmt.name(nextPhase(phaseId))}`;
    // One mark a day; above ten days a single bar.
    if (total <= 10) marks.replaceChildren(...Array.from({ length: total }, (_, i) => h('i', { class: i < done ? 'is-on' : '' })));
    else { const fill = h('span', { class: 'meter-fill' }); fill.style.transform = `scaleX(${done / total})`; marks.replaceChildren(h('span', { class: 'meter-bar' }, fill)); }
    wind.el.classList.toggle('is-turning', rest === 1);
    flag.hidden = rest !== 1;
    wind.el.setAttribute('aria-label', `${day.textContent} · ${phase.textContent} · ${turn}`);
  };

  return {
    main, content, overlays, notices: banners, toasts, placeToasts, arrange,
    update(state, screenId) {
      if (toasts.childElementCount || banners.childElementCount) queueMicrotask(placeToasts); // they may still be up when the screen changes
      const playing = state && !['screen_title', 'screen_captain_select'].includes(screenId), docked = playing && (screenId === 'screen_port' || DOCK_SCREENS.includes(screenId));
      status.hidden = !playing;
      dock.hidden = !docked;
      main.classList.toggle('has-dock', Boolean(docked));
      if (!playing) { document.documentElement.dataset.phase = 'phase_south_wind'; was.coins = was.phaseId = null; return; }

      const away = docked && screenId !== 'screen_port';
      if (was.portId !== state.portId) { was.portId = state.portId; homeIcon.replaceChildren(svg(draw.mark(state.portId), { px: 28 })); homeIcon.hidden = false; }
      home.el.inert = !away; // in port and at sea it only shows where the ship is

      coinLabel.textContent = `${fmt.name('tide_coin')}: ${fmt.full(state.coins)}`;
      if (was.coins === null) coinText.textContent = fmt.num(state.coins);
      else if (was.coins !== state.coins) fx.countTo(coinText, state.coins, state.coins < was.coins ? 220 : 400, fmt.num);
      was.coins = state.coins;
      const used = holdUsed(state), max = shipStats(state).hold;
      holdLabel.textContent = t('common.hold', { used: fmt.num(used), max: fmt.num(max) });
      holdText.textContent = `${fmt.num(used)}/${fmt.num(max)}`;
      holdFill.style.transform = `scaleX(${max > 0 ? Math.min(1, used / max) : 0})`;
      hold.classList.toggle('is-full', used >= max);

      paintDay(dayOf(state, shown));
      if (screenId === 'screen_battle') wind.el.setAttribute('aria-disabled', 'true'); else wind.el.removeAttribute('aria-disabled');
      if (!docked) return;
      const dots = dockDots(state), why = { screen_guild_hall: 'port.next_task', screen_shipyard: 'port.hull_low' };
      for (const d of dockItems) {
        const lit = Boolean(dots[d.screenId]);
        d.dot.hidden = !lit;
        if (lit) d.el.setAttribute('aria-label', `${d.label} · ${t(why[d.screenId])}`); else d.el.removeAttribute('aria-label');
        if (d.screenId === screenId) d.el.setAttribute('aria-current', 'page'); else d.el.removeAttribute('aria-current');
      }
    },
  };
}

/** Dock dots: guild_hall when something can be handed over or reported here, shipyard when the hull is weak. Pure.
 * @param {import('../core/types.js').State} state @returns {{screen_guild_hall: boolean, screen_shipyard: boolean}} */
export function dockDots(state) {
  const quest = deliverQuote(state);
  return {
    screen_guild_hall: canReport(state) || Boolean(quest && !quest.blocked) || state.contracts.some(c => c.templateId === 'contract_procure' && !handOverBlock(state, c.contractId)),
    screen_shipyard: hullWeak(state),
  };
}
