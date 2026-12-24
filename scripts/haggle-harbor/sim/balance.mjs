// Owned by QA. G5-01 to G5-04 on the game's own rules. Expected numbers: ECONOMY_TABLES, through lib/model.mjs.
// node scripts/haggle-harbor/sim/balance.mjs greedy [--seeds 200] [--keep 250]    G5-01: the greedy trader, a campaign and then free trade, 200 trips; and the two ranges of ECONOMY_TABLES section 12. keep: coins he never spends on the ship; without it, the rule of ECONOMY_TABLES section 10
//                                            routes [--seeds 200]    G5-02: one route over and over, 40 trips, for each of the 7 routes
//                                            loops  [--seeds 20000]  G5-03: money without a day passing
//                                            best   [--seeds 200]    G5-04: how often the best route changes in the first 20 trips
// Exit code 1 on any failure. The greedy trader is the one of trading-market section 6; it knows every price and looks two trips ahead.
import { fork } from 'node:child_process';
import { createCaptain, createFighter, questNow, wants } from '../lib/bots.mjs';
import * as M from '../lib/model.mjs';
import { dispatch, legalActions, randomState, sys } from '../lib/rig.mjs';
import { createGame } from './run.mjs';

const { GOODS, GOOD_IDS } = M, ORDER = Object.keys(M.ROUTES);
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
const at = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))];
const spread = list => [0.1, 0.5, 0.9].map(q => at(list, q).toFixed(0)).join(' / ');

/** Prices of one good at one port on one day, unit after unit. flat: as if nobody had traded there. */
function curve(s, port, g, day, side, flat) {
	const base = M.mid(s, port, g, day, 0), sp = M.SPREAD[M.tier(s, port)], step = 1 / GOODS[g].depth; let x = flat ? 0 : M.pressure(s, port, g, day);
	return () => {
		if (side === 'buy') { const p = Math.max(1, M.ceilE(base * (1 + x) * (1 + sp))); x = Math.min(0.5, x + step); return p; }
		x = Math.max(-0.5, x - step); return Math.max(1, M.floorE(base * (1 + x) * (1 - sp)));
	};
}
const EMPTY = { cost: 0, profit: 0, items: [] };
/** trading-market section 6: unit by unit, the largest profit for the scarcer of room and money. */
export function load(s, from, to, day, cash, room, { flat = false, had = {} } = {}) {
	const hold = M.shipStats(s).hold, days = M.days(from, to, M.phaseOf(day), M.shipStats(s).speed); if (cash <= 0) return { ...EMPTY, days };
	const lots = GOOD_IDS.filter(g => M.isSold(s, from, g)).map(g => { const buy = curve(s, from, g, day, 'buy', flat), sell = curve(s, to, g, day + days, 'sell', flat); for (let i = had[g] ?? 0; i > 0; i--) sell(); return { g, bulk: GOODS[g].bulk, buy, sell, a: buy(), b: sell(), n: 0 }; });
	let cost = 0, profit = 0;
	for (;;) {
		let best = null, top = 0;
		for (const l of lots) { if (l.bulk > room || l.a > cash - cost) continue; const v = (l.b - l.a) / Math.max(l.bulk / hold, l.a / cash); if (v > top) { top = v; best = l; } }
		if (!best) break;
		cost += best.a; profit += best.b - best.a; room -= best.bulk; best.n++; best.a = best.buy(); best.b = best.sell();
	}
	return { cost, profit, days, items: lots.filter(l => l.n).map(l => ({ goodId: l.g, qty: l.n })) };
}
const feeAt = (s, from, to, day) => M.fee({ ...s, portId: from, day }, to), reserveAt = (s, from, day) => M.reserve({ ...s, portId: from, day });
/** Score of every neighbour: profit - fee + 0.8 x the best next trip. extra(to, arrival) adds what a contract or the story is worth. */
export function plans(s, { cash = s.coins - M.reserve(s), room = M.shipStats(s).hold - M.used(s), had = {}, extra = () => 0 } = {}) {
	return M.neighbors(s, s.portId).map(to => {
		const trip = load(s, s.portId, to, s.day, cash, room, { had }), fee = M.fee(s, to), day = s.day + trip.days, purse = s.coins + trip.profit - fee;
		const next = Math.max(...M.neighbors(s, to).map(p => load(s, to, p, day, purse - reserveAt(s, to, day), M.shipStats(s).hold).profit - feeAt(s, to, p, day)));
		return { to, trip, score: trip.profit - fee + 0.8 * next + extra(to, day) };
	}).sort((a, b) => b.score - a.score || ORDER.indexOf(M.routeOf(s.portId, a.to)) - ORDER.indexOf(M.routeOf(s.portId, b.to)));
}

