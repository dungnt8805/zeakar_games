// A new voyage, and reading a saved one with care.
import { GOODS, GOOD_IDS, PORT_IDS, PORTS_BY, regionOf, START } from '../data/world.js';
import { FLEET, PIRATES, TYPES, UPGRADES } from '../data/ship.js';
import { LOAN, OFFICERS, OFFICERS_MOST, ROGUES, STANDING, STORE } from '../data/places.js';
import { JOBS } from '../data/jobs.js';
import { QUESTS } from '../data/quests.js';
import { note } from './market.js';
import { hullMax, newShip, SHIP_NAME_MOST, nameFree, nameKey } from './ship.js';
import { newFolk, readFolk } from './folk.js';
import { newTale, readSaga, readTale } from './saga.js';
import { CAPTAINS } from '../data/captains.js';
import { firstPorts, notedGoods, openPorts } from './ports.js';
import { readSea } from './voyage.js';
import { readDeeds } from './deeds.js';
import { pack, unpack } from './compact.js';

/** The version of a voyage without `captain`. 3 = with one of the four captains. 1 = step 2: one ship in `ship`, no places, no chapter 2. */
export const VERSION = 2, CAPTAIN_VERSION = 3;
/** The version of the stored text since it is written short (compact.js). The state itself keeps 2 or 3: only store() and load() know this one. */
export const STORED_VERSION = 4;
/** Every field is described in docs/games/crowns-cargo/STATE.md. @param {number} seed uint32 @param {string | null} [captain] null = Inês as before step 4: no field and no advantage */
export function newGame(seed, captain = null) {
	const state = {
		v: VERSION, seed: seed >>> 0, day: 0, at: START.port, coins: START.coins,
		ships: [newShip('s1', 'caravel')],
		cargo: {}, push: {}, seen: {}, news: [],
		quest: { id: 'cargo', stage: 'active', sold: 0, tries: 0, alone: false, stopped: false },
		course: null, sea: null, met: false, fought: false, foughtFleet: false, foughtEast: false, won: 0, trips: 0, profit: 0, intro: false, ended: null, endSeen: false,
		licence: false, story2: null, saga: null, officers: [], standing: {}, stores: {}, loan: null, boards: {}, jobs: [], beaten: [], heard: {},
	};
	if (captain) {
		const c = CAPTAINS[captain], ship = newShip('s1', c.ship.type);
		Object.assign(ship.up, c.ship.up); ship.hull = hullMax(ship);
		Object.assign(state, { v: CAPTAIN_VERSION, captain, at: c.home, coins: c.coins, ships: [ship], asia: [], water: false, waited: 0, folk: newFolk() });
		if (c.store) state.stores = { [c.home]: { size: 1, goods: {} } };
		if (captain !== 'ines') state.quest = { ...state.quest, id: 'own' }; // the story engine leads these three; 'done' opens the second chapter
	}
	for (const port of firstPorts(state)) note(state, port); // the merchants' letter that every captain carries on the first day
	return state;
}

