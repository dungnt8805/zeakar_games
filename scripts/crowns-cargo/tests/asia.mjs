// What the third world is worth: whole rounds over two or three seas, with crews, repairs, pirates, water and Lin's share. node scripts/crowns-cargo/tests/asia.mjs [seeds]
import { ASIA, BAY } from '../../../public/playable/crowns-cargo/data/asia.js';
import { AMERICAS, GOOD_IDS, regionOf } from '../../../public/playable/crowns-cargo/data/world.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';
import { buy, canBuy, forecastSteps, note, owned, sell, steps, used } from '../../../public/playable/crowns-cargo/sys/market.js';
import { odds, playBattle } from '../../../public/playable/crowns-cargo/sys/odds.js';
import { voyageDays } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { flag, hold, hullMax, repair } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { battleSetup, castOff, decide, harbour, land, meet } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { trader } from './economy.mjs';

export const sheet = { met: 0, won: 0, lost: 0, loot: 0, wages: 0 };
/** One voyage with everything that can happen. */
export function cross(s, to) {
	if (s.ships.some(x => x.hull < hullMax(x) * 0.8) || flag(s).sails < 70) repair(s);
	if (s.at === BAY) { const w = act.waterPlan(s), d = w?.deals.find(x => x.can); if (d && w.saves(voyageDays(s, to)) > 0) act.buyWater(s, d.good); }
	const v = castOff(s, to), m = v.meeting;
	if (!m) { const l = land(s, v); sheet.wages += l.cost; return; }
	meet(s, v); sheet.met++;
	const fight = () => { decide(s, 'fight'); const c = s.coins, r = playBattle(battleSetup(s, m)); decide(s, 'end', r); if (r.outcome !== 'retreated') sheet[r.outcome]++; sheet.loot += s.coins - c; };
	if (odds(battleSetup(s, m), 16) >= 0.6) fight(); else if (decide(s, m.flee > 0.6 ? 'flee' : 'pay')) { if (s.sea.stage === 'caught') fight(); } else fight();
	const l = harbour(s); sheet.wages += l.cost; s.at = to; // towed elsewhere: we get there all the same, the days are near enough
}
const tail = a => a.reduce((x, y) => x + y, 0);
/** Trade in one port of a round: every unit goes to the port still ahead where it should bring most. room = share of the hold to fill here, when more ports of this side follow. */
function deal(s, ahead, room) {
	const days = []; let at = s.at, day = s.day;
	for (const p of ahead) { day += voyageDays(s, p, at); days.push(day); at = p; }
	const best = (g, n) => { let top = null; ahead.forEach((p, i) => { const f = forecastSteps(s, p, g, n, days[i]), sum = tail(f); if (!top || sum > top.sum) top = { f, sum }; }); return top?.f ?? []; };
	for (const g of Object.keys(s.cargo)) {
		const n = owned(s, g), here = steps(s, g, n, 'sell'), later = best(g, n).reverse(); // the first unit sold here is the last one sold later
		let k = 0; while (k < n && here[k] >= (later[k] ?? 0) * 0.98) k++;
		if (k) sell(s, g, k);
	}
	if (s.at === BAY && !act.waterPlan(s)?.deals.some(d => d.can)) for (const d of act.waterPlan(s)?.deals ?? []) if (!act.waterPlan(s).rest && canBuy(s, d.good, d.n, hold(s)).n === d.n) { buy(s, d.good, d.n, hold(s)); break; }
	const free = Math.round((hold(s) - used(s)) * room), rows = [];
	for (const g of GOOD_IDS) {
		const n = Math.min(free, 200), out = steps(s, g, n, 'buy'), back = best(g, n + owned(s, g)).slice(owned(s, g));
		for (let i = 0; i < n; i++) if (back[i] > out[i] * 1.03) rows.push({ g, cost: out[i], gain: back[i] - out[i] }); else break;
	}
	const pick = by => { const load = {}; let r = free, c = s.coins * 0.96, gain = 0; for (const x of [...rows].sort((a, b) => by(b) - by(a))) if (r > 0 && c >= x.cost) { r--; c -= x.cost; gain += x.gain; load[x.g] = (load[x.g] ?? 0) + 1; } return { gain, load }; };
	const a = pick(x => x.gain / x.cost), b = pick(x => x.gain), take = a.gain > b.gain ? a.load : b.load;
	for (const [g, n] of Object.entries(take)) { const can = canBuy(s, g, n, hold(s)).n; if (can) buy(s, g, can, hold(s)); }
}
/** Coins a day over `rounds` rounds of the same ports. */
export function round(seed, fleet, coins, ports, { rounds = 3, room = 0.5, captain = null } = {}) {
	const s = trader(seed, fleet, coins, ports[0]);
	if (captain) s.captain = captain;
	act.openAsia(s);
	for (const p of Object.keys(s.seen)) note(s, p);
	const from = s.day, goods = {};
	for (let r = 0; r < rounds; r++) for (let i = 0; i < ports.length; i++) {
		const ahead = [...ports.slice(i + 1), ...ports.slice(0, i + 1)].slice(0, ports.length - (r === rounds - 1 ? i : 0)), next = ahead[0];
		const more = regionOf(next) === regionOf(s.at);
		const had = Object.fromEntries(GOOD_IDS.map(g => [g, owned(s, g)]));
		deal(s, ahead, more ? room : 1);
		for (const g of GOOD_IDS) if (owned(s, g) > had[g]) goods[g] = (goods[g] ?? 0) + owned(s, g) - had[g];
		cross(s, next);
	}
	for (const g of Object.keys(s.cargo)) sell(s, g, owned(s, g));
	return { rate: (s.coins - coins) / (s.day - from), days: (s.day - from) / rounds, end: s.coins, goods, trips: ports.length };
}
const mid = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
export const ROUNDS = {
	'Europe - Americas': ['seville', 'cartagena', 'havana'], 'Europe - Americas, long': ['venice', 'seville', 'cartagena', 'havana'],
	'Europe - Goa': ['lisbon', BAY, 'goa', BAY], 'Europe - Goa, Malacca': ['seville', BAY, 'goa', 'malacca', BAY], 'Europe - all of Asia': ['seville', BAY, 'goa', 'malacca', 'macau', 'nagasaki', BAY],
	'Europe - Macau, Nagasaki': ['seville', BAY, 'macau', 'nagasaki', BAY],
	'Triangle to Goa': ['seville', 'cartagena', 'salvador', BAY, 'goa', BAY], 'Triangle to Macau, Nagasaki': ['seville', 'cartagena', 'salvador', BAY, 'macau', 'nagasaki', BAY], 'Triangle, all of Asia': ['seville', 'cartagena', 'salvador', BAY, 'goa', 'malacca', 'macau', 'nagasaki', BAY],
	'Americas - Asia': ['cartagena', 'salvador', BAY, 'goa', 'macau', BAY], 'Inside Asia': ['goa', 'malacca', 'macau', 'nagasaki', 'macau', 'malacca'],
};
if (process.argv[1]?.endsWith('asia.mjs')) {
	const n = Number(process.argv[2]) || 6;
	const only = process.argv[3], FLEETS = [['caravel', 'fluyt'], ['caravel', 'fluyt', 'brigantine'], ['caravel', 'fluyt', 'galleon'], ['fluyt', 'galleon', 'galleon', 'frigate']], PURSES = [2500, 6000, 15000];
	console.log(`coins a day, purse ${PURSES.join(' / ')}; days of a round, voyages in it`);
	for (const fleet of FLEETS.filter((_, i) => !only || only === String(i))) {
		console.log(`\n${fleet.join(' + ')}`);
		for (const [name, ports] of Object.entries(ROUNDS)) {
			for (const k in sheet) sheet[k] = 0;
			const cells = PURSES.map(c => [0.35, 0.7].map(room => { const all = Array.from({ length: n }, (_, i) => round(500 + i * 13, fleet, c, ports, { room })); return { rate: mid(all.map(x => x.rate)), all }; }).sort((a, b) => b.rate - a.rate)[0]);
			const last = cells[2].all, goods = {}; for (const x of last) for (const [g, k] of Object.entries(x.goods)) goods[g] = (goods[g] ?? 0) + k;
			console.log(`  ${name.padEnd(28)} ${cells.map(c => String(Math.round(c.rate)).padStart(4)).join(' /')}   ${Math.round(mid(last.map(x => x.days)))} days, ${ports.length} voyages; ${Object.entries(goods).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([g, k]) => `${g} ${Math.round(k / n / 3)}`).join(', ')}; lost ${sheet.lost} of ${sheet.met}`);
		}
	}
}
