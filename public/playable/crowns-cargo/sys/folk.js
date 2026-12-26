// People whom one meets again: the friend at Table Bay, Lin Shouyi before Nagasaki, and the other three captains in the taverns. Who is there today is settled when the ship makes fast, and stands in the save.
// state.folk = {bay, spring, today, lin, heard, met, table, last}; null for a voyage without `captain` (sys/captains.js). No part of it is worth a coin.
import { BAY, LIN } from '../data/asia.js';
import { CAPTAIN_IDS } from '../data/captains.js';
import { PORT_IDS } from '../data/world.js';
import { roll } from '../core/rng.js';
import * as bay from './bay.js';
import { throughLin } from './captains.js';
import { book } from './saga.js';

/** chance = meets another captain at a landing, rest = voyages between two such evenings, none = ports without a table for foreigners */
export const TABLE = { chance: 0.22, rest: 3, none: [BAY, LIN.port] };
/** Lines of the log that are kept in mind, and after how many voyages an old one may come again. */
const LOG = { most: 80, rest: 12 }, USUAL = 12;
/**
 * bay = see sys/bay.js; spring = its emptiness after Marco's drawing has been counted; today = words of the friend at this call: away, told, second or null
 * rest = the number of voyages when a heavy scene was read, plus one (sys/saga.js, graveNow); sugar = the voyages on which the captain has said something about the sugar of Salvador; log = [line of the log at sea, voyage], the oldest first; usual = the same for the general lines, by number; after = the voyage, plus one, on which somebody in this port first spoke about the story that is over
 * lin = calls at Nagasaki with Lin Shouyi's junk; heard = his terms have been read; met = captains whom we have met; table = who sits at the next table here; last = the voyage of that evening
 */
export const newFolk = () => ({ rest: 0, sugar: [], log: [], usual: [], after: {}, bay: bay.newBay(), spring: false, today: null, lin: 0, heard: false, met: [], table: null, last: 0 });
export function readFolk(raw, captain) {
	const others = CAPTAIN_IDS.filter(id => id !== captain), n = x => (Number.isFinite(x) ? Math.min(1e6, Math.max(0, Math.round(x))) : 0);
	const list = (x, most) => (Array.isArray(x) ? x.slice(-most) : []);
	return {
		rest: n(raw?.rest), sugar: list(raw?.sugar, 2).map(n), log: list(raw?.log, LOG.most).filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0].length < 60).map(([key, trip]) => [key, n(trip)]), usual: [...new Map(list(raw?.usual, USUAL).filter(x => Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 1 && x[0] <= USUAL).map(([line, trip]) => [line, n(trip)]))], after: Object.fromEntries(PORT_IDS.filter(p => n(raw?.after?.[p])).map(p => [p, n(raw.after[p])])),
		bay: bay.readBay(raw?.bay), spring: raw?.spring === true, today: ['away', 'told', 'second'].includes(raw?.today) ? raw.today : null, lin: n(raw?.lin), heard: raw?.heard === true,
		met: Array.isArray(raw?.met) ? [...new Set(raw.met)].filter(id => others.includes(id)) : [], table: others.includes(raw?.table) ? raw.table : null, last: n(raw?.last),
	};
}

/** Marco has drawn the spring, and she has not come back to the beach since. */
const drawn = state => { const b = book(state); return b?.tale.id === 'bellini' && b.story.chosen.spring === 'draw'; };
/** The ship makes fast. Called by land() of sys/voyage.js, when the port and the day are the new ones. */
export function folkArrived(state) {
	const f = state.folk;
	if (!f) return;
	f.today = null; f.table = null;
	if (state.at === BAY) {
		if (drawn(state) && !f.spring) { f.spring = true; f.bay = bay.hurt(f.bay); }
		const here = bay.there(f.bay), before = f.bay.told;
		f.bay = bay.call(f.bay); f.today = here ? bay.words(f.bay, f.bay.told && !before)?.slice(4) ?? null : 'away';
	}
	if (throughLin(state)) f.lin++;
	const others = CAPTAIN_IDS.filter(id => id !== state.captain && !f.met.includes(id)), key = `${state.seed}|table|${state.trips}`;
	if (others.length && state.quest.id === 'done' && !TABLE.none.includes(state.at) && state.trips - f.last >= TABLE.rest && roll(key) < TABLE.chance) f.table = others[Math.floor(roll(`${key}|who`) * others.length)];
}

