// screen_sea_map. Stream 5. Layout: design/SCREEN_SPECS.md section 7.
import { draw, scenery } from '../art/draw.js';
import { PORT_IDS, ROUTE_IDS } from '../core/ids.js';
import { ROUTES } from '../data/routes.js';
import { MISSED_TRUST } from '../data/trust.js';
import { fx } from '../fx/fx.js';
import { fairAt, phaseOf } from '../sys/calendar.js';
import { bestRoute, tripReward } from '../sys/contracts.js';
import { isOpen, openPorts } from '../sys/ports.js';
import { objective } from '../sys/quests.js';
import { neighbors, routeBetween, tripQuote } from '../sys/routes.js';
import { trustChange } from '../sys/trust.js';
import { tutorialStep } from '../sys/tutorial.js';
import { moved } from '../ui/frame.js';
import { button, h, reasonText, svg } from '../ui/widgets.js';
import { WIND_TEXT } from './voyage.js';

/** @typedef {import('../core/types.js').State} State */
/** Nearest port in the direction of an arrow key. @param {string} portId @param {string} code @returns {string | null} */
export function portTowards(portId, code) {
  const [x, y] = scenery.nodes[portId], [ux, uy] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[code] ?? [0, 0];
  const cost = PORT_IDS.map(id => { const dx = scenery.nodes[id][0] - x, dy = scenery.nodes[id][1] - y, on = dx * ux + dy * uy; return { id, on, cost: on + Math.abs(dx * uy + dy * ux) }; });
  return cost.filter(c => c.on > 20).sort((a, b) => a.cost - b.cost)[0]?.id ?? null;
}
/** Contracts that a trip costs: those that run out on the way, those that could be kept alone from here but not from there, and, when the best route from there
 * keeps fewer of them than the best route from here, those it gives up. Goods not aboard yet count as missing after the trip. Earliest due first.
 * @param {State} state @param {string} portId @param {number} arriveDay */
export function lateContracts(state, portId, arriveDay) {
  const all = state.contracts, now = bestRoute(state, all), then = bestRoute(state, all, portId, arriveDay), fewer = then.length < now.length;
  return all.filter(c => c.due < arriveDay || (fewer && now.includes(c) && !then.includes(c)) || (!then.includes(c) && bestRoute(state, [c]).length && !bestRoute(state, [c], portId, arriveDay).length)).sort((a, b) => a.due - b.due);
}
/** Port chosen when the map opens: the one a card asks for, else the story port when it is one route away. It gives way when another trip keeps more
 * contracts: to the first leg of the best route, which may lead to a port that sells missing goods. Equal legs: the one that is done with them first.
 * @param {State} state @param {string} [wanted] @returns {string | null} */
export function firstChoice(state, wanted) {
  const near = neighbors(state, state.portId), goal = objective(state)?.portId, asked = wanted && PORT_IDS.includes(wanted) ? wanted : null, port = asked ?? goal;
  if (asked && !near.includes(asked)) return asked;
  if (!port || !near.includes(port)) return null;
  if (!state.contracts.length || tutorialStep(state, 'screen_sea_map') === 4) return port;
  const legs = near.map(id => { const day = tripQuote(state, id).arriveDay; return { id, day, kept: bestRoute(state, state.contracts, id, day) }; });
  const most = Math.max(...legs.map(l => l.kept.length)), best = legs.filter(l => l.kept.length === most);
  if (best.some(l => l.id === port)) return port;
  /** First day by which the route has kept that many. @param {typeof legs[0]} leg */
  const done = ({ id, day, kept }) => { let end = day; while (bestRoute(state, kept.map(c => ({ ...c, due: Math.min(c.due, end) })), id, day).length < most) end++; return end; };
  return best.map(l => ({ ...l, end: done(l) })).sort((a, b) => a.end - b.end || a.day - b.day)[0].id;
}
const windWord = (ctx, phaseId, wind) => (phaseId === 'phase_storm' ? ctx.fmt.name(phaseId) : ctx.t(WIND_TEXT[wind]));
const riskWord = (ctx, risk) => ctx.t('voyage.risk', { level: ctx.t(`common.${risk}`) });
/** What a screen reader says for one port (UI_COPY section 5). @param {{t: Function, fmt: import('../core/i18n.js').Format}} ctx @param {State} state @param {string} portId */
export function portLabel(ctx, state, portId) {
  const q = tripQuote(state, portId), say = portId === state.portId ? [ctx.t('voyage.here')] : !isOpen(state, portId) ? [ctx.t('common.locked')]
    : q.routeId ? [ctx.fmt.days(q.days), windWord(ctx, phaseOf(state.day), q.wind), riskWord(ctx, q.risk)] : [reasonText(/** @type {any} */ (ctx), q.blocked)];
  return [ctx.fmt.name(portId), ...say].join(', ');
}

