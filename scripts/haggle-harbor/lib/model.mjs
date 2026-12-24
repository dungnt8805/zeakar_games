// Owned by QA. Independent model of the rules for G3: numbers are read from the balance tables in docs/, formulas are written
// from the feature documents. It imports no game code. States use the shape of tech/DATA_SCHEMA.md section 3.
import { doc } from './paths.mjs';

const ECONOMY = doc('balance/ECONOMY_TABLES.md'), COMBAT = doc('balance/COMBAT_TABLES.md');
export const clean = cell => cell.trim().replaceAll('`', '').replaceAll('**', '');
/** Vietnamese numbers: 1.200 is a thousand, 0,06 is a fraction. */
export const num = cell => Number(clean(cell).replace('−', '-').replace('+', '').replace('%', '').replaceAll('.', '').replace(',', '.').trim());
/** Body rows of the first table after a marker, or of the table whose header starts with the marker. */
export function rows(text, marker) {
	const at = text.indexOf(marker);
	if (at < 0) throw new Error(`no "${marker}" in the document`);
	const out = [];
	for (const line of text.slice(marker.startsWith('|') ? at : at + marker.length).split(/\r?\n/)) { if (line.startsWith('|')) out.push(line.split('|').slice(1, -1).map(clean)); else if (out.length) break; }
	return out.slice(2);
}
export const economy = marker => rows(ECONOMY, marker);
export const combat = marker => rows(COMBAT, marker);

// ---------- numbers and random streams ----------
export const ceilE = x => Math.ceil(x - 1e-6) + 0, floorE = x => Math.floor(x + 1e-6) + 0, round5 = x => 5 * Math.round(x / 5);
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const fnv = text => { let h = 0x811c9dc5; for (const byte of new TextEncoder().encode(text)) { h ^= byte; h = Math.imul(h, 0x01000193) >>> 0; } return h; };
export const stream = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const rand01 = key => stream(fnv(key))();
export const voyageStream = (s, name) => stream(fnv(`${s.seed}|${name}|${s.voyageIndex}`));

// ---------- tables ----------
export const PORTS = ['lantern_wharf', 'lotus_float', 'salt_dune', 'blue_kiln', 'agar_bay'];
export const TIERS = ['trust_stranger', 'trust_regular', 'trust_friend', 'trust_kin'];
export const PHASES = ['phase_south_wind', 'phase_north_wind', 'phase_storm'];
export const QUESTS = ['q_ch1_01', 'q_ch1_02', 'q_ch1_03', 'q_ch2_01', 'q_ch2_02', 'q_ch2_03'];
export const CAPTAINS = ['captain_mai', 'captain_khoi', 'captain_ba_sau'];
const ROW = { blue_kiln: 0, agar_bay: 0, lantern_wharf: 1, lotus_float: 2, salt_dune: 2 };

export const GOODS = Object.fromEntries(economy('## 3. Hàng hoá').map(r => {
	const g = { cat: r[1], ref: num(r[2]), bulk: num(r[3]), depth: num(r[4]), avg: num(r[10]), base: {}, soldAt: [], madeAt: '' };
	PORTS.forEach((p, i) => { const cell = r[5 + i]; g.base[p] = parseInt(cell, 10); if (/[●○]/.test(cell)) g.soldAt.push(p); if (cell.includes('●')) g.madeAt = p; });
	return [r[0], g];
}));
export const GOOD_IDS = Object.keys(GOODS);
export const ROUTES = Object.fromEntries(economy('## 5. Tuyến đường').map(r => [r[0], { ports: r[0].split('__'), dist: num(r[1]), ref: num(r[2]) }]));
export const SHIPS = Object.fromEntries(economy('## 6. Thuyền và nâng cấp').map(r => [r[0], { price: num(r[1]), hull: num(r[2]), speed: num(r[3]), hold: num(r[4]), firepower: num(r[5]), upkeep: num(r[6]), repair: num(r[7]) }]));
export const SHIP_IDS = Object.keys(SHIPS);
export const UPGRADES = Object.fromEntries(economy('Mỗi cấp nâng cấp').map(r => {
	const cells = [1, 2, 3].map(i => r[i].split(', '));
	return [r[0], { add: [0, ...cells.map(c => num(c[0]) / 100)], price: [0, ...cells.map(c => num(c[1]))] }];
}));
export const SPREAD = economy('### Chênh mua bán').map(r => num(r[1]));
const trust = economy('## 7. Chữ Tín');
export const TIER_MIN = trust.map(r => num(r[1])), SLOTS = trust.map(r => num(r[3])), CREDIT = trust.map(r => num(r[4]) || 0);
export const FAIRS = Object.fromEntries(economy('| Bến | Pha có').map(r => [r[0], { phase: r[1], cat: r[2] }]));
export const RATE = [2, 2.2, 2.5, 2.8], PROCURE_CAP = [150, 450, 1200, 3000];
export const UPKEEP_MUL = { captain_ba_sau: 0.9 }, REWARD_MUL = { captain_mai: 1.1 }, TOLL_MUL = { captain_mai: 0.9 }, FIRE_MUL = { captain_khoi: 1.06 }, MEET_MUL = { captain_ba_sau: 0.9 };
export const T = { ch1: 80, ch2: 250, free_trade: 600 }, THREAT = { ch1: 1, ch2: 1, free_trade: 1.25 };

// ---------- calendar and routes ----------
export const phaseOf = day => PHASES[(c => (c < 10 ? 0 : c < 20 ? 1 : 2))((day - 1) % 28)];
export const daysLeft = day => (c => (c < 10 ? 10 : c < 20 ? 20 : 28) - c)((day - 1) % 28);
export const windFactor = (a, b, phase) => (phase === 'phase_storm' ? 1.2 : ROW[a] === ROW[b] ? 1 : (ROW[b] < ROW[a]) === (phase === 'phase_south_wind') ? 0.75 : 1.3);
export const windOf = (a, b, phase) => ({ 0.75: 'fair', 1.3: 'head' })[windFactor(a, b, phase)] ?? 'cross';
export const routeOf = (a, b) => Object.keys(ROUTES).find(id => [`${a}__${b}`, `${b}__${a}`].includes(id)) ?? null;
export const days = (a, b, phase, speed) => Math.max(1, ceilE(ROUTES[routeOf(a, b)].dist * windFactor(a, b, phase) / speed));
export const fairAt = (port, day) => (FAIRS[port].phase === phaseOf(day) ? FAIRS[port].cat : null);
export const fairIn = (port, day) => { for (let n = 0; ; n++) if (fairAt(port, day + n)) return n; };

