// Days, phases, wind and fairs. Pure. Stream 2. Rules: monsoon-almanac section 3.
import { PHASE_IDS } from '../core/ids.js';
import { FAIRS, PHASES } from '../data/calendar.js';
import { openPorts } from './ports.js';

/** First day of each phase inside a cycle, counted from 0. */
const STARTS = Object.freeze(Object.fromEntries(PHASE_IDS.map((id, i) => [id, PHASE_IDS.slice(0, i).reduce((n, p) => n + PHASES[p].days, 0)])));
/** Length of one cycle: 28 days. */
export const CYCLE_DAYS = PHASE_IDS.reduce((n, id) => n + PHASES[id].days, 0);
/** Day inside the cycle, from 0. @param {number} day @returns {number} */
export const cycleDay = day => (day - 1) % CYCLE_DAYS;

/** Row on the map: 0 north, 1 middle, 2 south. */
const ROWS = Object.freeze({ blue_kiln: 0, agar_bay: 0, lantern_wharf: 1, lotus_float: 2, salt_dune: 2 });
const FACTORS = Object.freeze({ fair: 0.75, cross: 1, head: 1.3 }), STORM_FACTOR = 1.2;

/** @param {number} day @returns {string} phase ID */
export function phaseOf(day) {
  const c = cycleDay(day);
  return PHASE_IDS.find(id => c < STARTS[id] + PHASES[id].days) ?? PHASE_IDS[0];
}
/** Days left in the phase, today included. @param {number} day @returns {number} */
export function daysLeft(day) {
  const id = phaseOf(day);
  return STARTS[id] + PHASES[id].days - cycleDay(day);
}
/** @param {string} phaseId @returns {string} the phase after it */
export function nextPhase(phaseId) { return PHASE_IDS[(PHASE_IDS.indexOf(phaseId) + 1) % PHASE_IDS.length]; }
/** First day of the phase that contains day; ledger prices noted before it are old. @param {number} day @returns {number} */
export function phaseStart(day) { return day - cycleDay(day) + STARTS[phaseOf(day)]; }
/** Factor on distance: 0.75, 1, 1.2 or 1.3. @param {string} fromPortId @param {string} toPortId @param {string} phaseId @returns {number} */
export function windFactor(fromPortId, toPortId, phaseId) { return phaseId === 'phase_storm' ? STORM_FACTOR : FACTORS[windOf(fromPortId, toPortId, phaseId)]; }
/** Direction only; in phase_storm it is 'cross' and the UI shows the phase name instead of a wind chip.
 * @param {string} fromPortId @param {string} toPortId @param {string} phaseId @returns {'fair' | 'cross' | 'head'} */
export function windOf(fromPortId, toPortId, phaseId) {
  const from = ROWS[fromPortId], to = ROWS[toPortId];
  if (phaseId === 'phase_storm' || from === to) return 'cross';
  return (to < from) === (phaseId === 'phase_south_wind') ? 'fair' : 'head';
}
/** Category wanted by the great fair at this port today. @param {string} portId @param {number} day @returns {string | null} */
export function fairAt(portId, day) { return FAIRS[portId]?.phaseId === phaseOf(day) ? FAIRS[portId].catId : null; }
/** 0 while the fair is on. @param {string} portId @param {number} day @returns {number} */
export function fairDaysUntil(portId, day) { return fairAt(portId, day) ? 0 : (STARTS[FAIRS[portId].phaseId] - cycleDay(day) + CYCLE_DAYS) % CYCLE_DAYS; }
/** Three cards of overlay_almanac, current phase first; fairs of open ports only.
 * @param {import('../core/types.js').State} state @returns {{phaseId: string, inDays: number, fairs: {portId: string, catId: string}[]}[]} */
export function almanac(state) {
  const open = openPorts(state), cards = [];
  let phaseId = phaseOf(state.day), inDays = 0;
  for (const _ of PHASE_IDS) {
    const id = phaseId;
    cards.push({ phaseId: id, inDays, fairs: open.filter(p => FAIRS[p].phaseId === id).map(portId => ({ portId, catId: FAIRS[portId].catId })) });
    inDays += inDays ? PHASES[id].days : daysLeft(state.day);
    phaseId = nextPhase(id);
  }
  return cards;
}
