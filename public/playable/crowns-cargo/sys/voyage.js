// Going to sea: the plan on the chart, meetings with pirates, and what comes of them. Pure rules.
import { HUNT, PORT_IDS, regionOf } from '../data/world.js';
import { ASIA_PIRATES, BAY, WATER } from '../data/asia.js';
import { captainOf, foresees } from './captains.js';
import { FLEET, PIRATES, TOWED, TYPES } from '../data/ship.js';
import { ROGUES } from '../data/places.js';
import { huntFoes, MAGPIE } from '../data/quests.js';
import { between, hash, stream } from '../core/rng.js';
import { mightFor } from './battle.js';
import { odds } from './odds.js';
import { intelOf } from './battle-intel.js';
import { asianPirates, mightForOdds } from './battle-fit.js';
import { caught, hunted as bountyOn, keep, ready } from './jobs.js';
import { battleEffects, fleeWith, jobExtra } from './places.js';
import { folkArrived } from './folk.js';
import { book, ofStory, storyArrived, storyFought, storyJobKept, storyKeeps, storyMeeting, storyPrize, storyShown, storyTurned, storyWantsPirates, storyWon } from './saga.js';
import { addStanding, daysPass } from './days.js';
import { forecast, hearNews, note, owned, priceAt, used } from './market.js';
import { flag, guns, hold, hullMax, nameKey, sailsMax, shipArt, speed, strength } from './ship.js';
import { chapter2, dayCost, openPorts, reach, route, stopFor, voyageDays, wagesFor, wayCost } from './ports.js';

export { route } from './ports.js';
export const letterAboard = state => state.quest.id === 'letters' && state.quest.stage === 'active';
/** Who certainly waits on this voyage: the story first, then a pirate we hunt. */
function waiting(state, to) {
	const story = storyMeeting(state, to);
	if (story) return story;
	const day = state.day + voyageDays(state, to), wanted = bountyOn(state.jobs, { from: state.at, to, day });
	return wanted && { kind: 'bounty', who: wanted.job.who, at: 0.5, enemies: wanted.enemies, hard: wanted.hard, options: ['fight', 'turn'] };
}
const hunted = state => letterAboard(state) && !state.quest.stopped;
/** Do ordinary pirates leave us alone for a while? */
export const spared = state => (state.losses ?? 0) >= PIRATES.spare.after;
/** The first voyages are quiet; the letter brings one certain meeting; after a meeting or a few voyages there are pirates as usual. */
export const riskOf = (state, to) => (to === 'cape' || hunted(state) || waiting(state, to) || storyWantsPirates(state, to) ? 1 : state.met || state.trips >= PIRATES.quiet ? route(state.at, to).risk * (spared(state) ? PIRATES.spare.share : 1) : 0);

/** The voyage as the captain expects it; to a port behind Table Bay it is the whole way, with the call there (stopFor in sys/ports.js). gain = sale of the cargo there, less what it cost and less the running costs. */
export function plan(state, to) {
	const hunt = to === 'cape', way = hunt ? { days: HUNT.days, via: HUNT.via[state.at] } : { days: voyageDays(state, to), via: route(state.at, to).via }, day = state.day + way.days;
	const lines = hunt ? [] : Object.entries(state.cargo).map(([good, c]) => ({ good, n: c.n, paid: c.paid, get: forecast(state, to, good, c.n, day) }));
	const cost = hunt ? way.days * dayCost(state) : wayCost(state, to);
	return { to, hunt, via: way.via, days: way.days, day, risk: riskOf(state, to), cost, lines, gain: lines.reduce((sum, l) => sum + l.get - l.paid, 0) - cost };
}
/**
 * The same voyage with the jobs aboard that end on it: passengers, letters, and goods that are handed over instead of sold.
 * @param {object} p from plan() or onward()
 * @returns {object} p with `jobs` {job, pay}, and with their pay in `gain`
 */