// ---------- states ----------
const STEPS = { q_ch1_01: { s1: 1, s2: 1 }, q_ch1_02: { s1: 2, s2: 6 }, q_ch1_03: { s1: 1, s2: 6 }, q_ch2_01: { s1: 1, s2: 4 }, q_ch2_02: { s1: 3 }, q_ch2_03: { s1: 1 } };
/** Quest table with one quest open; null = all done. ready = its steps are full. */
export function questsAt(id, ready = false) {
	const now = id === null ? 6 : QUESTS.indexOf(id);
	return Object.fromEntries(QUESTS.map((q, i) => [q, {
		state: i < now ? 'done' : i > now ? 'locked' : ready ? 'ready' : 'active',
		steps: Object.fromEntries(Object.entries(STEPS[q]).map(([k, n]) => [k, i < now || (i === now && ready) ? n : 0])),
	}]));
}
/** A sound state in port. quest: which quest is open. trust: a number for every port, or a table. */
export function makeState({ quest = 'q_ch1_01', ready = false, trust: points = 0, upgrades = {}, ...rest } = {}) {
	const s = {
		v: 1, seed: 1, captainId: 'captain_khoi', day: 1, portId: 'lantern_wharf', coins: 300, shipId: 'reed_skiff', hull: 0,
		upgrades: { upg_hull: 0, upg_sail: 0, upg_hold: 0, upg_cannon: 0, ...upgrades }, cargo: {},
		trust: Object.fromEntries(PORTS.map(p => [p, typeof points === 'number' ? points : points[p] ?? 0])), visitTrade: 0, pressure: {}, ledger: {}, rumors: [],
		rumorHeard: false, contracts: [], takenOffers: { board: 0, ids: [] }, debts: {}, quests: questsAt(quest, ready),
		flags: { metRaider: false, bossMet: false, pactReady: false, seenHeavyHint: false }, losses: { cutter: 0, boss: 0 },
		ending: quest === null || (quest === 'q_ch2_03' && ready) ? 'fight' : null, tutorialOff: true, voyageIndex: 0, encounterImmune: false, voyage: null, ...rest,
	};
	s.takenOffers = rest.takenOffers ?? { board: Math.floor((s.day - 1) / 6), ids: [] };
	s.hull ||= stats(s.shipId, s.upgrades).hull;
	return s;
}
const reached = (s, quest, state) => QUESTS.length && ['locked', 'active', 'ready', 'done'].indexOf(s.quests[quest].state) >= ['locked', 'active', 'ready', 'done'].indexOf(state);
export const isOpen = (s, port) => (port === 'blue_kiln' ? reached(s, 'q_ch1_02', 'done') : port === 'agar_bay' ? reached(s, 'q_ch2_01', 'active') : true);
export const openPorts = s => PORTS.filter(p => isOpen(s, p));
export const neighbors = (s, port) => Object.values(ROUTES).filter(r => r.ports.includes(port)).map(r => r.ports.find(p => p !== port)).filter(p => isOpen(s, p));
export const stageOf = s => (s.quests.q_ch2_03.state === 'done' ? 'free_trade' : s.quests.q_ch1_03.state === 'done' ? 'ch2' : 'ch1');
export const tierNo = points => TIER_MIN.filter(min => points >= min).length - 1;
export const tier = (s, port = s.portId) => tierNo(s.trust[port]);

// ---------- ship and hold ----------
export function stats(shipId, up) {
	const s = SHIPS[shipId], add = id => UPGRADES[id].add[up[id]];
	return { hull: Math.round(s.hull * (1 + add('upg_hull'))), speed: Math.round(s.speed * (1 + add('upg_sail')) * 10) / 10, hold: Math.round(s.hold * (1 + add('upg_hold'))), firepower: s.firepower * (1 + add('upg_cannon')) };
}
export const shipStats = s => stats(s.shipId, s.upgrades);
export const sealed = s => s.contracts.filter(c => c.sealed).reduce((n, c) => n + c.slots, 0);
export const used = s => sealed(s) + Object.entries(s.cargo).reduce((n, [g, c]) => n + c.qty * GOODS[g].bulk, 0);
export const cargoRef = s => Object.entries(s.cargo).reduce((n, [g, c]) => n + c.qty * GOODS[g].ref, 0);
export const dropOrder = s => Object.keys(s.cargo).sort((a, b) => GOODS[a].ref / GOODS[a].bulk - GOODS[b].ref / GOODS[b].bulk || GOOD_IDS.indexOf(a) - GOOD_IDS.indexOf(b)).map(goodId => ({ goodId, qty: s.cargo[goodId].qty }));
export const costOut = (c, qty) => (qty === c.qty ? c.cost : Math.round(c.cost * qty / c.qty));
/** Fee of a trip before looking at the purse. */
export function fee(s, to) {
	const base = days(s.portId, to, phaseOf(s.day), shipStats(s).speed) * SHIPS[s.shipId].upkeep, mul = UPKEEP_MUL[s.captainId] ?? 1;
	return base && mul !== 1 ? Math.max(1, Math.round(base * mul)) : base;
}
export const reserve = s => Math.max(...neighbors(s, s.portId).map(p => fee(s, p)));

