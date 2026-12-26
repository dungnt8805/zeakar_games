// Bots play the whole trade with the real rules. node scripts/crowns-cargo/tests/sim.mjs [seeds]
import { GOOD_IDS } from '../../../public/playable/crowns-cargo/data/world.js';
import { newGame } from '../../../public/playable/crowns-cargo/sys/game.js';
import { business, claim, accept, mostOf, purchase, trade, work } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { buy, canBuy, forecast, forecastSteps, owned, quote, used } from '../../../public/playable/crowns-cargo/sys/market.js';
import { flag, hold, hullMax, repair, strength, worst, upgrade, upgradePlan } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { battleSetup, castOff, choices, flee, land, pay, plan, route, settle } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { reach } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { blocked } from './next.mjs';
import { stream } from '../../../public/playable/crowns-cargo/core/rng.js';
import { playBattle } from '../../../public/playable/crowns-cargo/sys/odds.js';
import { shownStep as nextStep } from '../../../public/playable/crowns-cargo/sys/guide.js'; // what the page shows


const SEEDS = Number(process.argv[2]) || 200, others = s => (s.quest.id === 'done' ? ['lisbon', 'seville', 'london'].filter(p => p !== s.at) : reach(s)), HOME = GOOD_IDS.slice(0, 7);
const doSell = (s, g, n = owned(s, g)) => { const r = trade(s, g, n); if (!r) return; s.log.goods[g] = (s.log.goods[g] ?? 0) + r.profit; s.log.trip += r.profit; };
const doBuy = (s, g, n) => buy(s, g, n, hold(s));

/** Sells what pays here, unless it should bring clearly more elsewhere. */
function sellWell(s) {
	for (const g of Object.keys(s.cargo)) {
		const n = owned(s, g), here = quote(s, g, n, 'sell'), best = Math.max(...others(s).map(p => forecast(s, p, g, n, s.day + route(s.at, p).days)));
		if (here > best * 0.95) doSell(s, g);
	}
}
const copy = x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, { ...v }]));
/** Best mixed load for one port: always the good whose next few units earn most a place in the hold. */
function loadFor(s, port, really) {
	const c = really ? s : { ...s, cargo: copy(s.cargo), push: copy(s.push), seen: { ...s.seen } }, start = c.coins;
	for (let i = 0; i < 40 && used(c) < hold(c); i++) {
		const day = c.day + route(c.at, port).days;
		const best = HOME.map(g => { const n = Math.min(3, canBuy(c, g, 3, hold(c)).n); if (!n) return null; const cost = quote(c, g, n, 'buy'); return { g, n, gain: forecastSteps(c, port, g, owned(c, g) + n, day).slice(-n).reduce((a, x) => a + x, 0) / cost - 1 }; }).filter(x => x && x.gain > 0.06).sort((a, b) => b.gain - a.gain)[0];
		if (!best) break;
		doBuy(c, best.g, best.n);
	}
	return { port, gain: plan(c, port).gain, spent: start - c.coins };
}
const perDay = (s, x) => x.gain / (route(s.at, x.port).days + 3);

