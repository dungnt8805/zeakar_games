// Owned by QA. S8-3: screen_encounter by real mouse and keys in every state of SCREEN_SPECS section 9. Expected numbers come from
// lib/model.mjs, names from GLOSSARY, texts from UI_COPY and DIALOGUE_SCRIPT, never from the game.
// Run: node scripts/haggle-harbor/e2e/s8.mjs [--part pay|evade|tray|boss|double|stall|layout] [--shots <folder>]   (parts may run side by side)
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { FRAMES, GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { doc } from '../lib/paths.mjs';
import { atSea } from '../lib/rig.mjs';

const option = name => { const at = process.argv.indexOf(name); return at < 0 ? null : process.argv[at + 1]; };
const part = option('--part'), shots = option('--shots');
const { check, end } = report(`encounter screen${part ? ` ${part}` : ''}`);
const NAME = Object.fromEntries([...doc('GLOSSARY.md').matchAll(/^\| [^|]+ \| ([^|]+) \| `(\w+)` \|/gm)].map(m => [m[2], m[1].trim()]));
const HAIL = Object.fromEntries([...doc('narrative/DIALOGUE_SCRIPT.md').matchAll(/^\| `story\.hail\.(\w+)` \| ([^|]+) \|/gm)].map(m => [m[1], m[2].trim()]));
const LEVEL = { low: 'Low', medium: 'Medium', high: 'High' }, FACTION = { copper_star_enforcer: 'copper_star_house' };
const level = s => { const r = M.threatRatio(s); return LEVEL[r >= 0.95 ? 'low' : r >= 0.6 ? 'medium' : 'high']; };
const chance = (s, extra = 0) => Math.floor(100 * M.evade(s, extra) + 1e-9);
const amounts = s => Object.fromEntries(Object.entries(s.cargo).map(([g, c]) => [g, c.qty]));
const without = (s, taken) => { const left = amounts(s); for (const { goodId, qty } of taken) { left[goodId] -= qty; if (!left[goodId]) delete left[goodId]; } return left; };
const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

let browser, site;
const ROOT = '[data-screen="screen_encounter"]', act = id => `document.querySelector('${ROOT} [data-action="${id}"]')`;
const KEYS = { enc_parley: 'Digit1', enc_settle: 'Digit1', enc_evade: 'Digit2', enc_fight: 'Digit3', jettison: 'KeyJ' };
const STATUS = `${ROOT} [role="status"]`, SETTINGS = '!!document.querySelector(\'[data-overlay="overlay_settings"]\')', SCENE = '!!document.querySelector(\'[data-overlay="overlay_dialogue"]\')';

/** The game at this encounter. The state goes in through the debug handle; everything after it is real input. */
async function open(state, { lang = 'en', settle = 420, ...frame } = {}) {
	const page = await browser.page({ width: 360, height: 640, ...frame });
	await page.goto(`${site.origin}${GAME_URL}?lang=${lang}&debug=1&seed=5`);
	if (!await page.until('window.__hh && __hh.ready.then(() => true)')) throw new Error(`not ready: ${page.problems.join('; ')}`);
	await page.key('Shift'); // the first touch: from now on the game may move the focus
	page.put = s => page.eval(`void __hh.setState(${JSON.stringify(s)}); __hh.events.length = 0; __hh.audioLog.length = 0`);
	page.state = () => page.eval('__hh.getState()');
	page.text = selector => page.eval(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter(e => e.getClientRects().length).map(e => e.innerText).join('\\n').replace(/\\s+/g, ' ')`);
	/** What a button says and whether it is locked and shown; null when it does not exist. */
	page.look = id => page.eval(`(e => e && { text: e.innerText.replace(/\\s+/g, ' ').trim(), locked: e.getAttribute('aria-disabled') === 'true', shown: e.getClientRects().length > 0, pics: [...e.querySelectorAll('[role="img"]')].map(p => p.getAttribute('aria-label')) })(${act(id)})`);
	page.shown = async id => Boolean((await page.look(id))?.shown);
	page.on = id => page.eval(`!!document.querySelector('[data-screen="${id}"]')`);
	page.wait = (id, ms = 4500) => page.until(`!!document.querySelector('[data-screen="${id}"], [data-overlay="${id}"]')`, ms);
	page.of = type => page.eval(`__hh.events.filter(e => e.type === '${type}')`);
	page.visited = () => page.eval('__hh.events.filter(e => e.type === "screenChanged").map(e => e.screenId)');
	page.denied = () => page.eval('__hh.audioLog.some(x => x.id === "sfx_deny")');
	/** how: mouse, key (the shortcut), or Enter or Space after walking there with Tab. */
	const plain = page.key, click = page.click, tray = () => page.eval(`[...document.querySelectorAll('${ROOT} button')].filter(e => e.getClientRects().length && !/^(more|less)-/.test(e.dataset.action)).map(e => e.dataset.action).join()`).catch(() => '');
	/** The guard (ui/frame.js moved) drops a press within 350 ms of the last one when the tray opened or closed in between: be as slow as a player. */
	const calm = f => async (...a) => { const was = await tray(), r = await f(...a); if (await tray() !== was) await sleep(400); return r; };
	page.key = calm(plain); page.click = calm(click);
	page.press = async (id, how) => {
		if (how === 'mouse') { if (!await page.click(act(id))) throw new Error(`no button ${id}`); return; }
		if (how === 'key') { await page.key(KEYS[id]); return; }
		for (let n = 0; n < 9 && !await page.eval(`document.activeElement === ${act(id)}`); n++) await page.key('Tab');
		if (!await page.eval(`document.activeElement === ${act(id)}`)) throw new Error(`Tab never reaches ${id}`);
		await page.key(how);
	};
	page.shot = async name => { if (!shots) return; mkdirSync(shots, { recursive: true }); const { data } = await page.cdp('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(shots, `${name}.png`), Buffer.from(data, 'base64')); };
	if (state) { await page.put(state); if (!await page.wait('screen_encounter')) throw new Error('screen_encounter did not open'); await sleep(settle); }
	return page;
}
async function test(name, state, options, run) {
	const out = [], expect = (ok, text) => { if (!ok) out.push(text); };
	let page = null;
	try { page = await open(state, options); await run(page, expect); } catch (e) { out.push(String(e.stack ?? e).split('\n').slice(0, 2).join(' ')); }
	if (page) { out.push(...page.problems); await page.close(); }
	check('S8-3', name, out);
}

// ---------- states ----------
const stack = (qty, cost = 10) => ({ qty, cost });
const sea = (over, enemy = 'reef_raider', to = 'lotus_float') => atSea(M.makeState({ quest: 'q_ch1_03', seed: 5, ...over }), to, 'encounter', enemy);
/** Same state with the voyage number at which Evade goes the wanted way. */
function luck(make, wins) { for (let i = 0; i < 400; i++) { const s = make(i); if ((M.voyageStream(s, 'evade')() < M.evade(s)) === wins) return s; } throw new Error('no such seed'); }
/** With a contract delivery in the hold: sealed goods. */
function withSealed(cargo, over = {}) {
	const s = M.makeState({ quest: 'q_ch1_03', seed: 5, coins: 300, cargo, ...over }), offer = M.board(s).find(o => o.sealed);
	s.contracts.push(offer); s.takenOffers.ids.push(offer.contractId);
	return { s: atSea(s, 'lotus_float', 'encounter', 'reef_raider'), offer };
}
const RICH = sea({ coins: 300, cargo: { sea_salt: stack(6), fish_sauce: stack(2) } });
const MANY = { sea_salt: stack(2), sticky_rice: stack(1), sedge_mats: stack(1), fish_sauce: stack(1), pearls: stack(2) };
function boss(points, flags = {}) { const s = M.makeState({ quest: 'q_ch2_03', seed: 5, portId: 'salt_dune', shipId: 'swallow_runner', coins: 500, trust: points, cargo: { pearls: stack(3) } }); Object.assign(s.flags, { metRaider: true, bossMet: true }, flags); return atSea(s, 'agar_bay', 'encounter', 'black_wave_flagship'); }
const FOUR = { lantern_wharf: 20, lotus_float: 25, salt_dune: 60, blue_kiln: 20, agar_bay: 19 };

/** The numbers on the three buttons and Jettison against the model. */
async function numbers(page, s, expect, label = '') {
	const t = M.toll(s), units = t.taken.reduce((n, i) => n + i.qty, 0), parley = await page.look('enc_parley'), evade = await page.look('enc_evade'), fight = await page.look('enc_fight'), drop = await page.look('jettison');
	const want = units ? `Costs ${t.coins} + ${units} cargo` : `Costs ${t.coins}`;
	expect(parley?.text.includes('Parley') && new RegExp(`${want.replace('+', '\\+')}(?! \\+|\\d)`).test(parley.text) && !parley.locked && !parley.text.includes('%'), `${label}Parley says "${parley?.text}", expected "${want}"`);
	expect(evade?.text.includes('Evade') && evade.text.includes(`${chance(s)}% chance`), `${label}Evade says "${evade?.text}", expected ${chance(s)}%`);
	expect(fight?.text.includes('Fight') && fight.text.includes(`Threat: ${level(s)}`), `${label}Fight says "${fight?.text}", expected ${level(s)}`);
	expect(drop?.shown && drop.text.includes('Jettison'), `${label}Jettison says "${drop?.text}"`);
	return { t, units, parley, drop };
}

const PARTS = {};
PARTS.pay = async () => {
	for (const how of ['mouse', 'key', 'Enter', 'Space']) await test(`parley with enough coins by ${how}`, RICH, {}, async (page, expect) => {
		const { t } = await numbers(page, RICH, expect), all = await page.text(ROOT);
		for (const x of [`${NAME.reef_raider} blocks the way`, HAIL.reef_raider, NAME.black_wave_band, `${RICH.hull}/${M.shipStats(RICH).hull}`]) expect(all.includes(x), `"${x}" is not shown`);
		expect(await page.eval('document.activeElement?.tagName') === 'H1', 'the first focus is not the title');
		expect(await page.eval(`[...document.querySelectorAll('${ROOT} .btn--primary')].every(e => !e.getClientRects().length)`), 'one of the choices is a primary button');
		await page.press('enc_parley', how);
		const s = await page.state(), won = await page.of('encounterResolved');
		expect(s.coins === 300 - t.coins && same(amounts(s), amounts(RICH)) && s.hull === RICH.hull, `after paying: ${s.coins} coins, ${JSON.stringify(amounts(s))}`);
		expect(won.length === 1 && won[0].outcome === 'passed', 'not exactly one "passed"');
		expect((await page.text(STATUS)).includes('Safely away'), 'no status "Safely away"');
		expect(!await page.shown('enc_parley'), 'the buttons are still there');
		expect(await page.wait('screen_voyage'), 'the voyage does not go on');
		expect(!(await page.visited()).includes('screen_battle'), 'a battle opened');
		expect(await page.until('__hh.getState().voyage === null', 9000) && (await page.state()).portId === 'lotus_float', 'the ship does not reach the port it sailed for');
	});
	await test('the first 250 ms ignore every press; a double press pays once; a press skips the scene', null, {}, async (page, expect) => {
		await page.eval(`void __hh.setState(${JSON.stringify(RICH)}); __hh.events.length = 0; for (const code of ['Digit1', 'Digit2', 'Digit3']) window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true })); ${act('enc_parley')}.click(); ${act('enc_evade')}.click()`);
		expect((await page.state()).voyage.leg === 'encounter', 'a press in the first moment was taken');
		await sleep(400);
		await page.eval(`${act('enc_parley')}.click(); ${act('enc_parley')}.click(); ${act('enc_evade')}.click()`);
		expect((await page.of('encounterResolved')).length === 1, 'a double press is not taken once');
		await sleep(350);
		expect(await page.on('screen_encounter'), 'the scene ended by itself too early');
		await page.click(`document.querySelector('${ROOT} h1')`);
		expect(await page.until('!document.querySelector(\'[data-screen="screen_encounter"]\')', 400), 'a press does not skip the scene');
	});
	const few = sea({ coins: 0, quest: null, captainId: 'captain_mai', cargo: MANY }), some = sea({ coins: 4, cargo: { sea_salt: stack(6), pearls: stack(1) } });
	for (const [label, s] of [['many kinds', few], ['one kind', some]]) for (const how of ['mouse', 'key']) await test(`parley short of coins, ${label}, by ${how}`, s, {}, async (page, expect) => {
		const { t, units, parley } = await numbers(page, s, expect), rest = t.taken.slice(3);
		expect(units > 0 && (s !== few || rest.length > 0), `the case must cost cargo: ${JSON.stringify(t)}`);
		expect(same(parley.pics, t.taken.slice(0, 3).map(i => NAME[i.goodId])), `pictures of ${parley.pics}`);
		if (rest.length) { const read = await page.eval(`${act('enc_parley')}.textContent`); expect(parley.text.includes(`+${rest.length}`), `no +${rest.length}: ${parley.text}`); for (const i of rest) expect(read.includes(NAME[i.goodId]), `the text read out leaves out ${NAME[i.goodId]}`); }
		await page.press('enc_parley', how);
		const now = await page.state();
		expect(now.coins === 0 && same(amounts(now), without(s, t.taken)), `left ${now.coins} and ${JSON.stringify(amounts(now))}, expected ${JSON.stringify(without(s, t.taken))}`);
		expect((await page.text(STATUS)).includes('Safely away'), 'no status');
		expect(await page.wait('screen_voyage'), 'the voyage does not go on');
	});
	const poor = sea({ coins: 0 });
	await test('nothing to pay: costs 0 and passes; Jettison is locked in place with its reason', poor, {}, async (page, expect) => {
		const { drop } = await numbers(page, poor, expect);
		expect(drop.locked && drop.text.includes('Nothing you can drop'), `Jettison: ${JSON.stringify(drop)}`);
		for (const how of ['mouse', 'key']) { await page.press('jettison', how); expect(!await page.shown('drop'), `the tray opened by ${how}`); }
		expect(await page.denied(), 'a locked button gives no answer');
		await page.press('enc_parley', 'key');
		const now = await page.state();
		expect(now.coins === 0 && now.hull === poor.hull && now.voyage.leg === 'sailing', JSON.stringify([now.coins, now.hull, now.voyage.leg]));
		expect(await page.wait('screen_voyage'), 'the voyage does not go on');
	});
	const { s: only, offer } = withSealed({}, { coins: 30 });
	await test('only sealed goods: the minimum toll, nothing to drop, the contract stays whole', only, {}, async (page, expect) => {
		const { t, drop } = await numbers(page, only, expect);
		expect(drop.locked && drop.text.includes('Nothing you can drop'), `Jettison: ${drop.text}`);
		await page.press('enc_parley', 'mouse');
		const now = await page.state();
		expect(now.coins === 30 - t.coins && same(now.contracts, [offer]), `coins ${now.coins}, contracts ${JSON.stringify(now.contracts)}`);
	});
	const { s: broke, offer: kept } = withSealed({ sea_salt: stack(1) }, { coins: 0 });
	await test('no coins, one bag of salt and sealed goods: the salt goes, the sealed goods stay', broke, {}, async (page, expect) => {
		await numbers(page, broke, expect);
		await page.press('enc_parley', 'mouse');
		const now = await page.state();
		expect(same(now.cargo, {}) && same(now.contracts, [kept]) && now.coins === 0, JSON.stringify([now.cargo, now.contracts]));
	});
	await test('shortcuts off: digits and J do nothing, Tab and Enter still work; Escape opens the settings', RICH, {}, async (page, expect) => {
		await page.key('Escape');
		expect(await page.wait('overlay_settings'), 'Escape does not open the settings');
		await page.click('[...document.querySelectorAll(\'[role="switch"]\')].find(e => e.innerText.includes("Keyboard shortcuts"))');
		await page.key('Escape'); await sleep(350);
		for (const code of ['Digit1', 'Digit2', 'Digit3', 'KeyJ']) await page.key(code);
		expect((await page.state()).voyage.leg === 'encounter' && !await page.shown('drop'), 'a one-character key works with shortcuts off');
		await page.press('enc_fight', 'Enter');
		expect((await page.state()).voyage.leg === 'battle' && await page.wait('screen_battle', 1200), 'no battle');
	});
	for (const enemy of ['black_wave_cutter', 'copper_star_enforcer', { enemyId: 'reef_raider', script: 'raider', hullMul: 0.8 }]) {
		const s = sea({ quest: 'q_ch2_02', coins: 200, cargo: { pearls: stack(4) }, captainId: 'captain_ba_sau', hull: 40 }, enemy, 'blue_kiln'), id = s.voyage.encounter.enemyId;
		await test(`${id}${enemy.script ? ' of the story' : ''}: own name, faction, greeting, numbers; fight`, s, {}, async (page, expect) => {
			await numbers(page, s, expect);
			const all = await page.text(ROOT);
			for (const x of [`${NAME[id]} blocks the way`, HAIL[id], NAME[FACTION[id] ?? 'black_wave_band']]) expect(all.includes(x), `"${x}" is not shown`);
			await page.press('enc_fight', enemy.script ? 'mouse' : 'key');
			const now = await page.state();
			expect(now.voyage.leg === 'battle' && now.hull === 40 && await page.wait('screen_battle', 1200), 'no battle');
		});
	}
};
PARTS.evade = async () => {
	const make = i => sea({ coins: 120, voyageIndex: i, cargo: { sea_salt: stack(8) }, hull: 50 }), away = luck(make, true), caught = luck(make, false), full = M.shipStats(caught).hull, left = 50 - Math.round(0.12 * full);
	for (const how of ['mouse', 'key']) {
		await test(`evade succeeds by ${how}`, away, {}, async (page, expect) => {
			await numbers(page, away, expect);
			await page.press('enc_evade', how);
			const s = await page.state();
			expect(s.coins === 120 && same(amounts(s), amounts(away)) && s.hull === 50 && s.voyage.leg === 'sailing', 'something was lost');
			expect((await page.text(STATUS)).includes('Safely away'), 'no status');
			expect(await page.wait('screen_voyage'), 'the voyage does not go on');
		});
		await test(`evade fails by ${how}: hull loss, message for 500 ms, the battle, no second choice`, caught, {}, async (page, expect) => {
			// A clock in the page: how long the message stays while the player keeps pressing.
			await page.eval(`(() => { window.__from = window.__to = 0; const look = () => { if (document.querySelector('${ROOT}')?.innerText.includes('Too slow. Battle stations!')) { __from ||= performance.now(); __to = performance.now(); } setTimeout(look, 10); }; look(); })()`);
			await page.press('enc_evade', how);
			const s = await page.state(), text = await page.text(ROOT);
			expect(s.hull === left && s.voyage.leg === 'battle' && s.coins === 120 && same(amounts(s), amounts(caught)), `hull ${s.hull}, expected ${left}`);
			expect(text.includes('Too slow. Battle stations!') && text.includes(`${left}/${full}`), `text: ${text}`);
			expect(!await page.shown('enc_parley'), 'one can choose again');
			for (let n = 0; n < 12 && await page.on('screen_encounter'); n++) await page.key('Digit1');
			expect(await page.wait('screen_battle'), 'no battle');
			const ms = await page.eval('__to - __from');
			expect(ms >= 470, `the message was gone after ${Math.round(ms)} ms`);
			expect((await page.of('encounterResolved')).length === 0 && (await page.state()).hull === left, 'something was chosen after the failed evade');
		});
	}
	const low = luck(i => ({ ...make(i), hull: 2 }), false);
	await test('a failed evade never sinks the ship', low, {}, async (page, expect) => { await page.press('enc_evade', 'key'); expect((await page.state()).hull === 1, `hull ${(await page.state()).hull}`); expect(await page.wait('screen_battle'), 'no battle'); });
	await test('reduced motion: same result, same message, nothing moves', null, {}, async (page, expect) => {
		await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
		await page.put(caught); await page.wait('screen_encounter'); await sleep(400);
		await page.press('enc_evade', 'key');
		expect((await page.text(ROOT)).includes('Too slow'), 'no message');
		expect((await page.state()).hull === left, 'another result');
		const moving = await page.eval('document.getAnimations().filter(a => a.playState === "running" && a.effect.getKeyframes().some(k => "translate" in k || "transform" in k)).length');
		expect(moving === 0, `${moving} things move`);
		expect(await page.wait('screen_battle'), 'no battle');
	});
};
PARTS.tray = async () => {
	const { s, offer } = withSealed({ pearls: stack(1), sea_salt: stack(5), fish_sauce: stack(2) }), order = M.dropOrder(s), [first, second] = order;
	const rows = `[...document.querySelectorAll('${ROOT} [data-action^="more-"]')].filter(e => e.getClientRects().length).map(e => e.dataset.action.slice(5))`, count = g => `Number(${act(`more-${g}`)}.parentElement.querySelector('output').textContent)`;
	for (const how of ['mouse', 'key']) await test(`tray by ${how}: order, limits, preview, drop twice, Escape, sealed goods`, s, {}, async (page, expect) => {
		const go = how === 'mouse' ? 'mouse' : 'Enter';
		const step = async (name, n) => { for (let i = 0; i < n; i++) { if (how === 'mouse') await page.click(act(name)); else { await page.eval(`${act(name)}.focus()`); await page.key(i % 2 ? 'Space' : 'Enter'); } } };
		await numbers(page, s, expect);
		expect((await page.text(ROOT)).includes(`${M.used(s)}/${M.shipStats(s).hold}`), 'the hold is not shown');
		await page.press('jettison', how);
		expect(await page.shown('drop'), 'the tray did not open');
		const list = await page.eval(rows);
		expect(same(list, order.map(i => i.goodId)), `rows ${list}, expected ${order.map(i => i.goodId)}`);
		const text = await page.text(ROOT);
		expect(text.includes(`Contract cargo: ${offer.qty}`), 'sealed goods are not named');
		expect(text.includes(`${chance(s)}% chance`) && !await page.shown('enc_parley'), 'no chance in the tray, or the choices are still there');
		for (const code of ['Digit1', 'Digit2', 'Digit3']) await page.key(code);
		expect((await page.state()).voyage.leg === 'encounter', 'a digit chose something behind the tray');
		const idle = await page.look('drop');
		expect(idle.locked && idle.text.includes('Drop 0'), `Drop with nothing picked: ${JSON.stringify(idle)}`);
		await page.press('drop', 'mouse');
		expect(!(await page.of('cargoJettisoned')).length, 'dropped nothing');
		await step(`more-${first.goodId}`, first.qty + 2);
		expect(await page.eval(count(first.goodId)) === first.qty, `more than there is: ${await page.eval(count(first.goodId))}`);
		await step(`less-${first.goodId}`, first.qty + 1);
		expect(await page.eval(count(first.goodId)) === 0, 'below zero');
		await step(`more-${first.goodId}`, 3);
		const slots = 3 * M.GOODS[first.goodId].bulk, preview = await page.text(ROOT);
		expect(new RegExp(`${chance(s)}% chance \\S ${chance(s, slots)}% chance`).test(preview), `preview, expected ${chance(s)} to ${chance(s, slots)}: ${preview}`);
		expect((await page.look('drop')).text.includes('Drop 3') && same(amounts(await page.state()), amounts(s)), 'the button is not "Drop 3", or goods left too early');
		await page.press('drop', go);
		let now = await page.state();
		expect(same(amounts(now), without(s, [{ goodId: first.goodId, qty: 3 }])) && now.voyage.encounter.droppedSlots === slots && same(now.contracts, [offer]), `after the drop: ${JSON.stringify(amounts(now))}`);
		expect(!await page.shown('drop') && (await page.text('body')).includes('Drop 3'), 'the tray stays open, or no notice');
		await numbers(page, now, expect, 'after a drop: ');
		await page.press('jettison', how); await step(`more-${second.goodId}`, 1); await page.press('drop', go);
		now = await page.state();
		expect(now.voyage.encounter.droppedSlots === slots + M.GOODS[second.goodId].bulk, 'a second drop does not add up');
		await numbers(page, now, expect, 'after two drops: ');
		await page.press('jettison', how); await page.key('Escape');
		expect(!await page.shown('drop') && !await page.eval(SETTINGS), 'Escape must close the tray only');
		expect(await page.eval(`document.activeElement === ${act('jettison')}`), 'the focus does not return to Jettison');
		await page.press('jettison', how); await page.click(act('tray-close'));
		expect(!await page.shown('drop'), 'the close button does not work');
		await page.press('enc_parley', how);
		const last = await page.state();
		expect(last.coins === now.coins - M.toll(now).coins && same(last.contracts, [offer]), 'paying after a drop');
	});
	await test('holding + repeats; dropping everything locks Jettison and keeps the sealed goods', s, {}, async (page, expect) => {
		await page.press('jettison', 'mouse'); await sleep(450);
		const [x, y] = await page.eval(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${act(`more-${first.goodId}`)}.getBoundingClientRect())`), mouse = { x, y, button: 'left', clickCount: 1 };
		await page.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse }); await sleep(800); await page.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse });
		const held = await page.eval(count(first.goodId)); await sleep(300);
		expect(held > 2 && await page.eval(count(first.goodId)) === held, `held 0.8 s: ${held}, later ${await page.eval(count(first.goodId))}`);
		for (const i of order) for (let n = await page.eval(count(i.goodId)); n < i.qty; n++) await page.click(act(`more-${i.goodId}`));
		await page.press('drop', 'mouse');
		const now = await page.state(), { drop } = await numbers(page, now, expect);
		expect(same(now.cargo, {}) && same(now.contracts, [offer]), `left ${JSON.stringify(now.cargo)}`);
		expect(drop.locked && drop.text.includes('Nothing you can drop'), `Jettison: ${drop.text}`);
	});
	// Keyboard only: "the focus ring is always seen" (ui-shell section 8, item 5). Seven kinds of goods, Tab down and back up.
	const seven = sea({ coins: 300, cargo: { ...MANY, cinnamon_bark: stack(1), white_pepper: stack(1) } });
	for (const [width, height] of FRAMES) await test(`tray ${width}x${height}, seven goods: the button with the focus is never covered`, seven, { width, height }, async (page, expect) => {
		await page.press('jettison', 'key');
		const covered = new Set(), seen = new Set();
		for (const back of [false, true]) for (let n = 0; n < 24; n++) {
			const [name, ok] = await page.eval(`(e => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2; return [e.dataset.action ?? e.tagName, e === document.body || [r.top + 6, r.top + r.height / 2, r.bottom - 6].every(y => e.contains(document.elementFromPoint(x, y)))]; })(document.activeElement)`);
			seen.add(name); if (!ok) covered.add(name);
			if (back) for (const type of ['rawKeyDown', 'keyUp']) await page.cdp('Input.dispatchKeyEvent', { type, code: 'Tab', key: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 }); else await page.key('Tab');
		}
		expect(seen.has('drop') && seen.has('more-pearls'), `Tab did not reach the end: ${[...seen]}`);
		expect(!covered.size, `covered while focused: ${[...covered].join(', ')}`);
	});
};
PARTS.boss = async () => {
	const locked = boss(FOUR), ready = boss({ ...FOUR, blue_kiln: 12, salt_dune: 12 }, { pactReady: true });
	const common = async (page, s, expect) => {
		const all = await page.text(ROOT), evade = await page.look('enc_evade'), fight = await page.look('enc_fight'), drop = await page.look('jettison');
		expect(all.includes(`${NAME.black_wave_flagship} blocks the way`), 'title');
		expect(await page.eval(`!document.querySelector('${ROOT} .enc-sea p')`) && !await page.look('enc_parley'), 'a speech bubble, or Parley, for the boss');
		expect(evade.text.includes(`Turn back to ${NAME.salt_dune}`) && !evade.text.includes('%') && !evade.locked, `Evade: ${evade.text}`);
		expect(fight.text.includes(`Threat: ${level(s)}`) && !fight.locked, `Fight: ${fight.text}`);
		expect(drop.locked && drop.text.includes('No need to drop cargo here'), `Jettison: ${drop.text}`);
		for (const how of ['mouse', 'key']) { await page.press('jettison', how); expect(!await page.shown('drop'), `the tray opened by ${how}`); }
	};
	for (const how of ['mouse', 'key']) {
		await test(`boss, 4 of 5 ports: settle is locked, by ${how}`, locked, {}, async (page, expect) => {
			await common(page, locked, expect);
			const b = await page.look('enc_settle');
			expect(b?.locked && ['Settle by trade', 'Reach Regular at 5 ports', '4/5'].every(x => b.text.includes(x)), `settle: ${JSON.stringify(b)}`);
			await page.eval('__hh.audioLog.length = 0');
			for (let n = 0; n < 3; n++) await page.press('enc_settle', how);
			const s = await page.state();
			expect(s.voyage.leg === 'encounter' && s.ending === null && !(await page.of('actionRejected')).length, 'a locked settle did something');
			expect(await page.denied(), 'no answer to a locked button');
		});
		await test(`boss, pact ready although two ports fell since: settle, pressed twice, by ${how}`, ready, {}, async (page, expect) => {
			await common(page, ready, expect);
			const b = await page.look('enc_settle');
			expect(b && !b.locked && b.text.includes('5/5'), `settle: ${JSON.stringify(b)}`);
			await page.press('enc_settle', how); await page.key('Digit1');
			const s = await page.state(), done = await page.of('encounterResolved');
			expect(done.length === 1 && done[0].outcome === 'settled', `resolved: ${done.map(e => e.outcome)}`);
			expect(s.coins === 500 && s.hull === ready.hull && same(s.cargo, ready.cargo) && s.voyage.landPortId === 'agar_bay' && s.ending === 'pact', 'settling costs something, turns the ship or is not kept');
			expect(await page.wait('overlay_dialogue', 5000), 'no scene after the pact');
			for (let n = 0; n < 40 && await page.eval(SCENE); n++) { await page.key('Enter'); await sleep(200); }
			expect(await page.until('__hh.getState().voyage === null', 9000) && (await page.state()).portId === 'agar_bay', 'the ship does not go on to Agar Bay');
			const seen = await page.visited();
			expect(!seen.includes('screen_battle') && !seen.includes('screen_result'), `went through ${seen}`);
		});
		await test(`boss: evade turns back, by ${how}`, locked, {}, async (page, expect) => {
			await page.press('enc_evade', how);
			const s = await page.state();
			expect(s.coins === 500 && s.hull === locked.hull && same(s.cargo, locked.cargo) && s.voyage.leg === 'returning' && s.voyage.landPortId === 'salt_dune', JSON.stringify(s.voyage));
			expect((await page.text(ROOT)).includes(`Turn back to ${NAME.salt_dune}`), 'the way back is not named');
			expect(await page.wait('screen_port', 9000), 'no port');
			const p = await page.state();
			expect(p.portId === 'salt_dune' && p.day === locked.day + locked.voyage.days && p.losses.boss === 0 && p.ending === null, `port ${p.portId}, day ${p.day}`);
		});
	}
	await test('boss: the fight stays possible when the pact is ready', ready, {}, async (page, expect) => { await page.press('enc_fight', 'key'); expect(await page.wait('screen_battle', 1200), 'no battle'); });
};
/** An ordinary double click (120 to 250 ms apart) at one spot must end like one click: same state, same events, nothing picked.
 * Once the choice is made, the second click may only skip the scene (SCREEN_SPECS section 9), so the screen does not count then.
 * A choice after which the ship sails on by itself (true at the end of a case) is compared in port: how far it is after a fixed wait depends on the machine. */
