// Owned by QA. Whole campaigns through the one action gate, encounters and battles on. Bots: lib/bots.mjs. Expected numbers: docs, lib/model.mjs.
// node scripts/haggle-harbor/sim/run.mjs campaign [--seeds 300] [--from 1] [--captain id] [--ending fight|pact] [--fighter steady] [--workers 6]   G4-02
//                                        pace     [--seeds 200]   G5-08: trips, days and minutes of a captain who follows the story
//                                        endings  [--seeds 300]   G5-09: six ways to the end from q_ch2_03
//                                        one --seed n --captain id --ending e [--habit h] [--fighter f]   prints every action of one campaign
// Every line of a failure names seed, captain, ending, habit and fighter, which is all `one` needs to repeat it. Exit code 1 on any failure.
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createCaptain, createFighter, questNow } from '../lib/bots.mjs';
import * as M from '../lib/model.mjs';
import { checkInvariants, dispatch, eventProblems, legalActions, sys } from '../lib/rig.mjs';

/** story-quests section 5 with T = 80 / 250 / 250 and G = 20. */
const REWARD = { q_ch1_01: 60, q_ch1_02: 160, q_ch1_03: 240, q_ch2_01: 500, q_ch2_02: 750, q_ch2_03: 1250 };
const GIFT = { q_ch1_01: { lotus_float: 10 }, q_ch1_02: { salt_dune: 10 }, q_ch1_03: { blue_kiln: 10 }, q_ch2_01: { agar_bay: 10 }, q_ch2_02: { lotus_float: 10 }, q_ch2_03: Object.fromEntries(M.PORTS.map(p => [p, 5])) };
const MINUTES = 1.2; // per trip, ECONOMY_TABLES section 11
/** Seconds a person needs, [quick, usual, slow]. ASSUMED by QA, not measured on people: per action in port, to look around and choose a destination, per voyage, per encounter with its result, per line of dialogue, once for the title and the first look. */
const PACE = { action: [4, 6, 9], port: [6, 14, 25], voyage: [3, 5, 6], meeting: [5, 9, 14], line: [2, 4, 6], once: [30, 60, 120] };
const HABITS = { plain: {}, credit: { credit: true }, waste: { waste: 6 }, wasteLate: { waste: 14 }, coward: { coward: true } };
const text = o => JSON.stringify(o);

