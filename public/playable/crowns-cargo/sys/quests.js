// The story's three tasks, work for a poor captain, and the one next step that the game always shows.
import { EUROPEAN } from '../data/tale.regions.js';
import { LICENCE, LOADING, regionOf, RESERVE, WORK } from '../data/world.js';
import { BAY } from '../data/asia.js';
import { throughLin } from './captains.js';
import { huntFoes, MAGPIE, QUESTS } from '../data/quests.js';
import { TYPES } from '../data/ship.js';
import { buy, canBuy, forecast, forecastSteps, hearNews, note, owned, quote, sell, steps, used } from './market.js';
import { flag, guns, hold, hullMax, repairPlan, seaworthy, sellShipPlan, sailsMax, spareShip, upgradePlan, worst, yard } from './ship.js';
import { atlantic, atlanticPlan, chapter2, goals, goodsOn, inAmericas, openPorts, reach, stopFor, voyageDays, wayCost, dayCost } from './ports.js';
import { battleSetup, choices, letterAboard, plan } from './voyage.js';
import { odds } from './odds.js';
import { daysPass } from './days.js';
import { book, newTale, storySold, storyStep } from './saga.js';
import { ready, schedule } from './jobs.js';
import { giveShare } from './share.js';
import { storyGuide } from './guide.js';

/** Counts a sale towards the first task. */
export function countSale(state, good, sale) {
	const q = state.quest, rule = QUESTS.cargo;
	if (q.id !== 'cargo' || q.stage !== 'active' || state.at !== rule.to || good !== rule.good || sale.profit <= 0) return;
	q.sold += sale.n;
	if (q.sold >= rule.count) q.stage = 'report';
}
/** Sells, and tells everybody who counts sales: the first task and the second story. @returns {{n: number, got: number, paid: number, profit: number} | null} */
export function trade(state, good, n) {
	const done = sell(state, good, n);
	if (!done) return null;
	state.profit += done.profit; countSale(state, good, done);
	storySold(state, { good, n: done.n, profit: done.profit });
	done.given = giveShare(state, done.profit); // promised for good by one captain
	return done;
}
/** Is the governor of this port waiting for us? @returns {'offer' | 'report' | null} */
export function business(state) {
	const q = state.quest, rule = QUESTS[q.id];
	if (!rule || q.stage === 'active') return null;
	return state.at === (q.stage === 'offer' ? rule.from : rule.to) ? q.stage : null;
}
export function accept(state) {
	if (business(state) !== 'offer') return false;
	state.quest.stage = 'active';
	return true;
}
/** Takes the reward and opens the next task. @returns {{id: string, coins: number} | null} */
export function claim(state) {
	if (business(state) !== 'report') return null;
	const id = state.quest.id, { coins, next } = QUESTS[id];
	state.coins += coins;
	state.quest = { id: next, stage: next === 'done' ? 'done' : 'offer', sold: 0, tries: 0, alone: false, stopped: false };
	if (next === 'done') { state.story2 = newTale('estrela'); for (const p of openPorts(state)) if (!state.seen[p]) note(state, p); }
	if (next === 'done') state.ended = { day: state.day, coins: state.coins, won: state.won, trips: state.trips, profit: state.profit };
	return { id, coins };
}

const cargoHere = state => Object.entries(state.cargo).reduce((sum, [g, c]) => sum + quote(state, g, c.n, 'sell'), 0);
/** Work ashore is there for a captain who can no longer trade. */
const tooPoor = state => Math.max(WORK.below, used(state) ? 0 : Math.min(WORK.purse - 20, dayCost(state) * WORK.crews)); // an empty hold, and hardly the wages for one voyage
export const mayWork = state => state.coins + cargoHere(state) < tooPoor(state);
export function work(state) {
	if (!mayWork(state)) return null;
	const coins = WORK.purse - state.coins;
	state.coins = WORK.purse; state.day += WORK.days;
	note(state); hearNews(state);
	return { coins, days: WORK.days, ...daysPass(state) };
}

