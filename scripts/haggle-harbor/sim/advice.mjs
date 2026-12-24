// Owned by QA. G4-07: following the game's own advice must not cost an accepted contract. No browser: the real map screen is mounted by lib/page.mjs.
// A literal beginner takes every contract the hall lets him take, opens the map through the task card, and sails where the map already points unless the map warns.
// Before every trip the documents (lib/model.mjs, spoiled) say which contracts the trip spoils. A fault is
//   SILENT   the trip spoils a contract and the map does not name it
//   POINTED  the map does not open on a port that ARCHITECTURE 8.10 allows (lib/model.mjs, preselect)
//   OFFERED  a contract is accepted without a warning that nobody could meet, already on the day it is taken
// A second captain, "literal", also presses what the Market preselects and takes every contract whose card does not ask twice (round 6). Its faults are
//   ACCEPT   one press takes a contract that no route can keep together with those already held (lib/model.mjs, keepable), or the card names one that the best route keeps
//            (a consignment does not count against contracts whose missing goods cannot be paid for: lib/model.mjs, clashes; how often is in the sum)
//   ASKED    the card asks twice although every contract can be kept
//   DUMPED   the Market preselects a sale at a loss of more units than the upkeep needs (at least 1)
//   MISSED   a contract is missed, and an earlier accept or trade had made that certain without a warning (the last such press that this contract was part of)
//   LURED    the map points at a trip that lowers the number of contracts one route can keep (keepable) and does not name as many contracts as drop out
//   HIDDEN   the same for a port the map does not point at
//   FALSE    the map names a contract that the trip does not hurt
//   OPENED   the Market opens on something else than goods to spare that all sell at a profit, else than a good that is still needed, sold here and affordable, else than a sale when the coins are below the upkeep, or on a good known to sell for less elsewhere while another one is known to make a profit
//   ASTRAY   the map points at a port from which fewer contracts can be kept than from another port one trip away
// Judged at the moment of the press, from time and goods on board alone: enemies, delays, money and prices cannot cause one of these. What they do cost is in the sum "otherwise".
// What it cannot see: goods still to be bought (only time is judged), quantities offered in the Market, price hints, battles.
// node scripts/haggle-harbor/sim/advice.mjs [--seeds 100] [--from 1] [--trips 40] [--show 10] [--jobs n]     HH_GAME=<game folder> tries another build
// The seeds are cut into ranges of 5, played by separate processes side by side: as many as there are idle cores, one core left free. --jobs 1 = no other process.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createCaptain, questNow } from '../lib/bots.mjs';
import * as M from '../lib/model.mjs';
import { fmt, mount } from '../lib/page.mjs';
import { GAME, gameFiles } from '../lib/paths.mjs';
import { legalActions, sys } from '../lib/rig.mjs';
import { createGame, sail } from './run.mjs';

const args = process.argv.slice(2), arg = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : Number(args[i + 1]); };
const seeds = arg('seeds', 100), from = arg('from', 1), trips = arg('trips', 40), show = arg('show', 10), RANGE = 5, MARK = '@@part ';

/** What the player sees on the map: the port it points at, or null, and the lines of warning for a port. */
async function openMap(state) {
	const card = sys.ports.portCards(state).find(c => c.kind === 'quest' && c.to === 'screen_sea_map'), map = await mount('sea_map', state, card?.params ?? {});
	const picked = () => map.root.dataset.port ?? null, first = picked();
	const warnings = to => { if (picked() !== to) map.root.querySelector(`button[data-port="${to}"]`).click(); if (picked() !== to) throw new Error(`the map does not select ${to}`); return map.root.querySelectorAll('.info .warn').map(e => e.textContent); };
	return { first, wanted: card?.params?.portId ?? null, warnings, close: map.destroy };
}
const names = (line, c) => line.includes(fmt.name(c.goodId)) && line.includes(fmt.name(c.toPortId));

