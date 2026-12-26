// How long is the voyage of each captain? Follows "Next" from the first day to the last card, with the real rules. node scripts/crowns-cargo/tests/campaign.mjs [seeds] [captain]
import { CAPTAINS } from '../../../public/playable/crowns-cargo/data/captains.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { accept, business, claim, mostOf, purchase, spare, trade, work } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { shownStep as nextStep } from '../../../public/playable/crowns-cargo/sys/guide.js'; // what the page shows
import { buy, owned } from '../../../public/playable/crowns-cargo/sys/market.js';
import { odds, playBattle } from '../../../public/playable/crowns-cargo/sys/odds.js';
import { openUp, setOut } from '../../../public/playable/crowns-cargo/sys/open.js';
import { atlantic, chapter2 } from '../../../public/playable/crowns-cargo/sys/ports.js';
import * as saga from '../../../public/playable/crowns-cargo/sys/saga.js';
import { buyShip, hold, repair, sellShip, upgrade, worst, yard } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { battleSetup, castOff, decide, harbour, land, meet } from '../../../public/playable/crowns-cargo/sys/voyage.js';

/** Seconds of real time, from the browser runs and one first-time player: a call in port, a voyage on the chart, a card of the story, the words before and after a battle. */
export const CLOCK = { port: 70, sail: 12, card: 30, meeting: 15 };
const bad = (s, why) => { const b = saga.book(s); s.log.stuck = `${why} (day ${s.day}, ${s.at}, ${b?.story.id}/${b?.story.stage}/${b?.story.sold}, ${s.coins} coins, voyage ${s.trips})`; return null; };
const over = s => { const b = saga.book(s); return b && b.tale.id !== 'estrela' && b.story.id === 'done' && !b.story.card; };
const nameOf = s => { const b = saga.book(s); return b ? `${b.tale.id === 'estrela' ? '2:' : ''}${b.story.id}` : `1:${s.quest.id}`; };
/** Reads the cards, opens what the story opens, and notes the beats. */
function settle(s) {
	const card = saga.cardHere(s); if (card && saga.cardWaits(s)) (s.log.read ??= {})[card] ??= saga.book(s).story.pace ?? 0; // on which voyage of its beat, for moments.mjs
	for (let i = 0; i < 6 && saga.cardWaits(s); i++) { saga.readCard(s); s.log.cards++; }
	openUp(s);
	for (let i = 0; i < 6 && saga.cardWaits(s); i++) { saga.readCard(s); s.log.cards++; openUp(s); }
	const id = nameOf(s);
	if (id !== s.log.beat) { s.log.beats.push([s.log.beat, s.trips - s.log.trips0, s.coins]); s.log.beat = id; }
}
function port(s, rich) {
	for (let i = 0; i < 250; i++) {
		settle(s);
		if (over(s)) return null;
		if (rich && chapter2(s) && atlantic(s)) {
			for (const j of act.readyJobs(s)) act.closeJob(s, j.id);
			if (s.ships.length < 4) for (const o of yard(s)) if (!o.stop && ['brigantine', 'fluyt', 'galleon'].includes(o.type) && s.coins > o.cost + 1300 && !(o.type === 'fluyt' && s.ships.some(x => x.type === 'fluyt'))) { buyShip(s, o.type); break; }
		}
		const w = act.waterPlan(s), d = w?.deals.find(x => x.can); if (d) act.buyWater(s, d.good);
		const step = nextStep(s); s.watch?.(s, step);
		if (step.go === 'map') return step.to;
		if (step.go === 'governor') {
			const ready = act.readyJobs(s), here = saga.storyHere(s);
			if (step.key === 'next.licence') { if (!act.buyLicence(s)) return bad(s, 'no licence'); }
			else if (step.key === 'next.work') { if (!work(s)) return bad(s, 'no work'); s.log.work++; }
			else if (ready.length) act.closeJob(s, ready[0].id);
			else if (step.key === 'step.jobs') { if (!act.acceptJob(s, step.id)) return bad(s, 'job refused'); }
			else if (business(s)) { if (business(s) === 'offer') accept(s); else claim(s); }
			else if (step.pay) { const b = saga.book(s); if (!saga.payStory(s, s.log.red ? Math.min(s.coins, b.tale.beats[b.story.id].task.count - b.story.sold) : step.pay)) return bad(s, 'pay refused'); }
			else if (here?.stage === 'offer') { if (!saga.acceptStory(s)) return bad(s, 'offer refused'); }
			else if (here) {
				const beat = saga.book(s).tale.beats[saga.book(s).story.id], keys = Object.keys(beat.choice?.options ?? {}), key = keys.find(k => !saga.storyStop(s, k)) ?? null;
				if (!(here.stage === 'choose' ? saga.chooseStory(s, key) : saga.reportStory(s, key))) return bad(s, `story refused ${key}`);
			} else return bad(s, `governor has nothing for ${step.key}`);
		} else if (step.go === 'shipyard') { if (step.key === 'next.sellShip' ? !sellShip(s, step.vars.ship) : step.vars.ship ? !buyShip(s, step.vars.ship) : step.vars.kind ? !upgrade(s, step.vars.kind, step.id) : !repair(s)) return bad(s, `shipyard refused ${step.key}`); }
		else if (step.go === 'money') act.payLoan(s);
		else if (step.go === 'tavern') { if (!act.hireOfficer(s, step.vars.officer.split('.')[1])) return bad(s, 'nobody to hire'); }
		else if (step.go === 'warehouse') { if (step.act === 'enlarge' ? act.enlargeStore(s) === null : !act.putStore(s, step.good, step.n)) return bad(s, `warehouse refused ${step.act}`); }
		else if (step.key.startsWith('next.sell') || step.act === 'sell') { if (!trade(s, step.good, spare(s, step.good) || owned(s, step.good))) return bad(s, `cannot sell ${step.good}`); }
		else { const n = step.key.startsWith('next.buy') && step.act !== 'buy' ? mostOf(s, step.good, step)?.n : step.n; if (!n || !(step.act === 'buy' ? buy(s, step.good, n, hold(s)) : purchase(s, step.good, n))) return bad(s, `cannot follow ${step.key} ${step.good} ${n}`); if (step.act === 'buy' && step.to && step.to !== s.at) s.course = step.to; }
	}
	return bad(s, `endless advice ${JSON.stringify(nextStep(s))}`);
}
const quiet = s => { const b = saga.book(s); return ['quiet', 'visit'].includes(b?.tale.beats[b.story.id]?.task.kind); };
/** One whole voyage of a captain. rich = buys ships when the purse allows it, as a player would. */
export function campaign(seed, captain, { rich = true, most = 160, from = null, watch = null, red = false } = {}) {
	let s = from ? load(from) : setOut(newGame(seed, captain)); // from = the text of a save, made in port
	s.watch = watch; // watch(state, step) sees every step of "Next"
	s.log = { trips0: s.trips, day0: s.day, beats: [], cards: 0, work: 0, fights: 0, lost: 0, seconds: 0, stuck: null, beat: nameOf(s), red }; // red = pays what the red button of a debt says: every coin
	while (!s.log.stuck && s.trips - s.log.trips0 < most) {
		const to = port(s, rich);
		if (!to) break;
		if (to === s.at) { bad(s, `sent to ${to}, where we are`); break; }
		const v = castOff(s, to), m = v.meeting;
		if (!m) land(s, v);
		else {
			meet(s, v); s.watch?.(s, null); // null = at sea: a meeting, and later its card
			const fight = () => { decide(s, 'fight'); const r = playBattle(battleSetup(s, m)); decide(s, 'end', r); s.log.fights++; s.log.seconds += r.seconds; if (r.outcome === 'lost') s.log.lost++; };
			const way = m.options.find(o => ['show', 'toll'].includes(o)), tries = saga.book(s)?.story.tries ?? 0;
			if (saga.ofStory(m) && way && tries > 2) decide(s, way);
			else if (m.options.includes('flee') && (quiet(s) || odds(battleSetup(s, m), 12) < 0.6)) { if (!decide(s, m.flee > 0.6 || m.pay > s.coins ? 'flee' : 'pay')) fight(); else if (s.sea.stage === 'caught') fight(); }
			else fight();
			s.watch?.(s, null); harbour(s);
		}
		const log = s.log, saved = store({ ...s, log: undefined, watch: undefined }), again = load(saved);
		if (!again) { bad(s, 'the save cannot be read'); break; }
		s = again; s.log = log; s.watch = watch;
	}
	if (!s.log.stuck && !over(s)) bad(s, 'no end');
	const n = s.trips - s.log.trips0, l = s.log;
	l.voyages = n; l.minutes = (n * (CLOCK.port + CLOCK.sail) + l.cards * CLOCK.card + l.fights * CLOCK.meeting + l.seconds) / 60;
	return s;
}
const at = (a, q) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)], three = a => `${at(a, 0.1)}/${at(a, 0.5)}/${at(a, 0.9)}`;
if (process.argv[1]?.endsWith('campaign.mjs')) {
	const n = Number(process.argv[2]) || 12; let failed = 0;
	for (const captain of Object.keys(CAPTAINS).filter(c => !process.argv[3] || c === process.argv[3])) for (const rich of [true, false]) {
		const all = Array.from({ length: n }, (_, i) => campaign(3000 + i * 41, captain, { rich })), done = all.filter(s => !s.log.stuck), stuck = all.filter(s => s.log.stuck);
		failed += stuck.length;
		console.log(`\n== ${captain}, ${rich ? 'buys ships' : 'one ocean ship'}: end ${done.length}/${n}`); for (const x of stuck.slice(0, 3)) console.log(`   ${x.log.stuck}`);
		if (!done.length) continue;
		console.log(`   voyages ${three(done.map(s => s.log.voyages))}; minutes ${three(done.map(s => Math.round(s.log.minutes)))}; days ${three(done.map(s => s.day - s.log.day0))}; battles ${three(done.map(s => s.log.fights))}, lost ${three(done.map(s => s.log.lost))}; work ashore ${done.reduce((a, s) => a + s.log.work, 0)}; worth ${three(done.map(s => act.worth(s)))}`);
		const ids = [...new Set(done.flatMap(s => s.log.beats.map(b => b[0])))];
		console.log(`   voyages at the end of each beat (coins then): ${ids.map(id => { const x = done.map(s => s.log.beats.find(b => b[0] === id)).filter(Boolean); return `${id} ${at(x.map(b => b[1]), 0.5)} (${at(x.map(b => b[2]), 0.5)})`; }).join(', ')}`);
	}
	process.exitCode = failed ? 1 : 0;
}