/** Ports the player has seen on the map, so that a new one comes out of the fog once (M33). */
const known = { seed: -1, ports: /** @type {string[]} */ ([]) };

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_sea_map', dock: true,
  mount(root, ctx, params) {
    const { t, fmt, store } = ctx, start = /** @type {State} */ (store.getState());
    const wanted = /** @type {{portId?: string}} */ (params).portId;
    let picked = firstChoice(start, wanted), drawn = '';
    const chart = h('div', { class: 'chart' }), sea = h('div', { class: 'split-scene sea' }, chart);
    const info = h('div', { class: 'info', 'aria-live': 'polite' }), panel = h('div', { class: 'split-panel panel' }, info);
    const go = button({ label: '', action: 'cast-off', kind: 'primary', tut: 'map-depart', quiet: true, onPress: () => { store.dispatch({ type: 'voyage.castOff', toPortId: picked }); } });
    panel.append(go.el);
    root.append(h('h1', { class: 'sr' }, fmt.name('screen_sea_map')), h('div', { class: 'split' }, sea, panel));

    const at = id => { const [x, y] = scenery.nodes[id]; return `--x:${x / 4.8}%;--y:${y / 3.6}%`; };
    const art = h('div', { class: 'art' }), marks = h('div', { 'aria-hidden': true }), group = h('div', { role: 'radiogroup', 'aria-label': t('voyage.pick') });
    const ports = PORT_IDS.map(id => {
      const node = h('button', { type: 'button', role: 'radio', class: 'node', style: at(id), 'data-port': id, onclick: () => pick(id) });
      group.append(node);
      return { id, node, ring: node.appendChild(h('span', { class: 'ring' })), lock: node.appendChild(svg(draw.icon('ico_lock'))) };
    });
    chart.append(art, marks, group);
    group.addEventListener('keydown', event => {
      const id = ports.find(p => p.node === event.target)?.id, next = id && portTowards(id, event.key);
      if (next) pick(next, true);
      else if (event.key === 'Enter' && id && id === picked && !go.el.hidden) {
        go.el.focus({ preventScroll: true });
        moved(); // a double press must not go on to pay for the trip
      } else if (!event.key.startsWith('Arrow')) return;
      event.preventDefault();
    });

    function pick(id, focus = false) {
      const state = store.getState();
      if (focus) ports.find(p => p.id === id)?.node.focus({ preventScroll: true });
      if (id === picked || !state) return;
      picked = id;
      paint(state);
      const ring = ports.find(p => p.id === id)?.ring;
      if (ring) fx.motion(ring, 'M30');
    }
    const line = id => /** @type {SVGPathElement} */ (art.querySelector(`path[data-route="${id}"]`));
    /** Point on a drawn route, share 0..1 from its first port, and the angle there. */
    function along(id, share) {
      const [p, q] = [share, share + 0.02].map(s => line(id).getPointAtLength(line(id).getTotalLength() * s));
      return { style: `--x:${p.x / 4.8}%;--y:${p.y / 3.6}%`, angle: Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI };
    }

    /** The map itself changes only with the port, the phase and the open ports. */
    function drawMap(state, phaseId) {
      const key = [state.portId, phaseId, openPorts(state)].join();
      if (key === drawn) return;
      drawn = key;
      art.replaceChildren(svg(draw.map(phaseId)));
      const days = neighbors(state, state.portId).map(id => {
        const routeId = /** @type {string} */ (routeBetween(state.portId, id)), q = tripQuote(state, id);
        // South of lantern_wharf the middle of the route is under its name.
        const spot = along(routeId, /^lantern_wharf__(lotus|salt)/.test(routeId) ? 0.62 : 0.5);
        return h('span', { class: `days${q.enemyId ? ' is-boss' : ''}`, style: spot.style }, q.enemyId ? svg(draw.badge('black_wave_band'), { px: 20 }) : null, fmt.num(q.days), h('span', { class: 'unit' }, fmt.days(q.days).replace(fmt.num(q.days), '')));
      });
      const shut = PORT_IDS.filter(id => !isOpen(state, id)).map(id => { const pic = svg(draw.mark(id)); pic.className = 'shut'; pic.style.cssText = at(id); return pic; });
      const here = svg(draw.ship(state.shipId, phaseId === 'phase_storm'));
      here.className = 'here';
      here.style.cssText = at(state.portId);
      marks.replaceChildren(...shut, here, h('span', { class: 'compass' }, svg(draw.icon(`ico_${phaseId}`))), ...days, ...PORT_IDS.map(id => h('span', { class: `name ${scenery.nodes[id][1] > 250 ? 'is-low' : ''} ${scenery.nodes[id][0] < 200 ? 'is-west' : scenery.nodes[id][0] > 280 ? 'is-east' : ''}`, style: at(id) }, h('span', null, fmt.name(id)))));
    }

    function paint(state) {
      const phaseId = phaseOf(state.day), quote = picked ? tripQuote(state, picked) : null, here = picked === state.portId, via = quote?.blocked?.reason === 'noRoute' ? quote.blocked.data.viaPortId : null;
      drawMap(state, phaseId);
      if (picked) root.dataset.port = picked; else delete root.dataset.port;
      const lead = tutorialStep(state, 'screen_sea_map') === 4 && neighbors(state, state.portId).includes('lotus_float') && picked !== 'lotus_float' ? 'lotus_float' : picked;
      for (const { id, node, lock } of ports) {
        node.setAttribute('aria-checked', String(id === picked));
        node.setAttribute('aria-label', portLabel(ctx, state, id));
        node.tabIndex = id === (picked ?? state.portId) ? 0 : -1;
        if (id === lead) node.dataset.tut = 'map-port'; else delete node.dataset.tut;
        lock.hidden = isOpen(state, id);
      }
      const chosen = quote?.blocked?.reason === 'portLocked' ? [] : quote?.routeId ? [quote.routeId] : via && picked ? [routeBetween(state.portId, via), routeBetween(via, picked)] : [];
      for (const id of ROUTE_IDS) {
        const boss = ROUTES[id].ports.includes(state.portId) && tripQuote(state, ROUTES[id].ports.find(p => p !== state.portId) ?? '').enemyId;
        line(id).setAttribute('class', `${chosen.includes(id) ? via ? 'is-via' : 'is-on' : ''} ${ROUTES[id].ports.every(p => isOpen(state, p)) ? '' : 'is-shut'} ${boss ? 'is-boss' : ''}`);
      }
      for (const old of marks.querySelectorAll('.gust')) old.remove();
      if (quote?.routeId && !quote.blocked) {
        const back = ROUTES[quote.routeId].ports[0] === state.portId ? 0 : 180, turn = { fair: 0, cross: 90, head: 180 }[quote.wind] ?? 0;
        marks.prepend(...[0.3, 0.46, 0.8].map(share => { const spot = along(/** @type {string} */ (quote.routeId), share); return h('i', { class: 'gust', style: `${spot.style};--turn:${spot.angle + back + turn}deg` }); }));
      }

      const row = (icon, text, tone = '') => h('p', { class: tone }, icon && svg(icon.startsWith('ico_') ? draw.icon(icon, 20) : icon, { px: 20 }), h('span', null, text));
      const rows = [];
      if (!quote || !picked) rows.push(row('ico_sea_map', t('voyage.pick')));
      else if (here) rows.push(row('', t('voyage.here')));
      else if (quote.blocked?.reason === 'portLocked') rows.push(row('ico_lock', t('common.locked')));
      else if (quote.routeId) {
        const fair = fairAt(picked, quote.arriveDay), pay = tripReward(state, picked, quote.arriveDay);
        // The whole trip: goods at noted prices, contracts kept there, upkeep paid. Nothing to earn there: no figure.
        const gain = quote.cargoResult === null && !pay.coins ? null : (quote.cargoResult ?? 0) + pay.gain - quote.upkeep;
        const icon = phaseId === 'phase_storm' ? 'ico_phase_storm' : { fair: 'ico_trend_up', cross: 'ico_trend_flat', head: 'ico_trend_down' }[quote.wind];
        rows.push(
          h('div', { class: 'chips' }, h('p', { class: 'chip' }, svg(draw.icon(icon ?? '', 20), { px: 20 }), windWord(ctx, phaseId, quote.wind)), h('p', { class: `chip is-${quote.risk}` }, quote.risk === 'high' ? svg(draw.icon('ico_warn', 20), { px: 20 }) : '', riskWord(ctx, quote.risk))),
          quote.enemyId && row(draw.badge('black_wave_band'), t('encounter.sighted', { enemy: fmt.name(quote.enemyId) }), 'bad'),
          row('', t('voyage.trip', { day: fmt.num(quote.arriveDay), cost: fmt.num(quote.upkeep) })),
          ...lateContracts(state, picked, quote.arriveDay).map(c => row('ico_warn', t('voyage.late', { good: fmt.name(c.goodId), port: fmt.name(c.toPortId), from: fmt.name(c.fromPortId), trust: fmt.num(Math.abs(trustChange(state, c.fromPortId, MISSED_TRUST))) }), 'warn')),
          quote.windTurnsTo && row('ico_wind_change', t('voyage.wind_turns', { phase: fmt.name(quote.windTurnsTo) })),
          fair && row('ico_great_fair', t('shell.fair', { port: fmt.name(picked), category: fmt.name(fair) })),
          pay.coins > 0 && row('', t('voyage.reward', { coins: fmt.num(pay.coins) })),
          gain !== null && row('', t('voyage.cargo', { n: fmt.signed(gain) }), `total ${gain > 0 ? 'good' : gain < 0 ? 'bad' : ''}`),
        );
      }
      info.replaceChildren(...[picked && h('h2', null, fmt.name(picked)), ...rows].filter(row => row instanceof HTMLElement));
      info.classList.toggle('is-tight', info.childElementCount > 4);
      go.el.hidden = !quote || here || quote.blocked?.reason === 'portLocked';
      go.set({ label: quote?.routeId ? t('voyage.depart', { days: fmt.days(quote.days) }) : t('common.set_sail'), blocked: quote?.blocked ?? null });
    }

    /** M33: the fog over a new port clears, then its island rises. The island of the map art waits hidden meanwhile. */
    function reveal(id) {
      const island = /** @type {SVGElement | null} */ (art.querySelector(`g[transform^="translate(${scenery.nodes[id]})"]`)), pic = svg(draw.mark(id)), fresh = h('span', { class: 'fresh', style: at(id) }, pic, h('i'));
      const end = () => { fresh.remove(); island?.style.removeProperty('opacity'); for (const type of ['pointerdown', 'keydown']) root.removeEventListener(type, end); };
      island?.style.setProperty('opacity', '0');
      marks.prepend(fresh);
      pic.addEventListener('animationend', end);
      // Any press shows the result at once.
      for (const type of ['pointerdown', 'keydown']) root.addEventListener(type, end);
    }

    return {
      update(state) {
        if (!state || state.voyage) return;
        paint(state);
        const open = openPorts(state);
        if (known.seed === state.seed) for (const { id } of ports) if (open.includes(id) && !known.ports.includes(id)) reveal(id);
        Object.assign(known, { seed: state.seed, ports: open });
      },
      focusTarget: () => ports.find(p => p.node.tabIndex === 0)?.node ?? null,
      destroy() {},
    };
  },
};