/** HH_STATES=<file> adds the full state of every fault to that file, one JSON line each. */
const note = (text, s) => { if (process.env.HH_STATES) appendFileSync(process.env.HH_STATES, `${JSON.stringify({ text, s })}\n`); };
let faults = [];
const literalSum = { campaigns: 0, trips: 0, trades: 0, losses: 0, accepted: 0, refused: 0, clash: 0, spared: 0, needed: 0, missed: 0, accept: 0, trade: 0, map: 0, own: 0, idle: 0 };
const sum = { campaigns: 0, trips: 0, pointed: 0, followed: 0, accepted: 0, warned: 0, clash: 0, missed: 0, done: 0 };
async function play(first, count) { for (let seed = first; seed < first + count; seed++) for (const captainId of M.CAPTAINS) {
	const g = createGame(captainId, seed), trader = createCaptain({ ending: 'pact' }), label = `seed ${seed} ${captainId}`;
	const fault = (kind, s, what) => faults.push({ kind, seed, text: `${kind} ${label} day ${s.day} at ${s.portId}, quest ${questNow(s)}: ${what}` }) && note(`${kind} ${label}: ${what}`, s);
	const say = c => `${c.goodId} x${c.qty} for ${c.toPortId}, due day ${c.due}`;
	/** The trader trades and decides nothing else; the map decides where to go. */
	const beginner = {
		meet: trader.meet,
		*inPort(first) {
			let s = first; const plan = trader.inPort(s); let next = plan.next();
			while (next.value && next.value.type !== 'voyage.castOff') { if (next.value.type === 'guild.accept') sum.accepted++; s = yield next.value; next = plan.next(s); }
			for (const o of sys.contracts.offers(s)) {
				const now = sys.contracts.offers(s).find(x => x.contractId === o.contractId); if (!now || now.blocked || now.tight) continue;
				if (M.earliest(s, now.toPortId, s.portId, s.day) > now.due) fault('OFFERED', s, say(now));
				s = yield { type: 'guild.accept', contractId: o.contractId }; sum.accepted++;
			}
			const to = yield { ask: next.value?.toPortId ?? M.neighbors(s, s.portId)[0] };
			yield { type: 'voyage.castOff', toPortId: to };
		},
	};
	// run.mjs drives generators without waiting, and a screen is mounted with await: so the map is opened here, between two steps.
	const act = g.act;
	const steps = async () => {
		while (g.trips < trips && !g.problems.length && g.s.quests.q_ch2_03.state !== 'done') {
			const turn = beginner.inPort(g.s); let next = turn.next();
			while (!next.done && !next.value.ask) { const r = act(next.value); if (!r) return; next = turn.next(r.state); }
			if (next.done) return;
			const s = g.s, map = await openMap(s), wish = next.value.ask, lines = {};
			const near = M.neighbors(s, s.portId), bad = Object.fromEntries(near.map(p => [p, M.spoiled(s, p)]));
			for (const p of [map.first, ...near.filter(q => q !== map.first)].filter(p => near.includes(p))) {
				lines[p] = map.warnings(p);
				for (const c of bad[p]) if (!lines[p].some(l => names(l, c))) fault('SILENT', s, `to ${p}: ${say(c)}`); else sum.warned++;
			}
			const points = near.includes(map.first) ? map.first : null;
			if (points) sum.pointed++;
			const goal = sys.quests.objective(s)?.portId, free = sys.tutorial.tutorialStep(s, 'screen_sea_map') !== 4, right = free ? M.preselect(s, map.wanted, goal) : [map.first];
			// The same map opened from the dock, with no card.
			if (free && map.wanted) { const dock = await mount('sea_map', s), got = dock.root.dataset.port ?? null, want = M.preselect(s, null, goal); dock.destroy(); if (!want.includes(got)) fault('POINTED', s, `opened from the dock at ${got}, the documents say ${want.join(' or ')}`); }
			if (!right.includes(map.first)) fault('POINTED', s, `at ${map.first}, the documents say ${right.join(' or ')}${points && bad[points].length ? `; the trip spoils ${bad[points].map(say).join('; ')}` : ''}`);
			map.close();
			// Follow the map; where it warns, or points nowhere, take a port without a warning, the trader's own wish first.
			const calm = near.filter(p => !lines[p].length), to = points && !lines[points].length ? points : calm.includes(wish) ? wish : calm[0] ?? points ?? wish;
			if (to === points) sum.followed++; if (!calm.length) sum.clash++;
			const at = g.trips; let sent = false;
			// One trip through the same checks as every other simulation.
			const end = sail(g, { meet: trader.meet, *inPort(now) { if (!sent) { sent = true; let x = now; while (x.coins < M.fee(x, to) && Object.keys(x.cargo).length) x = yield { type: 'market.sell', goodId: Object.keys(x.cargo)[0], qty: 1 }; } yield { type: 'voyage.castOff', toPortId: to }; } }, { stopAt: () => g.trips > at });
			sum.trips++; if (end !== 'stopped') return;
		}
	};
	await steps();
	sum.campaigns++; sum.missed += g.count.missed ?? 0; if (g.s.quests.q_ch2_03.state === 'done') sum.done++;
	for (const p of g.problems) faults.push({ kind: 'RULE', seed, text: `RULE ${label}: ${p}` });
} }
const same = (a, b) => a.n === b.n && a.dues.join() === b.dues.join(), armed = b => b.classList.contains('is-armed'), locked = b => b.getAttribute('aria-disabled') === 'true';
/** The player who thinks nothing: hands over, takes contracts, presses the preselected trade, sails where the map points. */
async function literal(first, count) { for (let seed = first; seed < first + count; seed++) for (const captainId of M.CAPTAINS) {
	const g = createGame(captainId, seed), fighter = createCaptain({ ending: 'pact' }), label = `literal seed ${seed} ${captainId}`, choose = M.stream(M.fnv(label));
	const fault = (kind, s, what) => faults.push({ kind, seed, text: `${kind} ${label} day ${s.day} at ${s.portId}: ${what}` }) && note(`${kind} ${label}: ${what}`, s), say = c => `${c.templateId.slice(9)} ${c.goodId} x${c.qty} for ${c.toPortId}, due day ${c.due}`;
	/** Presses that lowered the number of contracts that can be kept, and were not warned about. */
	const silent = [];
	const kept = s => M.keepable(s, s.contracts), act = (action, warned = false) => {
		const before = g.s, could = before ? kept(before) : 0, r = g.act(action); if (!r) return false;
		const added = action.type === 'guild.accept' ? 1 : action.type === 'guild.handOver' ? -1 : 0;
		if (!warned && before && kept(g.s) < could + added) silent.push({ by: action.type === 'guild.accept' ? 'accept' : 'trade', ids: g.s.contracts.map(c => c.contractId), text: `day ${before.day} ${action.type} ${action.contractId ?? action.goodId ?? ''}` }); return true;
	};
	const guild = async () => {
		for (let n = 0; n < 12; n++) {
			const hall = await mount('guild_hall', g.s), b = ['quest.report', 'quest.deliver', 'guild.handOver'].flatMap(a => hall.root.querySelectorAll(`[data-action="${a}"]`)).find(x => !locked(x) && !x.line().some(e => e.hidden)); let sent = null;
			if (b) { b.click(); sent = hall.sent[0] ?? null; } hall.destroy(); if (!sent) break; if (!act(sent)) return false;
		}
		for (let n = 0, refused = 0; n < 8; n++) {
			const s = g.s, hall = await mount('guild_hall', s), b = hall.root.querySelectorAll('[data-action="guild.accept"]').filter(x => !locked(x))[refused]; if (!b) { hall.destroy(); break; }
			b.click(); const ask = armed(b), face = b.closest('.card').textContent; if (ask) b.click(); const sent = hall.sent[0]; hall.destroy(); if (!sent) throw new Error('Accept does nothing');
			const c = sys.contracts.offers(s).find(o => o.contractId === sent.contractId), clash = M.clashes(s, c), spared = !clash && M.keepable(s, [...s.contracts, c]) <= kept(s); if (spared) literalSum.spared++;
			if (clash) literalSum.clash++; if (clash && !ask) fault('ACCEPT', s, `${say(c)} with ${s.contracts.map(say).join('; ')}`); if (ask && !clash) fault('ASKED', s, say(c)); if (ask && clash) {
				// The line names a contract that a best route leaves out: without it the route is as good, in number and in due days.
				const all = [...s.contracts, c], line = /Too late.*/.exec(face)?.[0] ?? '', told = all.filter(x => names(line, x)), best = M.bestRoute(s, all); if (!told.some(x => same(M.bestRoute(s, all.filter(y => y !== x)), best))) fault('ACCEPT', s, `the card asks and says "${line}", while the best route gives up another contract: ${all.map(say).join('; ')}`);
			}
			if (ask) { refused++; literalSum.refused++; } else if (act(sent, spared)) literalSum.accepted++; else return false;
		}
		return true;
	};
	/** What the Market opened on, against ARCHITECTURE 8.10. Not judged: the tutorial, and which goods are sold when several would do. */
	const opened = (s, sent) => {
		if (!sent || sys.tutorial.tutorialStep(s, 'screen_market') === 2) return;
		const spare = Object.keys(s.cargo).filter(g => M.spareUnits(s, g)), gains = spare.filter(g => { const n = M.spareUnits(s, g); return M.trade(s, g, n, 'sell').total > M.costOut(s.cargo[g], n); });
		if (gains.length) { if (sent.type !== 'market.sell' || !gains.includes(sent.goodId)) fault('OPENED', s, `${sent.type} ${sent.goodId}, while all spare ${gains.join(', ')} sell at a profit`); return; }
		const can = g => M.isSold(s, s.portId, g) && M.maxBuyCash(s, g) > 0, first = M.wantedGoods(s).find(x => can(x.goodId)); if (first) literalSum.needed++;
		if (first && (sent.type !== 'market.buy' || sent.goodId !== first.goodId)) return fault('OPENED', s, `${sent.type} ${sent.goodId}, while ${first.n} ${first.goodId} are needed and sold here`);
		if (first) return;
		const poor = s.coins < M.reserve(s) || M.GOOD_IDS.filter(g => M.isSold(s, s.portId, g)).every(g => M.ask(s, s.portId, g) > s.coins - M.reserve(s));
		if (poor && spare.length) { if (sent.type !== 'market.sell') fault('OPENED', s, `${sent.type} ${sent.goodId}, with ${s.coins} coins for an upkeep of ${M.reserve(s)} and the cheapest goods, and ${spare.join(', ')} to spare`); return; }
		if (sent.type !== 'market.buy') return;
		const margin = g => { const b = M.bestKnown(s, g); return b ? b.price - M.ask(s, s.portId, g) : null; }, own = margin(sent.goodId), other = M.GOOD_IDS.find(g => g !== sent.goodId && can(g) && margin(g) > 0);
		if (own !== null && own < 0 && other) fault('OPENED', s, `buys ${sent.goodId}, known to lose ${-own} each, while ${other} is known to make ${margin(other)}`);
	};
	const market = async () => {
		for (let n = 0; n < 12; n++) {
			const s = g.s, shop = await mount('market', s), b = shop.root.querySelector('[data-action="trade"]'); if (!b || locked(b)) { shop.destroy(); break; }
			b.click(); const ask = armed(b); let sent = shop.sent[0] ?? null;
			// One unit is only the start of a purchase: when nobody needs the goods the player presses Max.
			if (sent?.type === 'market.buy' && sent.qty === 1 && !M.questNeed(s, sent.goodId) && !M.contractNeed(s, sent.goodId)) sent = { ...sent, qty: Math.max(1, M.maxBuyCash(s, sent.goodId)) };
			shop.destroy(); opened(s, sent); if (ask || !sent) break;
			if (sent.type === 'market.sell') {
				const own = s.cargo[sent.goodId], loss = M.costOut(own, sent.qty) - M.trade(s, sent.goodId, sent.qty, 'sell').total, need = Math.max(1, M.unitsForUpkeep(s, sent.goodId)); if (loss > 0) literalSum.losses++;
				if (loss > 0 && sent.qty > need) fault('DUMPED', s, `sells ${sent.qty} ${sent.goodId} for a loss of ${loss}, ${need} cover the upkeep; ${s.coins} coins, upkeep kept back ${M.reserve(s)}`);
			}
			if (!act(sent)) return false; literalSum.trades++; if (sent.type === 'market.buy' && sent.qty !== 1 && !M.questNeed(s, sent.goodId) && !M.contractNeed(s, sent.goodId)) break;
		}
		return true;
	};
	/** Now and then he sees something in the shipyard and pays nearly everything for it, before he looks at the Market. */
	const yard = () => { const wish = legalActions(g.s).filter(a => a.type === 'shipyard.upgrade' || (a.type === 'shipyard.swap' && M.SHIPS[a.shipId].price > M.SHIPS[g.s.shipId].price)); return !wish.length || choose() > 0.3 || act(wish[Math.floor(choose() * wish.length)], true); };
	while (g.trips < trips && !g.problems.length && (!g.s || g.s.quests.q_ch2_03.state !== 'done')) {
		if (!await guild() || !yard() || !await market()) break;
		const s = g.s, map = await openMap(s), near = M.neighbors(s, s.portId), points = near.includes(map.first) ? map.first : null, lines = Object.fromEntries(near.map(p => [p, map.warnings(p)])); map.close();
		const { now: could0, then } = M.outlook(s), told = p => s.contracts.filter(c => lines[p].some(l => names(l, c)) && M.keepable(s, [c])).length;
		for (const p of near) { const bad = M.spoiled(s, p); for (const c of bad) if (!lines[p].some(l => names(l, c))) fault('SILENT', s, `to ${p}: ${say(c)}`); if (then[p] >= could0) for (const l of lines[p]) if (l.startsWith('Too late') && !bad.some(c => names(l, c))) fault('FALSE', s, `to ${p}: ${l}`); }
		for (const p of near) if (then[p] < could0 && told(p) < could0 - then[p]) fault(p === points ? 'LURED' : 'HIDDEN', s, `to ${p}: ${could0} contracts can be kept here, ${then[p]} from there, ${told(p)} named: ${s.contracts.map(say).join('; ')}`);
		if (points && then[points] < Math.max(...near.map(p => then[p]))) fault('ASTRAY', s, `points at ${points}, keeps ${then[points]}; best is ${near.map(p => `${p} ${then[p]}`).join(', ')}: ${s.contracts.map(say).join('; ')}`);
		const calm = near.filter(p => !lines[p].length), to = points && !lines[points].length ? points : calm.length ? calm[Math.floor(choose() * calm.length)] : points ?? near[0], warned = s.contracts.some(c => lines[to].some(l => names(l, c)));
		while (g.s.coins < M.fee(g.s, to) && Object.keys(g.s.cargo).length) if (!act({ type: 'market.sell', goodId: Object.keys(g.s.cargo)[0], qty: 1 }, true)) return;
		const could = kept(g.s), lands = g.s.day + M.days(g.s.portId, to, M.phaseOf(g.s.day), M.shipStats(g.s).speed), after = M.keepable(g.s, g.s.contracts, to, lands); if (after < could && !warned) silent.push({ by: to === points ? 'map' : 'own', ids: g.s.contracts.map(c => c.contractId), text: `day ${g.s.day} sails to ${to}, ${to === points ? 'where the map points' : 'own choice'}` });
		const at = g.trips, held = g.s.contracts, before = g.count.missed; const end = sail(g, { meet: fighter.meet, *inPort() { yield { type: 'voyage.castOff', toPortId: to }; } }, { stopAt: () => g.trips > at });
		literalSum.trips++; const lost = g.count.missed - before; literalSum.missed += lost;
		if (lost) { const gone = held.filter(c => !g.s.contracts.some(x => x.contractId === c.contractId) && c.due < g.s.day); if (gone.length !== lost) throw new Error(`${label}: ${lost} contracts failed, ${gone.length} are gone`);
			for (const c of gone) { const i = silent.findLastIndex(x => x.ids.includes(c.contractId)), why = i < 0 ? null : silent.splice(i, 1)[0]; literalSum[why?.by ?? 'idle']++; if (why && ['accept', 'trade'].includes(why.by)) fault('MISSED', g.s, `${say(c)}; no warning on ${why.text}`); }
		}
		if (end !== 'stopped') break;
	}
	literalSum.campaigns++; for (const p of g.problems) faults.push({ kind: 'RULE', seed, text: `RULE ${label}: ${p}` });
} }
/** Cores that nobody uses at the moment, one kept back, at least 1. */
async function idleCores() {
	const look = () => os.cpus().map(c => c.times), before = look(); await sleep(1000);
	const idle = look().reduce((n, now, i) => { const all = Object.keys(now).reduce((t, k) => t + now[k] - before[i][k], 0); return n + (all ? (now.idle - before[i].idle) / all : 0); }, 0);
	return Math.max(1, Math.floor(idle) - 1);
}
/** One range in its own process. Its last line carries the result; without that line the range was not played. */
const part = ([first, count]) => new Promise((done, fail) => {
	const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--from', `${first}`, '--seeds', `${count}`, '--trips', `${trips}`, '--jobs', '1', '--part'], { stdio: ['ignore', 'pipe', 'inherit'] }); let out = '';
	child.stdout.setEncoding('utf8').on('data', text => { out += text; }); child.on('error', fail);
	child.on('close', code => { const line = out.split('\n').find(l => l.startsWith(MARK)); if (code || !line) fail(new Error(`seeds ${first} to ${first + count - 1} were not finished (exit code ${code})`)); else done(JSON.parse(line.slice(MARK.length))); });
});

