// The state of chapter 2: saves, fleet, the ocean, what happens on arrival, meetings with a name, and every action of sys/actions.js.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, newGame, store, VERSION } from '../../../public/playable/crowns-cargo/sys/game.js';
import { battleSetup, castOff, choices, decide, harbour, land, meet, plan } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { buyShip, flag, hold, hullMax, sellShip, sellShipPlan, yard } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { atlantic, dayCost, openPorts, reach, route, voyageDays } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { buy, eventsAhead, note, owned, sell } from '../../../public/playable/crowns-cargo/sys/market.js';
import { huntReady, magpieOdds, mostOf, nextStep, promised, purchase, trade } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { newTale } from '../../../public/playable/crowns-cargo/sys/saga.js';
import { PORT_IDS, LICENCE } from '../../../public/playable/crowns-cargo/data/world.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';

const DONE = { id: 'done', stage: 'done', sold: 12, tries: 0, alone: false, stopped: true };
/** A captain after chapter 1; ocean = with licence and fluyt. */
function captain(more = {}, ocean = false) {
	const s = { ...newGame(5), coins: 9000, at: 'amsterdam', met: true, fought: true, quest: { ...DONE }, story2: newTale('estrela'), ended: { day: 0, coins: 9000, won: 0, trips: 0, profit: 0 }, ...more, at: 'amsterdam' };
	if (ocean) { s.licence = true; assert.ok(buyShip(s, 'fluyt')); }
	s.at = more.at ?? 'amsterdam';
	for (const p of openPorts(s)) note(s, p);
	return s;
}
const plain = x => JSON.parse(JSON.stringify(x)), same = s => { const again = load(store(s)); assert.deepEqual(plain(again), plain(s)); return again; };
const JOB = { id: 'x1', from: 'lisbon', good: null, n: 0, pay: 200, until: 999 };

