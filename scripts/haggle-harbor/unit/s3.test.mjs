// Owned by QA. S3-1, S3-2 and trading-market section 7. Run: node --test scripts/haggle-harbor/unit/s3.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as M from '../lib/model.mjs';
import { act, data, dispatch, done, event, finished, near, needs, PORT_RULES, PRICES, randomState, refused, sys } from '../lib/rig.mjs';

const { cargo, market } = sys, PRICE = PRICES, TRADE = PORT_RULES;
const at = (portId, day, more = {}) => M.makeState({ quest: null, portId, day, ...more });

finished(3);
test('S3 table of goods equals ECONOMY_TABLES section 3', () => {
	for (const [id, g] of Object.entries(M.GOODS)) {
		const { catId, madeAt, ref, avg, bulk, depth, base, soldAt } = data.goods.GOODS[id];
		assert.deepEqual({ cat: catId, ref, bulk, depth, avg, base: { ...base }, soldAt: [...soldAt].sort(), madeAt }, { ...g, soldAt: [...g.soldAt].sort() }, id);
	}
	assert.equal(data.goods.START_COINS, 300); assert.equal(data.goods.BEST_CAP, 10_000_000);
});
test('S3 hold: slots, value, drop order, cost of goods taken out', needs(3, 'sys/ship', 'data/ships'), () => {
	const r = M.stream(31);
	for (let i = 0; i < 500; i++) {
		const s = randomState(r), hold = M.shipStats(s).hold;
		assert.equal(cargo.holdUsed(s), M.used(s)); assert.equal(cargo.sealedSlots(s), M.sealed(s)); assert.equal(cargo.holdFree(s), hold - M.used(s)); assert.equal(cargo.cargoValue(s), M.cargoRef(s));
		assert.deepEqual(cargo.dropOrder(s), M.dropOrder(s));
		for (const g of M.GOOD_IDS) assert.equal(cargo.owned(s, g), s.cargo[g]?.qty ?? 0);
		const g = M.GOOD_IDS[i % 10], want = 1 + Math.floor(r() * 30), fits = Math.min(want, Math.floor((hold - M.used(s)) / M.GOODS[g].bulk)), draft = structuredClone(s);
		assert.equal(cargo.addCargo(draft, g, want, 0), fits, 'addCargo returns what fits');
		assert.equal(draft.cargo[g]?.qty ?? 0, (s.cargo[g]?.qty ?? 0) + fits); assert.ok(M.used(draft) <= hold);
		if (!draft.cargo[g]) continue;
		const { qty, cost } = draft.cargo[g], out = 1 + Math.floor(r() * qty), expected = M.costOut({ qty, cost }, out);
		assert.equal(cargo.removeCargo(draft, g, out), expected);
		assert.deepEqual(draft.cargo[g], out === qty ? undefined : { qty: qty - out, cost: cost - expected }, 'no entry is left at 0');
	}
});
test('S3-1 the six price vectors', needs(3, ...PRICE), () => {
	const vectors = M.economy('**Vector kiểm chứng giá**');
	assert.equal(vectors.length, 6);
	for (const v of vectors) {
		const s = at(v[1], M.num(v[3]), { seed: M.num(v[0]) }), label = v.slice(0, 4).join(' ');
		near(market.midPrice(s, v[1], v[2]), M.num(v[6]), 1e-4, label);
		assert.deepEqual([market.askPrice(s, v[1], v[2]), market.bidPrice(s, v[1], v[2])], [M.num(v[7]), M.num(v[8])], label);
	}
});
test('S3-1 the factor of the Great Fair: every port, good and day of a year of winds', needs(3, ...PRICE), () => { for (const p of M.PORTS) for (const g of M.GOOD_IDS) for (let day = 1; day <= 56; day++) assert.equal(market.fairFactor(p, g, day), M.fairFactor(p, g, day), `${p} ${g} ${day}`); });
test('S3-1 the worked example: 18 fish sauce, 282 paid, 359 earned', needs(3, ...TRADE), () => {
	let s = M.makeState(), r;
	assert.deepEqual(market.maxBuy(s, 'fish_sauce', false), { n: 18, blocked: null });
	assert.deepEqual(market.quoteBuy(s, 'fish_sauce', 18), { total: 282, first: 15, last: 16 });
	r = done(s, 'market.buy', { goodId: 'fish_sauce', qty: 18, credit: false }); s = structuredClone(r.state);
	assert.equal(s.coins, 18); near(s.pressure.lantern_wharf.fish_sauce.p, 18 / 540, 1e-12);
	Object.assign(s, { day: 4, portId: 'lotus_float', coins: 6, visitTrade: 0 });
	near(market.pressureAt(s, 'lantern_wharf', 'fish_sauce'), 0.02596, 5e-6, 'recovery');
	const q = market.quoteSell(s, 'fish_sauce', 18);
	assert.deepEqual([q.total, q.first, q.costBasis, q.profit], [359, 20, 282, 77]);
	assert.equal(done(s, 'market.sell', { goodId: 'fish_sauce', qty: 18 }).state.coins, 365);
});
test('S3-1 prices, quotes and limits on 1,500 random states', needs(3, ...TRADE), () => {
	const r = M.stream(32);
	for (let i = 0; i < 1500; i++) {
		const s = randomState(r), g = M.GOOD_IDS[i % 10], port = M.PORTS[i % 5], day = s.day + (i % 4), label = `state ${i} ${port} ${g}`;
		near(market.pressureAt(s, port, g, day), M.pressure(s, port, g, day), 1e-12, label);
		near(market.midPrice(s, port, g, day), M.mid(s, port, g, day), 1e-9, label);
		assert.equal(market.askPrice(s, port, g, day), M.ask(s, port, g, day), label); assert.equal(market.bidPrice(s, port, g, day), M.bid(s, port, g, day), label);
		for (const p of M.PORTS) assert.equal(market.isSold(s, p, g), M.isSold(s, p, g), label);
		const ratio = M.mid(s, port, g) / M.GOODS[g].avg;
		assert.equal(market.priceLevel(s, port, g), ratio < 0.85 ? 'cheap' : ratio > 1.15 ? 'dear' : 'fair', label);
		assert.equal(market.netWorth(s), M.netWorth(s), label);
		assert.deepEqual([...market.marketGoods(s)].sort(), M.GOOD_IDS.filter(id => M.isSold(s, s.portId, id) || s.cargo[id]).sort(), label);
		if (M.isSold(s, s.portId, g)) {
			const n = M.maxBuyCash(s, g), got = market.maxBuy(s, g, false);
			assert.equal(got.n, n, label); assert.equal(got.blocked === null, n > 0, label);
			const { total, first, last } = M.trade(s, g, n + 1, 'buy'); assert.deepEqual(market.quoteBuy(s, g, n + 1), { total, first, last }, label);
		} else assert.equal(market.maxBuy(s, g, false).n, 0);
		if (s.cargo[g]) { const n = s.cargo[g].qty, { total, first, last } = M.trade(s, g, n, 'sell'); assert.deepEqual(market.quoteSell(s, g, n), { total, first, last, costBasis: s.cargo[g].cost, profit: total - s.cargo[g].cost }, label); }
	}
});
test('S3-1 the number on the button is the amount moved; n at once equals n times one', needs(3, ...TRADE), () => {
	const r = M.stream(33);
	for (let i = 0; i < 400; i++) {
		const s = randomState(r, { quest: null, coins: 5000 }), sold = M.GOOD_IDS.filter(g => M.isSold(s, s.portId, g)), g = sold[i % sold.length], max = market.maxBuy(s, g, false).n;
		if (max > 0) {
			const n = 1 + Math.floor(r() * max), q = market.quoteBuy(s, g, n), once = done(s, 'market.buy', { goodId: g, qty: n, credit: false }), e = event(once, 'goodsBought');
			assert.equal(s.coins - once.state.coins, q.total); assert.equal(once.state.visitTrade, s.visitTrade + q.total);
			assert.deepEqual([e.qty, e.cost, e.credit, e.coinBefore, e.coinAfter, e.holdUsed, e.hold], [n, q.total, false, s.coins, once.state.coins, M.used(once.state), M.shipStats(s).hold]);
			let one = s; for (let k = 0; k < n; k++) one = done(one, 'market.buy', { goodId: g, qty: 1, credit: false }).state;
			assert.equal(one.coins, once.state.coins); near(one.pressure[s.portId][g].p, once.state.pressure[s.portId][g].p, 1e-12);
		}
		const own = Object.keys(s.cargo)[0]; if (!own) continue;
		const n = 1 + Math.floor(r() * s.cargo[own].qty), q = market.quoteSell(s, own, n), sale = done(s, 'market.sell', { goodId: own, qty: n }), e = event(sale, 'goodsSold');
		assert.equal(sale.state.coins - s.coins, q.total); assert.deepEqual([e.revenue, e.costBasis, e.profit], [q.total, M.costOut(s.cargo[own], n), q.total - M.costOut(s.cargo[own], n)]);
	}
});
test('S3 what the market refuses, and why', needs(3, ...TRADE), () => {
	const s = at('lantern_wharf', 1, { coins: 300, cargo: { pearls: { qty: 2, cost: 100 } } });
	for (const qty of [0, -1, 1.5, NaN, '3', null, Infinity]) { refused(s, 'market.buy', { goodId: 'fish_sauce', qty, credit: false }, 'invalid'); refused(s, 'market.sell', { goodId: 'pearls', qty }, 'invalid'); }
	for (const goodId of ['gold', '__proto__', null]) { refused(s, 'market.buy', { goodId, qty: 1, credit: false }, 'invalid'); refused(s, 'market.sell', { goodId, qty: 1 }, 'invalid'); }
	refused(s, 'market.buy', { goodId: 'pearls', qty: 1, credit: false }, 'notSold');
	refused(s, 'market.sell', { goodId: 'pearls', qty: 3 }); refused(s, 'market.sell', { goodId: 'fish_sauce', qty: 1 });
	refused(s, 'market.buy', { goodId: 'fish_sauce', qty: 21, credit: false }, 'holdFull');
	refused({ ...s, coins: 15 }, 'market.buy', { goodId: 'fish_sauce', qty: 1, credit: false }, 'needCoins', { n: 15 + M.reserve(s) - 15 });
	assert.deepEqual(market.maxBuy({ ...s, coins: 0 }, 'fish_sauce', false), { n: 0, blocked: { reason: 'needCoins', data: { n: 15 + M.reserve(s) } } });
	const sealed = at('lotus_float', 13, { contracts: [{ ...M.board(at('lotus_float', 13))[0], due: 40 }] });
	refused(sealed, 'market.sell', { goodId: sealed.contracts[0].goodId, qty: 1 });
	// Goods of a closed port are sold nowhere, but can be sold back by the player.
	const early = M.makeState({ cargo: { agarwood: { qty: 1, cost: 0 } } });
	for (const p of M.PORTS) for (const g of ['agarwood', 'white_pepper', 'blue_ceramics', 'cinnamon_bark']) assert.equal(market.isSold(early, p, g), false, `${g} ${p}`);
	done(early, 'market.sell', { goodId: 'agarwood', qty: 1 });
});
test('S3 buying on credit: no coins move, the debt grows, the limit holds', needs(3, ...TRADE), () => {
	const s = at('lantern_wharf', 1, { trust: 20, coins: 0, shipId: 'whale_barge', hull: 100 }), { n } = market.maxBuy(s, 'fish_sauce', true), cost = k => M.trade(s, 'fish_sauce', k, 'buy').total;
	assert.ok(M.ceilE(cost(n) * 1.05) <= 200 && M.ceilE(cost(n + 1) * 1.05) > 200, `maxBuy on credit gives ${n}`);
	const a = done(s, 'market.buy', { goodId: 'fish_sauce', qty: 5, credit: true }).state, b = done(a, 'market.buy', { goodId: 'fish_sauce', qty: n - 5, credit: true }).state;
	assert.equal(b.coins, 0); assert.equal(b.visitTrade, cost(n));
	assert.deepEqual(b.debts.lantern_wharf, { principal: cost(n), amount: M.ceilE(cost(n) * 1.05), due: 15, latePenalties: 0, day: 1 });
	assert.equal(b.cargo.fish_sauce.cost, cost(n), 'the fee is not part of the cost of the goods');
	refused(b, 'market.buy', { goodId: 'fish_sauce', qty: 1, credit: true });
	refused(at('lantern_wharf', 1, { trust: 0 }), 'market.buy', { goodId: 'fish_sauce', qty: 1, credit: true });
	refused({ ...a, day: 3 }, 'market.buy', { goodId: 'fish_sauce', qty: 1, credit: true }, 'creditBlocked');
});
test('S3-2 10,000 random trade sequences: whole coins, hold within limits, no profit on the spot', needs(3, ...TRADE), () => {
	const r = M.stream(34), bare = M.makeState({ quest: null });
	for (let i = 0; i < 10_000; i++) {
		let s = { ...bare, seed: i, day: 1 + Math.floor(r() * 56), portId: M.PORTS[i % 5], coins: Math.floor(r() * 3000), trust: { ...bare.trust, [M.PORTS[i % 5]]: [0, 20, 50, 100][i % 4] } };
		s.takenOffers = { board: Math.floor((s.day - 1) / 6), ids: [] };
		const start = s.coins, sold = M.GOOD_IDS.filter(g => M.isSold(s, s.portId, g)); let trades = 0;
		for (let k = 0; k < 6; k++) {
			const own = Object.keys(s.cargo), sell = own.length && r() < 0.5, goodId = sell ? own[Math.floor(r() * own.length)] : sold[Math.floor(r() * sold.length)], limit = sell ? s.cargo[goodId].qty : market.maxBuy(s, goodId, false).n;
			if (!limit) continue;
			const qty = 1 + Math.floor(r() * limit), res = i % 50 ? act0(s, sell, goodId, qty) : act(s, sell ? 'market.sell' : 'market.buy', sell ? { goodId, qty } : { goodId, qty, credit: false });
			assert.ok(res.ok, `${i}: ${res.reason}`); s = res.state; trades++;
			assert.ok(Number.isSafeInteger(s.coins) && s.coins >= 0 && M.used(s) <= M.shipStats(s).hold, `sequence ${i}`);
		}
		// Trust may rise during a visit, for example when a quest is reported: the spread must still win.
		if (i % 3 === 0) s = { ...s, trust: { ...s.trust, [s.portId]: 120 } };
		for (const goodId of Object.keys(s.cargo)) s = act0(s, true, goodId, s.cargo[goodId].qty).state;
		assert.ok(trades ? s.coins < start : s.coins === start, `sequence ${i}: ${start} became ${s.coins}`);
	}
});
test('S3 after the largest cash purchase every neighbour can still be reached', needs(3, ...TRADE), () => {
	const r = M.stream(35);
	for (let i = 0; i < 400; i++) {
		const s = randomState(r, { quest: null }), g = M.GOOD_IDS.filter(id => M.isSold(s, s.portId, id))[i % 4], { n } = market.maxBuy(s, g, false);
		if (n) assert.ok(done(s, 'market.buy', { goodId: g, qty: n, credit: false }).state.coins >= M.reserve(s));
	}
});
test('S3 first trip: 3 to 18 fish sauce always earn after the fee', needs(3, ...TRADE), () => {
	for (let seed = 0; seed < 200; seed++) for (const n of [3, 4, 9, 18]) {
		const s = M.makeState({ seed }), cost = market.quoteBuy(s, 'fish_sauce', n).total, there = { ...s, day: 4, portId: 'lotus_float', cargo: { fish_sauce: { qty: n, cost } } };
		assert.ok(market.quoteSell(there, 'fish_sauce', n).profit - 12 >= 3, `seed ${seed}, ${n} units`);
	}
});

const act0 = (s, sell, goodId, qty) => dispatch(s, sell ? { type: 'market.sell', goodId, qty } : { type: 'market.buy', goodId, qty, credit: false });