/** As many units as should still bring a profit in `port`, one by one, and what they should earn together. The crew's wages for the way stay in the purse. */
export function worthwhile(state, good, port) {
	const day = state.day + voyageDays(state, port), have = owned(state, good), purse = Math.max(0, state.coins - wayCost(state, port)), able = canBuy({ ...state, coins: purse }, good, hold(state), hold(state)).n;
	const costs = steps(state, good, able, 'buy'), gets = forecastSteps(state, port, good, have + able, day), best = { port, good, n: 0, gain: 0, cost: 0 };
	while (best.n < able && gets[have + best.n] > costs[best.n]) { best.gain += gets[have + best.n] - costs[best.n]; best.cost += costs[best.n]; best.n++; }
	return best;
}
/** The port where more of this good should pay best, or null when it would pay nowhere. */
export function bestFor(state, good) {
	const all = goals(state).map(p => worthwhile(state, good, p)).filter(w => w.n > 0);
	return all.sort((a, b) => b.gain - a.gain)[0] ?? null;
}
/** What n units bought now should earn at the best port we know; negative = they should lose money everywhere. */
export function gainOf(state, good, n) {
	const have = owned(state, good), cost = quote(state, good, n, 'buy');
	return Math.max(...goals(state).map(p => forecastSteps(state, p, good, have + n, state.day + voyageDays(state, p)).slice(have).reduce((sum, x) => sum + x, 0) - cost));
}
const soldToday = (state, good) => { const p = state.push[state.at]?.[good]; return !!p && p.day === state.day && p.units < 0; };
/** The good that should earn most on the way to one of these ports. Never one that we have just sold here. */
export function bestCargo(state, ports) {
	const all = ports.flatMap(port => goodsOn(state).filter(g => !soldToday(state, g)).map(good => ({ ...worthwhile(state, good, port), days: voyageDays(state, port) })));
	return all.filter(w => w.n > 0 && w.gain >= Math.max(5, w.cost * 0.12)).sort((a, b) => b.gain / (b.days + 4) - a.gain / (a.days + 4))[0] ?? null;
}