// ---------- prices ----------
export function pressure(s, port, good, day = s.day) { const cell = s.pressure[port]?.[good]; let x = cell?.p ?? 0; for (let d = cell?.day ?? day; d < day; d++) x *= 0.92; return x; }
export function noise(s, port, good, day) {
	const k = Math.floor((day - 1) / 4), t = ((day - 1) % 4) / 4, h = i => (i <= 1 ? 0 : rand01(`${s.seed}|noise|${port}|${good}|${i}`) * 2 - 1);
	return h(k) * (1 - t) + h(k + 1) * t;
}
/** Great Fair: 1.35 for the goods the fair buys, except where they are made. */
export const fairFactor = (port, good, day) => (fairAt(port, day) === GOODS[good].cat && GOODS[good].madeAt !== port ? 1.35 : 1);
export function mid(s, port, good, day = s.day, x = pressure(s, port, good, day)) {
	const g = GOODS[good], fair = fairFactor(port, good, day);
	return g.base[port] * fair * (1 + (phaseOf(day) === 'phase_storm' ? 0.16 : 0.08) * noise(s, port, good, day)) * (1 + x);
}
export const ask = (s, port, good, day = s.day, x = pressure(s, port, good, day)) => Math.max(1, ceilE(mid(s, port, good, day, x) * (1 + SPREAD[tier(s, port)])));
export const bid = (s, port, good, day = s.day, x = pressure(s, port, good, day)) => Math.max(1, floorE(mid(s, port, good, day, Math.max(-0.5, x - 1 / GOODS[good].depth)) * (1 - SPREAD[tier(s, port)])));
/** n units one by one at the docked port. */
export function trade(s, good, n, side) {
	let x = pressure(s, s.portId, good), total = 0, first = 0, last = 0;
	for (let i = 0; i < n; i++) {
		last = (side === 'buy' ? ask : bid)(s, s.portId, good, s.day, x);
		first ||= last; total += last;
		x = side === 'buy' ? Math.min(0.5, x + 1 / GOODS[good].depth) : Math.max(-0.5, x - 1 / GOODS[good].depth);
	}
	return { total, first, last, x };
}
export const isSold = (s, port, good) => GOODS[good].soldAt.includes(port) && isOpen(s, GOODS[good].madeAt);
export function maxBuyCash(s, good) {
	const room = Math.floor((shipStats(s).hold - used(s)) / GOODS[good].bulk), cash = s.coins - reserve(s);
	let n = 0; while (n < room && trade(s, good, n + 1, 'buy').total <= cash) n++;
	return n;
}
export const netWorth = s => floorE(s.coins + 0.6 * SHIPS[s.shipId].price + 0.5 * Object.entries(s.upgrades).reduce((n, [id, level]) => n + UPGRADES[id].price.slice(1, level + 1).reduce((a, b) => a + b, 0), 0)
	+ cargoRef(s) - Object.values(s.debts).reduce((n, d) => n + d.amount, 0));

