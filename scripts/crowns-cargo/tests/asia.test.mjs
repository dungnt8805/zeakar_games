// The groundwork of step 4: captains, their saves, and the third world. node --test scripts/crowns-cargo/tests/asia.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { ASIA, BAY, LIN, WATER } from '../../../public/playable/crowns-cargo/data/asia.js';
import { CAPTAINS, CAPTAIN_IDS } from '../../../public/playable/crowns-cargo/data/captains.js';
import { GOOD_IDS, PORT_IDS, PRICE } from '../../../public/playable/crowns-cargo/data/world.js';
import { createStorage, memory } from '../../../public/playable/crowns-cargo/core/storage.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { note, quote } from '../../../public/playable/crowns-cargo/sys/market.js';
import { dayCost, goodsOn, goals, openPorts, reach, stopFor, voyageDays, wagesFor } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { createSaves } from '../../../public/playable/crowns-cargo/sys/saves.js';
import { newShip } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { ahead, castOff, land } from '../../../public/playable/crowns-cargo/sys/voyage.js';

const far = (captain, seed = 7) => { const s = newGame(seed, captain); Object.assign(s, { quest: { ...s.quest, id: 'done', stage: 'done' }, licence: true, coins: 9000, day: 200, met: true, trips: 40 }); s.ships.push(newShip('s2', 'fluyt')); for (const p of openPorts(s)) if (!s.seen[p]) note(s, p); return s; };
const plain = x => JSON.parse(JSON.stringify(x));

test('four captains begin at home with three ports, and their voyages survive a save', () => {
	for (const id of CAPTAIN_IDS) {
		const s = newGame(11, id), c = CAPTAINS[id];
		assert.equal(s.at, c.home); assert.deepEqual([...openPorts(s)].sort(), [c.home, ...c.near].sort()); assert.equal(s.v, 3);
		assert.deepEqual(plain(load(store(s))), plain(s));
	}
	assert.equal(newGame(11).captain, undefined); assert.equal(newGame(11).v, 2);
	assert.equal(load(store({ ...newGame(1, 'marco'), captain: 'nobody' })), null);
});
test('an old voyage becomes that of Inês, and only once', () => {
	const box = createStorage((m => () => m)(memory())), saves = createSaves(box), old = { ...newGame(5), coins: 777 };
	box.write('save', store(old));
	assert.equal(saves.last(), 'ines'); assert.equal(saves.read('ines').coins, 777); assert.equal(saves.read('ines').captain, 'ines'); assert.equal(box.read('save'), null);
	assert.ok(saves.write(newGame(6, 'thomas'))); assert.equal(saves.last(), 'thomas'); assert.equal(saves.read('ines').coins, 777);
	box.write('save', store({ ...old, coins: 1 })); assert.equal(saves.read('ines').coins, 777); // never over a newer one
	saves.remove('thomas'); assert.equal(saves.read('thomas'), null); assert.equal(saves.last(), 'ines');
	box.write('save.marco', '{"v":3'); assert.equal(saves.broken('marco'), true); assert.equal(saves.broken('annika'), false);
	saves.remove('ines'); assert.equal(saves.last(), null);
});
test('a full or blocked storage loses nothing', () => {
	const map = memory(), box = createStorage(() => ({ ...map, setItem: () => { throw new Error('full'); } })); map.setItem('milaan.crownsCargo.save', store(newGame(5)));
	const saves = createSaves(box); saves.last(); assert.notEqual(box.read('save'), null);
});
test('Asia opens port by port, and nothing of it is seen before', () => {
	const s = far('thomas'), before = plain(s.seen);
	assert.ok(!goodsOn(s).includes('silk')); assert.ok(openPorts(s).every(p => ![BAY, ...ASIA].includes(p)));
	assert.deepEqual(act.openAsia(s, [BAY, 'goa']), [BAY, 'goa']); assert.deepEqual(act.openAsia(s, [BAY, 'goa']), []);
	assert.ok(goodsOn(s).includes('silk')); assert.ok(goals(s).includes('goa')); assert.ok(!goals(s).includes('macau')); assert.ok(!reach(s).includes('goa')); assert.equal(stopFor(s.at, 'goa'), BAY);
	for (const [p, x] of Object.entries(before)) if (p !== s.at) assert.equal(s.seen[p].pays.wine, x.pays.wine); // what we knew stays as old as it was
	assert.deepEqual(act.openAsia({ ...newGame(3, 'thomas') }), []); // not in the first chapter
	const back = load(store(s)); assert.deepEqual(back.asia, s.asia); assert.deepEqual(plain(back.seen), plain(s.seen)); assert.deepEqual(plain(load(store(back))), plain(back));
});
test('no way to Asia passes Table Bay without a call', () => {
	for (const a of PORT_IDS) for (const b of PORT_IDS) if (a !== b) { const s = stopFor(a, b); assert.ok(s === null || s === BAY); if (ASIA.includes(a) !== ASIA.includes(b) && ![a, b].includes(BAY)) assert.equal(s, BAY); }
});
test('nobody earns by buying and selling in the same port, Annika neither', () => {
	for (const id of CAPTAIN_IDS) for (let i = 0; i < 12; i++) { const s = far(id, i * 31 + 2); act.openAsia(s); for (const at of PORT_IDS) for (const g of GOOD_IDS) for (const n of [1, 5, 40]) { const t = { ...s, at, day: 200 + i * 13 }; assert.ok(quote(t, g, n, 'buy') >= quote(t, g, n, 'sell'), `${id} ${at} ${g} ${n}`); } }
});
test('Lin Shouyi keeps his share in Nagasaki, except from Annika', () => {
	const sale = id => { const s = far(id); act.openAsia(s); return quote({ ...s, at: LIN.port }, 'clocks', 3, 'sell'); };
	assert.ok(Math.abs(sale('thomas') / sale('annika') - (1 - LIN.share)) < 0.02); assert.equal(sale('thomas'), sale('marco'));
});
test('water from Table Bay makes one long voyage cheaper, and only one', () => {
	const s = far('thomas'); act.openAsia(s); s.at = BAY; note(s);
	assert.equal(act.buyWater(s, 'tobacco'), null);
	s.cargo = Object.fromEntries(Object.keys(WATER.price).map(g => [g, { n: 50, paid: 500 }]));
	while (act.waterPlan(s).rest) s.day++;
	const days = voyageDays(s, 'goa'), full = wagesFor(s, days); assert.equal(full, days * dayCost(s));
	assert.ok(act.buyWater(s, Object.keys(WATER.price)[0])); assert.ok(wagesFor(s, days) < full * 0.6); assert.equal(act.waterPlan(s), null);
	land(s, { ...castOff(s, 'goa'), meeting: null }); assert.equal(s.water, false);
});
test('Marco sees who waits, and nobody else does', () => {
	const m = far('marco'), t = far('thomas');
	for (const p of reach(m)) { const v = castOff(m, p).meeting; assert.deepEqual(ahead(m, p)?.enemies.map(e => e.nameKey), v?.enemies.map(e => e.nameKey)); }
	assert.equal(ahead(t, reach(t)[0]), undefined);
});
test('every port has a price for every good', () => { for (const p of PORT_IDS) for (const g of GOOD_IDS) assert.ok(PRICE[p][g] > 0, `${p} ${g}`); });
