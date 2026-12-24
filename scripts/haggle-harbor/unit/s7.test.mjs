// Owned by QA. S7-1, S7-2: ships-upgrades, ECONOMY_TABLES section 6, GLOSSARY. Run: node --test scripts/haggle-harbor/unit/s7.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doc, load } from '../lib/paths.mjs';
import * as M from '../lib/model.mjs';
import { PORT_RULES, act, data, done, event, finished, needs, omit, randomState, refused, sys } from '../lib/rig.mjs';

const { ship } = sys, ALL = needs(7, ...PORT_RULES), STAT = { upg_hull: 'hull', upg_sail: 'speed', upg_hold: 'hold', upg_cannon: 'firepower' };
const near = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-9, `${label}: ${a}, expected ${b}`);

finished(7);
test('S7-1 3 ships, 4 branches, 4 levels: 48 cells and every mix', () => {
	for (const [id, s] of Object.entries(M.SHIPS)) assert.deepEqual({ ...data.ships.SHIPS[id] }, { price: s.price, hull: s.hull, speed: s.speed, hold: s.hold, firepower: s.firepower, upkeep: s.upkeep, repairRate: s.repair });
	for (const shipId of M.SHIP_IDS) for (let mix = 0; mix < 256; mix++) {
		const up = Object.fromEntries(Object.keys(STAT).map((id, i) => [id, (mix >> (2 * i)) & 3])), want = M.stats(shipId, up), got = ship.statsFor(shipId, up);
		for (const k of Object.values(STAT)) near(got[k], want[k], `${shipId} ${JSON.stringify(up)} ${k}`);
	}
	assert.deepEqual(M.stats('reed_skiff', { upg_hull: 1, upg_sail: 0, upg_hold: 0, upg_cannon: 0 }).hull, 92);
});
test('S7-1 twelve steps cost 13,530, each at its price and tier', ALL, () => {
	let s = M.makeState({ quest: null, trust: 50, coins: 13_530 });
	for (const level of [1, 2, 3]) for (const id of Object.keys(STAT)) {
		const q = ship.upgradeQuote(s, id), price = M.UPGRADES[id].price[level];
		assert.deepEqual([q.level, q.cost, q.blocked], [level - 1, price, null]); near(q.from, M.shipStats(s)[STAT[id]], id); near(q.to, M.stats(s.shipId, { ...s.upgrades, [id]: level })[STAT[id]], id);
		const r = done(s, 'shipyard.upgrade', { upgradeId: id }); assert.equal(s.coins - r.state.coins, price); assert.deepEqual(event(r, 'upgradeBought'), { type: 'upgradeBought', upgradeId: id, level }); s = r.state;
	}
	assert.equal(s.coins, 0); assert.equal(s.hull, M.shipStats(s).hull, 'a sound hull stays sound');
	for (const id of Object.keys(STAT)) refused(s, 'shipyard.upgrade', { upgradeId: id }, 'maxed');
	for (const shipId of ['whale_barge', 'swallow_runner', 'reed_skiff']) { s = done({ ...s, coins: 99_999 }, 'shipyard.swap', { shipId }).state; assert.deepEqual(s.upgrades, { upg_hull: 3, upg_sail: 3, upg_hold: 3, upg_cannon: 3 }); assert.equal(s.hull, M.shipStats(s).hull); }
});
test('S7-1 the tier counts at the docked port only', ALL, () => {
	const s = M.makeState({ quest: null, coins: 9999, trust: { lotus_float: 100 }, upgrades: { upg_hull: 1, upg_sail: 2 } });
	refused(s, 'shipyard.upgrade', { upgradeId: 'upg_hull' }, 'needTier', { tierId: 'trust_regular' }); refused(s, 'shipyard.upgrade', { upgradeId: 'upg_sail' }, 'needTier', { tierId: 'trust_friend' });
	done(s, 'shipyard.upgrade', { upgradeId: 'upg_cannon' });
	for (const upgradeId of ['upg_hull', 'upg_sail']) done({ ...s, portId: 'lotus_float' }, 'shipyard.upgrade', { upgradeId });
	refused({ ...s, coins: M.UPGRADES.upg_cannon.price[1] - 7 }, 'shipyard.upgrade', { upgradeId: 'upg_cannon' }, 'needCoins', { n: 7 });
	for (const bad of ['upg_x', '__proto__', null]) { refused(s, 'shipyard.upgrade', { upgradeId: bad }, 'invalid'); refused(s, 'shipyard.swap', { shipId: bad }, 'invalid'); }
});
test('S7-1 upg_hull on 50/80 gives 62/92', ALL, () => { const r = done({ ...M.makeState({ coins: 999 }), hull: 50 }, 'shipyard.upgrade', { upgradeId: 'upg_hull' }).state; assert.deepEqual([r.hull, ship.shipStats(r).hull], [62, 92]); });
test('S7-1 repair', ALL, () => {
	const s = M.makeState({ shipId: 'whale_barge', coins: 50 }); s.hull -= 100;
	assert.deepEqual(ship.repairQuote(s), { n: 40, cost: 50, blocked: null });
	const r = done(s, 'shipyard.repair'); assert.deepEqual([r.state.hull - s.hull, r.state.coins], [40, 0]); assert.deepEqual(event(r, 'shipRepaired'), { type: 'shipRepaired', hullBefore: s.hull, hullAfter: s.hull + 40 });
	refused(M.makeState(), 'shipyard.repair', {}, 'hullSound'); refused({ ...s, coins: 0 }, 'shipyard.repair', {}, 'needCoins');
	const x = M.stream(71);
	for (let i = 0; i < 2000; i++) {
		const t = randomState(x), rate = M.SHIPS[t.shipId].repair, missing = M.shipStats(t).hull - t.hull, n = M.ceilE(missing * rate) <= t.coins ? missing : M.floorE(t.coins / rate), q = ship.repairQuote(t);
		assert.deepEqual([q.n, q.cost, q.blocked === null], [n, M.ceilE(n * rate), n > 0], `state ${i}`); assert.ok(q.cost <= t.coins);
	}
});
test('S7-1 six swaps, there and back again, too much cargo', ALL, () => {
	for (const from of M.SHIP_IDS) for (const to of M.SHIP_IDS) {
		const s = M.makeState({ shipId: from, coins: 9000 }), cost = M.SHIPS[to].price - Math.floor(0.6 * M.SHIPS[from].price + 1e-6);
		if (from === to) { refused(s, 'shipyard.swap', { shipId: to }); continue; }
		const q = ship.swapQuote(s, to), r = done({ ...s, hull: 1 }, 'shipyard.swap', { shipId: to }); assert.equal(q.cost, cost); assert.equal(q.stats.hold, M.SHIPS[to].hold); assert.deepEqual([r.state.coins, r.state.shipId, r.state.hull], [9000 - cost, to, M.SHIPS[to].hull]); assert.deepEqual(event(r, 'shipChanged'), { type: 'shipChanged', fromShipId: from, toShipId: to });
		if (cost > 0) refused({ ...s, coins: cost - 1 }, 'shipyard.swap', { shipId: to }, 'needCoins', { n: 1 });
	}
	const s = M.makeState({ coins: 1000 }); assert.equal(1000 - done(done(s, 'shipyard.swap', { shipId: 'swallow_runner' }).state, 'shipyard.swap', { shipId: 'reed_skiff' }).state.coins, 480);
	const full = M.makeState({ shipId: 'swallow_runner', cargo: { fish_sauce: { qty: 25, cost: 1 } } }); refused(full, 'shipyard.swap', { shipId: 'reed_skiff' }, 'tooMuchCargo', { n: 5 });
	const consign = M.consign(M.makeState({ shipId: 'swallow_runner', coins: 0 })); refused({ ...full, cargo: { fish_sauce: { qty: 15, cost: 1 } }, contracts: [consign] }, 'shipyard.swap', { shipId: 'reed_skiff' }, 'tooMuchCargo', { n: 3 });
});
test('S7 2,000 random swaps touch nothing but ship, coins and hull', ALL, () => {
	const r = M.stream(72); let swaps = 0;
	for (let i = 0; i < 2000; i++) {
		const s = randomState(r, i % 2 ? { coins: 50_000 } : {}), shipId = M.SHIP_IDS[i % 3]; if (shipId === s.shipId) continue;
		const x = act(s, 'shipyard.swap', { shipId }), over = M.used(s) - M.stats(shipId, s.upgrades).hold; if (over > 0) { assert.deepEqual([x.ok, x.reason, x.data?.n], [false, 'tooMuchCargo', over]); continue; }
		if (!x.ok) { assert.equal(x.reason, 'needCoins'); continue; } swaps++; assert.deepEqual(omit(x.state, 'shipId', 'coins', 'hull'), omit(s, 'shipId', 'coins', 'hull'), `state ${i}: cargo, sealed goods and the rest stay`); assert.equal(s.coins - x.state.coins, ship.swapQuote(s, shipId).cost);
	}
	assert.ok(swaps > 300, `${swaps} swaps`);
});
test('S7 a weak hull is below 35%', () => {
	for (const [hull, weak] of [[27, true], [28, false], [80, false], [1, true]]) assert.equal(ship.hullWeak({ ...M.makeState(), hull }), weak, `${hull}/80`);
});
test('S7-2 84 names in 7 languages; English and Vietnamese as in GLOSSARY', async () => {
	const { TEXT } = await load('i18n/index.js'), names = TEXT.names, ids = Object.keys(names);
	assert.equal(ids.length, 84); assert.deepEqual(ids.filter(id => names[id].length !== 7 || names[id].some(x => !x?.trim())), []);
	// Every line that holds the ID in backticks; the two names stand next to it in cells, or in prose as "**Vietnamese** / English / `id`".
	const lines = doc('GLOSSARY.md').split(/\r?\n/), bad = []; let compared = 0;
	for (const id of ids) {
		const own = lines.filter(l => l.includes(`\`${id}\``) || l.includes(`\`${id.replace(/^name\./, '')}\``)).map(l => l.split(/\||\*\*| \/ |[:;,(—]/).map(c => c.replace(/[`*]/g, '').trim()));
		if (!own.length) bad.push(`${id} is not in GLOSSARY`); else if (own.some(cells => names[id].slice(0, 2).every(n => cells.includes(n) || n.split(': ').every(part => cells.includes(part))))) compared++; else bad.push(`${id}: ${names[id].slice(0, 2).join(' / ')} is not what GLOSSARY says: ${own.map(c => c.join('|').slice(0, 80)).join(' ## ')}`);
	}
	assert.deepEqual(bad, []); assert.equal(compared, 84);
	// Every name in its own script, except names that stay English on purpose.
	const script = { 2: /[\u4e00-\u9fff]/, 4: /[\u0e00-\u0e7f]/, 5: /[\u3040-\u30ff\u4e00-\u9fff]/, 6: /[\uac00-\ud7af]/ };
	assert.deepEqual(ids.filter(id => id !== 'name.game_title').flatMap(id => Object.entries(script).filter(([i, re]) => !re.test(names[id][i])).map(([i]) => `${id} language ${i}: ${names[id][i]}`)), []);
	for (const lang of [0, 1, 2, 3, 4, 5, 6]) { const goods = [...M.GOOD_IDS, ...M.PORTS].map(id => names[`name.${id}`][lang]); assert.equal(new Set(goods).size, goods.length, 'two goods or ports share a name'); }
});