/** The greedy trader with a story: sells all but the promised goods, repairs, buys ships and upgrades by the rule of ECONOMY_TABLES section 10, takes sealed contracts for the port he goes to. */
export function* greedyPort(s, { story = true, keep = null } = {}) {
	const reserve = () => M.reserve(s), T = M.T[M.stageOf(s)];
	function* duties() {
		for (;;) {
			const q = questNow(s);
			if (q && s.quests[q].state === 'ready' && legalActions(s).some(a => a.type === 'quest.report')) { s = yield { type: 'quest.report' }; continue; }
			if (q && legalActions(s).some(a => a.type === 'quest.deliver')) { s = yield { type: 'quest.deliver' }; continue; }
			return;
		}
	}
	/** ECONOMY_TABLES section 10: the ship first, once a visit; then the list, one level of each item, stopping at the first one there is no money for. kept is worked out once a visit. */
	function* yard(kept) {
		const price = id => M.SHIPS[id].price - M.floorE(0.6 * M.SHIPS[s.shipId].price);
		if (s.shipId === 'reed_skiff' && s.coins >= price('swallow_runner') + kept) s = yield { type: 'shipyard.swap', shipId: 'swallow_runner' };
		else if (s.shipId === 'swallow_runner' && (M.stageOf(s) === 'free_trade' || s.upgrades.upg_cannon >= 1) && s.coins >= price('whale_barge') + 1.3 * kept) s = yield { type: 'shipyard.swap', shipId: 'whale_barge' };
		for (const [id, level] of LIST[s.shipId]) {
			const now = s.upgrades[id]; if (now >= level || now + 1 < level) continue;
			const cost = M.UPGRADES[id].price[level]; if (s.coins < cost + kept) return;
			if (M.tier(s) >= [0, 0, 1, 2][level]) s = yield { type: 'shipyard.upgrade', upgradeId: id };
		}
	}
	if (story) yield* duties();
	const promise = story ? Object.fromEntries(wants(s).filter(w => w.quest).map(w => [w.goodId, w])) : {};
	for (const g of Object.keys(s.cargo)) { const n = s.cargo[g].qty - (promise[g]?.qty ?? 0); if (n > 0) s = yield { type: 'market.sell', goodId: g, qty: n }; }
	if (story) {
		yield* duties();
		const max = M.shipStats(s).hull; if (s.hull < 0.85 * max && s.coins >= Math.ceil((max - s.hull) * M.SHIPS[s.shipId].repair) + Math.max(60, reserve())) s = yield { type: 'shipyard.repair' };
		yield* yard(keep ?? M.shipStats(s).hold * PER_SLOT[s.shipId]);
		for (const w of Object.values(promise)) { const n = M.isSold(s, s.portId, w.goodId) && w.portId !== s.portId ? Math.min(w.qty - (s.cargo[w.goodId]?.qty ?? 0), M.maxBuyCash(s, w.goodId)) : 0; if (n > 0) s = yield { type: 'market.buy', goodId: w.goodId, qty: n, credit: false }; }
	}
	const offers = story ? [M.consign(s), ...M.board(s)].filter(o => o?.sealed && !s.contracts.some(c => c.contractId === o.contractId)) : [], busy = s.contracts.filter(c => c.templateId !== 'contract_consign').length;
	const mine = (to, day) => { let room = M.shipStats(s).hold - M.used(s), free = 3 - busy; return offers.filter(o => o.toPortId === to && day <= o.due && o.slots <= room && (o.templateId === 'contract_consign' || free-- > 0) && (room -= o.slots, true)); };
	const target = story ? aims(s) : {};
	const extra = (to, day) => mine(to, day).reduce((n, o) => n + o.rewardCoin + 0.1 * T, 0) + Math.max(0, ...Object.entries(target).map(([p, w]) => (p === to ? w : p !== s.portId && M.routeOf(p, to) && !M.routeOf(p, s.portId) ? w / 2 : 0))) * T - (story && s.quests.q_ch2_03.state === 'active' && M.routeOf(s.portId, to) === 'salt_dune__agar_bay' && !target.boss ? 1e6 : 0) + (target.boss && ['salt_dune', 'agar_bay'].includes(s.portId) && M.routeOf(s.portId, to) === 'salt_dune__agar_bay' ? 1e6 : 0);
	const { to } = plans(s, { extra })[0], days = M.days(s.portId, to, M.phaseOf(s.day), M.shipStats(s).speed);
	for (const o of mine(to, s.day + days)) s = yield { type: 'guild.accept', contractId: o.contractId };
	for (const { goodId, qty } of load(s, s.portId, to, s.day, s.coins - reserve(), M.shipStats(s).hold - M.used(s)).items) { const n = Math.min(qty, M.maxBuyCash(s, goodId)); if (n > 0) s = yield { type: 'market.buy', goodId, qty: n, credit: false }; }
	while (s.coins < M.fee(s, to) && Object.keys(s.cargo).length) s = yield { type: 'market.sell', goodId: Object.keys(s.cargo)[0], qty: 1 };
	yield { type: 'voyage.castOff', toPortId: to };
}
/** ECONOMY_TABLES section 10: coins a slot kept back when buying ships and upgrades, and the order of purchases. */
const PER_SLOT = { reed_skiff: 9, swallow_runner: 18, whale_barge: 22 };
const LIST = {
	reed_skiff: [['upg_hold', 1], ['upg_hull', 1], ['upg_cannon', 1]],
	swallow_runner: [['upg_hold', 1], ['upg_cannon', 1], ['upg_hull', 1], ['upg_cannon', 2], ['upg_hull', 2], ['upg_hold', 2], ['upg_sail', 1]],
	whale_barge: [1, 2, 3].flatMap(l => ['upg_hold', 'upg_cannon', 'upg_hull', 'upg_sail'].map(id => [id, l])),
};
const fit = s => s.shipId !== 'reed_skiff' && s.upgrades.upg_cannon >= 2 && s.upgrades.upg_hull >= 1 && s.hull >= 0.9 * M.shipStats(s).hull;
/** Where the story pulls, in T: hand-ins, goods to fetch, ports to win, the boss once the ship is ready. */
function aims(s) {
	const q = questNow(s), out = {}; if (!q) return out; const add = (p, w) => { out[p] = Math.max(out[p] ?? 0, w); };
	if (s.quests[q].state === 'ready') { add({ q_ch1_01: 'lotus_float', q_ch1_02: 'salt_dune', q_ch1_03: 'blue_kiln', q_ch2_01: 'agar_bay', q_ch2_02: 'lotus_float', q_ch2_03: 'lantern_wharf' }[q], 2); return out; }
	for (const w of wants(s).filter(x => x.quest)) { if ((s.cargo[w.goodId]?.qty ?? 0) >= w.qty) add(w.portId, 1.5); else for (const p of GOODS[w.goodId].soldAt) add(p, 1); }
	if (q === 'q_ch1_01') add('lotus_float', 3); if (q === 'q_ch1_03' && !out.blue_kiln) add('blue_kiln', 0.7); if (q === 'q_ch2_01' && !out.agar_bay) add('agar_bay', 0.7);
	if (q === 'q_ch2_02') for (const p of M.openPorts(s).filter(x => s.trust[x] < M.TIER_MIN[1]).sort((a, b) => s.trust[b] - s.trust[a]).slice(0, 2)) add(p, 0.7);
	if (q === 'q_ch2_03' && (fit(s) || s.flags.pactReady)) { out.boss = 0; add('salt_dune', 2); add('agar_bay', 2); }
	if ('boss' in out) out.boss = 1e-9;
	return out;
}
/** One trip through every leg. Returns false when the game got stuck; problems are in g. */
function trip(g, port, { fighter = 'skilled', meet, peace = false } = {}) {
	let next = port.next(), n = 0;
	while (!next.done) { if (++n > 300) { g.bad('the bot never leaves port'); return false; } const r = g.act(next.value); if (!r) return false; next = port.next(r.state); }
	if (!g.s.voyage) { g.bad('no voyage after leaving'); return false; }
	g.trips++; if (peace) g.s = { ...g.s, voyage: { ...g.s.voyage, encounter: null } };
	for (let k = 0; g.s.voyage; k++) {
		if (k > 12) { g.bad('STUCK at sea'); return false; }
		const v = g.s.voyage; let action;
		if (v.leg === 'sailing') action = { type: v.encounter && !v.encounter.outcome ? 'voyage.meet' : 'voyage.arrive' };
		else if (v.leg === 'encounter') { let { choiceId } = meet(g.s); if (v.encounter.isBoss && g.s.flags.pactReady) choiceId = 'enc_settle'; action = choiceId === 'enc_settle' ? { type: 'encounter.settle' } : { type: 'encounter.choose', choiceId }; }
		else if (v.leg === 'battle') { const c = sys.encounter.battleConfig(g.s), b = sys.battle.createBattle(c), play = createFighter(fighter, g.s.captainId, c.seed); sys.battle.startBattle(b, 'stance_range'); while (!b.outcome) { if (b.t > 450) { g.bad('a battle runs past 450 ticks'); return false; } sys.battle.stepBattle(b, play(b)); } action = { type: 'battle.end', log: b.log }; }
		else action = { type: v.leg === 'result' ? 'voyage.resume' : 'voyage.arrive' };
		if (!g.act(action)) return false;
	}
	return true;
}
const STAGES = ['ch1', 'ch2', 'free_trade'];
/** What the captain owns in coins: money, goods at what this port pays now, minus debts, so the profit of a trip counts in the chapter it was made in. Purchases of ships and upgrades and quest rewards are left out by the caller. */
const purse = s => s.coins + Object.keys(s.cargo).reduce((n, g) => n + M.trade(s, g, s.cargo[g].qty, 'sell').total, 0) - Object.values(s.debts).reduce((n, d) => n + d.amount, 0);
function greedy({ seed, limit = 200, keep }) {
	const captainId = M.CAPTAINS[seed % 3], g = createGame(captainId, seed), { meet } = createCaptain({ ending: 'fight' }), sum = {}, act = g.act;
	// Every action counts in the chapter it is done in: the trip after a chapter's last reward belongs to the next chapter.
	g.act = a => {
		const s = g.s, before = purse(s), r = act(a); if (!r) return r;
		const cell = sum[M.stageOf(s)] ??= { coins: 0, days: 0, trips: 0 }, prize = r.events.reduce((n, e) => n + (e.type === 'questStateChanged' && e.state === 'done' ? e.rewardCoin : 0), 0);
		cell.coins += /^shipyard\.(swap|upgrade)$/.test(a.type) ? 0 : purse(r.state) - before - prize; cell.days += r.state.day - s.day; if (a.type === 'voyage.arrive') cell.trips++;
		return r;
	};
	while (g.trips < limit && !g.problems.length) {
		if (!legalActions(g.s).some(a => ['voyage.castOff', 'market.sell'].includes(a.type))) { g.bad('STUCK in port'); break; }
		if (!trip(g, greedyPort(g.s, { keep }), { meet })) break;
	}
	if (g.s.quests.q_ch2_03.state !== 'done') g.bad('the story is not finished');
	return { seed, sum, marks: g.marks, worth: M.netWorth(g.s), problems: g.problems };
}
/** Free play from a prepared state, no encounters: the plain bot of trading-market section 6. route: only this one. coins: the purse is set to this before each trip. */
function freeRun(state, trips, { route = null, coins = null, trust = null } = {}) {
	const g = createGame(state.captainId, state.seed, { state }), out = [];
	for (let i = 0; i < trips && !g.problems.length; i++) {
		if (coins !== null) g.s = { ...g.s, coins };
		if (trust !== null) g.s = { ...g.s, trust: Object.fromEntries(M.PORTS.map(p => [p, trust])) };
		const before = g.s.coins, day = g.s.day;
		const port = route ? shuttle(g.s, route) : greedyPort(g.s, { story: false });
		// Goods are sold on arrival in the next visit, so sell here to close the trip.
		if (!trip(g, port, { peace: true })) break;
		for (const [goodId, c] of Object.entries(g.s.cargo)) g.act({ type: 'market.sell', goodId, qty: c.qty });
		out.push({ profit: g.s.coins - before, days: g.s.day - day });
	}
	return { out, problems: g.problems };
}
function* shuttle(s, route) {
	const to = M.ROUTES[route].ports.find(p => p !== s.portId);
	for (const { goodId, qty } of load(s, s.portId, to, s.day, s.coins - M.reserve(s), M.shipStats(s).hold).items) { const n = Math.min(qty, M.maxBuyCash(s, goodId)); if (n > 0) s = yield { type: 'market.buy', goodId, qty: n, credit: false }; }
	yield { type: 'voyage.castOff', toPortId: to };
}
const RICH = { whale: { shipId: 'whale_barge', upgrades: { upg_hull: 2, upg_sail: 2, upg_hold: 2, upg_cannon: 2 }, trust: 50, coins: 4000 }, swallow: { shipId: 'swallow_runner', upgrades: { upg_hull: 1, upg_sail: 1, upg_hold: 1, upg_cannon: 1 }, trust: 20, coins: 1200 } };
const free = (seed, more) => M.makeState({ quest: null, seed, day: 1 + (seed * 5) % 28, portId: M.PORTS[seed % 5], ...more });
const range = ({ seed, kit }) => { const { out, problems } = freeRun(free(seed, RICH[kit]), 30); return { kit, problems, profit: mean(out.slice(14, 30).map(o => o.profit)) }; };
const TRIPS = 40;
function routes({ seed, route, fixed }) {
	const base = { shipId: 'swallow_runner', coins: 3000 };
	const { out, problems } = freeRun(free(seed, { ...base, ...(route ? { portId: M.ROUTES[route].ports[seed % 2] } : {}) }), TRIPS, { route, coins: 3000, trust: fixed ? 0 : null }), p = out.map(o => o.profit), pair = i => p[2 * i] + p[2 * i + 1];
	return { route, fixed, problems, first: mean(p.slice(0, 10)), last: mean(p.slice(-10)), all: mean(p), perDay: p.reduce((a, b) => a + b, 0) / out.reduce((a, o) => a + o.days, 0), round1: pair(0), round6: pair(5) };
}