const others = goals;
/** What one voyage to a port should earn: the cargo aboard beyond what it brings here, the best new cargo for the room and the purse, less the wages. first = the good to buy first. */
function tripTo(state, port) {
	const days = voyageDays(state, port), cost = wayCost(state, port), aboard = Object.keys(state.cargo).length ? lines(state, port) : 0;
	const all = goodsOn(state).filter(g => !soldToday(state, g)).map(good => worthwhile(state, good, port)).filter(w => w.n > 0 && w.gain >= Math.max(5, w.cost * 0.12));
	const purse = Math.max(0, state.coins - cost), room = hold(state) - used(state);
	const fill = list => { let coins = purse, left = room, gain = 0; for (const w of list) { const part = Math.min(1, left / w.n, coins / w.cost); if (part <= 0) break; gain += w.gain * part; coins -= w.cost * part; left -= w.n * part; } return { gain, first: list[0] ?? null }; };
	const best = [fill([...all].sort((a, b) => b.gain / b.cost - a.gain / a.cost)), fill([...all].sort((a, b) => b.gain / b.n - a.gain / a.n)), fill([...all].sort((a, b) => b.gain - a.gain))].sort((a, b) => b.gain - a.gain)[0];
	return { port, days, cost, aboard, first: best.first, net: aboard + best.gain - cost * RESERVE.crew };
}
/** Coins, and what the cargo has cost: what we can work with. */
const capital = state => state.coins + Object.entries(state.cargo).reduce((n, [g, c]) => n + Math.max(c.paid, quote(state, g, c.n, 'sell')), 0);
/** Is this the first ship, with only the ocean ship beside her? */
const onlyFirst = (state, ship) => ship.id === 's1' && state.ships.length === 2 && state.ships.some(s => s !== ship && TYPES[s.type].ocean);
/** The ship that a poor captain can do without: the crews eat more than so small a purse can earn. */
function burden(state) {
	const fights = ['prize', 'battle'].includes(book(state)?.tale.beats[book(state).story.id]?.task.kind), armed = [...state.ships].sort((a, b) => guns(b) - guns(a))[0]; // who has to fight keeps two ships, and the one with most guns. Not for a task that only counts guns: two crews and no coins never get there
	if (state.ships.length < 2 || capital(state) >= dayCost(state) * RESERVE.poor || (state.ships.length < 3 && fights)) return null;
	const all = state.ships.filter(s => !fights || s !== armed).map(s => ({ s, ...sellShipPlan(state, s.id) })).filter(x => !x.stop && seaworthy({ ...state, ships: state.ships.filter(y => y !== x.s) }) === seaworthy(state)).sort((a, b) => b.coins - a.coins);
	const [last] = all;
	if (all.length === 1 && onlyFirst(state, last.s) && (mayWork(state) || goals(state).some(p => tripTo(state, p).net > 0))) return null; // beside the ocean ship she is all we have: she stays as long as work or any cargo helps
	return last?.s ?? null;
}
/** Earnings against the days they take; a loss is a loss, however long the way: the smallest goes first. */
const rate = (net, days) => (net > 0 ? net / (days + 4) : net);
const roomy = state => hold(state) - used(state) >= hold(state) * (chapter2(state) ? 0.08 : 0.25);
const sail = (key, to, vars = {}) => ({ key, vars, go: 'map', to });
/** A way to Asia or home again goes by Table Bay: the next voyage is the one to the stop, goal = where the cargo is meant for. */
const staged = (state, step) => { const stop = step.go === 'map' && step.to !== 'cape' && stopFor(state.at, step.to); return stop ? { ...step, to: stop, goal: step.to } : step; };
/** What the cargo should bring in a port beyond what it brings here. Loot has cost nothing, so what was paid says nothing about where to sell it. */
const lines = (state, port) => plan(state, port).lines.reduce((sum, l) => sum + l.get - quote(state, l.good, l.n, 'sell'), 0);
const there = (state, port, good, n = owned(state, good)) => forecast(state, port, good, n, state.day + voyageDays(state, port));
/** The port our cargo is meant for: where the last advice sent it, otherwise where it should earn most. */
function bound(state, ports) {
	if (!used(state)) return null;
	if (ports.includes(state.course) && lines(state, state.course) > 0) return state.course;
	const best = [...ports].sort((a, b) => lines(state, b) / (voyageDays(state, b) + 4) - lines(state, a) / (voyageDays(state, a) + 4))[0];
	return lines(state, best) > 0 ? best : null;
}

/**
 * Trading advice: first sell what is dear here and what no port should pay more for, then load what pays for one port, then go.
 * With an empty purse a fair profit here is better than a larger one elsewhere: the coins have to work again.
 * next = the port of the next voyage, when that is settled: what pays more there stays aboard. ports = where we may be sent; keep = a good, or a list of goods, that a task needs.
 */