const BOTS = {
	/** Does the tasks, trades a mixed hold, keeps the ship whole. */
	sensible(s) {
		if (business(s)) { s.quest.stage === 'offer' ? accept(s) : claim(s); if (business(s)) accept(s); }
		sellWell(s);
		if (worst(s) < 0.75 || flag(s).sails < 60) repair(s);
		if (s.quest.id === 'magpie') for (const k of ['guns', 'hull']) { const u = upgradePlan(s, k); if (u.cost !== null && strength(s) < 2 + s.quest.tries && s.coins > u.cost + 150) upgrade(s, k); }
		if (s.quest.id === 'magpie' && strength(s) >= 2 && worst(s) >= 0.8 && choices(s).includes('cape')) return 'cape';
		const goal = { cargo: s.at === 'lisbon' ? 'london' : 'lisbon', letters: 'seville' }[s.quest.stage === 'active' ? s.quest.id : ''] ?? (s.quest.stage === 'report' ? { cargo: 'london' }[s.quest.id] ?? 'seville' : null);
		const to = goal && goal !== s.at ? goal : others(s).map(p => loadFor(s, p)).sort((a, b) => perDay(s, b) - perDay(s, a))[0].port;
		if (s.quest.id === 'cargo' && s.at === 'lisbon') doBuy(s, 'wine', Math.min(20, canBuy(s, 'wine', 20, hold(s)).n));
		loadFor(s, to, true);
		return to;
	},
	/** Only the best trade in sight; never mends before she is half gone, pays for guns only after two lost hunts. */
	greedy(s) {
		if (business(s)) { s.quest.stage === 'offer' ? accept(s) : claim(s); if (business(s)) accept(s); }
		sellWell(s);
		if (worst(s) < 0.5) repair(s);
		if (s.coins > upgradePlan(s, 'hold').cost + 300) upgrade(s, 'hold');
		if (s.quest.id === 'magpie' && s.quest.tries > 1) for (const k of ['guns', 'hull']) if (s.coins > (upgradePlan(s, k).cost ?? Infinity) + 300) upgrade(s, k);
		const best = others(s).map(p => loadFor(s, p)).sort((a, b) => perDay(s, b) - perDay(s, a))[0];
		loadFor(s, best.port, true);
		if (s.quest.id === 'magpie' && s.quest.stage === 'active' && s.trips % 4 === 0 && choices(s).includes('cape')) return 'cape';
		return best.port;
	},
	/** Presses whatever the game suggests, always with the largest amount offered. */
	careless(s) {
		for (let i = 0; i < 400; i++) {
			if (s.ended && !s.free) return s.at; // chapter 2 is played by sim2.mjs
			const step = nextStep(s), size = s.size ?? 'most';
			const why = blocked(s, step);
			if (why) return fail(s, why);
			if (step.go === 'map') return step.to;
			if (step.go === 'governor') { if (business(s) === 'offer') accept(s); else if (business(s)) claim(s); else if (!work(s)) return fail(s, 'governor has nothing'); else s.log.work++; }
			if (step.go === 'shipyard') { if (step.vars.kind ? !upgrade(s, step.vars.kind) : !repair(s)) return fail(s, 'shipyard refused'); }
			if (step.go === 'market') {
				const g = step.good;
				if (step.key.startsWith('next.sell')) doSell(s, g, Math.min(owned(s, g), size === 'most' ? 999 : size));
				else { const n = size === 'most' ? mostOf(s, g, step)?.n : canBuy(s, g, size, hold(s)).n; if (!n || !purchase(s, g, n)) return fail(s, `cannot follow ${step.key} ${g}`); }
			}
		}
		return fail(s, `endless advice ${JSON.stringify(nextStep(s))}`);
	},
};
BOTS.loser = BOTS.careless;
BOTS.idle = BOTS.careless;
BOTS.trader = BOTS.sensible;
/** Any legal act, wise or not: to see that the advice leads on from everywhere. */
function silly(s, r) {
	const pick = list => list[Math.floor(r() * list.length)], good = pick(HOME), act = Math.floor(r() * 9);
	if (act < 3) { const n = canBuy(s, good, 1 + Math.floor(r() * 40), hold(s)).n; if (n) purchase(s, good, n); }
	else if (act < 5) { const have = owned(s, good); if (have) doSell(s, good, 1 + Math.floor(r() * have)); }
	else if (act === 5) upgrade(s, pick(['guns', 'hull', 'hold']));
	else if (act === 6) business(s) === 'offer' ? accept(s) : claim(s);
	else {
		const v = castOff(s, pick(choices(s))), m = v.meeting;
		let port;
		if (m) { const way = pick(['fight', 'flee', 'pay']); if (v.hunt || !(way === 'flee' ? flee(s, m) : way === 'pay' && pay(s, m))) port = settle(s, v, playBattle(battleSetup(s, m), pick(['steady', 'idle', 'sink']))).port; }
		land(s, v, port);
	}
}
/** From a strange beginning, pressing only what the game suggests, in steps of 1, 5, 10 or "Most". @returns {string | null} what went wrong */
export function lead(seed, begin, size = 'most') {
	const s = newGame(seed), state = begin(s) ?? s;
	const end = career('careless', seed, { from: state, trips: state.trips + 80, size });
	return end.ended ? null : `${end.log.stuck ?? `no end after 80 voyages, ${JSON.stringify(end.quest)}`} (seed ${seed})`;
}
export const loaded = good => s => { const n = canBuy(s, good, 99, hold(s)).n; buy(s, good, n, hold(s)); };
export const messed = s => { const r = stream(`${s.seed}|silly`); s.log = { goods: {}, trip: 0 }; for (let i = 0; i < 150; i++) silly(s, r); delete s.log; };