export function withPay(state, p) {
	if (p.hunt) return { ...p, jobs: [] };
	const calls = { [p.to]: p.day, ...(p.lines.some(l => l.port) && { [BAY]: state.day + voyageDays(state, BAY) }) }, given = {}, jobs = [];
	for (const job of state.jobs) {
		if (job.kind === 'bounty' || !(calls[job.to] <= job.last)) continue;
		if (job.kind === 'deliver') { if (owned(state, job.good) - (given[job.good] ?? 0) < job.n) continue; given[job.good] = (given[job.good] ?? 0) + job.n; }
		jobs.push({ job, pay: job.pay + jobExtra(job.pay, state.officers) });
	}
	const lines = p.lines.map(l => { const n = l.n - (given[l.good] ?? 0), to = l.port ?? p.to; return n === l.n ? l : { ...l, n, paid: l.paid * n / l.n, get: n ? forecast(state, to, l.good, n, calls[to]) : 0 }; });
	const paid = p.lines.reduce((sum, l) => sum + l.paid, 0); // also for what is handed over
	return { ...p, lines: lines.filter(l => l.n), jobs, gain: lines.reduce((sum, l) => sum + l.get, 0) + jobs.reduce((sum, j) => sum + j.pay, 0) - paid - p.cost };
}
/**
 * Table Bay is only a stop for most cargo. The whole way: to the port of "Next" behind it (goal), or to the best one, every good sold where it brings more, there or on the beach, and the wages of the whole way.
 * @returns {object | null} like plan(), with a port in every line; null when no good aboard should go on, when the beach alone is better, or when the Bay is no stop from here
 */
export function onward(state, goal = null) {
	const ports = openPorts(state).filter(p => p !== state.at && p !== BAY && stopFor(state.at, p) === BAY);
	if (state.at === BAY || !ports.length || !Object.keys(state.cargo).length) return null;
	const beach = plan(state, BAY), all = ports.map(to => {
		const p = plan(state, to), lines = p.lines.map((l, i) => (beach.lines[i].get > l.get ? { ...beach.lines[i], port: BAY } : { ...l, port: to }));
		return { ...p, lines, gain: lines.reduce((sum, l) => sum + l.get - l.paid, 0) - p.cost };
	}).filter(p => p.lines.some(l => l.port !== BAY));
	const best = [...all].sort((a, b) => b.gain - a.gain)[0], wanted = all.find(p => p.to === goal), way = wanted?.gain > 0 ? wanted : best;
	return way && way.gain > beach.gain ? { ...way, beach: beach.gain } : null;
}
/** Ports we can sail to now, and the Magpie when we hunt her. */
export const choices = state => [...reach(state), ...(state.quest.id === 'magpie' && state.quest.stage === 'active' && HUNT.via[state.at] ? ['cape'] : [])];

const worth = state => state.coins + Object.entries(state.cargo).reduce((sum, [g, c]) => sum + (c.paid || c.n * priceAt(state, state.at, g, 'sell')), 0);

const fighters = state => state.ships.map(s => ({ sprite: s.type, guns: guns(s) }));
/** Makes enemies as strong as our fleet asks for. */
const OCEAN = PIRATES.ocean.map(type => ({ sprite: type, guns: TYPES[type].guns }));
const EAST = ASIA_PIRATES.fleet.map(type => ({ sprite: type, guns: TYPES[type].guns }));
const strong = (state, enemies, hard, least = null) => { const might = Math.max(mightFor(fighters(state), enemies, hard), least ? mightFor(least, enemies, PIRATES.hard.least) : 0); return enemies.map(e => ({ ...e, might })); };
/** Ordinary pirates are level 2; level 1 is only a first meeting and level 3 only a named captain. */
function enemies(state, r, to) {
	const ready = strength(state), names = PIRATES.names.filter(n => !state.gone?.includes(n)), name = () => `foe.${names.splice(Math.floor(r() * names.length), 1)[0]}`;
	const one = (id, sprite, level) => ({ id, nameKey: name(), sprite, level });
	if (chapter2(state)) {
		const seas = [state.at, to].map(regionOf), east = seas.includes('asia'), ocean = seas.some(r => r !== 'europe'), least = ocean ? OCEAN : null;
		const { fleet } = battleSetup(state, { seed: 1, enemies: [] }); // pirates come as strong as the ships look: officers, keepsakes and the captain's own gift stay an advantage
		if (east) return asianPirates(fleet, r, {}, EAST).map(e => ({ ...e, nameKey: name() }));
		const all = Math.max(...[fighters(state), least ?? []].map(f => f.reduce((n, s) => n + s.guns, 0))) + (ocean ? PIRATES.bolder : 0), fit = PIRATES.groups.filter(g => g.from <= all).slice(-3), group = fit[Math.floor(r() * fit.length)];
		const foes = group.ships.map(([sprite, level], i) => one('abc'[i], sprite, level)); let share = r();
		const [, usual] = PIRATES.odds[ocean ? 'americas' : 'europe'].find(([s]) => (share -= s) < 1e-9), alone = !ocean && fleet.length === 1, target = alone ? PIRATES.odds.alone[0] : usual;
		const might = Math.max(state.losses ? mightFor(fighters(state), foes, PIRATES.odds.beaten) : mightForOdds({ fleet: fleet.map(s => ({ ...s, hull: s.hullMax, sails: s.sailsMax })), enemies: foes }, target, { steps: 4, tries: 10, ...(alone && { most: mightFor(fighters(state), foes, PIRATES.odds.alone[1]) }) }), least ? mightFor(least, foes, PIRATES.hard.least) : 0);
		return foes.map(e => ({ ...e, might }));
	}
	if (ready >= 2 && r() < 0.35) return [one('a', 'brig', 2)];
	if (ready >= 3 && r() < 0.5) return [one('a', 'sloop', 2), one('b', 'sloop', 2)];
	return [one('a', 'sloop', state.met ? 2 : 1)];
}

