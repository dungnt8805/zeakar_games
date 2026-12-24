// Balance bands of COMBAT_TABLES section 9, on the real battle code. Stream 8.
// node scripts/haggle-harbor/dev/s8-balance.mjs [battles per captain and pair, default 1000]. Exit code 1 when a band fails.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

const G = '../../../public/playable/haggle-harbor/';
const { createBattle, startBattle, stepBattle, replayBattle } = await import(`${G}sys/battle.js`);
const { mulberry32 } = await import(`${G}core/rng.js`);
const { ENEMIES } = await import(`${G}data/enemies.js`);
const { SHIPS } = await import(`${G}data/ships.js`);

/** Section 1: hull, speed, hold; levels of the cannon branch give the firepower. */
const KITS = {
	A: ['reed_skiff', 80, 10, 24, 0], 'A+': ['reed_skiff', 92, 10, 24, 0], C1: ['swallow_runner', 126, 14, 38, 0.15], C2: ['whale_barge', 195, 8, 72, 0.15],
	D0: ['swallow_runner', 126, 14, 38, 0.3], D1: ['swallow_runner', 143, 14.8, 38, 0.3], D2: ['whale_barge', 221, 8, 72, 0.3],
};
const CAPTAINS = ['captain_mai', 'captain_khoi', 'captain_ba_sau'];
const RAIDER = 'reef_raider', CUTTER = 'black_wave_cutter', ENFORCER = 'copper_star_enforcer', BOSS = 'black_wave_flagship';
const PAIRS = [['A', RAIDER], ['A', ENFORCER], ['A+', ENFORCER], ['A', CUTTER], ['A+', CUTTER], ['C1', CUTTER], ['C2', CUTTER], ['C1', ENFORCER], ['C2', ENFORCER], ['C1', BOSS], ['D0', BOSS], ['D1', BOSS], ['D2', BOSS]];
/** Section 9.1. D = reaction in ticks, NOTICE = chance to see a change of mode, SPREAD = extra wait of a skill that is ready again. only = never changes stance. */
const STEADY = { D: 9, NOTICE: 0.6, SPREAD: 36, smart: false };
const BOTS = { passive: null, steady: STEADY, skilled: { D: 4, NOTICE: 0.95, SPREAD: 6, smart: true }, close: { ...STEADY, NOTICE: 0, only: 'stance_close' }, range: { ...STEADY, NOTICE: 0, only: 'stance_range' } };

function config(kit, enemyId, captainId, seed) {
	const [shipId, hull, speed, hold, cannon] = KITS[kit];
	return {
		enemyId, captainId, stage: enemyId === BOSS || kit[0] !== 'A' || enemyId === CUTTER ? 'ch2' : 'ch1', storm: false, seed, hullMul: 1,
		ship: { shipId, hull, hullMax: hull, speed, hold, firepower: SHIPS[shipId].firepower * (1 + cannon) }, cargo: [], sealedSlots: hold / 2, canJettison: false,
	};
}

/** The bot of section 9.1: called once per tick before the battle steps, sees the end of the tick before. */
function createBot({ D, NOTICE, SPREAD, smart, only }, random) {
	let lastMode = 'normal', age = 0, seen = false;
	const wait = {};
	const allowed = (id, { mode, modeLeft, stance, hull, hullMax, eHull }) => {
		if (id === 'skill_quick_patch') return hull / hullMax < 0.75;
		if (!smart) return true;
		if (id === 'skill_volley') return (mode === 'exposed' && stance === 'stance_close') || eHull < 20;
		if (id === 'skill_golden_shot') return mode === 'charging' && modeLeft < 14;
		return id === 'skill_smoke_veil' ? mode === 'charging' : mode !== 'exposed';
	};
	return battle => {
		const { mode, stance, hull, hullMax, eHull, eHullMax, cooldown } = battle, out = [];
		if (mode !== lastMode) { lastMode = mode; age = 0; seen = random() < NOTICE; } else age += 1;
		let want = 'stance_range';
		if (seen && age >= D && mode !== 'normal') want = mode === 'charging' ? 'stance_withdraw' : 'stance_close';
		if (mode === 'normal' && age < D) want = stance;
		if (eHull / eHullMax < 0.25 && mode !== 'charging' && (smart || hull / hullMax > 0.35)) want = 'stance_close';
		want = only ?? want;
		if (want !== stance) out.push({ kind: 'stance', id: want });
		for (const id of Object.keys(cooldown)) { // volley, patch, own skill
			if (cooldown[id] > 0) { wait[id] = null; continue; }
			wait[id] ??= Math.round(D + SPREAD * random());
			if (wait[id] > 0) { wait[id] -= 1; continue; }
			if (allowed(id, battle)) out.push({ kind: 'skill', id });
		}
		return out;
	};
}
/** One battle with the seeds of section 9.1. draws = numbers the bot took. */
function fight(cfg, params) {
	const battle = createBattle(cfg), next = mulberry32((cfg.seed ^ 0x5bd1e995) >>> 0);
	let draws = 0;
	const bot = params && createBot(params, () => { draws += 1; return next(); });
	startBattle(battle, 'stance_range');
	while (!battle.outcome) stepBattle(battle, bot ? bot(battle) : []);
	return { battle, draws };
}

