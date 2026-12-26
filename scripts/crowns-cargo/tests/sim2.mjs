// Chapter 2 with the real rules: from the end of chapter 1 to the end of the second story. node scripts/crowns-cargo/tests/sim2.mjs [seeds]
import { career } from './sim.mjs';
import { blocked } from './next.mjs';
import estrela from '../../../public/playable/crowns-cargo/data/tale.estrela.js';
import { load, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { business, claim, accept, mostOf, purchase, spare, trade, work } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { owned } from '../../../public/playable/crowns-cargo/sys/market.js';
import { buyShip, repair, sellShip, upgrade, upgradePlan, worst, yard } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { battleSetup, castOff, decide, harbour, land, meet, plan } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { atlantic } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { odds, playBattle } from '../../../public/playable/crowns-cargo/sys/odds.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';
import { shownStep as nextStep } from '../../../public/playable/crowns-cargo/sys/guide.js'; // what the page shows

const bad = (s, why) => { s.log.stuck = `${why} (day ${s.day}, ${s.at}, ${s.story2?.id}/${s.story2?.stage}, ${s.coins} coins)`; return null; };
/** Follows "Next" in port until it says where to sail. */
function follow(s) {
	for (let i = 0; i < 300; i++) {
		const step = nextStep(s), why = blocked(s, step);
		if (why) return bad(s, why);
		if (step.go === 'map') return step.to;
		if (step.go === 'governor') {
			const ready = act.readyJobs(s), story = act.storyHere(s);
			if (step.key === 'next.licence') { if (!act.buyLicence(s)) return bad(s, 'no licence'); s.log.licence = s.day; }
			else if (ready.length) s.log.jobs.push(act.closeJob(s, ready[0].id));
			else if (story?.stage === 'offer') act.acceptStory(s);
			else if (story) {
				const keys = Object.keys(estrela.beats[s.story2.id].choice.options), key = keys.find(k => !act.storyStop(s, k)), id = s.story2.id;
				if (!(story.stage === 'choose' ? act.chooseStory(s, key) : act.reportStory(s, key))) return bad(s, 'story refused');
				if (s.story2.id !== id) s.log.beats.push([id, s.day]);
			} else if (business(s)) { if (business(s) === 'offer') accept(s); else claim(s); }
			else if (!work(s)) return bad(s, `governor has nothing for ${step.key}`); else s.log.work++;
		}
		if (step.go === 'shipyard') { if (step.key === 'next.sellShip' ? !sellShip(s, step.vars.ship) : step.vars.ship ? !buyShip(s, step.vars.ship) : step.vars.kind ? !upgrade(s, step.vars.kind) : !repair(s)) return bad(s, `shipyard refused ${step.key}`); if (step.vars.ship) s.log.ship = s.day; }
		if (step.go === 'money') act.payLoan(s);
		if (step.go === 'market') {
			if (step.key.startsWith('next.sell') || step.act === 'sell') { if (!trade(s, step.good, spare(s, step.good) || owned(s, step.good))) return bad(s, `cannot sell ${step.good}`); }
			else { const n = mostOf(s, step.good, step)?.n; if (!n || !purchase(s, step.good, n)) return bad(s, `cannot follow ${step.key} ${step.good}`); }
		}
		s.log.done = s.story2?.id === 'done';
		if (s.log.done) return null;
	}
	return bad(s, `endless advice ${JSON.stringify(nextStep(s))}`);
}
/** The same, but uses the places: takes jobs that can be kept, hires, buys stronger ships, borrows for a full hold. */
function busy(s) {
	const before = s.coins;
	for (const j of act.readyJobs(s)) s.log.jobs.push(act.closeJob(s, j.id));
	if (atlantic(s)) {
		if (act.hands(s).length && s.officers.length < 2 && s.coins > 600) act.hireOfficer(s, act.hands(s)[0]);
		if (s.coins > 6000 && s.ships.length < 4) for (const o of yard(s).filter(o => !o.stop && ['brigantine', 'galleon', 'frigate'].includes(o.type))) { if (s.coins > o.cost + 1500) { buyShip(s, o.type); break; } }
	}
	if (worst(s) < 0.8) repair(s);
	for (const j of act.offers(s)) { const w = act.jobWarnings(s, j); if (!w.length && (j.kind !== 'deliver' || s.coins > act.missing(s, j) * 2)) act.acceptJob(s, j.id); }
	s.log.gain += s.coins - before;
	return follow(s);
}
export function second(seed, { bot = follow, style = 'steady', trips = 120 } = {}) {
	const one = career('careless', seed, { style: 'steady' });
	const s = load(store({ ...one, log: undefined, size: undefined }));
	s.log = { start: s.day, trips0: s.trips, beats: [], jobs: [], broken: 0, why: [], work: 0, stuck: null, battles: [], returns: [], gain: 0, low: Infinity, coins0: s.coins };
	while (s.trips - s.log.trips0 < trips && !s.log.done && !s.log.stuck) {
		const to = bot(s);
		if (!to) break;
		const p = plan(s, to), v = castOff(s, to), put = Object.values(s.cargo).reduce((n, c) => n + c.paid, 0);
		s.log.low = Math.min(s.log.low, s.coins + put);
		if (put > 100) s.log.returns.push([`${[s.at, to].sort().join('-')}`, p.gain, put, p.days]);
		let l;
		if (!v.meeting) l = land(s, v);
		else {
			meet(s, v);
			const m = v.meeting, chance = m.kind === 'kalfas' && m.options.includes('show') && s.story2.tries > 3;
			if (chance) decide(s, 'show');
			else { decide(s, 'fight'); const r = playBattle(battleSetup(s, m), style); decide(s, 'end', r); s.log.battles.push([m.kind, r.outcome, r.seconds]); }
			l = harbour(s);
		}
		s.log.broken += l.broken.length; for (const j of l.broken) s.log.why.push(j.good && owned(s, j.good) < j.n ? 'no goods' : j.kind); s.log.jobs.push(...l.kept);
		const kept = JSON.stringify({ ...s, log: undefined }), saved = store({ ...s, log: undefined }), again = JSON.stringify(load(saved)); // the state, not the text: the short form may sort its lists
		if (JSON.stringify(sorted(JSON.parse(kept))) !== JSON.stringify(sorted(JSON.parse(again)))) return bad(s, `save changed`), s;
	}
	if (!s.log.done && !s.log.stuck) bad(s, 'no end');
	return s;
}
const sorted = x => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : x);
const at = (a, q) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)], three = a => `${at(a, 0.1)}/${at(a, 0.5)}/${at(a, 0.9)}`;