test('a save of version 1 keeps everything and gets the new fields', () => {
	const now = newGame(8), { ships, licence, story2, officers, standing, stores, loan, boards, jobs, beaten, heard, ...rest } = now;
	const old = { ...plain(rest), v: 1, day: 30, coins: 777, cargo: { wine: { n: 5, paid: 60 } }, ship: { hull: 90, sails: 70, up: { guns: 1, hull: 1, hold: 0 } } };
	for (const k of ['pays', 'asks']) for (const p of Object.keys(old.seen)) for (const g of ['tobacco', 'emeralds', 'cocoa', 'sugar']) delete old.seen[p][k]?.[g];
	const s = load(JSON.stringify(old));
	assert.equal(s.v, VERSION); assert.equal(s.ship, undefined); assert.equal(s.coins, 777); assert.equal(owned(s, 'wine'), 5);
	assert.deepEqual([s.ships.length, flag(s).id, flag(s).type, flag(s).hull, flag(s).sails, flag(s).up.guns], [1, 's1', 'caravel', 90, 70, 1]);
	assert.equal(s.seen.london.pays.wine, old.seen.london.pays.wine); assert.ok(s.seen.london.pays.sugar > 0);
	assert.equal(s.story2, null); same(s);
	const ended = load(JSON.stringify({ ...old, quest: DONE }));
	assert.deepEqual(ended.story2, newTale('estrela')); assert.ok(ended.seen.amsterdam && ended.seen.venice); same(ended);
});
test('a damaged save loses only what cannot be true', () => {
	const s = captain({}, true), raw = plain(s);
	Object.assign(raw, { officers: ['nobody', 7], standing: { lisbon: 1e9, moon: 3 }, stores: { london: { size: 'x' } }, loan: { owed: 'much' }, jobs: [null, { kind: 'letter' }], beaten: ['flett', 'flett', 'x'], heard: { lisbon: 4 }, boards: { lisbon: [] } });
	raw.ships[1].type = 'zeppelin';
	const t = load(JSON.stringify(raw));
	assert.equal(t.ships.length, 1); assert.deepEqual([t.officers, t.jobs, t.loan, t.beaten], [[], [], null, ['flett']]); assert.equal(t.standing.moon, undefined); assert.ok(t.standing.lisbon < 1e9); same(t);
	raw.ships = 'none'; assert.equal(load(JSON.stringify(raw)).ships.length, 1);
});
test('the ocean needs the licence and one ocean-going ship; without them nothing of it is shown', () => {
	const s = captain({ at: 'seville' });
	assert.equal(openPorts(s).length, 5); assert.ok(!reach(s).includes('havana'));
	assert.equal(act.buyLicence({ ...s, at: 'lisbon' }), false);
	assert.equal(act.buyLicence(s), true); assert.equal(s.coins, 9000 - LICENCE.cost); assert.ok(atlantic(s)); assert.ok(s.seen.havana); assert.ok(!reach(s).includes('havana'));
	s.at = 'amsterdam'; assert.ok(buyShip(s, 'fluyt')); assert.ok(atlantic(s)); assert.ok(reach(s).includes('havana')); assert.equal(openPorts(s).length, 9);
	s.at = 'havana'; assert.equal(sellShipPlan(s, s.ships[1].id).stop, 'ocean'); // never stranded over there
	assert.equal(buyLicenceTwice(s), false); same(s);
});
const buyLicenceTwice = s => act.buyLicence({ ...s, at: 'seville' });
test('the first ship cannot be sold away, nor the room under the cargo', () => {
	const s = captain();
	assert.equal(sellShipPlan(s, 's1').stop, 'last');
	assert.ok(buyShip(s, 'fluyt')); assert.equal(hold(s), 140);
	s.cargo = { wine: { n: 120, paid: 0 } }; assert.equal(sellShipPlan(s, s.ships[1].id).stop, 'cargo'); assert.equal(!!sellShip(s, s.ships[1].id), false);
	assert.ok(yard(s).length);
});
test('all pairs of ports have a way on the chart, and both directions take equally long', () => {
	for (const a of PORT_IDS) for (const b of PORT_IDS) if (a !== b) { const r = route(a, b); assert.ok(r.days > 0 && r.via.length > 1, `${a}-${b}`); assert.equal(r.days, route(b, a).days); }
});
test('chart and result agree: days and wages, with a pilot too', () => {
	for (const officers of [[], ['pilot', 'purser']]) {
		const s = captain({ officers }, true), p = plan(s, 'london'), v = { ...castOff(s, 'london'), meeting: null }, l = land(s, v);
		assert.equal(l.days, p.days); assert.equal(l.cost, p.cost); assert.equal(l.cost, l.days * dayCost({ ...s }));
	}
	const slow = captain({}, true), fast = { ...slow, officers: ['pilot'] };
	assert.ok(voyageDays(fast, 'havana') < voyageDays(slow, 'havana'));
});
test('on arrival a job of today is paid before it can run out, and the loan comes last', () => {
	const s = captain({ at: 'lisbon' }), days = voyageDays(s, 'seville');
	s.jobs = [{ ...JOB, kind: 'letter', to: 'seville', last: s.day + days }, { ...JOB, id: 'x2', kind: 'letter', to: 'london', last: s.day + days - 1 }];
	s.loan = { sum: 100, fee: 10, raise: 5, day: 0, due: s.day + days - 1, owed: 110, late: false };
	const coins = s.coins, l = land(s, { ...castOff(s, 'seville'), meeting: null });
	assert.deepEqual([l.kept.map(k => k.job.id), l.broken.map(j => j.id), l.late, s.jobs.length], [['x1'], ['x2'], true, 0]);
	assert.equal(s.coins, coins - l.cost + l.kept[0].pay); assert.ok(s.loan.owed > 110 || s.loan.late); same(s);
});
test('goods for a job are handed over by the captain, and their price goes with them', () => {
	const s = captain({ at: 'lisbon' });
	s.cargo = { wine: { n: 10, paid: 100 } }; s.jobs = [{ ...JOB, kind: 'deliver', to: 'lisbon', good: 'wine', n: 6, last: 99 }];
	assert.equal(act.readyJobs(s).length, 1);
	const done = act.closeJob(s, 'x1');
	assert.equal(owned(s, 'wine'), 4); assert.equal(s.cargo.wine.paid, 40); assert.equal(s.coins, 9000 + done.pay); assert.equal(act.closeJob(s, 'x1'), null);
});
test('Kalfas certainly waits before Salvador, with the odds of our own fleet, and no choice is undone by a reload', () => {
	const make = more => { const s = captain({ at: 'lisbon' }, true); s.at = 'lisbon'; s.story2 = { ...newTale('estrela'), card: null, id: 'wake', stage: 'active', ...more }; return s; };
	const s = make({}); assert.equal(plan(s, 'salvador').risk, 1);
	const v = castOff(s, 'salvador'); assert.equal(v.meeting.kind, 'kalfas'); assert.ok(v.meeting.enemies.every(e => e.might > 0)); assert.deepEqual(v.meeting.options, ['fight', 'turn']);
	meet(s, v); let t = same(s);
	assert.equal(decide(t, 'show'), false); assert.equal(decide(t, 'flee'), false); assert.equal(decide(t, 'pay'), false);
	assert.ok(decide(t, 'turn')); t = same(t); assert.equal(t.story2.met, true); assert.equal(decide(t, 'fight'), false);
	harbour(t); assert.equal(t.at, 'lisbon'); assert.equal(t.story2.stage, 'active');
	const again = castOff(t, 'salvador'); assert.ok(again.meeting.options.includes('show')); meet(t, again); assert.ok(decide(t, 'show')); t = same(t); harbour(t);
	assert.equal(t.at, 'salvador'); assert.equal(t.story2.stage, 'report'); assert.equal(t.story2.shown, true);
});
test('a lost battle against Kalfas: home to the port of departure, no ship is lost, the rest of the coins too', () => {
	const s = captain({ at: 'lisbon' }, true); s.at = 'lisbon'; s.story2 = { ...newTale('estrela'), card: null, id: 'wake', stage: 'active' };
	meet(s, castOff(s, 'salvador')); decide(s, 'fight'); const coins = s.coins, t = same(s);
	assert.equal(decide(t, 'turn'), false);
	assert.ok(decide(t, 'end', { outcome: 'lost', hull: 0, sails: 0, sunk: [], boarded: [], escaped: [], seconds: 9, fleet: t.ships.map(x => ({ id: x.id, hull: 0, sails: 0, repairsUsed: 0, out: true })) }));
	assert.equal(decide(t, 'end', { outcome: 'won', sunk: ['kalfas'] }), false);
	assert.equal(t.coins, coins); assert.equal(t.ships.length, 2); for (const x of t.ships) assert.ok(x.hull >= Math.round(hullMax(x) * 0.4));
	const u = same(t); harbour(u); assert.equal(u.at, 'lisbon'); assert.equal(u.story2.tries, 1); assert.equal(u.story2.stage, 'active');
});
test('a bounty is met on its water, paid at once and never offered again', () => {
	const s = captain({}, true); s.at = 'havana'; note(s);
	s.jobs = [{ ...JOB, id: 'b', kind: 'bounty', who: 'flett', from: 'havana', to: 'havana', pay: 700, last: s.day + 90 }];
	const v = castOff(s, 'veracruz'); assert.deepEqual([v.meeting.kind, v.meeting.who], ['bounty', 'flett']);
	meet(s, v); decide(s, 'fight'); const t = same(s), coins = t.coins, setup = battleSetup(t, t.sea.meeting);
	assert.equal(setup.fleet.length, 2); assert.equal(setup.fleet[0].id, 's1');
	decide(t, 'end', { outcome: 'won', hull: 80, sails: 90, sunk: ['flett'], boarded: [], escaped: [], seconds: 50, fleet: t.ships.map(x => ({ id: x.id, hull: x.hull, sails: 90, repairsUsed: 0, out: false })) });
	assert.ok(t.coins >= coins + 700); assert.deepEqual(t.beaten, ['flett']); assert.equal(t.jobs.length, 0);
	harbour(t); assert.equal(t.at, 'veracruz'); assert.ok(!castOff({ ...t }, 'havana').meeting?.who); same(t);
});
test('every action either works and survives a save, or changes nothing', () => {
	const s = captain({ at: 'lisbon' }), still = f => { const before = JSON.stringify(s); assert.ok(!f()); assert.equal(JSON.stringify(s), before); };
	const list = act.offers(s); assert.ok(list.length); assert.deepEqual(act.offers(same(s)), list);
	still(() => act.acceptJob(s, 'none', true)); assert.ok(act.acceptJob(s, list[0].id, true)); assert.ok(!act.offers(s).some(j => j.id === list[0].id)); assert.equal(s.jobs.length, 1);
	const talk = act.talk(s); assert.ok(talk.list.length >= 1); if (talk.more) { const c = s.coins; assert.ok(act.payRound(s)); assert.equal(s.coins, c - talk.cost); still(() => act.payRound(s)); }
	const who = act.hands(s)[0]; if (who) { assert.ok(act.hireOfficer(s, who)); still(() => act.hireOfficer(s, who)); assert.ok(act.dismissOfficer(s, who)); still(() => act.dismissOfficer(s, who)); }
	buy(s, 'wine', 10, hold(s)); const paid = s.cargo.wine.paid;
	still(() => act.putStore(s, 'wine', 5)); assert.ok(act.enlargeStore(s) > 0); assert.ok(act.putStore(s, 'wine', 5)); assert.equal(owned(s, 'wine'), 5); assert.ok(act.takeStore(s, 'wine', 5)); assert.equal(s.cargo.wine.paid, paid); still(() => act.takeStore(s, 'wine', 1));
	const loan = act.loans(s)[0], before = s.coins; still(() => act.takeLoan(s, 1, 'x')); assert.ok(act.takeLoan(s, loan.sum, loan.term)); assert.equal(s.coins, before + loan.sum); still(() => act.takeLoan(s, loan.sum, loan.term)); same(s);
	assert.ok(act.payLoan(s) > loan.sum); assert.equal(s.loan, null); same(s);
});
test('the first round of rumours tells of events that really come', () => {
	const s = captain({ day: 40 }), all = eventsAhead(s, 12);
	assert.ok(all.every(e => e.end >= 40 && e.start <= 52 && openPorts(s).includes(e.port)));
	act.talk(s); act.payRound(s);
	for (const x of s.heard[s.at].list) if (x.event) assert.ok(all.some(e => e.id === x.event.id));
});
test('the advice sells what stands in the way of the wine, and mends before the hunt', () => {
	const s = { ...newGame(5), coins: 20, cargo: { oil: { n: 34, paid: 300 } } };
	assert.deepEqual([nextStep(s).key, nextStep(s).good], ['next.sellFor', 'oil']);
	trade(s, 'oil', 34); assert.equal(nextStep(s).key, 'next.buyWine');
	const h = { ...newGame(5), at: 'seville', coins: 700, met: true, quest: { id: 'magpie', stage: 'active', sold: 0, tries: 0, alone: false, stopped: true } };
	flag(h).up.guns = 2; flag(h).hull = 85; assert.equal(nextStep(h).key, 'next.repairFirst');
	h.coins = 3; assert.notEqual(nextStep(h).key, 'next.repairFirst');
});
test('"Most" works while the advice sells in the port where we are, and shows the true price', () => {
	const s = captain({ at: 'havana', trips: 9 }, true);
	s.coins = 1369; s.story2 = { ...newTale('estrela'), stage: 'active', sold: 9, card: null };
	const step = nextStep(s), most = mostOf(s, step.good, step);
	assert.equal(step.key, 'next.buyAny'); assert.equal(most.n, 3); assert.ok(most.cost > 0);
	assert.equal(purchase(s, step.good, most.n).cost, most.cost);
	const sale = nextStep(s);
	assert.equal(sale.key, 'next2.sell'); assert.doesNotThrow(() => mostOf(s, sale.good, sale));
	trade(s, sale.good, 3);
	assert.equal(nextStep(s).go, 'governor');
});

