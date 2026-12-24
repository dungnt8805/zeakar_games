// Stream 1: shell and core. Run: node --test scripts/haggle-harbor/dev/s1.test.mjs
// The browser half needs Chrome or Edge (CHROME_PATH) and is skipped, by name, on a machine without one.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { FRAMES, GAME_URL, launch, serve, sleep } from '../lib/cdp.mjs';
import { GAME, load, read } from '../lib/paths.mjs';

const C = await load('core/catalog.js'), { TEXT } = await load('i18n/index.js');
const { createI18n } = await load('core/i18n.js'), { planNotices, mergeTrade } = await load('ui/notices.js');
const { createLoop } = await load('core/loop.js'), { dispatch, legalActions } = await load('core/game.js');
const { checkInvariants, createCampaign } = await load('core/state.js');
const { shipStats } = await load('sys/ship.js'), { QUESTS } = await load('data/quests.js'), { battleConfig } = await load('sys/encounter.js');
const { createBattle, inputBlock, startBattle, stepBattle } = await load('sys/battle.js');
const modules = Object.values(TEXT), en = createI18n('en', modules);
const fresh = () => createCampaign({ captainId: 'captain_mai', seed: 7 });
const voyage = leg => ({ routeId: 'lantern_wharf__lotus_float', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', landPortId: 'lotus_float', days: 3, phaseId: 'phase_south_wind', leg, towed: false, turnedBack: false,
	encounter: { enemyId: 'black_wave_flagship', isBoss: true, script: 'boss', hullMul: 1, day: 1, droppedSlots: 0, choiceId: null, outcome: null } });

/** In salt_dune with the last quest open, every port won and a ship that beats anyone. */
function lastQuest() {
	const s = fresh();
	for (const id of C.QUEST_IDS) s.quests[id] = { state: id === 'q_ch2_03' ? 'active' : 'done', steps: Object.fromEntries(Object.entries(QUESTS[id].steps).map(([k, x]) => [k, id === 'q_ch2_03' ? 0 : x.target])) };
	for (const id of C.PORT_IDS) s.trust[id] = 60;
	Object.assign(s, { portId: 'salt_dune', coins: 5000, shipId: 'whale_barge', upgrades: { upg_hull: 3, upg_sail: 3, upg_hold: 3, upg_cannon: 3 }, flags: { metRaider: true, bossMet: false, pactReady: true, seenHeavyHint: true } });
	return { ...s, hull: shipStats(s).hull };
}
/** Must be accepted and must leave a sound state. */
function act(state, type, args = {}) {
	const r = dispatch(state, { type, ...args });
	assert.ok(r.ok, `${type}: ${r.reason} ${JSON.stringify(r.data)}`);
	assert.deepEqual([checkInvariants(r.state), r.events.flatMap(e => C.eventProblems(e))], [[], []], type);
	return r;
}
/** Input log of a battle fought to its end. */
function battleLog(state) {
	const b = createBattle(battleConfig(state)), skills = ['skill_volley', 'skill_quick_patch'].map(id => ({ kind: 'skill', id }));
	startBattle(b, 'stance_range');
	while (!b.outcome) stepBattle(b, skills.filter(i => !inputBlock(b, i)));
	return b.log;
}

