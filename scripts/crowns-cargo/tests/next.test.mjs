// From random states of both chapters: what "Next" says can be done now. A captain here does anything the game allows, so fleets, holds and purses become strange.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stream } from '../../../public/playable/crowns-cargo/core/rng.js';
import estrela from '../../../public/playable/crowns-cargo/data/tale.estrela.js';
import { TYPES } from '../../../public/playable/crowns-cargo/data/ship.js';
import { GOOD_IDS } from '../../../public/playable/crowns-cargo/data/world.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';
import { buy, note, owned } from '../../../public/playable/crowns-cargo/sys/market.js';
import { chapter2, goodsOn, openPorts } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { accept, business, claim, mostOf, nextStep, purchase, trade, work } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { buyShip, hold, hullMax, newShip, repair, sellShip, sellShipPlan, upgrade, yard } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { castOff, choices, decide, harbour, land, meet } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { blocked } from './next.mjs';

const MANY = Number(process.env.NEXT_SEEDS) || 80, LONG = Number(process.env.NEXT_STEPS) || 20, FROM = Number(process.env.NEXT_FROM) || 1; // a longer search: NEXT_SEEDS=2000 node --test …
const pick = (r, list) => list[Math.floor(r() * list.length)];
/** Any state that a save could hold: ships, purse, cargo, place in the story. */
function anywhere(seed) {
	const r = stream(`anywhere|${seed}`), s = newGame(seed), late = r() < 0.75;
	Object.assign(s, { intro: true, day: Math.floor(r() * 300), trips: 2 + Math.floor(r() * 30), met: r() < 0.8, fought: r() < 0.8, coins: Math.floor(10 ** (1 + r() * 3.3)) });
	if (late) {
		Object.assign(s, { quest: { id: 'done', stage: 'done', sold: 0, tries: 0, alone: false, stopped: false }, endSeen: true, ended: { day: 1, trips: 1, won: 1, profit: 1, coins: 1 }, licence: r() < 0.6, story2: null });
		const ids = Object.keys(estrela.beats);
		const id = s.licence ? pick(r, [...ids, 'done']) : ids[0], raw = { id, stage: pick(r, ['offer', 'choose', 'active', 'report']), sold: Math.floor(r() * 12), tries: Math.floor(r() * 3), alone: r() < 0.5, met: r() < 0.5, chosen: {} };
		const types = r() < 0.4 ? ['caravel', 'pinnace'] : Object.keys(TYPES);
		s.ships = Array.from({ length: 1 + Math.floor(r() * 4) }, (_, i) => newShip(`s${i + 1}`, pick(r, types)));
		const again = load(store({ ...s, story2: raw })); // puts right what cannot be true
		Object.assign(s, { story2: { ...again.story2, card: null } });
	} else s.quest = { id: pick(r, ['cargo', 'letters', 'magpie']), stage: pick(r, ['offer', 'active', 'report']), sold: Math.floor(r() * 9), tries: Math.floor(r() * 3), alone: r() < 0.5, stopped: r() < 0.5 };
	const ports = openPorts(s), sea = s.ships.some(x => TYPES[x.type].ocean);
	s.at = pick(r, sea ? ports : ports.slice(0, 5));
	for (const x of s.ships) { for (const k of ['guns', 'hull', 'hold']) x.up[k] = Math.floor(r() * 3); x.hull = Math.max(1, Math.round(hullMax(x) * (0.2 + r()))); x.hull = Math.min(x.hull, hullMax(x)); x.sails = Math.floor(r() * 101); }
	for (const p of ports) note(s, p);
	const purse = s.coins;
	s.coins = 1e6;
	for (let i = Math.floor(r() * 4); i > 0; i--) { const g = pick(r, GOOD_IDS.filter(x => goodsOn(s).includes(x))), n = Math.floor(r() * (hold(s) - Object.values(s.cargo).reduce((a, c) => a + c.n, 0))); if (n) buy(s, g, n, hold(s)); }
	s.coins = purse; s.push = {};
	if (late && r() < 0.5) for (const o of act.offers(s).slice(0, 3)) act.acceptJob(s, o.id, r() < 0.3);
	if (late && r() < 0.3) { const l = act.loans(s); if (l.length) { const o = pick(r, l); act.takeLoan(s, o.sum, o.term); } }
	return load(store(s));
}
/** Does what the step says. */
function follow(s, step) {
	if (step.go === 'map') { sail(s, step.to); return; }
	if (step.go === 'money') act.payLoan(s);
	if (step.go === 'shipyard') { if (step.key === 'next.sellShip') sellShip(s, step.vars.ship); else if (step.vars.ship) buyShip(s, step.vars.ship); else if (step.vars.kind) upgrade(s, step.vars.kind); else repair(s); }
	if (step.go === 'market') { if (step.key.startsWith('next.sell') || step.act === 'sell') trade(s, step.good, owned(s, step.good)); else purchase(s, step.good, mostOf(s, step.good, step).n); }
	if (step.go === 'governor') {
		const ready = act.readyJobs(s), story = act.storyHere(s);
		if (step.key === 'next.licence') act.buyLicence(s); else if (step.key === 'next.job') act.closeJob(s, ready[0].id); else if (step.key === 'next.work') work(s);
		else if (business(s)) { if (business(s) === 'offer') accept(s); else claim(s); }
		else if (story.stage === 'offer') act.acceptStory(s);
		else { const k = Object.keys(estrela.beats[s.story2.id].choice.options).find(x => !act.storyStop(s, x)); if (story.stage === 'choose') act.chooseStory(s, k); else act.reportStory(s, k); }
	}
	if (s.story2) s.story2.card = null;
}
function sail(s, to) {
	const v = castOff(s, to);
	if (!v.meeting) return land(s, v);
	meet(s, v);
	const way = v.meeting.options.includes('flee') ? 'pay' : 'fight';
	if (way === 'fight' || !decide(s, 'pay')) { decide(s, 'fight'); decide(s, 'end', { outcome: 'won', hull: 40, sails: 60, sunk: v.meeting.enemies.map(e => e.id), boarded: [], fleet: s.ships.map(x => ({ id: x.id, hull: 40, sails: 60, out: false })) }); }
	return harbour(s);
}