// ---------- contracts ----------
const pick = (list, r) => list[Math.floor(r * list.length)];
const reward = (s, n) => Math.round(n * (REWARD_MUL[s.captainId] ?? 1));
export const TRUST_GAIN = { contract_deliver: 5, contract_procure: 6, contract_rush: 8, contract_consign: 2 };
/** The deliver steps of story-quests section 4: quest -> good, amount, port. after = the ledger shows it only once that step is done. */
export const DELIVER = { q_ch1_02: { step: 's2', goodId: 'sticky_rice', n: 6, portId: 'salt_dune' }, q_ch1_03: { step: 's2', goodId: 'sedge_mats', n: 6, portId: 'blue_kiln', after: 's1' }, q_ch2_01: { step: 's2', goodId: 'blue_ceramics', n: 4, portId: 'agar_bay' } };
const questNow = s => QUESTS.find(q => ['active', 'ready'].includes(s.quests[q].state)) ?? null;
/** ARCHITECTURE 8.7: what the open quest still needs of a good, as far as the ledger tells; null = nothing. */
export function questNeed(s, goodId) {
	const id = questNow(s), d = DELIVER[id]; if (!d || d.goodId !== goodId || s.quests[id].state !== 'active') return null;
	const { steps } = s.quests[id], n = d.n - (steps[d.step] ?? 0); return n > 0 && (!d.after || steps[d.after] >= STEPS[id][d.after]) ? { n, portId: d.portId } : null;
}
/** Round 5: first day the ship can be in port `to`, over open routes, any number of legs, each with the wind of the day it leaves. A ship does not wait in port. */
export function earliest(s, to, from = s.portId, day = s.day) {
	if (from === to) return day;
	if (!isOpen(s, to)) return Infinity;
	const seen = new Set(), queue = [[from, day]], { speed } = shipStats(s); let best = Infinity;
	for (const [port, at] of queue) for (const next of neighbors(s, port)) {
		const lands = at + days(port, next, phaseOf(at), speed), key = `${next}|${lands}`;
		if (lands >= best || seen.has(key)) continue;
		seen.add(key); if (next === to) best = lands; else queue.push([next, lands]);
	}
	return best;
}
/** ARCHITECTURE 8.7 and round 5: what accepted contracts still ask the player to buy: not sealed, and its port can still be reached by the due day. The port is that of the first one due, n the units for that port, total the units for all ports. */
export function contractNeed(s, goodId) {
	const list = s.contracts.filter(c => !c.sealed && c.goodId === goodId && earliest(s, c.toPortId) <= c.due).sort((a, b) => a.due - b.due);
	const sum = part => part.reduce((n, c) => n + c.qty, 0), portId = list[0]?.toPortId;
	return list.length ? { n: sum(list.filter(c => c.toPortId === portId)), portId, total: sum(list) } : null;
}
export const spareUnits = (s, goodId) => Math.max(0, (s.cargo[goodId]?.qty ?? 0) - (questNeed(s, goodId)?.n ?? 0) - (contractNeed(s, goodId)?.total ?? 0));
/** ARCHITECTURE 8.8: what the goods to spare may bring at a port on a day, by the ledger and the public calendar of fairs; null = no noted price. */
export function estimate(s, port, day = s.day) {
	let sum = null;
	for (const [g, c] of Object.entries(s.cargo)) {
		const cell = s.ledger[port]?.[g], spare = spareUnits(s, g); if (!cell || !spare) continue;
		const price = cell.sell * fairFactor(port, g, day) / fairFactor(port, g, cell.day);
		sum = (sum ?? 0) - costOut(c, spare); for (let n = 1; n <= spare; n++) sum += floorE(price * (1 - (n - 1) / GOODS[g].depth));
	}
	return sum;
}
/** Best noted price of the other ports; a price of a fair that is over today, or will be over on the earliest day the ship can be there, does not count (ARCHITECTURE 8.8, 8.9). */
export function bestKnown(s, g) {
	const cells = PORTS.filter(p => p !== s.portId && s.ledger[p]?.[g] && fairFactor(p, g, earliest(s, p)) >= fairFactor(p, g, s.ledger[p][g].day)).map(p => ({ portId: p, price: s.ledger[p][g].sell, day: s.ledger[p][g].day }));
	return cells.length ? cells.reduce((top, c) => (c.price > top.price ? c : top)) : null;
}
/** ARCHITECTURE 8.8: contracts that pay on landing at a port that day. gain = coins less what the bought goods cost. */
export function tripReward(s, port, day) {
	const left = {}, used = {}; let coins = 0;
	for (const c of s.contracts.filter(x => x.toPortId === port && day <= x.due).sort((a, b) => a.due - b.due)) {
		if (!c.sealed) { left[c.goodId] ??= (s.cargo[c.goodId]?.qty ?? 0) - (questNeed(s, c.goodId)?.n ?? 0); if (left[c.goodId] < c.qty) continue; left[c.goodId] -= c.qty; used[c.goodId] = (used[c.goodId] ?? 0) + c.qty; }
		coins += c.rewardCoin;
	}
	return { coins, gain: coins - Object.entries(used).reduce((n, [g, q]) => n + costOut(s.cargo[g], q), 0), used };
}
/** ARCHITECTURE 8.10, warnings (a) and (b): contracts that run out during a trip to a port, or that could be kept on their own from here and no longer from there. First due first. */
export function spoiled(s, to) {
	const day = s.day + days(s.portId, to, phaseOf(s.day), shipStats(s).speed);
	return s.contracts.filter(c => c.due < day || (keepable(s, [c]) && !keepable(s, [c], to, day))).sort((a, b) => a.due - b.due);
}
/** Warning (c): how many contracts one route can keep now, and after a trip to each port one trip away. */
export function outlook(s) { return { now: keepable(s, s.contracts), then: Object.fromEntries(neighbors(s, s.portId).map(p => [p, keepable(s, s.contracts, p, s.day + days(s.portId, p, phaseOf(s.day), shipStats(s).speed))])) }; }
/** SCREEN_SPECS section 7 and ARCHITECTURE 8.10: the ports the map may point at when it opens; null = none. wanted = port of the card, goal = port of the task. More than one only when the tie rules leave a tie. */
export function preselect(s, wanted, goal) {
	const near = neighbors(s, s.portId), port = wanted ?? (near.includes(goal) ? goal : null); if (!port) return [null];
	if (!near.includes(port)) return [port];
	const { now, then } = outlook(s), most = Math.max(...Object.values(then)); if (then[port] >= now || then[port] === most) return [port];
	// First legs that keep the most, the one done with those contracts first, then the shorter trip.
	const legs = near.filter(p => then[p] === most).map(p => { const trip = days(s.portId, p, phaseOf(s.day), shipStats(s).speed); return { p, trip, route: bestRoute(s, s.contracts, p, s.day + trip) }; }), order = (a, b) => a.route.end - b.route.end || a.trip - b.trip;
	legs.sort(order); return legs.filter(l => !order(l, legs[0])).map(l => l.p);
}
/** ARCHITECTURE 8.10: does accepting this offer cost a contract, so that the card must ask twice? For a consignment, held contracts whose missing goods cost more than all the coins, at reference prices, do not count. */
export function clashes(s, offer) {
	const held = s.contracts.filter(c => offer.templateId !== 'contract_consign' || c.sealed || Math.max(0, c.qty - (s.cargo[c.goodId]?.qty ?? 0)) * GOODS[c.goodId].ref <= s.coins);
	return keepable(s, [...held, offer]) <= keepable(s, held);
}
/** Goods that the quest, then the contracts by due day, still miss: [{ goodId, n }]. Goods on board go to them in the same order. */
export function wantedGoods(s) {
	const left = Object.fromEntries(Object.entries(s.cargo).map(([g, c]) => [g, c.qty])), out = [];
	const take = (goodId, n) => { const got = Math.min(left[goodId] ?? 0, n); left[goodId] = (left[goodId] ?? 0) - got; if (got < n) out.push({ goodId, n: n - got }); };
	for (const g of GOOD_IDS) { const q = questNeed(s, g); if (q) take(g, q.n); }
	for (const c of s.contracts.filter(x => !x.sealed && earliest(s, x.toPortId) <= x.due).sort((a, b) => a.due - b.due)) take(c.goodId, c.qty);
	return out;
}
/** ARCHITECTURE 8.10: the best route from port `at` on `day`: it keeps the most contracts (n), among equals those due first (dues, sorted), and is then done with them as early as possible (end).
 * Only time and goods on board count, not money, hold, prices or enemies. A contract whose goods are not on board, after what the quest needs, first takes a stop at an open port that sells them; the port where the route starts is such a stop too.
 * The route is walked trip by trip and every day of arrival counts, not only the first: a way round that lands later can meet a better wind and be home sooner.
 * Goods from the hold leave it only when the player presses, so a route may carry them past a port that wants them, for a contract that needs them sooner. */
