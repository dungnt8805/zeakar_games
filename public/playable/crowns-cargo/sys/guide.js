// "Next" for the stories of sys/saga.js: every kind of task becomes one step that can be done now. What a task needs is said by the story (step.*); how trade gets us there is decided here.
import { GOODS, WORK } from '../data/world.js';
import { STORE } from '../data/places.js';
import { offers, jobWarnings, missing, storeHere, storePlan } from './actions.js';
import { canBuy, forecastSteps, owned, quote, used } from './market.js';
import { hold, upgradePlan } from './ship.js';
import { goals, voyageDays, wayCost } from './ports.js';
import { nextStep, storyOnly } from './quests.js';
import { book, justRead, storyHere, storyStop } from './saga.js';
import { yard } from './ship.js';
import { choices, plan } from './voyage.js';

/**
 * The step that the port shows. The page and every simulation ask here, so that both speak of the same thing.
 * It is nextStep, with one exception: right after a heavy scene, while the player has done nothing yet, the story stands there instead of a tip for trade, if its step can be done now.
 * @returns {object} quiet = the exception
 */
export function shownStep(state) {
	const next = nextStep(state);
	if (!justRead(state) || !(next.aim || TIP.test(next.key))) return next;
	const story = storyOnly(state);
	return story && ready(state, story) ? { ...story, quiet: true } : next;
}
/** Advice that earns or spends money. Not what cannot wait: work ashore, a repair, a debt, a job. */
const TIP = /^next2?\.(buy|sell|sail|upgrade|ship|licence|back)/;
/** Can this step of the story be done now, with what we have? Paying and buying need a sum, and that is what nextStep works out. */
function ready(state, step) {
	const b = book(state), { choice, task } = b.tale.beats[b.story.id] ?? {};
	if (step.go === 'map') { // the crew has to be paid on the way, and nobody sails to a debt with too few coins, or without the goods that are wanted there; a store can be filled with what its port sells
		const means = b.story.stage === 'active' && (task.kind === 'pay' ? task.count - b.story.sold : task.kind === 'store' ? task.count * 20 : ['sell', 'bring', 'load', 'guns'].includes(task.kind) ? Infinity : 0);
		return choices(state).includes(step.to) && state.coins >= wayCost(state, step.goal ?? step.to) + Number(means);
	}
	const here = step.go === 'governor' && storyHere(state);
	if (!here || here.stage === 'pay') return false;
	const asks = choice && (choice.at === 'report') === (here.stage === 'report');
	return here.stage === 'offer' || !asks || Object.keys(choice.options).some(k => !storyStop(state, k));
}

/** Coins that stay for cargo when a story wants money: small at home, larger on the ocean. */
export const KEEP = { home: 160, sea: 700 };
const keepOf = state => (state.quest.id === 'done' ? KEEP.sea : KEEP.home);
const sum = a => a.reduce((x, y) => x + y, 0);

/**
 * @param {object} state @param {object} step what the story says
 * @param {{trade: (ports?: string[], keep?: string[]) => object, towards: (key: string, port: string, keep?: string[]) => object}} by advice for trade (sys/quests.js)
 */
export function storyGuide(state, step, by) {
	const next = ashore(state, advice(state, step, by));
	return next.key.startsWith('step.') ? { ...next, vars: { ...step.vars, ...next.vars } } : next; // the lines of the story name people and numbers that only the story knows
}
/**
 * With an empty purse no voyage goes out that should lose more than a sale here: the good that loses least by it is sold, and the coins work again.
 * What the story wants brought somewhere stays aboard, and so do the goods of a job.
 */