test('from any state, what "Next" says can be done now, and following it never comes to a standstill', () => {
	const bad = [], keys = {};
	for (let seed = FROM; seed < FROM + MANY; seed++) {
		const s = anywhere(seed), r = stream(`follow|${seed}`);
		let ashore = 0;
		for (let i = 0; i < LONG; i++) {
			const step = nextStep(s), why = blocked(s, step);
			keys[step.key] = (keys[step.key] ?? 0) + 1;
			if (why) { bad.push(`${seed}: ${why}, ships ${s.ships.map(x => x.type)}, ${s.coins} coins`); break; }
			ashore = step.go === 'map' ? 0 : ashore + 1;
			if (ashore > 40) { bad.push(`${seed}: no end in port, ${step.key} in ${s.at}`); break; }
			if (r() < 0.12 && chapter2(s)) { // and something that nobody advised
				const o = yard(s).filter(x => !x.stop); if (r() < 0.5 && o.length) buyShip(s, pick(r, o).type); else { const x = pick(r, s.ships); if (!sellShipPlan(s, x.id).stop && s.ships.length > 2) sellShip(s, x.id); else sail(s, pick(r, choices(s))); }
				ashore = 0;
			} else follow(s, step);
		}
	}
	assert.deepEqual(bad.slice(0, 12), [], `${bad.length} of ${MANY}`);
	if (MANY >= 250) for (const k of ['next.ship', 'next.shipAt', 'next.sellShip', 'next.licence', 'next.licenceAt', 'next.upgrade', 'next.repair', 'next.loan', 'next.job', 'next.jobBuy', 'next.work', 'next.hunt', 'next2.sell', 'next.buyAny', 'next2.clockHere']) assert.ok(keys[k], `never seen: ${k}`);
});

test('four small ships: sell the one that costs us least, then buy the fluyt, and the cargo always has room', () => {
	for (const types of [['caravel', 'caravel', 'caravel', 'caravel'], ['caravel', 'pinnace', 'caravel', 'pinnace'], ['pinnace', 'pinnace', 'pinnace', 'pinnace']]) for (const at of ['london', 'amsterdam', 'salvador']) {
		const s = newGame(5);
		Object.assign(s, { at, coins: 2600, day: 90, trips: 9, met: true, intro: true, licence: true, quest: { id: 'done', stage: 'done', sold: 0, tries: 0, alone: false, stopped: false }, endSeen: true });
		s.story2 = { ...load(store(s)).story2, card: null };
		s.ships = types.map((t, i) => newShip(`s${i + 1}`, t));
		for (const p of openPorts(s)) note(s, p);
		const step = nextStep(s);
		assert.equal(step.key, 'next.sellShip'); assert.notEqual(step.vars.ship, 's1');
		if (types.includes('pinnace')) assert.equal(s.ships.find(x => x.id === step.vars.ship).type, 'pinnace');
		follow(s, step);
		assert.equal(s.ships.length, 3); assert.equal(nextStep(s).key, 'next.ship');
		follow(s, nextStep(s));
		assert.equal(s.ships.at(-1).type, 'fluyt');
		assert.ok(Object.values(s.cargo).reduce((n, c) => n + c.n, 0) <= hold(s));
	}
});
