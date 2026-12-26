// Boarding against sinking, and what jobs, a loan and a warehouse bring: the same seeds with and without. node scripts/crowns-cargo/tests/prizes.mjs [seeds]
import { newShip, hold, repairPlan } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { battleSetup, castOff, land, plan, settle } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { mightFor } from '../../../public/playable/crowns-cargo/sys/battle.js';
import { playBattle } from '../../../public/playable/crowns-cargo/sys/odds.js';
import { PIRATES, TYPES } from '../../../public/playable/crowns-cargo/data/ship.js';
import { PRICE } from '../../../public/playable/crowns-cargo/data/world.js';
import { buy, canBuy, owned, sell } from '../../../public/playable/crowns-cargo/sys/market.js';
import { reach, voyageDays } from '../../../public/playable/crowns-cargo/sys/ports.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';
import { best, trader } from './economy.mjs';

const N = Number(process.argv[2]) || 40, avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
console.log('Prize less repair, coins (won in %): boards whenever she can / only guns');
for (const fleet of [['caravel', 'fluyt'], ['brigantine', 'caravel'], ['galleon', 'fluyt', 'brigantine']]) for (const foe of ['sloop', 'brig', 'raider']) {
	const cell = style => {
		const got = [], won = [];
		for (let i = 0; i < N; i++) {
			const s = trader(i, fleet, 1000), v = castOff(s, 'seville'), en = [{ id: 'a', nameKey: 'foe.gull', sprite: foe, level: 2 }], fl = s.ships.map(x => ({ sprite: x.type, guns: TYPES[x.type].guns }));
			v.meeting = { kind: 'pirate', at: 0.5, seed: i * 31 + 7, options: ['fight'], enemies: en.map(e => ({ ...e, might: mightFor(fl, en, 1) })), flee: 0.5, pay: 50 };
			const r = playBattle(battleSetup(s, v.meeting), style); settle(s, v, r);
			won.push(r.outcome === 'won' ? 100 : 0);
			got.push(s.coins - 1000 + Object.entries(s.cargo).reduce((n, [g, c]) => n + c.n * PRICE.lisbon[g] * 0.9, 0) - repairPlan({ ...s, coins: 1e6 }).full);
		}
		return `${avg(got)} (${avg(won)}%)`;
	};
	console.log(`  ${fleet.join('+').padEnd(26)} against a ${foe.padEnd(7)} ${cell('steady').padEnd(13)} / ${cell('guns')}`);
}