function ashore(state, next) {
	if (next.go !== 'map' || state.coins >= Math.max(WORK.below, wayCost(state, next.to))) return next;
	const b = book(state), { task } = b.tale.beats[b.story.id], kept = ['bring', 'load'].includes(task.kind) ? task.goods ?? [task.good] : [], way = plan(state, next.to);
	const out = way.lines.filter(l => !kept.includes(l.good) && !state.jobs.some(j => j.good === l.good) && !today(state, l.good, 1)).map(l => ({ ...l, here: quote(state, l.good, l.n, 'sell') }));
	const here = out.reduce((n, l) => n + l.here - l.paid, 0), there = out.reduce((n, l) => n + l.get - l.paid, 0) - way.cost;
	if (!out.length || there >= 0 || there >= here) return next;
	const { good } = out.sort((a, c) => (a.get - a.here) - (c.get - c.here))[0];
	return { key: 'next.sellWages', vars: { good }, go: 'market', good };
}
/** Have we bought (1) or sold (-1) this good here today? */
const today = (state, good, sign) => { const p = state.push[state.at]?.[good]; return !!p && p.day === state.day && p.units * sign > 0; };
function advice(state, step, by) {
	const b = book(state), { task } = b.tale.beats[b.story.id], at = state.at, open = goals(state), need = task.goods ?? (task.good ? [task.good] : []);
	const go = (port, keep = []) => (open.includes(port) ? { ...by.towards(step.key, port, keep), ...(null) } : by.trade());
	const have = need.reduce((n, g) => n + owned(state, g), 0), spare = g => Math.max(0, owned(state, g) - state.jobs.reduce((n, j) => n + (j.good === g ? j.n : 0), 0));
	if (step.go === 'governor' && step.key === 'step.jobs') return jobStep(state, step, task, by);
	if (step.key === 'step.pay') {
		const left = step.vars.n, end = b.tale.beats[b.story.id].next === 'done', spare = state.coins - (end && state.coins >= left + KEEP.home ? KEEP.home : keepOf(state)); // the last payment ends the story: nothing has to work after it
		return spare >= Math.min(left, 100) ? { ...step, pay: Math.min(left, spare) } : { ...by.trade(), aim: { kind: 'story', coins: left, keep: keepOf(state), short: Math.min(left, 100) - spare } };
	}
	if (step.go === 'governor') return step;
	if (b.story.stage === 'report') return go(step.to);
	if (task.kind === 'sell') {
		const ports = task.ports ?? [b.tale.beats[b.story.id].to];
		if (ports.includes(at)) {
			const goods = need.filter(g => owned(state, g) && (!task.profit || quote(state, g, owned(state, g), 'sell') > state.cargo[g].paid)).sort((a, c) => owned(state, c) - owned(state, a)), good = goods[0];
			if (good) return { ...step, vars: { ...step.vars, n: Math.min(step.vars.n, sum(goods.map(g => owned(state, g)))) }, go: 'market', good, act: 'sell' }; // only what is aboard: "sell 60" with three in the hold is no step
		}
		// load what the task counts, for a port where it counts
		const loads = ports.filter(p => open.includes(p)).flatMap(p => need.filter(g => !today(state, g, -1)).map(g => gain(state, g, p, need.length === 1 ? step.vars.n - have : 0))).filter(l => l.n > 0).sort((a, c) => c.sum - a.sum)[0];
		if (loads) return { key: 'next.buy', vars: { good: loads.good, port: loads.port }, go: 'market', good: loads.good, act: 'buy', n: loads.n, to: loads.port };
		// Aboard already: to the port of the task that pays most for it, if that counts there. Goods that bring no profit in any of them are cargo like any other, and trade alone decides about them.
		const aboard = need.filter(g => owned(state, g)), brings = (p, g) => forecastSteps(state, p, g, owned(state, g), state.day + voyageDays(state, p)).reduce((a, x) => a + x, 0) - (task.profit ? state.cargo[g].paid : 0);
		const bound = ports.filter(p => open.includes(p)).map(p => ({ p, most: Math.max(...aboard.map(g => brings(p, g))) })).filter(x => x.most > 0).sort((a, c) => c.most - a.most)[0]?.p;
		if (bound) return by.towards(step.key === 'step.sell' ? 'step.sellAt' : step.key, bound, need);
		const maker = need.map(g => GOODS[g].maker).find(p => open.includes(p));
		return !aboard.length && need.length < 3 && maker ? by.towards('step.go', maker) : by.trade();
	}
	if (task.kind === 'bring' || task.kind === 'load') {
		const { to } = b.tale.beats[b.story.id], more = task.count - have;
		if (more <= 0) return go(to, need);
		const all = good => quote(state, good, more, 'buy') / more; // each, for all of them: the notes only know the price of the first one, so it is raised in the same way before we compare
		const where = [at, ...open].flatMap(p => need.map(good => ({ p, good, each: p === at ? all(good) : (state.seen[p]?.asks?.[good] ?? Infinity) * all(good) / quote(state, good, 1, 'buy') }))).sort((a, c) => a.each - c.each)[0];
		// Goods that we have collected go again when the purse is too small for the rest, and the words say why. Not where they are wanted, once more than half is aboard.
		const kept = at === to && have > task.count / 2 ? need : null, trade = keep => { const x = by.trade(undefined, kept ?? keep); return x.go === 'market' && x.key.startsWith('next.sell') && need.includes(x.good) ? { ...x, key: 'next.sellFirst', vars: { ...x.vars, n: task.count } } : x; };
		const poor = state.coins < where.each * more + 60; // what we have of them may be sold again: all at once is cheaper than stuck
		const here = need.map(good => ({ good, each: all(good) })).sort((a, c) => a.each - c.each)[0];
		if (here.each <= where.each * 1.15 || here.each * more * 1.2 <= b.tale.beats[b.story.id].coins || (at === to && here.each <= where.each * 1.3)) {
			const n = canBuy({ ...state, coins: Math.max(0, state.coins - (task.kind === 'load' ? 60 : 200)) }, here.good, more, hold(state)).n;
			if (n === more && !(state.push[at]?.[here.good]?.day === state.day && state.push[at][here.good].units < 0)) return { ...step, key: 'step.bring', vars: { n: more, port: to }, go: 'market', good: here.good, act: 'buy', n, to };
			// The purse would do, but the hold is full of goods meant for elsewhere: what loses least here makes room.
			const short = more - (hold(state) - used(state));
			if (short > 0 && n < more && state.coins >= here.each * more + 200) { const out = Object.keys(state.cargo).filter(g => !need.includes(g) && spare(g) > 0).map(good => { const n = spare(good), get = quote(state, good, n, 'sell'); return { good, enough: n >= short, lost: Math.max(...open.map(p => forecastSteps(state, p, good, n, state.day + voyageDays(state, p)).reduce((a, x) => a + x, 0))) - get }; }).sort((a, c) => c.enough - a.enough || a.lost - c.lost)[0]; if (out) return { key: 'next.sellRoom', vars: { good: out.good, n: more, want: here.good }, go: 'market', good: out.good }; }
			return trade(poor ? [] : need);
		}
		if (poor) return trade();
		return by.towards('step.go', where.p, need);
	}
	if (step.go === 'shipyard') { // guns
		const plans = state.ships.map(s => ({ id: s.id, ...upgradePlan(state, 'guns', s.id) })).filter(p => p.cost !== null).sort((a, c) => a.cost / (a.next - a.now) - c.cost / (c.next - c.now)), up = plans[0];
		if (up && state.coins >= up.cost + keepOf(state)) return { ...step, vars: { ...step.vars, kind: 'guns' }, id: up.id };
		const ship = yard(state).find(y => ['brigantine', 'frigate'].includes(y.type) && !y.stop && state.coins >= y.cost + keepOf(state));
		if (!up && ship) return { ...step, vars: { ...step.vars, ship: ship.type } };
		return { ...by.trade(), aim: { kind: 'guns', coins: up?.cost ?? 1900, keep: keepOf(state), short: (up?.cost ?? 1900) + keepOf(state) - state.coins } };
	}
	if (step.go === 'warehouse') {
		const store = storeHere(state), room = STORE.room[store.size], all = sum(Object.values(store.goods).map(c => c.n)), left = Math.max(0, task.count - all), plan = storePlan(state);
		if (room < task.count && plan.next) return state.coins >= plan.next.cost + keepOf(state) ? { ...step, act: 'enlarge' } : { ...by.trade(), aim: { kind: 'store', coins: plan.next.cost, keep: keepOf(state), short: plan.next.cost + keepOf(state) - state.coins } };
		const good = Object.keys(state.cargo).sort((a, c) => state.cargo[a].paid / state.cargo[a].n - state.cargo[c].paid / state.cargo[c].n)[0];
		if (good) return { ...step, act: 'put', good, n: Math.min(left, owned(state, good)) };
		const cheap = ['salt', 'pepper', 'sugar', 'wine', 'oil', 'cloth'].map(g => ({ g, n: canBuy(state, g, left, hold(state)).n, cost: 0 })).map(x => ({ ...x, cost: x.n ? quote(state, x.g, x.n, 'buy') / x.n : Infinity })).filter(x => x.n).sort((a, c) => a.cost - c.cost)[0];
		return cheap && state.coins - quote(state, cheap.g, cheap.n, 'buy') >= 60 ? { ...step, key: 'step.store', go: 'market', good: cheap.g, act: 'buy', n: cheap.n, to: at } : by.trade();
	}
	if (step.go === 'tavern') return step;
	// to sea: one of several ports, or the one where the task ends
	if (step.any) { const ports = step.any.filter(p => open.includes(p)); return ports.length ? { ...by.trade(ports), story: step.key } : by.trade(); }
	return go(step.to);
}
/** What a load of this good should earn in a port. least = units that the task still wants: up to them the whole load has to pay, not each unit, so that the last one needs no voyage of its own. */
function gain(state, good, port, least = 0) {
	const have = owned(state, good), able = canBuy({ ...state, coins: Math.max(0, state.coins - 40) }, good, hold(state) - used(state), hold(state)).n, out = forecastSteps(state, port, good, have + able, state.day + voyageDays(state, port));
	let n = 0, sumOf = 0;
	while (n < able) { const c = quote(state, good, n + 1, 'buy') - (n ? quote(state, good, n, 'buy') : 0); if (out[have + n] <= c * 1.05) break; sumOf += out[have + n] - c; n++; }
	for (let more = n, all = sumOf; n && more < Math.min(able, least);) { more++; all = out.slice(have, have + more).reduce((a, x) => a + x, 0) - quote(state, good, more, 'buy'); if (more === least && all > quote(state, good, more, 'buy') * 0.05) { n = more; sumOf = all; } }
	return { good, port, n, sum: sumOf };
}
/** A job for one of the ports of the task: take it here, or bring the one we have to its end. */
function jobStep(state, step, task, by) {
	const counts = j => j.kind !== 'bounty' && task.ports.includes(j.to), mine = state.jobs.filter(j => counts(j) && j.to !== state.at && (!j.good || owned(state, j.good) >= j.n)); // goods that were lost on the way: withJobs buys them again where that pays
	if (mine.length) return by.towards('step.go', mine[0].to);
	const copy = { ...state, boards: { ...state.boards } }, job = offers(copy).filter(counts).find(j => !jobWarnings(copy, j).length && (j.kind !== 'deliver' || state.coins > missing(copy, j) + 200));
	return job ? { ...step, id: job.id } : by.trade(goals(state).filter(p => task.ports.includes(p)));
}
