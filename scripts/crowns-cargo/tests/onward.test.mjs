// Table Bay as a stop: what the chart says about cargo that is meant for a port behind it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newGame, load, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { note } from '../../../public/playable/crowns-cargo/sys/market.js';
import { openPorts, voyageDays, wayCost } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { nextStep } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { newShip } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { onward, plan } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { wordsOf } from './unfilled.mjs';
import { stepText } from '../../../public/playable/crowns-cargo/screens/step.js';

const EAST = ['capetown', 'goa', 'malacca', 'macau', 'nagasaki'];
function at(port, cargo, captain = 'ines', saga = { id: 'move', beat: 'paper' }) {
	const s = newGame(5, captain);
	Object.assign(s, { intro: true, quest: { ...s.quest, id: 'done', stage: 'done' }, ended: { day: 1, coins: 1, won: 1, trips: 1, profit: 1 }, endSeen: true, licence: true, asia: EAST, day: 500, trips: 30, met: true, coins: 700, saga: { id: saga.id, story: { stage: 'active', sold: 0, card: null, chosen: {}, id: saga.beat }, past: [] }, at: port, cargo });
	s.ships = ['caravel', 'fluyt'].map((type, i) => newShip(`s${i + 1}`, type));
	for (const p of openPorts(s)) note(s, p);
	return load(store(s));
}
test('cargo for home is counted for home, with the wages of the whole way', () => {
	for (const captain of ['ines', 'thomas', 'annika', 'marco']) {
		const s = at('nagasaki', { porcelain: { n: 100, paid: 8000 }, nutmeg: { n: 38, paid: 3400 } }, captain), way = onward(s), beach = plan(s, 'capetown');
		assert.ok(beach.gain < 0 && way.gain > 0); assert.equal(way.beach, beach.gain); assert.equal(way.cost, wayCost(s, way.to)); assert.equal(way.days, voyageDays(s, way.to));
		assert.ok(way.lines.every(l => l.port === way.to)); assert.equal(Math.round(way.gain), Math.round(plan(s, way.to).gain));
		const best = Math.max(...['lisbon', 'seville', 'london', 'amsterdam', 'venice', 'salvador', 'havana', 'cartagena', 'veracruz'].map(p => plan(s, p).gain)); assert.equal(Math.round(way.gain), Math.round(best));
		assert.equal(onward(s, 'lisbon').to, 'lisbon', 'the port that "Next" names goes first');
	}
});
test('the same on the way out; goods that the beach pays better for are counted there; an empty hold has no way', () => {
	const out = onward(at('venice', { glass: { n: 40, paid: 2400 }, tobacco: { n: 40, paid: 1800 } })); assert.ok(EAST.includes(out.to) && out.gain > 0);
	const s = at('venice', { emeralds: { n: 20, paid: 5000 }, cloth: { n: 1, paid: 40 } }), way = onward(s), bay = plan(s, 'capetown');
	for (const [i, l] of way.lines.entries()) assert.equal(l.port, bay.lines[i].get > plan(s, way.to).lines[i].get ? 'capetown' : way.to);
	assert.ok(way.lines.some(l => l.port === 'capetown'), 'the test has nothing for the beach');
	assert.equal(onward(at('venice', {})), null); assert.equal(onward(at('capetown', { glass: { n: 9, paid: 500 } })), null); assert.equal(onward(at('malacca', { sugar: { n: 1, paid: 900 } }))?.to === 'capetown', false);
});
test('"Next" names the stop and the port behind it', () => {
	let seen = 0;
	for (const [port, cargo] of [['nagasaki', { porcelain: { n: 140, paid: 9000 } }], ['macau', { silk: { n: 60, paid: 7000 }, tea: { n: 80, paid: 3200 } }], ['goa', { pepper: { n: 140, paid: 2600 } }]]) {
		const s = at(port, { ...cargo, copperware: { n: 30, paid: 1000 } }, 'annika', { id: 'dewit', beat: 'book' }), step = nextStep(s); if (step.to !== 'capetown') continue;
		seen++; assert.ok(step.goal); const app = wordsOf(s); assert.equal(stepText(app, step), `Sail to Table Bay, on the way to ${app.t(`port.${step.goal}`)}`);
	}
	assert.ok(seen, 'no voyage by the Bay in this test');
});
