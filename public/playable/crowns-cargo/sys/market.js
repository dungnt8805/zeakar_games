// Prices. Pure rules: a price comes from the port, the good, the day, the seed, events, and what the player has traded.
import { EVENT, FAIR, GOODS, GOOD_IDS, homeOf, MARKET, PORTS_BY, PRICE, regionOf } from '../data/world.js';
import { BAY, BAY_PUSH } from '../data/asia.js';
import { captainOf, foresees, termsFor, throughLin } from './captains.js';
import { between, roll, stream } from '../core/rng.js';
import { noteSale } from './deeds.js';
import { asia, atlantic, goodsOn, notedGoods, openPorts, reach } from './ports.js';

const knot = (seed, port, good, i) => roll(`${seed}|drift|${port}|${good}|${i}`) * 2 - 1;
/** Slow wandering in [-1, 1]. */
export function wander(seed, port, good, day) {
	const at = day / MARKET.knot, i = Math.floor(at), f = at - i, s = f * f * (3 - 2 * f);
	return knot(seed, port, good, i) * (1 - s) + knot(seed, port, good, i + 1) * s;
}

const ROWS = { event: 'europe', far: 'americas', asia: 'asia' };
/** The event of one port in one stretch of days, or null. row = goods of Europe, America (far) or Asia: each has events of its own. Shortages hit what a port must bring in, plenty hits what it makes. */
export function eventIn(seed, port, slot, row = 'event') {
	if (slot < 0) return null;
	const r = stream(`${seed}|${row}|${port}|${slot}`);
	if (r() >= (row === 'event' ? EVENT.chance : EVENT.farChance)) return null;
	const up = r() < 0.6, pool = GOOD_IDS.filter(g => homeOf(g) === ROWS[row]), goods = pool.filter(g => (GOODS[g].maker === port) !== up), from = goods.length ? goods : pool;
	const start = EVENT.first + slot * EVENT.slot + Math.floor(r() * EVENT.startWithin);
	return { id: `${port}.${slot}${row === 'event' ? '' : `.${row}`}`, port, good: from[Math.floor(r() * from.length)], up, start, end: start + between(r(), EVENT.length) };
}
/** The fair number k: one port, one good from America and one from Asia. Shaped like events, with fair: true. */
export function fairIn(seed, k) {
	if (k < 0) return [];
	const r = stream(`${seed}|fair|${k}`), all = [...PORTS_BY[1], ...PORTS_BY[2]], port = all[Math.floor(r() * all.length)], start = FAIR.first + k * FAIR.every + Math.floor(r() * FAIR.within);
	return ['americas', 'asia'].map(home => { const goods = GOOD_IDS.filter(g => homeOf(g) === home); return { id: `fair.${k}.${home}`, port, good: goods[Math.floor(r() * goods.length)], up: true, fair: true, start, end: start + FAIR.length }; });
}
const fairsBy = (seed, day) => { const k = Math.floor((day - FAIR.first) / FAIR.every); return [k - 1, k].flatMap(x => fairIn(seed, x)); };
/** Events of a port that run on this day. */
export function eventsOn(seed, port, day) {
	const slot = Math.floor((day - EVENT.first) / EVENT.slot);
	const usual = [slot - 1, slot].flatMap(s => [eventIn(seed, port, s), eventIn(seed, port, s, 'far'), eventIn(seed, port, s, 'asia')]).filter(e => e && day >= e.start && day <= e.end), fairs = fairsBy(seed, day).filter(e => e.port === port && day >= e.start && day <= e.end);
	return fairs.length ? [...usual.filter(e => !fairs.some(f => f.good === e.good)), ...fairs] : usual;
}
/** Events of the open ports that run today or begin within `ahead` days: what people can talk about in a tavern. */
export function eventsAhead(state, ahead) {
	const first = Math.floor((state.day - EVENT.first) / EVENT.slot) - 1, last = Math.floor((state.day + ahead - EVENT.first) / EVENT.slot);
	return openPorts(state).flatMap(port => Array.from({ length: last - first + 1 }, (_, i) => first + i).flatMap(s => [eventIn(state.seed, port, s), ...(atlantic(state) ? [eventIn(state.seed, port, s, 'far')] : []), ...(asia(state) ? [eventIn(state.seed, port, s, 'asia')] : [])])).filter(e => e && e.end >= state.day && e.start <= state.day + ahead);
}
const eventFactor = (events, good) => events.reduce((f, e) => (e.good === good ? f * (e.up ? EVENT.up : EVENT.down) : f), 1);

/** What is left of the player's own push on a price: units bought minus units sold, fading with time. */
export function pushOn(state, port, good, day) {
	const p = state.push[port]?.[good];
	return p && day >= p.day ? p.units * Math.exp((p.day - day) / MARKET.recover) : 0;
}

