// screen_result. Stream 9. Layout: design/SCREEN_SPECS.md section 11.
import { draw, scenery } from '../art/draw.js';
import { takePaid, takeThrown } from '../fx/battle_scene.js';
import { audio } from '../fx/audio.js';
import { saleSound } from '../fx/director.js';
import { fx } from '../fx/fx.js';
import { hullWeak, shipStats } from '../sys/ship.js';
import { button, h, meter, svg } from '../ui/widgets.js';

/** What the screen says; after a reload there is no event and only the outcome is known. Pure.
 * @param {import('../core/types.js').State} state @param {import('../core/types.js').GameEvent} [event] encounterResolved
 * @param {{goodId: string, qty: number}[]} [thrown] goods jettisoned in this battle, which cargoLost includes */
export function resultView(state, event, thrown = []) {
  const { encounter, turnedBack, fromPortId } = /** @type {import('../core/types.js').Voyage} */ (state.voyage), { enemyId, isBoss, outcome } = /** @type {import('../core/types.js').Encounter} */ (encounter);
  const { coinDelta = 0, loot = [], cargoLost = [], leftBehind = 0 } = event ?? /** @type {Record<string, any>} */ ({}), coins = coinDelta ? [{ id: 'tide_coin', qty: coinDelta }] : [], rows = (items, sign) => items.map(({ goodId, qty }) => ({ id: goodId, qty: sign * qty }));
  // Only a defeat takes cargo, so in every other outcome all of it went overboard on purpose.
  const overboard = goodId => (outcome === 'lose' ? thrown.find(i => i.goodId === goodId)?.qty ?? 0 : Infinity), split = cargoLost.map(i => ({ ...i, out: Math.min(i.qty, overboard(i.goodId)) }));
  const won = outcome === 'win' || outcome === 'rout', lost = [...(coinDelta < 0 ? coins : []), ...rows(split.map(i => ({ ...i, qty: i.qty - i.out })), -1)].filter(i => i.qty);
  return {
    outcome, enemyId, title: won ? 'result.won' : outcome === 'lose' ? 'name.towed_home' : 'encounter.passed',
    gained: [...(coinDelta > 0 ? coins : []), ...rows(loot, 1)], lost: isBoss && outcome === 'lose' ? [] : lost, leftBehind,
    dropped: rows(split.map(i => ({ ...i, qty: i.out })), -1).filter(i => i.qty),
    note: outcome === 'rout' ? 'story.hint.rout' : outcome === 'lose' ? 'result.towed_note' : '', backTo: turnedBack && outcome !== 'lose' ? fromPortId : '',
  };
}

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_result', dock: false,
  mount(root, { t, fmt: { num, signed, name }, store }) {
    const since = performance.now(), title = h('h1', { tabIndex: -1 }), sea = h('div', { class: 'split-scene res-sea', 'aria-hidden': true }), list = h('div', { class: 'res-list' });
    const on = button({ label: t('common.continue'), action: 'continue', kind: 'primary', onPress() { if (performance.now() - since > 250) store.dispatch({ type: 'voyage.resume' }); } });
    root.append(h('div', { class: 'split' }, sea, h('div', { class: 'split-panel' }, title, list, on.el)));
    let drawn = false, held = true, timer = 0;
    const release = () => { held = false; };
    window.addEventListener('keyup', release, true);
    window.addEventListener('pointerdown', release, true);

    return {
      update(state, events) {
        if (drawn || !state?.voyage?.encounter) return;
        drawn = true;
        const view = resultView(state, events.find(e => e.type === 'encounterResolved'), takeThrown()), { hull: max } = shipStats(state), storm = state.voyage.phaseId === 'phase_storm', paid = takePaid();
        const row = ({ id, qty }) => { const n = h('b', { class: 'num' }, signed(qty)), el = h('p', { class: 'res-row' }, svg(id === 'tide_coin' ? draw.icon('ico_tide_coin') : draw.good(id)), h('span', null, name(id)), n); return { el, n, id, qty }; };
        const part = (key, items) => { const made = items.map(row); return made.length ? { made, el: h('section', { class: { 'result.lost': 'is-lost', 'name.jettison': 'is-out' }[key] ?? '' }, h('h2', null, t(key)), made.map(r => r.el)) } : null; };
        const parts = [part('result.gained', view.gained), part('name.jettison', view.dropped), part('result.lost', view.lost)].filter(p => p !== null), bar = meter({ label: name('hull'), value: state.hull, max, text: `${num(state.hull)}/${num(max)}`, bad: hullWeak(state) });
        const text = words => (words ? h('p', null, words) : ''), left = view.leftBehind && t('result.left_behind', { qty: num(view.leftBehind) });
        root.dataset.outcome = view.outcome ?? '';
        title.textContent = t(view.title);
        const { sky, band, sea: water, deep } = scenery.phase[state.voyage.phaseId];
        sea.style.background = `linear-gradient(${sky} 58%, ${band} 0 74%, ${water} 0 86%, ${deep} 0)`;
        sea.replaceChildren(...[state.shipId, view.enemyId].map(id => svg(draw.ship(id, storm))));
        list.replaceChildren(...parts.map(p => p.el), text(left), text(view.note && t(view.note)), text(view.backTo && t('encounter.turn_back', { port: name(view.backTo) })), h('div', { class: 'res-row' }, h('span', null, name('hull')), bar.el));
        [...list.children].forEach((el, i) => { el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: fx.reduced() ? 1 : 180, delay: fx.reduced() ? 0 : 90 * i, fill: 'backwards' }); });
        const coin = parts[0]?.made.find(r => r.id === 'tide_coin' && r.qty > 0);
        if (!coin) return;
        if (!fx.reduced()) { coin.n.textContent = signed(0); timer = window.setTimeout(() => fx.countTo(coin.n, coin.qty, 420, signed), 180); }
        if (!paid) { const { id, steps } = saleSound('good'); audio.play(id, steps); }
      },
      focusTarget: () => title,
      // Keys still held from the fight do nothing until they are let go.
      onKey: (code, event) => /^(Digit|Numpad|Enter|Space)/.test(code) && (event.repeat || (held && performance.now() - since < 250)),
      destroy() { clearTimeout(timer); window.removeEventListener('keyup', release, true); window.removeEventListener('pointerdown', release, true); },
    };
  },
};