/** Everything sold here, debts taken off, the ship counted at what the yard pays for it. */
function value(s) {
	let n = s.coins - Object.values(s.debts).reduce((a, d) => a + d.amount, 0) + M.floorE(0.6 * M.SHIPS[s.shipId].price);
	for (const g of Object.keys(s.cargo)) n += M.trade(s, g, s.cargo[g].qty, 'sell').total;
	return n;
}
/** Random visits: any legal action but sailing, a purse of every size, trust that may jump. The value never grows, except by the reward of a quest or a hand-over, which are counted apart. */
function loops({ from, count }) {
	const out = { visits: 0, actions: {}, best: -Infinity, problems: [], offers: 0, near: [], quick: [], swap: 0 };
	for (let i = from; i < from + count; i++) {
		const r = M.stream(i * 31 + 7); let s = randomState(r, { quest: r() < 0.5 ? null : undefined, ...(r() < 0.5 ? { coins: 300 + Math.floor(r() * 20000) } : {}) });
		const log = [], start = value(s), first = s; let acts = 0;
		// Offers to buy goods: a reward above the price of the same goods in this very port would be free money.
		for (const c of M.board(s).filter(o => !o.sealed)) { out.offers++; if (M.isSold(s, s.portId, c.goodId)) { const cost = M.trade(s, c.goodId, c.qty, 'buy').total; if (cost <= c.rewardCoin && out.near.length < 5) out.near.push(`${s.portId} ${c.qty} ${c.goodId}: costs ${cost}, pays ${c.rewardCoin}`); } }
		for (let k = 0; k < 14; k++) {
			const open = legalActions(s).filter(a => /^(market|shipyard)\.|^guild\.(payDebt|listen|accept)$/.test(a.type)); if (!open.length) break;
			const kinds = [...new Set(open.map(a => a.type))], kind = kinds[Math.floor(r() * kinds.length)], same = open.filter(a => a.type === kind); let a = same[Math.floor(r() * same.length)];
			if (kind.startsWith('market.')) { const top = kind === 'market.sell' ? s.cargo[a.goodId].qty : sys.market.maxBuy(s, a.goodId, Boolean(a.credit)).n; if (top < 1) continue; a = { ...a, qty: r() < 0.4 ? top : 1 + Math.floor(r() * top) }; }
			const before = value(s), res = dispatch(s, a); if (!res.ok) { out.problems.push(`seed ${i}: legalActions offers ${JSON.stringify(a)}, refused: ${res.reason}`); break; }
			s = res.state; acts++; log.push(a); out.actions[kind] = (out.actions[kind] ?? 0) + 1;
			if (s.day !== first.day) out.problems.push(`seed ${i}: ${kind} moved the day`);
			const gain = value(s) - before; if (gain > 0) out.quick.push({ seed: i, gain, a: JSON.stringify(a) });
		}
		if (!acts) continue;
		const gain = value(s) - start; out.best = Math.max(out.best, gain); out.visits++;
		if (gain > 0 && out.problems.length < 8) out.problems.push(`seed ${i}: ${start} became ${start + gain} in ${JSON.stringify(log)}`);
	}
	// Ships to and fro, also from a wreck: what comes back is never worth the way.
	for (const a of M.SHIP_IDS) for (const b of M.SHIP_IDS) if (a !== b) for (const hull of [1, M.SHIPS[a].hull]) {
		let s = M.makeState({ quest: null, coins: 10_000, shipId: a, hull }); for (const shipId of [b, a]) { const res = dispatch(s, { type: 'shipyard.swap', shipId }); if (!res.ok) { out.problems.push(`swap ${a} ${shipId}: ${res.reason}`); break; } s = res.state; }
		const mended = Math.ceil((s.hull - hull) * M.SHIPS[a].repair); out.swap++; if (10_000 - s.coins <= mended) out.problems.push(`${a} -> ${b} -> ${a} from hull ${hull} costs ${10_000 - s.coins}, a repair ${mended}`);
	}
	out.quick = out.quick.slice(0, 3);
	return out;
}