/** The processes load the game one after the other: a file saved meanwhile would mix two builds. */
const build = () => gameFiles().reduce((hash, file) => hash.update(file).update(readFileSync(path.join(GAME, file))), createHash('sha256')).digest('hex');
const started = Date.now(), before = build(), ranges = Array.from({ length: Math.ceil(seeds / RANGE) }, (_, i) => [from + i * RANGE, Math.min(RANGE, seeds - i * RANGE)]);
const jobs = Math.min(ranges.length, arg('jobs', 0) || await idleCores());
if (jobs === 1) { await play(from, seeds); await literal(from, seeds); }
else await Promise.all(Array.from({ length: jobs }, async () => { for (let next = ranges.shift(); next; next = ranges.shift()) { const got = await part(next); faults.push(...got.faults); for (const k of Object.keys(sum)) sum[k] += got.sum[k]; for (const k of Object.keys(literalSum)) literalSum[k] += got.literalSum[k]; } }));
if (args.includes('--part')) { console.log(MARK + JSON.stringify({ faults, sum, literalSum })); process.exit(0); }
faults = faults.sort((a, b) => a.seed - b.seed);
console.log(`seeds ${from} to ${from + seeds - 1}, ${jobs} at a time, ${((Date.now() - started) / 1000).toFixed(0)} s`);
if (sum.campaigns !== seeds * M.CAPTAINS.length) throw new Error(`${sum.campaigns} campaigns were played, not ${seeds * M.CAPTAINS.length}`);
if (build() !== before) throw new Error('the game files changed during the run: the result mixes two builds and does not count');
if (literalSum.campaigns !== sum.campaigns) throw new Error('the literal captain was not played to the end');
const kinds = {}; for (const f of faults) kinds[f.kind] = (kinds[f.kind] ?? 0) + 1;
console.log(`${sum.campaigns} campaigns, ${sum.trips} trips, ${sum.accepted} contracts accepted, ${sum.missed} missed; the map pointed ${sum.pointed} times and was followed ${sum.followed} times; ${sum.warned} right warnings; ${sum.clash} times every port spoiled something`);
{ const l = literalSum; console.log(`literal: ${l.trips} trips, ${l.trades} preselected trades, ${l.losses} of them sales at a loss; ${l.accepted} contracts accepted, ${l.refused} left because the card asked, ${l.clash} offers that no route could keep with the rest, ${literalSum.spared} consignments spared from the question; ${l.missed} missed; without a warning before an accept ${l.accept}, a trade ${l.trade}, a trip the map pointed at ${l.map}; after a trip of the player's own choice ${l.own}, otherwise (goods never bought, delays, warned) ${l.idle}`); }
for (const kind of ['SILENT', 'POINTED', 'OFFERED', 'ACCEPT', 'ASKED', 'DUMPED', 'MISSED', 'LURED', 'HIDDEN', 'ASTRAY', 'FALSE', 'OPENED', 'RULE']) { console.log(`${kinds[kind] ? 'FAIL' : 'PASS'} ${kind}: ${kinds[kind] ?? 0}`); for (const f of faults.filter(x => x.kind === kind).slice(0, show)) console.log(`   ${f.text}`); }
// A run in which nobody was ever at risk proves nothing.
const thin = sum.accepted < sum.campaigns || sum.pointed < sum.campaigns || (!sum.warned && !kinds.SILENT) || !literalSum.clash || !literalSum.needed || !literalSum.losses;
if (thin) console.log('FAIL the sample is too thin: too few contracts, too few trips the map pointed at, or no contract ever at risk');
process.exitCode = faults.length || thin ? 1 : 0;