function tradeStep(state, ports = others(state), keep = null, next = ports.length === 1 ? ports[0] : null) {
	const cargo = Object.keys(state.cargo).filter(g => g !== keep && !(Array.isArray(keep) && keep.includes(g)) && spare(state, g) > 0).map(good => { const n = spare(state, good); return { good, n, paid: state.cargo[good].paid * (n / owned(state, good)), here: quote(state, good, n, 'sell') }; });
	const dear = cargo.filter(c => c.here > c.paid && ports.every(p => c.here >= there(state, p, c.good, c.n) * (state.coins < WORK.below ? 0.6 : p === next ? 0.97 : 0.85))).sort((a, b) => b.here - b.paid - a.here + a.paid)[0];
	if (dear) return { key: 'next.sell', vars: { good: dear.good }, go: 'market', good: dear.good };
	const lost = cargo.find(c => others(state).every(p => c.here >= there(state, p, c.good, c.n) * 0.95));
	if (lost) return { key: lost.here > lost.paid ? 'next.sell' : 'next.sellLoss', vars: { good: lost.good }, go: 'market', good: lost.good };
	let port = bound(state, ports), tip;
	if (chapter2(state)) {
		if (port !== state.course || !port) port = ports.map(p => tripTo(state, p)).sort((a, b) => rate(b.net, b.days) - rate(a.net, a.days))[0]?.port ?? null;
		tip = port && roomy(state) ? tripTo(state, port).first : null;
	} else tip = roomy(state) ? bestCargo(state, port ? [port] : ports) : null;
	if (tip && wantsHold(state, tip.port)) return { key: 'next.upgrade', vars: { kind: 'hold' }, go: 'shipyard' };
	if (tip) return { key: 'next.buy', vars: { good: tip.good, port: tip.port }, go: 'market', good: tip.good, to: tip.port };
	// Not one good of the hold earns its way: we do not wait at sea for a better price. What loses least is sold here, and the coins buy something else.
	const settled = ports.length < others(state).length, fresh = g => { const p = state.push[state.at]?.[g]; return !!p && p.day === state.day && p.units > 0; };
	if (!settled && cargo.length && Math.max(...ports.map(p => lines(state, p) - wayCost(state, p))) <= 0) {
		const out = cargo.filter(c => !fresh(c.good)).map(c => ({ ...c, less: Math.max(...ports.map(p => there(state, p, c.good, c.n))) - c.here })).sort((a, b) => a.less - b.less)[0];
		if (out) return { key: out.less > 0 ? 'next.sellWages' : out.here > out.paid ? 'next.sell' : 'next.sellLoss', vars: { good: out.good }, go: 'market', good: out.good };
	}
	if (port && used(state)) return sail('next.sailCargo', port, { port });
	const best = ports.map(p => plan(state, p)).sort((a, b) => rate(b.gain, b.days) - rate(a.gain, a.days))[0];
	if (settled && !used(state) && wayCost(state, best.to) > state.coins) return tradeStep(state, others(state), keep); // nothing to load, and the purse does not pay the crew that far: first we earn something nearer
	return sail(used(state) ? 'next.sailCargo' : 'next.sailEmpty', best.to, { port: best.to });
}
/** Trade that lies on the way to a port where we have to go anyway. vars = what the line of the voyage names besides the port. */
function towards(state, key, port, keep = null, vars = {}) {
	const step = tradeStep(state, [port], keep);
	return step.go === 'map' ? sail(key, port, { ...vars, port }) : step;
}

/** Buys, and remembers the port for which the advice meant it, so that the next advice does not point elsewhere. */
export function purchase(state, good, n) {
	const step = nextStep(state), done = buy(state, good, n, hold(state));
	if (done && step.good === good && step.to && step.to !== state.at) state.course = step.to;
	return done;
}
/** What "Most" buys: the amount that should pay in the port of the advice, or in the best one. */
export function mostOf(state, good, step = nextStep(state)) {
	if (step.good === good && step.act === 'buy') { const { n, cost } = canBuy(state, good, step.n, hold(state)); return { port: step.to, good, n, gain: 0, cost }; }
	// A sale names the port where we are: that is no voyage, so the best other port counts.
	return step.good === good && step.to && step.to !== state.at && step.act !== 'sell' ? worthwhile(state, good, step.to) : bestFor(state, good);
}

const huntOdds = state => odds(battleSetup(state, { seed: 1, enemies: huntFoes(state.quest) }));
/** Should we go for the Magpie with this ship, once she is mended? The odds that the chart shows decide, and nothing else. */
export const huntReady = state => state.quest.tries >= MAGPIE.help || huntOdds({ ...state, ships: state.ships.map(s => ({ ...s, hull: hullMax(s), sails: sailsMax() })) }) >= MAGPIE.good;
/** The odds against the Magpie as the ship is now, and the one word for them that the captain and the chart both use. @returns {{chance: number, word: 'hurt' | 'poor' | 'even' | 'fair' | 'good'}} */
export function magpieOdds(state) {
	const chance = huntOdds(state), hurt = chance < MAGPIE.good && worst(state) < 0.8;
	return { chance, word: hurt ? 'hurt' : chance >= MAGPIE.good ? 'good' : chance >= 0.55 ? 'fair' : chance >= 0.4 ? 'even' : 'poor' };
}
/** After a few voyages the captain knows the trade: then the advice names the port, and the choice of goods is hers. */
export const guided = state => state.quest.id === 'cargo' || state.trips < 3;

