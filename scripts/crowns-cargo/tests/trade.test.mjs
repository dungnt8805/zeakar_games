// Rules of trade, ship, voyage, tasks and saves. node --test scripts/crowns-cargo/tests/trade.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { goodsOn } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { GOOD_IDS, PORT_IDS, WORK } from '../../../public/playable/crowns-cargo/data/world.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { buy, canBuy, eventIn, forecast, note, owned, paidEach, priceAt, quote, sell, used } from '../../../public/playable/crowns-cargo/sys/market.js';
import { accept, bestCargo, bestFor, business, claim, countSale, huntReady, mayWork, mostOf, nextStep, purchase, work } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { flag, hold, hullMax, repair, repairPlan, upgrade } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { odds, playBattle } from '../../../public/playable/crowns-cargo/sys/odds.js';
import { battleSetup, castOff, choices, decide, flee, harbour, land, meet, pay, plan, settle } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { createStorage, memory } from '../../../public/playable/crowns-cargo/core/storage.js';
import { career, lead, loaded, messed } from './sim.mjs';
import words from './words.mjs';

const GAME = new URL('../../../public/playable/crowns-cargo/', import.meta.url), ACTIVE = (id, more) => ({ id, stage: 'active', sold: 0, tries: 0, alone: false, stopped: false, ...more }), seeds = Array.from({ length: 60 }, (_, i) => i * 101 + 3);

