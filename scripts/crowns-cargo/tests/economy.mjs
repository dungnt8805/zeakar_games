// What a sensible trader earns a day: every fleet, three regions, several purses. node scripts/crowns-cargo/tests/economy.mjs [seeds] [days]
import { AMERICAS, PORTS_BY } from '../../../public/playable/crowns-cargo/data/world.js';
import { TYPES } from '../../../public/playable/crowns-cargo/data/ship.js';
import { newGame } from '../../../public/playable/crowns-cargo/sys/game.js';
import { newTale } from '../../../public/playable/crowns-cargo/sys/saga.js';
import { buy, canBuy, forecastSteps, note, owned, sell, steps, used } from '../../../public/playable/crowns-cargo/sys/market.js';
import { flag, hold, hullMax, newShip, repair } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { dayCost, goodsOn, voyageDays } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { worth } from '../../../public/playable/crowns-cargo/sys/actions.js';
import { odds, playBattle } from '../../../public/playable/crowns-cargo/sys/odds.js';
import { battleSetup, castOff, decide, harbour, land, meet } from '../../../public/playable/crowns-cargo/sys/voyage.js';

const EUROPE = [...PORTS_BY[1], ...PORTS_BY[2]], sum = a => a.reduce((x, y) => x + y, 0);
export function trader(seed, ships, coins, at = 'lisbon') {
	const s = { ...newGame(seed), day: 45, coins, at, met: true, fought: true, foughtFleet: true, licence: true, story2: newTale('estrela'), ended: { day: 0, trips: 0, won: 0, profit: 0, coins: 0 }, quest: { id: 'done', stage: 'done', sold: 12, tries: 0, alone: true, stopped: true } };
	s.ships = ships.map((t, i) => newShip(`s${i + 1}`, t));
	for (const p of [...EUROPE, ...AMERICAS]) note(s, p);
	return s;
}
/** The best mixed cargo for one port, unit by unit. @returns {{gain: number, cost: number, load: Record<string, number>}} */
export function best(s, port) {
	const day = s.day + voyageDays(s, port), rows = [];
	let room = hold(s) - used(s), purse = s.coins * 0.97;
	for (const g of goodsOn(s)) {
		const n = Math.min(room, 140), out = steps(s, g, n, 'buy'), back = forecastSteps(s, port, g, n, day);
		for (let i = 0; i < n; i++) if (back[i] > out[i] * 1.02) rows.push({ g, cost: out[i], gain: back[i] - out[i] }); else break;
	}
	const pick = by => { const load = {}; let r = room, c = purse, gain = 0, cost = 0; for (const x of [...rows].sort((a, b) => by(b) - by(a))) if (r > 0 && c >= x.cost) { r--; c -= x.cost; gain += x.gain; cost += x.cost; load[x.g] = (load[x.g] ?? 0) + 1; } return { gain, cost, load }; };
	const a = pick(x => x.gain / x.cost), b = pick(x => x.gain);
	return a.gain > b.gain ? a : b;
}
/** A voyage with everything that can happen on it. Fights when the odds are good, otherwise slips away or pays. */
function cross(s, to) {
	if (s.ships.some(x => x.hull < hullMax(x) * 0.8) || flag(s).sails < 70) repair(s);
	const v = castOff(s, to), m = v.meeting;
	if (!m) return land(s, v);
	meet(s, v); tally.met++;
	const end = () => { decide(s, 'fight'); const c = s.coins; const r = playBattle(battleSetup(s, m)); decide(s, 'end', r); tally[r.outcome]++; tally.loot += s.coins - c; };
	if (odds(battleSetup(s, m), 16) >= 0.6) end(); else if (decide(s, m.flee > 0.6 ? 'flee' : 'pay')) { if (s.sea.stage === 'caught') end(); } else end();
	harbour(s); s.at = to; // towed elsewhere: we get there all the same, the days are near enough
}
export const tally = { met: 0, won: 0, lost: 0, retreated: 0, loot: 0 };
function sail(s, to, book) {
	const b = best(s, to), day = s.day, from = s.at;
	for (const [g, n] of Object.entries(b.load)) buy(s, g, n, hold(s));
	cross(s, to);
	let got = 0; for (const g of Object.keys(s.cargo)) got += sell(s, g, owned(s, g)).profit;
	const kind = AMERICAS.includes(from) ? (AMERICAS.includes(to) ? 'inside' : 'home') : AMERICAS.includes(to) ? 'out' : 'europe';
	const e = book[kind] ??= { n: 0, gain: 0, days: 0, cost: 0 }; e.n++; e.gain += got; e.days += s.day - day; e.cost += (s.day - day) * dayCost(s);
	(book.routes[[from, to].sort().join('-')] ??= []).push(got / (s.day - day));
}
const rate = (s, p) => (best(s, p).gain - voyageDays(s, p) * dayCost(s)) / voyageDays(s, p);
const bestOf = (s, list) => list.filter(p => p !== s.at).sort((a, b) => rate(s, b) - rate(s, a))[0];
/** plan: europe, inside (stays in the Americas), ocean (out, a stop or none, home, one stop in Europe) */
export function run(seed, ships, coins, plan, days = 300) {
	const s = trader(seed, ships, coins, plan === 'inside' ? 'havana' : 'lisbon'), book = { routes: {} }, first = s.day, start = s.coins;
	let leg = 0;
	while (s.day - first < days) {
		const over = AMERICAS.includes(s.at);
		if (plan === 'europe') sail(s, bestOf(s, EUROPE), book);
		else if (plan === 'inside') sail(s, bestOf(s, AMERICAS), book);
		else {
			// a short stop pays only while it earns more a day than the crossing does
			const there = bestOf(s, over ? EUROPE : AMERICAS), near = bestOf(s, over ? AMERICAS : EUROPE);
			if (leg < 1 && best(s, near).gain > 0) { leg++; sail(s, near, book); } else { leg = 0; sail(s, there, book); }
		}
	}
	return { day: (s.coins - start) / (s.day - first), book };
}
const E = [['seville'], ['london', 'lisbon'], ['venice', 'seville']], A = [['cartagena', 'havana'], ['cartagena', 'veracruz', 'havana'], ['salvador', 'cartagena']];
export const LOOPS = E.flatMap(e => A.map(a => [...e, ...a]));
/** A round over the ocean: sell in every port of one side, load in every port of the same side, cross. */
export function loop(seed, ships, coins, ports, days = 360) {
	const s = trader(seed, ships, coins, ports[0]), first = s.day, over = p => AMERICAS.includes(p), from = worth(s);
	let i = 0, atHome = worth(s) , atDay = s.day;
	while (s.day - first < days || i) {
		const side = ports.slice(i).filter(p => over(p) === over(s.at)), goal = ports[(i + side.length) % ports.length], rest = side.slice(1);
		for (const g of Object.keys(s.cargo)) { // the last port takes everything that comes from the other side
			const mine = goodsOn(s).includes(g) && ['tobacco', 'emeralds', 'cocoa', 'sugar'].includes(g) === over(s.at);
			if (mine) continue;
			const here = steps(s, g, owned(s, g), 'sell'), there = Math.max(0, ...rest.map(p => forecastSteps(s, p, g, 1, s.day + 8)[0]));
			let n = here.length;
			if (rest.length) { n = here.findIndex(x => x < there * 0.72); if (n < 0) n = here.length; }
			if (n) sell(s, g, n);
		}
		const room = hold(s), share = rest.length ? 1 - rest.length / side.length : 1;
		const b = best(s, goal); let left = Math.round((room - used(s)) * (rest.length ? Math.max(share, 0.55) : 1));
		for (const g of Object.keys(b.load).sort((x, y) => b.load[y] - b.load[x])) { const n = Math.min(left, b.load[g]); const can = canBuy(s, g, n, hold(s)).n; if (can) { buy(s, g, can, hold(s)); left -= can; } }
		i = (i + 1) % ports.length;
		cross(s, ports[i]);
		if (!i) { for (const g of Object.keys(s.cargo)) if (['tobacco', 'emeralds', 'cocoa', 'sugar'].includes(g)) sell(s, g, owned(s, g)); atHome = worth(s); atDay = s.day; }
	}
	return (atHome - from) / (atDay - first);
}
const T = Object.keys(TYPES), with_ = (...base) => T.map(t => [...base, t]);
export const FLEETS = [['caravel'], ...with_('caravel'), ...T.map(t => [t]).filter(([t]) => t !== 'caravel'), ...with_('caravel', 'fluyt'), ...with_('caravel', 'fluyt', 'galleon')];
const PURSES = [1000, 4000, 10000];
const mid = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
if (process.argv[1]?.endsWith('economy.mjs')) {
	const n = Number(process.argv[2]) || 12, days = Number(process.argv[3]) || 300;
	console.log('coins a day, with crews, repairs, pirates and prizes. Purse: 1000 / 4000 / 10000');
	for (const f of FLEETS.filter(f => !process.argv[4] || f.includes(process.argv[4]))) {
		Object.assign(tally, { met: 0, won: 0, lost: 0, retreated: 0, loot: 0 });
		const cells = ['europe', 'inside'].map(plan => (plan !== 'europe' && !f.some(t => TYPES[t].ocean) ? '-' : PURSES.map(c => Math.round(mid(Array.from({ length: n }, (_, i) => run(100 + i, f, c, plan, days).day)))).join('/')));
		const ocean = f.some(t => TYPES[t].ocean) ? PURSES.map(c => LOOPS.map(l => [l, Math.round(mid(Array.from({ length: Math.ceil(n / 2) }, (_, i) => loop(100 + i, f, c, l))))]).sort((a, b) => b[1] - a[1])) : null;
		console.log(`${f.map(t => t.slice(0, 5)).join('+').padEnd(24)} ${String(sum(f.map(t => TYPES[t].crew))).padStart(2)}/day hold ${String(sum(f.map(t => TYPES[t].hold))).padEnd(4)} Europe ${cells[0].padEnd(12)} Americas ${cells[1].padEnd(12)} Ocean ${ocean ? `${ocean.map(o => o[0][1]).join('/').padEnd(14)} ${ocean.at(-1).slice(0, 2).map(o => `${o[0].map(p => p.slice(0, 3)).join('-')} ${o[1]}`).join(', ')}` : '-'}  battles won ${tally.won}, lost ${tally.lost} of ${tally.met} meetings, loot ${Math.round(tally.loot / (tally.won || 1))}`);
	}
}