/** One game: applies actions and checks every promise the documents make about them. */
export function createGame(captainId, seed, { say, state = null } = {}) {
	const g = { s: state, problems: [], trips: 0, count: { battles: 0, lost: 0, bossLost: 0, broke: 0, consign: 0, missed: 0, evadeFailed: 0, jettison: 0, credit: 0, met: 0, reloads: 0 }, marks: {}, rewards: {}, persist: null };
	const bad = message => { if (g.problems.length < 12) g.problems.push(`trip ${g.trips} day ${g.s?.day} ${g.s?.portId}: ${message}`); };
	g.bad = bad;
	g.act = action => {
		const before = g.s;
		if (/^(market|guild|shipyard|quest)\./.test(action.type)) g.count.actions = (g.count.actions ?? 0) + 1;
		let r;
		try { r = dispatch(before, action); } catch (e) { bad(`EXCEPTION in ${text(action)}: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); return null; }
		say?.(`${r.ok ? 'ok     ' : 'REFUSED'} ${text(action).slice(0, 170)}${r.ok ? '' : ` ${r.reason} ${text(r.data)}`}`);
		if (!r.ok) { bad(`the documents allow ${text(action)}, the game refuses: ${r.reason} ${text(r.data)}`); return null; }
		const s = g.s = r.state, was = before ?? s;
		if (r.persist) g.persist = r.persist;
		for (const p of r.events.flatMap(e => eventProblems(e))) bad(p);
		for (const p of checkInvariants(s)) bad(`checkInvariants after ${action.type}: ${text(p)}`);
		if (!Number.isSafeInteger(s.coins) || s.coins < 0) bad(`coins are ${s.coins} after ${text(action)}`);
		const { hold, hull } = M.shipStats(s), used = M.used(s);
		if (used > hold) bad(`overfull hold ${used}/${hold} after ${text(action)}`);
		if (!(s.hull >= 1 && s.hull <= hull)) bad(`hull ${s.hull}/${hull} after ${text(action)}`);
		for (const [good, c] of Object.entries(s.cargo)) if (!Number.isInteger(c.qty) || c.qty < 1 || c.cost < 0) bad(`cargo ${good} ${text(c)}`);
		if (!s.voyage && s.coins <= 60 && !Object.keys(s.cargo).length) g.count.broke++;
		// Coins move only by what an event says.
		let coins = 0;
		for (const e of r.events) {
			if (e.type === 'goodsBought' && !e.credit) coins -= e.cost;
			if (e.type === 'goodsSold') coins += e.revenue;
			if (e.type === 'coinChanged') coins += e.after - e.before;
			if (e.type === 'voyageStarted') coins -= e.upkeep;
			if (e.type === 'encounterResolved') { coins += e.coinDelta; if (e.outcome === 'lose') g.count[e.isBoss ? 'bossLost' : 'lost']++; if (e.isBoss && (e.coinDelta || e.cargoLost.length)) bad(`the boss took or gave something: ${text(e)}`); }
			if (e.type === 'contractCompleted') coins += e.rewardCoin;
			if (e.type === 'contractFailed') g.count.missed++;
			if (e.type === 'contractAccepted' && e.templateId === 'contract_consign') g.count.consign++;
			if (e.type === 'evadeFailed') g.count.evadeFailed++;
			if (e.type === 'questStateChanged' && e.state === 'done') {
				coins += e.rewardCoin;
				if (g.rewards[e.questId]) bad(`${e.questId} is rewarded twice`);
				g.rewards[e.questId] = e.rewardCoin;
				if (e.rewardCoin !== REWARD[e.questId]) bad(`${e.questId} pays ${e.rewardCoin}, story-quests says ${REWARD[e.questId]}`);
				for (const p of M.PORTS) { const want = Math.min(120, was.trust[p] + (GIFT[e.questId][p] ?? 0)); if (s.trust[p] !== want) bad(`${e.questId}: trust at ${p} is ${s.trust[p]}, expected ${want}`); }
				g.marks[e.questId] = { trips: g.trips, day: s.day, coins: s.coins, worth: M.netWorth(s), shipId: s.shipId };
			}
		}
		if (before && s.coins !== was.coins + coins) bad(`${action.type}: coins went ${was.coins} -> ${s.coins}, the events explain ${coins}`);
		if (was.flags.pactReady && !s.flags.pactReady) bad(`${action.type} closes the pact again`);
		// Trades cost what trading-market says.
		if (/^market\./.test(action.type)) {
			const side = action.type.slice(7), want = M.trade(was, action.goodId, action.qty, side).total, e = r.events.find(x => x.type.startsWith('goods'));
			if ((side === 'buy' ? e.cost : e.revenue) !== want) bad(`${text(action)} moved ${side === 'buy' ? e.cost : e.revenue} coins, the tables say ${want}`);
			if (action.credit) g.count.credit++;
		}
		// Sealed goods leave the ship only by a contract that ends in port.
		if (before) {
			const ended = new Set(r.events.filter(e => /^contract(Completed|Failed)$/.test(e.type)).map(e => e.contractId));
			for (const c of was.contracts) { const now = s.contracts.find(x => x.contractId === c.contractId); if (now ? text(now) !== text(c) : !ended.has(c.contractId)) bad(`contract ${c.contractId} ${now ? 'changed' : 'was lost'} in ${action.type}`); }
			if (ended.size && !['voyage.arrive', 'guild.handOver'].includes(action.type)) bad(`${action.type} ended a contract`);
			for (const [i, q] of M.QUESTS.entries()) { const order = ['locked', 'active', 'ready', 'done']; if (order.indexOf(s.quests[q].state) < order.indexOf(was.quests[q].state)) bad(`${q} went back from ${was.quests[q].state} to ${s.quests[q].state}`); if (i && s.quests[q].state !== 'locked' && s.quests[M.QUESTS[i - 1]].state !== 'done') bad(`${q} opened before the one ahead of it was done`); }
		}
		return r;
	};
	/** Save and load as a reload does. */
	g.reload = () => {
		const back = sys.save.deserialize(sys.save.serialize(g.s));
		g.count.reloads++;
		if (back.status !== 'ok') { bad(`the save cannot be read back: ${back.status}`); return; }
		const sorted = o => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sorted(o[k])])) : o);
		if (text(sorted(back.state)) !== text(sorted(g.s))) bad('the save changed the campaign');
		g.s = back.state;
	};
	if (!state) g.act({ type: 'campaign.start', captainId, seed });
	return g;
}

/** Sails until free trade, the trip limit or a fault. stopAt(state) ends the run early in port. */
export function sail(g, captain, { fighter = 'steady', limit = 200, stopAt = () => false, reloads = false, say, onTrip } = {}) {
	const chance = () => M.rand01(`${g.s.seed}|reload|${g.trips}`);
	for (;;) {
		if (g.problems.length) return 'fault';
		if (g.s.quests.q_ch2_03.state === 'done') return 'done';
		if (stopAt(g.s)) return 'stopped';
		if (g.trips >= limit) { g.bad(`no end after ${limit} trips: quest ${questNow(g.s)} ${text(g.s.quests[questNow(g.s)])} trust ${text(g.s.trust)} coins ${g.s.coins} ship ${g.s.shipId}`); return 'stuck'; }
		onTrip?.(g, captain);
		if (reloads && chance() < 0.1) g.reload();
		// No dead end: there is always a way to sail, at worst after selling the goods on board.
		const open = legalActions(g.s);
		if (!open.some(a => a.type === 'voyage.castOff') && !open.some(a => a.type === 'market.sell')) { g.bad(`STUCK in port: ${text(open)}`); return 'stuck'; }
		if (!open.some(a => a.type === 'voyage.castOff')) g.count.sellFirst = (g.count.sellFirst ?? 0) + 1;
		say?.(`--- trip ${g.trips + 1}, day ${g.s.day}, ${g.s.portId}, ${g.s.coins} coins, hull ${g.s.hull}, hold ${M.used(g.s)}/${M.shipStats(g.s).hold}, ${g.s.shipId}, quest ${questNow(g.s)} ${text(g.s.quests[questNow(g.s)].steps)}, trust ${Object.values(g.s.trust)}`);

		const plan = captain.inPort(g.s);
		let next = plan.next(), steps = 0;
		while (!next.done) {
			if (++steps > 400) { g.bad('the bot never leaves port'); return 'fault'; }
			const r = g.act(next.value);
			if (!r) return 'fault';
			next = plan.next(r.state);
		}
		if (!g.s.voyage) { g.bad('no voyage after leaving'); return 'fault'; }
		g.trips++;
		const { day, voyage: { days } } = g.s;
		for (let n = 0; g.s.voyage; n++) {
			if (n > 12) { g.bad(`STUCK at sea: ${text(g.s.voyage)}`); return 'stuck'; }
			const v = g.s.voyage, e = v.encounter;
			if (v.leg === 'sailing' && e && !e.outcome) {
				g.count.met++;
				// Nobody sails past an enemy.
				if (dispatch(g.s, { type: 'voyage.arrive' }).ok) g.bad('voyage.arrive passes an enemy that is still ahead');
				if (!g.act({ type: 'voyage.meet' })) return 'fault';
			} else if (v.leg === 'encounter') {
				const { choiceId, drop } = captain.meet(g.s);
				if (drop.length) { g.count.jettison++; if (!g.act({ type: 'encounter.jettison', items: drop })) return 'fault'; }
				const settle = choiceId === 'enc_settle', kept = g.s;
				if (!g.act(settle ? { type: 'encounter.settle' } : { type: 'encounter.choose', choiceId })) return 'fault';
				if (settle && (kept.coins !== g.s.coins || kept.hull !== g.s.hull || text(kept.cargo) !== text(g.s.cargo))) g.bad('settling cost something');
				if (settle) checkEnd('pact');
			} else if (v.leg === 'battle') {
				const { createBattle, startBattle, stepBattle } = sys.battle, config = sys.encounter.battleConfig(g.s), battle = createBattle(config), play = createFighter(fighter, g.s.captainId, config.seed);
				startBattle(battle, 'stance_range');
				while (!battle.outcome) { if (battle.t > 450) { g.bad('a battle runs past 450 ticks'); return 'stuck'; } stepBattle(battle, play(battle)); }
				g.count.battles++;
				g.count.ticks = (g.count.ticks ?? 0) + battle.t;
				say?.(`       battle with ${config.enemyId}: ${battle.outcome} at tick ${battle.t}, hull ${battle.hull}/${battle.hullMax}, enemy ${battle.eHull}/${battle.eHullMax}`);
				if (!g.act({ type: 'battle.end', log: battle.log })) return 'fault';
				if (g.s.ending && e.isBoss) checkEnd('fight');
			} else if (v.leg === 'result') { if (!g.act({ type: 'voyage.resume' })) return 'fault'; } else if (!g.act({ type: 'voyage.arrive' })) return 'fault';
		}
		if (g.s.day !== day + days) g.bad(`a trip of ${days} days took ${g.s.day - day}`);
		if (g.promise) {
			// What was saved when the ending was decided is what the player has after landing.
			if (text(g.promise) !== text(g.s)) g.bad('the state saved when the ending was decided differs from the state after landing');
			g.promise = null;
		}
	}
	function checkEnd(ending) {
		if (g.s.ending !== ending) { g.bad(`ending is ${g.s.ending}, expected ${ending}`); return; }
		if (!g.persist || g.persist.voyage || g.persist.ending !== ending || g.persist.portId !== g.s.voyage.toPortId) g.bad(`the ending is not saved at once in the port of destination: ${text({ portId: g.persist?.portId, ending: g.persist?.ending })}`);
		g.promise = g.persist;
	}
}

// ---------- the three measurements ----------
/** 1 of 10 seeds loses every battle it fights, 1 throws its money away early, 1 late, 1 buys on credit, 1 never fights by choice. */
const habitOf = i => ({ 1: ['plain', 'passive'], 3: ['waste', 'steady'], 5: ['wasteLate', 'passive'], 7: ['credit', 'steady'], 9: ['coward', 'steady'] })[i % 10] ?? ['plain', i % 2 ? 'skilled' : 'steady'];
function campaign({ seed, captainId, ending, habit, fighter, say, limit = 200 }) {
	const [h, f] = habit ? [habit, fighter ?? 'steady'] : habitOf(seed), g = createGame(captainId, seed, { say });
	// A captain who presses nothing cannot beat the boss. He tries three times; then a friend shows him how.
	const captain = createCaptain({ ending, ...HABITS[h], brave: false }), pick = () => (f === 'passive' && !(g.count.bossLost >= 3) ? 'passive' : f === 'passive' ? 'skilled' : f);
	const how = { reloads: !habit || seed % 2 === 0, limit, say, get fighter() { return pick(); } };
	const end = sailWith(g, captain, how, pick);
	if (end === 'done' && g.s.ending !== ending) g.bad(`wanted the ${ending} ending, got ${g.s.ending}`);
	return { seed, captainId, ending, habit: h, fighter: f, end, trips: g.trips, day: g.s?.day, marks: g.marks, count: g.count, worth: g.s && M.netWorth(g.s), problems: g.problems };
}
/** The fighter may change between trips. */
function sailWith(g, captain, options, pick) {
	for (;;) {
		const at = g.trips, end = sail(g, captain, { ...options, fighter: pick(), stopAt: () => g.trips > at });
		if (end !== 'stopped') return end;
	}
}
const toBoss = s => questNow(s) === 'q_ch2_03';
/** G5-09, from q_ch2_03 active. */
const WAYS = {
	a: ['only fight', { ending: 'fight' }], b: ['only settle', { ending: 'pact' }], c: ['lose to the boss 5 times, then settle', { ending: 'fight', brave: true, repairs: false }],
	d: ['5 ports trust_regular, still fight', { ending: 'fight' }], e: ['5 ports, then one drops', { ending: 'pact' }], f: ['0 coins, empty hold, no trust, hull 1', { ending: 'fight' }], g: ['as f, settle', { ending: 'pact' }],
};
function way({ seed, captainId, name, say }) {
	const g = createGame(captainId, seed, { say }), first = createCaptain({ ending: 'pact', shy: true });
	if (sail(g, first, { stopAt: toBoss, say }) !== 'stopped') return { seed, captainId, name, trips: 0, problems: [`never reached q_ch2_03: ${g.problems[0]}`] };
	const start = g.trips, captain = createCaptain(WAYS[name][1]), limit = start + 120;
	let fighter = 'steady', end;
	if (name === 'f' || name === 'g') {
		g.s = { ...structuredClone(g.s), coins: 0, cargo: {}, contracts: [], debts: {}, hull: 1, trust: Object.fromEntries(M.PORTS.map(p => [p, 0])), flags: { ...g.s.flags, pactReady: false } };
	}
	if (name === 'c') {
		end = sail(g, captain, { fighter: 'passive', limit, say, stopAt: s => s.losses.boss >= 5 });
		if (end === 'stopped') { if (!(g.s.losses.boss >= 5)) g.bad('five defeats are not counted'); captain.setEnding('pact'); captain.setBrave(false); captain.setRepairs(true); }
	}
	if (name === 'd' || name === 'e') {
		const friend = createCaptain({ ending: 'pact', shy: true });
		end = sail(g, friend, { limit, say, stopAt: s => s.flags.pactReady });
		if (end === 'stopped' && name === 'e') {
			// One port falls back: rule 9 of sea-encounters section 9 uses 12 points. It must not close the pact.
			g.s = structuredClone(g.s); g.s.trust.agar_bay = 12;
		}
	}
	if (!g.problems.length) end = sail(g, captain, { fighter, limit, say });
	const want = WAYS[name][1].ending === 'pact' || name === 'c' ? 'pact' : 'fight';
	const lucky = name === 'c' && g.s.losses.boss < 5 && g.s.ending === 'fight';
	if (end === 'done' && g.s.ending !== want && !lucky) g.bad(`wanted ${want}, got ${g.s.ending}`);
	return { seed, captainId, name, lucky, trips: g.trips - start, reward: g.rewards.q_ch2_03, count: g.count, problems: g.problems };
}

/** The bots are the ones of COMBAT_TABLES section 9.1: its reference battles B1-B3, to the tick. */
export function reference() {
	const R = [['B1', 'captain_mai', 'reed_skiff', [0, 0, 0, 0], 'black_wave_cutter', 'steady', 4, 'win 337 23/80 0/102'], ['B2', 'captain_khoi', 'reed_skiff', [0, 0, 0, 0], 'black_wave_cutter', 'skilled', 3, 'win 250 15/80 0/102'],
		['B3', 'captain_ba_sau', 'swallow_runner', [2, 1, 1, 2], 'black_wave_flagship', 'skilled', 2, 'win 296 57/143 0/255']];
	return R.flatMap(([id, captainId, shipId, [upg_hull, upg_sail, upg_hold, upg_cannon], enemyId, fighter, seed, want]) => {
		const stats = M.shipStats({ ...M.makeState({ captainId }), captainId, shipId, upgrades: { upg_hull, upg_sail, upg_hold, upg_cannon } });
		const b = sys.battle.createBattle({ enemyId, captainId, stage: 'ch2', storm: false, seed, hullMul: 1, ship: { ...stats, shipId, hull: stats.hull, hullMax: stats.hull }, cargo: [], sealedSlots: stats.hold / 2, canJettison: false }), play = createFighter(fighter, captainId, seed);
		sys.battle.startBattle(b, 'stance_range');
		while (!b.outcome) sys.battle.stepBattle(b, play(b));
		const got = `${b.outcome} ${b.t} ${Math.max(0, b.hull)}/${b.hullMax} ${Math.max(0, b.eHull)}/${b.eHullMax}`;
		return got === want ? [] : [`${id}: ${got}, COMBAT_TABLES says ${want}`];
	});
}

// ---------- workers and report ----------
const JOBS = { campaign, pace: job => campaign({ ...job, habit: 'plain', fighter: 'steady' }), endings: way };
if (!isMainThread) parentPort?.on('message', ({ name, jobs }) => {
	parentPort.postMessage(jobs.map(job => { try { return JOBS[name](job); } catch (e) { return { ...job, trips: 0, count: {}, marks: {}, problems: [`bot or test crashed: ${String(e.stack).split('\n').slice(0, 4).join(' ')}`] }; } }));
});
const isMain = isMainThread && process.argv[1]?.replaceAll('\\', '/').endsWith('sim/run.mjs');
if (isMain) {
	const [, , name] = process.argv, option = (key, other) => { const at = process.argv.indexOf(`--${key}`); return at < 0 ? other : process.argv[at + 1]; };
	const seeds = Number(option('seeds', name === 'pace' ? 200 : 300)), from = Number(option('from', 1)), captains = option('captain') ? [option('captain')] : M.CAPTAINS, endings = option('ending') ? [option('ending')] : ['fight', 'pact'];
	if (name === 'one') {
		const job = { seed: Number(option('seed', 1)), captainId: captains[0], ending: endings[0], habit: option('habit'), fighter: option('fighter'), say: line => console.log(line) };
		const r = option('way') ? way({ ...job, name: option('way') }) : campaign(job);
		console.log(JSON.stringify(r, null, 1));
		process.exit(r.problems.length ? 1 : 0);
	}
	if (!Object.hasOwn(JOBS, name ?? '')) { console.error('Use: campaign, pace, endings, one'); process.exit(2); }
	const list = Array.from({ length: seeds }, (_, i) => from + i).flatMap(seed => captains.flatMap(captainId => (name === 'endings' ? Object.keys(WAYS).filter(w => (option('way') ?? w) === w).map(w => ({ seed, captainId, name: w })) : endings.map(ending => ({ seed, captainId, ending, habit: option('habit'), fighter: option('fighter') })))));
	const started = Date.now(), results = [], batches = [];
	const odd = reference();
	while (list.length) batches.push(list.splice(0, 12));
	await Promise.all(Array.from({ length: Math.min(batches.length, Number(option('workers', 6))) }, () => new Promise((done, fail) => {
		const worker = new Worker(new URL(import.meta.url)), next = () => { const jobs = batches.pop(); if (jobs) worker.postMessage({ name, jobs }); else worker.terminate().then(done); };
		worker.on('message', got => { results.push(...got); next(); });
		worker.on('error', fail);
		next();
	})));
	const at = (values, p) => { const v = [...values].sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.floor(p * v.length))]; }, spread = values => (values.length ? `${at(values, 0.1)} / ${at(values, 0.5)} / ${at(values, 0.9)}, worst ${Math.max(...values)}` : 'none');
	let failed = 0;
	const check = (id, label, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${label}${detail && ` (${detail})`}`); };
	check('9.1', 'the bots fight the reference battles B1-B3 to the tick', !odd.length, odd.join('; '));
	console.log(`${name}: ${results.length} campaigns, seeds ${from}-${from + seeds - 1}, ${((Date.now() - started) / 1000).toFixed(0)} s`);
	const faults = results.filter(r => r.problems.length), kinds = new Map();
	for (const r of faults) { const key = r.problems[0].replace(/trip \d+ day \d+ \w+: /, '').replace(/\d+/g, '#').slice(0, 160); kinds.set(key, [...(kinds.get(key) ?? []), r]); }
	for (const [, rs] of [...kinds].sort((a, b) => b[1].length - a[1].length).slice(0, 8)) { const { seed, captainId, ending, habit, fighter, name: w, problems } = rs[0]; console.log(`     ${rs.length}x, first: ${w ? `--way ${w}` : `--ending ${ending} --habit ${habit} --fighter ${fighter}`} --seed ${seed} --captain ${captainId}\n       ${problems.slice(0, 3).join('\n       ')}`); }
	const good = results.filter(r => !r.problems.length);
	if (name === 'endings') {
		for (const [w, [label]] of Object.entries(WAYS)) {
			const mine = results.filter(r => r.name === w);
			if (w === 'c' && mine.length >= 60) check('G5-09', 'c: at least 9 of 10 really lose five times', mine.filter(r => r.lucky).length <= 0.1 * mine.length, `${mine.filter(r => r.lucky).length} won by luck`);
			if (mine.length) check('G5-09', `${w}: ${label}: every campaign ends in free trade within 120 trips`, mine.every(r => !r.problems.length), `trips p10 / median / p90: ${spread(mine.filter(r => !r.problems.length).map(r => r.trips))}`);
		}
		check('G5-09', 'both endings pay the same', new Set(good.map(r => r.reward)).size === 1, `${[...new Set(good.map(r => r.reward))]}`);
	} else {
		const sum = key => results.reduce((n, r) => n + (r.count?.[key] ?? 0), 0);
		check(name === 'pace' ? 'G5-08' : 'G4-02', 'no dead end, no exception, no broken state, every campaign ends in free trade', !faults.length, `${good.length}/${results.length}`);
		for (const e of endings) for (const c of captains) {
			const mine = good.filter(r => r.ending === e && r.captainId === c), trips = mine.map(r => r.marks.q_ch2_03.trips), ch1 = mine.map(r => r.marks.q_ch1_03.trips);
			console.log(`     ${c.padEnd(15)} ${e.padEnd(5)} trips p10 / median / p90: ${spread(trips)}; days ${at(mine.map(r => r.day), 0.5)}; about ${(at(trips, 0.5) * MINUTES || 0).toFixed(0)} min, chapter 1 ${(at(ch1, 0.5) * MINUTES || 0).toFixed(0)} min; net worth ${at(mine.map(r => r.worth), 0.5)}`);
		}
		console.log(`     seen: ${['met', 'battles', 'lost', 'bossLost', 'evadeFailed', 'jettison', 'broke', 'consign', 'missed', 'credit', 'reloads', 'sellFirst'].map(k => `${k} ${sum(k)}`).join(', ')}`);
		if (name === 'campaign' && !option('habit') && seeds >= 60) check('G4-02', 'the sample contains defeats, boss defeats and empty purses', sum('lost') > 0 && sum('bossLost') > 0 && sum('broke') > 0 && sum('consign') > 0);
		if (name === 'pace') {
			// 8-12 and 25-40 minutes, 25% either way.
			const one = at(good.map(r => r.marks.q_ch1_03.trips * MINUTES), 0.5), all = at(good.map(r => r.marks.q_ch2_03.trips * MINUTES), 0.5);
			check('G5-08', 'chapter 1 takes 8-12 minutes, 25% allowed', one >= 6 && one <= 15, `median ${one?.toFixed(1)}`);
			check('G5-08', 'the campaign takes 25-40 minutes, 25% allowed', all >= 18.75 && all <= 50, `median ${all?.toFixed(1)}`);
			// The same campaigns, counted by what a person does. Battles run at 10 ticks a second; the quick player uses double speed.
			const human = i => good.map(({ trips, count: c, ending }) => (PACE.action[i] * c.actions + PACE.port[i] * trips + PACE.voyage[i] * trips + PACE.meeting[i] * c.met + (c.ticks / 10) / (i ? 1 : 2) + PACE.line[i] * (ending === 'pact' ? 38 : 36) + PACE.once[i]) / 60);
			console.log(`     a person, by actions: median ${[0, 1, 2].map(i => at(human(i), 0.5).toFixed(0)).join(' / ')} min (quick / usual / slow, assumed seconds per action in PACE); per campaign ${at(good.map(r => r.count.actions), 0.5)} actions in port, ${at(good.map(r => r.count.met), 0.5)} encounters, ${(at(good.map(r => r.count.ticks), 0.5) / 600).toFixed(1)} min of battle`);
			for (const e of endings) console.log(`       ${e}: ${[0, 1, 2].map(i => at(human(i).filter((_, n) => good[n].ending === e), 0.5).toFixed(0)).join(' / ')} min`);
			check('G5-08', 'every quest pays at most 5 T', Object.entries(REWARD).every(([q, n]) => n <= 5 * (q.startsWith('q_ch1') ? 80 : 250)));
			for (const q of M.QUESTS) console.log(`     ${q}: trips ${spread(good.map(r => r.marks[q].trips))}; coins ${spread(good.map(r => r.marks[q].coins))}`);
		}
	}
	console.log(`${name}: ${failed ? `${failed} FAILED` : 'all passed'}`);
	process.exitCode = failed ? 1 : 0;
}
