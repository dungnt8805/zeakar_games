// Route graph, travel days and the sea map quote. Pure. Stream 5. Rules: voyage-map sections 2, 3.
import { reject } from '../core/actions.js';
import { PORT_IDS, ROUTE_IDS } from '../core/ids.js';
import { ceilE, mulRound } from '../core/round.js';
import { CAPTAINS } from '../data/captains.js';
import { PORTS } from '../data/ports.js';
import { ROUTES } from '../data/routes.js';
import { SHIPS } from '../data/ships.js';
import { phaseOf, windFactor, windOf } from './calendar.js';
import { holdUsed } from './cargo.js';
import { riskOf } from './encounter.js';
import { cargoEstimate } from './ledger.js';
import { isOpen } from './ports.js';
import { shipStats } from './ship.js';

/** @typedef {import('../core/types.js').State} State */
/** @param {string} a port @param {string} b port @returns {string | null} route ID, either direction */
export function routeBetween(a, b) { return ROUTE_IDS.find(id => a !== b && ROUTES[id].ports.includes(a) && ROUTES[id].ports.includes(b)) ?? null; }
/** Open ports one route away, in GLOSSARY route order. @param {State} state @param {string} portId @returns {string[]} */
export function neighbors(state, portId) {
  return ROUTE_IDS.filter(id => ROUTES[id].ports.includes(portId)).map(id => ROUTES[id].ports[ROUTES[id].ports[0] === portId ? 1 : 0]).filter(id => isOpen(state, id));
}
/** @param {string} fromPortId @param {string} toPortId @param {string} phaseId @param {number} speed @returns {number} at least 1; Infinity when no route joins the two ports */
export function travelDays(fromPortId, toPortId, phaseId, speed) {
  const id = routeBetween(fromPortId, toPortId);
  return id ? Math.max(1, ceilE(ROUTES[id].dist * windFactor(fromPortId, toPortId, phaseId) / speed)) : Infinity;
}
/** First day today's ship can be at a port when it lies at another one on `day`: any number of legs over open routes, each with the wind of its own
 * cast-off. Every port is followed day by day, because a later start can meet a better wind. Money, enemies and cargo are left out.
 * @param {State} state @param {string} fromPortId @param {string} toPortId @param {number} day @returns {number | null} `day` itself when both ports are the same; null when there is no way */
export function earliestArrival(state, fromPortId, toPortId, day) {
  if (fromPortId === toPortId) return day;
  // lantern_wharf is always open and joins every port, so an open port is always reached and the search ends.
  if (!isOpen(state, toPortId) || !Object.hasOwn(PORTS, fromPortId)) return null;
  const { speed } = shipStats(state), open = new Map(), due = new Map([[day, [fromPortId]]]);
  for (let today = day; ; today++) {
    const here = due.get(today), phaseId = phaseOf(today);
    if (!here) continue;
    if (here.includes(toPortId)) return today;
    for (const at of here) {
      if (!open.has(at)) open.set(at, neighbors(state, at));
      for (const id of open.get(at)) {
        const then = today + travelDays(at, id, phaseId, speed), list = due.get(then);
        if (!list) due.set(then, [id]); else if (!list.includes(id)) list.push(id);
      }
    }
  }
}
/** Where to go first: the port itself when it is one route away, else the stop with the smaller sum of DIST. lantern_wharf is always open and
 * joins every port, so no trip needs more than one stop. @param {State} state @param {string} toPortId @returns {string | null} null when closed or here */
export function viaPort(state, toPortId) {
  if (toPortId === state.portId || !isOpen(state, toPortId)) return null;
  if (routeBetween(state.portId, toPortId)) return toPortId;
  const legs = id => [state.portId, toPortId].reduce((sum, end) => sum + (ROUTES[routeBetween(end, id) ?? '']?.dist ?? Infinity), 0);
  return neighbors(state, state.portId).reduce((best, id) => (legs(id) < legs(best) ? id : best), 'lantern_wharf');
}
/** Upkeep of a whole trip, captain factor included. */
function upkeepOf(state, days) {
  const base = days * SHIPS[state.shipId].upkeep, { upkeepMul } = CAPTAINS[state.captainId];
  return upkeepMul !== 1 && base > 0 ? Math.max(1, mulRound(base, upkeepMul)) : base;
}
/** Upkeep of the dearest trip from the docked port; market.maxBuy keeps this much cash. @param {State} state @returns {number} */
export function voyageReserve(state) {
  const { speed } = shipStats(state), phaseId = phaseOf(state.day);
  return Math.max(0, ...neighbors(state, state.portId).map(id => upkeepOf(state, travelDays(state.portId, id, phaseId, speed))));
}
/** Element k - 1 is day k at sea. @param {number} day of cast-off @param {string} fromPortId @param {string} toPortId @param {number} days
 * @returns {{phaseId: string, wind: 'fair' | 'cross' | 'head'}[]} */
export const windByDay = (day, fromPortId, toPortId, days) => Array.from({ length: days }, (_, i) => {
  const phaseId = phaseOf(day + i + 1);
  return { phaseId, wind: windOf(fromPortId, toPortId, phaseId) };
});
/**
 * Everything screen_sea_map shows for one port, and what voyage.castOff will use.
 * @param {State} state @param {string} toPortId
 * @returns {{routeId: string | null, days: number, upkeep: number, arriveDay: number, wind: string, windTurnsTo: string | null, risk: 'low' | 'medium' | 'high', enemyId: string | null, cargoResult: number | null, blocked: import('../core/types.js').Reject | null}}
 *   upkeep is what will really be paid; windTurnsTo is the phase on arrival when it differs; enemyId only for the boss; without a route days and upkeep are 0
 */
export function tripQuote(state, toPortId) {
  const { portId, day, coins } = state, routeId = routeBetween(portId, toPortId), viaPortId = routeId ? null : viaPort(state, toPortId);
  if (!routeId) {
    const blocked = !PORT_IDS.includes(toPortId) || toPortId === portId ? reject('invalid') : viaPortId ? reject('noRoute', { viaPortId }) : reject('portLocked');
    return { routeId, days: 0, upkeep: 0, arriveDay: day, wind: 'cross', windTurnsTo: null, risk: 'low', enemyId: null, cargoResult: null, blocked };
  }
  const phaseId = phaseOf(day), stats = shipStats(state), days = travelDays(portId, toPortId, phaseId, stats.speed), full = upkeepOf(state, days), arriveDay = day + days;
  // Own goods can always be sold for the fee; with none left the rest of the fee is waived, so no state is a dead end.
  const laden = Object.values(state.cargo).some(c => c.qty > 0), short = coins < full, { level, enemyId } = riskOf(state, toPortId), end = phaseOf(arriveDay);
  const blocked = !isOpen(state, toPortId) ? reject('portLocked') : holdUsed(state) > stats.hold ? reject('holdFull') : short && laden ? reject('noUpkeep') : null;
  return {
    routeId, days, upkeep: short && !laden ? coins : full, arriveDay, wind: windOf(portId, toPortId, phaseId), windTurnsTo: end === phaseId ? null : end,
    risk: level, enemyId, cargoResult: laden ? cargoEstimate(state, toPortId, arriveDay) : null, blocked,
  };
}
