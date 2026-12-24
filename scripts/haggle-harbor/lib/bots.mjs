// Owned by QA. Bots for G4-01, G4-02 and G5. They know the docs (lib/model.mjs) and what a player can see; they import no game code.
// A captain only knows the price at the docked port and the prices written in the ledger (state.ledger).
import * as M from './model.mjs';

const { PORTS, QUESTS, GOODS, GOOD_IDS } = M;
const REGULAR = M.TIER_MIN[1], BOSS_ROUTE = 'salt_dune__agar_bay';
export const have = (s, g) => s.cargo[g]?.qty ?? 0;
export const questNow = s => QUESTS.find(q => ['active', 'ready'].includes(s.quests[q].state)) ?? null;
/** story-quests section 4: where a quest is handed in and what it wants delivered. */
export const QUEST = {
	q_ch1_01: { turnIn: 'lotus_float' },
	q_ch1_02: { turnIn: 'salt_dune', give: { stepId: 's2', goodId: 'sticky_rice', qty: 6, portId: 'salt_dune' } },
	q_ch1_03: { turnIn: 'blue_kiln', give: { stepId: 's2', goodId: 'sedge_mats', qty: 6, portId: 'blue_kiln' } },
	q_ch2_01: { turnIn: 'agar_bay', give: { stepId: 's2', goodId: 'blue_ceramics', qty: 4, portId: 'agar_bay' } },
	q_ch2_02: { turnIn: 'lotus_float' },
	q_ch2_03: { turnIn: 'lantern_wharf' },
};

// ---------- battle bots, COMBAT_TABLES section 9.1 ----------
export const FIGHTERS = { passive: null, steady: { D: 9, NOTICE: 0.6, SPREAD: 36, smart: false }, skilled: { D: 4, NOTICE: 0.95, SPREAD: 6, smart: true } };
/** Called once per tick before the tick runs. Sees the end of the tick before; returns inputs in the order stance, volley, patch, own skill. */
export function createFighter(name, captainId, seed) {
	const p = FIGHTERS[name];
	if (!p) return () => [];
	const rand = M.stream((seed ^ 0x5bd1e995) >>> 0), skills = ['skill_volley', 'skill_quick_patch', M.OWN_SKILL[captainId]], wait = {};
	let lastMode = 'normal', age = 0, seen = false;
	const good = {
		skill_quick_patch: b => b.hull / b.hullMax < 0.75,
		skill_volley: b => !p.smart || (b.mode === 'exposed' && b.stance === 'stance_close') || b.eHull < 20,
		skill_golden_shot: b => !p.smart || (b.mode === 'charging' && b.modeLeft < 14),
		skill_smoke_veil: b => !p.smart || b.mode === 'charging',
		skill_borrow_wind: b => !p.smart || b.mode !== 'exposed',
	};
	return b => {
		const out = [];
		if (b.mode !== lastMode) { lastMode = b.mode; age = 0; seen = rand() < p.NOTICE; } else age++;
		let want = 'stance_range';
		if (seen && age >= p.D) { if (b.mode === 'charging') want = 'stance_withdraw'; if (b.mode === 'exposed') want = 'stance_close'; }
		if (b.mode === 'normal' && age < p.D) want = b.stance;
		if (b.eHull / b.eHullMax < 0.25 && b.mode !== 'charging' && (p.smart || b.hull / b.hullMax > 0.35)) want = 'stance_close';
		if (want !== b.stance) out.push({ kind: 'stance', id: want });
		for (const id of skills) {
			if (b.cooldown[id] > 0) { wait[id] = null; continue; }
			wait[id] ??= Math.round(p.D + p.SPREAD * rand());
			if (wait[id] > 0) { wait[id]--; continue; }
			if (good[id](b)) out.push({ kind: 'skill', id });
		}
		return out;
	};
}

// ---------- the captain ----------
/** Goods the player has promised: the open deliver step, then procurement contracts. */
export function wants(s) {
	const q = questNow(s), give = q && s.quests[q].state === 'active' ? QUEST[q].give : null, out = [];
	if (give && s.quests[q].steps[give.stepId] < give.qty) out.push({ ...give, qty: give.qty - s.quests[q].steps[give.stepId], quest: true });
	for (const c of s.contracts) if (!c.sealed) out.push({ goodId: c.goodId, qty: c.qty, portId: c.toPortId, due: c.due, value: c.rewardCoin });
	return out;
}
const promised = s => wants(s).reduce((t, w) => ({ ...t, [w.goodId]: (t[w.goodId] ?? 0) + w.qty }), {});
/** ARCHITECTURE 8.10: Accept asks for a second press when the contract does not raise the number of contracts one route can keep.
 * For a consignment a held contract does not count when its missing goods cost more, at the reference price of the good, than the captain has. */