/** How far one unit moves the price here. A port takes goods from the other side of the ocean in great amounts, and parts with few of them. */
const perUnit = (port, good, units) => GOODS[good].push * (port === BAY ? BAY_PUSH : regionOf(port) === homeOf(good) ? 1 : units < 0 ? MARKET.across.sold : MARKET.across.bought);
/** @param {number} base price before the player's push @param {number} [off] what this captain pays of a price: nobody gets more for a unit than she would pay for it */
function unit(base, port, good, units, side, off = 1) {
	const at = base * Math.exp(perUnit(port, good, units) * units), buy = Math.max(2, Math.round(at * (1 + MARKET.spread)));
	return side === 'buy' ? buy : Math.max(1, Math.min(buy - 1, Math.round(at * (1 - MARKET.spread)), off < 1 ? Math.floor(buy * off) : Infinity));
}
/** Prices of one port on one day before the player's push. Kept for the last few days asked for: the same question comes many times. */
const days = new Map();
function table(seed, port, day) {
	const key = `${seed}|${day}|${port}`;
	let made = days.get(key);
	if (!made) {
		const events = eventsOn(seed, port, day);
		made = {};
		for (const g of GOOD_IDS) made[g] = PRICE[port][g] * (1 + MARKET.drift * wander(seed, port, g, day)) * eventFactor(events, g);
		if (days.size > 400) days.clear();
		days.set(key, made);
	}
	return made;
}
const baseOn = (state, port, good, day) => table(state.seed, port, day)[good];

/** Price of one unit today, or on another day. @param {'buy' | 'sell'} side buy = what we pay */
export function priceAt(state, port, good, side = 'buy', day = state.day) {
	return terms(state, port, side, [unit(baseOn(state, port, good, day), port, good, pushOn(state, port, good, day) - (side === 'sell' ? 1 : 0), side, captainOf(state).buy)])[0];
}
/**
 * The same prices on the terms of this captain: Annika pays less for a whole purchase, Lin Shouyi keeps his share of a whole sale.
 * Coins are whole: what is left of one is never in the captain's favour, so many small trades bring nothing, and buying and selling at once cannot pay.
 */
function terms(state, port, side, list) {
	const f = termsFor(state, port, side);
	if (f === 1) return list;
	let all = 0, before = 0;
	return list.map(x => { all += x; const now = side === 'buy' ? Math.ceil(all * f - 1e-9) : Math.floor(all * f + 1e-9), one = now - before; before = now; return one; });
}
/** Prices of n units one after the other: each one moves the price against us. */
const ladder = (base, port, good, push, n, side, off) => Array.from({ length: Math.max(0, n) }, (_, i) => unit(base, port, good, side === 'buy' ? push + i : push - i - 1, side, off));
const add = list => list.reduce((sum, x) => sum + x, 0);
/** What the next n units cost or bring here, one by one. */
export const steps = (state, good, n, side) => terms(state, state.at, side, ladder(baseOn(state, state.at, good, state.day), state.at, good, pushOn(state, state.at, good, state.day), n, side, captainOf(state).buy));
/** What Lin Shouyi keeps of a sale of n units here; 0 where nobody stands between. */
export const linPart = (state, good, n) => (throughLin(state) ? add(ladder(baseOn(state, state.at, good, state.day), state.at, good, pushOn(state, state.at, good, state.day), n, 'sell')) - quote(state, good, n, 'sell') : 0);
export const quote = (state, good, n, side) => add(steps(state, good, n, side));
/** Has the shortage or the plenty begun by this day? News from a tavern may come before it. */
export const running = (event, day) => day >= event.start && day <= event.end;

/** What the town itself made of the price here, from seven days ago until today. Our own trade is left out: it would look like news of the market. */
export const history = (state, good) => [7, 6, 5, 4, 3, 2, 1, 0].map(back => priceAt({ ...state, push: {} }, state.at, good, 'buy', state.day - back));
/** How many coins our own trade has moved the price here. */
export const ourMove = (state, good) => priceAt(state, state.at, good) - priceAt({ ...state, push: {} }, state.at, good);

export const used = state => Object.values(state.cargo).reduce((sum, c) => sum + c.n, 0);
export const owned = (state, good) => state.cargo[good]?.n ?? 0;
/** Average coins paid for a unit aboard. */
export const paidEach = (state, good) => (owned(state, good) ? state.cargo[good].paid / state.cargo[good].n : 0);