test('buying and selling at once loses a little, for every good, port and amount', () => {
	for (const seed of seeds) for (const at of PORT_IDS) for (const good of GOOD_IDS) for (const n of [1, 4]) {
		const s = { ...newGame(seed), at, coins: 5000, day: seed % 40 }, done = buy(s, good, n, 99), back = sell(s, good, n);
		assert.ok(back.got < done.cost, `${good} in ${at}`);
		assert.ok(back.got >= done.cost * 0.7 - n, `${good} in ${at}: loses too much`);
	}
});
test('the price does not depend on how a trade is split', () => {
	const a = newGame(5), b = newGame(5);
	buy(a, 'wine', 12, 40); for (let i = 0; i < 12; i++) buy(b, 'wine', 1, 40);
	assert.equal(a.coins, b.coins);
	assert.equal(quote(a, 'wine', 12, 'sell'), Array.from({ length: 12 }, () => sell(b, 'wine', 1).got).reduce((x, y) => x + y, 0));
});
test('trading moves the price against us, and it comes back with time', () => {
	const s = { ...newGame(5), coins: 9999 }, before = priceAt(s, 'lisbon', 'wine');
	buy(s, 'wine', 30, 40);
	const after = priceAt(s, 'lisbon', 'wine');
	assert.ok(after > before * 1.2);
	const fresh = newGame(5);
	assert.equal(priceAt(s, 'lisbon', 'wine', 'buy', 90), priceAt(fresh, 'lisbon', 'wine', 'buy', 90));
});
test('an offer that is shown can be bought, and never more than coins or hold allow', () => {
	const s = newGame(9), o = canBuy(s, 'cloth', 99, 40), bought = buy(s, 'cloth', o.n, 40);
	assert.equal(bought.cost, o.cost); assert.ok(s.coins >= 0);
	assert.equal(buy(s, 'clocks', 5, 40), null);
	const full = { ...newGame(9), coins: 9999 };
	buy(full, 'salt', 40, 40);
	assert.equal(canBuy(full, 'wine', 5, 40).stop, 'room');
});
test('prices, events and voyages are the same for the same seed', () => {
	const a = newGame(77), b = newGame(77);
	assert.deepEqual(a, b);
	a.met = b.met = true;
	assert.deepEqual(castOff(a, 'london'), castOff(b, 'london'));
	assert.deepEqual(eventIn(77, 'london', 1), eventIn(77, 'london', 1));
});
test('"Most" and the captain\'s advice never lead to an expected loss', () => {
	for (const seed of seeds) for (const at of PORT_IDS) for (const coins of [90, 400, 2500]) {
		const s = { ...newGame(seed), at, coins };
		note(s);
		for (const good of GOOD_IDS) { const w = bestFor(s, good); if (w) assert.ok(w.gain > 0 && w.cost <= coins && w.n <= hold(s)); }
		const tip = bestCargo(s, PORT_IDS.filter(p => p !== at));
		if (!tip) continue;
		buy(s, tip.good, tip.n, hold(s));
		assert.ok(plan(s, tip.port).lines[0].get > tip.cost);
	}
});
test('the first voyage with wine to London always pays, and is safe', () => {
	for (const seed of seeds) {
		const s = newGame(seed), w = bestFor(s, 'wine');
		assert.ok(w.n >= 10, 'ten wine can be bought');
		buy(s, 'wine', w.n, hold(s));
		const v = castOff(s, 'london');
		assert.equal(v.meeting, null);
		land(s, v);
		const sale = sell(s, 'wine', owned(s, 'wine'));
		assert.ok(sale.profit > sale.paid * 0.15, `seed ${seed}: ${sale.profit} on ${sale.paid}`);
		countSale(s, 'wine', sale);
		assert.equal(business(s), 'report');
	}
});
test('a sale at a loss does not count for the task', () => {
	const s = { ...newGame(1), at: 'london', cargo: { wine: { n: 12, paid: 900 } } };
	countSale(s, 'wine', sell(s, 'wine', 12));
	assert.equal(s.quest.sold, 0); assert.equal(s.quest.stage, 'active');
});
test('the letter brings one certain meeting; Flee and Pay work; the letter arrives', () => {
	const s = { ...newGame(3), at: 'london', quest: { id: 'letters', stage: 'offer', sold: 0, tries: 0 } };
	assert.equal(plan(s, 'seville').risk, 0);
	assert.ok(accept(s));
	assert.equal(plan(s, 'seville').risk, 1);
	const v = castOff(s, 'seville');
	assert.equal(v.meeting.kind, 'first'); assert.equal(v.meeting.enemies.length, 1);
	assert.equal(flee(s, { ...v.meeting, roll: 0.99 }), false); assert.equal(s.met, false);
	const coins = s.coins;
	assert.ok(pay(s, v.meeting)); assert.equal(s.coins, coins - v.meeting.pay);
	assert.equal(pay({ coins: 1 }, v.meeting), false);
	land(s, v);
	assert.equal(business(s), 'report');
	assert.equal(claim(s).id, 'letters'); assert.equal(business(s), 'offer'); accept(s);
	assert.ok(choices(s).includes('cape'));
});
test('a lost battle keeps the coins, half of the cargo and a ship that floats', () => {
	const s = { ...newGame(4), met: true, cargo: { wine: { n: 11, paid: 154 } } }, v = { from: 'lisbon', to: 'london', days: 9, hunt: false, meeting: { at: 0.4, seed: 1, enemies: [] } };
	const card = settle(s, v, { outcome: 'lost', hull: 0, sails: 12, sunk: [], boarded: [] });
	assert.equal(s.coins, 400); assert.equal(owned(s, 'wine'), 6); assert.equal(flag(s).hull, 40); assert.equal(card.port, 'lisbon');
	const l = land(s, v, card.port);
	assert.equal(s.at, 'lisbon'); assert.ok(l.days >= 1 && s.coins === 400 - l.cost);
});
test('a prize never overfills the hold', () => {
	const s = { ...newGame(4), cargo: { salt: { n: 39, paid: 390 } } }, enemies = [{ id: 'a', level: 1 }, { id: 'b', level: 1 }];
	const card = settle(s, { from: 'lisbon', to: 'london', days: 9, meeting: { at: 0.5, seed: 8, enemies } }, { outcome: 'won', hull: 50, sails: 50, sunk: [], boarded: ['a', 'b'] });
	assert.equal(used(s), 40); assert.ok(card.left > 0); assert.ok(card.coins > 0);
});
test('the Magpie can be tried again; her consort is gone only when she was really taken; a win opens the last report', () => {
	const s = { ...newGame(4), at: 'seville', met: true, quest: { id: 'magpie', stage: 'active', sold: 0, tries: 0 } };
	const first = castOff(s, 'cape');
	assert.equal(first.meeting.enemies.length, 2); assert.equal(first.meeting.pay, null);
	land(s, first, settle(s, first, { outcome: 'lost', hull: 0, sails: 0, sunk: [], boarded: [] }).port);
	assert.equal(s.at, 'seville');
	settle(s, castOff(s, 'cape'), { outcome: 'retreated', hull: 90, sails: 90, sunk: [], boarded: [] }); // sailing up and turning tail harms nobody
	assert.deepEqual(castOff(s, 'cape').meeting.enemies.map(({ might, ...e }) => e), first.meeting.enemies); // both are there again, only weaker
	settle(s, castOff(s, 'cape'), { outcome: 'lost', hull: 0, sails: 90, sunk: ['escort'], boarded: [] });
	const next = castOff(s, 'cape');
	assert.deepEqual(next.meeting.enemies.map(e => e.id), ['magpie']);
	settle(s, next, { outcome: 'won', hull: 30, sails: 60, sunk: ['magpie'], boarded: [] }); land(s, next);
	assert.equal(business(s), 'report');
	claim(s);
	assert.equal(s.quest.id, 'done'); assert.ok(s.ended); assert.equal(business(s), null);
	assert.ok(nextStep(s).key);
});
test('repair and upgrades cost what they say; a thin purse mends a part', () => {
	const s = newGame(2);
	flag(s).hull = 40; s.coins = 30;
	const p = repairPlan(s); repair(s);
	assert.equal(s.coins, 30 - p.cost); assert.equal(flag(s).hull, 40 + p.hull); assert.ok(p.full > p.cost);
	assert.equal(upgrade(s, 'hull'), null);
	s.coins = 5000; upgrade(s, 'hull'); upgrade(s, 'hull');
	assert.equal(hullMax(flag(s)), 160); assert.equal(upgrade(s, 'hull'), null);
});
test('a captain without money finds work, and only then', () => {
	const s = { ...newGame(2), coins: 3 };
	assert.ok(mayWork(s)); assert.equal(nextStep(s).key, 'next.work');
	work(s);
	assert.equal(s.coins, WORK.purse); assert.equal(mayWork(s), false); assert.equal(work(s), null);
	assert.equal(mayWork({ ...newGame(2), coins: 0, cargo: { clocks: { n: 2, paid: 200 } } }), false);
});
test('a save comes back the same; a broken one gives null and never throws', () => {
	const s = newGame(6); buy(s, 'wine', 5, 40);
	assert.deepEqual(load(store(s)), s);
	for (const bad of [null, '', '{', '[]', '5', '{"v":1}', '{"v":99}', store(s).slice(0, 80), store({ ...s, at: 'atlantis' }), store({ ...s, quest: null })]) assert.equal(load(bad), null);
	const odd = load(store({ ...s, coins: -5, cargo: { wine: { n: 'x' }, gold: { n: 9 } }, push: 7, seen: null, news: 'no', ships: null }));
	assert.equal(odd.coins, 0); assert.deepEqual(odd.cargo, {}); assert.ok(nextStep(odd).key); assert.ok(plan(odd, 'london')); assert.ok(battleSetup(odd, castOff({ ...odd, met: false, quest: { id: 'letters', stage: 'active', sold: 0, tries: 0 } }, 'london').meeting));
});
test('storage that is blocked never throws', () => {
	const none = createStorage(() => { throw new Error('blocked'); });
	assert.equal(none.read('save'), null); assert.equal(none.write('save', 'x'), false); assert.equal(none.remove('save'), false);
	const box = memory(), ok = createStorage(() => box);
	ok.write('save', 'x'); assert.equal(box.getItem('milaan.crownsCargo.save'), 'x');
});
test('the forecast looks at news and at our own trades', () => {
	const s = newGame(6), plain = forecast(s, 'london', 'wine', 10, 9);
	s.news = [{ id: 'x', port: 'london', good: 'wine', up: true, start: 0, end: 30 }];
	assert.ok(forecast(s, 'london', 'wine', 10, 9) > plain * 1.35);
	s.news = []; s.push = { london: { wine: { units: -30, day: 0 } } };
	assert.ok(forecast(s, 'london', 'wine', 10, 9) < plain);
	assert.equal(paidEach(s, 'wine'), 0);
});
test('the rules use no clock, no chance of their own and no page; every fixed text exists', () => {
	for (const dir of ['sys/', 'data/', 'core/']) for (const f of readdirSync(new URL(dir, GAME))) {
		const code = readFileSync(new URL(dir + f, GAME), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
		if (dir !== 'core/') assert.doesNotMatch(code, /Math\.random|Date\.now|new Date|document\.|window\.|localStorage/, dir + f);
	}
	for (const f of readdirSync(new URL('screens/', GAME))) {
		if (f === 'battle.js') continue;
		const code = readFileSync(new URL(`screens/${f}`, GAME), 'utf8');
		for (const [, key] of code.matchAll(/\bt\('([\w.]+)'/g)) assert.ok(Object.hasOwn(words, key), `${f}: ${key}`);
		assert.doesNotMatch(code, /https?:\/\/(?!www\.w3)/, f);
	}
	const step = readFileSync(new URL('sys/quests.js', GAME), 'utf8');
	for (const [, key] of step.matchAll(/'(next\.\w+)'/g)) assert.ok(Object.hasOwn(words, key), key);
});

test('the Magpie counts only when she is taken, and a ship that fled leaves no prize', () => {
	const fresh = () => ({ ...newGame(4), at: 'seville', met: true, quest: { id: 'magpie', stage: 'active', sold: 0, tries: 0 } });
	for (let tries = 0; tries < 6; tries++) assert.equal(castOff({ ...fresh(), quest: { ...fresh().quest, tries } }, 'cape').meeting.enemies[0].level, 3); // level 3 never flees
	const a = fresh(), card = settle(a, castOff(a, 'cape'), { outcome: 'won', hull: 60, sails: 60, sunk: ['escort'], boarded: [], escaped: ['magpie'] });
	assert.equal(card.book, false); assert.equal(a.quest.stage, 'active'); assert.equal(a.quest.tries, 1);
	const b = fresh(); settle(b, castOff(b, 'cape'), { outcome: 'won', hull: 60, sails: 60, sunk: [], boarded: ['magpie'], escaped: ['escort'] });
	assert.equal(b.quest.stage, 'report');
	const c = fresh(), before = c.coins, none = settle(c, { from: 'lisbon', to: 'london', days: 9, meeting: { at: 0.5, seed: 8, enemies: [{ id: 'a', level: 2 }] } }, { outcome: 'won', hull: 60, sails: 60, sunk: [], boarded: [], escaped: ['a'] });
	assert.equal(c.coins, before); assert.deepEqual([none.coins, none.cargo.length, none.away], [0, 0, 1]);
});
test('the certain first meeting finds a whole ship, and even a captain who only watches wins it', () => {
	for (let seed = 1; seed <= 60; seed++) {
		const s = { ...newGame(seed), at: 'london', quest: { id: 'letters', stage: 'active', sold: 0, tries: 0 } }, m = castOff(s, 'seville').meeting, setup = battleSetup(s, m);
		assert.equal(m.kind, 'first'); assert.deepEqual(m.enemies.map(e => e.level), [1]); assert.equal(setup.fleet[0].hull, setup.fleet[0].hullMax);
		assert.equal(playBattle(setup, 'idle').outcome, 'won');
	}
	const hurt = { ...newGame(1), at: 'london', met: true, quest: { id: 'letters', stage: 'active', sold: 0, tries: 0 } }; flag(hurt).hull = 55;
	assert.equal(nextStep(hurt).key, 'next.repair');
});

test('the advice leads to the end card from a hold full of any good, after random acts, and in small steps', () => {
	for (let i = 0; i < 12; i++) {
		for (const good of goodsOn(newGame(1))) assert.equal(lead(i * 7 + 1, loaded(good)), null, good);
		assert.equal(lead(i * 7 + 1, messed), null);
		assert.equal(lead(i * 7 + 1, loaded('salt'), [1, 5, 10][i % 3]), null);
	}
	assert.equal(lead(1345, messed, 1), null); // once bought and sold one salt for ever
	const salt = newGame(1); loaded('salt')(salt); land(salt, castOff(salt, 'london'));
	assert.deepEqual([nextStep(salt).go, nextStep(salt).good], ['market', 'salt']);
});
test('the advice that names a port for a cargo also sails there, and "Most" buys for that port', () => {
	let seen = 0;
	for (const seed of seeds) for (const size of ['most', 5]) {
		const s = { ...newGame(seed), at: PORT_IDS[seed % 3], day: seed % 50, coins: 900, met: true, trips: 9, quest: ACTIVE('done', { stage: 'done' }) };
		let port = null;
		for (let i = 0; i < 200; i++) {
			const step = nextStep(s);
			if (step.go === 'map') { if (port) { seen++; assert.equal(step.to, port, `seed ${seed}`); } break; }
			if (step.key !== 'next.buy') { sell(s, step.good, owned(s, step.good)); continue; }
			if (port) assert.equal(step.to, port);
			port = step.to; assert.equal(mostOf(s, step.good, step).port, port);
			purchase(s, step.good, size === 'most' ? mostOf(s, step.good, step).n : canBuy(s, step.good, size, hold(s)).n);
		}
	}
	assert.ok(seen > 60);
});
test('money we have is not called missing, and the advice never hunts at poor odds', () => {
	const s = { ...newGame(5), day: 40, met: true, coins: 505, quest: ACTIVE('magpie') }, aim = nextStep(s).aim;
	assert.equal(aim.short, aim.coins + aim.keep - 505); assert.ok(aim.short > 0);
	for (let i = 0; i < 80; i++) {
		const s = career('careless', i * 11 + 2, { style: i % 2 ? 'idle' : 'sink', trips: 6 + i % 20 }), step = nextStep(s);
		if (step.key === 'next.hunt') assert.ok(odds(battleSetup(s, castOff(s, 'cape').meeting)) >= 0.4, `seed ${s.seed}`);
		if (step.aim && s.quest.id === 'magpie') assert.ok(step.aim.short > 0 && !huntReady(s));
	}
});
test('the same ship sees the same odds in every voyage', () => {
	const seen = new Set(seeds.map(seed => { const s = { ...newGame(seed), at: 'seville', met: true, fought: true, quest: ACTIVE('magpie') }; return odds(battleSetup(s, castOff(s, 'cape').meeting)); }));
	assert.equal(seen.size, 1);
});
test('a reload can undo no decision at sea', () => {
	const again = s => { const back = load(store(s)); assert.deepEqual(back, s); return back; };
	const start = () => { const s = { ...newGame(3), at: 'london', cargo: { cloth: { n: 8, paid: 320 } }, quest: ACTIVE('letters') }, v = castOff(s, 'seville'); meet(s, v); return s; };
	let s = again(start());
	assert.equal(s.sea.stage, 'meet'); assert.equal(decide(s, 'end', {}), false);
	s.sea.meeting.roll = 0.99; assert.ok(decide(s, 'flee')); s = again(s); // caught: no second try, no way to pay
	assert.equal(s.sea.stage, 'caught'); assert.equal(decide(s, 'flee'), false); assert.equal(decide(s, 'pay'), false);
	assert.ok(decide(s, 'fight')); s = again(s);
	assert.equal(s.sea.stage, 'battle'); assert.deepEqual(battleSetup(s, s.sea.meeting), battleSetup(again(s), s.sea.meeting)); // the same battle starts again
	assert.ok(decide(s, 'end', { outcome: 'lost', hull: 0, sails: 10, sunk: [], boarded: [] })); s = again(s);
	assert.equal(decide(s, 'fight'), false); assert.equal(owned(s, 'cloth'), 4); assert.equal(flag(s).hull, 40);
	harbour(s); assert.equal(s.at, 'seville'); assert.equal(s.sea, null); assert.equal(again(s).trips, 1);
	const paid = start(), coins = paid.coins; decide(paid, 'pay');
	const back = again(paid); assert.equal(back.coins, coins - back.sea.meeting.pay); assert.equal(decide(back, 'pay'), false);
	for (const bad of [{}, 5, { ...back.sea, to: 'cape' }, { ...back.sea, from: 'lisbon' }, { ...back.sea, meeting: null }, { ...back.sea, stage: 'x' }, { ...back.sea, card: { outcome: 'won' } }]) assert.equal(load(store({ ...back, sea: bad })).sea, null);
});
test('pirates come after some voyages even when nobody takes the letter, and the letter still brings its own', () => {
	const s = { ...newGame(9), at: 'london', quest: ACTIVE('letters', { stage: 'offer' }) };
	assert.equal(plan(s, 'seville').risk, 0);
	s.trips = 5; assert.ok(plan(s, 'seville').risk > 0.2);
	let m = null;
	for (let i = 5; !m && i < 60; i++) { s.trips = i; m = castOff(s, 'seville').meeting; }
	assert.equal(m.kind, 'pirate'); assert.equal(m.enemies[0].level, 1); pay(s, m);
	assert.ok(accept(s)); assert.equal(plan(s, 'lisbon').risk, 1); assert.equal(castOff(s, 'lisbon').meeting.kind, 'first');
	flag(s).hull = 75; assert.equal(nextStep(s).key, 'next.repair');
});
test('a damaged end record or odd figures in a save become numbers', () => {
	for (const ended of [{}, true, null, { day: 'x' }]) {
		const s = load(store({ ...newGame(2), day: 33, trips: 'x', quest: ACTIVE('done', { stage: 'done' }), ended }));
		assert.ok(Object.values(s.ended).every(Number.isFinite)); assert.equal(s.trips, 0);
	}
	assert.equal(load(store({ ...newGame(2), quest: ACTIVE('magpie', { tries: 'x' }) })).quest.tries, 0);
});
test('cargo that this port should take is sold before anything is bought', () => {
	let seen = 0;
	for (const seed of seeds) {
		// Loaded for Lisbon in London by our own advice, sailed there: the first word must be Sell.
		const s = { ...newGame(seed), at: 'london', day: 20 + seed % 30, coins: 900, met: true, trips: 2, quest: ACTIVE('magpie') };
		const n = canBuy(s, 'cloth', 20, hold(s)).n, paid = buy(s, 'cloth', n, hold(s)).cost;
		land(s, castOff(s, 'lisbon'));
		if (quote(s, 'cloth', n, 'sell') < paid * 1.05) continue;
		seen++; assert.equal(nextStep(s).key, 'next.sell', `seed ${seed}`);
	}
	assert.ok(seen > 20);
});
test('a larger hold is advised when the purse can also fill it', () => {
	const s = { ...newGame(5), at: 'lisbon', day: 30, coins: 1200, met: true, trips: 6, licence: true, quest: ACTIVE('done', { stage: 'done' }) }, step = nextStep(s);
	assert.deepEqual([step.key, step.vars.kind], ['next.upgrade', 'hold']);
	s.coins = 420; assert.notEqual(nextStep(s).key, 'next.upgrade');
});