/** Would a larger hold pay now? Only when the purse can fill it as well. */
function wantsHold(state, port) {
	const u = upgradePlan(state, 'hold');
	if (u.cost === null || state.coins < u.cost * 1.5) return false;
	const rich = { ...state, coins: state.coins - u.cost };
	let room = u.next - used(state), purse = rich.coins;
	for (const w of goodsOn(state).map(g => worthwhile({ ...rich, coins: 1e6 }, g, port)).filter(w => w.n > 0 && w.gain > w.cost * 0.15).sort((x, y) => y.gain / y.cost - x.gain / x.cost)) { const n = Math.min(w.n, room); room -= n; purse -= w.cost * n / w.n; }
	return room <= 0 && purse >= 0;
}

/** One clear step that can be done now and leads on from any state. key = text, vars = names to fill in, go = market | governor | shipyard | map. */
export const nextStep = state => staged(state, stepOf(state));
/** Only what the story asks for next, without any word about trade; null when it asks for nothing. */
export const storyOnly = state => { const step = storyStep(state); return step && staged(state, step); };
function stepOf(state) {
	const q = state.quest, rule = QUESTS[q.id], at = state.at, waited = letterAboard(state) && !q.stopped;
	if (mayWork(state)) return { key: 'next.work', vars: {}, go: 'governor' };
	if (business(state)) return { key: `next.${q.stage}`, vars: { port: at }, go: 'governor' };
	if (worst(state) < (waited ? 0.8 : 0.6) && repairPlan(state).cost >= 15 && state.coins >= 40) return { key: 'next.repair', vars: {}, go: 'shipyard' };
	if (q.stage === 'offer' || q.stage === 'report') { const to = q.stage === 'offer' ? rule.from : rule.to; return sail('next.governorAt', to, { port: to }); }
	if (q.id === 'cargo') {
		const need = Math.max(1, rule.count - q.sold), have = owned(state, rule.good), pays = n => n > 0 && quote(state, rule.good, n, 'sell') > state.cargo[rule.good].paid * n / have;
		if (at === rule.to) return pays(have) || pays(Math.min(need, have)) ? { key: 'next.sellWine', vars: {}, go: 'market', good: rule.good } : have ? tradeStep(state) : towards(state, 'next.backForWine', rule.from);
		if (have >= need) return sail('next.sailWine', rule.to, { port: rule.to });
		if (at !== rule.from) return towards(state, 'next.backForWine', rule.from, rule.good);
		const more = need - have;
		if (canBuy(state, rule.good, more, hold(state)).n === more && worthwhile(state, rule.good, rule.to).n >= more) return { key: 'next.buyWine', vars: { n: more }, go: 'market', good: rule.good, to: rule.to };
		// Something else fills the purse or the hold: sell it here, without a loss, when that makes the wine possible.
		const swap = Object.keys(state.cargo).filter(g => g !== rule.good).map(good => ({ good, get: quote(state, good, owned(state, good), 'sell'), paid: state.cargo[good].paid }))
			.filter(c => { const { [c.good]: _, ...cargo } = state.cargo; return c.get >= c.paid && canBuy({ ...state, coins: state.coins + c.get, cargo }, rule.good, more, hold(state)).n === more; }).sort((a, b) => b.get - b.paid - a.get + a.paid)[0];
		if (swap) return { key: 'next.sellFor', vars: { good: swap.good }, go: 'market', good: swap.good };
		return tradeStep(state, others(state), rule.good);
	}
	if (letterAboard(state)) return towards(state, 'next.letter', 'seville');
	if (q.id === 'magpie') {
		if (huntReady(state)) {
			const ship = flag(state), whole = ship.hull >= hullMax(ship) * 0.8 && ship.sails >= 70 || q.tries >= MAGPIE.help, mend = repairPlan(state);
			if (worst(state) < 0.95 && mend.cost > 0 && state.coins >= mend.full) return { key: 'next.repairFirst', vars: {}, go: 'shipyard' };
			if (whole) {
				if (!choices(state).includes('cape')) return towards(state, 'next.toCape', 'lisbon');
				const trade = tradeStep(state); // sell first what is dear here: a lost battle costs half of the cargo
				return trade.key.startsWith('next.sell') ? trade : sail('next.hunt', 'cape');
			}
			return tradeStep(state);
		}
		const kind = ['guns', 'hull'].map(k => upgradePlan(state, k)).filter(u => u.cost !== null).sort((a, b) => a.cost - b.cost)[0];
		if (state.coins >= kind.cost + MAGPIE.keep) return { key: 'next.upgrade', vars: { kind: kind.kind }, go: 'shipyard' };
		return { ...tradeStep(state), aim: { kind: kind.kind, coins: kind.cost, keep: MAGPIE.keep, short: kind.cost + MAGPIE.keep - state.coins } };
	}
	if (chapter2(state)) return withJobs(state, secondStep(state));
	const step = state.saga && storyStep(state); // the first chapter of Thomas, Annika and Marco
	return step ? storyGuide(state, step, guideBy(state)) : tradeStep(state);
}
/** What sys/guide.js may use of the advice for trade. */
const guideBy = state => ({ trade: (ports, keep) => tradeStep(state, ports?.length ? ports : undefined, keep), towards: (key, port, keep) => towards(state, key, port, keep) });

