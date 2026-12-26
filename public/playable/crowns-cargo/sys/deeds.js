// Free trade: what we are worth, and ten deeds. state.deeds remembers what a deed needs; it is written when a voyage is saved in port, and watched at sea.
// A save from before the deeds begins with what it can prove, and nothing else.
import { GOOD_IDS, GOODS, PORT_IDS, regionOf } from '../data/world.js';
import { FLEET } from '../data/ship.js';
import { ROGUES, STANDING } from '../data/places.js';
import { quote } from './market.js';
import { shipWorth } from './ship.js';

/** The site's leaderboard reads milaan.crownsCargo.best, a plain whole number. */
export const BEST = 'best', TOLD = 'told', MOST = 10_000_000;
export const CARGO = 10_000; // coins for one good in one port on one day
/** The last story of each captain. */
const LAST = { ines: 'move', thomas: 'hale', annika: 'dewit', marco: 'bellini' };
export const STORIES = Object.keys(LAST);
/** Is the story of this captain told to its end? */
export const ended = state => { const id = LAST[state.captain ?? 'ines'], story = state.saga?.id === id ? state.saga.story : null; return story?.id === 'done'; };

/** What would be left if we sold everything where it lies and paid our debts: goods at the falling price for the whole quantity, ships at what a yard pays. */
export function fortune(state) {
	const lots = {}, put = (port, goods) => { for (const [g, c] of Object.entries(goods)) (lots[port] ??= {})[g] = (lots[port][g] ?? 0) + c.n; };
	put(state.at, state.cargo);
	for (const [port, s] of Object.entries(state.stores)) put(port, s.goods);
	const goods = Object.entries(lots).reduce((sum, [at, all]) => sum + Object.entries(all).reduce((n, [g, count]) => n + quote({ ...state, at }, g, count, 'sell'), 0), 0);
	return Math.max(0, Math.round(state.coins + goods + state.ships.reduce((n, s) => n + shipWorth(s), 0) - (state.loan?.owed ?? 0)));
}

const list = (raw, all) => [...new Set(Array.isArray(raw) ? raw : [])].filter(x => all.includes(x));
const whole = (x, most) => (Number.isFinite(x) ? Math.min(most, Math.max(0, Math.round(x))) : 0);
const isSale = x => x && PORT_IDS.includes(x.port) && Object.hasOwn(GOODS, x.good ?? '') && [x.n, x.coins, x.day].every(Number.isFinite);
const sale = x => (isSale(x) ? { port: x.port, good: x.good, n: whole(x.n, 9999), coins: whole(x.coins, 1e9), day: whole(x.day, 1e6) } : null);
/** state.deeds from a save, or undefined. */
export function readDeeds(raw) {
	if (!raw || typeof raw !== 'object') return undefined;
	const won = {};
	for (const id of IDS) if (Object.hasOwn(raw.won ?? {}, id)) won[id] = Number.isFinite(raw.won[id]) ? whole(raw.won[id], 1e6) : null;
	return { ports: list(raw.ports, PORT_IDS), goods: list(raw.goods, GOOD_IDS), top: sale(raw.top), now: sale(raw.now), from: PORT_IDS.includes(raw.from) ? raw.from : null, fought: !!raw.fought, loan: ['open', 'late', 'kept'].includes(raw.loan) ? raw.loan : null, calm: !!raw.calm, won };
}

/** Counts a sale. The same good, port and day are one cargo, however many presses it took. */
export function noteSale(state, good, n, coins) {
	const d = state.deeds, now = d.now;
	if (!d.goods.includes(good)) d.goods.push(good);
	d.now = now && now.port === state.at && now.good === good && now.day === state.day ? { ...now, n: now.n + n, coins: now.coins + coins } : { port: state.at, good, n, coins, day: state.day };
	if (d.now.coins > (d.top?.coins ?? 0)) d.top = { ...d.now };
}

