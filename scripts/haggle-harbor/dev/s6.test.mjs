// Dev tests of stream 6: trust, credit, contracts, rumours, the quest button of the guild hall.
// Run: node --test scripts/haggle-harbor/dev/s6.test.mjs. A test that leans on a stub of another stream is skipped by name.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as M from '../lib/model.mjs';
import { FRAMES, GAME_URL, launch, serve, sleep } from '../lib/cdp.mjs';
import { act, data, done, event, legalActions, needs, PORT_RULES, randomState, refused, run, sys } from '../lib/rig.mjs';
import { questPanel } from '../../../public/playable/haggle-harbor/screens/guild_hall.js';
import guild from '../../../public/playable/haggle-harbor/i18n/guild.js';

const { contracts, rumors, trust } = sys, T = data.trust, ALL = needs(6, ...PORT_RULES), SAIL = needs(6, ...PORT_RULES, 'sys/voyage', 'sys/encounter');
const at = (portId, day, more = {}) => M.makeState({ quest: null, portId, day, ...more });
const offer = (s, id) => contracts.offers(s).find(o => o.templateId === `contract_${id}`);

test('numbers of ECONOMY_TABLES sections 3, 7 and 8', () => {
	assert.deepEqual(Object.values(T.TIERS).map(r => Object.values(r)), [[0, 0.06, 6, 0, 150, 2], [20, 0.05, 10, 200, 450, 2.2], [50, 0.04, 16, 600, 1200, 2.5], [100, 0.03, 24, 1500, 3000, 2.8]]);
	assert.deepEqual([T.TRUST_MAX, T.BOARD_DAYS, T.MAX_ACTIVE, T.REWARD_BASE, T.RUSH_MULT, T.RUSH_SPEED, T.DELIVER_SLACK, T.PROCURE_MULT, T.PROCURE_DAYS], [120, 6, 3, 15, 1.5, 12, 4, 1.25, 14]);
	assert.deepEqual([T.CONSIGN_SLOTS, T.CONSIGN_SLACK, T.CONSIGN_BASE, T.CONSIGN_PER_DAY, T.CREDIT_FEE, T.CREDIT_DAYS, T.MISSED_TRUST], [8, 6, 30, 6, 0.05, 14, -8]);
	assert.deepEqual({ ...T.CONTRACT_TRUST }, { contract_deliver: 5, contract_procure: 6, contract_rush: 8, contract_consign: 2 });
});

test('fixed consignment rewards of every ship and distance', ALL, () => {
	const want = { reed_skiff: { 3: 60, 4: 70, 5: 80 }, swallow_runner: { 3: 85, 4: 100, 5: 120 }, whale_barge: { 3: 110, 4: 135, 5: 160 } }, met = new Set();
	for (const shipId of M.SHIP_IDS) for (const portId of M.PORTS) for (let seed = 1; seed <= 40; seed++) {
		const c = offer(at(portId, 4, { coins: 0, shipId, seed }), 'consign'), ref = M.ROUTES[M.routeOf(portId, c.toPortId)].ref;
		assert.deepEqual([c.rewardCoin, c.due, c.slots], [want[shipId][ref], 4 + ref + 6, 8]);
		met.add(`${shipId}${ref}`);
	}
	assert.equal(met.size, 9);
});

test('consignment: always there and free for a broke ship, 5 ports x 3 ships x 300 seeds x 3 winds', ALL, () => {
	let n = 0;
	for (const quest of ['q_ch1_01', 'q_ch1_03', null]) for (const shipId of M.SHIP_IDS) for (let seed = 1; seed <= 300; seed++) for (const day of [5, 15, 25]) {
		const base = M.makeState({ quest, shipId, seed, day, coins: 0 });
		for (const portId of M.openPorts(base)) {
			const c = contracts.offers({ ...base, portId })[0];
			assert.ok(c?.templateId === 'contract_consign' && c.blocked === null && M.neighbors(base, portId).includes(c.toPortId), `${portId} ${shipId} ${seed}`);
			n++;
		}
	}
	assert.equal(n, (3 + 4 + 5) * 3 * 300 * 3);
});
test('consignment: shown up to the threshold, not with own goods, not twice; a hold full of sealed goods locks it', ALL, () => {
	for (const [shipId, limit] of [['reed_skiff', 120], ['swallow_runner', 160], ['whale_barge', 200]]) {
		assert.ok(offer(at('salt_dune', 9, { shipId, coins: limit - 1 }), 'consign'));
		assert.equal(offer(at('salt_dune', 9, { shipId, coins: limit }), 'consign'), undefined);
	}
	assert.equal(offer(at('salt_dune', 9, { coins: 0, cargo: { sticky_rice: { qty: 1, cost: 0 } } }), 'consign'), undefined);
	const s = at('salt_dune', 9, { coins: 0 }), held = done(s, 'guild.accept', { contractId: offer(s, 'consign').contractId }).state;
	assert.equal(offer(held, 'consign'), undefined);
	assert.deepEqual(held.takenOffers.ids, [], 'it is not a slot of the board');
	const sealed = { ...M.board(at('lotus_float', 9, { trust: 50 }))[0], contractId: 'x', toPortId: 'salt_dune', slots: 16, qty: 16, sealed: true, due: 20 };
	const full = at('lotus_float', 9, { coins: 0, contracts: [sealed] });
	assert.deepEqual(offer(full, 'consign').blocked, { reason: 'needSpace', data: { n: 4 } });
	const landed = run(contracts.settleArrival, { ...full, portId: 'salt_dune', day: 13 }).state;
	assert.ok(landed.coins > 0 && landed.contracts.length === 0, 'the sealed goods themselves are the way out');
});
test('a broke captain on a wreck gets back to 200 coins: consignments and sealed contracts only', SAIL, () => {
	const trips = [];
	for (const captainId of M.CAPTAINS) for (const shipId of M.SHIP_IDS) for (const portId of M.PORTS) for (let seed = 1; seed <= 20; seed++) {
		let s = at(portId, 1 + seed, { coins: 0, hull: 1, shipId, seed, captainId }), n = 0;
		while (s.coins < 200) {
			assert.ok(n++ < 60, `stuck: ${portId} ${shipId} seed ${seed}`);
			for (let o; (o = contracts.offers(s).find(x => x.sealed && !x.blocked));) s = done(s, 'guild.accept', { contractId: o.contractId }).state;
			const to = [...s.contracts].sort((a, b) => a.due - b.due).map(c => c.toPortId).find(p => M.neighbors(s, s.portId).includes(p)) ?? M.neighbors(s, s.portId)[0];
			s = done({ ...s, encounterImmune: true }, 'voyage.castOff', { toPortId: to }).state;
			s = done(s, 'voyage.arrive').state;
		}
		trips.push(n);
	}
	trips.sort((a, b) => a - b);
	console.log(`   trips to 200 coins: median ${trips[trips.length >> 1]}, p90 ${trips[Math.floor(trips.length * 0.9)]}, worst ${trips.at(-1)}, ${trips.length} campaigns`);
});