const EU = ['lisbon', 'seville', 'london', 'amsterdam', 'venice'];
/** Trades in Europe for some months; use = what it does besides trading. */
function months(seed, coins, { jobs = false, loan = false, ships = ['caravel'], days = 200 } = {}) {
	const s = trader(seed, ships, coins); s.licence = false;
	const first = s.day, start = act.worth(s); let count = 0;
	while (s.day - first < days) {
		for (const g of Object.keys(s.cargo)) { const need = s.jobs.filter(j => j.kind === 'deliver' && j.good === g).reduce((n, j) => n + j.n, 0), n = owned(s, g) - need; if (n > 0) sell(s, g, n); }
		for (const j of act.readyJobs(s)) { act.closeJob(s, j.id); count++; }
		if (s.loan && s.coins > s.loan.owed * 1.6) act.payLoan(s);
		if (loan && !s.loan && !count) { const o = act.loans(s).filter(x => x.term === 'long').at(-1); if (o) { act.takeLoan(s, o.sum, 'long'); count++; } }
		if (jobs) for (const j of act.offers(s)) { const w = act.jobWarnings(s, j).map(x => x.key); if (!w.length && j.kind !== 'bounty' && (j.kind !== 'deliver' || (act.missing(s, j) < Math.min(j.pay * 0.9, s.coins * 0.6)))) act.acceptJob(s, j.id); }
		const rate = p => { const d = voyageDays(s, p), pay = s.jobs.filter(j => j.to === p && j.last >= s.day + d && j.kind !== 'deliver').reduce((n, j) => n + j.pay, 0); return (best(s, p).gain + pay) / d; };
		const to = reach(s).filter(p => EU.includes(p)).sort((a, b) => rate(b) - rate(a))[0];
		for (const j of s.jobs) if (j.kind === 'deliver' && !owned(s, j.good) && canBuy(s, j.good, j.n, hold(s)).n === j.n && act.missing(s, j) < j.pay) buy(s, j.good, j.n, hold(s));
		for (const [g, n] of Object.entries(best(s, to).load)) { const k = Math.min(n, canBuy(s, g, n, hold(s)).n); if (k) buy(s, g, k, hold(s)); }
		plan(s, to); land(s, { ...castOff(s, to), meeting: null });
	}
	return { gain: act.worth(s) - start, count };
}
const pair = (name, coins, use, more = {}) => {
	const a = [], b = [], c = [];
	for (let i = 0; i < N; i++) { const x = months(300 + i, coins, more), y = months(300 + i, coins, { ...more, ...use }); a.push(x.gain); b.push(y.gain); c.push(y.count); }
	console.log(`  ${name.padEnd(44)} without ${avg(a)}, with ${avg(b)}; better in ${b.filter((x, i) => x > a[i]).length} of ${N}; used ${avg(c)} times`);
};
console.log('\n200 days of trade in Europe, coins earned');
pair('jobs, one caravel, purse 300', 300, { jobs: true }); pair('jobs, one caravel, purse 1500', 1500, { jobs: true }); pair('jobs, caravel and fluyt, 3000', 3000, { jobs: true }, { ships: ['caravel', 'fluyt'] });
pair('loan, caravel, purse 200', 200, { loan: true }); pair('loan, caravel and pinnace, purse 300', 300, { loan: true }, { ships: ['caravel', 'pinnace'] });
/** Home from the Americas with a full hold: sell it all in the next two ports, or keep a part in Lisbon and serve every shortage that we hear of. */
function stock(i, keep, days = 120) {
	const s = trader(1200 + i, ['caravel', 'fluyt'], 3000), FAR = ['tobacco', 'cocoa', 'sugar', 'emeralds'], first = s.day;
	s.cargo = { tobacco: { n: 50, paid: 1000 }, cocoa: { n: 45, paid: 1100 }, sugar: { n: 40, paid: 700 }, emeralds: { n: 5, paid: 800 } };
	const start = act.worth(s);
	if (keep) { act.enlargeStore(s); act.enlargeStore(s); for (const g of FAR) act.putStore(s, g, Math.floor(owned(s, g) * 0.75)); }
	while (s.day - first < days || s.at !== 'lisbon') {
		for (const g of Object.keys(s.cargo)) { const n = owned(s, g); if (n && (!FAR.includes(g) || s.at !== 'lisbon')) sell(s, g, FAR.includes(g) && !keep ? Math.ceil(n * 0.6) : n); }
		let to = null;
		if (s.at === 'lisbon' && keep) {
			const held = act.storeHere(s).goods, late = s.day - first > days * 0.75;
			const good = s.news.filter(e => e.up && held[e.good] && EU.includes(e.port) && e.port !== 'lisbon' && e.end >= s.day + voyageDays(s, e.port)).sort((a, b) => held[b.good].n - held[a.good].n)[0];
			if (good) { to = good.port; act.takeStore(s, good.good, Math.min(held[good.good].n, act.free(s))); } else if (late) for (const g of FAR) if (act.storeHere(s).goods[g]) act.takeStore(s, g, Math.min(act.storeHere(s).goods[g].n, act.free(s)));
		}
		const rate = p => best(s, p).gain / voyageDays(s, p), open = reach(s).filter(p => EU.includes(p));
		to ??= s.at !== 'lisbon' && keep ? 'lisbon' : s.day - first >= days ? 'lisbon' : open.sort((a, b) => rate(b) - rate(a))[0];
		if (to === s.at) to = open[0];
		for (const [g, n] of Object.entries(best(s, to).load)) { const k = Math.min(n, canBuy(s, g, n, hold(s)).n); if (k && !FAR.includes(g)) buy(s, g, k, hold(s)); }
		land(s, { ...castOff(s, to), meeting: null });
	}
	for (const x of [s.cargo, act.storeHere(s).goods]) for (const [g, c] of Object.entries({ ...x })) s.coins += Math.round(c.n * PRICE.lisbon[g] * 0.8) - c.paid; // what is left at the end counts for a little less than its price
	return act.worth(s) - start;
}
{ const a = Array.from({ length: N }, (_, i) => stock(i, false)), b = Array.from({ length: N }, (_, i) => stock(i, true)); console.log(`  home with American goods, 120 days in Europe: ${avg(a)} selling at once, ${avg(b)} from a warehouse in Lisbon, the building paid; better in ${b.filter((x, i) => x > a[i]).length} of ${N}`); }
// a loan for one crossing: out and home with and without it
for (const [coins, ships] of [[500, ['caravel', 'fluyt']], [1500, ['caravel', 'fluyt']], [3000, ['caravel', 'fluyt', 'galleon']]]) {
	const trip = (i, loan) => { const s = trader(700 + i, ships, coins, 'seville'), start = act.worth(s); if (loan) { const o = act.loans(s).filter(x => x.term === 'long').at(-1); act.takeLoan(s, o.sum, 'long'); } for (const to of ['cartagena', 'seville']) { for (const [g, n] of Object.entries(best(s, to).load)) buy(s, g, n, hold(s)); land(s, { ...castOff(s, to), meeting: null }); for (const g of Object.keys(s.cargo)) sell(s, g, owned(s, g)); } const owed = s.loan?.owed ?? 0; if (owed) act.payLoan(s); return act.worth(s) - start; };
	const a = Array.from({ length: N }, (_, i) => trip(i, false)), b = Array.from({ length: N }, (_, i) => trip(i, true));
	console.log(`  one crossing out and home, ${ships.join('+')}, purse ${coins}: without a loan ${avg(a)}, with the largest long loan ${avg(b)} after the fee; better in ${b.filter((x, i) => x > a[i]).length} of ${N}`);
}