function fail(s, why) { s.log.stuck = why; return null; }

/** One career. style = how the battles are fought; choice = what is done at a meeting. */
export function career(name, seed, { trips = 60, untilEnd = true, style = 'steady', choice = 'fight', from = null, size = 'most' } = {}) {
	const s = from ?? newGame(seed);
	s.size = size;
	s.log = { goods: {}, routes: {}, trip: 0, low: s.coins, work: 0, errors: [], returns: [], battles: 0, lost: 0, fled: 0, stuck: null, magpie: [], worth: [] };
	if (!untilEnd) { s.quest = { id: 'done', stage: 'done', sold: 0, tries: 0 }; s.met = true; }
	while (s.trips < trips && !(untilEnd && s.ended)) {
		s.log.trip = 0;
		const port0 = s.at, to = BOTS[name](s);
		if (s.ended) break;
		if (!to) break;
		if (s.log.last) { const r = s.log.last; r.profit = s.log.trip; r.got = s.coins; const x = s.log.routes[r.key] ??= { trips: 0, profit: 0, days: 0 }; x.trips++; x.profit += r.profit - r.cost; x.days += r.days; if (r.clean && r.put > 100) s.log.returns.push((r.profit - r.cost) / r.put); if (r.clean) s.log.errors.push([r.expect, r.real - r.paid - r.cost]); }
		const p = plan(s, to), put = Object.values(s.cargo).reduce((a, c) => a + c.paid, 0), v = castOff(s, to), m = v.meeting;
		s.log.low = Math.min(s.log.low, s.coins + put);
		let port, clean = true;
		if (m) {
			const run = choice === 'flee' && !v.hunt && flee(s, m), paid = choice === 'pay' && !v.hunt && pay(s, m);
			if (run) { s.log.fled++; } else if (!paid) {
				const result = playBattle(battleSetup(s, m), style), tried = s.quest.tries, card = settle(s, v, result);
				s.log.battles++; if (result.outcome === 'lost') s.log.lost++; if (v.hunt) s.log.magpie.push([tried, result.outcome, strength(s)]);
				port = card.port; clean = false;
			}
			if (paid) clean = false;
		}
		const l = land(s, v, port), real = Object.entries(s.cargo).reduce((a, [g, c]) => a + quote(s, g, c.n, 'sell'), 0);
		s.log.last = { key: [port0, to].sort().join('-'), cost: l.cost, days: l.days, put, expect: p.gain, real, paid: put, clean: clean && !v.hunt };
		s.log.worth.push(s.coins + put);
	}
	if (!s.log.stuck && untilEnd && !s.ended && s.trips >= trips) s.log.open = true;
	return s;
}

