// Tavern, warehouse, moneylender, standing. Pure rules: plain values in, new values out; nothing here knows the game's state.
import { FLEE_MOST, LOAN, OFFICERS, OFFICERS_MOST, ROGUES, STANDING, STORE, TAVERN } from '../data/places.js';
import { roll, stream } from '../core/rng.js';

// ---- officers. aboard = list of their ids

/** Who can be hired in this port today. */
export const forHire = (port, aboard) => Object.keys(OFFICERS).filter(id => OFFICERS[id].ports.includes(port) && !aboard.includes(id));
export const mayHire = (id, port, aboard) => aboard.length < OFFICERS_MOST && forHire(port, aboard).includes(id);
export const hire = (id, port, aboard) => (mayHire(id, port, aboard) ? [...aboard, id] : aboard);
export const dismiss = (id, aboard) => aboard.filter(x => x !== id);
/** Coins a day at sea for all of them. An empty purse pays nobody, and they stay. */
export const wages = aboard => aboard.reduce((sum, id) => sum + OFFICERS[id].wage, 0);

/** Factors for setup.effects of the battle. more = further factors, such as the bell of the Estrela. */
export function battleEffects(aboard, ...more) {
	const all = {};
	for (const part of [...aboard.map(id => OFFICERS[id].does.battle ?? {}), ...more]) for (const [key, x] of Object.entries(part)) all[key] = (all[key] ?? 1) * x;
	return all;
}
const does = (aboard, key) => aboard.map(id => OFFICERS[id].does[key]).find(x => x !== undefined);
/** The pilot saves one day of every ten. */
export const daysWith = (days, aboard) => { const each = does(aboard, 'days'); return each ? days - Math.floor(days / each) : days; };
export const fleeWith = (chance, aboard) => Math.max(chance, Math.min(FLEE_MOST, chance + (does(aboard, 'flee') ?? 0)));
/** What the purser gets on top of the pay of a job, when he is aboard on the day it is paid. */
export const jobExtra = (pay, aboard) => Math.round(pay * (does(aboard, 'jobs') ?? 0));

// ---- standing. points = kept jobs with one port, less the broken ones

export const levelOf = (points = 0) => STANDING.levels.filter(x => points >= x).length - 1;
export const standingAfter = (points = 0, change) => Math.min(STANDING.most, Math.max(0, points + change));
/** @returns {{level: number, discount: number, next: number | null}} next = kept jobs until the next level */
export const standing = (points = 0) => { const level = levelOf(points), next = STANDING.levels[level + 1]; return { level, discount: STANDING.discount[level], next: next === undefined ? null : next - points }; };
/** A price with the discount of this port, rounded up. Use it once, on the whole sum. */
export const reduced = (cost, points = 0) => Math.ceil(cost * (1 - STANDING.discount[levelOf(points)]) - 1e-9);

// ---- warehouse. store = {size, goods: {good: {n, paid}}}; cargo has the same form as goods

export const emptyStore = () => ({ size: 0, goods: {} });
const units = goods => Object.values(goods).reduce((sum, c) => sum + c.n, 0);
/** @returns {{size: number, room: number, used: number, free: number, next: {room: number, cost: number} | null}} */
export function storePlan(store, points = 0) {
	const room = STORE.room[store.size], used = units(store.goods), cost = STORE.cost[store.size];
	return { size: store.size, room, used, free: room - used, next: cost === undefined ? null : { room: STORE.room[store.size + 1], cost: reduced(cost, points) } };
}
/** @returns {{store: object, cost: number} | null} null when it is as large as it gets, or the coins are short */
export function enlarge(store, coins, points = 0) {
	const { next } = storePlan(store, points);
	return next && next.cost <= coins ? { store: { ...store, size: store.size + 1 }, cost: next.cost } : null;
}
/** Moves n units with their share of what was paid. Nothing is made and nothing is lost. */
function shift(from, to, good, n) {
	const c = from[good];
	if (!c || !Number.isInteger(n) || n < 1 || n > c.n) return null;
	const paid = n === c.n ? c.paid : Math.round(c.paid * n / c.n), a = { ...from, [good]: { n: c.n - n, paid: c.paid - paid } }, b = { ...to, [good]: { n: (to[good]?.n ?? 0) + n, paid: (to[good]?.paid ?? 0) + paid } };
	if (!a[good].n) delete a[good];
	return [a, b];
}
/** From the ship ashore. @returns {{store: object, cargo: object} | null} */
export function putIn(store, cargo, good, n) {
	const done = n <= storePlan(store).free ? shift(cargo, store.goods, good, n) : null;
	return done && { cargo: done[0], store: { ...store, goods: done[1] } };
}
/** From ashore into the ship. free = room in the hold. */
export function takeOut(store, cargo, good, n, free) {
	const done = n <= free ? shift(store.goods, cargo, good, n) : null;
	return done && { store: { ...store, goods: done[0] }, cargo: done[1] };
}