/** Beyond Europe a single brig is at least a match for the fleets of PIRATES.ocean and ASIA_PIRATES. Are we too weak even for her? Then the chart says so before we sail. */
export function tooWeak(state, to) {
	if (!chapter2(state) || to === 'cape' || riskOf(state, to) === 0) return false;
	const seas = [state.at, to].map(regionOf);
	if (seas.every(x => x === 'europe')) return false;
	const foe = strong(state, [{ id: 'a', nameKey: 'foe.plum', sprite: 'brig', level: 2 }], 0, seas.includes('asia') ? EAST : OCEAN);
	return odds(battleSetup(state, { seed: 1, enemies: foe }), 12) < 0.4;
}

/** Casts off. The state changes only by land(), so a voyage that is broken off never happened. */
export function castOff(state, to) {
	const p = plan(state, to), r = stream(`${state.seed}|trip|${state.trips}|${to}${state.waited ? `|${state.waited}` : ''}`), v = { from: state.at, to, hunt: p.hunt, days: p.days, day: state.day, via: p.via, meeting: null };
	const sure = p.risk === 1;
	if (r() >= p.risk && !sure) return v;
	const wait = !p.hunt && waiting(state, to);
	if (wait) {
		const { options, hard, enemies: foes, ...more } = wait;
		v.meeting = { ...more, options, enemies: strong(state, foes, hard), flee: null, pay: null, seed: hash(`${state.seed}|battle|${state.trips}`), roll: r() };
		return v;
	}
	const letter = !p.hunt && hunted(state), first = !p.hunt && (letter || !state.met), at = p.hunt ? 1 : letter ? 0.6 : 0.3 + r() * 0.4;
	const share = first ? PIRATES.pay.first : PIRATES.pay.share;
	v.meeting = {
		kind: p.hunt ? 'magpie' : letter ? 'first' : 'pirate', at, options: p.hunt ? ['fight', ...(state.quest.tries >= MAGPIE.help ? ['guard'] : []), 'turn'] : ['fight', 'flee', 'pay'],
		enemies: p.hunt ? huntFoes(state.quest) : letter ? PIRATES.first : enemies(state, r, to),
		flee: p.hunt ? null : fleeWith((PIRATES.flee.base + PIRATES.flee.sails * Math.min(...state.ships.map(s => s.sails)) / sailsMax()) * Math.min(1.15, speed(state) ** 2), state.officers),
		pay: p.hunt ? null : Math.max(PIRATES.pay.least, Math.round(worth(state) * share / 5) * 5),
		seed: hash(`${state.seed}|battle|${state.trips}|${state.quest.tries}`), roll: r(),
	};
	return v;
}
/** Who waits on the way, for a captain who sees it before he sails: null = the way is quiet, undefined = this captain cannot know. @returns {{kind: string, enemies: {sprite: string, nameKey: string}[], intel: object[]} | null | undefined} intel: one true sentence for each enemy, say it with intelText(one, t) */
export function ahead(state, to) {
	if (!foresees(state)) return undefined;
	const m = castOff(state, to).meeting;
	return m && { kind: m.kind, enemies: m.enemies.map(({ sprite, nameKey }) => ({ sprite, nameKey })), intel: intelOf(battleSetup(state, m)) };
}
/** May this captain let a day go by, and what does it cost? null = he does not know who waits, so waiting is no use. @returns {number | null} */
export const waitCost = state => (foresees(state) ? dayCost(state) : null);
/** Lets a day go by in port, for the wages of a day at sea: tomorrow other ships are on the way. Only for a captain who sees them. */
export function waitDay(state) {
	const cost = dayCost(state);
	if (!foresees(state) || state.coins < cost) return null;
	state.coins -= cost; state.day++; state.waited = (state.waited ?? 0) + 1;
	const passed = daysPass(state);
	note(state);
	return { cost, news: hearNews(state), ...passed };
}
/** Enemies with fire pots or hooks: the first of them bring a short lesson. */
const inEast = e => ['burner', 'grappler'].includes(e.manner);
/** The battle for sys/battle.js and screens/battle.js. extra.repairs and extra.effects come from the story. */
export const battleSetup = (state, m) => ({
	seed: m.seed,
	fleet: state.ships.map((s, i) => ({ id: s.id, name: s.name ?? undefined, nameKey: nameKey(s), sprite: s.type, art: shipArt(state, s), hull: s.hull, hullMax: hullMax(s), sails: s.sails, sailsMax: sailsMax(), guns: guns(s), repairs: FLEET.repairs + (i ? 0 : m.repairs ?? 0) })),
	effects: battleEffects(state.officers, storyKeeps(state), m.effects ?? {}, captainOf(state).battle ?? {}),
	enemies: m.enemies, hintFirst: !state.fought, hintFleet: state.ships.length > 1 && !state.foughtFleet, hintAsia: !state.foughtEast && m.enemies.some(inEast),
});