const mid = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? NaN, avg = a => a.reduce((x, y) => x + y, 0) / a.length, pc = x => `${Math.round(x * 100)}%`, at = (a, q) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
export function run(name, options) { return Array.from({ length: SEEDS }, (_, i) => career(name, 1000 + i * 37, options)); }
function tell(title, all, story) {
	const done = all.filter(s => s.ended), stuck = all.filter(s => s.log.stuck), log = f => all.flatMap(s => f(s.log));
	console.log(`\n== ${title}`);
	if (story) console.log(`   end card ${done.length}/${all.length}; trips ${at(done.map(s => s.ended.trips), 0.1)}/${mid(done.map(s => s.ended.trips))}/${at(done.map(s => s.ended.trips), 0.9)} (10%/middle/90%); days ${mid(done.map(s => s.ended.day))}; coins at the end ${mid(done.map(s => s.ended.coins))}`);
	console.log(`   stuck ${stuck.length}${stuck[0] ? `: ${stuck[0].log.stuck}` : ''}; lowest worth ${Math.min(...all.map(s => s.log.low))}; work ashore ${all.reduce((a, s) => a + s.log.work, 0)}; battles ${avg(all.map(s => s.log.battles)).toFixed(1)}, lost ${pc(all.reduce((a, s) => a + s.log.lost, 0) / Math.max(1, all.reduce((a, s) => a + s.log.battles, 0)))}`);
	const ret = log(l => l.returns), err = log(l => l.errors);
	if (ret.length) console.log(`   earned on the money put in: ${pc(at(ret, 0.1))}/${pc(mid(ret))}/${pc(at(ret, 0.9))}; losing trips ${pc(ret.filter(r => r < 0).length / ret.length)}; first trip ${pc(mid(all.map(s => s.log.returns[0]).filter(Number.isFinite)))}, worst ${pc(Math.min(...all.map(s => s.log.returns[0]).filter(Number.isFinite)))}`);
	if (err.length) console.log(`   chart said ${avg(err.map(e => e[0])).toFixed(0)}, came true ${avg(err.map(e => e[1])).toFixed(0)}; half of the trips within ${mid(err.map(e => Math.abs(e[1] - e[0]))).toFixed(0)}`);
	const routes = {}, goods = {};
	for (const s of all) { for (const [k, r] of Object.entries(s.log.routes)) { const x = routes[k] ??= { trips: 0, profit: 0, days: 0 }; for (const f in x) x[f] += r[f]; } for (const [g, p] of Object.entries(s.log.goods)) goods[g] = (goods[g] ?? 0) + p; }
	const sum = Object.values(routes).reduce((a, r) => a + r.profit, 0), gsum = Object.values(goods).reduce((a, b) => a + b, 0), days = Object.values(routes).reduce((a, r) => a + r.trips, 0);
	console.log('   routes:', Object.entries(routes).map(([k, r]) => `${k} ${pc(r.trips / days)} of trips, ${pc(r.profit / sum)} of profit, ${Math.round(r.profit / r.trips)} a trip, ${(r.profit / r.days).toFixed(1)} a day`).join('; '));
	console.log('   goods:', Object.entries(goods).sort((a, b) => b[1] - a[1]).map(([g, p]) => `${g} ${pc(p / gsum)}`).join(', '));
	const hunts = log(l => l.magpie);
	if (hunts.length) console.log('   Magpie:', [0, 1, 2, 3].map(t => { const h = hunts.filter(x => Math.min(3, x[0]) === t); return h.length ? `try ${t + 1}: won ${pc(h.filter(x => x[1] === 'won').length / h.length)} of ${h.length}` : ''; }).filter(Boolean).join(', '));
}

if (process.argv[1]?.endsWith('sim.mjs')) {
	const began = Date.now(), problems = [];
	const sensible = run('sensible'), careless = run('careless'), greedy = run('greedy'), idle = run('idle', { style: 'idle' }), loser = run('loser', { style: 'sink', trips: 25 });
	const free = run('trader', { untilEnd: false, trips: 30 }), freeGreedy = run('greedy', { untilEnd: false, trips: 30 });
	tell('sensible: tasks, mixed cargo, upgrades', sensible, true); tell('careless: follows every suggestion', careless, true); tell('greedy: best trade in sight, guns only after two lost hunts', greedy, true);
	tell('careless and only watches the battles', idle, true); tell('loses every battle (25 trips)', loser, false);
	tell('free trade, sensible, 30 trips', free, false); tell('free trade, greedy, 30 trips', freeGreedy, false);
	const runaway = freeGreedy.concat(free).map(s => s.log.worth.at(-1)); console.log(`   worth after 30 trips: ${mid(runaway)}`);
	for (const [name, all] of Object.entries({ sensible, careless, greedy, idle })) if (all.some(s => !s.ended)) problems.push(`${name}: ${all.filter(s => !s.ended).length} without the end card`);
	for (const [name, all] of Object.entries({ sensible, careless, greedy, idle, loser })) if (all.some(s => s.log.stuck)) problems.push(`${name}: stuck runs`);
	const lost = [];
	let led = 0;
	for (let i = 0; i < SEEDS; i++) for (const [begin, size] of [...HOME.filter((g, k) => i < 30 || i % 7 === k).map(g => [loaded(g), 'most']), [loaded(HOME[i % 7]), [1, 5, 10][i % 3]], [messed, 'most']]) { led++; const why = lead(i * 7 + 1, begin, size); if (why) lost.push(why); }
	console.log(`\n== "Next" followed literally from ${led} strange beginnings (a hold full of each good, 150 random acts, steps of 1, 5, 10): ${lost.length} without the end card ${lost.slice(0, 3).join('; ')}`);
	if (lost.length) problems.push(`advice leads nowhere in ${lost.length} runs`);
	console.log(`\n${SEEDS} seeds, ${((Date.now() - began) / 1000).toFixed(1)} s. ${problems.length ? `FAIL ${problems.join('; ')}` : 'PASS every story bot reaches the end card, nobody is stuck'}`);
	process.exitCode = problems.length ? 1 : 0;
}