/** In this order on the page. have, of = how far we are, for the deeds that count something. */
const DEEDS = {
	ports: s => ({ have: s.deeds.ports.length, of: PORT_IDS.length }),
	calm: s => ({ done: s.deeds.calm }),
	cargo: s => ({ done: s.deeds.top?.coins >= CARGO }),
	goods: s => ({ have: s.deeds.goods.length, of: GOOD_IDS.length }),
	fleet: s => ({ have: s.ships.length, of: FLEET.most }),
	loan: s => ({ done: s.deeds.loan === 'kept' }),
	friend: s => ({ done: Object.values(s.standing).some(x => x >= STANDING.levels.at(-1)) }),
	wanted: s => ({ have: s.beaten.length, of: Object.keys(ROGUES).length }),
	story: s => ({ done: ended(s) }),
	stories: (s, told) => ({ have: told.length, of: STORIES.length }),
};
export const IDS = Object.keys(DEEDS);
const reached = x => (x.of ? x.have >= x.of : !!x.done);

/** What an older save can prove: ports where we have a room, a name, a board, or prices that we moved. The day of these deeds is not known. */
function begin(state) {
	const been = PORT_IDS.filter(p => p === state.at || state.stores[p] || state.standing[p] || state.boards[p] || state.heard[p] || Object.keys(state.push[p] ?? {}).length);
	return { ports: been, goods: [], top: null, now: null, from: state.at, fought: false, loan: null, calm: false, won: {} };
}
/**
 * Looks at the voyage whenever it is saved, before it is written. At sea it only remembers that there was a battle.
 * @param {string[]} [told] captains whose stories were told to the end, in all saves @returns {string[]} deeds that are new
 */
export function watch(state, told = []) {
	const old = !state.deeds && (state.trips > 0 || state.day > 0), d = state.deeds ??= begin(state);
	if (state.sea) { if (state.sea.stage === 'battle' || state.sea.card) d.fought = true; return []; }
	if (!d.ports.includes(state.at)) d.ports.push(state.at);
	if (d.from !== state.at) { if (d.from && !d.fought && regionOf(d.from) !== regionOf(state.at)) d.calm = true; d.from = state.at; }
	d.fought = false; // the next voyage begins here
	if (state.loan) d.loan = d.loan === 'kept' ? 'kept' : state.loan.late ? 'late' : 'open'; else if (d.loan === 'open') d.loan = 'kept'; else if (d.loan === 'late') d.loan = null;
	const fresh = IDS.filter(id => !Object.hasOwn(d.won, id) && reached(DEEDS[id](state, told)));
	for (const id of fresh) d.won[id] = old ? null : state.day;
	return fresh;
}
/** For the page. day = null when we do not know it. @returns {{id: string, done: boolean, day: number | null, have?: number, of?: number}[]} */
export const deeds = (state, told = []) => IDS.map(id => { const x = DEEDS[id](state, told), done = Object.hasOwn(state.deeds?.won ?? {}, id); return { id, ...x, done, day: done ? state.deeds.won[id] : null }; });

/** What is kept for all captains together, beside the saves: the best worth, and whose stories were told. The first time, all voyages that wait are asked what they can prove. */
export function createFame(storage, saves) {
	const best = () => { const text = storage.read(BEST) ?? ''; return /^\d{1,8}$/.test(text) ? Math.min(MOST, Number(text)) : 0; };
	const told = () => { try { return list(JSON.parse(storage.read(TOLD) ?? '[]'), STORIES); } catch { return []; } };
	const note = state => { // the best worth is taken in port only
		const now = state.sea ? 0 : Math.min(MOST, fortune(state));
		if (now > best()) storage.write(BEST, String(now));
	};
	return {
		best, told,
		/** Before a voyage is saved. */
		watch(state) {
			const others = storage.read(TOLD) === null ? saves.all().map(v => v.state).filter(s => s && s.captain !== (state.captain ?? 'ines')) : [], known = told();
			const all = [...new Set([...known, ...[...others, state].filter(ended).map(s => s.captain ?? 'ines')])];
			if (all.length > known.length || storage.read(TOLD) === null) storage.write(TOLD, JSON.stringify(all));
			others.forEach(note); watch(state, all); note(state);
		},
	};
}
