// Who has too little gets on again: goods of a job that were lost at sea, crews that eat more than the purse can earn, a hold too full for the goods of a task.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { note, owned } from '../../../public/playable/crowns-cargo/sys/market.js';
import { openPorts } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { mayWork, nextStep, work } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { newShip, seaworthy, sellShip } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { campaign } from './campaign.mjs';

const EAST = ['capetown', 'goa', 'malacca', 'macau', 'nagasaki'];
/** A captain in the East, in one beat of a story. */
function east(captain, id, story, at, more) {
	const s = newGame(5, captain);
	Object.assign(s, { intro: true, quest: { ...s.quest, id: 'done', stage: 'done' }, ended: { day: 1, coins: 1, won: 1, trips: 1, profit: 1 }, endSeen: true, licence: true, asia: EAST, day: 500, trips: 30, met: true, at, saga: { id, story: { stage: 'active', sold: 0, card: null, chosen: {}, ...story }, past: [] } });
	s.ships = ['caravel', 'fluyt', 'brigantine', 'brigantine'].map((type, i) => newShip(`s${i + 1}`, type));
	for (const p of openPorts(s)) note(s, p);
	return load(store(Object.assign(s, more)));
}

test('a job whose goods were lost at sea does not stop "Next" in the port where it ends', () => {
	const job = { id: 'goa.1', kind: 'deliver', from: 'goa', to: 'malacca', good: 'pepper', n: 9, pay: 260, each: 28, usual: 22, last: 540, until: 505 };
	for (const coins of [0, 45, 90, 400, 5000]) for (const n of [0, 3]) {
		const s = east('ines', 'move', { id: 'paper' }, 'malacca', { coins, jobs: [job], cargo: { clocks: { n: 2, paid: 90 }, ...(n && { pepper: { n, paid: 60 } }) } }); // the clocks bring a profit here: only then the old advice looked at the port itself
		assert.equal(s.jobs.length, 1); assert.equal(s.saga.story.id, 'paper');
		const step = nextStep(s); assert.ok(step.key && step.to !== s.at || step.go !== 'map', JSON.stringify(step));
	}
});

test('an empty purse and four ships in the East: one ship is sold, and she can still cross the ocean', () => {
	const s = east('annika', 'dewit', { id: 'price' }, 'malacca', { coins: 0, cargo: {} });
	assert.ok(mayWork(s)); work(s);
	const step = nextStep(s); assert.equal(step.key, 'next.sellShip'); assert.equal(step.vars.type, undefined);
	assert.ok(sellShip(s, step.vars.ship)); assert.ok(s.coins > 1000 && seaworthy(s));
	assert.ok(['market', 'governor'].includes(nextStep(s).go)); // she can pay her debt, or trade
	const rich = east('annika', 'dewit', { id: 'price' }, 'malacca', { coins: 4000, cargo: {} }); assert.notEqual(nextStep(rich).key, 'next.sellShip');
});

test('the slowest games of the search come to an end in good time', () => {
	for (const [seed, before] of [[20488, 118], [24331, 101], [25612, 82]]) { const { log } = campaign(seed, 'annika', { rich: true }); assert.equal(log.stuck, null); assert.ok(log.voyages <= 56, `seed ${seed}: ${log.voyages} voyages, once ${before}`); }
});

test('a full hold makes room for the goods of a task when the purse would do', () => {
	const s = east('annika', 'dewit', { id: 'copper' }, 'nagasaki', { coins: 4000 });
	s.ships = s.ships.slice(0, 2); s.cargo = { pepper: { n: 80, paid: 1700 }, nutmeg: { n: 55, paid: 2300 } };
	const step = nextStep(s); assert.equal(step.key, 'next.sellRoom'); assert.ok(owned(s, step.good)); assert.equal(step.vars.n, 30);
});

test('the first ship is not for sale beside the ocean ship while any cargo helps', () => {
	const two = (more, types = ['caravel', 'fluyt']) => { const s = east('annika', 'dewit', { id: 'price' }, 'malacca', { cargo: {}, ...more }); s.ships = types.map((type, i) => newShip(`s${i + 1}`, type)); return s; };
	const s = two({ coins: 260 }), step = nextStep(s); assert.notEqual(step.key, 'next.sellShip');
	// everything here has just been pushed out of reach: no cargo pays, and only then she goes, with the reason
	const none = two({ coins: 260 }); for (const g of Object.keys(none.push.malacca ?? {})) delete none.push.malacca[g];
	none.push.malacca = Object.fromEntries(['wine', 'salt', 'oil', 'saffron', 'cloth', 'clocks', 'glass', 'tobacco', 'emeralds', 'cocoa', 'sugar', 'pepper', 'nutmeg', 'tea', 'silk', 'porcelain', 'copperware'].map(g => [g, { units: 900, day: none.day }]));
	const last = nextStep(none); assert.equal(last.key, 'next.sellShip'); assert.deepEqual(last.vars, { ship: 's1', first: true });
});