/** Units of a good that our jobs need. */
export const promised = (state, good) => state.jobs.reduce((n, j) => n + (j.good === good ? j.n : 0), 0);
/** The one clock for Doña Luisa in Veracruz: from Havana on we do not sell the last one by mistake. */
export const awaited = (state, good) => (good === 'clocks' && (state.story2?.id === 'clock' || (state.story2?.id === 'chairs' && state.at === 'havana')) ? 1 : 0);
/** Units aboard that nobody waits for: only these are sold without a word. */
export const spare = (state, good) => Math.max(0, owned(state, good) - promised(state, good) - awaited(state, good));
/** Does this step tell us to sell? */
export const isSale = step => step.go === 'market' && (step.act === 'sell' || step.key.startsWith('next.sell'));
/** What our units of a good should bring each in the port they are meant for, or else in the best of all ports we can reach. @returns {{port: string, each: number} | null} null = nowhere more than we paid */
export function expected(state, good) {
	const n = owned(state, good), paid = state.cargo[good]?.paid / n;
	const all = n ? goals(state).map(port => ({ port, each: there(state, port, good) / n })).filter(x => x.each > paid) : [];
	return all.sort((a, b) => (b.port === state.course) - (a.port === state.course) || b.each - a.each)[0] ?? null;
}
/** Why Most buys nothing. wages = it would pay, but the coins are needed for the crew on the way. @returns {'coins' | 'room' | 'wages' | 'more' | 'gain'} */
export function whyNone(state, good) {
	const { n, cost, stop } = canBuy(state, good, 1, hold(state)), have = owned(state, good);
	if (!n) return stop;
	return goals(state).some(p => forecastSteps(state, p, good, have + 1, state.day + voyageDays(state, p))[have] > cost) ? 'wages' : have ? 'more' : 'gain';
}
/** A loan costs the same on every day until the last one, so the coins work for us until then. Is this the last good moment before the next voyage? */
function loanDue(state, step) {
	const l = state.loan;
	if (!l || !lends(state, state.at) || state.coins < l.owed + LOAN_KEEP) return false;
	return l.late || l.due - state.day <= LOAN_NEAR + Math.max(LOAN_NEAR, step.go !== 'shipyard' && step.to && step.to !== state.at ? daysToPay(state, step.to) : 0);
}
/** Is there a moneylender who sees us? Not on the beach of Table Bay, and not in Nagasaki for a ship behind Lin Shouyi's islands. */
const lends = (state, port) => port !== BAY && !throughLin(state, port);
/** Days until the loan can be paid when we go to this port next: if nobody takes the money there, the way to the next port counts too. */
const daysToPay = (state, port) => voyageDays(state, port) + (lends(state, port) ? 0 : Math.min(...reach({ ...state, at: port }).filter(p => p !== port && lends(state, p)).map(p => voyageDays(state, p, port))));
/** Behind the islands nobody takes the money: when the next voyage would come too late for the last day, the nearest port that is in time goes first. */
function loanAway(state, step) {
	const l = state.loan;
	if (!l || l.late || !throughLin(state) || step.go !== 'map' || capital(state) < l.owed + LOAN_KEEP || state.day + daysToPay(state, step.to) <= l.due) return step;
	const port = reach(state).filter(p => lends(state, p) && state.day + voyageDays(state, p) <= l.due).sort((a, b) => voyageDays(state, a) - voyageDays(state, b))[0];
	return port ? sail('next.loanAt', port, { port }) : step;
}
const LOAN_KEEP = 150, LOAN_NEAR = 10; // coins for cargo; days for a second look
/** The same step, unless a job would suffer: its goods are bought before the hold is full, and its day is kept. */
function withJobs(state, step) {
	if (!state.jobs.length || step.go === 'governor' || step.go === 'money' || step.key.startsWith('next.sell') || step.act === 'sell') return step;
	for (const j of state.jobs) {
		const left = j.good ? promised(state, j.good) - owned(state, j.good) : 0;
		if (left > 0 && canBuy(state, j.good, left, hold(state)).n === left && quote(state, j.good, left, 'buy') < j.pay) return { key: 'next.jobBuy', vars: { n: left, good: j.good, port: j.to }, go: 'market', good: j.good, act: 'buy', n: left, to: j.to };
	}
	if (step.go !== 'map') return step;
	const jobs = state.jobs.filter(j => !j.good || owned(state, j.good) >= j.n), days = (a, b) => voyageDays(state, b, a), at = (port, day) => schedule({ at: port, day, jobs, days });
	const now = at(state.at, state.day), first = jobs.find(j => j.id === now.order[0]);
	if (!first || first.kind === 'bounty' || !now.ok || !reach(state).includes(first.to) || at(step.to, state.day + voyageDays(state, step.to)).ok) return step;
	return sail('next.jobSail', first.to, { port: first.to });
}