export function acceptAsks(s, offer) {
	const held = offer.templateId === 'contract_consign' ? s.contracts.filter(c => c.sealed || Math.max(0, c.qty - have(s, c.goodId)) * GOODS[c.goodId].ref <= s.coins) : s.contracts;
	return M.keepable(s, [...held, offer]) <= M.keepable(s, held);
}
/** Good enough for the Wave Lord: between kits D0 and D1 of COMBAT_TABLES section 1; hull near full. */
export const fitForBoss = s => s.shipId !== 'reed_skiff' && s.upgrades.upg_cannon >= 2 && s.upgrades.upg_hull >= 1 && s.hull >= 0.9 * M.shipStats(s).hull;
const regulars = s => PORTS.filter(p => s.trust[p] >= REGULAR).length;
const joined = (a, b) => M.routeOf(a, b) !== null;

/** What the unit prices do while one trades here: next() gives the price of one more unit. */
function curve(s, goodId, side) {
	const base = M.mid(s, s.portId, goodId, s.day, 0), spread = M.SPREAD[M.tier(s)], step = 1 / GOODS[goodId].depth;
	let x = M.pressure(s, s.portId, goodId);
	return () => {
		let price;
		if (side === 'buy') { price = M.ceilE(base * (1 + x) * (1 + spread)); x = Math.min(0.5, x + step); }
		else { x = Math.max(-0.5, x - step); price = M.floorE(base * (1 + x) * (1 - spread)); }
		return Math.max(1, price);
	};
}
/** Price expected at another port: the ledger, else the average price of the good. */
const guess = (s, port, goodId) => s.ledger[port]?.[goodId]?.sell ?? GOODS[goodId].avg * 0.9;

/** Best load for one destination with this money and room: units one by one, by profit per slot. */
function load(s, to, cash, room, taken = {}) {
	const lots = GOOD_IDS.filter(g => M.isSold(s, s.portId, g)).map(g => { const next = curve(s, g, 'buy'); return { g, next, ask: next(), n: taken[g] ?? 0, buy: 0, sell: guess(s, to, g) }; });
	let profit = 0;
	for (;;) {
		let best = null, top = 0;
		for (const l of lots) {
			if (GOODS[l.g].bulk > room || l.ask > cash) continue;
			const gain = (l.sell * (1 - l.n / GOODS[l.g].depth) - l.ask) / GOODS[l.g].bulk;
			if (gain > top) { top = gain; best = l; }
		}
		if (!best) break;
		profit += top * GOODS[best.g].bulk; cash -= best.ask; room -= GOODS[best.g].bulk; best.n++; best.buy++; best.ask = best.next();
	}
	return { profit, items: lots.filter(l => l.buy).map(l => ({ goodId: l.g, qty: l.buy })) };
}

/**
 * One captain. ending: 'fight' or 'pact'. Habits: credit (buys on credit once in a while), waste ([trip] throws the money away after that trip),
 * coward (never fights by choice, throws cheap goods to get away), brave (fights the boss in any ship), shy (never sails the boss route), repairs: false (never mends the hull).
 * inPort(state) is a generator: it yields one action, gets the next state back, and ends with voyage.castOff.
 */