/** The meeting is behind us. The letter is only waited for once. */
function past(state, m) { state.met = true; if (m.kind === 'first') state.quest.stopped = true; }
/** Tries to slip away. @returns {boolean} false = they caught us and we have to fight */
export function flee(state, m) {
	if (m.roll >= m.flee) return false;
	past(state, m);
	return true;
}
export function pay(state, m) {
	if (m.pay > state.coins) return false;
	state.coins -= m.pay; past(state, m);
	return true;
}

/** Turns the end of a battle into coins, cargo and damage. @returns {object} what the result card tells */
export function settle(state, v, result) {
	if (state.ships.length > 1) state.foughtFleet = true;
	if (v.meeting.enemies.some(inEast)) state.foughtEast = true;
	const m = v.meeting, r = stream(m.seed ^ 0x5bd1e995), card = { outcome: result.outcome, coins: 0, cargo: [], left: 0, lost: [], port: v.to, sunk: result.sunk.length, boarded: result.boarded.length, away: m.enemies.length - result.sunk.length - result.boarded.length, magpie: v.hunt, kind: m.kind, who: m.who ?? null };
	past(state, m); state.fought = true;
	// A ship that dropped out is not lost: she comes home as a wreck.
	const ends = result.fleet ?? [{ id: flag(state).id, hull: result.hull, sails: result.sails }];
	for (const ship of state.ships) {
		const end = ends.find(e => e.id === ship.id) ?? (ends.length === 1 && ship === flag(state) ? ends[0] : null), max = hullMax(ship);
		if (!end) continue;
		ship.hull = Math.max(end.out ? Math.round(max * TOWED.out) : 1, Math.min(max, Math.round(end.hull)));
		ship.sails = Math.max(0, Math.min(sailsMax(), Math.round(end.sails)));
	}
	if (result.outcome === 'won') delete state.losses; else if (result.outcome === 'lost') state.losses = (state.losses ?? 0) + 1;
	if (result.outcome === 'won') {
		state.won++;
		for (const e of m.enemies) {
			const boarded = result.boarded.includes(e.id), k = (1 + (e.level - 1) * PIRATES.loot.levelBonus) * (e.might ?? 1);
			if (!boarded && !result.sunk.includes(e.id)) continue; // she got away
			if (m.kind === 'pirate') state.gone = [...(state.gone ?? []), e.nameKey.slice(4)].slice(-PIRATES.gone);
			const prize = chapter2(state) ? PIRATES.prize[e.sprite] ?? PIRATES.prize.brig : PIRATES.loot;
			card.coins += Math.round(between(r(), boarded ? prize.boarded : prize.sunk) * k);
			if (!boarded) continue;
			const goods = Object.keys({ wine: 1, salt: 1, oil: 1, cloth: 1, glass: 1 }), good = goods[Math.floor(r() * goods.length)], n = Math.round(between(r(), prize.cargo) * (e.might ?? 1)), take = Math.min(n, hold(state) - used(state));
			card.left += n - take;
			if (take > 0) { const c = state.cargo[good] ??= { n: 0, paid: 0 }; c.n += take; const same = card.cargo.find(x => x.good === good); if (same) same.n += take; else card.cargo.push({ good, n: take }); }
		}
		state.coins += card.coins;
	}
	if (result.outcome === 'lost') {
		if (result.worst?.share >= 0.05) card.worst = { kind: result.worst.kind, n: Math.round(result.worst.share * 100) };
		for (const [good, c] of Object.entries(state.cargo)) {
			const keep = Math.ceil(c.n * TOWED.cargo);
			if (c.n > keep) card.lost.push({ good, n: c.n - keep });
			c.paid = Math.round(c.paid * keep / c.n); c.n = keep;
		}
		for (const ship of state.ships) { ship.hull = Math.max(ship.hull, Math.round(hullMax(ship) * TOWED.hull)); ship.sails = Math.max(ship.sails, Math.round(sailsMax() * TOWED.sails)); }
		card.port = v.hunt ? HUNT.end : m.at >= 0.5 ? v.to : v.from;
	}
	if (v.hunt) {
		card.port = HUNT.end;
		card.book = result.sunk.includes('magpie') || result.boarded.includes('magpie'); // what counts is the Magpie, not the word "won"
		if (result.outcome === 'won' && card.book) state.quest.stage = 'report'; else state.quest.tries++;
		if (result.sunk.includes('escort') || result.boarded.includes('escort')) state.quest.alone = true;
		card.alone = !!state.quest.alone;
	}
	if (m.kind === 'pirate') storyPrize(state, { from: v.from, to: v.to });
	if (ofStory(m)) {
		storyFought(state, result);
		card.done = storyWon(state);
		if (!card.done) card.port = v.from; // after a failed try the voyage ends where it began
	}
	if (m.kind === 'bounty') {
		const got = caught(state.jobs, result);
		card.done = !!got;
		if (got) { card.bounty = got.job.pay + jobExtra(got.job.pay, state.officers); state.coins += card.bounty; state.jobs = got.taken; state.beaten.push(got.job.who); addStanding(state, got.standing); }
	}
	card.hull = flag(state).hull; card.sails = flag(state).sails;
	return card;
}

