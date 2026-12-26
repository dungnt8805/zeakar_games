// What the captain can do in the places of a port. Every action changes the state, or returns null or false and changes nothing.
// The rules themselves are in places.js and jobs.js; here they meet the state. Everything about the stories is in saga.js. Screens call these and then app.commit().
import { GOOD_IDS, PORTS_BY, PRICE } from '../data/world.js';
import { BAY, WATER } from '../data/asia.js';
import { ROGUES, TAVERN } from '../data/places.js';
import { eventsAhead, hearNews, hearPrice, note, owned, priceAt, quote, used } from './market.js';
import { hold, shipWorth } from './ship.js';
import { asia, atlanticPlan, atlantic, chapter2, dayCost, goodsOn, madeIn, openPorts, reach, usualDays } from './ports.js';
import { addStanding } from './days.js';
import { endJob } from './voyage.js';
import { roll } from '../core/rng.js';
import * as places from './places.js';
import * as jobs from './jobs.js';
import estrela from '../data/tale.estrela.js';

/** Tavern, warehouse, moneylender and the governors' boards open after chapter 1. */
export const placesOpen = chapter2;
export const points = (state, port = state.at) => state.standing[port] ?? 0;
export const cargoNow = state => Object.fromEntries(Object.entries(state.cargo).map(([g, c]) => [g, c.n]));
export const free = state => Math.max(0, hold(state) - used(state));
/** All that belongs to the captain, in coins, less what is owed. */
export const worth = state => {
	const goods = [state.cargo, ...Object.values(state.stores).map(s => s.goods)].flatMap(x => Object.values(x)).reduce((n, c) => n + c.paid, 0);
	return Math.max(0, state.coins + goods + state.ships.reduce((n, s) => n + shipWorth(s), 0) - (state.loan?.owed ?? 0));
};

// ---- the licence for the Atlantic
/** @returns {boolean} */
export function buyLicence(state) {
	const plan = atlanticPlan(state);
	if (!plan.can) return false;
	state.coins -= plan.cost; state.licence = true;
	for (const p of openPorts(state)) if (!state.seen[p]) note(state, p); // the harbour master hands over the letters from the other side
	note(state); hearNews(state);
	return true;
}

// ---- Asia
/**
 * The captain's story has opened ports of Asia. With the first ones every port sends a letter with today's prices of the new goods; what we knew before stays in the notebook.
 * @param {string[]} ports @returns {string[]} those that were not open before
 */
export function openAsia(state, ports = PORTS_BY[4]) {
	const fresh = atlantic(state) ? PORTS_BY[4].filter(p => ports.includes(p) && !state.asia?.includes(p)) : [], first = !asia(state);
	if (!fresh.length) return [];
	state.asia = [...(state.asia ?? []), ...fresh];
	for (const p of first ? openPorts(state) : fresh) {
		const old = state.seen[p];
		note(state, p);
		if (old && p !== state.at) for (const g of GOOD_IDS) if (Number.isFinite(old.pays[g])) for (const k of ['pays', 'asks']) state.seen[p][k][g] = old[k][g];
	}
	hearNews(state);
	return fresh;
}
/** Fresh water and meat at Table Bay: what each good would buy it for, and what it saves on a voyage of `days`. null = not here, or we have it; rest = she does not feel like selling today. */
export function waterPlan(state) {
	if (state.at !== BAY || state.water) return null;
	const day = dayCost(state), rest = roll(`${state.seed}|water|${Math.floor(state.day / 2)}`) < 1 / WATER.rest;
	const deals = Object.entries(WATER.price).map(([good, each]) => { const n = Math.max(1, Math.ceil(day * WATER.worth / each)); return { good, n, can: !rest && owned(state, good) >= n }; });
	return { rest, deals, saves: days => (days >= WATER.long ? Math.round(days * day * (1 - WATER.share)) : 0) };
}
export function buyWater(state, good) {
	const deal = waterPlan(state)?.deals.find(d => d.good === good && d.can);
	if (!deal) return null;
	const c = state.cargo[good], paid = Math.round(c.paid * deal.n / c.n);
	c.n -= deal.n; c.paid -= paid; state.profit -= paid;
	if (!c.n) delete state.cargo[good];
	state.water = true;
	return { good, n: deal.n, paid };
}