/** The best route of the open sea in this state: profit minus fee a day, both ways, full purse. */
function bestRoute(s, flat) {
	let top = null;
	for (const id of ORDER) for (const [a, b] of [M.ROUTES[id].ports, [...M.ROUTES[id].ports].reverse()]) { if (!M.isOpen(s, a) || !M.isOpen(s, b)) continue; const t = load(s, a, b, s.day, s.coins - reserveAt(s, a, s.day), M.shipStats(s).hold, { flat }), v = t.profit - feeAt(s, a, b, s.day); if (!top || v > top.v) top = { v, id, way: `${a}>${b}` }; }
	return top;
}
function best({ seed, open }) {
	const g = open ? createGame('captain_khoi', seed, { state: free(seed, { coins: 1200, shipId: 'swallow_runner' }) }) : createGame(M.CAPTAINS[seed % 3], seed), { meet } = createCaptain({ ending: 'fight' }), seen = { live: [], flat: [], sailed: [] };
	for (let i = 0; i < 20 && !g.problems.length; i++) { const s = { ...g.s, coins: Math.max(300, g.s.coins + M.cargoRef(g.s)) }, from = g.s.portId; seen.live.push(bestRoute(s, false).id); seen.flat.push(bestRoute(s, true).id); if (!trip(g, greedyPort(g.s, { story: !open }), { meet, peace: open })) break; seen.sailed.push(M.routeOf(from, g.s.portId) ?? seen.sailed.at(-1)); }
	const changes = list => list.filter((x, i) => i && x !== list[i - 1]).length;
	return { open, problems: g.problems, live: changes(seen.live), flat: changes(seen.flat), sailed: changes(seen.sailed) };
}