/** How many units can be bought now, at most `want`, and what stops us. */
export function canBuy(state, good, want, hold) {
	const room = hold - used(state), base = baseOn(state, state.at, good, state.day), push = pushOn(state, state.at, good, state.day), f = termsFor(state, state.at, 'buy');
	let n = 0, cost = 0, plain = 0;
	while (n < want && n < room) {
		plain += unit(base, state.at, good, push + n, 'buy');
		const next = f === 1 ? plain - cost : Math.ceil(plain * f - 1e-9) - cost;
		if (cost + next > state.coins) break;
		cost += next; n++;
	}
	return { n, cost, stop: n ? null : room < 1 ? 'room' : 'coins' };
}

function move(state, good, units) {
	const now = pushOn(state, state.at, good, state.day);
	(state.push[state.at] ??= {})[good] = { units: now + units, day: state.day };
}
/** @returns {{n: number, cost: number} | null} null when it cannot be done */
export function buy(state, good, n, hold) {
	const able = canBuy(state, good, n, hold);
	if (n < 1 || able.n < n) return null;
	state.coins -= able.cost;
	const c = state.cargo[good] ??= { n: 0, paid: 0 };
	c.n += n; c.paid += able.cost;
	move(state, good, n);
	note(state);
	return { n, cost: able.cost };
}
/** @returns {{n: number, got: number, paid: number, profit: number} | null} */
export function sell(state, good, n) {
	const c = state.cargo[good];
	if (!c || n < 1 || c.n < n) return null;
	const got = quote(state, good, n, 'sell'), paid = Math.round(c.paid * n / c.n);
	state.coins += got; c.n -= n; c.paid -= paid;
	if (!c.n) delete state.cargo[good];
	move(state, good, -n);
	note(state);
	if (state.deeds) noteSale(state, good, n, got);
	return { n, got, paid, profit: got - paid };
}

/** Writes today's prices of a port into the captain's notebook. pays = what they give us, asks = what they want. */
export function note(state, port = state.at) {
	const row = { day: state.day, pays: {}, asks: {} };
	for (const g of notedGoods(state)) { row.pays[g] = priceAt(state, port, g, 'sell'); row.asks[g] = priceAt(state, port, g, 'buy'); }
	state.seen[port] = row;
	if (port === state.at && foresees(state)) for (const p of reach(state)) if (p !== port) note(state, p); // he knows today's prices in every port that he can sail to
}

/** Events a captain hears of in port today: here at once, from elsewhere after a few days, and only while they still last. */
export function hearNews(state) {
	const fresh = [];
	const goods = goodsOn(state);
	for (const port of openPorts(state)) for (const e of eventsOn(state.seed, port, state.day)) {
		if (!goods.includes(e.good)) continue;
		if (port !== state.at && state.day < e.start + EVENT.newsDelay) continue;
		if (!state.news.some(n => n.id === e.id)) { state.news.push(e); fresh.push(e); }
	}
	if (atlantic(state)) for (const e of fairsBy(state.seed, state.day + FAIR.ahead)) if (goods.includes(e.good) && e.end >= state.day && e.start <= state.day + FAIR.ahead && !state.news.some(n => n.id === e.id)) { state.news.push(e); fresh.push(e); }
	state.news = state.news.filter(e => e.end >= state.day);
	return fresh;
}

/**
 * What we may expect a sale of n units to bring in another port on a later day, from what the captain knows:
 * the usual price there, the last price seen (it counts less the older it is), news, and our own trades fading.
 */
export function forecastSteps(state, port, good, n, day) {
	if (foresees(state) && reach(state).includes(port)) return terms(state, port, 'sell', ladder(baseOn(state, port, good, day), port, good, pushOn(state, port, good, day), n, 'sell', captainOf(state).buy));
	const seen = state.seen[port];
	const known = state.news.filter(e => e.port === port && day >= e.start && day <= e.end);
	const last = seen && Math.max(seen.day, seen.told?.[good] ?? 0); // a price that people told us in a tavern is as good as one we saw
	const lean = seen ? Math.max(0, 1 - (day - last) / (MARKET.knot * 1.6)) * wander(state.seed, port, good, last) : 0;
	return terms(state, port, 'sell', ladder(PRICE[port][good] * (1 + MARKET.drift * lean) * eventFactor(known, good), port, good, pushOn(state, port, good, day), n, 'sell', captainOf(state).buy));
}
/** We hear what a good brings in another port today. From now on every forecast counts with it. */
export function hearPrice(state, port, good) {
	if (!state.seen[port]) return;
	state.seen[port].told = { ...state.seen[port].told, [good]: state.day };
	for (const e of eventsOn(state.seed, port, state.day)) if (e.good === good && !state.news.some(n => n.id === e.id)) state.news.push(e); // the reason for the price
}
export const forecast = (state, port, good, n, day) => add(forecastSteps(state, port, good, n, day));