/**
 * Makes fast in a port. The order matters: the story, jobs that end here by themselves, then jobs that ran out and the loan.
 * cost = what the crew got; short = wages that the purse could not pay. The crew stays all the same.
 * @returns {{cost: number, short: number, days: number, news: object[], kept: {job: object, pay: number}[], broken: object[], late: boolean}}
 */
export function land(state, v, port = v.hunt ? HUNT.end : v.to) {
	const turned = !v.hunt && port === v.from, days = turned ? Math.max(1, Math.round(v.days * v.meeting.at * 2)) : v.days, wages = v.hunt ? days * dayCost(state) : wagesFor(state, days), cost = Math.min(state.coins, wages);
	state.day += days; state.coins -= cost; state.at = port; state.trips++; state.course = null;
	if (state.water && days >= WATER.long) state.water = false;
	if (state.waited) state.waited = 0;
	if (letterAboard(state) && port === 'seville') state.quest.stage = 'report';
	const spoiled = storyArrived(state, { from: v.from, fought: !!v.card });
	folkArrived(state);
	// Letters and passengers have arrived; goods are handed over by the captain (closeJob in sys/actions.js).
	const kept = ready(state.jobs, { at: port, day: state.day }).filter(j => j.kind !== 'deliver').map(j => endJob(state, j.id));
	const passed = daysPass(state);
	note(state);
	return { cost, short: wages - cost, days, news: hearNews(state), kept, spoiled, ...passed };
}
/** Closes a job here and pays it. @returns {{job: object, pay: number} | null} */
export function endJob(state, id) {
	const cargo = Object.fromEntries(Object.entries(state.cargo).map(([g, c]) => [g, c.n])), done = keep(state.jobs, id, { at: state.at, day: state.day, cargo });
	if (!done) return null;
	for (const [good, n] of Object.entries(done.take)) { const c = state.cargo[good], paid = Math.round(c.paid * n / c.n); state.profit -= paid; c.n -= n; c.paid -= paid; if (!c.n) delete state.cargo[good]; }
	const pay = done.job.pay + jobExtra(done.job.pay, state.officers);
	state.jobs = done.taken; state.coins += pay; state.profit += pay;
	addStanding(state, done.standing); storyJobKept(state);
	return { job: done.job, pay };
}

/** The day on the way, 0 to 1 of this leg; the way home from the cape is the second half of the hunt. */
export function dayAt(v, part, home = false) {
	const days = v.hunt ? v.days / 2 : v.days;
	return (home ? days : 0) + Math.min(days, Math.floor(days * part) + (part < 1 ? 1 : 0));
}