export function bestRoute(s, contracts, at = s.portId, day = s.day) {
	const { speed } = shipStats(s), near = Object.fromEntries(PORTS.map(p => [p, neighbors(s, p)]));
	const all = [...contracts].sort((a, b) => a.due - b.due), spare = g => Math.max(0, (s.cargo[g]?.qty ?? 0) - (questNeed(s, g)?.n ?? 0)), seen = new Set(); let best = { n: 0, dues: [], end: day };
	const visit = (port, on, open, stock, bought, kept, end) => {
		const sold = new Set(bought); for (const c of all) if (!c.sealed && isSold(s, port, c.goodId)) sold.add(c.goodId);
		const alive = open.filter(i => all[i].due >= on), here = alive.filter(i => all[i].toPortId === port), free = here.filter(i => all[i].sealed || sold.has(all[i].goodId)), held = here.filter(i => !free.includes(i));
		// Every choice of contracts served from the hold, none included.
		for (let mask = 0; mask < 1 << held.length; mask++) {
			const given = held.filter((_, k) => mask >> k & 1), left = { ...stock }; for (const i of given) left[all[i].goodId] -= all[i].qty;
			if (given.some(i => left[all[i].goodId] < 0)) continue;
			const now = [...kept, ...free, ...given].sort((a, b) => a - b), rest = alive.filter(i => !now.includes(i)), last = free.length + given.length ? on : end, route = { n: now.length, dues: now.map(i => all[i].due), end: last };
			if (compareRoutes(route, best) < 0) best = route;
			if (now.length + rest.length < best.n || !rest.length) continue;
			const key = `${port}|${on}|${last}|${now}|${rest}|${[...sold].sort()}|${JSON.stringify(left)}`; if (seen.has(key)) continue; seen.add(key);
			for (const to of near[port]) visit(to, on + days(port, to, phaseOf(on), speed), rest, left, sold, now, last);
		}
	};
	visit(at, day, all.map((_, i) => i), Object.fromEntries(all.filter(c => !c.sealed).map(c => [c.goodId, spare(c.goodId)])), new Set(), [], day); return best;
}
/** Negative = a is the better route. */
export function compareRoutes(a, b) { if (a.n !== b.n) return b.n - a.n; for (const [i, due] of a.dues.entries()) if (due !== b.dues[i]) return due - b.dues[i]; return a.end - b.end; }
export const keepable = (s, contracts, at, day) => bestRoute(s, contracts, at, day).n;
/** Units to sell so that the coins reach the upkeep kept back (reserve): 0 = there is enough, Infinity = not even all of them do. */
export function unitsForUpkeep(s, good) { const lack = reserve(s) - s.coins; for (let n = 0; n <= (s.cargo[good]?.qty ?? 0); n++) if ((n ? trade(s, good, n, 'sell').total : 0) >= lack) return n; return Infinity; }
/** Every contract that is overdue on landing, first due first. */
export const lateContracts = (s, day) => s.contracts.filter(c => c.due < day).sort((a, b) => a.due - b.due);
/** trust-contracts, "Không trùng nhiệm vụ" (round 7): what no contract brings to a port, whatever the progress: goods that a quest delivers there, and goods made at the port that a report there opens. */
const STORY_GOODS = { salt_dune: ['sticky_rice', 'blue_ceramics', 'cinnamon_bark'], blue_kiln: ['sedge_mats', 'agarwood', 'white_pepper'], agar_bay: ['blue_ceramics'] };
/** The contract board. Round 5: a sealed contract that the present ship cannot deliver in time with the wind of today is not listed; hopeless = list it all the same, to look for such cases. */
export function board(s, port = s.portId, { hopeless = false } = {}) {
	const no = Math.floor((s.day - 1) / 6), t = tier(s, port), made = GOOD_IDS.filter(g => GOODS[g].madeAt === port), near = neighbors(s, port), out = [];
	const K = (slot, key) => rand01(`${s.seed}|contract|${port}|${no}|${slot}|${key}`);
	const add = (slot, templateId, toPortId, goodId, qty, slots, coin, due) => { const contractId = `${port}|${no}|${slot}`; if (!(s.takenOffers.board === no && s.takenOffers.ids.includes(contractId))) out.push({ contractId, templateId, fromPortId: port, toPortId, goodId, qty, slots, sealed: templateId !== 'contract_procure', rewardCoin: reward(s, coin), trustDelta: TRUST_GAIN[templateId], due }); };
	const draw = (list, key, to) => pick(list.filter(g => !STORY_GOODS[to]?.includes(g)), key);
	const ferry = slot => {
		const to = pick(near, K(slot, 'dest')), good = draw(made, K(slot, 'good'), to);
		const r = ROUTES[routeOf(port, to)], qty = Math.floor(SLOTS[t] / GOODS[good].bulk), slots = qty * GOODS[good].bulk;
		const raw = (15 + slots * r.dist / 10 * RATE[t]) * (0.9 + 0.2 * K(slot, 'reward'));
		if (slot === 0) add(0, 'contract_deliver', to, good, qty, slots, round5(raw), s.day + r.ref + 4);
		else add(2, 'contract_rush', to, good, qty, slots, round5(raw * 1.5), s.day + days(port, to, phaseOf(s.day), 12));
	};
	ferry(0);
	const pool = GOOD_IDS.filter(g => !GOODS[g].soldAt.includes(port) && isOpen(s, GOODS[g].madeAt));
	if (pool.length) {
		const good = draw(pool, K(1, 'good'), port), price = GOODS[good].base[port], qty = Math.max(1, Math.min(Math.floor(SLOTS[t] / GOODS[good].bulk), Math.floor(PROCURE_CAP[t] / price)));
		add(1, 'contract_procure', port, good, qty, null, round5(qty * price * 1.25), s.day + 14);
	}
	if (t >= 1) ferry(2);
	return out.filter(o => hopeless || !o.sealed || s.day + days(port, o.toPortId, phaseOf(s.day), shipStats(s).speed) <= o.due);
}
/** The consignment card, or null. */
export function consign(s, port = s.portId) {
	const up = SHIPS[s.shipId].upkeep;
	if (s.coins + cargoRef(s) >= 100 + 5 * up || Object.keys(s.cargo).length || s.contracts.some(c => c.templateId === 'contract_consign')) return null;
	const to = pick(neighbors(s, port), rand01(`${s.seed}|consign|${port}|${s.day}`)), good = GOOD_IDS.find(g => GOODS[g].madeAt === port), ref = ROUTES[routeOf(port, to)].ref;
	return { contractId: `consign|${port}|${s.day}`, templateId: 'contract_consign', fromPortId: port, toPortId: to, goodId: good, qty: Math.floor(8 / GOODS[good].bulk), slots: 8, sealed: true, rewardCoin: reward(s, round5(30 + ref * (6 + up))), trustDelta: 2, due: s.day + ref + 6 };
}