const whole = (x, low, high) => (Number.isFinite(x) ? Math.min(high, Math.max(low, Math.round(x))) : low);
/** @param {string | null} text @returns {object | null} null when the save cannot be used */
export function load(text) {
	try {
		let s = JSON.parse(text ?? 'null');
		if (s?.v === STORED_VERSION) s = { ...unpack(s), v: Object.hasOwn(s, 'captain') ? CAPTAIN_VERSION : VERSION };
		if (!s || ![1, VERSION, CAPTAIN_VERSION].includes(s.v) || (s.v === CAPTAIN_VERSION) !== Object.hasOwn(CAPTAINS, s.captain ?? '') || !PORT_IDS.includes(s.at) || !Number.isFinite(s.seed) || !Number.isFinite(s.day)) return null;
		if (!Object.hasOwn(QUESTS, s.quest?.id) && s.quest?.id !== 'done' && !(s.captain && s.captain !== 'ines' && s.quest?.id === 'own')) return null;
		const fresh = newGame(s.seed, s.captain ?? null), state = { ...fresh, ...s, v: fresh.v, day: whole(s.day, 0, 1e6), coins: whole(s.coins, 0, 1e9) };
		for (const k of ['met', 'fought', 'foughtFleet', 'foughtEast', 'intro', 'endSeen']) state[k] = !!s[k];
		for (const k of ['won', 'trips']) state[k] = whole(s[k], 0, 1e6);
		if (state.gone !== undefined) { state.gone = (Array.isArray(s.gone) ? s.gone : []).filter(n => PIRATES.names.includes(n)).slice(-PIRATES.gone); if (!state.gone.length) delete state.gone; }
		if (state.losses !== undefined) { state.losses = whole(s.losses, 0, 999); if (!state.losses) delete state.losses; }
		if (state.deeds !== undefined) { state.deeds = readDeeds(s.deeds); if (!state.deeds) delete state.deeds; }
		state.profit = whole(s.profit, -1e9, 1e9);
		const q = s.quest;
		state.quest = { id: q.id, stage: q.stage, sold: whole(q.sold, 0, 999), tries: whole(q.tries, 0, 999), alone: !!q.alone, stopped: q.stopped ?? (q.id === 'letters' && state.met) };
		state.course = PORT_IDS.includes(s.course) ? s.course : null;
		if (!['offer', 'active', 'report', 'done'].includes(state.quest.stage)) state.quest.stage = 'offer';
		delete state.ship; // version 1
		state.ships = readShips(s.v === 1 ? [{ ...s.ship, id: 's1', type: 'caravel', name: null }] : s.ships);
		readPlaces(state, s);
		if (state.quest.id === 'letters' && state.quest.stage === 'active' && state.at === QUESTS.letters.to) state.quest.stage = 'report'; // the letter is where it should be
		if (state.captain) { state.asia = state.licence && Array.isArray(s.asia) ? PORTS_BY[4].filter(p => s.asia.includes(p)) : []; state.water = state.asia.length > 0 && s.water === true; state.waited = whole(s.waited, 0, 1e4); state.folk = readFolk(s.folk, state.captain); }
		if (regionOf(state.at) !== 'europe' && !openPorts(state).includes(state.at)) return null;
		state.cargo = {};
		for (const g of GOOD_IDS) { const n = whole(s.cargo?.[g]?.n, 0, 999); if (n) state.cargo[g] = { n, paid: whole(s.cargo[g].paid, 0, 1e9) }; }
		state.push = {};
		for (const p of PORT_IDS) for (const g of GOOD_IDS) { const x = s.push?.[p]?.[g]; if (Number.isFinite(x?.units) && Number.isFinite(x?.day)) (state.push[p] ??= {})[g] = { units: x.units, day: x.day }; }
		state.news = (Array.isArray(s.news) ? s.news : []).filter(e => PORT_IDS.includes(e?.port) && Object.hasOwn(GOODS, e.good) && Number.isFinite(e.start) && Number.isFinite(e.end));
		state.seen = {};
		const open = openPorts(state), noted = notedGoods(state);
		for (const p of PORT_IDS) { const x = s.seen?.[p]; state.seen[p] = Number.isFinite(x?.day) && noted.every(g => Number.isFinite(x.pays?.[g]) && Number.isFinite(x.asks?.[g])) ? x : widened(state, p, x) ?? fresh.seen[p]; if (!state.seen[p]) { if (open.includes(p)) note(state, p); else delete state.seen[p]; } else if (state.seen[p].told) state.seen[p].told = Object.fromEntries(Object.entries(state.seen[p].told).filter(([g, d]) => Object.hasOwn(GOODS, g) && Number.isFinite(d) && d >= 0 && d <= state.day)); }
		const e = s.ended, done = state.quest.id === 'done';
		state.ended = done ? { day: whole(e?.day ?? state.day, 0, 1e6), coins: whole(e?.coins ?? state.coins, 0, 1e9), won: whole(e?.won ?? state.won, 0, 1e6), trips: whole(e?.trips ?? state.trips, 0, 1e6), profit: whole(e?.profit ?? state.profit, -1e9, 1e9) } : null;
		state.sea = s.sea ? readSea(state, s.sea) : null;
		return state;
	} catch { return null; }
}
/** A note from a version with fewer goods keeps its day; what is missing is filled with the prices of that day. */
function widened(state, port, old) {
	if (!Number.isFinite(old?.day) || old.day < 0 || old.day > state.day || !old.pays) return null;
	const then = { ...state, day: Math.round(old.day), push: {}, seen: {} };
	note(then, port);
	for (const k of ['pays', 'asks']) for (const g of GOOD_IDS) if (Number.isFinite(old[k]?.[g])) then.seen[port][k][g] = old[k][g];
	return then.seen[port];
}
function readShips(raw) {
	const ships = [];
	for (const x of (Array.isArray(raw) ? raw : []).slice(0, FLEET.most)) {
		if (!Object.hasOwn(TYPES, x?.type ?? '')) continue;
		const id = /^s\d{1,6}$/.test(x.id) && !ships.some(s => s.id === x.id) ? x.id : `s${1 + Math.max(0, ...ships.map(s => Number(s.id.slice(1))))}`, ship = newShip(id, x.type, typeof x.name === 'string' && x.name.trim() ? x.name.replace(/[<>&"]/g, '').slice(0, SHIP_NAME_MOST) : null);
		for (const k of Object.keys(UPGRADES)) ship.up[k] = whole(x.up?.[k], 0, UPGRADES[k].cost.length);
		ship.hull = whole(x.hull, 1, hullMax(ship)); ship.sails = whole(x.sails, 0, FLEET.sails);
		if (!ship.name) { ship.spare = whole(x.spare, 0, 4); if (!ship.spare) delete ship.spare; if (ships.some(o => !o.name && nameKey(o) === nameKey(ship))) nameFree(ship, ships); } // older saves had two ships of one name
		ships.push(ship);
	}
	return ships.length ? ships : [{ ...newShip('s1', 'caravel'), hull: 1, sails: 0 }];
}
const goodsFrom = (raw, most) => { const out = {}; for (const g of GOOD_IDS) { const n = whole(raw?.[g]?.n, 0, most); if (n) out[g] = { n, paid: whole(raw[g].paid, 0, 1e9) }; } return out; };
const isJob = j => j && ['deliver', 'passenger', 'letter', 'bounty'].includes(j.kind) && typeof j.id === 'string' && PORT_IDS.includes(j.from) && PORT_IDS.includes(j.to) && [j.pay, j.last, j.until].every(Number.isFinite)
	&& (j.kind !== 'deliver' || (Object.hasOwn(GOODS, j.good) && Number.isInteger(j.n) && j.n > 0)) && (j.kind !== 'bounty' || Object.hasOwn(ROGUES, j.who));
/** The fields of chapter 2. What cannot be true is dropped; the rest of the save stays usable. */
function readPlaces(state, s) {
	const done = state.quest.id === 'done', list = x => (Array.isArray(x) ? x : []), ports = f => Object.fromEntries(PORT_IDS.map(p => [p, f(p)]).filter(([, x]) => x));
	state.licence = done && s.licence === true;
	state.saga = readSaga(s.saga);
	state.story2 = done && (s.story2 || !state.saga) ? readTale('estrela', s.story2) : null;
	state.officers = [...new Set(list(s.officers))].filter(id => Object.hasOwn(OFFICERS, id)).slice(0, OFFICERS_MOST);
	state.standing = ports(p => whole(s.standing?.[p], 0, STANDING.most));
	state.stores = ports(p => { const size = whole(s.stores?.[p]?.size, 0, STORE.cost.length); return size && { size, goods: goodsFrom(s.stores[p].goods, STORE.room[size]) }; });
	const l = s.loan;
	state.loan = l && [l.sum, l.fee, l.raise, l.day, l.due, l.owed].every(Number.isFinite) && l.owed > 0 ? { sum: whole(l.sum, 0, LOAN.most), fee: whole(l.fee, 0, 1e6), raise: whole(l.raise, 0, 1e6), day: whole(l.day, 0, 1e6), due: whole(l.due, 0, 1e6), owed: whole(l.owed, 1, 1e6), late: !!l.late } : null;
	state.jobs = list(s.jobs).filter(isJob).slice(0, JOBS.taken);
	state.boards = ports(p => { const b = s.boards?.[p]; return Number.isInteger(b?.serial) && Array.isArray(b.slots) && { serial: b.serial, slots: b.slots.slice(0, JOBS.offers).filter(x => (x?.job ? isJob(x.job) : Number.isFinite(x?.empty))) }; });
	state.beaten = [...new Set(list(s.beaten))].filter(id => Object.hasOwn(ROGUES, id));
	state.heard = ports(p => { const h = s.heard?.[p]; return Number.isInteger(h?.turn) && Array.isArray(h.list) && h.list.every(x => typeof x?.key === 'string') && { turn: h.turn, list: h.list, paid: !!h.paid }; });
}
/** The text for the storage. @param {object} state @returns {string} */
export const store = state => JSON.stringify({ ...pack(state), v: STORED_VERSION });