// ---- the governor's board
const doneBeats = state => { const ids = Object.keys(estrela.beats), at = ids.indexOf(state.story2?.id); return at < 0 ? ids : ids.slice(0, at); };
/** The offers on the board of this port today. Fills empty places, never changes an offer that stands. @returns {object[]} */
export function offers(state) {
	const port = state.at, ports = reach(state);
	const board = jobs.refresh(state.boards[port] ?? jobs.newBoard(), {
		seed: state.seed, port, day: state.day, ports, days: usualDays(state), makes: madeIn(port).filter(g => goodsOn(state).includes(g)), price: (p, g) => PRICE[p][g], hold: hold(state),
		level: places.levelOf(points(state)), taken: state.jobs, bounties: atlantic(state) ? jobs.openBounties(state.beaten, doneBeats(state), state.jobs) : [],
	});
	state.boards[port] = board;
	return jobs.offersOn(board);
}
/** What the goods still missing for a job cost here today; Infinity when the hold is too small for them. */
export function missing(state, job) {
	if (job.kind !== 'deliver') return 0;
	const n = Math.max(0, job.n - owned(state, job.good));
	return n ? quote(state, job.good, n, 'buy') : 0;
}
const jobHere = (state, job) => ({ at: state.at, day: state.day, taken: state.jobs, days: usualDays(state), hold: hold(state), coins: state.coins, cost: job ? missing(state, job) : 0 });
export const jobWarnings = (state, job) => jobs.warnings(job, jobHere(state, job));
/** @param {boolean} [sure] the captain has read that it cannot be kept @returns {boolean} */
export function acceptJob(state, id, sure = false) {
	const job = offers(state).find(j => j.id === id), done = job && jobs.takeJob(state.boards[state.at], id, jobHere(state, job), sure);
	if (!done) return false;
	state.boards[state.at] = done.board; state.jobs = done.taken;
	return true;
}
/** Jobs whose goods can be handed over here and now. */
export const readyJobs = state => jobs.ready(state.jobs, { at: state.at, day: state.day, cargo: cargoNow(state) });
/** @returns {{job: object, pay: number} | null} */
export const closeJob = (state, id) => endJob(state, id);
/** All jobs taken: can they still be kept, and in which order? */
export const jobPlan = state => jobs.schedule({ at: state.at, day: state.day, jobs: state.jobs, days: usualDays(state) });

// ---- tavern
export const hands = state => places.forHire(state.at, state.officers);
export function hireOfficer(state, id) { const now = places.hire(id, state.at, state.officers); if (now === state.officers) return false; state.officers = now; return true; }
export function dismissOfficer(state, id) { if (!state.officers.includes(id)) return false; state.officers = places.dismiss(id, state.officers); return true; }
/** What people say here today. The list stays the same until the talk changes. @returns {{list: object[], more: number, cost: number}} more = stories that a round would still bring */
export function talk(state) {
	const port = state.at, turn = places.tavernTurn(state.day);
	if (state.heard[port]?.turn !== turn) {
		const goods = goodsOn(state), open = openPorts(state), rows = f => Object.fromEntries(open.map(p => [p, Object.fromEntries(goods.map(g => [g, f(p, g)]))]));
		const list = places.rumours({ seed: state.seed, port, day: state.day, events: eventsAhead(state, TAVERN.ahead), known: state.news.map(e => e.id), prices: rows((p, g) => priceAt(state, p, g, 'sell')), usual: rows((p, g) => PRICE[p][g]), beaten: atlantic(state) ? state.beaten : Object.keys(ROGUES) });
		state.heard[port] = { turn, list, paid: false };
	}
	const heard = state.heard[port], open = heard.paid ? heard.list : heard.list.slice(0, 1);
	for (const x of open) if (x.key === 'rumour.price' && x.vars.date === state.day && state.seen[x.vars.port]?.told?.[x.vars.good] !== state.day) hearPrice(state, x.vars.port, x.vars.good);
	for (const x of open) if (x.event && !state.news.some(e => e.id === x.event.id)) state.news.push(x.event); // from now on every forecast knows it
	return { list: open, more: heard.list.length - open.length, cost: TAVERN.round };
}
export function payRound(state) {
	if (!talk(state).more || state.coins < TAVERN.round) return false;
	state.coins -= TAVERN.round; state.heard[state.at].paid = true;
	talk(state);
	return true;
}

// ---- warehouse
export const storeHere = (state, port = state.at) => state.stores[port] ?? places.emptyStore();
export const storePlan = (state, port = state.at) => places.storePlan(storeHere(state, port), points(state, port));
export function enlargeStore(state) { const done = places.enlarge(storeHere(state), state.coins, points(state)); if (!done) return null; state.coins -= done.cost; state.stores[state.at] = done.store; return done.cost; }
export function putStore(state, good, n) { const done = places.putIn(storeHere(state), state.cargo, good, n); if (!done) return false; state.stores[state.at] = done.store; state.cargo = done.cargo; return true; }
export function takeStore(state, good, n) { const done = places.takeOut(storeHere(state), state.cargo, good, n, free(state)); if (!done) return false; state.stores[state.at] = done.store; state.cargo = done.cargo; return true; }

// ---- moneylender
export const loans = state => places.loanOffers(worth(state), state.day, state.loan);
export function takeLoan(state, sum, term) {
	const offer = loans(state).find(o => o.sum === sum && o.term === term);
	if (!offer) return false;
	state.loan = places.borrow(offer, state.day); state.coins += offer.sum;
	return true;
}
/** @returns {number} coins paid back */
export function payLoan(state, amount = state.coins) { const done = places.repayLoan(state.loan, state.coins, amount); state.loan = done.loan; state.coins -= done.paid; return done.paid; }

// ---- the stories (sys/saga.js)
export { acceptStory, cardHere, chooseStory, payStory, readCard, reportStory, storyHere, storyStop } from './saga.js';