// ---- Table Bay
/** Is she on the beach? On the day of the drawing she has just gone. */
export const friendHere = state => !state.folk || (state.folk.today !== 'away' && !(drawn(state) && !state.folk.spring));
export const friendTold = state => !!state.folk?.bay.told;
/** May we still say that we shall come back? */
export const maySay = state => !!state.folk && !!state.folk.bay.visits && !state.folk.bay.said && !state.folk.bay.told;
export function sayBack(state) { if (!maySay(state) || !friendHere(state)) return false; state.folk.bay = bay.say(state.folk.bay); return true; }

// ---- Nagasaki
/** Lin Shouyi has not yet said what he takes: that comes before the port and before any sale. */
export const linWaits = state => !!state.folk && throughLin(state) && !state.folk.heard;
export function heardLin(state) { if (!linWaits(state)) return false; state.folk.heard = true; return true; }

// ---- the sugar of Salvador
/** Sugar was bought in Salvador: what the captain says to that. Once; Annika only since she has read the page, and she says one thing more on a later voyage. @returns {string | null} a key */
export function sugarWords(state, good) {
	const f = state.folk, hers = state.captain === 'annika';
	if (!f || good !== 'sugar' || state.at !== 'salvador' || (hers && !book(state)?.story.chosen.holder) || f.sugar.length >= (hers ? 2 : 1) || f.sugar.includes(state.trips)) return null;
	if (f.sugar.length && !book(state).story.chosen.uncle) return null; // her second line quotes him
	f.sugar.push(state.trips);
	return `sugar.${state.captain}${f.sugar.length > 1 ? '.again' : ''}`;
}

// ---- when the story is over
/** Has somebody here a word for us about our story today? On the first visit certainly, later on every other one. */
export function afterToday(state) {
	const f = state.folk; if (!f) return state.trips % 2 === 0;
	f.after[state.at] ??= state.trips + 1;
	return f.after[state.at] === state.trips + 1 || (state.trips + 1 - f.after[state.at]) % 2 === 0;
}

// ---- the log at sea
/**
 * One of these lines for this voyage, and it is noted: first the ones that nobody has read yet, afterwards the one that is longest ago, and that only after a good while.
 * @param {string[]} keys what is true today; a key that stands there twice comes sooner @param {number} at 0 to 1 @returns {string | null} null = better one of the usual lines
 */
export function logLine(state, keys, at) {
	const f = state.folk, last = new Map(f.log), now = f.log.find(([, trip]) => trip === state.trips);
	if (now) return now[0]; // the same voyage always has the same line
	const fresh = keys.filter(k => !last.has(k)), old = keys.filter(k => state.trips - last.get(k) >= LOG.rest).sort((a, b) => last.get(a) - last.get(b)), key = fresh.length ? fresh[Math.floor(at * fresh.length)] : old[0] ?? null;
	if (key) f.log = [...f.log.filter(([k]) => k !== key), [key, state.trips]].slice(-LOG.most);
	return key;
}

/** The number of the i-th general line of this voyage: one that has not been read yet, afterwards always the one that is longest ago. @param {number} at 0 to 1 @returns {number} 1 to 12 */
export function usualNumber(state, i, at) {
	const f = state.folk, now = f.usual.filter(([, trip]) => trip === state.trips);
	if (now[i]) return now[i][0];
	const fresh = Array.from({ length: USUAL }, (_, k) => k + 1).filter(k => !f.usual.some(([x]) => x === k)), line = fresh.length ? fresh[Math.floor(at * fresh.length)] : f.usual[0][0];
	f.usual = [...f.usual.filter(([x]) => x !== line), [line, state.trips]];
	return line;
}

// ---- the next table
/** Who sits at the next table. The evening counts once we have been in the tavern. @returns {string | null} */
export function nextTable(state) {
	const f = state.folk;
	if (!f?.table) return null;
	if (!f.met.includes(f.table)) { f.met.push(f.table); f.last = state.trips; }
	return f.table;
}