// ---- moneylender. loan = {sum, fee, day, due, owed, late} or null. One loan at a time; the houses write to each other, so it can be paid in every port.

const down = (x, step) => Math.floor(x / step) * step, up = (x, step) => Math.ceil(x / step - 1e-9) * step;
export const loanLimit = worth => Math.max(LOAN.least, Math.min(LOAN.most, down(worth * LOAN.share, LOAN.step)));
/** The full cost, before anything is signed. */
export function loanTerms(sum, term, day) {
	const { days, fee: share } = LOAN.terms.find(x => x.id === term), fee = up(sum * share, LOAN.feeStep), raise = up(fee * LOAN.raise, LOAN.feeStep);
	return { term, sum, fee, back: sum + fee, days, due: day + days, raise, lateBack: sum + fee + raise };
}
/** Every sum with every term. Empty while a loan is open. */
export function loanOffers(worth, day, loan = null) {
	if (loan) return [];
	const sums = [...new Set(LOAN.parts.map(p => Math.max(LOAN.step, down(loanLimit(worth) * p, LOAN.step))))];
	return sums.flatMap(sum => LOAN.terms.map(t => loanTerms(sum, t.id, day)));
}
export const borrow = (offer, day) => ({ sum: offer.sum, fee: offer.fee, raise: offer.raise, day, due: day + offer.days, owed: offer.back, late: false });
/** To be called whenever days have passed. The due day itself is still in time. The fee is raised once, whatever happens later. */
export const loanOn = (loan, day) => (loan && !loan.late && day > loan.due ? { ...loan, late: true, fee: loan.fee + loan.raise, owed: loan.owed + loan.raise } : loan);
/** Pays back all or a part, at any time and in any port. @returns {{loan: object | null, paid: number}} */
export function repayLoan(loan, coins, amount = coins) {
	const paid = loan ? Math.max(0, Math.min(loan.owed, coins, Math.floor(amount))) : 0;
	return { loan: loan && paid < loan.owed ? { ...loan, owed: loan.owed - paid } : null, paid };
}

// ---- rumours

export const tavernTurn = day => Math.floor(day / TAVERN.fresh);
/**
 * What people say in this tavern. Everything about prices and dates is true: it comes from the events of the world and from today's prices.
 * Keep the list with its tavernTurn() in the save and ask again only when the turn is another one: a visit then never finds other words, and a round is paid once.
 * @param {{seed: number, port: string, day: number, events: {id: string, port: string, good: string, up: boolean, start: number, end: number}[], known?: string[], prices: Record<string, Record<string, number>>, usual: Record<string, Record<string, number>>, beaten?: string[], tales?: boolean}} ctx
 * events: those that run now or begin soon; known = ids that the captain has heard of; prices = what one unit brings today, by port and good; usual = the middle prices; nobody praises a price that this port beats
 * @returns {{key: string, vars: object, event?: object}[]} first the best one. vars: port and good are ids, from and until are days
 */
export function rumours({ seed, port, day, events, known = [], prices, usual, beaten = [] }) {
	const turn = tavernTurn(day), r = stream(`${seed}|tavern|${port}|${turn}`), said = [];
	const news = events.filter(e => e.port !== port && !known.includes(e.id) && day <= e.end && e.start <= day + TAVERN.ahead).sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : 1));
	for (const e of news.slice(0, 2)) said.push({ key: `rumour.${e.start > day ? 'soon' : 'now'}.${e.up ? 'up' : 'down'}`, vars: { port: e.port, good: e.good, from: e.start, until: e.end }, event: e });
	const dear = Object.entries(prices).filter(([p]) => p !== port).flatMap(([p, row]) => Object.entries(row).map(([good, n]) => ({ port: p, good, n, over: n / usual[p][good] }))).filter(x => x.over >= 1.06 && x.n > (prices[port]?.[x.good] ?? 0)).sort((a, b) => b.over - a.over || (a.port + a.good < b.port + b.good ? -1 : 1))[0];
	if (dear && !news.slice(0, 2).some(e => e.port === dear.port && e.good === dear.good)) said.push({ key: 'rumour.price', vars: { port: dear.port, good: dear.good, n: dear.n, date: day } });
	const free = Object.keys(ROGUES).filter(id => !beaten.includes(id));
	if (free.length && r() < 0.6) said.push({ key: `rumour.${free[Math.floor(r() * free.length)]}.${1 + Math.floor(r() * 2)}`, vars: {} });
	said.push({ key: `rumour.tale.${1 + Math.floor(roll(`${seed}|tale|${port}|${turn}`) * TAVERN.tales)}`, vars: {} });
	return said.slice(0, 1 + TAVERN.more);
}
