// The governors' boards: jobs offered, taken, kept and broken. Pure rules: plain values in, new values out.
import { JOBS } from '../data/jobs.js';
import { ROGUES } from '../data/places.js';
import { between, stream } from '../core/rng.js';

/**
 * @typedef {{id: string, kind: 'deliver' | 'passenger' | 'letter' | 'bounty', from: string, to: string, pay: number, last: number, until: number, good?: string, n?: number, each?: number, usual?: number, who?: number | string}} Job
 * last = last day on which it can be kept; until = last day on which it can still be accepted here. Nothing in an offer changes after it was made.
 * @typedef {{serial: number, slots: ({job: Job} | {empty: number})[]}} Board  empty = the day since when the place is free
 * @typedef {(from: string, to: string) => number} Days  the usual days of a voyage, without the pilot's help
 */
export const newBoard = () => ({ serial: 0, slots: [] });
/** What stands on the board, without looking at the day. */
export const offersOn = board => board.slots.filter(s => s.job).map(s => s.job);

const five = x => Math.round(x / 5) * 5;

/**
 * One new offer. ports = where the captain can sail now; makes = goods made here; price(port, good) = the usual price there.
 * @param {{seed: number, port: string, day: number, ports: string[], days: Days, makes: string[], price: (port: string, good: string) => number, hold: number, level: number, bounties?: string[]}} ctx
 * @returns {Job | null}
 */
function make(ctx, serial, others) {
	const { port, day, days, level } = ctx, r = stream(`${ctx.seed}|job|${port}|${serial}`), id = `${port}.${serial}`;
	const who = (ctx.bounties ?? []).find(x => ROGUES[x].from === port && !others.some(o => o.who === x));
	if (who) return { id, kind: 'bounty', from: port, to: port, who, pay: ROGUES[who].pay, until: day + JOBS.open, last: day + JOBS.open + JOBS.bounty.days };
	const all = ctx.ports.filter(p => p !== port && !others.some(o => o.to === p && o.kind !== 'bounty')), near = all.filter(p => days(port, p) <= JOBS.near);
	const pool = near.length && r() < JOBS.chanceNear ? near : all;
	if (!pool.length) return null;
	const to = pool[Math.floor(r() * pool.length)], goods = ctx.makes.filter(g => !others.some(o => o.good === g));
	let kind = JOBS.kinds[Math.floor(r() * JOBS.kinds.length)];
	if (kind === 'deliver' && !goods.length) kind = 'letter';
	const rule = JOBS[kind], direct = days(port, to), until = day + JOBS.open + Math.floor(r() * 6), last = until + Math.ceil(direct * rule.times) + rule.plus;
	if (kind !== 'deliver') {
		let person = 1 + Math.floor(r() * rule.people);
		for (let i = 1; i < rule.people && others.some(o => o.kind === kind && o.who === person); i++) person = person % rule.people + 1; // nobody stands on the board twice, or on it and aboard
		return { id, kind, from: port, to, who: person, pay: five((rule.pay + rule.payDay * direct) * (1 + JOBS.levelPay * level)), until, last };
	}
	const good = goods[Math.floor(r() * goods.length)], usual = Math.round(ctx.price(to, good)), value = between(r(), rule.value) * (1 + rule.valueLevel * level);
	const n = Math.max(rule.units[0], Math.min(rule.units[1], Math.floor(ctx.hold * rule.holdShare), Math.round(value / usual)));
	const pay = five(n * usual * (1 + rule.over + rule.overLevel * level));
	return { id, kind, from: port, to, good, n, pay, each: Math.floor(pay / n), usual, until, last };
}

/** The board on the day the captain looks at it. Offers that stand there stay as they are; only lapsed and empty places are filled. */
export function refresh(board, ctx) {
	let { serial } = board;
	const slots = Array.from({ length: JOBS.offers }, (_, i) => board.slots[i] ?? { empty: -JOBS.fresh }).map(s => (s.job && ctx.day > s.job.until ? { empty: s.job.until } : s));
	for (let i = 0; i < slots.length; i++) {
		if (slots[i].job || ctx.day < slots[i].empty + JOBS.fresh) continue;
		const job = make(ctx, serial++, [...slots.filter(s => s.job).map(s => s.job), ...(ctx.taken ?? [])]);
		slots[i] = job ? { job } : { empty: ctx.day };
	}
	return { serial, slots };
}

/** All orders in which the ports can be visited. At most three jobs and one offer: 24. */
const orders = list => (list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map(rest => [x, ...rest])));
/** Where a job takes us: a bounty means a voyage between its two ports. */
const legs = job => (job.kind === 'bounty' ? [ROGUES[job.who].route, [...ROGUES[job.who].route].reverse()] : [[job.to]]);
/**
 * Can all these jobs be kept from here? Counts only days at sea, in the best order.
 * @param {{at: string, day: number, jobs: Job[], days: Days}} plan
 * @returns {{ok: boolean, spare: number, order: string[]}} spare = days to spare for the tightest one, negative when one must fail
 */
