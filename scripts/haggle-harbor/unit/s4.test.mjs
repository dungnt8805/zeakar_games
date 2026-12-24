// Owned by QA. S4-1, S4-2: ASSET_LIST, port-services sections 3 and 4, SCREEN_SPECS section 3. Likeness to qa/reference/style-sheet.png needs eyes.
// Run: node --test scripts/haggle-harbor/unit/s4.test.mjs
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { test } from 'node:test';
import { doc, GAME, gameFiles, load } from '../lib/paths.mjs';
import * as M from '../lib/model.mjs';
import { createCampaign, data, finished, needs, PORT_RULES, randomState, run, sys } from '../lib/rig.mjs';

const { ledger, ports } = sys, ALL = needs(4, ...PORT_RULES, 'sys/contracts'), { draw } = await load('art/draw.js'), glossary = doc('GLOSSARY.md');
const ids = re => [...new Set([...glossary.matchAll(re)].map(m => m[1]))], ICONS = [...new Set(doc('design/ASSET_LIST.md').match(/ico_[a-z_0-9]+/g))];
const FACES = [...M.CAPTAINS, ...ids(/`(npc_[a-z_]+)`/g)], BADGES = ['silver_net_guild', 'copper_star_house', 'lantern_wardens', 'black_wave_band'], SHIPS = [...M.SHIP_IDS, ...Object.keys(M.ENEMIES)];
/** Problems of one picture: well-formed markup, right viewBox, no broken numbers, nothing loaded from outside. */
function inspect(name, text, box) {
	const out = [], open = [];
	if (typeof text !== 'string' || !/^<svg [^>]*>[\s\S]*<\/svg>$/.test(text.trim())) return [`${name} is not an svg`];
	if (box && !text.includes(`viewBox="${box}"`)) out.push(`${name}: viewBox is ${text.match(/viewBox="([^"]*)"/)?.[1]}, expected ${box}`);
	if (/undefined|NaN|Infinity|null|\[object/.test(text)) out.push(`${name} holds a broken value`); if (/<(script|image|foreignObject)|href=|url\(|on\w+=/i.test(text)) out.push(`${name} loads or runs something`);
	for (const [, close, tag, , self] of text.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<>]*")*)\s*(\/?)>/g)) if (close) { if (open.pop() !== tag) out.push(`${name}: </${tag}> does not match`); } else if (!self) open.push(tag);
	if (open.length) out.push(`${name}: <${open.at(-1)}> is not closed`); if (text.replace(/<\/?[a-zA-Z]+(?:\s+[\w:-]+="[^"<>]*")*\s*\/?>/g, '').includes('<')) out.push(`${name}: bad tag`);
	for (const [, d] of text.matchAll(/ d="([^"]*)"/g)) if (!/^\s*[Mm][-\d\s.,a-zA-Z]*$/.test(d) || /[^MmLlHhVvCcSsQqTtAaZz\d\s.,+-]/.test(d)) out.push(`${name}: bad path ${d.slice(0, 40)}`);
	return out;
}

finished(4);
test('S4-1 the 92 pictures of ASSET_LIST section 1', () => {
	assert.deepEqual([M.GOOD_IDS.length, BADGES.length, SHIPS.length, FACES.length, ICONS.length], [10, 4, 7, 7, 49]); const seen = new Map(), out = [];
	const add = (name, text, box) => { out.push(...inspect(name, text, box)); if (/<text/.test(text) && !name.startsWith('logo')) out.push(`${name} is still the placeholder`); if (seen.has(text)) out.push(`${name} is the same picture as ${seen.get(text)}`); seen.set(text, name); };
	for (const id of M.GOOD_IDS) add(id, draw.good(id), '0 0 48 48'); for (const id of BADGES) add(id, draw.badge(id), '0 0 48 48'); for (const id of [...FACES, 'ledger']) add(id, draw.face(id), '0 0 96 96');
	for (const id of SHIPS) { const box = id === 'black_wave_flagship' ? '0 0 240 180' : '0 0 160 120'; add(id, draw.ship(id), box); out.push(...inspect(`${id} dark`, draw.ship(id, true), box)); if (draw.ship(id, true) === draw.ship(id)) out.push(`${id} has no light outline for storms`); }
	for (const id of M.PORTS) { for (const p of M.PHASES) add(`${id} ${p}`, draw.port(id, p), '0 0 360 220'); add(`mark ${id}`, draw.mark(id)); assert.match(draw.mark(id), /viewBox="\S+ \S+ 88 76"/); }
	for (const p of M.PHASES) add(`map ${p}`, draw.map(p), '0 0 480 360'); for (const n of [1, 2, 3, 4]) add(`trust ${n}`, draw.trust(n), '0 0 72 20'); add('logo', draw.logo(), '0 0 160 120'); add('cover', draw.cover(), '0 0 360 189');
	for (const id of ICONS) { add(id, draw.icon(id, 24), '0 0 24 24'); assert.match(draw.icon(id, 32), /width="32"/); }
	assert.deepEqual(out, []); assert.equal(10 + 4 + 7 + 8 + 5 + 5 + 1 + 1 + 1 + 1 + ICONS.length, 92);
});
test('S4-1 unknown IDs give the placeholder, odd arguments never throw', () => {
	for (const id of ['zzz', '', null, undefined, 7, 'constructor', '__proto__', 'toString']) for (const [kind, box] of [['good', '0 0 48 48'], ['badge', '0 0 48 48'], ['face', '0 0 96 96'], ['port', '0 0 360 220'], ['ship', '0 0 160 120'], ['icon', '0 0 24 24'], ['mark', null]]) { const t = draw[kind](id); assert.match(t, /<text/, `${kind} ${id}`); if (box) assert.ok(t.includes(`viewBox="${box}"`), `${kind} ${id}`); }
	assert.ok(!draw.good('<img src=x>').includes('<img')); assert.equal(draw.port('salt_dune', 'x'), draw.port('salt_dune', 'phase_south_wind')); assert.equal(draw.map('x'), draw.map('phase_south_wind')); assert.equal(draw.trust(0), draw.trust(1)); assert.equal(draw.trust(9), draw.trust(4));
});
test('S4-1 art/ is at most 45 KB', () => { const size = gameFiles().filter(f => f.startsWith('art/')).reduce((n, f) => n + statSync(`${GAME}/${f}`).size, 0); assert.ok(size <= 45 * 1024, `${size} bytes`); });
test('S4 ports: data and when they open', () => {
	const row = { blue_kiln: 0, agar_bay: 0, lantern_wharf: 1, lotus_float: 2, salt_dune: 2 };
	for (const p of M.PORTS) { const d = data.ports.PORTS[p]; assert.equal(d.row, row[p], p); assert.deepEqual([...d.makes].sort(), M.GOOD_IDS.filter(g => M.GOODS[g].madeAt === p).sort()); assert.ok(BADGES.includes(d.factionId)); }
	for (const quest of [...M.QUESTS, null]) for (const ready of [false, true]) { const s = M.makeState({ quest, ready }); for (const p of M.PORTS) assert.equal(ports.isOpen(s, p), M.isOpen(s, p), `${p} at ${quest}`); assert.deepEqual(ports.openPorts(s), M.openPorts(s)); }
});
test('S4-2 the price book: noted prices, old ones, best port, cargo value, promises', ALL, () => {
	const r = M.stream(41);
	for (let i = 0; i < 400; i++) {
		const s = randomState(r), noted = run(d => ledger.recordPort(d), s).state; assert.deepEqual(noted.ledger[s.portId], Object.fromEntries(M.GOOD_IDS.map(g => [g, { sell: M.bid(s, s.portId, g), day: s.day, source: 'seen' }])));
		for (const p of M.openPorts(s)) if (r() < 0.7) s.ledger[p] = Object.fromEntries(M.GOOD_IDS.filter(() => r() < 0.8).map(g => [g, { sell: 1 + Math.floor(r() * 200), day: Math.max(1, s.day - Math.floor(r() * 12)), source: 'seen' }]));
		let first = s.day; while (first > 1 && M.phaseOf(first - 1) === M.phaseOf(first)) first--;
		for (const g of M.GOOD_IDS) { assert.deepEqual(ledger.bestKnown(s, g), M.bestKnown(s, g), `state ${i} ${g}`); for (const p of M.PORTS) assert.equal(ledger.isOld(s, p, g), Boolean(s.ledger[p]?.[g]) && s.ledger[p][g].day < first); }
		for (const p of M.PORTS) { assert.equal(ledger.cargoEstimate(s, p), M.estimate(s, p), `state ${i} ${p}`); const day = s.day + Math.floor(r() * 9); assert.equal(ledger.cargoEstimate(s, p, day), M.estimate(s, p, day), `state ${i} ${p} on day ${day}`); assert.equal(ledger.cargoEstimate({ ...s, seed: s.seed ^ 77 }, p, day), M.estimate(s, p, day), 'the estimate reads a hidden price'); }
		const list = ledger.promises(s); assert.deepEqual(list.map(x => x.due), [...s.contracts.map(c => c.due), ...Object.values(s.debts).map(d => d.due)].sort((a, b) => a - b)); for (const x of list) if (x.kind === 'debt') assert.equal(x.amount, s.debts[x.portId].amount); else assert.equal(x.portId, s.contracts.find(c => c.contractId === x.contractId).toPortId);
	}
});
test('S4-2 a price noted during a fair is not promised after it', ALL, () => {
	let seen = 0;
	for (const portId of M.PORTS) for (const goodId of M.GOOD_IDS) for (const noted of [5, 15, 25]) for (const now of [33, 43, 53]) {
		const s = M.makeState({ quest: null, portId: M.neighbors(M.makeState({ quest: null }), portId)[0], day: now, cargo: { [goodId]: { qty: 1, cost: 0 } } }); s.ledger = { [portId]: { [goodId]: { sell: 135, day: noted, source: 'seen' } } };
		const buys = d => M.fairAt(portId, d) === M.GOODS[goodId].cat && M.GOODS[goodId].madeAt !== portId, want = buys(noted) === buys(now) ? 135 : buys(noted) ? 100 : 182; if (want === 100) seen++;
		assert.equal(ledger.cargoEstimate(s, portId), want, `${portId} ${goodId} noted ${noted}, day ${now}`); assert.equal(ledger.bestKnown(s, goodId)?.portId ?? null, buys(noted) && !buys(M.earliest(s, portId)) ? null : portId, `best price ${portId} ${goodId} noted ${noted}, day ${now}`); assert.equal(s.ledger[portId][goodId].sell, 135);
	}
	assert.ok(seen > 5);
});
test('S4-2 goods the quest needs are not offered for sale nor counted as profit', ALL, () => {
	const rice = (qty, more = {}) => M.makeState({ quest: 'q_ch1_02', portId: 'lotus_float', coins: 500, cargo: { sticky_rice: { qty, cost: 0 } }, ...more }), sell = s => ports.portCards(s).find(c => c.kind === 'sell') ?? null;
	const price = s => { s.ledger.salt_dune = { sticky_rice: { sell: 100, day: 1, source: 'seen' } }; return ledger.cargoEstimate(s, 'salt_dune'); }, sum = n => Array.from({ length: n }, (_, i) => M.floorE(100 * (1 - i / M.GOODS.sticky_rice.depth))).reduce((a, b) => a + b, 0);
	for (const portId of M.openPorts(rice(6))) assert.equal(sell(rice(6, { portId })), null, `six sacks at ${portId}`);
	assert.equal(price(rice(6)), null); assert.equal(price(rice(9)), sum(3)); const half = rice(6); half.quests.q_ch1_02.steps.s2 = 4; assert.equal(price(half), sum(4), 'two still needed');
	const free = rice(6); free.quests = M.questsAt(null); assert.equal(price(free), sum(6), 'free trade'); assert.ok(sell(rice(12))?.params.goodId === 'sticky_rice', 'the rest may be offered');
});
test('S4-2 goods an accepted contract needs are not offered for sale nor counted as profit', ALL, () => {
	const c = (more = {}) => ({ contractId: 'a', templateId: 'contract_procure', fromPortId: 'lantern_wharf', toPortId: 'blue_kiln', goodId: 'sea_salt', qty: 7, due: 19, rewardCoin: 200, trustDelta: 6, sealed: false, slots: 0, ...more });
	const at = (qty, contracts, more = {}) => M.makeState({ quest: null, portId: 'lotus_float', day: 5, coins: 500, cargo: { sea_salt: { qty, cost: 0 } }, contracts, ...more }), sell = s => ports.portCards(s).find(x => x.kind === 'sell') ?? null;
	const price = s => { s.ledger.agar_bay = { sea_salt: { sell: 100, day: 1, source: 'seen' } }; return ledger.cargoEstimate(s, 'agar_bay'); }, sum = n => Array.from({ length: n }, (_, i) => M.floorE(100 * (1 - i / M.GOODS.sea_salt.depth))).reduce((a, b) => a + b, 0);
	for (const portId of M.PORTS) assert.equal(sell(at(7, [c()], { portId })), null, `seven promised at ${portId}`); assert.equal(price(at(7, [c()])), null);
	assert.equal(price(at(9, [c()])), sum(2)); assert.equal(price(at(9, [c({ qty: 4 }), c({ contractId: 'b', qty: 3, due: 22, toPortId: 'agar_bay' })])), sum(2), 'two contracts add up');
	assert.equal(price(at(7, [c({ due: 5, toPortId: 'lotus_float' })])), null, 'the due day itself still counts in its own port'); assert.equal(price(at(7, [c({ due: 5 })])), sum(7), 'round 5: nobody can be in blue_kiln today'); assert.equal(price(at(7, [c({ due: 4, toPortId: 'lotus_float' })])), sum(7), 'past the due day'); assert.equal(price(at(7, [c({ goodId: 'pearls' })])), sum(7), 'another good');
	assert.ok(M.PORTS.some(portId => sell(at(7, [], { portId }))), 'without a contract some port offers them');
});
test('S4-2 the price book of a new campaign', ALL, () => { const s = createCampaign({ captainId: 'captain_mai', seed: 3 }); assert.deepEqual(Object.keys(s.ledger).sort(), ['lantern_wharf', 'lotus_float']); assert.deepEqual(s.ledger.lantern_wharf, Object.fromEntries(M.GOOD_IDS.map(g => [g, { sell: M.bid(s, 'lantern_wharf', g), day: 1, source: 'seen' }]))); assert.deepEqual(s.ledger.lotus_float, { fish_sauce: { sell: 20, day: 1, source: 'rumor' } }); });
test('S4-2 suggestion cards on eight sample states', ALL, () => {
	const at = (more = {}) => M.makeState({ quest: null, portId: 'lantern_wharf', day: 13, coins: 500, ...more }), cards = s => ports.portCards(s).map(c => c.kind), debt = { lantern_wharf: { principal: 100, amount: 105, due: 20, latePenalties: 0, day: 1 } };
	const gain = { cargo: { pearls: { qty: 2, cost: 0 } } }, offer = { ...M.board(M.makeState({ quest: null, portId: 'lantern_wharf', day: 13 })).find(o => o.templateId === 'contract_procure'), slots: 0 }, weak = s => ({ ...s, hull: 20 });
	assert.deepEqual(cards(at()), ['sail'], 'nothing to do'); assert.deepEqual(cards(at({ debts: debt })), ['debt']); assert.deepEqual(cards(at(gain)), ['sell']); assert.deepEqual(cards(at({ cargo: { pearls: { qty: 2, cost: 9999 } } })), ['sail'], 'a loss is not suggested');
	assert.deepEqual(cards(weak(at())), ['hull']); assert.deepEqual(cards(at({ quest: 'q_ch1_01', day: 1, coins: 300 })), ['quest', ...(M.fairAt('lantern_wharf', 1) ? ['fair'] : [])]);
	const hand = at({ contracts: [offer], cargo: { [offer.goodId]: { qty: offer.qty, cost: 99999 } } }); assert.equal(cards(hand)[0], 'handover');
	const fair = M.PORTS.map(p => [p, [1, 11, 21].find(d => M.fairAt(p, d))]).find(([, d]) => d), busy = weak(M.makeState({ quest: null, portId: fair[0], day: fair[1], ...gain, debts: { [fair[0]]: debt.lantern_wharf } })); assert.deepEqual(cards(busy), ['debt', 'sell', 'fair', 'hull'], 'order'); assert.deepEqual(cards(weak(M.makeState({ quest: 'q_ch2_02', portId: fair[0], day: fair[1], ...gain, debts: { [fair[0]]: debt.lantern_wharf } }))), ['debt', 'sell', 'quest', 'fair'], 'at most four');
	const best = ports.portCards(at({ cargo: { pearls: { qty: 2, cost: 0 }, sea_salt: { qty: 1, cost: 0 } } })).find(c => c.kind === 'sell'); assert.equal(best.to, 'screen_market'); assert.equal(best.params.goodId, 'pearls');
});
test('S4-2 cheapest and dearest port of a line: only when two noted prices differ', ALL, () => {
	const r = M.stream(97);
	for (let i = 0; i < 1500; i++) {
		const s = randomState(r), g = M.GOOD_IDS[i % 10]; s.ledger = {}; for (const p of M.PORTS) if (r() < 0.6) s.ledger[p] = { [g]: { sell: 10 + Math.floor(r() * 5), day: s.day, source: 'seen' } };
		const known = M.PORTS.filter(p => s.ledger[p]?.[g]), prices = known.map(p => s.ledger[p][g].sell), low = Math.min(...prices), high = Math.max(...prices), row = ledger.priceRow(s, g); assert.deepEqual(Object.keys(row.cells).sort(), [...known].sort());
		if (known.length < 2 || low === high) assert.deepEqual([row.low, row.high], [null, null]); else assert.deepEqual([s.ledger[row.low][g].sell, s.ledger[row.high][g].sell], [low, high], `state ${i}`);
	}
});
test('S4-2 noted prices follow a trade and a new tier at this port, not at another one', ALL, () => {
	const now = s => Object.fromEntries(M.GOOD_IDS.map(g => [g, { sell: M.bid(s, s.portId, g), day: s.day, source: 'seen' }])), s = M.makeState({ quest: null, portId: 'salt_dune', day: 13, trust: 19 }), at = (portId, over = {}) => run((d, emit) => ledger.onEvent(d, { type: 'trustChanged', portId, before: 19, after: 25, reason: 'contract' }, emit), { ...s, trust: { ...s.trust, salt_dune: 25 }, ...over }).state;
	assert.deepEqual(at('salt_dune').ledger.salt_dune, now({ ...s, trust: { ...s.trust, salt_dune: 25 } })); assert.deepEqual(at('blue_kiln').ledger, s.ledger, 'another port'); assert.deepEqual(run((d, emit) => ledger.onEvent(d, { type: 'rumorHeard' }, emit), s).state.ledger, s.ledger, 'another event');
	for (const type of ['goodsBought', 'goodsSold']) assert.deepEqual(run((d, emit) => ledger.onEvent(d, { type }, emit), s).state.ledger.salt_dune, now(s), type);
});
test('S4-2 the task card leads to the place of the first open step (SCREEN_SPECS section 3)', ALL, () => {
	const go = (quest, steps, more = {}) => { const s = M.makeState({ quest, coins: 500, ...more }); Object.assign(s.quests[quest].steps, steps); const c = ports.portCards(s).find(x => x.kind === 'quest'); return [c.to, c.params]; }, map = portId => ['screen_sea_map', { portId }], hall = ['screen_guild_hall', {}], book = ['screen_ledger', { tab: 'journey' }];
	const table = [
		[['q_ch1_01', {}, { portId: 'lantern_wharf' }], ['screen_market', { goodId: 'fish_sauce' }]], [['q_ch1_01', {}, { portId: 'salt_dune' }], map('lantern_wharf')], [['q_ch1_01', { s1: 5 }, { portId: 'lantern_wharf' }], map('lotus_float')], [['q_ch1_01', { s1: 5 }, { portId: 'lotus_float' }], ['screen_market', {}]],
		[['q_ch1_02', {}, { portId: 'lantern_wharf' }], hall], [['q_ch1_02', { s1: 2 }, { portId: 'lantern_wharf' }], map('salt_dune')], [['q_ch1_02', { s1: 2 }, { portId: 'salt_dune', cargo: { sticky_rice: { qty: 6, cost: 60 } } }], hall],
		[['q_ch1_03', {}, { portId: 'lantern_wharf' }], map('blue_kiln')], [['q_ch2_02', {}, { portId: 'lantern_wharf' }], book], [['q_ch2_03', {}, { portId: 'lantern_wharf' }], book],
	];
	for (const [args, want] of table) assert.deepEqual(go(...args), want, JSON.stringify(args));
	const ready = M.makeState({ quest: 'q_ch1_02', ready: true, portId: 'salt_dune' }); assert.deepEqual(ports.portCards(ready).find(c => c.kind === 'quest').to, 'screen_guild_hall'); const away = M.makeState({ quest: 'q_ch1_02', ready: true, portId: 'lotus_float' }); assert.deepEqual(ports.portCards(away).find(c => c.kind === 'quest').params, { portId: 'salt_dune' });
});
test('S4-2 the hand-over card names a contract that can be handed over, nearest due day first', ALL, () => {
	const c = (contractId, goodId, due, qty = 2, toPortId = 'lantern_wharf') => ({ contractId, templateId: 'contract_procure', fromPortId: 'salt_dune', toPortId, goodId, qty, due, rewardCoin: 50, trustDelta: 6, sealed: false, slots: 0 }), s = over => M.makeState({ quest: null, portId: 'lantern_wharf', day: 13, cargo: { pearls: { qty: 2, cost: 9999 }, sea_salt: { qty: 2, cost: 9999 } }, ...over });
	assert.equal(ports.readyContract(s({ contracts: [c('a', 'pearls', 20), c('b', 'sea_salt', 16)] })).contractId, 'b'); assert.equal(ports.readyContract(s({ contracts: [c('a', 'pearls', 20), c('b', 'sea_salt', 16, 3)] })).contractId, 'a', 'missing goods'); assert.equal(ports.readyContract(s({ contracts: [c('a', 'pearls', 20, 2, 'salt_dune')] })), null, 'another port');
});
