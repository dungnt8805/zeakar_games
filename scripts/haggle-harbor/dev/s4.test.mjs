// Stream 4: art library, ports, price book, screen_port, screen_ledger. Run: node --test scripts/haggle-harbor/dev/s4.test.mjs
// The browser half needs Chrome or Edge (CHROME_PATH) and is skipped, by name, on a machine without one.
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { GAME_URL, launch, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { GAME, load } from '../lib/paths.mjs';

const I = await load('core/ids.js'), { draw, placeholder, scenery } = await load('art/draw.js');
const { PORTS } = await load('data/ports.js'), P = await load('sys/ports.js'), L = await load('sys/ledger.js');
const { GOODS } = await load('data/goods.js'), { FAIRS } = await load('data/calendar.js'), { QUESTS } = await load('data/quests.js'), { quoteSell } = await load('sys/market.js');
const { dispatch } = await load('core/game.js'), { createCampaign } = await load('core/state.js');
const port = await load('screens/port.js'), ledger = await load('screens/ledger.js'), { default: words } = await load('i18n/port.js').then(m => ({ default: Object.values(m)[0] }));

const contract = (templateId, toPortId, goodId, qty, due, sealed = false) => ({ contractId: `salt_dune|${due}|${templateId}`, templateId, fromPortId: 'salt_dune', toPortId, goodId, qty, slots: sealed ? qty * M.GOODS[goodId].bulk : 0, sealed, rewardCoin: 100, trustDelta: 6, due });
const debt = (due, day) => ({ principal: 100, amount: 105, due, latePenalties: 0, day });
/** Late game at Salt Dune, both endings open, 4 of 5 ports at Regular. */
function finale(change = {}) {
	const s = M.makeState({ quest: 'q_ch2_03', day: 25, portId: 'salt_dune', shipId: 'swallow_runner', coins: 2400, hull: 20,
		trust: { lantern_wharf: 55, lotus_float: 101, salt_dune: 22, blue_kiln: 30, agar_bay: 14 }, upgrades: { upg_cannon: 2, upg_hull: 1 },
		cargo: { blue_ceramics: { qty: 5, cost: 200 } }, contracts: [contract('contract_procure', 'salt_dune', 'blue_ceramics', 3, 26), contract('contract_deliver', 'blue_kiln', 'sea_salt', 2, 30, true)],
		debts: { salt_dune: debt(20, 6), lotus_float: debt(27, 13) } });
	for (const portId of I.PORT_IDS) { s.portId = portId; s.day = portId === 'lotus_float' ? 14 : 24; L.recordPort(s); }
	Object.assign(s, { portId: 'salt_dune', day: 25 });
	L.recordPort(s);
	return Object.assign(s, change);
}

describe('art library', () => {
	const all = [];
	const add = (kind, ids, ...rest) => ids.forEach(id => all.push([`${kind} ${id} ${rest}`, draw[kind](id, ...rest)]));
	add('good', I.GOOD_IDS); add('badge', I.FACTION_IDS); add('ship', [...I.SHIP_IDS, ...I.ENEMY_IDS]); add('face', [...I.CAPTAIN_IDS, ...I.NPC_IDS, 'ledger']);
	add('mark', I.PORT_IDS); add('icon', I.ICON_IDS); add('map', I.PHASE_IDS); add('trust', [1, 2, 3, 4]);
	for (const phase of I.PHASE_IDS) add('port', I.PORT_IDS, phase);
	all.push(['cover', draw.cover()], ['logo', draw.logo()]);

	test('every ID draws a whole SVG with no placeholder and only ink or phase colours', () => {
		const colours = new Set();
		for (const [name, text] of all) {
			assert.match(text, /^<svg[\s\S]*<\/svg>$/, name);
			assert.doesNotMatch(text, /undefined|NaN|\[object|<script|href=/, name);
			assert.doesNotMatch(text, /<text/, `${name} is a placeholder`);
			for (const [c] of text.matchAll(/#[0-9a-f]{3,8}\b/gi)) colours.add(c.toUpperCase());
			const open = (text.match(/<[a-z]/gi) ?? []).length, shut = (text.match(/<\/[a-z]/gi) ?? []).length + (text.match(/\/>/g) ?? []).length;
			assert.equal(open, shut, `${name} has an unclosed tag`);
		}
		assert.ok(colours.size > 8 && colours.size < 45, `${colours.size} colours`);
	});
	test('unknown IDs give the labelled placeholder and never throw', () => {
		for (const kind of ['good', 'badge', 'ship', 'face', 'port', 'mark', 'icon']) for (const id of ['zzz', 'toString', '__proto__', '', undefined, null]) assert.match(draw[kind](id), /^<svg[\s\S]*<text/, `${kind} ${id}`);
		assert.match(draw.good('zzz'), />zzz</);
		assert.equal(typeof placeholder, 'function');
	});
	test('the map knows the 5 ports and 4 phases; the library is at most 45 KB', () => {
		for (const id of I.PORT_IDS) assert.ok(JSON.stringify(scenery.nodes).includes(id), id);
		assert.deepEqual(Object.keys(scenery.phase).sort(), [...I.PHASE_IDS].sort());
		const bytes = ['base', 'ships', 'faces', 'goods', 'ports', 'map', 'icons', 'draw'].reduce((n, f) => n + statSync(join(GAME, `art/${f}.js`)).size, 0);
		assert.ok(bytes <= 45 * 1024, `${bytes} bytes`);
	});
});

describe('ports', () => {
	test('table: factions, rows and makers agree with the goods', () => {
		assert.deepEqual(Object.keys(PORTS), [...I.PORT_IDS]);
		for (const [id, p] of Object.entries(PORTS)) for (const goodId of p.makes) assert.equal(M.GOODS[goodId].madeAt, id);
	});
	test('open ports at every quest state', () => {
		for (const quest of [...I.QUEST_IDS, null]) for (const ready of [false, true]) {
			const s = M.makeState({ quest, ready });
			for (const id of I.PORT_IDS) assert.equal(P.isOpen(s, id), M.isOpen(s, id), `${quest} ${ready} ${id}`);
		}
		assert.equal(P.isOpen(finale(), 'toString'), false);
	});
	test('cards keep the priority order, stop at 4 and lead somewhere real', () => {
		const order = ['handover', 'debt', 'sell', 'quest', 'fair', 'hull', 'sail'], seen = new Set();
		const clear = { contracts: [], debts: {}, cargo: {} };
		const fairDay = Array.from({ length: 80 }, (_, i) => i + 1);
		const samples = [createCampaign({ captainId: 'captain_mai', seed: 1 }), finale(), finale({ contracts: [] }), finale(clear), finale({ ...clear, hull: 126 }), finale({ ...clear, ending: 'pact', quests: M.questsAt('q_ch2_03', true) }),
			M.makeState({ quest: null, day: 60, portId: 'agar_bay', trust: 120 }), M.makeState({ quest: null, day: 60, hull: 5 }), ...fairDay.map(day => M.makeState({ quest: null, day, portId: 'lotus_float' })), ...I.QUEST_IDS.map(quest => M.makeState({ quest, ready: true }))];
		for (const s of samples) {
			const copy = JSON.stringify(s), cards = P.portCards(s), ranks = cards.map(c => order.indexOf(c.kind));
			assert.equal(JSON.stringify(s), copy);
			assert.ok(cards.length >= 1 && cards.length <= 4);
			assert.deepEqual(ranks, [...new Set(ranks)].sort((a, b) => a - b));
			for (const c of cards) { seen.add(c.kind); assert.ok(I.SCREEN_IDS.includes(c.to), c.to); }
		}
		assert.deepEqual([...seen].sort(), [...order].sort());
		assert.deepEqual(P.portCards(finale()).map(c => c.kind), ['handover', 'debt', 'sell', 'quest']);
	});
});

describe('price book', () => {
	test('notes ten bid prices with the day, old only when noted before this phase', () => {
		const s = finale();
		assert.deepEqual(Object.keys(s.ledger.salt_dune), [...I.GOOD_IDS]);
		for (const goodId of I.GOOD_IDS) assert.deepEqual(s.ledger.salt_dune[goodId], { sell: M.bid(s, 'salt_dune', goodId), day: 25, source: 'seen' });
		assert.equal(L.isOld(s, 'lotus_float', 'pearls'), true);
		assert.equal(L.isOld(s, 'agar_bay', 'pearls'), false);
		assert.equal(L.isOld({ ...s, ledger: {} }, 'agar_bay', 'pearls'), false);
		assert.equal(L.notedDay(s, 'lotus_float'), 14);
	});
	test('best known price skips this port; low and high need two different prices', () => {
		const cell = (sell, day = 3) => ({ pearls: { sell, day, source: 'seen' } }), s = finale({ ledger: { salt_dune: cell(900), lotus_float: cell(300), agar_bay: cell(500) } });
		assert.deepEqual(L.bestKnown(s, 'pearls'), { portId: 'agar_bay', price: 500, day: 3 });
		assert.equal(L.bestKnown(s, 'sea_salt'), null);
		const row = L.priceRow(s, 'pearls');
		assert.deepEqual([row.low, row.high, Object.keys(row.cells).length], ['lotus_float', 'salt_dune', 3]);
		assert.deepEqual(L.priceRow({ ...s, ledger: { salt_dune: cell(5), agar_bay: cell(5) } }, 'pearls').low, null);
		assert.deepEqual(L.priceRow({ ...s, ledger: {} }, 'pearls'), { cells: {}, low: null, high: null });
	});
	test('cargo estimate falls with each unit, minus cost; nothing noted gives null', () => {
		const s = finale({ cargo: { pearls: { qty: 2, cost: 100 } }, ledger: { agar_bay: { pearls: { sell: 200, day: 25, source: 'seen' } } } });
		const second = Math.floor(200 * (1 - 1 / M.GOODS.pearls.depth) + 1e-9);
		assert.equal(L.cargoEstimate(s, 'agar_bay'), 200 + second - 100);
		assert.equal(L.cargoEstimate(s, 'blue_kiln'), null);
	});
	test('goods the quest needs are neither offered for sale nor counted: all, some, none, free trade', () => {
		// q_ch1_02 wants 6 rice at Salt Dune.
		const { goodId, portId, target } = Object.values(QUESTS.q_ch1_02.steps).find(s => s.type === 'deliver');
		assert.deepEqual([goodId, portId, target], ['sticky_rice', 'salt_dune', 6]);
		const at = (quest, qty, id = goodId) => {
			const s = M.makeState({ quest, day: 5, portId: 'lantern_wharf', cargo: { [id]: { qty, cost: qty } } });
			s.ledger = { lotus_float: { [id]: { sell: 50, day: 4, source: 'seen' } } };
			return s;
		};
		const depth = M.GOODS[goodId].depth, estimate = n => Array.from({ length: n }, (_, i) => Math.floor(50 * (1 - i / depth) + 1e-9)).reduce((a, b) => a + b, 0) - n;
		const sell = s => P.portCards(s).find(c => c.kind === 'sell'), profit = (s, n, id = goodId) => quoteSell(s, id, n).profit;
		for (const [quest, qty, spare] of [['q_ch1_02', 6, 0], ['q_ch1_02', 4, 0], ['q_ch1_02', 9, 3], [null, 6, 6]]) {
			const s = at(quest, qty), card = sell(s), copy = JSON.stringify(s);
			assert.equal(L.cargoEstimate(s, 'lotus_float'), spare ? estimate(spare) : null, `${quest} ${qty}`);
			assert.deepEqual(card && [card.goodId, card.profit], spare ? [goodId, profit(s, spare)] : undefined, `${quest} ${qty}`);
			assert.equal(JSON.stringify(s), copy);
		}
		const other = at('q_ch1_02', 6, 'pearls');
		assert.deepEqual([sell(other).goodId, sell(other).profit], ['pearls', profit(other, 6, 'pearls')]);
		const mixed = at('q_ch1_02', 6);
		mixed.cargo.pearls = { qty: 1, cost: 10 };
		mixed.ledger.lotus_float.pearls = { sell: 90, day: 4, source: 'seen' };
		assert.equal(L.cargoEstimate(mixed, 'lotus_float'), 80);
		assert.equal(sell(mixed).goodId, 'pearls');
	});
	test('a fair price counts only while the fair is on', () => {
		const portId = I.PORT_IDS.find(id => FAIRS[id].phaseId === 'phase_storm') ?? I.PORT_IDS[0], { catId, phaseId } = FAIRS[portId];
		const day = Array.from({ length: 56 }, (_, i) => i + 29), on = day.find(d => M.phaseOf(d) === phaseId), off = day.find(d => d > on && M.phaseOf(d) !== phaseId), before = on - 1;
		const wanted = I.GOOD_IDS.find(g => GOODS[g].catId === catId && M.GOODS[g].madeAt !== portId), here = I.PORT_IDS.find(id => id !== portId), third = I.PORT_IDS.find(id => id !== portId && id !== here);
		const at = (today, noted, goodId = wanted, sell = 1000) => M.makeState({ quest: null, day: today, portId: here, cargo: { [goodId]: { qty: 1, cost: 0 } }, ledger: { [portId]: { [goodId]: { sell, day: noted, source: 'seen' } } } });
		assert.equal(L.cargoEstimate(at(on, on), portId, off), 740, 'noted during, arriving after');
		assert.equal(L.cargoEstimate(at(before, before), portId, on), 1350, 'noted before, arriving during');
		assert.equal(L.cargoEstimate(at(on, on), portId, on), 1000, 'both during');
		assert.equal(L.cargoEstimate(at(off, off), portId), 1000, 'both outside, today by default');
		assert.equal(L.cargoEstimate(at(off, on), portId), 740, 'today by default');
		const plain = I.GOOD_IDS.find(g => GOODS[g].catId !== catId);
		assert.equal(L.cargoEstimate(at(on, on, plain), portId, off), 1000, 'not the goods of this fair');
		for (const id of I.PORT_IDS) for (const g of PORTS[id].makes) for (const d of day) {
			const s = M.makeState({ quest: null, day: d, portId: I.PORT_IDS.find(p => p !== id), cargo: { [g]: { qty: 1, cost: 0 } }, ledger: { [id]: { [g]: { sell: 777, day: 1, source: 'seen' } } } });
			assert.equal(L.cargoEstimate(s, id), 777, `${g} is made at ${id}`);
		}
		for (const seed of [2, 99]) assert.equal(L.cargoEstimate({ ...at(on, on), seed }, portId, off), 740, 'reads no hidden price');
		const known = (today, noted) => { const s = at(today, noted); s.ledger[third] = { [wanted]: { sell: 800, day: noted, source: 'seen' } }; return L.bestKnown(s, wanted)?.portId; };
		assert.equal(known(on, on), portId, 'the fair is still on');
		assert.equal(known(off, on), FAIRS[third].catId === catId && FAIRS[third].phaseId === phaseId ? undefined : third, 'the fair is over');
		assert.equal(known(on, before), portId, 'noted before the fair stays');
		assert.equal(L.bestKnown(at(off, on), wanted), null);
	});
	test('promises run by due day and point at the port that wants them', () => {
		assert.deepEqual(L.promises(finale()).map(p => [p.kind, p.due, p.portId]), [['debt', 20, 'salt_dune'], ['contract', 26, 'salt_dune'], ['debt', 27, 'lotus_float'], ['contract', 30, 'blue_kiln']]);
		assert.deepEqual(L.promises(finale({ contracts: [], debts: {} })), []);
	});
	test('buying re-notes the prices of this port only, and leaves the old state alone', () => {
		const s = createCampaign({ captainId: 'captain_mai', seed: 1 }), copy = JSON.stringify(s);
		const r = dispatch(s, { type: 'market.buy', goodId: 'fish_sauce', qty: 3, credit: false });
		assert.equal(r.ok, true, JSON.stringify(r));
		assert.equal(JSON.stringify(s), copy);
		for (const goodId of I.GOOD_IDS) assert.equal(r.state.ledger.lantern_wharf[goodId].sell, M.bid(r.state, 'lantern_wharf', goodId), goodId);
		assert.deepEqual(r.state.ledger.lotus_float, s.ledger.lotus_float);
	});
});

test('table cells say price, day, age, source and extremes as the state has them', () => {
	const s = finale();
	for (const goodId of I.GOOD_IDS) for (const portId of I.PORT_IDS) {
		const f = ledger.cellFacts(s, portId, goodId), cell = s.ledger[portId][goodId];
		assert.deepEqual([f.price, f.day, f.old, f.rumor], [cell.sell, cell.day, L.isOld(s, portId, goodId), false]);
		assert.ok(!(f.lowest && f.highest));
	}
	assert.equal(ledger.cellFacts({ ...s, ledger: {} }, 'agar_bay', 'pearls').price, null);
	assert.equal(typeof port.screen.mount, 'function');
});

test('texts: seven languages, same slots', () => {
	const slots = text => (text.match(/\{\w+\}/g) ?? []).sort().join();
	for (const [key, row] of Object.entries(words)) {
		assert.equal(row.length, 7, key);
		for (const text of row) { assert.ok(text.trim(), key); assert.equal(slots(text), slots(row[0]), key); }
	}
});

let browser = null, server = null, why = '';
try { browser = await launch(); server = await serve(); } catch (e) { why = String(e?.message ?? e); }
describe('screens in the browser', { skip: browser ? false : `no browser: ${why}` }, () => {
	after(async () => { await browser?.close(); await server?.close(); });
	const show = async (size, query, state, run) => {
		const page = await browser.page(size);
		try {
			await page.goto(`${server.origin}${GAME_URL}?debug=1&seed=1&fx=0${query}`);
			assert.ok(await page.until('window.__hh && __hh.ready.then(() => true)'), `not ready: ${page.problems}`);
			if (state) { await page.eval(`(() => { __hh.setState(${JSON.stringify(state)}); })()`); await sleep(80); }
			await run(page);
			assert.deepEqual(page.problems, []);
		} finally { await page.close(); }
	};
	/** Small targets, sideways overflow, buttons without a name, cut button text. */
	const CHECK = `(() => { const out = [], root = [...document.querySelectorAll('[data-screen]')].find(e => !e.inert && e.getClientRects().length && /port|ledger/.test(e.dataset.screen));
		if (!root) return ['no screen'];
		if (root.querySelectorAll('h1').length !== 1) out.push('h1');
		for (const e of [root, ...root.querySelectorAll('.book-page, .split-panel, .card, .book-detail')]) if (e.scrollWidth > e.clientWidth + 1) out.push('sideways ' + e.className);
		for (const b of root.querySelectorAll('button, td, thead th:not(.corner), tbody th')) { const r = b.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) out.push('small ' + b.outerHTML.slice(0, 90) + r.width + 'x' + r.height);
			if (b.tagName === 'BUTTON' && !(b.innerText.trim() || b.getAttribute('aria-label'))) out.push('no name'); if (b.scrollWidth > b.clientWidth + 1) out.push('cut ' + b.innerText); }
		return out; })()`;

	for (const [width, height] of [[318, 478], [360, 640], [740, 312], [740, 360], [1280, 720]]) for (const query of ['&lang=en', '&lang=vi', '&lang=fr&pseudo=1']) test(`${width}x${height} ${query}: port and all four tabs fit`, async () => {
		await show({ width, height }, `${query}&screen=screen_port`, finale(), async page => {
			assert.deepEqual(await page.eval(CHECK), []);
			for (const tab of I.LEDGER_TABS) {
				await page.eval(`__hh.goTo('screen_ledger', { tab: '${tab}' })`);
				await sleep(60);
				assert.equal(await page.eval(`document.querySelector('.book').dataset.tab`), tab);
				assert.deepEqual(await page.eval(CHECK), [], tab);
			}
		});
	});

	test('keyboard: one tab stop in the table, arrows, Enter, sticky head never covers the cell', async () => {
		await show({ width: 318, height: 478 }, '&screen=screen_ledger', finale(), async page => {
			assert.equal(await page.eval(`document.querySelectorAll('.prices [tabindex="0"]').length`), 1);
			await page.eval(`document.querySelector('.prices [tabindex="0"]').focus()`);
			for (let i = 0; i < 9; i++) await page.key('ArrowDown');
			for (let i = 0; i < 6; i++) await page.key('ArrowUp');
			await page.key('ArrowRight');
			const at = await page.eval(`(() => { const c = document.activeElement, r = c.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + 6); return { row: c.parentElement.rowIndex, col: c.cellIndex, seen: c.contains(hit), stops: document.querySelectorAll('.prices [tabindex="0"]').length }; })()`);
			assert.deepEqual(at, { row: 4, col: 2, seen: true, stops: 1 });
			await page.key('Enter');
			assert.equal(await page.eval(`document.querySelectorAll('.prices [aria-selected="true"]').length`), 6);
			assert.ok(await page.eval(`document.querySelector('.is-cell') === document.activeElement`));
		});
	});

	test('journey: both endings with n/5, one stays once chosen, none before', async () => {
		const ways = `[...document.querySelectorAll('[data-way]')].map(e => e.dataset.way)`;
		const journey = page => page.eval(`__hh.goTo('screen_ledger', { tab: 'journey' })`).then(() => sleep(60));
		await show({ width: 360, height: 640 }, '', finale(), async page => { await journey(page); assert.deepEqual(await page.eval(ways), ['fight', 'pact']); assert.match(await page.eval(`document.querySelector('[data-way=pact]').innerText`), /4\/5/); });
		await show({ width: 360, height: 640 }, '', finale({ ending: 'pact', quests: M.questsAt('q_ch2_03', true) }), async page => { await journey(page); assert.deepEqual(await page.eval(ways), ['pact']); });
		await show({ width: 360, height: 640 }, '', createCampaign({ captainId: 'captain_mai', seed: 1 }), async page => { await journey(page); assert.deepEqual(await page.eval(ways), []); });
	});

	test('trust bars fill to trust / next threshold, as their label says, and are full at the top tier', async () => {
		const bars = root => `[...document.querySelectorAll('${root} .trust .meter')].map(m => [m.querySelector('.meter-text').textContent, Math.round(100 * m.querySelector('.meter-fill').getBoundingClientRect().width / m.querySelector('.meter-bar').clientWidth)])`;
		const trust = { lantern_wharf: 0, lotus_float: 19, salt_dune: 20, blue_kiln: 50, agar_bay: 100 }, want = [['0/20', 0], ['19/20', 95], ['20/50', 40], ['50/100', 50], ['100', 100]];
		await show({ width: 360, height: 640 }, '&screen=screen_port', finale({ trust }), async page => {
			for (const [i, portId] of I.PORT_IDS.entries()) {
				await page.eval(`(() => { __hh.setState(${JSON.stringify(finale({ trust, portId }))}); })()`);
				await sleep(400);
				assert.deepEqual(await page.eval(bars('.port-head')), [want[i]], portId);
			}
			await page.eval(`__hh.goTo('screen_ledger', { tab: 'journey' })`);
			await sleep(400);
			assert.deepEqual(await page.eval(bars('.port-trust')), want);
		});
	});

	test('port cards go where they say; the scene moves only when motion is allowed', async () => {
		await show({ width: 360, height: 640 }, '&screen=screen_port', finale(), async page => {
			assert.deepEqual(await page.eval(`[...document.querySelectorAll('.port-cards > *')].map(e => e.dataset.card)`), P.portCards(finale()).map(c => c.kind));
			await page.eval(`document.querySelector('[data-card=quest] button').click()`);
			await sleep(80);
			assert.equal(await page.eval(`document.querySelector('.book')?.dataset.tab`), 'journey');
			await page.key('Escape');
			await sleep(80);
			assert.equal(await page.eval(`Boolean(document.querySelector('.book'))`), false);
		});
		for (const [still, name] of [[false, 'port-bob'], [true, 'none']]) {
			const page = await browser.page({ width: 360, height: 640 });
			await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: still ? 'reduce' : 'no-preference' }] });
			await page.goto(`${server.origin}${GAME_URL}?debug=1&seed=1&screen=screen_port`);
			await page.until('window.__hh && __hh.ready.then(() => true)');
			assert.equal(await page.eval(`getComputedStyle(document.querySelector('.port-scene .bob')).animationName`), name);
			await page.close();
		}
	});
});
