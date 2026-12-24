// Owned by QA. S6-1, S6-2: trust-contracts, port-services section 5. Run: node --test scripts/haggle-harbor/unit/s6.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as M from '../lib/model.mjs';
import { dispatch, act, data, done, event, finished, needs, omit, PORT_RULES, randomState, refused, run, sys } from '../lib/rig.mjs';

const { contracts, rumors, trust } = sys, ALL = needs(6, ...PORT_RULES);
const at = (portId, day, more = {}) => M.makeState({ quest: null, portId, day, ...more });
const facts = o => omit(o, 'blocked', 'tight', 'arrives', ...(o.sealed ? [] : ['slots']));
const strip = o => { assert.ok(o.blocked === null || o.blocked?.reason); return omit(o, 'blocked', 'tight', 'arrives'); };

finished(6);
test('S6 tiers: limits and what each tier gives', () => {
	M.TIERS.forEach((id, i) => assert.deepEqual({ ...data.trust.TIERS[id] }, { ...data.trust.TIERS[id], min: M.TIER_MIN[i], spread: M.SPREAD[i], slots: M.SLOTS[i], creditLimit: M.CREDIT[i] }, id));
	for (let n = 0; n <= 120; n++) assert.equal(trust.tierOf(n), M.TIERS[n >= 100 ? 3 : n >= 50 ? 2 : n >= 20 ? 1 : 0], `${n} points`);
	const s = M.makeState({ trust: { salt_dune: 50 } });
	assert.deepEqual([trust.tierAt(s), trust.tierAt(s, 'salt_dune'), trust.hasTier(s, 'salt_dune', 'trust_regular'), trust.hasTier(s, 'salt_dune', 'trust_kin')], ['trust_stranger', 'trust_friend', true, false]);
});
test('S6 points stay in 0..120 and every real change is told', () => {
	for (const [before, delta, after] of [[0, 5, 5], [18, 5, 23], [118, 8, 120], [120, 5, 120], [4, -8, 0], [0, -8, 0], [52, -5, 47]]) {
		const s = at('salt_dune', 1, { trust: { salt_dune: before } }); let moved;
		const r = run((d, emit) => { moved = trust.addTrust(d, 'salt_dune', delta, 'contract', emit); }, s);
		assert.deepEqual([moved, r.state.trust.salt_dune, r.events.length], [after - before, after, after === before ? 0 : 1]);
		if (after !== before) assert.deepEqual(r.events[0], { type: 'trustChanged', portId: 'salt_dune', before, after, tierBefore: M.TIERS[M.tierNo(before)], tierAfter: M.TIERS[M.tierNo(after)], cause: 'contract' });
	}
});
test('S6-1 board at four tiers equals the vector of ECONOMY_TABLES section 8', ALL, () => {
	const row = o => `${o.qty} ${o.goodId} ${o.toPortId} ${o.rewardCoin} ${o.due}`;
	const expected = [
		['6 lotus_silk salt_dune 40 21', '3 sea_salt lotus_float 80 27'],
		['10 lotus_silk salt_dune 65 21', '5 sea_salt lotus_float 130 27', '10 lotus_silk salt_dune 105 15'],
		['16 lotus_silk salt_dune 100 21', '8 sea_salt lotus_float 210 27', '16 lotus_silk salt_dune 170 15'],
		['24 lotus_silk salt_dune 165 21', '12 sea_salt lotus_float 315 27', '24 lotus_silk salt_dune 270 15'],
	];
	[0, 20, 50, 100].forEach((points, i) => assert.deepEqual(contracts.offers(at('lotus_float', 13, { trust: points, coins: 5000, shipId: 'swallow_runner' })).map(row), expected[i], M.TIERS[i]));
});
test('S6-1 board, consignment and blocks on 1,000 random states', ALL, () => {
	const r = M.stream(61); let hopeless = 0;
	for (let i = 0; i < 1000; i++) {
		const s = randomState(r);
		for (const port of i % 5 ? [s.portId] : M.openPorts(s)) {
			const got = contracts.offers(s, port), card = M.consign(s, port), want = [...(card ? [card] : []), ...M.board(s, port)];
			assert.deepEqual(got.map(facts), want.map(facts), `state ${i} ${port}`); hopeless += M.board(s, port, { hopeless: true }).length - M.board(s, port).length;
			for (const o of got) {
				const full = o.templateId !== 'contract_consign' && s.contracts.filter(c => c.templateId !== 'contract_consign').length >= 3, short = o.sealed ? o.slots - (M.shipStats(s).hold - M.used(s)) : 0;
				if (port === s.portId) assert.deepEqual(o.blocked, full ? { reason: 'slotsFull', data: {} } : short > 0 ? { reason: 'needSpace', data: { n: short } } : null, `state ${i} ${o.contractId}`);
				if (o.sealed) { const lands = s.day + M.days(port, o.toPortId, M.phaseOf(s.day), M.shipStats(s).speed); assert.ok(lands <= o.due && !o.tight, `state ${i} ${o.contractId} is listed and cannot be delivered in time`); }
			}
		}
	}
	assert.ok(hopeless > 20, `only ${hopeless} orders were left out: the sample proves nothing`);
});
test('S6-1 captain_mai is paid round(1.10 x reward)', ALL, () => {
	for (let day = 1; day < 80; day += 6) for (const p of M.PORTS) {
		const s = at(p, day, { trust: 50, coins: 0 }), mai = contracts.offers({ ...s, captainId: 'captain_mai' }).map(o => o.rewardCoin);
		assert.deepEqual(mai, contracts.offers(s).map(o => Math.round(o.rewardCoin * 1.1)));
	}
});
test('S6-1 three sealed kinds: taken, delivered on the last day, one day late', ALL, () => {
	const gains = { contract_deliver: 5, contract_rush: 8, contract_consign: 2 };
	for (const [templateId, gain] of Object.entries(gains)) {
		const s = at('lotus_float', 13, { trust: 20, shipId: 'swallow_runner', coins: templateId === 'contract_consign' ? 0 : 5000 }), offer = contracts.offers(s).find(o => o.templateId === templateId), r = done(s, 'guild.accept', { contractId: offer.contractId });
		assert.deepEqual(r.state.contracts, [strip(offer)]);
		assert.equal(r.state.coins, s.coins); assert.equal(sys.cargo.sealedSlots(r.state), offer.slots); assert.deepEqual(r.state.cargo, {});
		assert.deepEqual(event(r, 'contractAccepted'), { type: 'contractAccepted', contractId: offer.contractId, templateId, portId: 'lotus_float', rewardCoin: offer.rewardCoin });
		assert.ok(!contracts.offers(r.state).some(o => o.contractId === offer.contractId), 'a taken offer leaves the board');
		refused(r.state, 'guild.accept', { contractId: offer.contractId });
		const there = { ...r.state, portId: offer.toPortId, day: offer.due }, ok = run(contracts.settleArrival, there), late = run(contracts.settleArrival, { ...there, day: offer.due + 1 });
		assert.deepEqual([ok.state.contracts.length, ok.state.coins - s.coins, ok.state.trust.lotus_float], [0, offer.rewardCoin, 20 + gain], templateId);
		assert.deepEqual(event(ok, 'contractCompleted'), { type: 'contractCompleted', contractId: offer.contractId, templateId, portId: 'lotus_float', rewardCoin: offer.rewardCoin, trustDelta: gain });
		assert.deepEqual([late.state.contracts.length, late.state.coins, late.state.trust.lotus_float, sys.cargo.sealedSlots(late.state)], [0, s.coins, 12, 0], `${templateId} late: no fine, trust -8, hold freed`);
		assert.deepEqual([event(late, 'contractFailed').trustDelta, late.events.filter(e => e.type === 'contractCompleted').length], [-8, 0]);
		assert.deepEqual(run(contracts.settleArrival, ok.state).events, [], 'no second reward');
		const elsewhere = run(contracts.settleArrival, { ...r.state, portId: offer.toPortId === 'salt_dune' ? 'lantern_wharf' : 'salt_dune', day: offer.due });
		assert.deepEqual([elsewhere.state.contracts.length, elsewhere.events.length], [1, 0]);
	}
});
test('S6-1 procurement: wrong port, missing goods, exact goods, once', ALL, () => {
	const s = at('lotus_float', 13, { coins: 5000 }), offer = contracts.offers(s).find(o => o.templateId === 'contract_procure'), args = { contractId: offer.contractId }, held = done(s, 'guild.accept', args).state;
	assert.equal(sys.cargo.holdUsed(held), 0, 'nothing is loaded');
	refused(held, 'guild.handOver', args, 'missingGoods', { n: 3 });
	refused({ ...held, cargo: { sea_salt: { qty: 1, cost: 5 } } }, 'guild.handOver', args, 'missingGoods', { n: 2 });
	refused({ ...held, portId: 'salt_dune', cargo: { sea_salt: { qty: 3, cost: 5 } } }, 'guild.handOver', args, 'wrongPort', { portId: 'lotus_float' });
	refused(held, 'guild.handOver', { contractId: 'nothing' }, 'invalid');
	const r = done({ ...held, day: offer.due, cargo: { sea_salt: { qty: 5, cost: 100 } } }, 'guild.handOver', args);
	assert.deepEqual([r.state.cargo, r.state.coins, r.state.trust.lotus_float, r.state.contracts, r.state.visitTrade, r.state.pressure], [{ sea_salt: { qty: 2, cost: 40 } }, 5080, 6, [], 0, {}]);
	refused(r.state, 'guild.handOver', args);
	const late = run(contracts.settleArrival, { ...held, day: offer.due + 1 });
	assert.deepEqual([late.state.contracts, late.state.trust.lotus_float, late.state.coins], [[], 0, 5000]);
	const sealed = done(at('lotus_float', 13, { coins: 5000 }), 'guild.accept', { contractId: 'lotus_float|2|0' }).state;
	refused({ ...sealed, portId: 'salt_dune' }, 'guild.handOver', { contractId: 'lotus_float|2|0' });
});
test('S6-1 what a landing pays: sealed, bought, late, quest goods first, one stock for two contracts', ALL, () => {
	const c = (contractId, more = {}) => ({ contractId, templateId: 'contract_procure', fromPortId: 'lantern_wharf', toPortId: 'salt_dune', goodId: 'sticky_rice', qty: 4, due: 12, rewardCoin: 100, trustDelta: 6, sealed: false, slots: 0, ...more }), sealed = { templateId: 'contract_deliver', sealed: true, slots: 4, goodId: 'pearls', rewardCoin: 55 };
	const at = (qty, list, more = {}) => M.makeState({ quest: null, portId: 'lotus_float', day: 8, cargo: qty ? { sticky_rice: { qty, cost: 10 * qty } } : {}, contracts: list, ...more }), pays = (s, day = 11, port = 'salt_dune') => { const before = JSON.stringify(s), r = contracts.tripReward(s, port, day); assert.equal(JSON.stringify(s), before); return [r.coins, r.gain]; };
	assert.deepEqual(pays(at(0, [c('a', sealed)])), [55, 55]); assert.deepEqual(pays(at(0, [c('a', sealed)]), 12), [55, 55], 'the due day counts'); assert.deepEqual(pays(at(0, [c('a', sealed)]), 13), [0, 0], 'late'); assert.deepEqual(pays(at(0, [c('a', sealed)]), 11, 'lantern_wharf'), [0, 0], 'another port');
	assert.deepEqual(pays(at(4, [c('a')])), [100, 60]); assert.deepEqual(pays(at(3, [c('a')])), [0, 0], 'one short');
	const story = qty => at(qty, [c('a')], { quest: 'q_ch1_02' }); assert.deepEqual(pays(story(9)), [0, 0], 'the quest takes six of nine'); assert.deepEqual(pays(story(10)), [100, 60]);
	assert.deepEqual(pays(at(5, [c('late', { due: 14, rewardCoin: 300 }), c('first')])), [100, 60], 'the first one due gets the goods'); assert.deepEqual(pays(at(5, [c('big', { qty: 6 }), c('small', { due: 14, rewardCoin: 70 })])), [70, 30], 'one that cannot be met does not hold the goods');
	const r = M.stream(66); let paid = 0;
	for (let i = 0; i < 1500; i++) {
		const s = randomState(r), offers = M.board(s); s.contracts = [...s.contracts, ...offers.filter(o => !s.contracts.some(x => x.contractId === o.contractId))].slice(0, 3); if (r() < 0.6) for (const o of s.contracts) if (!o.sealed && !s.cargo[o.goodId]) s.cargo[o.goodId] = { qty: Math.ceil(o.qty * 2 * r()), cost: Math.floor(r() * 300) };
		for (const p of M.PORTS) { const day = s.day + Math.floor(r() * 12), got = contracts.tripReward(s, p, day), want = M.tripReward(s, p, day); assert.equal(got.coins, want.coins, `state ${i} ${p}`); assert.ok(Math.abs(got.gain - want.gain) <= (Object.keys(want.used).length ? 2 : 0), `state ${i} ${p}: gain ${got.gain}, ${want.gain}`); if (want.coins) paid++;
			const only = { ...s, contracts: s.contracts.filter(x => x.sealed) }; assert.equal(contracts.tripReward(only, p, day).coins, run(contracts.settleArrival, { ...only, portId: p, day }).state.coins - only.coins, `state ${i} ${p}: sealed goods pay this on landing`); }
	}
	assert.ok(paid > 300);
});
test('S6-1 at most three contracts, a consignment comes on top, a new board forgets taken offers', ALL, () => {
	let s = at('lotus_float', 13, { trust: 20, shipId: 'swallow_runner', coins: 0 });
	for (const slot of [0, 1, 2]) s = done(s, 'guild.accept', { contractId: `lotus_float|2|${slot}` }).state;
	const next = { ...s, portId: 'salt_dune' }, other = contracts.offers(next);
	assert.ok(other.length); for (const o of other) if (o.templateId === 'contract_consign') assert.equal(o.blocked, null); else assert.equal(o.blocked.reason, 'slotsFull');
	refused(next, 'guild.accept', { contractId: other.at(-1).contractId }, 'slotsFull');
	const consigned = done(next, 'guild.accept', { contractId: other[0].contractId }).state;
	assert.equal(consigned.contracts.length, 4); assert.ok(!contracts.offers(consigned).some(o => o.templateId === 'contract_consign'), 'one consignment at a time');
	const later = { ...s, day: 19, contracts: [] };
	assert.equal(contracts.offers(later).filter(o => o.templateId !== 'contract_consign').length, 3);
	const again = done(later, 'guild.accept', { contractId: 'lotus_float|3|0' }).state; assert.deepEqual(again.takenOffers, { board: 3, ids: ['lotus_float|3|0'] });
	for (const contractId of ['', null, '__proto__', 'lotus_float|9|0']) refused(s, 'guild.accept', { contractId }, 'invalid');
});
test('S6-1 credit: 200 at tier regular means 190 of goods, never 191', ALL, () => {
	const s = at('lantern_wharf', 5, { trust: 20 });
	assert.deepEqual(trust.creditState(s), { available: true, blocked: null, room: 190 });
	assert.deepEqual(trust.debtAfter(s, 190), { principal: 190, amount: 200, due: 19, latePenalties: 0, day: 5 });
	assert.equal(trust.debtAfter(s, 191).amount, 201);
	const more = { ...s, debts: { lantern_wharf: trust.debtAfter(s, 100) } };
	assert.equal(trust.creditState(more).room, 90); assert.deepEqual(trust.debtAfter(more, 90), { principal: 190, amount: 200, due: 19, latePenalties: 0, day: 5 });
	[20, 50, 100].forEach((points, i) => { const { room } = trust.creditState(at('lantern_wharf', 5, { trust: points })), limit = M.CREDIT[i + 1]; assert.ok(M.ceilE(room * 1.05) <= limit && M.ceilE((room + 1) * 1.05) > limit, `limit ${limit}`); });
	assert.equal(trust.creditState(at('lantern_wharf', 5, { trust: 19 })).available, false);
	const debt = (due, day) => ({ principal: 10, amount: 11, due, latePenalties: 0, day });
	assert.equal(trust.creditState({ ...s, debts: { lantern_wharf: debt(18, 4) } }).blocked?.reason, 'creditBlocked', 'a debt here from an earlier visit');
	assert.equal(trust.creditState({ ...s, debts: { salt_dune: debt(4, 1) } }).blocked?.reason, 'creditBlocked', 'an overdue debt anywhere');
	assert.equal(trust.creditState({ ...s, debts: { salt_dune: debt(5, 1) } }).blocked, null, 'a debt elsewhere that is not overdue');
});
test('S6-1 paying a debt', ALL, () => {
	const s = at('lantern_wharf', 30, { trust: 20, coins: 105, debts: { lantern_wharf: { principal: 100, amount: 105, due: 20, latePenalties: 2, day: 6 } } }), r = done(s, 'guild.payDebt');
	assert.deepEqual([r.state.coins, r.state.debts, r.state.trust.lantern_wharf], [0, {}, 20]);
	refused({ ...s, coins: 100 }, 'guild.payDebt', {}, 'needCoins', { n: 5 }); refused({ ...s, portId: 'salt_dune' }, 'guild.payDebt'); refused(r.state, 'guild.payDebt');
});
test('S6-1 overdue debt: day 20 nothing, day 21 -10, day 28 -5 more, day 28 at once -15', ALL, () => {
	const owe = day => at('salt_dune', day, { trust: { lantern_wharf: 60 }, debts: { lantern_wharf: { principal: 100, amount: 105, due: 20, latePenalties: 0, day: 6 } } });
	const visit = (s, day) => run(trust.checkDebts, { ...s, day }), points = r => r.state.trust.lantern_wharf;
	assert.deepEqual([points(visit(owe(20), 20)), visit(owe(20), 20).events], [60, []]);
	const a = visit(owe(20), 21), b = visit(a.state, 27), c = visit(b.state, 28), d = visit(owe(20), 28);
	assert.deepEqual([points(a), points(b), points(c), points(d)], [50, 50, 45, 45]); assert.deepEqual([a.state.debts.lantern_wharf.latePenalties, c.state.debts.lantern_wharf.latePenalties, d.state.debts.lantern_wharf.latePenalties], [1, 2, 2]);
	assert.equal(event(a, 'debtOverdue').portId, 'lantern_wharf'); assert.equal(event(a, 'debtOverdue').trustDelta, -10); assert.equal(d.events.filter(e => e.type === 'debtOverdue').reduce((n, e) => n + e.trustDelta, 0), -15);
	assert.equal(d.state.debts.lantern_wharf.amount, 105, 'the debt itself never grows'); assert.equal(d.state.coins, 300);
});
test('S6-1 trust from trade, once at cast-off', ALL, () => {
	for (const [spent, gain] of [[0, 0], [49, 0], [50, 1], [299, 1], [300, 2], [999, 2], [1000, 3], [90000, 3]]) {
		const r = run(trust.settleVisit, at('salt_dune', 3, { visitTrade: spent }));
		assert.deepEqual([r.state.trust.salt_dune, r.state.visitTrade, r.events.length], [gain, 0, gain ? 1 : 0], `${spent} coins`);
	}
});
test('S6-1 rumours: 2,000 states follow port-services section 5, true today, once a visit', ALL, () => {
	const r = M.stream(66), count = {}; let total = 0;
	for (let i = 0; i < 2000; i++) {
		const s = randomState(r, { captainId: 'captain_khoi' }), want = M.rumor(s), got = rumors.nextRumor(s);
		assert.deepEqual({ ...got }, want, `state ${i}`); assert.notEqual(got.portId, s.portId); assert.ok(M.isOpen(s, got.portId));
		if (i % 10) { count[want.templateId] = (count[want.templateId] ?? 0) + 1; total++; continue; }
		const heard = done(s, 'guild.listen');
		assert.equal(heard.state.rumorHeard, true); assert.deepEqual(heard.state.rumors[0], want); assert.deepEqual(event(heard, 'rumorHeard').rumor, want); assert.equal(rumors.nextRumor(heard.state), null);
		refused(heard.state, 'guild.listen', {}, 'noNews');
		const cell = heard.state.ledger[want.portId]?.[want.goodId];
		if (['high', 'low'].includes(want.templateId)) assert.deepEqual(cell, { sell: M.bid(s, want.portId, want.goodId), day: s.day, source: 'rumor' }, 'the ledger gets the selling price'); else assert.deepEqual(heard.state.ledger, s.ledger);
	}
	assert.ok(count.high / total >= 0.4 && count.high / total <= 0.55, `share of high: ${count.high / total}`); assert.equal(Object.keys(count).length, 4);
});
test('S6-1 the ledger keeps eight rumours, newest first, and shows only valid ones', ALL, () => {
	const old = (day, expires) => ({ templateId: 'high', portId: 'salt_dune', goodId: 'pearls', catId: null, price: 9, qty: null, fairDay: null, day, expires });
	const s = at('lotus_float', 12, { rumors: Array.from({ length: 8 }, (_, i) => old(11 - i, 20)) }), r = done(s, 'guild.listen').state;
	assert.equal(r.rumors.length, 8); assert.equal(r.rumors[0].day, 12); assert.equal(r.rumors.at(-1).day, 5);
	assert.deepEqual(rumors.liveRumors({ ...s, rumors: [old(11, 12), old(10, 11), old(9, 30)] }).map(x => x.day), [11, 9]);
});
test('S6 rumour texts fill every slot in every language', ALL, async () => {
	const { load } = await import('../lib/paths.mjs'), { TEXT } = await load('i18n/index.js'), { createI18n } = await load('core/i18n.js'), { LANGS } = await load('core/catalog.js'), r = M.stream(67);
	for (let i = 0; i < 100; i++) {
		const s = randomState(r), x = M.rumor(s);
		for (const lang of LANGS) {
			const { t, fmt } = createI18n(lang, Object.values(TEXT)), line = rumors.rumorText(x, s.day, t, fmt);
			assert.ok(line.length > 8 && !/[{}]|undefined|null|NaN/.test(line), line); assert.ok(line.includes(fmt.name(x.portId)), line);
			if (x.fairDay) assert.ok(line.includes(fmt.days(x.fairDay - s.day)), line); if (x.price) assert.ok(line.includes(fmt.num(x.price)), line); if (x.goodId) assert.ok(line.includes(fmt.name(x.goodId)), line);
		}
	}
});
test('S6-2 no coins and an empty hold: every port, wind, ship and captain has a consignment and a way out', needs(6, ...PORT_RULES, 'sys/voyage', 'sys/encounter', 'data/enemies'), () => {
	let n = 0;
	for (const quest of ['q_ch1_01', 'q_ch1_03', null]) for (const day of [3, 10, 13, 20, 23, 28]) for (const shipId of M.SHIP_IDS) for (const captainId of M.CAPTAINS) {
		const base = M.makeState({ quest, day, shipId, captainId, coins: 0 });
		for (const portId of M.openPorts(base)) {
			const s = { ...base, portId }, card = contracts.offers(s)[0];
			assert.equal(card?.templateId, 'contract_consign'); assert.equal(card.blocked, null);
			const loaded = done(s, 'guild.accept', { contractId: card.contractId }).state, sea = act(loaded, 'voyage.castOff', { toPortId: card.toPortId });
			assert.ok(sea.ok, `${portId} day ${day} ${shipId}: ${sea.reason}`); assert.equal(sea.state.coins, 0); assert.ok(day + sea.state.voyage.days <= card.due, 'the deadline can be met'); n++;
		}
	}
	assert.equal(n, (3 + 4 + 5) * 6 * 9);
});
test('S6-C3 criterion 7, encounters off: from nothing back to 200 in at most 15 trips, 90% within 5', needs(6, ...PORT_RULES, 'sys/voyage', 'sys/encounter', 'data/enemies'), () => {
	/** A careful trader: sells all, takes what fits, then the best trip by profit a day at today's prices. */
	const step = start => {
		let s = start; const go = (type, args) => { const r = dispatch(s, { type, ...args }); if (r.ok) s = r.state; return r.ok; };
		for (const g of Object.keys(s.cargo)) go('market.sell', { goodId: g, qty: s.cargo[g].qty });
		if (s.coins >= 200) return s;
		for (const o of [M.consign(s), ...M.board(s)].filter(o => o?.sealed)) go('guild.accept', { contractId: o.contractId });
		const free = M.shipStats(s).hold - M.used(s), plans = M.neighbors(s, s.portId).map(to => {
			const fee = M.fee(s, to), due = s.contracts.filter(c => c.toPortId === to).reduce((n, c) => n + c.rewardCoin, 0), days = M.days(s.portId, to, M.phaseOf(s.day), M.shipStats(s).speed); let best = { gain: 0 };
			for (const g of M.GOOD_IDS) if (M.isSold(s, s.portId, g)) { let cost = 0, back = 0; for (let n = 1; n * M.GOODS[g].bulk <= free; n++) { cost += M.ask(s, s.portId, g, s.day, M.pressure(s, s.portId, g) + (n - 1) / M.GOODS[g].depth); if (cost + fee > s.coins) break; back += M.bid(s, to, g, s.day + days, M.pressure(s, to, g, s.day + days) - (n - 1) / M.GOODS[g].depth); if (back - cost > best.gain) best = { gain: back - cost, g, n }; } }
			return { to, best, score: (due + best.gain - Math.min(fee, s.coins)) / days };
		}).sort((a, b) => b.score - a.score);
		for (const { to, best } of plans) { if (best.g) go('market.buy', { goodId: best.g, qty: best.n, credit: false }); if (go('voyage.castOff', { toPortId: to })) { s = { ...s, voyage: { ...s.voyage, encounter: null } }; go('voyage.arrive'); return s; } }
		return assert.fail(`no way out of ${s.portId}`);
	};
	for (const shipId of M.SHIP_IDS) {
		const trips = []; for (const portId of M.PORTS) for (let seed = 1; seed <= 300; seed++) { let s = M.makeState({ quest: null, coins: 0, seed, portId, shipId, day: 1 + seed % 28 }), n = 0; while (s.coins + M.cargoRef(s) < 200 && n < 40) { s = step(s); n++; } trips.push(n); }
		const within = trips.filter(n => n <= 5).length / trips.length, worst = Math.max(...trips); assert.ok(worst <= 15 && within >= 0.9, `${shipId}: worst ${worst} trips, ${(within * 100).toFixed(1)}% within 5`);
	}
});
test('S6 round 7: while a board hangs, a card keeps its good, port and day, and its quantity and reward never fall', () => {
	const r = M.stream(77), quests = [...M.QUESTS, null]; let seen = 0, grew = 0;
	for (let i = 0; i < 400; i++) {
		// One board of six days, looked at again and again while the story goes on and trust rises.
		const first = 1 + 6 * Math.floor(r() * 15), port = M.PORTS[Math.floor(r() * M.PORTS.length)], hung = new Map(); let step = Math.floor(r() * quests.length), trust = Math.floor(r() * 40), opened = '';
		for (let day = first; day < first + 6; day++) for (let look = 0; look < 2; look++) {
			const s = { ...M.makeState({ quest: quests[step], portId: port, day, trust, shipId: 'swallow_runner' }), seed: 7000 + i }; if (!M.isOpen(s, port)) { step = Math.min(quests.length - 1, step + 1); continue; }
			// A report opens a port. Where it is made (salt_dune for blue_kiln, blue_kiln for agar_bay) the cards must stay; elsewhere the new port joins the draw, which the design accepts (S6-m4).
			const ports = M.openPorts(s).join(), here = { salt_dune: 'q_ch1_03', blue_kiln: 'q_ch2_01' }[port]; if (ports !== opened && quests[step] !== here) hung.clear(); opened = ports;
			const cards = contracts.offers(s).filter(o => o.templateId !== 'contract_consign'); assert.equal(new Set(cards.map(o => o.contractId)).size, cards.length);
			for (const o of cards) { const was = hung.get(o.contractId); if (was) { seen++; const what = `seed ${s.seed} day ${day} ${o.contractId} quest ${quests[step]} trust ${trust}`; assert.deepEqual([o.goodId, o.toPortId, o.templateId], [was.goodId, was.toPortId, was.templateId], what); assert.ok(o.qty >= was.qty && o.rewardCoin >= was.rewardCoin, what); if (o.qty > was.qty) grew++; } hung.set(o.contractId, o); }
			if (r() < 0.4) step = Math.min(quests.length - 1, step + 1); if (r() < 0.5) trust += Math.floor(r() * 25);
		}
	}
	assert.ok(seen > 1500 && grew > 100, `thin sample: ${seen} ${grew}`);
});
test('S6 round 7: the report that opens a port changes no card on the board in front of the player and no accepted contract', () => {
	const face = o => [o.contractId, o.templateId, o.goodId, o.toPortId, o.due]; let cards = 0;
	for (const [quest, portId, opens] of [['q_ch1_02', 'salt_dune', 'blue_kiln'], ['q_ch1_03', 'blue_kiln', 'agar_bay']]) for (let seed = 1; seed <= 200; seed++) {
		let s = { ...M.makeState({ quest, ready: true, portId, day: 1 + seed % 40, trust: 25, shipId: 'swallow_runner' }), seed }; const [first] = contracts.offers(s); if (first && !first.blocked) s = done(s, 'guild.accept', { contractId: first.contractId }).state;
		const before = contracts.offers(s), after = done(s, 'quest.report').state; assert.ok(!M.isOpen(s, opens) && M.isOpen(after, opens), opens); assert.deepEqual(after.contracts, s.contracts);
		const now = contracts.offers(after); for (const o of before) { cards++; const x = now.find(y => y.contractId === o.contractId); assert.ok(x, `${o.contractId} is gone`); assert.deepEqual(face(x), face(o)); assert.ok(x.qty >= o.qty && x.rewardCoin >= o.rewardCoin); }
	}
	assert.ok(cards > 400, `${cards} cards`);
});