export function schedule({ at, day, jobs, days }) {
	let best = { ok: true, spare: Infinity, order: [] };
	if (!jobs.length) return best;
	best = { ok: false, spare: -Infinity, order: [] };
	const walk = (rest, here, now, spare, path) => {
		if (spare < best.spare) return;
		if (!rest.length) { if (spare > best.spare) best = { ok: spare >= 0, spare, order: path }; return; }
		const [job, ...later] = rest;
		for (const way of legs(job)) {
			let place = here, when = now;
			for (const p of way) if (p !== place) { when += days(place, p); place = p; }
			walk(later, place, when, Math.min(spare, job.last - when), [...path, job.id]);
		}
	};
	for (const order of orders(jobs)) walk(order, at, day, Infinity, []);
	return best;
}

/**
 * What the captain should know before the hand-shake, the worst first. full = three jobs already; late = cannot be kept with those taken (or at all);
 * tight = few days to spare; room = the goods of all jobs do not fit into the ships; coins = the goods cost more here than the purse holds.
 * @param {Job} offer
 * @param {{at: string, day: number, taken: Job[], days: Days, hold: number, coins: number, cost?: number}} ctx cost = what the missing goods cost here today
 * @returns {{key: 'full' | 'lapsed' | 'late' | 'alone' | 'tight' | 'room' | 'coins', vars: object}[]}
 */
export function warnings(offer, { at, day, taken, days, hold, coins, cost = 0 }) {
	const out = [], add = (key, vars = {}) => out.push({ key, vars });
	if (taken.length >= JOBS.taken) add('full', { n: JOBS.taken });
	if (day > offer.until) add('lapsed');
	const single = schedule({ at, day, jobs: [offer], days }), all = schedule({ at, day, jobs: [...taken, offer], days });
	if (!single.ok) add('alone'); else if (!all.ok) add('late'); else if (all.spare < JOBS.tight) add('tight', { n: all.spare });
	const need = [...taken, offer].reduce((sum, j) => sum + (j.n ?? 0), 0);
	if (offer.kind === 'deliver' && need > hold) add('room', { n: need, of: hold });
	if (offer.kind === 'deliver' && cost > coins) add('coins', { n: cost });
	return out;
}
/** Accepts an offer. sure = the captain has read the warning that it cannot be kept. @returns {{board: Board, taken: Job[]} | null} */
export function takeJob(board, id, ctx, sure = false) {
	const job = offersOn(board).find(j => j.id === id);
	if (!job) return null;
	const stops = warnings(job, ctx).map(w => w.key);
	if (stops.includes('full') || stops.includes('lapsed') || (!sure && (stops.includes('late') || stops.includes('alone')))) return null;
	return { board: { ...board, slots: board.slots.map(s => (s.job?.id === id ? { empty: ctx.day } : s)) }, taken: [...ctx.taken, job] };
}

/** Which jobs can be closed here and now. cargo = units aboard by good. Letters and passengers are at once at their goal, goods are handed over by the captain. */
export const ready = (taken, { at, day, cargo = {} }) => taken.filter(j => j.kind !== 'bounty' && j.to === at && day <= j.last && (j.kind !== 'deliver' || (cargo[j.good] ?? 0) >= j.n));
/**
 * Closes one job. @returns {{taken: Job[], job: Job, take: Record<string, number>, standing: Record<string, number>} | null} take = goods handed over; the pay stands in job.pay
 */
export function keep(taken, id, here) {
	const job = ready(taken, here).find(j => j.id === id);
	return job ? { taken: taken.filter(j => j.id !== id), job, take: job.kind === 'deliver' ? { [job.good]: job.n } : {}, standing: { [job.from]: JOBS.kept, ...(job.kind === 'letter' && { [job.to]: JOBS.kept }) } } : null; // the governor who gets a letter remembers us too
}
/** Jobs whose last day is over. Call it after ready() has been dealt with. @returns {{taken: Job[], broken: Job[], standing: Record<string, number>}} */
export function lapse(taken, day) {
	const broken = taken.filter(j => day > j.last), standing = {};
	for (const j of broken) standing[j.from] = (standing[j.from] ?? 0) - JOBS.broken;
	return { taken: taken.filter(j => day <= j.last), broken, standing };
}

/** Named pirates that still have a price on their heads. beaten = ids; storyDone = ids of finished story beats */
export const openBounties = (beaten, storyDone, taken = []) => Object.keys(ROGUES).filter(id => !beaten.includes(id) && (!ROGUES[id].after || storyDone.includes(ROGUES[id].after)) && !taken.some(j => j.who === id));
/** The pirate we hunt waits on every voyage between his two ports, if we can still be there in time. @returns {{job: Job, enemies: object[], hard: number} | null} */
export function hunted(taken, { from, to, day }) {
	const job = taken.find(j => j.kind === 'bounty' && day <= j.last && ROGUES[j.who].route.includes(from) && ROGUES[j.who].route.includes(to) && from !== to);
	return job ? { job, enemies: [ROGUES[job.who].ship], hard: ROGUES[job.who].hard } : null;
}
/** After the battle: the bounty is ours if the pirate was sunk or boarded. It is paid at once, whatever the day of the next port. */
export function caught(taken, { sunk = [], boarded = [] }) {
	const job = taken.find(j => j.kind === 'bounty' && [...sunk, ...boarded].includes(ROGUES[j.who].ship.id));
	return job ? { taken: taken.filter(j => j.id !== job.id), job, standing: { [job.from]: JOBS.kept } } : null;
}
