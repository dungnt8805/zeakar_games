// What the market and "Next" say must be true: findings of the second first-time player. node --test scripts/crowns-cargo/tests/truth.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { EUROPEAN } from '../../../public/playable/crowns-cargo/data/tale.regions.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { buy, canBuy, forecastSteps, hearPrice, history, note, ourMove, owned, priceAt, quote, running } from '../../../public/playable/crowns-cargo/sys/market.js';
import { goals, voyageDays } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { expected, isSale, mostOf, nextStep, spare, whyNone } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { endJob, land, plan, withPay } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { hold, newShip } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { newTale } from '../../../public/playable/crowns-cargo/sys/saga.js';

/** A captain of chapter 2 with licence and an ocean ship. */
function second(seed, at, more = {}) {
	const s = newGame(seed);
	Object.assign(s, { quest: { ...s.quest, id: 'done', stage: 'done' }, licence: true, story2: { ...newTale('estrela'), card: null }, at, day: 140, coins: 2500, trips: 20, met: true, fought: true }, more);
	s.ships.push(newShip('s2', 'fluyt'));
	for (const p of ['lisbon', 'seville', 'london', 'amsterdam', 'venice', 'havana', 'veracruz', 'cartagena', 'salvador']) note(s, p);
	return s;
}
const deliver = (good, n, to, last) => ({ id: 'j1', kind: 'deliver', from: 'london', to, good, n, pay: 400, last, until: last });