/** B1 to B3 of section 9.1: seed, inputs that worked, outcome, tick, both hulls, draws. */
const REFERENCE = [
	['B1', 'A', 'captain_mai', CUTTER, 'steady', 4, '60 volley 90 withdraw 95 smoke_veil 110 range 163 quick_patch 190 volley 213 withdraw 233 close 281 range 285 smoke_veil 334 quick_patch 336 withdraw 337 volley', 'win 337 23/80 0/102 14'],
	['B2', 'A', 'captain_khoi', CUTTER, 'skilled', 3, '85 withdraw 86 golden_shot 105 close 106 volley 124 quick_patch 125 range 213 close 234 volley', 'win 250 15/80 0/102 10'],
	['B3', 'D1', 'captain_ba_sau', BOSS, 'skilled', 2, '57 borrow_wind 85 withdraw 101 quick_patch 105 close 106 volley 135 range 197 withdraw 217 close 231 volley 243 borrow_wind 269 quick_patch', 'win 296 57/143 0/255 12'],
];
/** Replays each reference from its inputs, then lets the bot play it. Returns the lines that differ. */
function checkReferences() {
	const problems = [];
	for (const [name, kit, captainId, enemyId, bot, seed, inputs, expected] of REFERENCE) {
		const cfg = config(kit, enemyId, captainId, seed), words = inputs.split(' '), log = [[0, 'stance', 'stance_range']];
		for (let i = 0; i < words.length; i += 2) { const kind = ['close', 'range', 'withdraw'].includes(words[i + 1]) ? 'stance' : 'skill'; log.push([Number(words[i]), kind, `${kind}_${words[i + 1]}`]); }
		const end = b => `${b.outcome} ${b.t} ${b.hull}/${b.hullMax} ${b.eHull}/${b.eHullMax}`, replayed = replayBattle(cfg, log), { battle, draws } = fight(cfg, BOTS[bot]);
		const at = Array.from({ length: Math.max(log.length, battle.log.length) }, (_, i) => i).find(i => String(log[i]) !== String(battle.log[i]));
		const same = [expected.startsWith(`${end(replayed)} `) && replayed.log.length === log.length, `${end(battle)} ${draws}` === expected && at === undefined];
		console.log(`${name} expected ${expected}\n   replay ${same[0] ? 'exact' : `DIFFERS: ${end(replayed)}`}; bot ${same[1] ? 'exact' : `DIFFERS: ${end(battle)} ${draws}, first difference ${battle.log[at]} instead of ${log[at]}`}`);
		if (!same[0]) problems.push(`${name} replay`);
		if (!same[1]) problems.push(`${name} bot`);
	}
	return problems;
}

function measure({ kit, enemyId, captainId, bot, runs }) {
	const times = [], count = { win: 0, rout: 0, escape: 0, lose: 0, timeout: 0 };
	for (let i = 0; i < runs; i++) {
		const { outcome, t } = fight(config(kit, enemyId, captainId, i * 7919 + 13), BOTS[bot]).battle;
		count[outcome] += 1;
		times.push(t / 10);
	}
	times.sort((a, b) => a - b);
	return { win: 100 * (count.win + count.rout) / runs, median: times[runs >> 1], times, timeout: 100 * count.timeout / runs };
}