if (process.argv[1]?.endsWith('sim2.mjs')) {
	const n = Number(process.argv[2]) || 60, began = Date.now();
	let failed = 0;
	for (const [name, options] of Object.entries({ 'follows Next': {}, 'follows Next, only watches': { style: 'idle' }, 'uses the places': { bot: busy }, 'loses every battle': { style: 'sink' } })) {
		const all = Array.from({ length: n }, (_, i) => second(1000 + i * 37, options)), done = all.filter(s => s.log.done), stuck = all.filter(s => s.log.stuck);
		failed += stuck.length;
		console.log(`\n== ${name}: end of chapter 2 ${done.length}/${n}${stuck[0] ? `; first problem: ${stuck[0].log.stuck}` : ''}`);
		if (!done.length) continue;
		console.log(`   voyages ${three(done.map(s => s.trips - s.log.trips0))}, days ${three(done.map(s => s.day - s.log.start))}, coins at start ${three(all.map(s => s.log.coins0))}, worth at the end without the first ship ${three(done.map(s => Math.round(act.worth(s) - 600)))}; ships ${three(done.map(s => s.ships.length))}; lowest worth ${Math.min(...done.map(s => s.log.low))}`);
		console.log(`   licence after ${three(done.map(s => s.log.licence - s.log.start))} days, ship after ${three(done.map(s => (s.log.ship ?? s.day) - s.log.start))}; beats ${Object.keys(estrela.beats).map(id => `${id} ${at(done.map(s => (s.log.beats.find(b => b[0] === id)?.[1] ?? 0) - s.log.start), 0.5)}`).join(', ')}`);
		const jobs = done.flatMap(s => s.log.jobs), fights = done.flatMap(s => s.log.battles);
		console.log(`   jobs kept ${(jobs.length / done.length).toFixed(1)} a run, paid ${jobs.length ? three(jobs.map(j => j.pay)) : '-'}, broken ${done.reduce((a, s) => a + s.log.broken, 0)}; work ashore ${done.reduce((a, s) => a + s.log.work, 0)}`, done.flatMap(s => s.log.why).reduce((o, w) => ({ ...o, [w]: (o[w] ?? 0) + 1 }), {}));
		console.log(`   battles: ${['pirate', 'kalfas', 'bounty'].map(k => { const f = fights.filter(x => x[0] === k); return f.length ? `${k} won ${Math.round(100 * f.filter(x => x[1] === 'won').length / f.length)}% of ${f.length}, ${at(f.map(x => x[2]), 0.5)} s` : ''; }).filter(Boolean).join('; ')}`);
		const routes = {}; for (const [k, gain, put, days] of done.flatMap(s => s.log.returns)) { const r = routes[k] ??= []; r.push([gain, gain / put, gain / days]); }
		console.log('   expected on routes (n, coins, share, coins a day):', Object.entries(routes).sort((a, b) => b[1].length - a[1].length).slice(0, 12).map(([k, r]) => `${k} ${r.length}, ${at(r.map(x => Math.round(x[0])), 0.5)}, ${Math.round(100 * at(r.map(x => x[1]), 0.5))}%, ${Math.round(at(r.map(x => x[2]), 0.5))}`).join('; '));
	}
	console.log(`\n${n} seeds, ${((Date.now() - began) / 1000).toFixed(1)} s. ${failed ? `FAIL ${failed} runs without the end` : 'PASS'}`);
	process.exitCode = failed ? 1 : 0;
}