test('1: the trend is the past of the town, without our own trade', () => {
	const s = second(5, 'lisbon', { coins: 9000 }), before = history(s, 'wine'), price = priceAt(s, 'lisbon', 'wine');
	assert.equal(before.length, 8); assert.equal(before[0], priceAt(s, 'lisbon', 'wine', 'buy', s.day - 7)); assert.equal(ourMove(s, 'wine'), 0);
	assert.ok(buy(s, 'wine', 60, hold(s)));
	assert.deepEqual(history(s, 'wine'), before); assert.ok(priceAt(s, 'lisbon', 'wine') > price); assert.equal(ourMove(s, 'wine'), priceAt(s, 'lisbon', 'wine') - price);
});
test('2: "no port should pay more" is said only when it is true for every port we can sail to', () => {
	let none = 0, some = 0;
	for (let i = 0; i < 40; i++) for (const at of ['cartagena', 'havana', 'lisbon']) for (const good of ['emeralds', 'clocks', 'sugar']) {
		const s = second(i * 17 + 3, at, { coins: 9000 }), n = Math.min(10, canBuy(s, good, 10, hold(s)).n);
		buy(s, good, n, hold(s));
		const best = Math.max(...goals(s).map(p => forecastSteps(s, p, good, n, s.day + voyageDays(s, p)).reduce((a, b) => a + b, 0) / n)), paid = s.cargo[good].paid / n, said = expected(s, good);
		if (best > paid) { some++; assert.ok(said && said.each > paid, `${at} ${good}`); } else { none++; assert.equal(said, null); }
	}
	assert.ok(none > 10 && some > 10);
	const s = second(7, 'cartagena', { coins: 9000 }); buy(s, 'emeralds', 10, hold(s)); assert.ok(['amsterdam', 'venice', 'london', 'lisbon', 'seville'].includes(expected(s, 'emeralds').port));
});
test('3: a step that says sell is a sale, and the good it names can be sold', () => {
	for (let i = 0; i < 60; i++) { const s = second(i * 13 + 1, 'havana', { cargo: { wine: { n: 20, paid: 400 }, saffron: { n: 6, paid: 500 } } }), step = nextStep(s); if (/sell/i.test(step.key)) { assert.ok(isSale(step), step.key); assert.ok(owned(s, step.good) > 0); } if (step.act === 'buy' || step.key === 'next.buy') assert.ok(!isSale(step)); }
	assert.ok(isSale({ key: 'next2.sell', go: 'market', act: 'sell' })); assert.ok(isSale({ key: 'next2.sellKeep', go: 'market', act: 'sell' })); assert.ok(!isSale({ key: 'next.sellShip', go: 'shipyard' }));
});
test('4: goods promised to a job are kept back', () => {
	const s = second(9, 'london', { cargo: { saffron: { n: 9, paid: 700 } }, jobs: [deliver('saffron', 2, 'venice', 200)] });
	assert.equal(spare(s, 'saffron'), 7); s.cargo.saffron.n = 2; assert.equal(spare(s, 'saffron'), 0);
	for (let i = 0; i < 60; i++) for (const at of ['london', 'havana', 'lisbon']) { const t = second(i * 7 + 2, at, { cargo: { saffron: { n: 2, paid: 100 } }, jobs: [deliver('saffron', 2, 'venice', 200)] }), step = nextStep(t); assert.ok(!(isSale(step) && step.good === 'saffron'), `${at} ${step.key}`); }
});
test('4: the task in Havana never sells what a job waits for', () => {
	for (let i = 0; i < 400; i++) {
		const good = EUROPEAN[i % EUROPEAN.length], s = second(i + 1, 'havana', { cargo: { [good]: { n: 4, paid: 300 } }, jobs: [deliver(good, 4, 'venice', 260)] }), step = nextStep(s);
		assert.ok(!(isSale(step) && step.good === good), `seed ${i + 1}: ${step.key} ${good}`);
	}
});
test('news that has not begun is not running', () => {
	const e = { start: 105, end: 125 }; assert.deepEqual([104, 105, 125, 126].map(d => running(e, d)), [false, true, true, false]);
});
test('4: the last clock is for Veracruz: "Next" and Most leave it aboard, and the step says why', () => {
	for (let i = 0; i < 40; i++) {
		const s = second(i * 7 + 2, 'havana', { cargo: { clocks: { n: 1, paid: 100 } } });
		assert.equal(spare(s, 'clocks'), 0); assert.equal(nextStep(s).key, 'next.buyKeep');
		s.cargo.clocks.n = 4; assert.equal(spare(s, 'clocks'), 3); assert.equal(nextStep(s).key, 'next2.sellKeep');
		s.cargo = {}; assert.equal(nextStep(s).key, 'next.buyAny');
		assert.equal(spare({ ...s, at: 'lisbon', cargo: { clocks: { n: 1, paid: 9 } } }, 'clocks'), 1); // on this side of the ocean there are others
	}
});
test('5: the loan is paid back when its day comes near, not as soon as the coins are there', () => {
	const loan = due => ({ sum: 500, fee: 40, raise: 60, day: 100, due, owed: 540, late: false });
	for (let i = 0; i < 40; i++) {
		assert.notEqual(nextStep(second(i * 11, 'lisbon', { loan: loan(140 + 60) })).key, 'next.loan');
		assert.equal(nextStep(second(i * 11, 'lisbon', { loan: loan(140 + 12) })).key, 'next.loan');
	}
	// never late because "Next" was silent: whenever it sends us away with the coins in the purse, we are back in a port in time
	for (let i = 0; i < 200; i++) for (const at of ['lisbon', 'havana', 'london']) { const s = second(i * 5 + 1, at, { loan: loan(140 + i % 60) }), step = nextStep(s); if (step.go === 'map') assert.ok(s.day + voyageDays(s, step.to) <= s.loan.due, `${at} to ${step.to}`); }
});
test('6: nothing is sold here that brings clearly more at the next stop', () => {
	let seen = 0;
	for (let i = 0; i < 150; i++) {
		const s = second(i * 3 + 1, 'havana', { cargo: { saffron: { n: 11, paid: 950 } } }); s.story2 = { ...s.story2, id: 'clock', stage: 'active', sold: 0 };
		const here = quote(s, 'saffron', 11, 'sell'), there = forecastSteps(s, 'veracruz', 'saffron', 11, s.day + voyageDays(s, 'veracruz')).reduce((a, b) => a + b, 0), step = nextStep(s);
		if (there > here * 1.05) { seen++; assert.ok(!(isSale(step) && step.good === 'saffron'), `${here} here, ${there} there`); }
	}
	assert.ok(seen > 10);
});
test('6: a price that we hear in the tavern counts from then on, and survives a save', () => {
	let nearer = 0, all = 0;
	for (let i = 0; i < 80; i++) {
		const s = second(i * 19 + 4, 'havana'); s.day += 60; // our notes are old
		const day = s.day + 5, off = () => Math.abs(forecastSteps(s, 'veracruz', 'saffron', 1, day)[0] - priceAt(s, 'veracruz', 'saffron', 'sell')), before = off();
		hearPrice(s, 'veracruz', 'saffron'); all++; if (off() <= before) nearer++;
		assert.equal(load(store(s)).seen.veracruz.told.saffron, s.day);
	}
	assert.ok(nearer > all * 0.85, `${nearer} of ${all}`);
	for (let i = 0; i < 60; i++) { const s = second(i * 23, 'havana'); act.talk(s); act.payRound(s); for (const x of act.talk(s).list) if (x.key === 'rumour.price') { assert.equal(s.seen[x.vars.port].told[x.vars.good], s.day); return; } }
	assert.fail('no price was talked about');
});
test('7: when Most buys nothing, the reason is the true one', () => {
	const seen = {};
	for (let i = 0; i < 60; i++) for (const at of ['lisbon', 'london', 'havana']) for (const coins of [5, 60, 120, 400, 3000]) {
		const s = second(i * 29, at, { coins });
		for (const g of [...EUROPEAN, 'sugar', 'tobacco']) {
			if (mostOf(s, g, { key: '' })?.n) continue;
			const why = whyNone(s, g), able = canBuy(s, g, 1, hold(s)), more = goals(s).some(p => forecastSteps(s, p, g, 1, s.day + voyageDays(s, p))[0] > able.cost);
			seen[why] = (seen[why] ?? 0) + 1;
			if (!able.n) assert.equal(why, able.stop); else assert.equal(why === 'wages', more, `${at} ${g} ${coins}`);
		}
	}
	assert.ok(seen.wages && seen.gain && seen.coins, JSON.stringify(seen));
});
test('the voyage counts the pay of the jobs that end on it, as the purse will feel it', () => {
	let seen = 0;
	for (let i = 0; i < 60; i++) {
		const s = second(i * 7 + 3, 'london', { cargo: { clocks: { n: 8, paid: 616 }, cloth: { n: 5, paid: 200 } }, news: [] });
		s.jobs = [{ ...deliver('cloth', 3, 'amsterdam', 200), id: 'a' }, { id: 'b', kind: 'passenger', from: 'london', to: 'amsterdam', pay: 275, last: 200 }, { id: 'c', kind: 'letter', from: 'london', to: 'venice', pay: 90, last: 200 }, { id: 'd', kind: 'passenger', from: 'london', to: 'amsterdam', pay: 500, last: 141 }];
		const bare = plan(s, 'amsterdam'), p = withPay(s, bare);
		assert.deepEqual(p.jobs.map(j => j.job.id), ['a', 'b']); assert.equal(p.lines.find(l => l.good === 'cloth').n, 2); assert.ok(p.gain > bare.gain + 400);
		const before = s.profit, coins = s.coins, cost = bare.cost; land(s, { from: 'london', to: 'amsterdam', days: bare.days, via: bare.via, hunt: false, day: s.day }); endJob(s, 'a');
		assert.ok(Math.abs(s.coins - coins - (675 - cost)) <= 1); assert.equal(Math.round(s.profit - before), Math.round(675 - 120)); seen++;
		assert.equal(withPay({ ...s, jobs: [] }, plan(s, 'london')).gain, plan(s, 'london').gain);
	}
	assert.equal(seen, 60);
});