/** The first step of a trade that is only selling, or null. */
const selling = (state, next) => { const step = tradeStep(state, undefined, null, next); return step.key.startsWith('next.sell') ? step : null; };
/** The next step of chapter 2: jobs that can be closed, the loan, then the story; before that, what opens the Atlantic. */
function secondStep(state) {
	const at = state.at, cargo = Object.fromEntries(Object.entries(state.cargo).map(([g, c]) => [g, c.n]));
	if (ready(state.jobs, { at, day: state.day, cargo }).length) return { key: 'next.job', vars: {}, go: 'governor' };
	let step = onward(state, cargo);
	const goal = step.go === 'map' ? step.to : step.act !== 'sell' && !step.key.startsWith('next.sell') ? step.to : null, far = goal && goal !== at && ['asia', 'bay'].includes(regionOf(goal)) && !['asia', 'bay'].includes(regionOf(at));
	if (far) { // the East is a long way from help: who arrives there with nothing cannot begin
		const need = Math.round(dayCost(state) * RESERVE.days + RESERVE.coins);
		if (capital(state) < need) { const near = goals(state).filter(p => !['asia', 'bay'].includes(regionOf(p))); step = { ...tradeStep(state, near), aim: { kind: 'east', coins: need, short: need - capital(state) } }; }
	}
	if (!step.key.startsWith('next.sell') && step.act !== 'sell' && step.go !== 'governor') { const ship = burden(state); if (ship) return { key: 'next.sellShip', vars: { ship: ship.id, ...(onlyFirst(state, ship) && { first: true }) }, go: 'shipyard' }; }
	return loanDue(state, step) ? { key: 'next.loan', vars: {}, go: 'money' } : loanAway(state, step);
}
/** The step without the loan: what opens the Atlantic, then the story. */
function onward(state, cargo) {
	const at = state.at, sell = selling(state);
	if (!atlantic(state)) {
		if (sell) return sell;
		const p = atlanticPlan(state), aim = (kind, coins) => ({ kind, coins, keep: SEA_KEEP, short: Math.max(0, coins + SEA_KEEP - state.coins) });
		if (!p.licence) {
			if (state.coins >= LICENCE.cost + SEA_KEEP) return p.can ? { key: 'next.licence', vars: {}, go: 'governor' } : towards(state, 'next.licenceAt', LICENCE.port);
			return { ...tradeStep(state), aim: aim('licence', LICENCE.cost) };
		}
	}
	if (!atlanticPlan(state).ship) {
		if (sell) return sell;
		// With a full fleet one ship has to go first. We sell her where the new one is built, and count her coins.
		const type = 'fluyt', price = TYPES[type].price, spare = spareShip(state), have = state.coins + (spare?.coins ?? 0);
		if (have >= price + OCEAN_KEEP && spare?.stop && yard(state).some(y => y.type === type)) return tradeStep(state); // the cargo aboard needs all four: first it has to be sold
		if (have >= price + OCEAN_KEEP) return yard(state).some(y => y.type === type) ? spare ? { key: 'next.sellShip', vars: { ship: spare.id, type }, go: 'shipyard' } : { key: 'next.ship', vars: { ship: type }, go: 'shipyard' } : towards(state, 'next.shipAt', reach(state).filter(p => TYPES[type].yards.includes(p) && (inAmericas(at) || !inAmericas(p))).sort((a, b) => voyageDays(state, a) - voyageDays(state, b))[0]);
		return { ...tradeStep(state), aim: { kind: 'ship', coins: price, keep: OCEAN_KEEP, short: price + OCEAN_KEEP - have, ...(spare && { sale: { id: spare.id, coins: spare.coins } }) } };
	}
	const step = storyStep(state);
	if (!step) return tradeStep(state);
	if (state.saga) return storyGuide(state, step, guideBy(state));
	if (step.go === 'governor') return step;
	if (step.go === 'market') {
		if (step.key === 'next2.sell') {
			// what is dearest here, against the best other port, goes first
			const share = g => quote(state, g, spare(state, g), 'sell') / Math.max(1, ...goals(state).map(p => there(state, p, g, spare(state, g))));
			const have = EUROPEAN.filter(g => spare(state, g)).map(g => ({ g, share: share(g) })).sort((a, b) => b.share - a.share)[0]?.g;
			if (have) return { ...step, key: owned(state, 'clocks') ? 'next2.sellKeep' : step.key, good: have, act: 'sell' };
			const cheap = EUROPEAN.filter(g => canBuy(state, g, 1, hold(state)).n).sort((a, b) => quote(state, a, 1, 'buy') - quote(state, b, 1, 'buy'))[0];
			if (cheap) return { ...step, key: owned(state, 'clocks') ? 'next.buyKeep' : 'next.buyAny', good: cheap, act: 'buy', n: step.vars.n, vars: { good: cheap, n: step.vars.n } };
			return tradeStep(state);
		}
		if (canBuy(state, 'clocks', 1, hold(state)).n) return { ...step, good: 'clocks', act: 'buy', n: 1 };
		return selling(state, step.to) ?? tradeStep(state, undefined, null, step.to);
	}
	if (inAmericas(step.to) && !inAmericas(at)) {
		// A crossing takes weeks: with a thin purse we trade here first, and we load where the ocean's cargo is cheap.
		if (purse(state) < OCEAN_KEEP) return tradeStep(state, reach(state).filter(p => !inAmericas(p)));
		if (LOADING.from.includes(at)) return towards(state, 'next.loadAt', LOADING.port);
	}
	return reach(state).includes(step.to) ? towards(state, step.key, step.to, state.story2.id === 'clock' ? 'clocks' : null, step.vars) : tradeStep(state);
}
/** Coins that should stay for cargo after the licence or a ship. */
const SEA_KEEP = 250, OCEAN_KEEP = 650;
const purse = state => state.coins + Object.values(state.cargo).reduce((n, c) => n + c.paid, 0);