export function createCaptain({ ending = 'fight', repairs = true, credit = false, waste = 0, brave = false, coward = false, shy = false, rumors = true } = {}) {
	const mem = { trips: 0, stall: 0, mark: '', wasted: false };
	const pact = () => ending === 'pact';
	/** Ports that still need trust for the step in hand. */
	function lowPorts(s) {
		const q = questNow(s), low = M.openPorts(s).filter(p => s.trust[p] < REGULAR).sort((a, b) => s.trust[b] - s.trust[a]);
		if (q === 'q_ch2_02' && s.quests[q].state === 'active') return low.slice(0, Math.max(0, 3 - regulars(s)));
		return q === 'q_ch2_03' && s.quests[q].state === 'active' && pact() && !s.flags.pactReady ? low : [];
	}
	const bossWaits = s => questNow(s) === 'q_ch2_03' && s.quests.q_ch2_03.state === 'active';
	const wantsBoss = s => !shy && bossWaits(s) && (pact() ? s.flags.pactReady : brave || fitForBoss(s));
	/** Where the story sends the captain now: { port: weight }. */
	function goals(s) {
		const q = questNow(s), out = {}, aim = (p, w = 1) => { out[p] = Math.max(out[p] ?? 0, w); };
		if (!q) return out;
		if (s.quests[q].state === 'ready') { aim(QUEST[q].turnIn, 1.5); return out; }
		for (const w of wants(s)) {
			const need = w.qty - have(s, w.goodId);
			if (need <= 0) aim(w.portId, w.quest ? 1 : 0.8); else for (const p of GOODS[w.goodId].soldAt) if (M.isSold(s, p, w.goodId)) aim(p, w.quest ? 1 : 0.5);
		}
		if (q === 'q_ch1_01') aim('lotus_float', 3);
		if (q === 'q_ch1_03' && !wants(s).some(w => w.quest)) aim('blue_kiln');
		if (q === 'q_ch2_01' && !wants(s).some(w => w.quest)) aim('agar_bay');
		for (const p of lowPorts(s)) aim(p, 0.8);
		if (wantsBoss(s)) { aim('salt_dune'); aim('agar_bay'); }
		return out;
	}
	const contractsNeeded = s => questNow(s) === 'q_ch1_02' && s.quests.q_ch1_02.steps.s1 < 2;
	/** Worth of handing in one contract of this port, in coins. */
	function contractWorth(s, c) {
		const t = M.T[M.stageOf(s)];
		return c.rewardCoin + (contractsNeeded(s) ? t : 0) + (lowPorts(s).includes(c.fromPortId) ? 0.6 * t : 0.05 * t);
	}

	function* inPort(first) {
		let s = first;
		const reserve = () => M.reserve(s);
		const mark = JSON.stringify([s.quests, regulars(s)]);
		mem.stall = mark === mem.mark ? mem.stall + 1 : 0; mem.mark = mark; mem.trips++;
		function* story() {
			for (;;) {
				const q = questNow(s), give = q && QUEST[q].give;
				if (q && s.quests[q].state === 'ready' && QUEST[q].turnIn === s.portId) { s = yield { type: 'quest.report' }; continue; }
				if (give && s.quests[q].state === 'active' && give.portId === s.portId && s.quests[q].steps[give.stepId] < give.qty && have(s, give.goodId)) { s = yield { type: 'quest.deliver' }; continue; }
				const c = s.contracts.find(x => !x.sealed && x.toPortId === s.portId && x.due >= s.day && have(s, x.goodId) >= x.qty);
				if (!c) return;
				s = yield { type: 'guild.handOver', contractId: c.contractId };
			}
		}
		yield* story();
		if (rumors && !s.rumorHeard) s = yield { type: 'guild.listen' };

		// Sell what is not promised to anyone, unless a neighbour pays clearly more.
		const near = M.neighbors(s, s.portId), keep = promised(s);
		for (const g of GOOD_IDS) {
			const n = have(s, g) - (keep[g] ?? 0);
			if (n <= 0) continue;
			const here = M.bid(s, s.portId, g), away = Math.max(...near.map(p => s.ledger[p]?.[g]?.sell ?? 0));
			if (GOODS[g].madeAt === s.portId || (here < 0.8 * away && here < 1.1 * s.cargo[g].cost / s.cargo[g].qty)) { if (s.coins > 2 * reserve()) continue; }
			s = yield { type: 'market.sell', goodId: g, qty: n };
		}
		yield* story(); // the sale may have finished the first quest
		const debt = s.debts[s.portId];
		if (debt && s.coins >= debt.amount + reserve()) s = yield { type: 'guild.payDebt' };

		// A bad day: the money goes until only a consignment is left.
		if (waste && mem.trips >= waste && !mem.wasted) {
			mem.wasted = true;
			for (let n = 0; n < 60 && s.coins > 60; n++) {
				const g = GOOD_IDS.filter(x => M.isSold(s, s.portId, x) && !keep[x] && M.maxBuyCash(s, x) > 0).sort((a, b) => M.maxBuyCash(s, b) * GOODS[b].ref - M.maxBuyCash(s, a) * GOODS[a].ref)[0];
				if (!g) break;
				s = yield { type: 'market.buy', goodId: g, qty: M.maxBuyCash(s, g), credit: false };
				s = yield { type: 'market.sell', goodId: g, qty: have(s, g) };
			}
		}
		const purse = { ch1: 150, ch2: 260, free_trade: 600 }[M.stageOf(s)], max = M.shipStats(s).hull, fixAll = Math.ceil((max - s.hull) * M.SHIPS[s.shipId].repair);
		if (repairs && s.hull < 0.85 * max && s.coins > (wantsBoss(s) || s.hull < 0.4 * max ? 1 : 0.4) * fixAll + reserve() + 40) s = yield { type: 'shipyard.repair' };
		yield* yard(purse);

		// Contracts that cost nothing: goods already in the hold, or on sale next door when the captain needs contracts.
		const offers = () => { const card = M.consign(s); return [...(card ? [card] : []), ...M.board(s)]; }, room = () => M.shipStats(s).hold - M.used(s), busy = () => s.contracts.filter(c => c.templateId !== 'contract_consign').length;
		for (const c of offers().filter(o => !o.sealed)) {
			const spare = have(s, c.goodId) - (promised(s)[c.goodId] ?? 0), help = contractsNeeded(s) || lowPorts(s).includes(s.portId);
			const cheap = near.some(p => M.isSold(s, p, c.goodId)) && s.coins > c.rewardCoin + reserve() && c.qty * GOODS[c.goodId].bulk <= room();
			if (busy() < 3 && (spare >= c.qty || (help && cheap && !s.contracts.some(x => !x.sealed)))) { s = yield { type: 'guild.accept', contractId: c.contractId }; yield* story(); }
		}
		// Goods for the story, bought where they are sold.
		for (const w of wants(s)) {
			const need = w.qty - have(s, w.goodId), can = M.isSold(s, s.portId, w.goodId) ? Math.min(need, M.maxBuyCash(s, w.goodId)) : 0;
			if (w.portId !== s.portId && can > 0) s = yield { type: 'market.buy', goodId: w.goodId, qty: can, credit: false };
		}

		// The trip: what the cargo, the contracts and the story are worth, per destination.
		const t = M.T[M.stageOf(s)], goal = goals(s), push = t * (1.2 + 0.3 * mem.stall), cross = wantsBoss(s) && ['salt_dune', 'agar_bay'].includes(s.portId);
		const plans = M.neighbors(s, s.portId).map(to => {
			const phase = M.phaseOf(s.day), days = M.days(s.portId, to, phase, M.shipStats(s).speed), boss = bossWaits(s) && M.routeOf(s.portId, to) === BOSS_ROUTE;
			let space = room(), free = 3 - busy(), worth = 0;
			const take = [], ripe = s.contracts.filter(c => c.sealed && c.toPortId === to && s.day + days <= c.due);
			for (const c of ripe) worth += contractWorth(s, c);
			for (const c of offers().filter(o => o.sealed && o.toPortId === to && s.day + days <= o.due)) {
				if (c.slots > space || (c.templateId !== 'contract_consign' && free <= 0)) continue;
				take.push(c); space -= c.slots; worth += contractWorth(s, c); if (c.templateId !== 'contract_consign') free--;
			}
			const cargo = load(s, to, Math.max(0, s.coins - reserve()), space), owned = Object.entries(s.cargo).reduce((n, [g, c]) => n + (promised(s)[g] ? 0 : c.qty * guess(s, to, g) * 0.8), 0);
			const pull = Math.max(0, ...Object.entries(goal).map(([p, w]) => (p === to ? w : p !== s.portId && joined(p, to) && !joined(p, s.portId) ? 0.5 * w : 0)));
			const owe = s.debts[to] ? (s.debts[to].due - s.day < 8 ? 2 : 0.5) * t : 0, risk = 0.25 * t * M.odds(s, M.routeOf(s.portId, to), phase);
			const score = (boss ? (cross ? 1e6 : -1e6) : 0) + cargo.profit + worth + owned + pull * push + owe - M.fee(s, to) - risk - 0.02 * t * days;
			return { to, take, score };
		}).sort((a, b) => b.score - a.score);
		const plan = plans[0];
		for (const c of plan.take) s = yield { type: 'guild.accept', contractId: c.contractId };
		const cargo = load(s, plan.to, Math.max(0, s.coins - reserve()), room());
		for (const { goodId, qty } of cargo.items) {
			const n = Math.min(qty, M.maxBuyCash(s, goodId));
			if (n > 0) s = yield { type: 'market.buy', goodId, qty: n, credit: false };
		}
		if (credit && M.tier(s) > 0 && !s.debts[s.portId] && !Object.values(s.debts).some(d => d.due < s.day) && mem.trips % 5 === 0) {
			const limit = Math.floor(M.CREDIT[M.tier(s)] / 1.05 - 1), more = load(s, plan.to, limit, room()).items[0];
			if (more) s = yield { type: 'market.buy', goodId: more.goodId, qty: more.qty, credit: true };
		}
		// Goods on board and too little for the fee: the shore pays it.
		while (s.coins < M.fee(s, plan.to) && Object.keys(s.cargo).length) {
			const g = Object.keys(s.cargo).sort((a, b) => Number(Boolean(promised(s)[a])) - Number(Boolean(promised(s)[b])))[0];
			s = yield { type: 'market.sell', goodId: g, qty: 1 };
		}
		yield { type: 'voyage.castOff', toPortId: plan.to };

		function* yard(keepCoins) {
			const up = s.upgrades, late = ['q_ch2_02', 'q_ch2_03', null].includes(questNow(s));
			const list = s.shipId === 'reed_skiff' ? [['upg_hold', 1], ['upg_hull', 1], ...(late ? [['ship', 'swallow_runner']] : [['upg_cannon', 1]])]
				: [['upg_cannon', 1], ['upg_hull', 1], ['upg_hold', 1], ['upg_cannon', 2], ['upg_hull', 2], ['upg_sail', 1], ...(s.losses.boss > 2 ? [['upg_cannon', 3], ['upg_hull', 3]] : [])];
			for (const [what, level] of list) {
				if (what === 'ship') {
					const cost = M.SHIPS[level].price - M.floorE(0.6 * M.SHIPS[s.shipId].price);
					if (s.coins >= cost + keepCoins) { s = yield { type: 'shipyard.swap', shipId: level }; yield* yard(keepCoins); }
					return;
				}
				if (up[what] >= level) continue;
				const tier = [0, 0, 1, 2][up[what] + 1];
				if (M.tier(s) < tier) continue;
				if (s.coins < M.UPGRADES[what].price[up[what] + 1] + keepCoins) return;
				s = yield { type: 'shipyard.upgrade', upgradeId: what };
				yield* yard(keepCoins);
				return;
			}
		}
	}

	/** The choice in front of an enemy: enc_settle, enc_parley, enc_evade or enc_fight, with goods to throw first. */
	function meet(s) {
		const e = s.voyage.encounter, health = s.hull / M.shipStats(s).hull;
		if (e.isBoss) return { choiceId: pact() ? (s.flags.pactReady ? 'enc_settle' : 'enc_evade') : brave || fitForBoss(s) ? 'enc_fight' : 'enc_evade', drop: [] };
		if (!coward && health >= 0.6 && M.threatRatio(s) >= 0.6) return { choiceId: 'enc_fight', drop: [] };
		const { coins, taken } = M.toll(s), price = coins + taken.reduce((n, i) => n + i.qty * GOODS[i.goodId].ref, 0), cheap = M.dropOrder(s).find(i => GOODS[i.goodId].ref / GOODS[i.goodId].bulk <= 10 && !promised(s)[i.goodId]);
		const n = cheap ? Math.min(cheap.qty, Math.ceil(M.chunk(s) / GOODS[cheap.goodId].bulk)) : 0;
		if (M.evade(s, cheap ? n * GOODS[cheap.goodId].bulk : 0) >= (coward ? 0.4 : 0.55) && price > 0.1 * M.T[M.stageOf(s)] && health > 0.3) return { choiceId: 'enc_evade', drop: cheap ? [{ goodId: cheap.goodId, qty: n }] : [] };
		return { choiceId: 'enc_parley', drop: [] };
	}
	return { inPort, meet, mem, setEnding(next) { ending = next; }, setBrave(on) { brave = on; }, setRepairs(on) { repairs = on; } };
}