test('accept: every refusal, and nothing changes', ALL, () => {
	const s = at('lotus_float', 13, { trust: 20, coins: 5000 }), id = `lotus_float|2|0`;
	refused(s, 'guild.accept', { contractId: 'lotus_float|1|0' }, 'invalid');
	refused(at('lotus_float', 13, { trust: 19 }), 'guild.accept', { contractId: 'lotus_float|2|2' }, 'invalid');
	const loaded = { ...s, cargo: { sticky_rice: { qty: 14, cost: 100 } } };
	refused(loaded, 'guild.accept', { contractId: id }, 'needSpace', { n: 4 });
	assert.ok(act(loaded, 'guild.accept', { contractId: 'lotus_float|2|1' }).ok, 'procurement needs no space');
	refused(at('lotus_float', 13, { trust: 100, coins: 5000 }), 'guild.accept', { contractId: id }, 'needSpace', { n: 4 });
});
test('a tier up or down at the hall changes the board and credit at once', ALL, () => {
	const has = points => { const s = at('lotus_float', 13, { trust: points, coins: 5000, shipId: 'swallow_runner' }); return [Boolean(offer(s, 'rush')), trust.creditState(s).available, trust.hasTier(s, 'lotus_float', 'trust_regular')]; };
	assert.deepEqual(has(19), [false, false, false]); assert.deepEqual(has(20), [true, true, true]); assert.deepEqual(has(12), [false, false, false]);
	const s = at('lotus_float', 13, { trust: 14, coins: 5000, shipId: 'swallow_runner' }), p = offer(s, 'procure');
	const r = done({ ...done(s, 'guild.accept', { contractId: p.contractId }).state, cargo: { [p.goodId]: { qty: p.qty, cost: 1 } } }, 'guild.handOver', { contractId: p.contractId });
	assert.deepEqual([event(r, 'trustChanged').tierBefore, event(r, 'trustChanged').tierAfter, Boolean(offer(r.state, 'rush'))], ['trust_stranger', 'trust_regular', true]);
	assert.deepEqual(r.events.slice(0, 2).map(e => e.type), ['contractCompleted', 'trustChanged']);
});
test('arrival: two for one port in order of acceptance, then the missed ones; money never falls', ALL, () => {
	const c = (contractId, over) => ({ contractId, templateId: 'contract_deliver', fromPortId: 'lotus_float', toPortId: 'salt_dune', goodId: 'sticky_rice', qty: 4, slots: 4, sealed: true, rewardCoin: 50, trustDelta: 5, due: 20, ...over });
	const s = at('salt_dune', 20, { trust: 4, contracts: [c('late', { due: 19, fromPortId: 'blue_kiln' }), c('a'), c('b', { fromPortId: 'blue_kiln' }), c('buy', { sealed: false, templateId: 'contract_procure', toPortId: 'lotus_float', due: 19 })] });
	const r = run(contracts.settleArrival, s);
	assert.deepEqual(r.events.filter(e => e.contractId).map(e => [e.type, e.contractId, e.trustDelta]), [['contractCompleted', 'a', 5], ['contractCompleted', 'b', 5], ['contractFailed', 'late', -8], ['contractFailed', 'buy', -8]]);
	assert.deepEqual([r.state.coins, r.state.contracts, r.state.trust.lotus_float, r.state.trust.blue_kiln], [s.coins + 100, [], 1, 1]);
});
test('events carry the trust change that was really applied, at 0 and at 120', ALL, () => {
	const c = { contractId: 'c', templateId: 'contract_deliver', fromPortId: 'lotus_float', toPortId: 'salt_dune', goodId: 'sticky_rice', qty: 4, slots: 4, sealed: true, rewardCoin: 50, trustDelta: 5, due: 20 };
	for (const [points, day, type, want] of [[0, 21, 'contractFailed', 0], [3, 21, 'contractFailed', -3], [50, 21, 'contractFailed', -8], [118, 20, 'contractCompleted', 2], [120, 20, 'contractCompleted', 0]]) {
		const r = run(contracts.settleArrival, at('salt_dune', day, { trust: points, contracts: [c] })), moved = event(r, 'trustChanged');
		assert.equal(event(r, type).trustDelta, want); assert.equal(r.state.trust.lotus_float, points + want); assert.equal(moved ? moved.after - moved.before : 0, want);
	}
	for (const [points, want] of [[0, 0], [4, -4], [50, -10]]) {
		const r = run(trust.checkDebts, at('salt_dune', 21, { trust: points, debts: { lotus_float: { principal: 100, amount: 105, due: 20, latePenalties: 0, day: 6 } } }));
		assert.equal(event(r, 'debtOverdue').trustDelta, want); assert.equal(r.state.trust.lotus_float, points + want);
	}
});
test('debts: first credit day sets the date, blocks elsewhere, payable when late', ALL, () => {
	const s = at('salt_dune', 6, { trust: 50 });
	assert.equal(trust.creditState(s).room, 571); assert.equal(trust.debtAfter(s, 571).amount, 600); assert.equal(trust.debtAfter(s, 572).amount, 601);
	const late = at('salt_dune', 30, { trust: 50, coins: 104, debts: { lotus_float: { principal: 100, amount: 105, due: 20, latePenalties: 0, day: 6 } } });
	assert.equal(trust.creditState(late).blocked.reason, 'creditBlocked');
	const there = run(trust.checkDebts, { ...late, portId: 'lotus_float' }).state;
	assert.deepEqual([there.trust.lotus_float, trust.debtQuote(there).blocked.data.n, trust.debtQuote(late)], [35, 1, null]);
	assert.equal(trust.creditState(done({ ...there, coins: 105 }, 'guild.payDebt').state).blocked, null);
});
test('rumours: true today for the rules of the game itself, kept when the page is reloaded', ALL, () => {
	const r = M.stream(6);
	for (let i = 0; i < 500; i++) {
		const s = randomState(r), x = rumors.nextRumor(s);
		if (x.templateId === 'high') assert.equal(x.price, sys.market.bidPrice(s, x.portId, x.goodId));
		if (x.templateId === 'low') assert.equal(x.price, sys.market.askPrice(s, x.portId, x.goodId));
		if (x.templateId === 'fair') assert.equal(sys.calendar.fairAt(x.portId, x.fairDay), x.catId);
		if (x.templateId === 'contract') assert.equal(x.price, contracts.offers(s, x.portId).find(o => o.templateId === 'contract_procure').rewardCoin);
		assert.ok(x.expires >= s.day); assert.deepEqual(JSON.parse(JSON.stringify(x)), x);
	}
});

test('200 random steps in port keep every invariant, 60 runs', ALL, () => {
	const r = M.stream(600);
	for (let i = 0; i < 60; i++) {
		let s = randomState(r);
		for (let step = 0; step < 200; step++) {
			const list = legalActions(s).filter(a => /^(guild|market|quest)\./.test(a.type));
			if (!list.length) break;
			const { type, ...args } = list[Math.floor(r() * list.length)];
			const next = done(s, type, args).state;
			assert.ok(next.coins >= 0);
			s = next;
		}
	}
});