test('sales count for the second story', () => {
	const s = captain({}, true); s.at = 'havana'; s.story2 = { ...newTale('estrela'), stage: 'active' }; s.cargo = { wine: { n: 12, paid: 0 } };
	const before = JSON.stringify(s.story2); assert.ok(trade(s, 'wine', 12)); assert.notEqual(JSON.stringify(s.story2), before); same(s);
	assert.equal(sell(s, 'wine', 1), null);
});

test('the advice buys what a job needs, never sells it, and keeps its day', () => {
	const s = captain({ at: 'lisbon', trips: 9, coins: 5000 }, true);
	s.jobs = [{ ...JOB, kind: 'deliver', good: 'salt', n: 20, to: 'london', pay: 900, last: s.day + 60 }];
	let step = nextStep(s), turns = 0;
	while (step.key !== 'next.jobBuy' && turns++ < 9 && step.go === 'market') { if (step.key.startsWith('next.sell')) trade(s, step.good, owned(s, step.good)); else purchase(s, step.good, mostOf(s, step.good, step).n); step = nextStep(s); }
	assert.equal(step.key, 'next.jobBuy');
	assert.equal(promised(s, 'salt'), 20);
	purchase(s, step.good, mostOf(s, step.good, step).n);
	assert.ok(owned(s, 'salt') >= 20);
	for (let i = 0; i < 20 && nextStep(s).go === 'market'; i++) { const now = nextStep(s); assert.ok(!(now.key.startsWith('next.sell') && now.good === 'salt')); if (now.key.startsWith('next.sell')) trade(s, now.good, owned(s, now.good)); else purchase(s, now.good, mostOf(s, now.good, now).n); }
	s.jobs = [{ ...JOB, kind: 'letter', to: 'venice', last: s.day + voyageDays(s, 'venice') }];
	s.cargo = {}; s.coins = 90;
	const go = nextStep(s);
	assert.ok(go.go !== 'map' || go.to === 'venice', `${go.key} ${go.to}`);
});

