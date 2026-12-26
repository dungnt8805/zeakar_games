// Which ports are open, how far they are, and the way over the chart. Pure rules.
import { AMERICAS, GOODS, GOOD_IDS, homeOf, LICENCE, PORTS_BY, regionOf, ROUTES, SEA } from '../data/world.js';
import { BAY, WATER } from '../data/asia.js';
import { captainOf } from './captains.js';
import { crewCost, seaworthy, speed } from './ship.js';
import { daysWith, wages } from './places.js';

export const inAmericas = port => AMERICAS.includes(port);
export const chapter2 = state => state.quest.id === 'done';
/** The Atlantic is open for good once chapter 1 is over and the licence is bought. Each crossing also needs one ocean-going ship. */
export const atlantic = state => chapter2(state) && state.licence;
/** Asia opens port by port, as the captain's story leads there (openAsia in sys/actions.js). From the first one on, every market knows the goods of Asia. */
export const asia = state => atlantic(state) && state.asia?.length > 0;
const EUROPE = [...PORTS_BY[1], ...PORTS_BY[2]];
/** The three ports a captain knows from the first day. */
export const firstPorts = state => { const { home, near } = captainOf(state); return home ? [home, ...near] : PORTS_BY[1]; };
/** @returns {string[]} ports whose market and news we know */
export const openPorts = state => {
	const first = firstPorts(state);
	return [...first, ...(chapter2(state) ? EUROPE.filter(p => !first.includes(p)) : []), ...(atlantic(state) ? PORTS_BY[3] : []), ...(asia(state) ? PORTS_BY[4].filter(p => state.asia.includes(p)) : [])];
};
/** Is there a voyage between two ports without a call at Table Bay? */
const direct = (a, b) => [a, b].every(p => regionOf(p) !== 'asia') || (regionOf(a) === 'asia' ? ['asia', 'bay'].includes(regionOf(b)) : regionOf(a) === 'bay');
/** Where a voyage to `to` stops on the way, or null. */
export const stopFor = (from, to) => (direct(from, to) ? null : BAY);
/** @returns {string[]} ports to which we could sail today, some of them with a call at Table Bay */
export const goals = state => openPorts(state).filter(p => p !== state.at && (regionOf(p) === regionOf(state.at) || seaworthy(state)));
/** @returns {string[]} ports to which we can sail today without a stop */
export const reach = state => goals(state).filter(p => direct(state.at, p));
/** Goods that are on the market. American goods come with the Atlantic; from then on every market sells every good. */
export const goodsOn = state => { const open = asia(state) ? null : atlantic(state) ? ['europe', 'americas'] : ['europe']; return open ? GOOD_IDS.filter(g => open.includes(homeOf(g))) : GOOD_IDS; };
/** Goods in a captain's notebook. Before Asia: all of Europe and America, as in every save. */
export const notedGoods = state => (asia(state) ? GOOD_IDS : GOOD_IDS.filter(g => !GOODS[g].asia));
export const madeIn = port => GOOD_IDS.filter(g => GOODS[g].maker === port);
/** The three things that open the Atlantic. can = the licence can be bought here and now. */
export function atlanticPlan(state) {
	const chapter = chapter2(state);
	return { chapter, licence: state.licence, ship: seaworthy(state), port: LICENCE.port, cost: LICENCE.cost, can: chapter && !state.licence && state.at === LICENCE.port && state.coins >= LICENCE.cost };
}

const far = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
const ways = new Map();
/** The shortest way over the chart from one port to another. */
function wayTo(from, to) {
	const key = `${from}-${to}`;
	if (!ways.has(key)) {
		const start = SEA.port[from], goal = SEA.port[to], cost = { [start]: 0 }, back = {}, open = new Set([start]);
		while (open.size) {
			const here = [...open].sort((a, b) => cost[a] - cost[b])[0];
			open.delete(here);
			if (here === goal) break;
			for (const link of SEA.links) {
				const [a, b] = link.split(' '), next = a === here ? b : b === here ? a : null;
				if (!next) continue;
				const n = cost[here] + far(SEA.at[here], SEA.at[next]);
				if (n < (cost[next] ?? Infinity)) { cost[next] = n; back[next] = here; open.add(next); }
			}
		}
		const path = [];
		for (let p = goal; p; p = back[p]) path.unshift(SEA.at[p]);
		ways.set(key, path);
	}
	return ways.get(key);
}
/** @returns {{days: number, risk: number, via: number[][]}} days at the pace of a caravel; with a call at Table Bay both parts together */
export function route(from, to) {
	const stop = stopFor(from, to);
	if (stop) { const a = route(from, stop), b = route(stop, to); return { days: a.days + b.days, risk: 1 - (1 - a.risk) * (1 - b.risk), via: [...a.via, ...b.via] }; }
	const there = ROUTES[`${from}-${to}`], back = ROUTES[`${to}-${from}`], r = there ?? back;
	return { ...r, via: r.via ? (there ? r.via : [...r.via].reverse()) : wayTo(from, to) };
}
/** Days of a voyage for this fleet, without the pilot: what jobs count with. */
export const usualDays = state => { const one = (from, to) => { const stop = stopFor(from, to); return stop ? one(from, stop) + one(stop, to) : Math.max(1, Math.round(route(from, to).days / speed(state))); }; return one; };
/** Days of a voyage as it will really be. */
export const voyageDays = (state, to, from = state.at) => { const stop = stopFor(from, to); return stop ? voyageDays(state, stop, from) + voyageDays(state, to, stop) : daysWith(usualDays(state)(from, to), state.officers); };
/** Coins a day at sea: the crews of all ships and the officers. */
export const dayCost = state => crewCost(state) + wages(state.officers);
/** What the crews cost on so many days at sea in one go. Fresh water from Table Bay makes one long voyage cheaper. */
export const wagesFor = (state, days) => Math.round(days * dayCost(state) * (state.water && days >= WATER.long ? WATER.share : 1));
/** The same for the whole way to a port, with the water that is aboard now. */
export const wayCost = (state, to) => { const stop = stopFor(state.at, to); return stop ? wagesFor(state, voyageDays(state, stop)) + voyageDays(state, to, stop) * dayCost(state) : wagesFor(state, voyageDays(state, to)); };