// The quest button. A quest is never accepted by a button.
const quest = (id, portId, steps, cargo = {}, more = {}) => { const s = M.makeState({ quest: id, portId, cargo, day: 5, ...more }); Object.assign(s.quests[id].steps, steps); return s; };
const look = s => { const p = questPanel(s); return p && [p.main && (p.main.report ? 'report' : p.main.blocked ? p.main.blocked.reason : `hand over ${p.main.qty}`), p.extra?.to ?? null, p.extra?.params ?? null]; };
test('quest button: ready, missing goods, wrong port, report, nothing', ALL, () => {
	const sack = qty => ({ sticky_rice: { qty, cost: 9 } });
	assert.deepEqual(look(quest('q_ch1_02', 'salt_dune', { s2: 1 }, sack(3))), ['hand over 3', null, null]);
	assert.deepEqual(look(quest('q_ch1_02', 'salt_dune', { s2: 1 }, sack(9))), ['hand over 5', null, null]);
	const bare = quest('q_ch1_02', 'salt_dune', { s2: 2 });
	assert.deepEqual(look(bare), ['missingGoods', null, null]); assert.deepEqual(questPanel(bare).main.blocked.data, { n: 4 });
	bare.contracts = [{ contractId: 'x', templateId: 'contract_deliver', fromPortId: 'lotus_float', toPortId: 'lantern_wharf', goodId: 'sticky_rice', qty: 6, slots: 6, sealed: true, rewardCoin: 1, trustDelta: 5, due: 30 }];
	assert.deepEqual(look(bare), ['missingGoods', null, null], 'sealed goods do not count');
	assert.deepEqual(look(quest('q_ch1_02', 'lotus_float', { s2: 2 }, sack(6))), ['wrongPort', 'screen_sea_map', { portId: 'salt_dune' }]);
	assert.deepEqual(look(quest('q_ch1_02', 'salt_dune', { s1: 0, s2: 6 })), [null, null, null], 'only contracts left');
	assert.deepEqual(look(M.makeState({ quest: 'q_ch1_02', ready: true, portId: 'salt_dune' })), ['report', null, null]);
	assert.deepEqual(look(M.makeState({ quest: 'q_ch1_02', ready: true, portId: 'lotus_float' })), [null, 'screen_sea_map', { portId: 'salt_dune' }]);
	assert.deepEqual(look(M.makeState({ quest: 'q_ch2_02' })), [null, null, null]);
	assert.deepEqual(look(M.makeState({ quest: 'q_ch2_03' })), [null, 'screen_ledger', { tab: 'journey' }]);
	assert.equal(look(M.makeState({ quest: null })), null);
});
test('quest button agrees with the rules at every quest, port and cargo', ALL, () => {
	const goods = { q_ch1_02: 'sticky_rice', q_ch1_03: 'sedge_mats', q_ch2_01: 'blue_ceramics' };
	for (const id of M.QUESTS) for (const ready of [false, true]) for (const portId of M.PORTS) for (const qty of [0, 1, 6]) {
		const s = M.makeState({ quest: id, ready, portId, cargo: goods[id] && qty ? { [goods[id]]: { qty, cost: 5 } } : {} });
		if (!M.isOpen(s, portId)) continue;
		const p = questPanel(s), can = Boolean(p.main && !p.main.blocked);
		assert.equal(act(s, 'quest.report').ok, can && p.main.report, `${id} ${portId}`);
		const r = act(s, 'quest.deliver');
		assert.equal(r.ok, can && !p.main.report, `${id} ${portId} ${qty}`);
		if (r.ok) assert.equal(sys.cargo.owned(s, goods[id]) - sys.cargo.owned(r.state, goods[id]), p.main.qty);
	}
});
test('last hand-over at the turn-in port: Report back at once, two separate actions, paid once', ALL, () => {
	let s = quest('q_ch1_03', 'blue_kiln', { s1: 1, s2: 0 }, {}, { day: 14 });
	for (let i = 1; i <= 6; i++) {
		assert.deepEqual(look({ ...s, cargo: { sedge_mats: { qty: 1, cost: 5 } } }), ['hand over 1', null, null]);
		s = done({ ...s, cargo: { sedge_mats: { qty: 1, cost: 5 } } }, 'quest.deliver').state;
		assert.deepEqual(look(s)[0], i < 6 ? 'missingGoods' : 'report');
	}
	refused(s, 'quest.deliver');
	const paid = done(s, 'quest.report').state;
	assert.equal(paid.coins, s.coins + 240); refused(paid, 'quest.report');
});

test('guild texts: seven languages, no longer than 1.4 times English in display width', () => {
	const wide = s => [...s.replace(/\{\w+\}/g, 'xxxxxx')].reduce((n, c) => n + (/\p{M}/u.test(c) ? 0 : /[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7a3\uff00-\uffef]/.test(c) ? 1.8 : 1), 0);
	assert.equal(Object.keys(guild).length, 25);
	const long = [];
	for (const [key, row] of Object.entries(guild)) { assert.equal(row.length, 7, key); row.forEach((s, i) => { if (i > 1 && wide(s) > Math.max(14, wide(row[0]) * 1.4)) long.push(`${key} ${i}: ${wide(s).toFixed(0)} of ${wide(row[0])}`); }); }
	assert.deepEqual(long, []);
});
test('10,000 rumours: true price, 40 to 55% are high, no closed port or good', ALL, () => {
	const r = M.stream(62), pick = list => list[Math.floor(r() * list.length)], count = {};
	for (let i = 0; i < 10000; i++) {
		const base = M.makeState({ quest: pick([...M.QUESTS, null]), day: 1 + Math.floor(r() * 90), seed: 1 + Math.floor(r() * 1e6) }), s = { ...base, portId: pick(M.openPorts(base)) }, x = rumors.nextRumor(s);
		count[x.templateId] = (count[x.templateId] ?? 0) + 1;
		assert.ok(M.isOpen(s, x.portId));
		if (x.templateId === 'high') assert.equal(x.price, sys.market.bidPrice(s, x.portId, x.goodId));
		if (x.goodId) assert.ok(M.isOpen(s, data.goods.GOODS[x.goodId].madeAt));
	}
	console.log('   rumours', JSON.stringify(count));
	assert.ok(count.high >= 4000 && count.high <= 5500, String(count.high));
});
test('buying on full credit and selling at once never pays more than the debt', ALL, () => {
	let n = 0;
	for (const points of [20, 50, 100]) for (const captainId of M.CAPTAINS) for (const portId of M.PORTS) for (let seed = 1; seed <= 40; seed++) {
		let s = at(portId, 1 + seed, { trust: points, captainId, seed, coins: 0, shipId: 'whale_barge' });
		for (const goodId of Object.keys(data.goods.GOODS)) for (let qty = 90; qty; qty--) {
			const r = act(s, 'market.buy', { goodId, qty, credit: true });
			if (r.ok) { s = r.state; break; }
		}
		const debt = s.debts[portId]?.amount; if (!debt) continue;
		for (const [goodId, lot] of Object.entries(s.cargo)) s = done(s, 'market.sell', { goodId, qty: lot.qty }).state;
		assert.ok(s.coins <= debt, `${portId} ${seed}: ${s.coins} of ${debt}`); n++;
	}
	assert.ok(n > 500, String(n)); console.log('   resales', n);
});
test('a fair rumour lives until the day before the fair and never says 0 days', ALL, () => {
	const r = M.stream(63), days = []; let n = 0;
	while (n < 500) {
		const base = M.makeState({ quest: null, day: 1 + Math.floor(r() * 90), seed: 1 + Math.floor(r() * 1e6) }), s = { ...base, portId: M.PORTS[Math.floor(r() * 5)] }, x = rumors.nextRumor(s);
		if (x.templateId !== 'fair') continue;
		n++;
		assert.equal(x.expires, x.fairDay - 1); assert.ok(x.expires >= s.day);
		const heard = done(s, 'guild.listen').state;
		for (let day = s.day; day <= x.fairDay; day++) {
			const live = rumors.liveRumors({ ...heard, day });
			assert.equal(live.length, day < x.fairDay ? 1 : 0, `${day} of ${x.fairDay}`);
			if (live.length) rumors.rumorText(live[0], day, () => '', { name: String, num: String, days: d => { days.push(d); return ''; } });
		}
	}
	assert.equal(Math.min(...days), 1);
});