/** What the guild hall tells today, port-services section 5. Draws only on ports other than this one. */
export function rumor(s) {
	const R = k => rand01(`${s.seed}|rumor|${s.portId}|${s.day}|${k}`), others = openPorts(s).filter(p => p !== s.portId), sold = GOOD_IDS.filter(g => isOpen(s, GOODS[g].madeAt));
	const cells = (keep, ratio) => others.flatMap(portId => sold.filter(g => keep(portId, g)).map(goodId => ({ portId, goodId, ratio: ratio(portId, goodId) }))).sort((a, b) => a.ratio - b.ratio);
	const phaseEnd = s.day + daysLeft(s.day) - 1, nothing = { goodId: null, catId: null, price: null, qty: null, fairDay: null, day: s.day };
	const lists = {
		high: cells(() => true, (p, g) => -mid(s, p, g) / GOODS[g].avg).slice(0, 3).map(c => ({ portId: c.portId, goodId: c.goodId, price: bid(s, c.portId, c.goodId), expires: phaseEnd })),
		low: cells((p, g) => GOODS[g].soldAt.includes(p), (p, g) => mid(s, p, g) / GOODS[g].base[p]).slice(0, 3).map(c => ({ portId: c.portId, goodId: c.goodId, price: ask(s, c.portId, c.goodId), expires: phaseEnd })),
		fair: others.filter(p => fairIn(p, s.day) >= 1 && fairIn(p, s.day) <= 14).map(p => { const fairDay = s.day + fairIn(p, s.day); return { portId: p, catId: FAIRS[p].cat, fairDay, expires: fairDay - 1 }; }),
		contract: others.flatMap(p => board(s, p).filter(o => o.templateId === 'contract_procure').map(o => ({ portId: p, goodId: o.goodId, qty: o.qty, price: o.rewardCoin, expires: 6 * (Math.floor((s.day - 1) / 6) + 1) }))),
	};
	const r = R('type'), first = r < 0.4 ? 'high' : r < 0.6 ? 'low' : r < 0.8 ? 'fair' : 'contract', templateId = [first, 'high', 'low', 'fair', 'contract'].find(id => lists[id].length);
	return { templateId, ...nothing, ...pick(lists[templateId], R('item')) };
}

// ---------- encounters ----------
const traits = { reef_raider: { flee: 0.25 }, black_wave_cutter: { rage: 0.5, rageReload: 0.8 }, copper_star_enforcer: {}, black_wave_flagship: { phase2: 0.5, heavyEvery2: 55 } };
const EASE = { reef_raider: 1, copper_star_enforcer: 0.78, black_wave_cutter: 0.68, black_wave_flagship: 1 };
export const ENEMIES = Object.fromEntries(combat('## 5. Địch').map(r => [r[0], { hull: num(r[1]), speed: num(r[2]), firepower: num(r[3]), reload: num(r[4]), heavyEvery: num(r[5]), telegraph: num(r[6]), heavyMul: num(r[7]), exposed: num(r[8]), armor: num(r[9]), ...traits[r[0]] }]));
for (const r of combat('| ID | `TOLL_RATE`')) Object.assign(ENEMIES[r[0]], { tollRate: num(r[1]) || 0, tollMin: num(r[2]) || 0, loot: num(r[3]), lootGoods: r[5] === '—' ? [] : r[5].split(', ') });
export const RISK = Object.fromEntries(combat('| Tuyến | `ROUTE_RISK`').map(r => [r[0], { risk: num(r[1]), group: r[5] }]));
export const ENCOUNTERS = combat('`ENCOUNTER_TABLE`');
export const odds = (s, route, phase) => clamp(RISK[route].risk * { phase_south_wind: 1, phase_north_wind: 1.1, phase_storm: 1.4 }[phase] * (MEET_MUL[s.captainId] ?? 1), 0, 0.45);
export const riskLevel = p => (p < 0.12 ? 'low' : p < 0.25 ? 'medium' : 'high');
export const power = (s, enemyId) => (enemyId === 'black_wave_flagship' ? 1 : THREAT[stageOf(s)] * (s.shipId === 'reed_skiff' ? EASE[enemyId] : 1));
export const enemyHull = (s, enemyId, mul = 1) => Math.round(ENEMIES[enemyId].hull * power(s, enemyId) * mul);
/** The encounter that a cast-off decides. s: after voyageIndex += 1. */
export function meet(s, trip) {
	const q = s.quests, ch = trip.toPortId, day = Math.ceil(trip.days / 2);
	const e = (enemyId, script, hullMul) => ({ enemyId, isBoss: script === 'boss', script, hullMul, day, droppedSlots: 0, choiceId: null, outcome: null });
	if (q.q_ch1_03.state === 'active' && !q.q_ch1_03.steps.s1 && ch === 'blue_kiln' && !s.flags.metRaider) return e('reef_raider', 'raider', 0.8);
	if (q.q_ch2_01.state === 'active' && !q.q_ch2_01.steps.s1 && ch === 'agar_bay') return e('black_wave_cutter', 'cutter', 0.85 ** Math.min(3, s.losses.cutter));
	if (q.q_ch2_03.state === 'active' && !q.q_ch2_03.steps.s1 && trip.routeId === 'salt_dune__agar_bay') return e('black_wave_flagship', 'boss', 0.94 ** Math.min(4, s.losses.boss));
	if (q.q_ch1_02.state !== 'done' || s.encounterImmune) return null;
	const r = voyageStream(s, 'encounter');
	if (r() >= odds(s, trip.routeId, trip.phaseId)) return null;
	const row = ENCOUNTERS.find(x => x[0] === stageOf(s) && x[1] === RISK[trip.routeId].group), weights = row.slice(2).map(num), at = r() * weights.reduce((a, b) => a + b, 0);
	let sum = 0;
	return e(['reef_raider', 'black_wave_cutter', 'copper_star_enforcer'][weights.findIndex(w => at < (sum += w))], null, 1);
}
const E = s => ENEMIES[s.voyage.encounter.enemyId];
export function toll(s) {
	const t = T[stageOf(s)], full = Math.max(1, Math.ceil(clamp(E(s).tollRate * cargoRef(s), E(s).tollMin * t, 0.7 * t) * (TOLL_MUL[s.captainId] ?? 1) - 1e-9)), taken = [];
	let missing = Math.max(0, full - s.coins);
	for (const good of Object.keys(s.cargo).sort((a, b) => GOODS[a].ref - GOODS[b].ref || GOOD_IDS.indexOf(a) - GOOD_IDS.indexOf(b))) {
		let qty = 0; while (missing > 0 && qty < s.cargo[good].qty) { qty++; missing -= GOODS[good].ref; }
		if (qty) taken.push({ goodId: good, qty });
	}
	return { coins: Math.min(full, s.coins), full, taken };
}
export const chunk = s => Math.max(1, Math.ceil(0.1 * shipStats(s).hold - 1e-9));
export function evade(s, extraSlots = 0) {
	const { hold, speed } = shipStats(s), load = clamp((used(s) - extraSlots) / hold, 0, 1), dropped = s.voyage.encounter.droppedSlots + extraSlots;
	return clamp(0.6 + 0.03 * (speed * (1 - 0.5 * load) - E(s).speed) + 0.25 * Math.min(3, dropped / chunk(s)), 0.1, 0.95);
}
export const threatRatio = s => shipStats(s).firepower * (FIRE_MUL[s.captainId] ?? 1) * s.hull / (E(s).firepower * power(s, s.voyage.encounter.enemyId) * enemyHull(s, s.voyage.encounter.enemyId, s.voyage.encounter.hullMul));