PARTS.double = async () => {
	const cargo = { sea_salt: stack(5), sticky_rice: stack(3), fish_sauce: stack(2), pearls: stack(1) }, tray = sea({ coins: 300, cargo }), won = luck(i => ({ ...tray, voyageIndex: i }), true), lost = luck(i => ({ ...tray, voyageIndex: i }), false);
	const open1 = [['jettison']], pick = n => [...open1, ...Array(n).fill(['more-sea_salt'])];
	const cases = [['enc_parley', tray, [], true], ['enc_evade', won, [], true], ['enc_evade', lost, []], ['enc_fight', tray, []], ['jettison', tray, []], ['tray-close', tray, open1], ['drop', tray, pick(2)], ['drop', { ...tray, cargo: { sea_salt: stack(2) } }, pick(2)], ['enc_settle', boss({ ...FOUR, agar_bay: 20 }, { pactReady: true }), []], ['enc_evade', boss(FOUR), [], true], ['enc_fight', boss(FOUR), []]];
	const shape = page => page.eval(`(() => { const s = __hh.getState(); const made = s.voyage?.leg !== 'encounter'; return JSON.stringify([made || document.querySelector('[data-screen]').dataset.screen, made || [...document.querySelectorAll('[data-overlay]')].map(e => e.dataset.overlay), s.coins, s.hull, s.cargo, s.voyage?.leg, s.voyage?.encounter?.droppedSlots, s.battle, __hh.events.filter(e => e.type !== 'actionRejected' && !(made && /^(screen|overlay)Changed$/.test(e.type))).map(e => e.type + (e.choiceId ?? '')), [...document.querySelectorAll('${ROOT} output')].filter(e => e.getClientRects().length).map(e => e.textContent)]); })()`);
	const jobs = FRAMES.flatMap(([width, height]) => cases.map((c, n) => [width, height, c, n]));
	const work = async ([width, height, [id, s, before, sails], n]) => {
		const name = `double click on ${id}${before.length ? ' in the tray' : ''} (${n + 1}), ${width}x${height}`, out = [];
		const go = async gap => { const page = await open(s, { width, height, before: "window.__taps = []; addEventListener('pointerdown', e => __taps.push(e.timeStamp), true)" }); try {
			for (const [first] of before) { await page.click(act(first)); await sleep(first === 'jettison' ? 450 : 60); }
			await sleep(500);
			const spot = await page.eval(`(e => { if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${act(id)})`), at = { x: spot[0], y: spot[1], button: 'left' };
			const tap = clickCount => Promise.all(['mousePressed', 'mouseReleased'].map(type => page.cdp('Input.dispatchMouseEvent', { type, ...at, clickCount }))); // not waiting for an answer: a page busy with a new screen must not stretch the gap
			await page.eval('__taps.length = 0'); const first = tap(1); if (gap) { await sleep(gap); await tap(2); } await first; await sleep(320 - gap);
			const real = await page.eval('__taps.length > 1 ? Math.round(__taps.at(-1) - __taps.at(-2)) : 0');
			if (sails && !await page.until('__hh.getState().voyage === null', 9000)) throw new Error('the ship does not reach a port');
			return [await shape(page), real]; } finally { await page.close(); } };
		try { const [once] = await go(0); for (const gap of [115, 200]) { let twice, real, tries = 0; do [twice, real] = await go(gap); while ((real < 110 || real > 250) && ++tries < 12); if (tries > 11) out.push(`no double click of ${gap} ms managed, the last was ${real} ms`); if (twice !== once) out.push(`${real} ms apart: ${twice}`, `one click: ${once}`); } } catch (e) { out.push(String(e.stack ?? e)); }
		check('S8-3', name, out);
	};
	await Promise.all([1, 2, 3, 4, 5].map(async () => { for (let job; (job = jobs.shift());) await work(job); })); // few at once: the timing matters
};
/** A short press on + while the page stands still for 0.3 to 0.8 s adds exactly one. The browser sends press and release 60 ms apart; the page sees both only after the stall. */
PARTS.stall = async () => {
	const s = sea({ coins: 300, cargo: { sea_salt: stack(9) } });
	const pin = kind => `document.addEventListener('pointerdown', () => { const n = window.__stall; if (!n) return; window.__stall = 0; const busy = ms => { const end = performance.now() + ms; while (performance.now() < end); }; ${kind === 'one block' ? 'setTimeout(() => busy(n), 0);' : 'const go = left => setTimeout(() => { busy(110); if (left > 110) go(left - 110); }, 0); go(n);'} })`;
	for (const kind of ['one block', 'blocks of 110 ms']) await test(`a short press on + during a stall, ${kind}: exactly one more`, s, { width: 360, height: 640, before: pin(kind) }, async (page, expect) => {
		await page.press('jettison', 'mouse'); await sleep(500); const count = () => page.eval(`Number(${act('more-sea_salt')}.parentElement.querySelector('output').textContent)`), clear = async () => { for (let n = await count(); n > 0; n--) await page.click(act('less-sea_salt')); };
		const [x, y] = await page.eval(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${act('more-sea_salt')}.getBoundingClientRect())`), mouse = { x, y, button: 'left', clickCount: 1 };
		for (const ms of [300, 350, 400, 450, 500, 550, 600, 700, 800]) for (let k = 0; k < 3; k++) { await clear(); await sleep(400); await page.eval(`window.__stall = ${ms}`); const down = page.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse }); await sleep(60); await Promise.all([down, page.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse })]); await sleep(ms + 300); const n = await count(); expect(n === 1, `${ms} ms: ${n}`); }
	});
};
/** Runs in the page: what is cut, covered, too small or below the fold. With 40% longer text the secondary Jettison may need scrolling. */
const measure = (root, long) => {
	const out = [], area = document.querySelector(root), name = e => `${e.dataset.action} "${e.innerText.replace(/\s+/g, ' ').slice(0, 24)}"`, box = e => e.getBoundingClientRect(), step = e => /^(more|less)-/.test(e.dataset.action);
	const seen = e => { const r = box(e); let top = Math.max(0, r.top), low = Math.min(innerHeight, r.bottom); for (let p = e.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflowY !== 'visible') { top = Math.max(top, box(p).top); low = Math.min(low, box(p).bottom); } return Math.max(0, low - top) / r.height; };
	if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways');
	const buttons = [...area.querySelectorAll('button')].filter(e => e.getClientRects().length);
	for (const e of buttons) {
		const r = box(e);
		if (r.width < 43.9 || r.height < 43.9) out.push(`${name(e)} is ${Math.round(r.width)}x${Math.round(r.height)}`);
		if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`${name(e)} leaves the window`);
		if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3) out.push(`${name(e)} cuts its text`);
		if (!step(e) && !(long && e.dataset.action === 'jettison') && seen(e) < 0.98) out.push(`${name(e)} is ${Math.round(100 * seen(e))}% visible without scrolling`);
	}
	buttons.forEach((a, i) => buttons.slice(i + 1).forEach(b => { const p = box(a), q = box(b); if (step(a) === step(b) && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.push(`${name(a)} covers ${name(b)}`); }));
	for (const e of area.querySelectorAll('h1, h2, p, b, output, .btn-label, .btn-line, .enc-name')) {
		const r = box(e), css = getComputedStyle(e), text = e.textContent.trim();
		if (!text || r.width < 2 || css.clipPath !== 'none') continue;
		if (parseFloat(css.fontSize) < 12.9) out.push(`"${text.slice(0, 24)}" in ${css.fontSize}`);
		if (e.scrollWidth > e.clientWidth + 1 && css.overflowX !== 'visible') out.push(`cut: "${text.slice(0, 30)}"`);
		for (let p = e.parentElement; p && p !== area; p = p.parentElement) if (getComputedStyle(p).overflowY === 'hidden' && (r.bottom > box(p).bottom + 1 || r.top < box(p).top - 1)) { out.push(`hidden by its frame: "${text.slice(0, 30)}"`); break; }
	}
	return [...new Set(out)];
};
PARTS.layout = async () => {
	const { s: tray } = withSealed({ pearls: stack(1), sea_salt: stack(4), fish_sauce: stack(2), sticky_rice: stack(2) });
	const states = [['choices', RICH], ['cargo payment', sea({ coins: 0, quest: null, captainId: 'captain_mai', cargo: MANY }, 'copper_star_enforcer')], ['tray', tray], ['nothing to drop', sea({ coins: 0 })], ['boss locked', boss(FOUR)], ['boss ready', boss(20, { pactReady: true })]];
	for (const [width, height] of FRAMES) await Promise.all(['en', 'vi', 'fr', 'th', 'ja', 'en&pseudo=1'].map(async lang => {
		const page = await open(null, { width, height, lang }), long = lang.replace('&pseudo=1', '-long'), found = {};
		for (const [name, s] of states) {
			if (await page.on('screen_encounter')) { await page.eval('void __hh.goTo("screen_voyage")'); await sleep(60); }
			await page.put(s); await page.wait('screen_encounter'); await sleep(350);
			if (name === 'tray') { await page.eval(`${act('jettison')}.click()`); await sleep(120); }
			const list = await page.eval(`(${measure})(${JSON.stringify(ROOT)}, ${lang.includes('pseudo')})`);
			if (list.length) found[name] = list;
			await page.shot(`${name.replaceAll(' ', '-')}-${width}x${height}-${long}`);
		}
		check('S8-3', `layout ${width}x${height} ${long}, ${states.length} states`, [...Object.entries(found).flatMap(([name, list]) => list.map(x => `${name}: ${x}`)), ...page.problems]);
		await page.close();
	}));
};

if (part && !PARTS[part]) { console.error(`Use: --part ${Object.keys(PARTS).join('|')}`); process.exit(2); }
browser = await launch(); site = await serve();
try { for (const name of part ? [part] : Object.keys(PARTS)) await PARTS[name](); } finally { await browser.close(); await site.close(); }
end();