// Real mouse, touch and keys in headless Chrome.
const HALL = '[data-screen="screen_guild_hall"]', live = action => `[...document.querySelectorAll('${HALL} [data-action="${action}"]')].find(e => e.getClientRects().length && !e.hasAttribute('aria-disabled'))`;
const centre = e => `(e => { if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${e})`;
const procure = (portId, more = {}) => { const c = M.board(M.makeState({ quest: null, portId, day: 1 })).find(o => o.templateId === 'contract_procure'); return { ...c, ...more }; };
const deal = procure('lantern_wharf'), owe = { principal: 100, amount: 105, due: 9, latePenalties: 0, day: 1 };
const CASES = {
	'guild.accept': [at('lotus_float', 13, { trust: 100, coins: 5000, shipId: 'whale_barge' }), s => s.contracts.length, 1],
	'guild.handOver': [at('lantern_wharf', 2, { trust: 50, contracts: [deal], cargo: { [deal.goodId]: { qty: deal.qty, cost: 9 } } }), s => s.contracts.length, 0],
	'guild.payDebt': [at('lantern_wharf', 2, { coins: 900, trust: 50, debts: { lantern_wharf: owe }, contracts: [deal], cargo: { [deal.goodId]: { qty: deal.qty, cost: 9 } } }), s => s.contracts.length, 1],
	'guild.listen': [at('lantern_wharf', 2, { trust: 50 }), s => s.contracts.length, 0],
	'quest.deliver': [quest('q_ch1_03', 'blue_kiln', { s1: 1, s2: 5 }, { sedge_mats: { qty: 1, cost: 5 } }, { day: 14 }), s => [s.contracts.length, s.quests.q_ch1_03.state].join(), '0,ready'],
};
const KEYS = { Enter: { code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }, Space: { code: 'Space', key: ' ', windowsVirtualKeyCode: 32, text: ' ' } };
async function withHall(run) {
	const browser = await launch(), site = await serve();
	try {
		await run(async (width, height, state, { touch = false, query = '' } = {}) => {
			const page = await browser.page({ width, height });
			if (touch) await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
			await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en${query}`); await page.until('window.__hh && __hh.ready.then(() => true)');
			page.show = async s => { await page.eval(`__hh.setState(${JSON.stringify(s)}); __hh.goTo('screen_port'); __hh.goTo('screen_guild_hall'); 1`); await sleep(450); }; // longer than the 350 ms of the shared guard: each case starts with a new press
			page.tap = async ([x, y], n = 1) => {
				if (touch) { await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: n });
			};
			page.hit = async (key, held = 0) => {
				await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...KEYS[key] });
				for (let i = 0; i < held; i++) { await sleep(33); await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', autoRepeat: true, ...KEYS[key] }); }
				await page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...KEYS[key], text: undefined });
			};
			await page.show(state);
			return page;
		});
	} finally { await browser.close(); await site.close(); }
}
test('one double press does one thing: every action, mouse, touch, Enter, Space, held keys', { ...ALL, timeout: 600000 }, () => withHall(async open => {
	const bad = [];
	for (const [w, h] of FRAMES) for (const how of ['mouse', 'touch', 'Enter', 'Space']) {
		const page = await open(w, h, CASES['guild.accept'][0], { touch: how === 'touch' });
		for (const [action, [state, read, want]] of Object.entries(CASES)) for (const gap of [120, 250, ...(KEYS[how] ? ['held'] : [])]) {
			await page.show(state);
			if (KEYS[how]) {
				await page.eval(`${live(action)}.focus()`);
				await page.hit(how, gap === 'held' ? 25 : 0);
				if (gap !== 'held') { await sleep(gap); await page.hit(how); }
			} else { const spot = await page.eval(centre(live(action))); await page.tap(spot); await sleep(gap); await page.tap(spot, 2); }
			await sleep(60);
			const got = read(await page.eval('__hh.getState()'));
			if (got !== want) bad.push(`${w}x${h} ${how} ${gap} ${action}: ${got}`);
			if (!await page.eval(`document.querySelector('${HALL}').contains(document.activeElement)`)) bad.push(`${w}x${h} ${how} ${gap} ${action}: focus lost`);
		}
		bad.push(...page.problems); await page.close();
	}
	assert.deepEqual(bad, []);
}));
test('a deliberate second acceptance is not slowed down', { ...ALL, timeout: 60000 }, () => withHall(async open => {
	const three = at('lotus_float', 13, { trust: 50, coins: 5000, shipId: 'swallow_runner' }); assert.equal(contracts.offers(three).filter(o => !o.blocked).length, 3);
	const page = await open(1280, 720, three), count = () => page.eval('__hh.getState().contracts.length');
	await page.tap(await page.eval(centre(live('guild.accept')))); await sleep(30);
	await page.tap(await page.eval(centre(`[...document.querySelectorAll('${HALL} [data-action="guild.accept"]')].filter(e => !e.hasAttribute('aria-disabled')).at(-1)`)));
	await sleep(60); assert.equal(await count(), 2, 'another card at once');
	await page.show(three); const spot = await page.eval(centre(live('guild.accept')));
	await page.tap(spot); await sleep(650); await page.tap(spot); await sleep(60); assert.equal(await count(), 2, 'the same place after 650 ms');
	await page.show(three); await page.eval(`${live('guild.accept')}.focus()`); await page.hit('Enter');
	await page.key('Tab'); await page.eval(`${live('guild.accept')}.focus()`); await page.hit('Enter'); await sleep(60); assert.equal(await count(), 2, 'Tab, then Enter');
	await page.close();
}));
// With 40% longer text the pinned row may still cover the title of its card on the shortest frames, never the request.
test('the pinned button never covers what is asked for', { ...ALL, timeout: 200000 }, () => withHall(async open => {
	const bad = [], long = procure('salt_dune'), tight = { ...CASES['guild.payDebt'][0] };
	const states = { deal: CASES['guild.handOver'][0], debt: tight, other: at('salt_dune', 2, { coins: 900, trust: 50, debts: { salt_dune: owe }, contracts: [long], cargo: { [long.goodId]: { qty: long.qty, cost: 9 } } }), quest: quest('q_ch1_02', 'salt_dune', { s1: 1 }, { sticky_rice: { qty: 4, cost: 9 } }) };
	for (const [w, h] of FRAMES) for (const query of ['', '&pseudo=1', '&lang=th', '&lang=fr']) {
		const page = await open(w, h, states.deal, { query: query.replace('&lang', '&x=1&lang') });
		if (query.startsWith('&lang')) { await page.goto(`${await page.eval('location.origin')}${GAME_URL}?debug=1&seed=1${query}`); await page.until('window.__hh && __hh.ready.then(() => true)'); }
		for (const [id, state] of Object.entries(states)) {
			await page.show(state);
			const out = await page.eval(`(() => { const b = [...document.querySelectorAll('${HALL} .btn--primary')].find(e => e.getClientRects().length), card = b.closest('.card'), text = card.querySelector('.guild-cargo') ?? [...card.querySelectorAll('.guild-steps li:not(.is-done) span')].at(-1), out = [];
				for (const e of [b, text, ...(${query === '&pseudo=1'} ? [] : [card.querySelector('h3')])]) for (const r of (() => { const range = document.createRange(); range.selectNodeContents(e); return [...range.getClientRects()]; })()) { const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (r.width && !e.contains(at)) out.push(e.textContent.slice(0, 30) + ' under ' + (at?.className || at?.tagName)); } return out; })()`);
			if (out.length) bad.push(`${w}x${h} ${query} ${id}: ${out}`);
		}
		await page.close();
	}
	assert.deepEqual(bad, []);
}));
test('trust bar: points of the next tier; at the top tier a full bar with the points only', { ...ALL, timeout: 60000 }, () => withHall(async open => {
	const page = await open(360, 640, at('lotus_float', 5));
	for (const [points, text, part] of [[0, '0/20', 0], [30, '30/50', 0.6], [99, '99/100', 0.99], [100, '100', 1], [120, '120', 1]]) {
		await page.show(at('lotus_float', 5, { trust: points }));
		const [shown, now, max, left] = await page.eval(`(() => { const m = document.querySelector('${HALL} .guild-trust [aria-valuenow], ${HALL} .guild-trust meter'), box = document.querySelector('${HALL} .guild-trust'); return [box.innerText, Number(m.getAttribute('aria-valuenow') ?? m.value), Number(m.getAttribute('aria-valuemax') ?? m.max), box.querySelector('.guild-note').getClientRects().length]; })()`);
		assert.ok(shown.split('\n').map(s => s.trim()).includes(text), `${points}: ${shown}`); assert.equal(now / max, part); assert.equal(left > 0, points < 100);
	}
	await page.close();
}));
/** Goods that no contract may bring to a port, by hand from the quest table: goods a quest delivers there; goods of the port that a report there opens. */
const STORY = { salt_dune: ['sticky_rice', 'blue_ceramics', 'cinnamon_bark'], blue_kiln: ['sedge_mats', 'agarwood', 'white_pepper'], agar_bay: ['blue_ceramics'] };
test('no contract brings story goods to their port, no board loses an offer, 60,000 boards', ALL, () => {
	const { QUESTS } = data.quests, made = {}, kinds = new Set(); let n = 0;
	for (const q of Object.values(QUESTS)) { for (const s of Object.values(q.steps)) if (s.type === 'deliver') (made[s.portId] ??= []).push(s.goodId); for (const p of q.opens) (made[q.turnInPortId] ??= []).push(...M.GOOD_IDS.filter(g => data.goods.GOODS[g].madeAt === p)); }
	for (const p of M.PORTS) assert.deepEqual((made[p] ?? []).sort(), [...STORY[p] ?? []].sort(), p);
	const asked = {};
	for (const id of [...M.QUESTS, null]) for (const trust of [0, 20, 100]) for (let seed = 1; seed <= 350; seed++) for (const day of [1, 9]) {
		const s = M.makeState({ quest: id, seed, day, trust, coins: 5000, shipId: 'swallow_runner' });
		for (const portId of M.openPorts(s)) {
			const list = contracts.offers(s, portId); n++;
			assert.equal(list.length, trust < 20 ? 2 : 3, `${id} ${portId} seed ${seed}`);
			for (const o of list) { assert.ok(!STORY[o.toPortId]?.includes(o.goodId), `${id} ${o.contractId} seed ${seed}`); kinds.add(o.templateId); if (id === null && !o.sealed) (asked[portId] ??= new Set()).add(o.goodId); }
		}
	}
	assert.equal(kinds.size, 3); assert.ok(n >= 50000, `${n}`);
	assert.deepEqual(Object.fromEntries(M.PORTS.map(p => [p, asked[p].size])), { lantern_wharf: 6, lotus_float: 6, salt_dune: 3, blue_kiln: 3, agar_bay: 5 }, 'goods that procurement still asks for');
});
test('offer cards say who brings the goods; cards to hand over do not', { ...ALL, timeout: 60000 }, () => withHall(async open => {
	const page = await open(360, 640, { ...CASES['guild.handOver'][0], shipId: 'whale_barge' }), cards = await page.eval(`[...document.querySelectorAll('${HALL} [data-action="guild.accept"], ${HALL} [data-action="guild.handOver"]')].map(b => [b.dataset.action, b.closest('.card').innerText])`);
	const board = contracts.offers(CASES['guild.handOver'][0]); let i = 0;
	for (const [action, text] of cards) {
		const said = [text.includes(guild['guild.supplied'][0]), text.includes(guild['guild.you_buy'][0])];
		if (action === 'guild.accept') { const { sealed } = board[i++]; assert.deepEqual(said, [sealed, !sealed]); } else assert.deepEqual(said, [false, false]);
	}
	assert.equal(i, board.length); await page.close();
}));

const promise = (contractId, more = {}) => ({ contractId, templateId: 'contract_procure', fromPortId: 'salt_dune', toPortId: 'salt_dune', goodId: 'sticky_rice', qty: 4, slots: 4, sealed: false, rewardCoin: 100, trustDelta: 6, due: 20, ...more });
test('no sealed offer comes too late: every one, taken and sailed directly, is paid; a faster ship brings the others back', SAIL, () => {
	let paid = 0, back = 0; const gone = {};
	for (const shipId of M.SHIP_IDS) for (const portId of M.PORTS) for (let day = 1; day <= 30; day++) for (let seed = 1; seed <= 5; seed++) {
		const s = at(portId, day, { shipId, seed, trust: 20, coins: 5000 }), list = contracts.offers(s), fast = contracts.offers({ ...s, shipId: 'swallow_runner' });
		assert.equal(fast.length, 3, 'the fast ship sees the whole board');
		for (const o of fast) { const mine = list.find(x => x.contractId === o.contractId); if (mine) assert.deepEqual(mine, { ...o, blocked: mine.blocked }); else { gone[`${shipId} ${o.templateId}`] = (gone[`${shipId} ${o.templateId}`] ?? 0) + 1; back++; assert.ok(day + M.days(portId, o.toPortId, M.phaseOf(day), M.shipStats(s).speed) > o.due); refused(s, 'guild.accept', { contractId: o.contractId }, 'invalid'); } }
		for (const o of list.filter(x => x.sealed)) {
			const held = done(s, 'guild.accept', { contractId: o.contractId }).state, r = done(done({ ...held, encounterImmune: true }, 'voyage.castOff', { toPortId: o.toPortId }).state, 'voyage.arrive');
			assert.equal(event(r, 'contractCompleted').contractId, o.contractId); assert.equal('blocked' in held.contracts[0], false); paid++;
		}
	}
	assert.ok(paid > 1000 && back > 100); console.log(`   sealed offers paid ${paid}, not listed ${JSON.stringify(gone)}`);
});
test('still needed: goods of the quest and of contracts due earlier do not count; the rule itself stays', ALL, () => {
	const pearls = (id, qty, due) => promise(id, { goodId: 'pearls', qty, slots: qty, due }), need = (s, id) => contracts.handOverBlock(s, id), own = qty => ({ pearls: { qty, cost: qty * 30 } });
	const two = more => at('salt_dune', 10, { contracts: [pearls('three', 3, 20), pearls('one', 1, 15)], cargo: own(1), ...more });
	assert.deepEqual(need(two(), 'three'), { reason: 'missingGoods', data: { n: 3 } }, 'the tester: one pearl owned, promised to the contract for one'); assert.equal(need(two(), 'one'), null);
	assert.deepEqual(need(two({ cargo: own(2) }), 'three').data, { n: 2 }); assert.equal(need(two({ cargo: own(3) }), 'three'), null, 'enough in the hold: allowed'); assert.deepEqual(need(two({ cargo: {} }), 'three').data, { n: 3 }, 'never more than the contract asks');
	assert.deepEqual(need(at('salt_dune', 16, { contracts: two().contracts, cargo: own(1) }), 'three').data, { n: 2 }, 'a contract that ran out needs nothing');
	const task = quest('q_ch1_02', 'salt_dune', { s2: 2 }, { sticky_rice: { qty: 5, cost: 9 } }, { contracts: [promise('r', { qty: 6 })] }); assert.deepEqual(need(task, 'r').data, { n: 5 }, '4 of 5 belong to the quest');
});
test('who else needs the goods', ALL, () => {
	const rice = qty => ({ sticky_rice: { qty, cost: 9 } }), two = [promise('a', { qty: 2 }), promise('b', { qty: 3, due: 25, toPortId: 'lotus_float' })], u = contracts.usesPromised;
	assert.deepEqual(u(at('salt_dune', 10, { contracts: two, cargo: rice(4) }), 'sticky_rice', 2, 'a'), { by: 'contract', n: 3, portId: 'lotus_float' }); assert.equal(u(at('salt_dune', 10, { contracts: two, cargo: rice(5) }), 'sticky_rice', 2, 'a'), null);
	const task = (qty, list) => quest('q_ch1_02', 'salt_dune', { s2: 2 }, rice(qty), { contracts: list });
	assert.deepEqual(u(task(5, [two[0]]), 'sticky_rice', 2, 'a'), { by: 'quest', n: 4, portId: 'salt_dune' }); assert.equal(u(task(6, [two[0]]), 'sticky_rice', 2, 'a'), null); assert.deepEqual(u(task(8, two), 'sticky_rice', 2, 'a'), { by: 'contract', n: 3, portId: 'lotus_float' });
	assert.deepEqual(u(task(5, [two[0]]), 'sticky_rice', 4), { by: 'contract', n: 2, portId: 'salt_dune' }); assert.equal(u(task(6, [two[0]]), 'sticky_rice', 4), null); assert.equal(u(task(4, []), 'sticky_rice', 4), null);
});
test('trip reward: sealed, procurement, quest goods, one stock for two, other ports', ALL, () => {
	const pay = (contractList, cargo = {}, day = 10, port = 'salt_dune', base = at('lotus_float', 5)) => { const s = { ...base, contracts: contractList, cargo }, copy = JSON.stringify(s), r = contracts.tripReward(s, port, day); assert.equal(JSON.stringify(s), copy, 'the state is not touched'); return [r.coins, r.gain]; };
	const sealed = more => promise('s', { templateId: 'contract_deliver', sealed: true, fromPortId: 'lotus_float', rewardCoin: 50, ...more }), rice = (qty, cost) => ({ sticky_rice: { qty, cost } });
	assert.deepEqual(pay([]), [0, 0]);
	assert.deepEqual(pay([sealed()], {}, 20), [50, 50]); assert.deepEqual(pay([sealed()], {}, 21), [0, 0], 'late');
	assert.deepEqual(pay([sealed(), promise('p')], rice(9, 90), 10, 'lantern_wharf'), [0, 0], 'another port');
	assert.deepEqual(pay([promise('p')], rice(8, 80)), [100, 60]); assert.deepEqual(pay([promise('p')], rice(4, 41)), [100, 59]);
	assert.deepEqual(pay([promise('p')], rice(3, 30)), [0, 0]); assert.deepEqual(pay([promise('p')], rice(8, 80), 21), [0, 0]);
	const late = promise('b', { due: 18, rewardCoin: 70 }), both = [promise('a'), late];
	assert.deepEqual(pay(both, rice(7, 70)), [70, 30], 'the earlier deadline takes the stock'); assert.deepEqual(pay(both, rice(8, 80)), [170, 90]);
	assert.deepEqual(pay([promise('a', { qty: 2 }), promise('b', { due: 18, qty: 9 })], rice(4, 40)), [100, 80], 'one that cannot be filled takes nothing');
	assert.deepEqual(pay([sealed(), promise('p')], rice(4, 40)), [150, 110]);
	const task = quest('q_ch1_02', 'lotus_float', { s2: 2 });
	assert.deepEqual(pay([promise('p')], rice(7, 70), 10, 'salt_dune', task), [0, 0], '4 of 7 belong to the quest'); assert.deepEqual(pay([promise('p')], rice(8, 80), 10, 'salt_dune', task), [100, 60]);
	assert.deepEqual(pay([promise('p', { goodId: 'pearls', qty: 1 })], { pearls: { qty: 1, cost: 30 } }, 10, 'salt_dune', task), [100, 70], 'other goods are free');
});
test('trip reward is what the real landing and hand-overs pay', SAIL, () => {
	let paid = 0, missed = 0, handed = 0;
	for (const captainId of M.CAPTAINS) for (const shipId of M.SHIP_IDS) for (const portId of M.PORTS) for (let seed = 1; seed <= 25; seed++) {
		let s = at(portId, 1 + seed, { seed, shipId, captainId, trust: 100, coins: 5000 });
		for (const templateId of ['contract_rush', 'contract_deliver']) { const o = offer(s, templateId.slice(9)); if (o && !o.blocked) s = done(s, 'guild.accept', { contractId: o.contractId }).state; }
		for (const toPortId of M.neighbors(s, portId)) {
			const out = done({ ...s, encounterImmune: true }, 'voyage.castOff', { toPortId }).state, r = done(out, 'voyage.arrive'), want = contracts.tripReward(s, toPortId, r.state.day), got = r.events.filter(e => e.type === 'contractCompleted').reduce((n, e) => n + e.rewardCoin, 0);
			assert.deepEqual(want, { coins: got, gain: got }); assert.equal(r.state.coins - out.coins, got); if (got) paid++; if (r.events.some(e => e.type === 'contractFailed')) missed++;
		}
	}
	const r = M.stream(66);
	for (let i = 0; i < 500; i++) {
		const n = k => 1 + Math.floor(r() * k), list = Array.from({ length: n(3) }, (_, k) => promise(`p${k}`, { qty: n(6), due: 9 + n(6), rewardCoin: n(200) }));
		let s = at('salt_dune', 10, { contracts: list, cargo: { sticky_rice: { qty: n(16), cost: n(300) } } }); const want = contracts.tripReward(s, 'salt_dune', 10), before = { coins: s.coins, cost: s.cargo.sticky_rice.cost };
		for (const c of [...list].sort((a, b) => a.due - b.due)) { const go = act(s, 'guild.handOver', { contractId: c.contractId }); if (go.ok) { s = go.state; handed++; } }
		const coins = s.coins - before.coins; assert.deepEqual(want, { coins, gain: coins - (before.cost - (s.cargo.sticky_rice?.cost ?? 0)) });
	}
	assert.ok(paid > 100 && missed > 10 && handed > 100); console.log(`   landings paid ${paid}, with a missed one ${missed}, hand-overs ${handed}`);
});

test('goods promised elsewhere take a second press: contract and quest, mouse and Enter, five frames', { ...ALL, timeout: 300000 }, () => withHall(async open => {
	const bad = [], rice = qty => ({ sticky_rice: { qty, cost: 9 } }), order = promise('a', { qty: 2 }), other = promise('b', { qty: 3, due: 25, toPortId: 'lotus_float' });
	const cases = {
		contract: [at('salt_dune', 10, { contracts: [order, other], cargo: rice(4) }), 'guild.handOver', 2, 'A contract needs 3 at Lotus Float'],
		task: [quest('q_ch1_02', 'salt_dune', { s2: 2 }, rice(5), { contracts: [order] }), 'guild.handOver', 3, 'Your task needs 4 at Salt Dune'],
		quest: [quest('q_ch1_02', 'salt_dune', { s2: 2 }, rice(5), { contracts: [order] }), 'quest.deliver', 1, 'A contract needs 2 at Salt Dune'],
	};
	for (const [w, h] of FRAMES) {
		const page = await open(w, h, cases.contract[0]), rest = () => page.eval('__hh.getState().cargo.sticky_rice?.qty ?? 0');
		for (const [id, [state, action, left, why]] of Object.entries(cases)) for (const how of ['mouse', 'Enter', 'double']) {
			await page.show(state); const before = await rest(), b = live(action), go = async () => { if (how === 'Enter') await page.hit('Enter'); else await page.tap(spot); await sleep(60); };
			if (how === 'Enter') await page.eval(`${b}.focus()`); const spot = await page.eval(centre(b));
			await go(); const text = await page.eval(`${b}.innerText`);
			if (await rest() !== before) bad.push(`${w}x${h} ${id} ${how}: one press delivered`);
			if (!text.includes('Press again') || !text.includes(why)) bad.push(`${w}x${h} ${id} ${how}: ${text}`);
			if (!await page.eval(`${b}.contains(document.elementFromPoint(${spot}))`)) bad.push(`${w}x${h} ${id}: the button left the finger`);
			if (await page.eval(`(e => e.scrollWidth > e.clientWidth + 1)(${b})`)) bad.push(`${w}x${h} ${id}: text too wide`);
			if (how === 'double') { await go(); if (await rest() !== before) bad.push(`${w}x${h} ${id}: a double press delivered`); continue; }
			await sleep(400); await go(); if (await rest() !== left) bad.push(`${w}x${h} ${id} ${how}: after two presses ${await rest()}, not ${left}`);
		}
		await page.show(at('salt_dune', 10, { contracts: [order], cargo: rice(2) })); await page.tap(await page.eval(centre(live('guild.handOver')))); await sleep(60); if (await rest() !== 0) bad.push(`${w}x${h}: free goods need two presses`);
		bad.push(...page.problems); await page.close();
	}
	assert.deepEqual(bad, []);
}));

// ---- Round 6: contracts that cannot be kept together.
const rush = (contractId, toPortId, due, more = {}) => ({ contractId, templateId: 'contract_rush', fromPortId: 'lantern_wharf', toPortId, goodId: 'sticky_rice', qty: 5, slots: 5, sealed: true, rewardCoin: 149, trustDelta: 8, due, ...more });
/** The most contracts of a list that one route keeps: every chain of trips and every hand-over, tried one after the other. */
function mostKept(s, list) {
	const { travelDays, neighbors } = sys.routes, { speed } = sys.ship.shipStats(s), tried = new Set(), last = Math.max(...list.map(c => c.due)); let best = 0;
	const go = (port, day, stock, passed, done) => {
		if (day > last) return;
		const goods = [...new Set([...passed, ...M.GOOD_IDS.filter(g => M.isSold(s, port, g))])].sort(), key = JSON.stringify([port, day, stock, goods, done]);
		if (tried.has(key)) return;
		tried.add(key); best = Math.max(best, done.length);
		list.forEach((c, i) => {
			if (done.includes(i) || c.toPortId !== port || day > c.due) return;
			const now = [...done, i].sort();
			if (c.sealed || goods.includes(c.goodId)) go(port, day, stock, goods, now); else if (stock[c.goodId] >= c.qty) go(port, day, { ...stock, [c.goodId]: stock[c.goodId] - c.qty }, goods, now);
		});
		for (const id of neighbors(s, port)) go(id, day + travelDays(port, id, M.phaseOf(day), speed), stock, goods, done);
	};
	go(s.portId, s.day, Object.fromEntries(list.map(c => [c.goodId, (s.cargo[c.goodId]?.qty ?? 0) - (sys.quests.questNeed(s, c.goodId)?.n ?? 0)])), [], []);
	return best;
}
test('best route: as many contracts as every chain of trips tried by hand, 1,200 states', ALL, () => {
	const r = M.stream(616), pick = list => list[Math.floor(r() * list.length)], int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)); let short = 0, warned = 0;
	for (let n = 0; n < 1200; n++) {
		const s = randomState(r, { contracts: [] }), ports = M.openPorts(s), goods = [pick(M.GOOD_IDS), pick(M.GOOD_IDS)];
		const list = Array.from({ length: int(1, 5) }, (_, i) => (r() < 0.45 ? rush(`c${i}`, '', 0) : promise(`c${i}`)));
		list.forEach(c => Object.assign(c, { toPortId: pick(ports), goodId: pick(goods), qty: int(1, 6), rewardCoin: int(10, 300), due: s.day + int(0, 14) }));
		const kept = contracts.bestRoute(s, list), most = mostKept(s, list), port = pick(ports), day = s.day + int(0, 6), frozen = JSON.stringify([s, list]);
		assert.equal(kept.length, most, JSON.stringify([s.portId, s.day, list])); assert.equal(kept.length && mostKept(s, kept), kept.length);
		assert.ok(M.keepable(s, list) <= most); assert.equal(contracts.bestRoute(s, list, port, day).length, mostKept({ ...s, portId: port, day }, list)); assert.deepEqual(kept, list.filter(c => kept.includes(c)));
		// Of all sets that can be kept, the one with the earliest due days, then the earliest in the list.
		const days = set => set.map(c => list.indexOf(c) + c.due * 10).sort((a, b) => a - b), sets = Array.from({ length: 1 << list.length }, (_, bits) => list.filter((_, i) => bits >> i & 1)).filter(set => set.length === most);
		for (const set of n < 300 ? sets : []) if (days(set).some((d, i, all) => d < days(kept)[i] && all.slice(0, i).every((x, j) => x === days(kept)[j]))) assert.ok(mostKept(s, set) < most, JSON.stringify(set));
		// The advice: something is lost exactly when one more contract does not mean one more kept.
		const offered = list.at(-1), held = list.slice(0, -1), lost = contracts.costOfAccepting({ ...s, contracts: held }, offered);
		assert.equal(lost !== null, most === (held.length ? mostKept(s, held) : 0)); assert.ok(lost === null || list.includes(lost));
		assert.equal(JSON.stringify([s, list]), frozen); short += most < list.length; warned += lost !== null;
	}
	assert.ok(short > 300 && warned > 200, `${short} ${warned}`);
});
test('accepting: the two cases of the new player, goods in the hold or not, one stock for two, quest goods, consignment', ALL, () => {
	const cost = (s, c) => contracts.costOfAccepting(s, c)?.contractId ?? null, ship = { shipId: 'swallow_runner' };
	const mats = rush('mats', 'salt_dune', 32, { goodId: 'sedge_mats', rewardCoin: 94 }), kiln = rush('kiln', 'blue_kiln', 32), phone = at('lantern_wharf', 30, { ...ship, contracts: [kiln] });
	assert.equal(cost(phone, mats), 'mats'); assert.equal(cost(phone, { ...mats, due: 33, rewardCoin: 999 }), 'mats', 'the one due first is kept'); assert.equal(cost({ ...phone, contracts: [{ ...kiln, due: 33 }] }, mats), 'kiln'); assert.equal(cost(phone, { ...mats, toPortId: 'blue_kiln' }), null); assert.equal(cost(phone, { ...mats, due: 39 }), null);
	const silk = promise('silk', { goodId: 'lotus_silk', qty: 2, slots: 2, rewardCoin: 80, due: 23 }), rice = rush('rice', 'blue_kiln', 20, { fromPortId: 'lotus_float', rewardCoin: 145 });
	const desk = at('lotus_float', 16, { ...ship, coins: 51, contracts: [silk] });
	assert.equal(cost(desk, rice), 'silk'); assert.equal(cost({ ...desk, contracts: [] }, rice), null); assert.equal(cost({ ...desk, contracts: [{ ...silk, due: 40 }] }, rice), null);
	// Goods of a contract due today must be aboard; what the quest needs does not count, nor what another contract uses up.
	const have = qty => ({ sticky_rice: { qty, cost: 9 } }), one = promise('one', { due: 10 }), two = promise('two', { due: 10 }), dune = (more = {}) => at('salt_dune', 10, { ...ship, ...more });
	assert.equal(cost(dune({ cargo: have(8), contracts: [one] }), two), null); assert.equal(cost(dune({ cargo: have(7), contracts: [one] }), { ...two, rewardCoin: 50 }), 'two');
	assert.equal(cost(dune({ cargo: have(7) }), two), null); assert.equal(cost({ ...quest('q_ch1_02', 'salt_dune', { s1: 1 }, have(7)), day: 10 }, two), 'two');
	// From another port and day, as the sea map asks: list order, stable, an overdue one is out.
	const both = [kiln, mats], keep = (...from) => contracts.bestRoute(phone, both, ...from).map(c => c.contractId);
	assert.deepEqual([keep(), keep('salt_dune', 32), keep('blue_kiln', 32), keep('lantern_wharf', 33)], [['kiln'], ['mats'], ['kiln'], []]); assert.deepEqual(contracts.bestRoute(phone, [mats, kiln]), [mats]);
	// Already lost before: not the fault of the new one.
	assert.equal(cost(dune({ contracts: [{ ...one, due: 9 }] }), rush('x', 'lotus_float', 24)), null);
	const consign = rush('c', 'lotus_float', 20, { templateId: 'contract_consign', trustDelta: 2, rewardCoin: 60 }), poor = more => at('blue_kiln', 16, { coins: 5, ...more }), far = rush('far', 'salt_dune', 20);
	const direct = sys.routes.earliestArrival(poor(), 'blue_kiln', 'lotus_float', 16), there = sys.routes.earliestArrival(poor(), 'blue_kiln', 'salt_dune', 16);
	assert.equal(cost(poor({ contracts: [silk] }), { ...consign, due: direct }), null, 'no money for the silk');
	assert.equal(cost(poor({ contracts: [{ ...far, due: there }] }), { ...consign, due: direct }), 'far', 'a sealed one is really broken');
});
test('nothing is forbidden: the board, the check and the list of actions do not know about it', ALL, () => {
	const r = M.stream(66); let n = 0;
	for (let i = 0; i < 3000; i++) { const s = randomState(r); for (const o of contracts.offers(s)) { assert.deepEqual(contracts.actions['guild.accept'].check(s, o), o.blocked); n += !o.blocked && contracts.costOfAccepting(s, o) !== null; } }
	assert.ok(n > 20, `${n}`);
});
/** A real board with an open rush offer, and a contract that cannot be kept beside it. */
const rival = () => { for (let seed = 1; ; seed++) { const s = at('lantern_wharf', 13, { seed, trust: 30, coins: 900, shipId: 'swallow_runner' }), o = contracts.offers(s).find(x => x.templateId === 'contract_rush' && !x.blocked && x.toPortId === 'salt_dune'); if (o) return [s, o, sys.routes.earliestArrival(s, s.portId, 'blue_kiln', s.day)]; } };
test('an offer that costs a contract names it and takes a second press; the others one: mouse, touch, Enter, double, five frames', { ...ALL, timeout: 300000 }, () => withHall(async open => {
	const [free, o, there] = rival(), clash = { ...free, contracts: [rush('kiln', 'blue_kiln', there, { rewardCoin: 999 })] }, bad = [];
	const poor = at('blue_kiln', 13, { coins: 5, contracts: [promise('silk', { goodId: 'lotus_silk', due: 18 })] }), id = contracts.offers(poor)[0].contractId; assert.equal(contracts.offers(poor)[0].templateId, 'contract_consign');
	assert.equal(contracts.costOfAccepting(clash, o)?.contractId, 'kiln'); assert.equal(contracts.costOfAccepting(free, o), null); assert.equal(contracts.costOfAccepting(poor, contracts.offers(poor)[0]), null);
	const button = s => `[...document.querySelectorAll('${HALL} [data-action="guild.accept"]')][${contracts.offers(s).findIndex(x => x.contractId === (s === poor ? id : o.contractId))}]`, why = 'for Blue Kiln. Trust at Lantern Wharf −8';
	for (const [w, h] of FRAMES) for (const how of ['mouse', 'touch', 'Enter', 'double']) {
		const page = await open(w, h, clash, { touch: how === 'touch' }), took = async s => await page.eval('__hh.getState().contracts.length') - s.contracts.length, line = b => page.eval(`(e => e && e.getClientRects().length ? e.innerText : '')(${b}.closest('.card').querySelector('.guild-late'))`);
		for (const s of [clash, free, poor]) {
			await page.show(s); const b = button(s), spot = await page.eval(centre(b)), go = async () => { if (how === 'Enter') await page.hit('Enter'); else await page.tap(spot); await sleep(60); }, text = await line(b), name = `${w}x${h} ${how} ${s === clash ? 'clash' : s === free ? 'free' : 'consign'}`;
			if (how === 'Enter') await page.eval(`${b}.focus()`);
			if (text.includes(why) !== (s === clash) || (s !== clash && text)) bad.push(`${name}: line "${text}"`);
			await go();
			if (s !== clash) { if (await took(s) !== 1) bad.push(`${name}: one press took ${await took(s)}`); continue; }
			if (await took(s) !== 0) { bad.push(`${name}: one press accepted`); continue; }
			const now = await page.eval(`[${b}.innerText.trim(), document.getElementById(${b}.getAttribute('aria-describedby'))?.textContent ?? '']`);
			if (now[0] !== 'Press again' || !now[1].includes(why)) bad.push(`${name}: ${now}`);
			if (!await page.eval(`${b}.contains(document.elementFromPoint(${spot}))`)) bad.push(`${name}: the button left the finger`);
			if (how === 'double') { await go(); if (await took(s) !== 0) bad.push(`${name}: a double press accepted`); continue; }
			await sleep(400); await go(); if (await took(s) !== 1) bad.push(`${name}: two presses took ${await took(s)}`);
		}
		bad.push(...page.problems); await page.close();
	}
	assert.deepEqual(bad, []);
}));
test('late line and pinned hand-over: seven languages and 40% longer text; the reward is never cut by the button', { ...ALL, timeout: 300000 }, () => withHall(async open => {
	const [free, o, there] = rival(), clash = { ...free, contracts: [rush('kiln', 'blue_kiln', there, { rewardCoin: 999, goodId: 'cinnamon_bark' })] }, bad = [];
	const task = { trust: 30, shipId: 'swallow_runner', contracts: [promise('p', { qty: 1, goodId: 'pearls', due: 14 })], cargo: { pearls: { qty: 1, cost: 90 } } }, deliver = { ...quest('q_ch1_03', 'salt_dune', { s1: 1 }, {}), ...at('salt_dune', 14, task), quests: quest('q_ch1_03', 'salt_dune', { s1: 1 }).quests };
	for (const [w, h] of FRAMES) for (const query of ['&lang=en', '&lang=vi', '&lang=zh', '&lang=fr', '&lang=th', '&lang=ja', '&lang=ko', '&lang=en&pseudo=1']) {
		const page = await open(w, h, clash); await page.goto(`${await page.eval('location.origin')}${GAME_URL}?debug=1&seed=1${query}`); await page.until('window.__hh && __hh.ready.then(() => true)');
		await page.show(clash);
		const out = await page.eval(`[...document.querySelectorAll('${HALL} .guild-late:not([hidden])')].map(e => { const card = e.closest('.card').getBoundingClientRect(), r = e.getBoundingClientRect(), b = e.closest('.card').querySelector('button').getBoundingClientRect(); return [e.scrollWidth <= e.clientWidth + 1 && r.left >= card.left && r.right <= card.right + 1, b.top >= r.bottom + 4, parseFloat(getComputedStyle(e).fontSize) >= 13, b.height >= 44, !!e.querySelector('svg')].join(); })`);
		if (out.join('|') !== 'true,true,true,true,true') bad.push(`${w}x${h} ${query} line: ${out.join('|')}`);
		await page.show(deliver);
		const cut = await page.eval(`(() => { const ask = [...document.querySelectorAll('${HALL} .guild-ask')].find(e => e.querySelector('.btn--primary')); if (!ask) return ['no pinned button']; const a = ask.getBoundingClientRect(); return [...ask.closest('.card').querySelectorAll('.guild-info > p:not([hidden])')].filter(e => { const r = e.getBoundingClientRect(); return r.top < a.bottom - 1 && r.bottom > a.top + 1; }).map(e => e.textContent); })()`);
		if (cut.length && !(query.includes('pseudo'))) bad.push(`${w}x${h} ${query} covered: ${cut.join('|')}`);
		bad.push(...page.problems); await page.close();
	}
	assert.deepEqual(bad, []);
}));

// ---- Round 7: a card on the board stays what it is.
test('every action in port leaves the listed offers alone: same good, destination and due day; quantity and reward only grow, and only with a new tier', ALL, () => {
	const r = M.stream(777), pick = list => list[Math.floor(r() * list.length)], seen = { deliver: 0, opened: 0, tier: 0, grown: 0 }, bad = [];
	for (let n = 0; n < 6000 && bad.length < 5; n++) {
		const id = pick([...M.QUESTS, null]), s = randomState(r, { quest: id }), q = id && data.quests.QUESTS[id], give = q && Object.values(q.steps).find(x => x.type === 'deliver');
		if (q && r() < 0.6) {
			// A quest about to move: the last goods aboard at their port, or everything done at the port of the report.
			if (give && r() < 0.5 && M.openPorts(s).includes(give.portId)) Object.assign(s, { portId: give.portId, contracts: [], cargo: { [give.goodId]: { qty: give.target, cost: 50 } } });
			else if (id !== 'q_ch2_03' && M.openPorts(s).includes(q.turnInPortId)) { s.portId = q.turnInPortId; s.quests[id] = { state: 'ready', steps: Object.fromEntries(Object.entries(q.steps).map(([k, x]) => [k, x.target])) }; }
		} else if (r() < 0.5) Object.assign(s, { contracts: [promise('h', { fromPortId: s.portId, toPortId: s.portId, qty: 1, slots: 1, due: s.day + 3 })], cargo: { sticky_rice: { qty: 7, cost: 9 } }, trust: { ...s.trust, [s.portId]: pick([3, 14, 19, 46, 96]) } });
		const before = contracts.offers(s);
		for (const a of legalActions(s)) {
			if (a.type === 'voyage.castOff') continue;
			const now = act(s, a.type, a).state, up = trust.tierAt(now) !== trust.tierAt(s);
			seen.deliver += a.type === 'quest.deliver'; seen.opened += M.openPorts(now).length > M.openPorts(s).length; seen.tier += up;
			for (const o of contracts.offers(now)) {
				const old = before.find(x => x.contractId === o.contractId); if (!old) continue;
				const { blocked: b1, qty: q1, slots: s1, rewardCoin: c1, ...was } = old, { blocked: b2, qty: q2, slots: s2, rewardCoin: c2, ...is } = o, same = q1 === q2 && s1 === s2 && c1 === c2;
				if (JSON.stringify(was) !== JSON.stringify(is) || !(same || (up && q2 >= q1 && s2 >= s1 && c2 >= c1))) bad.push(`${a.type} at ${s.portId}, day ${s.day}, seed ${s.seed}, quest ${id}: ${old.goodId} x${q1} for ${old.toPortId}, ${c1} -> ${o.goodId} x${q2} for ${o.toPortId}, ${c2}`);
				seen.grown += !same;
			}
		}
	}
	assert.deepEqual(bad, []); assert.ok(seen.deliver > 300 && seen.opened > 100 && seen.tier > 300 && seen.grown > 300, JSON.stringify(seen));
});