// ---------- battle, naval-combat section 2 ----------
export const STANCES = { stance_close: { out: 1.4, in: 1.5 }, stance_range: { out: 1, in: 1 }, stance_withdraw: { out: 0.4, in: 0.65 } };
export const SKILLS = { skill_volley: [120, 30], skill_quick_patch: [160, 60], skill_smoke_veil: [150, 50], skill_golden_shot: [180, 60], skill_borrow_wind: [150, 50] };
export const OWN_SKILL = { captain_mai: 'skill_smoke_veil', captain_khoi: 'skill_golden_shot', captain_ba_sau: 'skill_borrow_wind' };
/** config: BattleConfig. inputsAt(tick, b): BattleInput[]. Returns the final numbers, the events, and one row per tick for comparison. */
export function battle(config, opening, inputsAt = () => []) {
	const e = ENEMIES[config.enemyId], boss = config.enemyId === 'black_wave_flagship', R = stream(config.seed), w = config.storm ? -0.08 : 0, events = [], trace = [];
	const strong = boss ? 1 : THREAT[config.stage] * (config.ship.shipId === 'reed_skiff' ? EASE[config.enemyId] : 1), eHullMax = Math.round(e.hull * strong * config.hullMul), fire = config.ship.firepower * (FIRE_MUL[config.captainId] ?? 1);
	const b = { t: 0, hull: config.ship.hull, hullMax: config.ship.hullMax, eHull: eHullMax, eHullMax, stance: opening, lock: 0, shotIn: 25, eShotIn: e.reload, mode: 'normal', modeLeft: e.heavyEvery, escape: 0, smoke: 0, wind: 0, rage: false, phase2: false, flee: 0, jettisoned: false, heavySeen: false, outcome: null, cargo: structuredClone(config.cargo), dropped: [] };
	const own = ['skill_volley', 'skill_quick_patch', OWN_SKILL[config.captainId]], cd = Object.fromEntries(own.map(id => [id, SKILLS[id][1]]));
	const slots = () => b.cargo.reduce((n, c) => n + c.qty * GOODS[c.goodId].bulk, 0) + config.sealedSlots, speed = () => config.ship.speed * (1 - 0.5 * clamp(slots() / config.ship.hold, 0, 1));
	const ds = () => (speed() - e.speed) * 0.02, say = (type, more = {}) => events.push({ type, ...more });
	const setMode = (mode, ticks) => { b.mode = mode; b.modeLeft = ticks; if (mode === 'charging') b.heavySeen = true; say('mode', { mode, ticks }); };
	const mine = (mul, sure, skill) => { const h = R(), v = R(), open = b.mode === 'exposed', hit = sure || h < clamp(0.85 + ds() + w, 0.55, 0.95); const dmg = hit ? Math.max(1, Math.round(fire * mul * STANCES[b.stance].out * (0.9 + 0.2 * v) * (open ? 1.35 : 1) * (open || sure ? 1 : 1 - e.armor))) : 0; b.eHull -= dmg; say('shot', { from: 'player', hit, dmg, heavy: false, skill }); };
	const foe = (mul, heavy) => { const h = R(), v = R(); let c = clamp(0.85 - ds() + w - (b.wind > 0 ? 0.25 : 0), 0.55, 0.95); if (b.smoke > 0) c *= 0.2; const hit = h < c, dmg = hit ? Math.max(1, Math.round(e.firepower * strong * mul * STANCES[b.stance].in * (0.9 + 0.2 * v))) : 0; b.hull -= dmg; say('shot', { from: 'enemy', hit, dmg, heavy, skill: null }); };
	const use = {
		stance(id) { if (id !== b.stance && b.lock <= 0) { b.stance = id; b.lock = 20; say('stance', { id }); } },
		jettison() {
			if (b.jettisoned || b.stance !== 'stance_withdraw' || !config.canJettison || !b.cargo.length) return;
			let need = Math.max(1, Math.ceil(0.1 * config.ship.hold - 1e-9)); const items = [];
			for (const c of [...b.cargo].sort((x, y) => GOODS[x.goodId].ref / GOODS[x.goodId].bulk - GOODS[y.goodId].ref / GOODS[y.goodId].bulk || GOOD_IDS.indexOf(x.goodId) - GOOD_IDS.indexOf(y.goodId))) { let qty = 0; while (need > 0 && qty < c.qty) { qty++; need -= GOODS[c.goodId].bulk; } if (qty) { items.push({ goodId: c.goodId, qty }); c.qty -= qty; } }
			b.cargo = b.cargo.filter(c => c.qty); b.dropped = items; b.escape += 35; b.jettisoned = true; say('jettison', { units: items.reduce((n, i) => n + i.qty, 0), items });
		},
		skill(id) {
			if (!(cd[id] <= 0)) return;
			cd[id] = SKILLS[id][0];
			const healed = id === 'skill_quick_patch' ? Math.min(b.hullMax - b.hull, Math.round(b.hullMax * 0.12)) : 0;
			say('skill', { id, healed });
			if (id === 'skill_volley') mine(1.8, false, id);
			b.hull += healed;
			if (id === 'skill_smoke_veil') { b.smoke = 40; if (b.stance === 'stance_withdraw') b.escape += 8; }
			if (id === 'skill_borrow_wind') b.wind = 60;
			if (id === 'skill_golden_shot') { mine(1, true, id); if (b.mode === 'charging') setMode('exposed', e.exposed); }
		},
	};
	const step = () => {
		if (b.eHull > 0 && --b.shotIn <= 0) { mine(1, false, null); b.shotIn = b.wind > 0 ? 16 : 25; }
		if (b.eHull <= 0) return 'win';
		const q = b.eHull / b.eHullMax;
		if (e.rage && q < e.rage && !b.rage) { b.rage = true; say('rage'); }
		if (e.phase2 && q < e.phase2 && !b.phase2) { b.phase2 = true; say('phase2'); if (b.mode === 'normal') b.modeLeft = Math.min(b.modeLeft, 20); }
		if (e.flee && q < e.flee && ++b.flee >= 60 && b.stance !== 'stance_close') return 'rout';
		b.modeLeft--;
		if (b.mode === 'normal') { if (--b.eShotIn <= 0) { foe(1, false); b.eShotIn = Math.round(e.reload * (b.rage ? e.rageReload : 1)); } if (b.modeLeft <= 0) setMode('charging', e.telegraph); } else if (b.mode === 'charging') { if (b.modeLeft <= 0) { foe(e.heavyMul, true); setMode('exposed', e.exposed); } } else if (b.modeLeft <= 0) { setMode('normal', b.phase2 ? e.heavyEvery2 : e.heavyEvery); b.eShotIn = Math.round(e.reload / 2); }
		if (b.hull <= 0) return 'lose';
		if (b.stance === 'stance_withdraw') b.escape += 0.4 * clamp(speed() / e.speed, 0.4, 1.5) * (b.wind > 0 ? 2 : 1);
		if (b.stance === 'stance_close') b.escape = Math.max(0, b.escape - 0.3);
		if (b.escape >= 100) return 'escape';
		return b.t >= 450 ? 'timeout' : null;
	};
	while (!b.outcome) {
		b.t++;
		for (const input of inputsAt(b.t, b)) use[input.kind](input.id);
		b.outcome = step();
		if (b.outcome) say('end', { outcome: b.outcome }); else { b.lock--; b.smoke--; b.wind--; for (const id of own) cd[id]--; }
		trace.push([b.t, Math.max(0, b.hull), Math.max(0, b.eHull), b.stance, b.mode, +b.escape.toFixed(6)].join(' '));
	}
	return { ...b, hull: Math.max(0, b.hull), eHull: Math.max(0, b.eHull), events, trace };
}
/** The five vectors of COMBAT_TABLES section 8. */
const kit = (shipId, hull, speed, hold, firepower) => ({ shipId, hull, hullMax: hull, speed, hold, firepower });
const A = kit('reed_skiff', 80, 10, 24, 8), C1 = kit('swallow_runner', 126, 14, 38, 12.65), D1 = kit('swallow_runner', 143, 14.8, 38, 14.3);
const go = (kind, id) => ({ kind, id }), st = id => go('stance', `stance_${id}`), sk = id => go('skill', `skill_${id}`);
const vector = (ship, captainId, enemyId, stage, seed, inputs = {}) => ({ config: { enemyId, captainId, stage, storm: false, seed, hullMul: 1, ship, cargo: [], sealedSlots: 0, canJettison: enemyId !== 'black_wave_flagship' }, inputs });
export const VECTORS = [
	vector(A, 'captain_mai', 'reef_raider', 'ch1', 1), vector(A, 'captain_khoi', 'copper_star_enforcer', 'ch1', 2),
	vector(C1, 'captain_ba_sau', 'black_wave_cutter', 'ch2', 3, { 30: [sk('volley')], 60: [sk('borrow_wind')], 81: [st('withdraw')], 101: [st('close')], 130: [st('range')], 150: [sk('volley'), sk('quick_patch')] }),
	vector(D1, 'captain_khoi', 'black_wave_flagship', 'ch2', 5, { 95: [sk('golden_shot')], 96: [st('close'), sk('volley')], 130: [st('range')], 150: [sk('quick_patch')] }),
	vector(D1, 'captain_mai', 'black_wave_flagship', 'ch2', 6, { 82: [st('withdraw'), sk('smoke_veil')], 103: [st('close'), sk('volley')], 130: [st('range')], 150: [sk('quick_patch')], 240: [sk('volley')] }),
].map((v, i) => ({ ...v, expected: combat('## 8. Vector').map(r => [r[6], r[7], r[8], r[9]].join(' '))[i] }));
