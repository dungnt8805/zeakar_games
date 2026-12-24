// screen_encounter. Stream 8. Layout: SCREEN_SPECS section 9; motion: COMBAT_PRESENTATION sections 7, 10.6, 11.
import { draw } from '../art/draw.js';
import { PORT_IDS } from '../core/ids.js';
import { ENEMIES } from '../data/enemies.js';
import { fx } from '../fx/fx.js';
import { dropOrder, holdUsed } from '../sys/cargo.js';
import { encounterQuote } from '../sys/encounter.js';
import { hullWeak, shipStats } from '../sys/ship.js';
import { moved } from '../ui/frame.js';
import { button, h, meter, svg } from '../ui/widgets.js';

const GUARD_MS = 250, DOUBLE_MS = 500;
const count = items => items.reduce((n, i) => n + i.qty, 0);
const pic = (art, name) => { const el = svg(art); el.classList.add(name); return el; };

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_encounter', dock: false,
  mount(root, { t, fmt, store, notices }) {
    const { num, name } = fmt, state = () => /** @type {import('../core/types.js').State} */ (store.getState()), chance = n => t('encounter.chance', { n: num(n) });
    let picked = /** @type {Record<string, number>} */ ({}), goods = '', timer = 0, since = performance.now(), least = GUARD_MS, skip = /** @type {(() => void) | null} */ (null);
    const picks = () => Object.keys(picked).map(goodId => ({ goodId, qty: picked[goodId] })).filter(i => i.qty), early = () => performance.now() - since < least;

    /** J and Escape: the same key twice in a row, or held, turns the tray once. The shell does this for the pointer, Enter and Space, see moved(). */
    let turnedBy = '', turnedAt = 0, escapeHeld = false;
    const again = code => { if (code !== turnedBy) turnedBy = ''; return turnedBy !== '' && performance.now() - turnedAt < DOUBLE_MS; };
    const turned = code => { turnedBy = code; turnedAt = performance.now(); };

    const title = h('h1', { tabIndex: -1 }), sea = h('div', { class: 'enc-sea' }), side = h('span', { class: 'enc-row' }), threat = h('b'), price = h('span', { class: 'enc-row' });
    const hull = meter({ label: name('hull'), value: 0, max: 1, text: '' });
    const choice = (id, hint, onPress) => button({ label: name(id), action: id, icon: `ico_${id}`, hint, onPress }), pick = choiceId => store.dispatch({ type: 'encounter.choose', choiceId });
    const deal = choice('enc_parley', '1', () => (state().voyage?.encounter?.isBoss ? store.dispatch({ type: 'encounter.settle' }) : pick('enc_parley')));
    const evade = choice('enc_evade', '2', () => pick('enc_evade')), fight = choice('enc_fight', '3', () => pick('enc_fight')), toss = choice('jettison', 'J', () => show(true));
    deal.el.querySelector('.btn-text')?.append(price);
    const buttons = h('div', { class: 'enc-list' }, deal.el, evade.el, fight.el, toss.el);

    const rows = h('div'), sealed = h('span'), kept = h('p', { class: 'enc-row' }, svg(draw.icon('ico_lock')), sealed), odds = h('p', { role: 'status' });
    const close = button({ label: t('common.close'), action: 'tray-close', kind: 'icon', icon: 'ico_close', back: true, onPress: () => show(false) });
    const drop = button({ label: '', action: 'drop', kind: 'primary', quiet: true, onPress() { if (count(picks())) { store.dispatch({ type: 'encounter.jettison', items: picks() }); show(false); } } });
    const foot = h('div', { class: 'enc-foot' }, odds, drop.el);
    const tray = h('section', { class: 'panel', hidden: true }, h('div', { class: 'enc-row' }, h('h2', null, name('jettison')), close.el), rows, kept, foot);
    const news = h('div', { class: 'enc-news', role: 'status' });
    root.replaceChildren(title, h('div', { class: 'split' }, h('div', { class: 'split-scene enc-list' }, sea, h('div', { class: 'enc-row' }, side, threat), h('div', { class: 'enc-row' }, name('hull'), hull.el)),
      h('div', { class: 'split-panel' }, buttons, tray, news)));

    function show(open) {
      if (open !== tray.hidden) return;
      picked = {};
      tray.hidden = !open;
      buttons.hidden = open;
      paint();
      moved();
      /** @type {HTMLElement | null} */ (open ? rows.querySelector('button:last-child') : toss.el)?.focus({ preventScroll: true });
    }
    /** One good of the tray; holding a button repeats. */
    function row({ goodId, qty }) {
      const step = (by, key, sign) => {
        let held = false;
        const add = () => { picked[goodId] = Math.max(0, Math.min(qty, (picked[goodId] ?? 0) + by)); paint(); }, stop = () => clearTimeout(timer);
        const repeat = ms => { timer = window.setTimeout(() => { held = true; add(); repeat(90); }, ms); };
        const { el } = button({ label: sign, action: `${key}-${goodId}`, onPress: () => { if (!held) add(); held = false; } });
        el.setAttribute('aria-label', `${t(`common.${key}`)}: ${name(goodId)}`);
        el.addEventListener('pointerdown', () => { stop(); held = false; repeat(400); });
        for (const type of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(type, stop);
        return el;
      };
      return h('div', { class: 'enc-row' }, svg(draw.good(goodId), { px: 32 }), h('span', { class: 'enc-name' }, name(goodId), ' ', h('b', null, num(qty))), step(-1, 'less', '\u2212'), h('output', { class: 'num' }), step(1, 'more', '+'));
    }

    function paint() {
      const s = state(), voyage = /** @type {import('../core/types.js').Voyage} */ (s.voyage), { enemyId, isBoss } = /** @type {import('../core/types.js').Encounter} */ (voyage.encounter);
      const q = encounterQuote(s, picks()), level = t('encounter.strength', { level: t(`common.${q.level}`) }), stats = shipStats(s), units = count(q.tollCargo), n = num(q.toll);
      if (sea.dataset.foe !== enemyId) {
        const { factionId } = ENEMIES[enemyId], storm = voyage.phaseId === 'phase_storm';
        sea.dataset.foe = enemyId;
        title.textContent = t('encounter.sighted', { enemy: name(enemyId) });
        sea.replaceChildren(pic(draw.ship(s.shipId, storm), 'enc-me'), pic(draw.ship(enemyId, storm), 'enc-foe'), isBoss ? '' : h('p', null, t(`story.hail.${enemyId}`)));
        side.replaceChildren(svg(draw.badge(factionId), { px: 20 }), name(factionId));
      }
      threat.textContent = level;
      hull.set({ value: s.hull, max: stats.hull, text: `${num(s.hull)}/${num(stats.hull)}`, bad: hullWeak(s) });
      if (q.settle) {
        const { have, need, blocked } = q.settle;
        deal.set({ label: t('encounter.settle'), action: 'enc_settle', blocked, sub: t('story.step.trust', { tier: name('trust_regular'), qty: num(need) }) });
        price.replaceChildren(blocked ? '' : svg(draw.icon('ico_ok')), `${num(have)}/${num(need)}`);
      } else {
        const more = q.tollCargo.slice(3);
        deal.set({ sub: units ? t('encounter.toll_cargo', { n, qty: num(units) }) : t('encounter.toll', { n }) });
        price.replaceChildren(...q.tollCargo.slice(0, 3).flatMap(i => [svg(draw.good(i.goodId), { label: name(i.goodId) }), num(i.qty)]),
          ...(more.length ? [h('span', { 'aria-hidden': true }, `+${num(more.length)}`), h('span', { class: 'sr' }, more.map(i => `${name(i.goodId)} ${num(i.qty)}`).join(', '))] : []));
      }
      price.hidden = !units && !isBoss;
      evade.set({ sub: q.turnBack ? t('encounter.turn_back', { port: name(voyage.fromPortId) }) : chance(q.evadePercent) });
      fight.set({ sub: level });
      toss.set({ blocked: q.drop.blocked, sub: t('common.hold', { used: num(holdUsed(s)), max: num(stats.hold) }) });
      if (tray.hidden) return;

      const own = dropOrder(s), out = count(picks()), qty = s.contracts.reduce((sum, c) => sum + (c.sealed ? c.qty : 0), 0);
      if (goods !== (goods = JSON.stringify(own))) rows.replaceChildren(...own.map(row));
      own.forEach((i, at) => {
        const [less, value, more] = [...rows.children[at].children].slice(2), now = picked[i.goodId] ?? 0;
        value.textContent = num(now);
        less.toggleAttribute('data-end', !now);
        more.toggleAttribute('data-end', now === i.qty);
      });
      kept.hidden = !qty;
      sealed.textContent = t('market.reserved', { qty: num(qty) });
      odds.textContent = `${name('enc_evade')}: ${out ? `${chance(encounterQuote(s).evadePercent)} \u2192 ` : ''}${chance(q.evadePercent)}`;
      drop.set({ label: t('encounter.drop', { qty: num(out) }) });
      if (!out) drop.el.setAttribute('aria-disabled', 'true');
    }

    /** Shows the result in place of the buttons, then lets the router go on; a press ends it after `soonest` ms.
     * scene picks the ship motion in css/encounter.css. */
    function play(scene, ms, text, lines = /** @type {HTMLElement[]} */ ([]), soonest = GUARD_MS) {
      buttons.hidden = true;
      title.focus({ preventScroll: true });
      root.dataset.scene = scene;
      news.replaceChildren(h('strong', null, text), ...lines);
      since = performance.now();
      least = soonest;
      return new Promise((/** @type {(value?: any) => void} */ done) => { skip = done; timer = window.setTimeout(done, ms); });
    }
    const loss = (art, label, n) => h('span', { class: 'enc-loss' }, svg(art, { label }), `\u2212${num(n)}`);
    function result(events) {
      const of = type => events.find(e => e.type === type), failed = of('evadeFailed'), end = of('encounterResolved'), passed = t('encounter.passed');
      if (failed) return play('failed', 1220, t('encounter.failed'), [loss(draw.icon('ico_hull'), name('hull'), failed.hullBefore - failed.hullAfter)], 500);
      if (!end) return undefined;
      if (end.outcome === 'settled') return play('settled', 2200, t('encounter.settle'), [h('div', { class: 'enc-row' }, PORT_IDS.map(id => svg(draw.mark(id), { label: name(id) })))]);
      if (end.turnedBack) return play('back', 900, t('encounter.turn_back', { port: name(state().portId) }));
      if (end.choiceId === 'enc_evade') return play('away', fx.reduced() ? 700 : 900, passed);
      const goodsLost = end.cargoLost.map(i => loss(draw.good(i.goodId), name(i.goodId), i.qty));
      return play('paid', 1100 + 90 * goodsLost.length, passed, [end.coinDelta && loss(draw.icon('ico_tide_coin'), name('tide_coin'), -end.coinDelta), ...goodsLost].filter(Boolean));
    }

    /** What scrolls stops above the Drop bar, however tall its text makes it, so the button with the focus is never under it. */
    const size = new ResizeObserver(() => {
      root.style.setProperty('--foot', `${foot.offsetHeight}px`);
      const now = document.activeElement;
      if (now && rows.contains(now)) now.scrollIntoView({ block: 'nearest' });
    });
    size.observe(foot);
    const lift = event => { if (event.code === 'Escape') escapeHeld = false; };
    window.addEventListener('keyup', lift, true);
    root.addEventListener('click', event => {
      if (!skip && !early()) return;
      event.stopPropagation();
      if (!early()) skip?.();
    }, true);
    return {
      update(now, events) {
        if (!now?.voyage?.encounter) return undefined;
        paint();
        const dropped = events.find(e => e.type === 'cargoJettisoned');
        if (dropped) notices.toast(t('encounter.drop', { qty: num(count(dropped.items)) }));
        return result(events);
      },
      focusTarget: () => title,
      onKey(code, event) {
        const twice = again(code);
        if (code === 'Tab' || code === 'KeyP') return false;
        if (twice) return true;
        if (skip || early() || event.repeat) { if (!early() && !event.repeat) skip?.(); return Boolean(skip) || early(); }
        const at = Number(/^(?:Digit|Numpad)([1-3])$/.exec(code)?.[1] ?? 0);
        if (code === 'KeyJ') { if (tray.hidden) toss.el.click(); else show(false); turned(code); } else if (at && tray.hidden) [deal, evade, fight][at - 1].el.click(); else return false;
        return true;
      },
      onEscape() {
        if (again('Escape') || escapeHeld) return true;
        escapeHeld = !tray.hidden;
        show(false);
        if (escapeHeld) turned('Escape');
        return escapeHeld;
      },
      destroy() { clearTimeout(timer); size.disconnect(); window.removeEventListener('keyup', lift, true); },
    };
  },
};