test('index.html preloads every module that main.js imports, directly or not, and nothing else', () => {
	const files = ['main.js'];
	for (const file of files) {
		const source = read(path.join(GAME, file)).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
		for (const [, from, bare] of source.matchAll(/^\s*(?:import|export)\b[^'";]*?\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)) {
			const next = path.posix.join(path.posix.dirname(file), from ?? bare);
			if (!files.includes(next)) files.push(next);
		}
	}
	const listed = [...read(path.join(GAME, 'index.html')).matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => m[1]);
	assert.ok(files.length > 50, `only ${files.length} modules found, so the search itself is broken`);
	assert.deepEqual(listed.toSorted(), files.slice(1).toSorted());
});

describe('rules entry', () => {
	test('200 dispatches of random legal actions keep the invariants and never touch their input', t => {
		const seen = new Set();
		let state = null, n = 3, steps = 0;
		while (steps < 200) {
			const list = legalActions(state);
			if (!list.length) { state = null; continue; }
			const action = list[(n = (n * 48271) % 2147483647) % list.length], copy = JSON.stringify(state), r = dispatch(state, action);
			assert.equal(r.ok, true, JSON.stringify(action));
			assert.equal(JSON.stringify(state), copy);
			assert.deepEqual(checkInvariants(r.state), []);
			assert.deepEqual(r.events.flatMap(e => C.eventProblems(e)), []);
			state = r.state;
			steps++;
			seen.add(action.type);
		}
		t.diagnostic(`action types reached: ${[...seen].join(', ')}`);
		assert.ok(seen.has('market.buy') && seen.has('market.sell'), 'random play reaches the market');
	});
	test('a new campaign takes its quests from sys/quests.js alone, and isObject is shared', async () => {
		const { initQuests } = await load('sys/quests.js'), { isObject } = await load('core/state.js');
		assert.deepEqual(fresh().quests, initQuests());
		assert.deepEqual([{}, { a: 1 }, [], null, undefined, 'x', 1].map(isObject), [true, true, false, false, false, false, false]);
	});
	test('the day a state shows: port, sailing, encounter, battle, result, returning', async () => {
		const { dayOf } = await load('ui/frame.js'), at = (leg, last) => dayOf({ day: 9, voyage: leg && { ...voyage(leg), encounter: { ...voyage(leg).encounter, day: 2 } } }, last);
		assert.equal(at(null, 11), 9);
		for (const leg of ['encounter', 'battle', 'result']) for (const last of [1, 9, 12, 40]) assert.equal(at(leg, last), 11, leg);
		for (const leg of ['sailing', 'returning']) assert.deepEqual([8, 9, 11, 12, 13].map(last => at(leg, last)), [9, 9, 11, 12, 9], leg);
	});
	test('nothing imports core/stubs.js any more', async () => {
		const { gameFiles } = await import('../lib/paths.mjs');
		assert.deepEqual(gameFiles().filter(f => f.endsWith('.js') && /from '[^']*stubs\.js'/.test(read(`${GAME}/${f}`))), []);
	});
	test('refused actions change nothing: unknown, missing or extra fields, wrong place', () => {
		const port = fresh(), sea = { ...fresh(), voyage: voyage('sailing') };
		for (const [state, action] of [[port, null], [port, { type: 'toString' }], [port, { type: 'market.buy' }], [port, { type: 'voyage.arrive', extra: 1 }], [port, { type: 'voyage.arrive' }], [sea, { type: 'voyage.castOff', toPortId: 'salt_dune' }], [null, { type: 'voyage.arrive' }]]) {
			const copy = JSON.stringify(state), r = dispatch(state, action);
			assert.deepEqual([r.ok, r.state === state, r.events, r.persist, r.reason], [false, true, [], null, 'invalid'], JSON.stringify(action));
			assert.equal(JSON.stringify(state), copy);
		}
	});
	test('checkInvariants survives anything a broken save can hold', () => {
		for (const junk of [null, undefined, 1, 'x', [], {}, { v: 1 }]) assert.notDeepEqual(checkInvariants(junk), []);
		for (const key of Object.keys(fresh())) for (const value of [null, undefined, -1, 'zzz', [], {}, NaN]) {
			if (key === 'voyage' && value === null) continue;
			assert.ok(Array.isArray(checkInvariants({ ...fresh(), [key]: value })), key);
		}
	});
	test('cast-off saves the state before it, the sea saves nothing, landing saves the new state', () => {
		// The boss route is the one trip that always meets somebody.
		const port = lastQuest(), out = act(port, 'voyage.castOff', { toPortId: 'agar_bay' }), met = act(out.state, 'voyage.meet');
		assert.deepEqual([out.persist === port, met.persist], [true, null]);
		const turned = act(met.state, 'encounter.choose', { choiceId: 'enc_evade' });
		assert.deepEqual([turned.persist, turned.state.voyage.leg], [null, 'returning']);
		const landed = act(turned.state, 'voyage.arrive');
		assert.equal(landed.persist, landed.state);
		assert.deepEqual([landed.state.voyage, landed.state.portId, landed.state.day], [null, 'salt_dune', port.day + turned.state.voyage.days]);
	});
	test('deciding the ending saves the state after landing while the game stays at sea', () => {
		for (const [ending, more] of [['pact', []], ['fight', ['battle.end']]]) {
			let r = act(act(lastQuest(), 'voyage.castOff', { toPortId: 'agar_bay' }).state, 'voyage.meet');
			if (more.length) { r = act(r.state, 'encounter.choose', { choiceId: 'enc_fight' }); r = act(r.state, 'battle.end', { log: battleLog(r.state) }); } else r = act(r.state, 'encounter.settle');
			assert.deepEqual([r.state.ending, r.state.voyage === null, r.persist.voyage, r.persist.portId, r.persist.quests.q_ch2_03.state], [ending, false, null, 'agar_bay', 'ready']);
			const { persist } = r;
			while (r.state.voyage) r = act(r.state, r.state.voyage.leg === 'result' ? 'voyage.resume' : 'voyage.arrive');
			assert.deepEqual(persist, r.state, `${ending}: closing the page now loses nothing and gives nothing`);
		}
	});
	test('checkInvariants names a hold too full and a port not open yet; a new ledger knows the home port and one rumour', () => {
		const port = fresh(), sick = checkInvariants({ ...port, cargo: { fish_sauce: { qty: shipStats(port).hold + 1, cost: 9 } } }), shut = checkInvariants({ ...port, portId: 'agar_bay' });
		assert.deepEqual([checkInvariants(port), sick.length, shut.length], [[], 1, 1], [...sick, ...shut].join('; '));
		assert.match(sick[0], /hold/);
		assert.match(shut[0], /port/i);
		assert.deepEqual([Object.keys(port.ledger).sort(), Object.keys(port.ledger.lotus_float)], [['lantern_wharf', 'lotus_float'], ['fish_sauce']]);
	});
});

describe('text', () => {
	test('index.html repeats three texts of common.js in seven languages', () => {
		const TEXTS = new Function(`return ${read(`${GAME}/index.html`).match(/var TEXTS = (\{[\s\S]*?\n\});/)[1]}`)();
		assert.deepEqual(Object.keys(TEXTS), [...C.LANGS]);
		C.LANGS.forEach((lang, i) => assert.deepEqual(TEXTS[lang], ['loading', 'load_error', 'retry'].map(k => TEXT.common[`common.${k}`][i])));
	});
	test('numbers and days', () => {
		const { fmt } = en;
		assert.deepEqual([fmt.num(4820), fmt.num(1234567), fmt.full(1234567), fmt.signed(-1500), fmt.signed(0), fmt.days(1), fmt.days(3)], ['4,820', '1.2M', '1,234,567', '\u22121,500', '0', '1 day', '3 days']);
		assert.deepEqual([fmt.result(84), fmt.result(-5), fmt.result(0)], ['Profit 84', 'Loss 5', 'Break even']);
		assert.equal(createI18n('fr', modules).fmt.days(2), '2 jours');
		assert.equal(en.t('common.day'), 'Day {n}', 'a missing value leaves the slot');
		assert.equal(createI18n('en', modules, { pseudo: true }).t('name.game_title'), 'Haggle Harbor');
		for (const table of modules) for (const [key, [text]] of Object.entries(table)) {
			const long = createI18n('en', modules, { pseudo: true }).t(key);
			assert.ok(key === 'name.game_title' || long.length >= text.length * 1.4, `${key}: ${long}`);
			assert.deepEqual(long.match(/\{\w+\}/g), text.match(/\{\w+\}/g), key);
		}
	});
});

describe('notices', () => {
	const e = (type, more) => ({ type, ...more }), plan = events => planNotices(events, en).map(n => n.text ?? (n.kind === 'scene' ? `scene ${n.scene}` : `${n.event.type} ${n.event.portId ?? ''}`.trim()));
	const contract = (type, portId) => e(type, { contractId: 'c', templateId: 'contract_deliver', portId, rewardCoin: 60, trustDelta: type === 'contractFailed' ? -4 : 5 });
	const trust = (portId, before, after, tierBefore = 'trust_stranger', tierAfter = tierBefore) => e('trustChanged', { portId, before, after, tierBefore, tierAfter, cause: 'contract' });
	test('arrival: kept promises, one stamp per port, missed promises, scene', () => {
		assert.deepEqual(plan([e('arrived', {}), contract('contractCompleted', 'salt_dune'), trust('salt_dune', 10, 15), contract('contractCompleted', 'salt_dune'), trust('salt_dune', 15, 20, 'trust_stranger', 'trust_regular'),
			contract('contractFailed', 'agar_bay'), trust('agar_bay', 9, 5), e('debtOverdue', { portId: 'blue_kiln', trustDelta: -3 }), e('sceneRequested', { questId: 'q_ch1_03', scene: 'arrive' })]),
		['Promise kept at Salt Dune! Trust +5', 'Promise kept at Salt Dune! Trust +5', 'trustChanged salt_dune', 'Promise missed at Agar Bay. Trust \u22124', 'Promise missed at Blue Kiln. Trust \u22123', 'trustChanged agar_bay', 'scene arrive']);
	});
	test('report: turn-in and next scene back to back, reward, trust, banners', () => {
		assert.deepEqual(plan([e('questStateChanged', { questId: 'q_ch1_02', state: 'done', rewardCoin: 160, chapterDone: false }), trust('salt_dune', 1, 11), e('portUnlocked', { portId: 'blue_kiln' }),
			e('sceneRequested', { questId: 'q_ch1_02', scene: 'turnin' }), e('sceneRequested', { questId: 'q_ch1_03', scene: 'start' })]),
		['scene turnin', 'scene start', 'Reward: 160 Tide Coins', 'trustChanged salt_dune', 'Task done: Six Sacks of Rice', 'New port open: Blue Kiln']);
		const all = planNotices([e('sceneRequested', { questId: 'q_ch1_02', scene: 'turnin' }), e('sceneRequested', { questId: 'q_ch1_03', scene: 'start' }), e('questStateChanged', { questId: 'q_ch2_03', state: 'done', rewardCoin: 5, chapterDone: true }), e('portUnlocked', { portId: 'blue_kiln' }), e('debtOverdue', { portId: 'blue_kiln', trustDelta: -3 })], en);
		assert.deepEqual(all.filter(n => n.kind === 'scene').map(n => n.gap), [0, 120]);
		assert.deepEqual(all.filter(n => n.kind === 'banner').map(n => [n.event.type, n.brief]), [['debtOverdue', false], ['questStateChanged', true], ['portUnlocked', true], ['questStateChanged', false]]);
		assert.equal(plan([e('questStateChanged', { questId: 'q_ch2_03', state: 'done', rewardCoin: 0, chapterDone: true })]).at(-1), en.t('story.free_trade'));
	});
	test('cast-off tells a new tier only; every other rule event is silent or known', () => {
		assert.deepEqual(plan([trust('salt_dune', 1, 2), e('voyageStarted', {})]), []);
		assert.deepEqual(plan([trust('salt_dune', 19, 20, 'trust_stranger', 'trust_regular'), e('voyageStarted', {})]), ['trustChanged salt_dune']);
		for (const type of ['campaignStarted', 'coinChanged', 'rumorHeard', 'encounterStarted', 'voyageResumed', 'campaignFinished']) assert.deepEqual(plan([e(type, {})]), [], type);
	});
	test('trades of one good add up', () => {
		const sold = (qty, profit) => e('goodsSold', { goodId: 'pearls', qty, revenue: 9, costBasis: 4, profit, coinBefore: 1, coinAfter: 2, holdUsed: 0, hold: 9 });
		assert.deepEqual([mergeTrade(sold(2, 5), sold(1, 3)).qty, mergeTrade(sold(2, 5), sold(1, 3)).profit], [3, 8]);
		assert.equal(mergeTrade(sold(2, 5), { ...sold(1, 3), goodId: 'sea_salt' }), null);
		assert.deepEqual(plan([mergeTrade(sold(2, 5), sold(1, 3))]), ['Sold Pearls ×3 · Profit 8']);
	});
});

test('loop: capped steps, no time passes while paused, a throwing tick is dropped', () => {
	const frames = [], got = [], error = console.error;
	let paused = false;
	globalThis.requestAnimationFrame = f => frames.push(f);
	console.error = () => {};
	try {
		const loop = createLoop(() => paused), run = now => frames.splice(0).forEach(f => f(now));
		loop.start(() => { throw new Error('broken'); });
		const stop = loop.start(dt => got.push(dt));
		run(1000); run(1016); run(9000);
		paused = true;
		run(9016);
		assert.deepEqual([frames.length, loop.running()], [0, false]);
		paused = false;
		loop.wake();
		run(60000); run(60010);
		assert.deepEqual(got, [0, 16, 500, 0, 10]);
		loop.advance(100);
		stop();
		run(60020);
		assert.deepEqual([got.at(-1), frames.length, loop.running()], [100, 0, false]);
	} finally { console.error = error; delete globalThis.requestAnimationFrame; }
});

const browser = await launch().catch(() => null);
describe('in the browser', { skip: !browser && 'no Chromium browser found' }, () => {
	let site;
	before(async () => { site = await serve(); });
	after(async () => { await browser.close(); await site.close(); });
	const at = async (query, options, fx = '&fx=0') => {
		const page = await browser.page(options);
		await page.goto(`${site.origin}${GAME_URL}?lang=en&debug=1&seed=1${fx}${query}`.replace(/lang=en&(.*&lang=)/, '$1'));
		assert.ok(await page.until('window.__hh && __hh.ready.then(() => true)'), 'ready');
		return page;
	};
	/** Puts real widgets in place of whatever the market shows, so these checks do not depend on stream 3. */
	const bench = page => page.eval(`(async () => {
		const { h, button, stepper, segment } = await import('/playable/haggle-harbor/ui/widgets.js'), root = document.querySelector('[data-screen="screen_market"]');
		window.got = [];
		root.classList.remove('is-placeholder');
		root.replaceChildren(h('h1', null, 'Bench'),
			button({ label: 'Go', action: 't-go', onPress: () => got.push('go') }).el,
			button({ label: 'No', action: 't-no', blocked: { reason: 'needCoins', data: { n: 12 } }, onPress: () => got.push('no') }).el,
			button({ label: 'Swap', action: 't-two', confirm: 'Really?', onPress: () => got.push('two') }).el,
			segment({ label: 's', items: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C', blocked: { reason: 'maxed', data: {} } }], value: 'a', onChange: v => got.push(v) }).el,
			stepper({ value: 5, max: 40, onChange: n => got.push(n) }).el);
	})()`);
	const by = action => `document.querySelector('[data-action="${action}"]')`, got = page => page.eval('got.splice(0)');
	const clean = page => assert.deepEqual(page.problems, []);

	test('buttons: blocked, two-step, Escape', async () => {
		const page = await at('&screen=screen_market');
		await bench(page);
		await page.click(by('t-go'));
		await page.click(by('t-no'));
		assert.deepEqual(await got(page), ['go']);
		assert.equal(await page.eval(`document.getElementById(${by('t-no')}.getAttribute('aria-describedby')).textContent`), 'Short by 12 Tide Coins');
		await page.click(by('t-two'));
		assert.match(await page.eval(`${by('t-two')}.textContent`), /Press again.*Really\?/);
		await page.key('Escape');
		assert.deepEqual([await page.eval(`${by('t-two')}.textContent`), await page.eval('document.querySelector(\'[data-screen="screen_market"]\') !== null')], ['Swap', true]);
		await page.click(by('t-two'));
		await sleep(360); // sooner would be the rest of a double press
		await page.click(by('t-go'));
		await page.click(by('t-two'));
		assert.deepEqual(await got(page), ['go'], 'pressing elsewhere goes back to step one');
		await sleep(360);
		await page.click(by('t-two'));
		assert.deepEqual(await got(page), ['two']);
		clean(page);
		await page.close();
	});
	test('S1-2 the real market: 20 presses in a second are exactly 20 valid trades, by mouse and by key, and the focus stays', async () => {
		for (const [width, height] of [[360, 640], [740, 312]]) for (const side of ['buy', 'sell']) for (const way of ['mouse', 'key']) {
			const label = `${width}x${height} ${side} ${way}`, page = await at('&screen=screen_market', { width, height });
			await page.eval('__hh.dispatch({ type: "tutorial.off" })');
			// One unit a press, with stock, room and coins for all 20.
			await page.eval(`__hh.setState({ ...__hh.getState(), coins: 5000, shipId: 'whale_barge', cargo: ${side === 'sell' ? '{ fish_sauce: { qty: 25, cost: 300 } }' : '{}'} }); __hh.goTo('screen_port'); __hh.goTo('screen_market')`);
			await page.click('document.querySelector(\'[data-good="fish_sauce"][role="option"]\')');
			await page.click(`document.querySelector('.tray [data-value="${side}"]')`);
			// One unit a press: in the tutorial the market starts at the most it can buy.
			await page.eval('document.querySelector(".tray [role=spinbutton]").focus()'); await page.key('Home');
			const start = await page.eval('(__hh.events.length = 0, __hh.getState())'), button = await page.eval('(() => { const e = document.querySelector("[data-tut=market-action]"); e.scrollIntoView({ block: "nearest" }); e.focus(); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()');
			const began = Date.now(), sent = [];
			for (let i = 1; i <= 20; i++) {
				for (const type of way === 'mouse' ? ['mousePressed', 'mouseReleased'] : ['keyDown', 'keyUp']) {
					sent.push(way === 'mouse' ? page.cdp('Input.dispatchMouseEvent', { type, ...button, button: 'left', clickCount: i })
						: page.cdp('Input.dispatchKeyEvent', { type, code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' && { text: '\r' }) }));
				}
				await sleep(Math.max(0, began + i * 48 - Date.now()));
			}
			await Promise.all(sent);
			const [events, end, focus] = await page.eval('[__hh.events, __hh.getState(), document.activeElement.dataset.tut ?? document.activeElement.tagName]');
			let state = start, trades = 0;
			for (const e of events) {
				assert.notEqual(e.type, 'actionRejected', `${label}: the screen offered a trade the rules refuse, ${e.reason}`);
				if (!['goodsBought', 'goodsSold'].includes(e.type)) continue;
				const r = dispatch(state, { type: e.type === 'goodsBought' ? 'market.buy' : 'market.sell', goodId: e.goodId, qty: e.qty, ...(e.type === 'goodsBought' && { credit: false }) });
				assert.deepEqual([r.ok, checkInvariants(r.state), r.state.coins >= 0], [true, [], true], label);
				state = r.state;
				trades++;
			}
			assert.deepEqual(end, state, `${label}: nothing but these trades happened`);
			assert.equal(trades, 20, `${label}: every press counts once`);
			assert.equal(focus, 'market-action', label);
			clean(page);
			await page.close();
		}
	});
	describe('double presses', () => {
		/** Presses the same spot (or the same key) n times, gap ms from one press to the next, with real input. */
		const burst = async (page, way, expression, gap, n = 2) => {
			const spot = await page.eval(`(() => { const e = ${expression}; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); e.focus(); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
			assert.ok(spot, expression);
			const code = way === 'space' ? 'Space' : 'Enter', keyed = { code, key: way === 'space' ? ' ' : 'Enter', windowsVirtualKeyCode: way === 'space' ? 32 : 13 }, began = Date.now(), sent = [];
			for (let i = 1; i <= n; i++) {
				if (way === 'mouse') for (const type of ['mousePressed', 'mouseReleased']) sent.push(page.cdp('Input.dispatchMouseEvent', { type, ...spot, button: 'left', clickCount: i }));
				else if (way === 'touch') for (const type of ['touchStart', 'touchEnd']) sent.push(page.cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [spot] : [] }));
				else for (const type of ['keyDown', 'keyUp']) sent.push(page.cdp('Input.dispatchKeyEvent', { type, ...keyed, ...(type === 'keyDown' && { text: way === 'space' ? ' ' : '\r' }) }));
				if (i < n) await sleep(Math.max(0, began + i * gap - Date.now()));
			}
			await Promise.all(sent);
			await sleep(120);
		};
		const one = query => `document.querySelector('${query}')`, shown = page => page.eval('(__hh.getState().voyage?.leg ?? "") + [...document.querySelectorAll("[data-screen]")].at(-1).dataset.screen');
		const inPort = { tutorialOff: true, coins: 900 };
		/** Where the press is, the state it needs, where one press leads. */
		const CASES = [
			['port: hull card', { ...inPort, hull: 20 }, 'screen_port', one('[data-action="card-hull"]'), 'screen_shipyard'],
			['port: debt card', { ...inPort, debts: { lantern_wharf: { principal: 100, amount: 105, due: 9, latePenalties: 0, day: 1 } } }, 'screen_port', one('[data-action="card-debt"]'), 'screen_guild_hall'],
			['ledger: Market', { ...inPort, cargo: { fish_sauce: { qty: 6, cost: 80 } } }, 'screen_ledger', one('[data-screen="screen_ledger"] [data-action="to-screen_market"]'), 'screen_market'],
			['voyage: Skip', { ...inPort, voyage: { ...voyage('sailing'), encounter: null } }, 'screen_voyage', one('[data-action="skip"]'), 'screen_port'],
			['dock: Guild Hall', { ...inPort, cargo: { sticky_rice: { qty: 6, cost: 60 } }, contracts: [{ contractId: 'lantern_wharf|0|1', templateId: 'contract_procure', fromPortId: 'lantern_wharf', toPortId: 'lantern_wharf', goodId: 'sticky_rice', qty: 2, slots: 2, sealed: false, rewardCoin: 60, trustDelta: 4, due: 9 }], takenOffers: { board: 0, ids: ['lantern_wharf|0|1'] } }, 'screen_port', one('[data-tut="dock-guild"]'), 'screen_guild_hall'],
		];
		const facts = 'JSON.stringify([__hh.getState().coins, __hh.getState().upgrades, __hh.getState().debts, __hh.getState().cargo, __hh.getState().contracts, __hh.getState().hull])';
		for (const [width, height] of FRAMES) test(`the rest of a double or triple press does nothing on the new screen, ${width}x${height}`, async () => {
			// One page per way of pressing, side by side.
			await Promise.all(['mouse', 'touch', 'enter', 'space'].map(async way => {
				const bad = [], page = await at('', { width, height });
				for (const [name, patch, from, target, to] of CASES) for (const [gap, n] of [[120, 2], [200, 2], [260, 2], [110, 3]]) {
					await page.eval(`(() => { __hh.goTo('screen_title'); __hh.dispatch({ type: 'campaign.start', captainId: 'captain_mai', seed: 1 }); document.querySelector('[data-action="dialogue-skip"]')?.click(); __hh.setState({ ...__hh.getState(), ...${JSON.stringify(patch)} }); if ('${from}' !== 'screen_voyage') __hh.goTo('${from}'); })()`);
					await sleep(380); // the opening scene has its own guard
					const before = await page.eval(facts);
					await burst(page, way, target, gap, n);
					const label = `${name}, ${way}, ${n} x ${gap} ms`, now = await shown(page);
					if (now !== to) bad.push(`${label}: ends on ${now}`);
					if (await page.eval(facts) !== before) bad.push(`${label}: something was bought, sold or paid`);
				}
				assert.deepEqual([...bad, ...page.problems], []);
				await page.close();
			}));
		});
		for (const [width, height] of FRAMES) test(`a double press never confirms a two-step button, a calm second press does, ${width}x${height}`, async () => {
			await Promise.all(['mouse', 'touch', 'enter', 'space'].map(async way => {
				const bad = [], page = await at('', { width, height });
				await page.eval(`(async () => { __hh.dispatch({ type: 'campaign.start', captainId: 'captain_mai', seed: 1 }); __hh.dispatch({ type: 'tutorial.off' }); document.querySelector('[data-action="dialogue-skip"]')?.click(); window.start = __hh.getState(); })()`);
				await sleep(400);
				const armed = one('.btn.is-armed'), swap = '[...document.querySelectorAll(\'[data-action^="swap-"]\')].find(e => e.getClientRects().length && !e.getAttribute("aria-disabled"))';
				for (const [name, open, target, done] of [
					['Swap', `__hh.setState({ ...start, coins: 9000, trust: { ...start.trust, lantern_wharf: 120 } }); __hh.goTo('screen_shipyard'); document.querySelector('[data-value="ships"]').click()`, swap, '__hh.getState().shipId !== start.shipId'],
					['New voyage', '__hh.goTo("screen_title")', one('[data-action="new-game"]'), 'document.querySelector("[data-screen]").dataset.screen === "screen_captain_select"'],
				]) for (const [gap, n] of [[120, 2], [200, 2], [260, 2], [110, 3]]) {
					await page.eval(`void __hh.goTo('screen_title'); ${open}`);
					await sleep(380);
					await burst(page, way, target, gap, n);
					const label = `${name}, ${way}, ${n} x ${gap} ms`;
					if (await page.eval(done)) bad.push(`${label}: confirmed by a slip`);
					if (!await page.eval(`${armed} !== null`)) { bad.push(`${label}: not armed`); continue; }
					await sleep(400);
					await burst(page, way, armed, 0, 1);
					if (!await page.eval(done)) bad.push(`${label}: a calm second press did nothing`);
				}
				assert.deepEqual([...bad, ...page.problems], []);
				await page.close();
			}));
		});
		test('what stays free: the first press, repeats on the same screen, other keys, presses after 350 ms; a held key never acts on a new screen', async () => {
			const page = await at('&screen=screen_port'), dock = name => one(`[data-tut="dock-${name}"]`);
			await page.eval('__hh.dispatch({ type: "tutorial.off" })');
			await sleep(400);
			for (const way of ['mouse', 'enter']) {
				await burst(page, way, dock('market'), 0, 1);
				await sleep(300);
				await burst(page, way, dock('guild'), 0, 1);
				assert.equal(await shown(page), 'screen_guild_hall', `${way}: a second press after 350 ms counts`);
				await sleep(400);
			}
			// Another key, or Tab in between, is a decision of its own.
			await page.eval(`${dock('market')}.focus()`);
			for (const [code, want] of [['Enter', 'screen_market'], ['Digit2', 'screen_guild_hall'], ['Digit3', 'screen_shipyard'], ['KeyL', 'screen_ledger'], ['KeyL', 'screen_shipyard']]) { await page.key(code); assert.equal(await shown(page), want, code); }
			await page.eval(`${dock('market')}.focus()`);
			await page.key('Enter');
			await page.key('Tab');
			await page.eval(`${dock('guild')}.focus()`);
			await page.key('Enter');
			assert.equal(await shown(page), 'screen_guild_hall', 'Tab, then Enter');
			await sleep(400);
			for (const code of ['Enter', 'Space']) {
				await page.eval(`__hh.goTo('screen_port'); ${dock('market')}.focus(); __hh.events.length = 0`);
				const key = { code, key: code === 'Space' ? ' ' : 'Enter', windowsVirtualKeyCode: code === 'Space' ? 32 : 13, text: code === 'Space' ? ' ' : '\r' };
				await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...key });
				if (code === 'Space') await page.eval(`__hh.goTo('screen_market')`); // the screen changes by itself while the key is down
				await page.eval('document.querySelector("[data-tut=market-action]").focus()');
				for (let i = 0; i < 12; i++) { await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', autoRepeat: true, ...key }); await sleep(40); }
				await page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...key, text: undefined });
				assert.deepEqual(await page.eval('[[...document.querySelectorAll("[data-screen]")].at(-1).dataset.screen, __hh.events.filter(e => e.type.startsWith("goods")).length]'), ['screen_market', 0], `held ${code}`);
				await page.key(code);
				assert.equal(await page.eval('__hh.events.filter(e => e.type.startsWith("goods")).length'), 1, `${code} pressed again`);
				await sleep(400);
			}
			clean(page);
			await page.close();
		});
	});
	test('stepper and segment by keyboard; digits do not reach the dock', async () => {
		const page = await at('&screen=screen_market');
		await bench(page);
		await page.eval('document.querySelector(\'[role="spinbutton"]\').focus()');
		for (const code of ['ArrowRight', 'PageUp', 'End', 'Home', 'Digit3', 'Digit9', 'Backspace', 'Digit9', 'Digit9']) await page.key(code);
		assert.deepEqual(await got(page), [6, 16, 40, 1, 3, 39, 3, 39, 40]);
		assert.equal(await page.eval('document.querySelector(\'[data-screen="screen_market"]\') !== null'), true);
		await page.eval('document.querySelector(\'[role="radio"]\').focus()');
		for (const code of ['ArrowRight', 'ArrowRight', 'Home']) await page.key(code);
		assert.deepEqual(await got(page), ['b', 'a']);
		// Held + speeds up and stops at release.
		await page.eval(`${by('qty-less')}.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`);
		await sleep(900);
		await page.eval(`${by('qty-less')}.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))`);
		const held = (await got(page)).length;
		await sleep(300);
		assert.ok(held >= 3 && held <= 6, `${held} steps in 0.9 s`);
		assert.deepEqual(await got(page), []);
		clean(page);
		await page.close();
	});
	test('Escape: four cases, and the site hears it only on the title', async () => {
		const page = await at('');
		await page.eval('window.heard = 0; document.addEventListener("keydown", e => { if (e.key === "Escape") heard++; });');
		const state = () => page.eval('[document.querySelector("[data-screen]:not(.is-under)").dataset.screen, document.querySelector("[data-overlay]:not([data-overlay=overlay_tutorial], [inert])")?.dataset.overlay ?? null, heard]');
		await page.key('Escape');
		assert.deepEqual(await state(), ['screen_title', null, 1]);
		await page.eval('void __hh.goTo("screen_captain_select")');
		await page.key('Escape');
		assert.deepEqual(await state(), ['screen_title', null, 1]);
		await page.eval('__hh.dispatch({ type: "campaign.start", captainId: "captain_mai", seed: 1 }).ok');
		await page.key('Escape');
		await page.key('Digit5');
		await page.key('KeyW');
		assert.deepEqual(await state(), ['screen_sea_map', 'overlay_almanac', 1]);
		await page.key('Escape');
		await page.key('Escape');
		assert.deepEqual(await state(), ['screen_port', null, 1]);
		await page.key('Escape');
		assert.deepEqual(await state(), ['screen_port', 'overlay_settings', 1]);
		await page.key('KeyP');
		assert.deepEqual(await state(), ['screen_port', null, 1]);
		clean(page);
		await page.close();
	});
	test('W and P opened by key: closed by the same key or Escape, the button they press gets the focus', async () => {
		const page = await at('&screen=screen_market');
		await bench(page);
		const top = '[document.querySelector("[data-overlay]:not([data-overlay=overlay_tutorial], [inert])")?.dataset.overlay ?? null, document.activeElement.dataset.action ?? null]';
		for (const [key, overlay, action] of [['KeyW', 'overlay_almanac', 'almanac'], ['KeyP', 'overlay_settings', 'settings']]) for (const shut of [key, 'Escape']) {
			await page.eval(`${by('t-go')}.focus()`);
			await page.key(key);
			assert.equal((await page.eval(top))[0], overlay, key);
			await page.key(shut);
			assert.deepEqual(await page.eval(top), [null, action], `${key} closed by ${shut}`);
		}
		// Settings over the almanac: Escape goes back one layer at a time.
		await page.key('KeyW');
		await page.key('KeyP');
		assert.equal(await page.eval('__hh.events.findLast(e => e.type === "overlayChanged").overlayId'), 'overlay_settings');
		await page.key('Escape');
		assert.equal((await page.eval(top))[0], 'overlay_almanac');
		await page.key('Escape');
		assert.deepEqual(await page.eval(top), [null, 'almanac']);
		// No status bar here, so P still opens settings by itself.
		await page.eval('void __hh.goTo("screen_title"); __hh.goTo("screen_captain_select")');
		await page.key('KeyP');
		assert.equal((await page.eval(top))[0], 'overlay_settings');
		await page.key('KeyP');
		assert.equal((await page.eval(top))[0], null);
		clean(page);
		await page.close();
	});
	test('wind turns during a voyage: the strip never goes back to the day of cast-off, M32 plays once', async () => {
		const page = await at('&screen=screen_port');
		const trip = leg => ({ ...voyage(leg), encounter: { ...voyage(leg).encounter, enemyId: 'reef_raider', isBoss: false, script: null, day: 2, choiceId: leg === 'encounter' ? null : 'enc_fight', outcome: leg === 'result' || leg === 'returning' ? 'win' : null } });
		await page.eval(`(async () => { const path = '/playable/haggle-harbor/', { fx } = await import(path + 'fx/fx.js'), { motion } = fx;
			window.turns = 0; window.frameModule = await import(path + 'ui/frame.js');
			__hh.setState({ ...__hh.getState(), day: 9 });
			fx.motion = (el, id, ...more) => { if (id === 'M32') turns++; return motion(el, id, ...more); };
			__hh.setState({ ...__hh.getState(), voyage: ${JSON.stringify(trip('sailing'))} }); })()`);
		const strip = () => page.eval('[document.querySelector("[data-screen]").dataset.screen, document.querySelector(".wind-now b").textContent, frameModule.shownDay(), document.documentElement.dataset.phase, turns]');
		// The real voyage screen plays the days and meets the enemy by itself.
		assert.ok(await page.until('document.querySelector("[data-screen]").dataset.screen === "screen_encounter"', 9000), 'meets the enemy');
		assert.deepEqual(await strip(), ['screen_encounter', 'Day 11', 11, 'phase_north_wind', 1]);
		for (const leg of ['battle', 'result']) {
			await page.eval(`__hh.setState({ ...__hh.getState(), voyage: ${JSON.stringify(trip(leg))} })`);
			assert.deepEqual(await strip(), [`screen_${leg}`, 'Day 11', 11, 'phase_north_wind', 1]);
		}
		await page.eval('__hh.setState({ ...__hh.getState(), day: 12, portId: "lotus_float", voyage: null }); __hh.goTo("screen_port")');
		assert.deepEqual(await strip(), ['screen_port', 'Day 12', 12, 'phase_north_wind', 1]);
		clean(page);
		await page.close();
	});
	test('shortcuts off: digits and letters do nothing, Escape still works', async () => {
		const page = await at('&screen=screen_port');
		await page.eval(`(async () => { const { screen } = await import('/playable/haggle-harbor/screens/market.js'), mount = screen.mount; screen.mount = (root, ctx, params) => { window.ctx = ctx; return mount(root, ctx, params); }; })()`);
		await page.key('Digit1');
		await page.eval('ctx.setSettings({ shortcuts: false })');
		for (const code of ['Digit3', 'KeyL', 'KeyW', 'KeyP']) await page.key(code);
		assert.deepEqual(await page.eval('[...document.querySelectorAll("[data-screen], [data-overlay]:not([data-overlay=overlay_tutorial])")].map(e => e.dataset.screen ?? e.dataset.overlay)'), ['screen_market']);
		await page.key('Escape');
		assert.ok(await page.eval('document.querySelector(\'[data-screen="screen_port"]\') !== null'));
		clean(page);
		await page.close();
	});
	test('ledger lies on top: the market keeps its elements and scroll, and the ledger button gets the focus back', async () => {
		const page = await at('&screen=screen_market', { width: 318, height: 478 });
		await bench(page);
		await page.eval(`(() => { const s = document.querySelector('[data-screen="screen_market"]'); s.append(Object.assign(document.createElement('div'), { style: 'height:900px' })); ${by('t-go')}.id = 'mine'; ${by('t-go')}.focus(); s.scrollTop = 60; })()`);
		await page.key('KeyL');
		assert.equal(await page.eval('document.querySelector(\'[data-screen="screen_ledger"]\') !== null && document.getElementById("mine").closest("[inert]") !== null'), true);
		await page.key('KeyL');
		assert.deepEqual(await page.eval('[document.activeElement.dataset.tut, document.querySelector(\'[data-screen="screen_ledger"]\'), document.querySelector(\'[data-screen="screen_market"]\').scrollTop]'), ['dock-ledger', null, 60]);
		await page.key('Digit4');
		await page.key('Digit3');
		assert.deepEqual(await page.eval('[...document.querySelectorAll("[data-screen]")].map(e => e.dataset.screen)'), ['screen_shipyard']);
		clean(page);
		await page.close();
	});
	test('a screen that returns a promise is shown to the end, then gets out of the way with all events', async () => {
		const page = await at('&screen=screen_port');
		await page.eval(`(async () => {
			const path = '/playable/haggle-harbor/', { screen } = await import(path + 'screens/port.js'), sea = (await import(path + 'screens/voyage.js')).screen, mount = sea.mount;
			const { actions } = await import(path + 'sys/voyage.js');
			screen.mount = root => { root.append(document.createElement('h1')); return { update: (s, events) => (events.length ? new Promise(done => { window.finish = done; }) : undefined), focusTarget: () => null, destroy() {} }; };
			sea.mount = (...args) => ({ ...mount(...args), update: (s, events) => { window.led = events.map(e => e.type); } });
			actions['voyage.castOff'] = { check: () => null, list: () => [], apply(d, a, emit) { d.voyage = { leg: 'sailing', toPortId: a.toPortId }; emit('portUnlocked', { portId: 'agar_bay' }); } };
			__hh.goTo('screen_market'); __hh.goTo('screen_port');
			__hh.dispatch({ type: 'voyage.castOff', toPortId: 'lotus_float' });
		})()`);
		const now = () => page.eval('document.querySelector("[data-screen]").dataset.screen');
		await sleep(150);
		assert.equal(await now(), 'screen_port');
		await page.eval('finish()');
		await sleep(50);
		assert.deepEqual([await now(), await page.eval('led')], ['screen_voyage', ['portUnlocked']]);
		clean(page);
		await page.close();
	});
	test('debug never writes to localStorage; corrupt text in the real one does not stop the game', async () => {
		const page = await at('&screen=screen_port');
		assert.equal(await page.eval('localStorage.length'), 0);
		await page.goto(`${site.origin}${GAME_URL}?lang=en`);
		await page.until('document.querySelector("[data-screen]") !== null');
		await page.eval('localStorage.setItem("milaan.haggleHarbor.settings", "{broken")');
		await page.goto(`${site.origin}${GAME_URL}?lang=vi`);
		assert.ok(await page.until('document.querySelector("[data-screen]") !== null'));
		await page.eval('localStorage.clear()');
		clean(page);
		await page.close();
	});
	test('storage that throws even when touched: play goes on over many screens and the warning comes exactly once', async () => {
		const page = await browser.page({ before: "Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } })" }), press = async query => { assert.ok(await page.until(`${query} !== null`, 9000), query); await sleep(360); assert.ok(await page.click(query), query); };
		const one = query => `document.querySelector('${query}')`, screen = id => page.until(`document.querySelector('[data-screen]').dataset.screen === '${id}' && !document.querySelector('[data-overlay=overlay_dialogue]')`, 15000);
		await page.goto(`${site.origin}${GAME_URL}?lang=en`);
		await press(one('[data-action="new-game"]'));
		await page.eval(`(() => { window.told = 0; new MutationObserver(all => all.forEach(m => m.addedNodes.forEach(n => { if (n.matches?.('.banner') && n.textContent.includes(${JSON.stringify(TEXT.common['common.save_failed'][0])})) told++; }))).observe(document.body, { childList: true, subtree: true }); })()`);
		await press(one('[data-action="begin"]'));
		while (await page.until(one('[data-action="dialogue-skip"], [data-overlay="overlay_dialogue"] .btn--primary') + ' !== null', 1500)) { await sleep(360); await page.click(one('[data-overlay="overlay_dialogue"] .btn--primary')); }
		assert.ok(await screen('screen_port'));
		await press(one('[data-tut="dock-market"]'));
		await press(one('[data-tut="market-action"]'));
		await press(one('[data-tut="dock-sail"]'));
		await press(one('[data-port="lotus_float"]'));
		await press(one('[data-action="cast-off"]'));
		assert.ok(await screen('screen_voyage'));
		assert.ok(await screen('screen_port'), 'lands');
		await press(one('[data-tut="dock-guild"]'));
		assert.ok(await screen('screen_guild_hall'));
		assert.equal(await page.eval('told'), 1);
		clean(page);
		await page.close();
	});
	test('a file that cannot load gives a readable error and a retry button', async () => {
		const bad = await serve({ rewrite: (path, text) => (path.endsWith('/sys/market.js') ? 'export const broken = ;' : text) });
		const page = await browser.page();
		await page.goto(`${bad.origin}${GAME_URL}?lang=fr`);
		assert.equal(await page.until('document.querySelector("#boot button")?.textContent'), TEXT.common['common.retry'][3]);
		assert.equal(await page.eval('document.querySelector("#boot p").textContent'), TEXT.common['common.load_error'][3]);
		await page.close();
		await bad.close();
	});
	test('dock dots light up for a hand-over, a report or a weak hull, with the reason in the label, and go out again', async () => {
		// Its own copy of the four rules frame.js asks, so the test holds before and after streams 6, 7 and 10 land.
		const rules = { 'sys/quests.js': ['canReport', 'deliverQuote'], 'sys/contracts.js': ['handOverBlock'], 'sys/ship.js': ['hullWeak'] };
		const faked = await serve({ rewrite(path, text) {
			if (!path.endsWith('/ui/frame.js')) return text;
			let out = text;
			for (const [file, names] of Object.entries(rules)) {
				out = out.replace(new RegExp(`import \\{([^}]*)\\} from '\\.\\./${file}';`), (all, list) => {
					const rest = list.split(',').map(x => x.trim()).filter(x => !names.includes(x));
					return rest.length ? `import { ${rest.join(', ')} } from '../${file}';` : '';
				});
			}
			return `const canReport = () => rule.report, deliverQuote = () => rule.quest, handOverBlock = () => rule.block, hullWeak = () => rule.weak;\nconst rule = window.rule = { report: false, quest: null, block: { reason: 'invalid', data: {} }, weak: false };\n${out}`;
		} });
		const page = await browser.page();
		await page.goto(`${faked.origin}${GAME_URL}?lang=en&debug=1&seed=1&fx=0&screen=screen_port`);
		await page.until('window.__hh && __hh.ready.then(() => true)');
		const dots = (rule, contracts = []) => page.eval(`(() => { Object.assign(rule, { report: false, quest: null, block: { reason: 'invalid', data: {} }, weak: false }, ${JSON.stringify(rule)});
			__hh.setState({ ...__hh.getState(), contracts: ${JSON.stringify(contracts)} });
			return ['guild', 'shipyard'].map(n => { const b = document.querySelector('[data-tut="dock-' + n + '"]'); return b.querySelector('.dock-dot').getClientRects().length ? b.getAttribute('aria-label') : null; }); })()`);
		const guild = `Guild Hall · ${en.t('port.next_task')}`, yard = `Shipyard · ${en.t('port.hull_low')}`, order = templateId => [{ contractId: 'c1', templateId }];
		assert.deepEqual(await dots({}), [null, null]);
		assert.deepEqual(await dots({ report: true }), [guild, null]);
		assert.deepEqual(await dots({ weak: true }), [null, yard]);
		assert.deepEqual(await dots({ quest: { blocked: null } }), [guild, null]);
		assert.deepEqual(await dots({ quest: { blocked: { reason: 'invalid', data: {} } } }), [null, null]);
		assert.deepEqual(await dots({ block: null }, order('contract_procure')), [guild, null]);
		assert.deepEqual(await dots({}, order('contract_procure')), [null, null]);
		assert.deepEqual(await dots({ block: null }, order('contract_deliver')), [null, null], 'a delivery settles itself on arrival');
		clean(page);
		await page.close();
		await faked.close();
	});
	test('the wind-change toast of a real voyage covers neither the status bar nor the chips of the voyage', async () => {
		const problems = [], trip = { ...voyage('sailing'), encounter: null };
		for (const [width, height] of [[480, 480], ...FRAMES]) for (const query of ['&lang=fr', '&lang=th', '&pseudo=1']) {
			const page = await browser.page({ width, height });
			await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&screen=screen_port${query}`);
			await page.until('window.__hh && __hh.ready.then(() => true)');
			await page.eval(`__hh.setState({ ...__hh.getState(), day: 19, coins: 999999, voyage: ${JSON.stringify(trip)} })`);
			const found = await page.eval(`(async () => { for (let i = 0; i < 60 && !document.querySelector('.toast'); i++) __hh.stepBattle(1);
				if (!document.querySelector('.toast')) return ['no toast'];
				await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
				const r = e => e.getBoundingClientRect(), a = r(document.querySelector('.toast')), parts = [...document.querySelectorAll('.status > *, .chip')].filter(e => e.getClientRects().length);
				return [...(parts.length < 7 ? ['parts missing'] : []), ...(a.bottom > innerHeight ? ['off the window'] : []),
					...parts.filter(e => r(e).bottom > a.top && r(e).top < a.bottom && r(e).right > a.left && r(e).left < a.right).map(e => 'covers ' + (e.dataset.tut ?? e.dataset.action ?? e.textContent))]; })()`);
			problems.push(...[...found, ...page.problems].map(p => `${width}x${height} ${query}: ${p}`));
			await page.close();
		}
		assert.deepEqual(problems, []);
	});
	test('the toast of dropped cargo covers neither hull, nor the battle controls, nor the status bar', async () => {
		const problems = [], fight = { ...voyage('battle'), encounter: { ...voyage('battle').encounter, enemyId: 'reef_raider', isBoss: false, script: null, choiceId: 'enc_fight' } };
		for (const [width, height] of [[480, 480], ...FRAMES]) for (const query of ['&lang=en', '&lang=fr', '&lang=th', '&pseudo=1']) {
			const page = await browser.page({ width, height });
			await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&screen=screen_port${query}`);
			await page.until('window.__hh && __hh.ready.then(() => true)');
			await page.eval(`__hh.setState({ ...__hh.getState(), cargo: { sea_salt: { qty: 9, cost: 9 } }, voyage: ${JSON.stringify(fight)} })`);
			await sleep(300); // the battle ignores its first 250 ms
			await page.key('Digit3'); // cargo is dropped while withdrawing
			const found = await page.eval(`(async () => { const drop = document.querySelector('[data-action="jettison"]');
				for (let i = 0; i < 80 && !document.querySelector('.toast'); i++) { document.querySelector('[data-action="battle-hint"]')?.click(); drop.click(); __hh.stepBattle(1); }
				if (!document.querySelector('.toast')) return ['no toast'];
				await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
				const r = e => e.getBoundingClientRect(), a = r(document.querySelector('.toast')), parts = [...document.querySelectorAll('.status > *, .bt-side, .split-panel button, .split-panel .meter')].filter(e => e.getClientRects().length);
				return [...(parts.length < 15 ? ['parts missing: ' + parts.length] : []), ...(a.bottom > innerHeight ? ['off the window'] : []),
					...parts.filter(e => r(e).bottom > a.top && r(e).top < a.bottom && r(e).right > a.left && r(e).left < a.right).map(e => 'covers ' + (e.dataset.tut ?? e.dataset.action ?? e.textContent))]; })()`);
			problems.push(...[...found, ...page.problems].map(p => `${width}x${height} ${query}: ${p}`));
			await page.close();
		}
		assert.deepEqual(problems, []);
	});
	test('CSS motion stops with fx=0 and with reduced motion, and only then', async () => {
		for (const [query, still] of [['&fx=0', true], ['', false]]) {
			const page = await browser.page();
			await page.goto(`${site.origin}${GAME_URL}?lang=en&debug=1&seed=1&screen=screen_port${query}`);
			await page.until('window.__hh && __hh.ready.then(() => true)');
			const now = () => page.eval('document.documentElement.hasAttribute("data-still")');
			await page.eval(`(async () => { const { screen } = await import('/playable/haggle-harbor/screens/market.js'), mount = screen.mount; screen.mount = (root, c, params) => { window.ctx = c; return mount(root, c, params); }; __hh.goTo('screen_market'); })()`);
			assert.equal(await now(), still, query);
			await page.eval('ctx.setSettings({ reducedMotion: true })');
			assert.equal(await now(), true);
			await page.eval('ctx.setSettings({ reducedMotion: false })');
			assert.equal(await now(), still, 'fx=0 wins over the setting');
			clean(page);
			await page.close();
		}
	});
	test('a toast starts below the save banner, also when the banner comes later or wraps', async () => {
		for (const [width, height] of FRAMES) {
			const page = await at('&screen=screen_port', { width, height });
			const gap = () => page.eval(`(async () => { await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
				const r = s => document.querySelector(s).getBoundingClientRect(), toast = r('.toast'); return Math.round(toast.top - Math.max(...[...document.querySelectorAll('.banner:not([hidden])')].map(e => e.getBoundingClientRect().bottom), r('[data-tut="wind"]').bottom)); })()`);
			await page.eval('__hh.dispatch({ type: "nope" }).ok');
			assert.ok(await gap() >= 0, `${width}x${height}: under the wind strip`);
			await page.eval(`(async () => { const { screen } = await import('/playable/haggle-harbor/screens/market.js'), mount = screen.mount; screen.mount = (root, c, params) => { window.ctx = c; return mount(root, c, params); }; __hh.goTo('screen_market'); ctx.bus.emit({ type: 'saveFailed' }); })()`);
			assert.equal(await page.eval('document.querySelectorAll(".banner").length'), 1);
			assert.ok(await gap() >= 0, `${width}x${height}: under the banner`);
			clean(page);
			await page.close();
		}
	});
	test('banners and strips take no space: rows, buttons and cards stay where they are; toast, tray, main button and dock stay clear', async () => {
		const bad = [];
		await Promise.all(FRAMES.map(async ([width, height]) => {
			const short = width > height && height < 420;
			for (const query of width === 318 ? [...C.LANGS.map(l => `&lang=${l}`), '&pseudo=1'] : ['&lang=fr', '&pseudo=1']) for (const id of ['screen_market', 'screen_guild_hall', 'screen_port', 'screen_shipyard', 'screen_sea_map']) {
				const page = await at(`${query}&screen=${id}`, { width, height }, ''), label = `${width}x${height} ${query} ${id}`;
				await page.eval(`(async () => { __hh.dispatch({ type: 'tutorial.off' }); __hh.setState({ ...__hh.getState(), hull: 20, cargo: { fish_sauce: { qty: 5, cost: 60 } } });
					const root = '/playable/haggle-harbor/', { screen } = await import(root + 'screens/ledger.js'), mount = screen.mount; screen.mount = (el, c, params) => { window.ctx = c; return mount(el, c, params); }; __hh.goTo('screen_ledger');
					// The market was drawn during the tutorial, so it starts at Max with one more line in the tray. Real languages must fit that too; 40% longer text at 318x478 fits one unit only.
					if (${width === 318 && query === '&pseudo=1'}) __hh.goTo('screen_port');
					__hh.goTo('${id}');
					window.fx = (await import(root + 'fx/fx.js')).fx;
					window.R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
					window.spots = () => JSON.stringify([...document.querySelectorAll('.content button, .content [data-good], .content .card, .dock .btn')].filter(e => e.getClientRects().length).map(R));
					window.settled = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
					window.over = () => { const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1], top = [...document.querySelectorAll('.banner:not([hidden]), .toast')].map(e => [e.className, R(e)]), out = [];
						const keep = [...document.querySelectorAll('.content .btn--primary, .tray, [data-action="repair"], .dock .btn, .status > *')].filter(e => e.getClientRects().length && !e.closest('[data-card]'));
						for (const [name, r] of top) for (const e of keep) if (hit(r, R(e))) out.push(name + ' covers ' + (e.dataset.action ?? e.className));
						for (let i = 0; i < top.length; i++) for (let j = 0; j < i; j++) if (hit(top[i][1], top[j][1])) out.push(top[i][0] + ' on ' + top[j][0]);
						for (const [name, r] of top) if (r[0] < 0 || r[2] > innerWidth || r[3] > innerHeight) out.push(name + ' off the window');
						return out; }; })()`);
				await sleep(600);
				const before = await page.eval('spots()'), look = async (what, count) => {
					const [now, over, shown] = await page.eval('settled().then(() => [spots(), over(), document.querySelectorAll(".banner:not([hidden])").length])');
					if (now !== before) bad.push(`${label}: ${what} moved something`);
					// Known limit: with 40% longer text, 318x478 has no room for the save warning, a two-line toast and the tray together. All real languages fit.
					if (width === 318 && query === '&pseudo=1' && what.startsWith('three')) over.splice(0, over.length, ...over.filter(o => !/^toast .* covers panel tray$/.test(o)));
					bad.push(...over.map(o => `${label}: ${what}: ${o}`));
					if (!count.includes(shown)) bad.push(`${label}: ${what}: ${shown} banners`);
				};
				await page.eval('void fx.celebrate("trustChanged", { type: "trustChanged", portId: "lantern_wharf", before: 45, after: 52, tierBefore: "trust_stranger", tierAfter: "trust_regular", cause: "trade" }); ctx.notices.toast(ctx.t("common.action_failed"), "warn")');
				await sleep(550);
				await look('strip and toast', [1]);
				// A press on the strip only takes it away.
				const state = await page.eval('JSON.stringify([__hh.getState(), document.querySelector("[data-screen]").dataset, spots()])');
				await page.click('document.querySelector(".banner")');
				if (await page.eval('JSON.stringify([__hh.getState(), document.querySelector("[data-screen]").dataset, spots()])') !== state) bad.push(`${label}: the press on the strip did more`);
				await look('strip gone', [0]);
				await page.eval('ctx.notices.banner(ctx.t("story.free_trade"), "good"); ctx.notices.banner(ctx.t("guild.missed", { port: ctx.fmt.name("lantern_wharf"), trust: "10" }), "bad"); ctx.bus.emit({ type: "saveFailed" }); ctx.notices.toast(ctx.t("common.action_failed"), "warn")');
				await look('three banners and a toast', short ? [1] : [1, 2]);
				const order = await page.eval('[...document.querySelectorAll(".banner")].map(e => e.dataset.rank).join("")');
				if (order !== '012') bad.push(`${label}: order ${order}`);
				for (let left = 2; left >= 0; left--) { await page.eval('document.querySelector(".banner:not([hidden]) button").click()'); await look(`${left} left`, left ? [1, 2].slice(0, Math.min(left, short ? 1 : 2)) : [0]); }
				bad.push(...page.problems);
				await page.close();
			}
		}));
		assert.deepEqual(bad, []);
	});
	test('a strip already read ends with the screen, a fresh one follows, a banner with Close stays; one that leaves by itself does not eat the next press', async () => {
		const page = await at('&screen=screen_market', {}, ''), strip = 'void fxm.celebrate("trustChanged", { type: "trustChanged", portId: "lantern_wharf", before: 45, after: 52, tierBefore: "trust_stranger", tierAfter: "trust_regular", cause: "trade" })', count = () => page.eval('document.querySelectorAll(".banner:not([data-rank])").length');
		await page.eval('__hh.dispatch({ type: "tutorial.off" }); import("/playable/haggle-harbor/fx/fx.js").then(m => { window.fxm = m.fx; })');
		await page.eval(strip); await sleep(500);
		await page.eval('__hh.goTo("screen_guild_hall")');
		assert.equal(await count(), 1, 'half a second is too short to read');
		await sleep(900);
		await page.eval('__hh.goTo("screen_market")');
		assert.equal(await count(), 0);
		await page.eval(strip); await sleep(500);
		const act = 'document.querySelector("[data-tut=market-action]")', bought = () => page.eval('__hh.events.filter(e => e.type === "goodsBought").length'), was = await bought();
		await page.click(act);
		await page.eval('document.querySelector(".banner:not([data-rank])").remove()');
		await page.click(act);
		assert.equal(await bought(), was + 2);
		clean(page);
		await page.close();
	});
	/** A page with window.ctx, without the tutorial, with motion. */
	const live = async (query, options) => {
		const page = await at(query, options, '');
		await page.eval(`(async () => { __hh.dispatch({ type: 'tutorial.off' }); const { screen } = await import('/playable/haggle-harbor/screens/ledger.js'), mount = screen.mount, id = '${query.match(/screen=(\w+)/)[1]}';
			screen.mount = (el, c, params) => { window.ctx = c; return mount(el, c, params); }; __hh.goTo('screen_ledger'); __hh.goTo(id); })()`);
		return page;
	};
	const DONE = '{ type: "questStateChanged", questId: "q_ch1_02", state: "done", rewardCoin: 0, chapterDone: false }', PORT = '{ type: "portUnlocked", portId: "blue_kiln" }';
	const LAST = '{ type: "questStateChanged", questId: "q_ch2_03", state: "done", rewardCoin: 0, chapterDone: true }', MISSED = '{ type: "debtOverdue", portId: "blue_kiln", trustDelta: -3 }';
	const banners = page => page.eval('[...document.querySelectorAll(".banner")].map(e => e.textContent.trim())');
	test('quest-done and port-opened banners leave after 6 s in sight, held by an overlay or the pointer; the others stay; nothing moves and no press is lost', async () => {
		const wide = { width: 1280, height: 720 };
		await Promise.all([async () => {
			const page = await live('&screen=screen_market', wide), spots = () => page.eval('[...document.querySelectorAll(".status, .content button, .dock button")].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); }).join("|")');
			await sleep(400);
			const before = await spots();
			await page.eval(`ctx.notices.play([${DONE}, ${PORT}])`); await sleep(5000);
			assert.equal((await banners(page)).length, 2, 'both still there after 5 s');
			assert.equal(await spots(), before);
			assert.ok(await page.until('!document.querySelector(".banner")', 2500), 'both gone');
			assert.equal(await spots(), before);
			clean(page); await page.close();
		}, async () => { // Presses all the time while a banner leaves.
			const page = await live('&screen=screen_market', wide), act = 'document.querySelector("[data-tut=market-action]")', bought = () => page.eval('__hh.events.filter(e => e.type === "goodsBought").length');
			await page.eval('__hh.setState({ ...__hh.getState(), coins: 5000 }); __hh.goTo("screen_port"); __hh.goTo("screen_market")');
			await page.eval(`ctx.notices.play([${PORT}])`); await sleep(5300);
			const was = await bought();
			let clicks = 0, after = 0;
			while (after < 3 && clicks < 15) { await page.click(act, { fast: true }); clicks++; if (!(await banners(page)).length) after++; await sleep(40); }
			assert.equal(after, 3, 'the banner left between two presses');
			assert.equal(await bought(), was + clicks);
			clean(page); await page.close();
		}, async () => {
			const page = await live('&screen=screen_market', wide), mouse = (x, y) => page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
			await page.eval(`ctx.notices.play([${PORT}])`); await sleep(300);
			await page.eval('void __hh.openOverlay("overlay_almanac")'); await sleep(6500);
			assert.equal((await banners(page)).length, 1, 'an overlay stops the clock');
			await page.key('Escape');
			const [x, y] = await page.eval('(() => { const r = document.querySelector(".banner-text").getBoundingClientRect(); return [r.x + 5, r.y + r.height / 2]; })()');
			await mouse(x, y); await sleep(6800);
			assert.equal((await banners(page)).length, 1, 'the pointer holds it');
			await mouse(640, 700); await sleep(500);
			assert.equal((await banners(page)).length, 1, 'one more second after it is let go');
			await sleep(1300);
			assert.deepEqual(await banners(page), []);
			clean(page); await page.close();
		}, async () => {
			const page = await live('&screen=screen_port', wide);
			await page.eval(`ctx.notices.play([${PORT}])`); await sleep(400);
			await page.eval('__hh.goTo("screen_market")');
			assert.equal((await banners(page)).length, 1, 'too short to read');
			await sleep(1200);
			await page.eval('__hh.goTo("screen_port")');
			assert.deepEqual(await banners(page), []);
			await page.eval(`ctx.notices.play([${MISSED}, ${LAST}])`); await sleep(1500);
			await page.eval('__hh.goTo("screen_market")'); await sleep(8500);
			assert.deepEqual(await banners(page), [en.t('guild.missed', { port: 'Blue Kiln', trust: '3' }), en.t('story.free_trade')], 'these wait to be closed');
			clean(page); await page.close();
		}, async () => { // Closing one by mouse hands the focus to the next Close button: that alone must not hold it.
			const page = await live('&screen=screen_market', wide), close = 'document.querySelector(".banner:not([hidden]) button")', onNext = 'document.querySelector(".banner").contains(document.activeElement)';
			await page.eval(`ctx.notices.play([${DONE}, ${PORT}])`); await sleep(1200);
			await page.click(close); await page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 640, y: 700 });
			assert.deepEqual([(await banners(page)).length, await page.eval(onNext)], [1, true]);
			assert.ok(await page.until('!document.querySelector(".banner")', 7000), 'leaves although it has the focus');
			clean(page); await page.close();
		}, async () => { // The same by keyboard: somebody is on that button, so it stays until the focus moves on.
			const page = await live('&screen=screen_market', wide), close = 'document.querySelector(".banner:not([hidden]) button")', onNext = 'document.querySelector(".banner").contains(document.activeElement)';
			await page.eval(`ctx.notices.play([${DONE}, ${PORT}])`); await sleep(1200);
			await page.key('Tab'); await page.eval(`${close}.focus()`); await page.key('Enter');
			assert.deepEqual([(await banners(page)).length, await page.eval(onNext)], [1, true]);
			await sleep(7000);
			assert.equal((await banners(page)).length, 1, 'keyboard focus holds it');
			await page.key('Tab');
			assert.ok(await page.until('!document.querySelector(".banner")', 2500), 'gone once the focus has left');
			clean(page); await page.close();
		}].map(run => run()));
	});
	test('a toast that appears under a resting pointer leaves on time and lets the press through', async () => {
		const page = await live('&screen=screen_market', { width: 360, height: 640 }), show = 'ctx.notices.toast("Bought 3 Pearls")';
		await page.eval(show); await sleep(300);
		const [x, y] = await page.eval('(() => { const r = document.querySelector(".toast").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()');
		await page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
		assert.ok(await page.until('!document.querySelector(".toast")', 3000), 'the first one leaves');
		await page.eval(show); await sleep(300);
		const below = await page.eval(`(() => { const e = document.elementFromPoint(${x}, ${y}); window.pressed = 0; e.addEventListener('click', () => { pressed++; }); return document.querySelector('.toast').getBoundingClientRect().top < ${y} && !e.closest('.toasts'); })()`);
		assert.ok(below, 'the row under the toast can be reached');
		for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
		assert.equal(await page.eval('pressed'), 1);
		assert.ok(await page.until('!document.querySelector(".toast")', 2500), 'the pointer still rests there and the toast leaves');
		clean(page); await page.close();
	});
	test('banner and toast are placed where the new screen comes to rest, not where it slides in', async () => {
		const bad = [];
		for (const [width, height] of [[1280, 720], [740, 312], [360, 640]]) {
			const page = await live('&screen=screen_port', { width, height }), place = () => page.eval('[".banners", ".toasts"].map(q => { const { left, top, width, maxWidth } = document.querySelector(q).style; return [left, top, width, maxWidth].map(x => Math.round(parseFloat(x))); }).join(" ")');
			for (const id of ['screen_sea_map', 'screen_port', 'screen_market', 'screen_ledger']) {
				await page.eval('ctx.notices.banner(ctx.t("story.free_trade"), "good"); ctx.notices.toast("Bought 3 Pearls")'); await sleep(300);
				const [during, moving] = await page.eval(`(async () => { __hh.goTo('${id}'); await null; await new Promise(done => queueMicrotask(done)); const s = getComputedStyle(document.querySelector('.screen:not(.is-under)')).transform; return [[".banners", ".toasts"].map(q => { const { left, top, width, maxWidth } = document.querySelector(q).style; return [left, top, width, maxWidth].map(x => Math.round(parseFloat(x))); }).join(" "), s !== 'none']; })()`);
				await sleep(350);
				await page.eval('ctx.notices.toast("Bought 3 Pearls")'); await sleep(60);
				const rest = await place();
				if (during !== rest) bad.push(`${width}x${height} ${id}: ${during} then ${rest}`);
				if (id === 'screen_sea_map') assert.ok(moving, 'measured while the screen moves');
				await page.eval('document.querySelectorAll(".banner button").forEach(b => b.click())');
			}
			clean(page); await page.close();
		}
		assert.deepEqual(bad, []);
	});
	test('five frames, seven languages, 40% longer text and long names, with and without key hints: dock and status buttons fully visible, 44 px, nothing covered', async () => {
		// Two-line names until i18n/names.js is translated; Set Sail keeps its real French text.
		const LONG = ['Marché', 'Salle de guilde', 'Chantier naval', 'Registre'], problems = [];
		const measure = `(() => { const out = [], r = e => e.getBoundingClientRect(), hit = (a, b) => Math.min(r(a).right, r(b).right) - Math.max(r(a).left, r(b).left) > 1 && Math.min(r(a).bottom, r(b).bottom) - Math.max(r(a).top, r(b).top) > 1;
			if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways');
			const dock = document.querySelector('.dock'), wind = document.querySelector('.wind-left');
			if (dock.scrollHeight > dock.clientHeight || dock.scrollWidth > dock.clientWidth) out.push('dock scrolls');
			for (const e of document.querySelectorAll('.status button, .dock button')) {
				const b = r(e), name = e.dataset.action;
				if (b.width < 43.99 || b.height < 43.99) out.push(name + ' is small');
				if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) out.push(name + ' leaves the window');
				for (const [x, y] of [[4, b.height / 2], [b.width - 4, b.height / 2], [b.width / 2, 4], [b.width / 2, b.height - 4]]) if (!e.inert && !e.contains(document.elementFromPoint(b.left + x, b.top + y))) out.push(name + ' is covered or cut');
			}
			for (const e of dock.querySelectorAll('button')) {
				const label = e.querySelector('.btn-label'), parts = [label, e.querySelector('.btn-icon'), e.querySelector('kbd')].filter(p => p.getClientRects().length);
				if (label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1) out.push(e.dataset.action + ' text is cut');
				if (parts.some((a, i) => parts.some((b, k) => k > i && hit(a, b)))) out.push(e.dataset.action + ' parts overlap');
				if (parts.some(p => r(p).top < r(e).top || r(p).bottom > r(e).bottom)) out.push(e.dataset.action + ' parts stick out');
			}
			for (const e of document.querySelectorAll('.wind-left, .wind-short')) if (e.getClientRects().length && (e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight + 1)) out.push('wind text is cut');
			return out; })()`;
		for (const [width, height] of FRAMES) for (const query of [...C.LANGS.map(l => `&lang=${l}`), '&pseudo=1', '&lang=fr&long']) {
			const page = await browser.page({ width, height });
			await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&fx=0&screen=screen_port${query}`);
			await page.until('window.__hh && __hh.ready.then(() => true)');
			// The bubble of the tutorial lies over the dock on purpose.
			await page.eval('void __hh.dispatch({ type: "tutorial.off" })');
			assert.ok(await page.until('!document.querySelector("[data-overlay]")'), 'the tutorial leaves');
			if (query.endsWith('long')) await page.eval(`${JSON.stringify(LONG)}.forEach((name, i) => { document.querySelectorAll('.dock .btn-label')[i].textContent = name; })`);
			for (const keys of ['', ' with key hints']) {
				if (keys) await page.key('ShiftLeft');
				problems.push(...(await page.eval(measure)).map(p => `${width}x${height} ${query}${keys}: ${p}`));
			}
			problems.push(...page.problems);
			await page.close();
		}
		assert.deepEqual(problems, []);
	});
});