test('a letter that is in Seville already is with the governor, and all texts on the Magpie have one source', () => {
	const s = { ...newGame(5), at: 'seville', trips: 6, quest: { id: 'letters', stage: 'active', sold: 0, tries: 0, alone: false, stopped: true } };
	assert.equal(load(store(s)).quest.stage, 'report');
	assert.equal(nextStep(load(store(s))).key, 'next.report');
	const m = { ...newGame(5), at: 'seville', met: true, fought: true, quest: { id: 'magpie', stage: 'active', sold: 0, tries: 0, alone: false, stopped: true } };
	const word = (guns, hull, alone = false, hurt = 1) => { const x = structuredClone(m); x.quest.alone = alone; Object.assign(x.ships[0].up, { guns, hull }); x.ships[0].hull = Math.round(hullMax(x.ships[0]) * hurt); return magpieOdds(x).word; };
	assert.deepEqual([word(0, 0), word(1, 0), word(1, 1), word(1, 0, true), word(1, 1, false, 0.3)], ['poor', 'fair', 'good', 'good', 'hurt']);
	const chance = (guns, hull, tries = 0) => { const x = structuredClone(m); x.quest.tries = tries; Object.assign(x.ships[0].up, { guns, hull }); x.ships[0].hull = hullMax(x.ships[0]); const { chance: c } = magpieOdds(x); assert.equal(huntReady(x), c >= 0.8, `${guns} ${hull}`); return c; }; // advice and chart agree
	assert.ok(chance(0, 0) < chance(1, 0) && chance(1, 0) < chance(1, 1) && chance(0, 1) < chance(1, 1) && chance(1, 1, 1) >= 0.8); // an upgrade shows, and a defeat asks for no third one
});