// A meeting is written into the state the moment it begins, and so is every decision in it.
// A reload brings back the same meeting, the same chances and, once the guns are out, the same battle from its first second.
// state.sea = the voyage with its meeting, and stage: meet (choose), caught (we must fight), battle, after (card or word, then on).
export function meet(state, v) { state.sea = { from: v.from, to: v.to, hunt: v.hunt, days: v.days, day: v.day, via: v.via, meeting: v.meeting, stage: 'meet', word: null, card: null, seen: false, back: false }; }
/**
 * m.options says what can be chosen: fight, flee, pay, turn (go back), show, toll or guard (the way of the story without a battle).
 * @param {'flee' | 'pay' | 'turn' | 'show' | 'toll' | 'guard' | 'fight' | 'end'} choice end = the battle is over @param {object} [battle] its result @returns {boolean} false when this cannot be done now
 */
export function decide(state, choice, battle) {
	const sea = state.sea, m = sea?.meeting, after = word => { sea.stage = 'after'; sea.word = word; return true; };
	if (!sea || (sea.stage === 'battle' ? choice !== 'end' : sea.stage === 'caught' ? choice !== 'fight' : sea.stage !== 'meet' || !optionsOf(m).includes(choice))) return false;
	if (choice === 'fight') { sea.stage = 'battle'; return true; }
	if (choice === 'end') { sea.card = settle(state, sea, battle); sea.back = ofStory(m) && !sea.card.done; return after(null); }
	if (choice === 'turn') {
		if (ofStory(m)) storyTurned(state);
		state.met = true; sea.back = !sea.hunt;
		return after('turn');
	}
	if (choice === 'guard') { state.quest.stage = 'report'; state.met = true; return after('shown'); }
	if (choice === 'show' || choice === 'toll') { storyShown(state, m); return after('shown'); }
	if (choice === 'pay') return pay(state, m) && after('paid');
	if (flee(state, m)) return after('away');
	sea.stage = 'caught';
	return true;
}
const optionsOf = m => m.options ?? (m.kind === 'magpie' ? ['fight', 'turn'] : ['fight', 'flee', 'pay']); // a meeting saved by an older version
/** Ends the voyage of state.sea in the right port: back where it began after a turn or a failed try, otherwise where the card says or where we wanted to go. */
export function harbour(state) {
	const v = state.sea;
	state.sea = null;
	return land(state, v, v.back ? v.from : v.card?.outcome === 'lost' ? v.card.port : undefined);
}
/** state.sea from a save, or null when it cannot be true. */
export function readSea(state, raw) {
	try {
		const num = (...x) => x.every(Number.isFinite), m = raw.meeting, card = raw.card, goods = list => list.every(c => typeof c.good === 'string' && num(c.n));
		if (raw.from !== state.at || !choicesFrom(state).includes(raw.to) || !['meet', 'caught', 'battle', 'after'].includes(raw.stage)) return null;
		const p = plan(state, raw.to);
		if (!num(m.at, m.seed, m.roll) || m.at < 0 || m.at > 1 || !(p.hunt || ['kalfas', 'story', 'bounty'].includes(m.kind) || num(m.flee, m.pay)) || (ofStory(m) && !book(state)?.tale.beats[book(state).story.id]?.task.foe) || !num(m.toll ?? 0) || (m.kind === 'bounty' && !Object.hasOwn(ROGUES, m.who)) || !m.enemies.length || !m.enemies.every(e => typeof e.id === 'string' && typeof e.nameKey === 'string' && Object.hasOwn(PIRATES.prize, e.sprite) && num(e.level, e.might ?? 1))) return null;
		if (card && !(['won', 'lost', 'retreated'].includes(card.outcome) && PORT_IDS.includes(card.port) && num(card.coins, card.hull, card.sails) && goods(card.cargo) && goods(card.lost) && (!card.worst || ['ram', 'broadside', 'swarm', 'fire', 'hook'].includes(card.worst.kind) && num(card.worst.n)))) return null;
		return { ...raw, hunt: p.hunt, days: p.days, via: p.via, day: state.day, card: card ?? null, back: raw.back === true, word: ['away', 'paid', 'turn', 'shown'].includes(raw.word) ? raw.word : null, seen: raw.seen === true };
	} catch { return null; }
}
const choicesFrom = state => [...openPorts(state).filter(p => p !== state.at), ...(HUNT.via[state.at] ? ['cape'] : [])];
