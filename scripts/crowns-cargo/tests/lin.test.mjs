// Nagasaki behind Lin Shouyi's islands: which doors are shut, and a loan that falls due there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newGame, load, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { note } from '../../../public/playable/crowns-cargo/sys/market.js';
import { linShut } from '../../../public/playable/crowns-cargo/sys/captains.js';
import { openPorts, voyageDays } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { nextStep } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { newShip } from '../../../public/playable/crowns-cargo/sys/ship.js';

const EAST = ['capetown', 'goa', 'malacca', 'macau', 'nagasaki'], ALL = ['ines', 'thomas', 'annika', 'marco'];
function at(port, captain, more) {
	const s = newGame(5, captain);
	Object.assign(s, { intro: true, quest: { ...s.quest, id: 'done', stage: 'done' }, ended: { day: 1, coins: 1, won: 1, trips: 1, profit: 1 }, endSeen: true, licence: true, asia: EAST, day: 500, trips: 30, met: true, at: port, saga: { id: 'move', story: { stage: 'active', sold: 0, card: null, chosen: {}, id: 'paper' }, past: [] } });
	s.ships = ['caravel', 'fluyt'].map((type, i) => newShip(`s${i + 1}`, type));
	for (const p of openPorts(s)) note(s, p);
	return load(store(Object.assign(s, more)));
}
const loan = (due, late = false) => ({ sum: 500, fee: 50, raise: 40, day: 460, due, owed: 550, late });

test('the houses ashore are shut for whoever trades through Lin, the warehouse only while it is empty', () => {
	for (const who of ALL) {
		const s = at('nagasaki', who, {}), shut = who !== 'annika';
		for (const id of ['tavern', 'money', 'warehouse']) assert.equal(linShut(s, id), shut, `${who} ${id}`);
		for (const id of ['market', 'shipyard', 'governor']) assert.equal(linShut(s, id), false);
		assert.ok(['tavern', 'money', 'warehouse'].every(id => !linShut(at('macau', who, {}), id)));
		s.stores.nagasaki = { size: 1, goods: { tea: { n: 4, paid: 160 } } }; assert.equal(linShut(s, 'warehouse'), false);
		s.stores.nagasaki.goods = {}; assert.equal(linShut(s, 'warehouse'), shut);
	}
});

test('"Next" never goes to a moneylender in Nagasaki through Lin, and pays in time elsewhere', () => {
	for (const who of ALL) for (const coins of [800, 3000, 20000]) for (let left = -5; left <= 70; left++) for (const cargo of [{}, { copperware: { n: 40, paid: 1300 } }]) {
		const s = at('nagasaki', who, { coins, cargo, loan: loan(500 + left, left < 0) }), step = nextStep(s);
		if (who === 'annika') continue;
		assert.notEqual(step.go, 'money', `${who} ${coins} ${left}`);
		if (left >= voyageDays(s, 'macau') && step.go === 'map' && step.key !== 'next.loanAt') assert.ok(500 + left >= 500 + voyageDays(s, step.to), `${who} ${left}: ${step.to} is too late`);
		if (step.key === 'next.loanAt') assert.ok(step.to !== 'capetown' && voyageDays(s, step.to) <= left);
	}
	const s = at('nagasaki', 'ines', { coins: 900, cargo: { copperware: { n: 80, paid: 2600 } }, loan: loan(512) }), step = nextStep(s);
	if (step.go === 'map') { assert.equal(step.to, 'macau'); }
	assert.equal(nextStep(at('nagasaki', 'annika', { coins: 3000, loan: loan(503) })).go, 'money');
});

test('before the way to Nagasaki the loan is paid while there is somebody to take it', () => {
	const s = at('macau', 'ines', { coins: 6000, saga: { id: 'bellini', story: { stage: 'active', sold: 0, card: null, chosen: {}, id: 'world' }, past: [] }, cargo: { glass: { n: 12, paid: 1200 } }, loan: loan(522) });
	const step = nextStep(s); assert.equal(step.go, 'money', JSON.stringify(step));
});