const JOBS = { greedy: j => (j.kit ? range(j) : greedy(j)), routes, loops, best };
const [, , name, ...rest] = process.argv, option = (key, other) => { const i = rest.indexOf(`--${key}`); return i < 0 ? other : Number(rest[i + 1]); };
if (process.send) process.on('message', ({ kind, jobs }) => process.send(jobs.map(j => { try { return JOBS[kind](j); } catch (e) { return { ...j, problems: [`crashed: ${String(e.stack).split('\n').slice(0, 4).join(' ')}`] }; } })));
else if (process.argv[1]?.replaceAll('\\', '/').endsWith('sim/balance.mjs')) {
	if (!Object.hasOwn(JOBS, name ?? '')) { console.error('Use: greedy, routes, loops, best'); process.exit(2); }
	const seeds = option('seeds', name === 'loops' ? 20_000 : 200), all = Array.from({ length: seeds }, (_, i) => i + 1), began = Date.now();
	const jobs = { greedy: () => [...all.map(seed => ({ seed, keep: option('keep', null) })), ...['whale', 'swallow'].flatMap(kit => all.map(seed => ({ seed, kit })))], routes: () => [true, false].flatMap(fixed => [null, ...ORDER].flatMap(route => all.map(seed => ({ seed, route, fixed })))), loops: () => Array.from({ length: Math.ceil(seeds / 500) }, (_, i) => ({ from: i * 500 + 1, count: 500 })), best: () => [false, true].flatMap(open => all.map(seed => ({ seed, open }))) }[name]();
	const size = name === 'loops' ? 1 : 8, got = [], want = jobs.length;
	await Promise.all(Array.from({ length: option('workers', 8) }, () => new Promise((ok, fail) => { const kid = fork(process.argv[1], []); const next = () => { const part = jobs.splice(0, size); if (part.length) kid.send({ kind: name, jobs: part }); else { kid.disconnect(); ok(); } }; kid.on('message', r => { got.push(...r); next(); }); kid.on('error', fail); kid.on('exit', c => c && fail(new Error(`worker ended with ${c}`))); next(); })));
	let failed = got.length !== want; const check = (id, label, ok, more = '') => { if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${label}${more === '' ? '' : ` (${more})`}`); }, info = line => console.log(`     ${line}`);
	console.log(`${name}: seeds 1-${seeds}, ${got.length} runs, ${Math.round((Date.now() - began) / 1000)} s`);
	const faults = got.flatMap(r => (r.problems ?? []).map(p => `${r.seed ?? ''} ${p}`)), id = { greedy: 'G5-01', routes: 'G5-02', loops: 'G5-03', best: 'G5-04' }[name];
	check(id, 'no negative coins, no overfull hold, no dead end, no broken state', !faults.length, faults.length ? faults.slice(0, 5).join('\n       ') : `${got.length}/${want}`);
	if (name === 'greedy') {
		const camp = got.filter(r => r.sum && !r.problems.length), BAND = { ch1: [18, 38], ch2: [60, 125], free_trade: [170, 270] };
		for (const st of STAGES) { const v = camp.map(r => r.sum[st].coins / r.sum[st].days), [lo, hi] = BAND[st], m = mean(v); check('G5-01', `${st}: ${lo}-${hi} coins a day`, m >= lo && m <= hi, `mean ${m.toFixed(1)}; p10 / median / p90 ${spread(v)}; a trip ${mean(camp.map(r => r.sum[st].coins / r.sum[st].trips)).toFixed(0)}; trips ${mean(camp.map(r => r.sum[st].trips)).toFixed(1)}`); }
		info(`story done after ${spread(camp.map(r => r.marks.q_ch2_03.trips))} trips; net worth after 200 trips ${spread(camp.map(r => r.worth))}, highest ${Math.max(...camp.map(r => r.worth))}`);
		for (const [kit, lo, hi] of [['whale', 550, 950], ['swallow', 300, 560]]) { const v = got.filter(r => r.kit === kit).map(r => r.profit); check('G5-01', `ECONOMY_TABLES section 12, ${kit}, trips 15-30: ${lo}-${hi} a trip`, mean(v) >= lo && mean(v) <= hi, `mean ${mean(v).toFixed(0)}`); }
	}
	if (name === 'routes') {
		// Section 12 measures the pressure of prices alone: the same money and the same trust before every trip. With trust left to grow, the smaller spread works against the pressure; shown for the reader.
		for (const fixed of [true, false]) {
			const avg = (route, key) => mean(got.filter(r => r.route === route && r.fixed === fixed).map(r => r[key])), loose = avg(null, 'all'), looseDay = avg(null, 'perDay');
			info(`${fixed ? 'same trust before every trip' : 'trust grows with trade'}; changing routes: ${loose.toFixed(0)} a trip, ${looseDay.toFixed(0)} a day`);
			for (const r of ORDER) {
				const less = avg(r, 'last') < avg(r, 'first'), worse = avg(r, 'all') < loose && avg(r, 'perDay') < looseDay, line = `first 10 ${avg(r, 'first').toFixed(0)}, last 10 ${avg(r, 'last').toFixed(0)}, all ${avg(r, 'all').toFixed(0)}, a day ${avg(r, 'perDay').toFixed(0)}; round 6 / round 1 ${(avg(r, 'round6') / avg(r, 'round1')).toFixed(2)}`;
				if (fixed) check('G5-02', `${r}: falls and earns less than changing`, less && worse, line); else { check('G5-02', `${r}: earns less than changing, trust growing`, worse, line); if (!less) info(`NOTE ${r}: with growing trust the last 10 trips do not earn less than the first 10`); }
			}
		}
	}
	if (name === 'loops') {
		const kinds = {}; for (const r of got) for (const [k, n] of Object.entries(r.actions ?? {})) kinds[k] = (kinds[k] ?? 0) + n;
		check('G5-03', 'no visit makes money', got.every(r => r.best <= 0), `${got.reduce((n, r) => n + r.visits, 0)} visits, best ${Math.max(...got.map(r => r.best))}`);
		check('G5-03', 'no single action makes money', !got.some(r => r.quick?.length), got.flatMap(r => r.quick ?? []).slice(0, 4).map(q => JSON.stringify(q)).join(' '));
		check('G5-03', 'no contract pays more than the same goods cost in its own port', !got.some(r => r.near?.length), got.flatMap(r => r.near ?? []).slice(0, 4).join('; ') || `${got.reduce((n, r) => n + r.offers, 0)} offers`);
		check('G5-03', 'every kind of action was tried', ['market.buy', 'market.sell', 'shipyard.repair', 'shipyard.upgrade', 'shipyard.swap', 'guild.payDebt', 'guild.accept'].every(k => kinds[k] > 100), JSON.stringify(kinds));
	}
	if (name === 'best') for (const open of [false, true]) {
		const mine = got.filter(r => r.open === open), share = key => 100 * mine.filter(r => r[key] >= 3).length / mine.length;
		for (const [key, label] of [['live', 'the best route on the map'], ['flat', 'the same, prices nobody has touched'], ['sailed', 'the route the bot sails']]) check('G5-04', `${open ? 'free trade' : 'new campaign'}: ${label} changes 3 times or more in 80% of the seeds`, share(key) >= 80, `${share(key).toFixed(0)}%, changes ${spread(mine.map(r => r[key]))}, least ${Math.min(...mine.map(r => r[key]))}`);
	}
	console.log(`${name}: ${failed ? 'FAILED' : 'all passed'}`); process.exit(failed ? 1 : 0);
}