if (!isMainThread) {
	parentPort.on('message', job => parentPort.postMessage([job.key, measure(job)]));
} else {
	const runs = Number(process.argv[2] ?? 1000), start = Date.now(), results = new Map(), jobs = [], failed = checkReferences();
	const EVEN = [['A', ENFORCER], ['A', CUTTER], ['C1', BOSS], ['D1', BOSS], ['C1', CUTTER]];
	const add = (kit, enemyId, bots) => { for (const bot of bots) for (const captainId of CAPTAINS) jobs.push({ key: `${kit} ${enemyId} ${bot} ${captainId}`, kit, enemyId, captainId, bot, runs }); };
	for (const [kit, enemyId] of PAIRS) add(kit, enemyId, ['passive', 'steady', 'skilled']);
	for (const [kit, enemyId] of EVEN) add(kit, enemyId, ['close', 'range']);
	await Promise.all(Array.from({ length: Math.max(1, Math.min(8, availableParallelism() - 1)) }, () => new Promise((resolve, reject) => {
		const worker = new Worker(new URL(import.meta.url), { workerData }), next = () => { const job = jobs.pop(); if (job) worker.postMessage(job); else { worker.terminate(); resolve(); } };
		worker.on('message', ([key, value]) => { results.set(key, value); next(); });
		worker.on('error', reject);
		next();
	})));
	const row = (kit, enemyId, bot) => CAPTAINS.map(c => results.get(`${kit} ${enemyId} ${bot} ${c}`)), wins = list => list.map(r => r.win.toFixed(0).padStart(3)).join(' /');
	console.log(`${runs} battles per captain. Win % of Mai / Khoi / Ba Sau\n${'pair'.padEnd(27)}${'passive'.padEnd(16)}${'steady'.padEnd(16)}${'skilled'.padEnd(16)}steady: median and p95 of all captains, highest timeout %`);
	for (const [kit, enemyId] of PAIRS) {
		const steady = row(kit, enemyId, 'steady'), times = steady.flatMap(r => r.times).sort((a, b) => a - b), timeouts = Math.max(...steady.map(r => r.timeout)).toFixed(1);
		console.log(`${`${kit} ${enemyId}`.padEnd(27)}${['passive', 'steady', 'skilled'].map(b => wins(row(kit, enemyId, b)).padEnd(16)).join('')}${times[times.length >> 1].toFixed(1)} s, ${times[Math.floor(times.length * 0.95)].toFixed(1)} s, ${timeouts}`);
	}
	console.log('\none stance only'.padEnd(28) + 'close'.padEnd(16) + 'range'.padEnd(16) + 'switching (steady)');
	for (const [kit, enemyId] of EVEN) console.log(`${`${kit} ${enemyId}`.padEnd(27)}${['close', 'range', 'steady'].map(b => wins(row(kit, enemyId, b)).padEnd(16)).join('')}`);

	const band = (label, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed.push(label); };
	console.log();
	const within = (kit, enemyId, lo, hi, bot = 'steady') => { const list = row(kit, enemyId, bot).map(r => r.win); band(`${kit} ${enemyId} ${bot}: ${lo}-${hi} % (${list.map(w => w.toFixed(1)).join(', ')})`, list.every(w => w >= lo && w <= hi)); };
	within('A', RAIDER, 95, 100); within('A', ENFORCER, 60, 88); within('A', CUTTER, 60, 88); within('A+', CUTTER, 86, 98); within('C1', CUTTER, 90, 100); within('C2', CUTTER, 90, 100);
	within('D1', BOSS, 78, 100); within('D2', BOSS, 78, 100); within('C1', BOSS, 32, 60); within('D1', BOSS, 0, 15, 'passive');
	let lead = ['', -100]; const medians = [];
	for (const [kit, enemyId] of PAIRS) {
		for (const bot of ['passive', 'steady', 'skilled']) { const list = row(kit, enemyId, bot).map(r => r.win), gap = list[1] - Math.min(...list); if (gap > lead[1]) lead = [`${kit} ${enemyId} ${bot}`, gap]; }
		medians.push(...row(kit, enemyId, 'steady').map(r => r.median));
	}
	band(`Khoi is at most 15 + 3 points above the lowest captain (largest: ${lead[1].toFixed(1)}, ${lead[0]})`, lead[1] <= 18);
	band(`median time of every pair within 12-38 s (${Math.min(...medians)}-${Math.max(...medians)})`, medians.every(m => m >= 12 && m <= 38));
	const mean = (kit, enemyId, bot) => row(kit, enemyId, bot).reduce((n, r) => n + r.win, 0) / 3;
	for (const [kit, enemyId] of EVEN) band(`${kit} ${enemyId}: switching beats one stance on average`, mean(kit, enemyId, 'steady') > Math.max(mean(kit, enemyId, 'close'), mean(kit, enemyId, 'range')));
	console.log(`\n${failed.length ? `${failed.length} FAILED` : 'all bands passed'} in ${((Date.now() - start) / 1000).toFixed(1)} s, tables: ${Object.keys(ENEMIES).length} enemies`);
	process.exitCode = failed.length ? 1 : 0;
}
