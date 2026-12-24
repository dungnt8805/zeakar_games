// Owned by QA. G6-08: nothing moves with less motion, from the system and from the switch in the game, and the game can still be played.
// G6-11: a tab hidden for 30 s in a battle: no tick, no sound, no animation frame; the settings are open afterwards.
// node scripts/haggle-harbor/e2e/motion.mjs [--part still|hidden]
import { GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { atSea } from '../lib/rig.mjs';

const part = process.argv[2] === '--part' ? process.argv[3] : '', { check, end } = report('motion'), browser = await launch(), site = await serve();
/** Writes down every animation and transition that moves something, runs without end, or fades for more than 120 ms. Counts animation frames. */
const WATCH = `{ window.__moves = new Set(); window.__frames = 0; const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { window.__frames++; f(t); });
	const look = () => { for (const a of document.getAnimations({ subtree: true })) { const e = a.effect, t = e?.getComputedTiming(), keys = new Set((e?.getKeyframes() ?? []).flatMap(k => Object.keys(k).filter(n => !['offset', 'computedOffset', 'easing', 'composite'].includes(n)))), who = (e?.target?.dataset?.action ?? e?.target?.className?.baseVal ?? e?.target?.className ?? '') + ' ' + [...keys];
		const shapes = (e?.getKeyframes() ?? []), moves = [...keys].filter(k => /transform|translate|scale|rotate|left|top|width|height|margin|offsetDistance/i.test(k) && new Set(shapes.map(s => s[k])).size > 1);
		if (moves.length && t.duration > 0) __moves.add('moves: ' + who + ' ' + t.duration + ' ms'); if (t?.iterations === Infinity) __moves.add('never ends: ' + who); if (t && t.activeDuration > 125 && t.iterations !== Infinity && [...keys].some(k => new Set(shapes.map(s => s[k])).size > 1)) __moves.add('lasts ' + Math.round(t.activeDuration) + ' ms: ' + who); } raf(look); }; raf(look); }`;
const shown = id => `Boolean(document.querySelector('[data-screen="${id}"]')?.getClientRects().length)`, press = (page, action) => page.click(`document.querySelector('[data-action="${action}"]')`);
const fight = () => { const s = atSea(M.makeState({ quest: 'q_ch2_02', coins: 200, shipId: 'swallow_runner', upgrades: { upg_cannon: 2, upg_hull: 2 }, cargo: { sea_salt: { qty: 4, cost: 40 } } }), 'lotus_float', 'encounter', 'reef_raider'); s.flags.metRaider = true; s.flags.seenHeavyHint = true; return s; };
async function open(before) { const page = await browser.page({ width: 360, height: 640, before }); return { page, go: async () => { await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=5&lang=en`); if (!await page.until('window.__hh && __hh.ready.then(() => true)', 15_000)) throw new Error('not ready'); } }; }
const need = async (page, id, ms = 15_000) => { if (!await page.until(shown(id), ms)) throw new Error(`${id} did not come`); await sleep(500); };

for (const from of ['system', 'switch']) if (!part || part === 'still') {
	const { page, go } = await open(WATCH), out = [];
	try {
		if (from === 'system') await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
		await go(); if (from === 'switch') { await page.click('[...document.querySelectorAll("[data-action=settings]")].find(e => e.getClientRects().length)'); await sleep(400); await page.click('document.querySelector(\'[role="switch"][data-action="reduced_motion"]\')'); if (await page.eval('document.querySelector(\'[data-action="reduced_motion"]\').getAttribute("aria-checked")') !== 'true') out.push('the switch does not turn on'); await page.key('Escape'); await sleep(500); await page.eval('__moves.clear()'); }
		// a whole round: buy, sail, sell, fight, result
		await page.eval(`__hh.setState(${JSON.stringify(M.makeState({ quest: 'q_ch2_02', coins: 500 }))}); void __hh.goTo('screen_market', { goodId: 'fish_sauce', side: 'buy' })`); await need(page, 'screen_market'); const coins = await page.eval('__hh.getState().coins'); await press(page, 'trade'); await sleep(600); if (await page.eval('__hh.getState().coins') >= coins) out.push('buying does nothing');
		for (const id of ['screen_guild_hall', 'screen_shipyard', 'screen_ledger', 'screen_port', 'screen_sea_map']) { await page.eval(`void __hh.goTo('${id}')`); await need(page, id); }
		await page.click('document.querySelector(\'[data-port="lotus_float"]\')'); await press(page, 'cast-off'); await need(page, 'screen_voyage'); const a = await page.cdp('Page.captureScreenshot', { format: 'png' }); await sleep(350); const b = await page.cdp('Page.captureScreenshot', { format: 'png' }); console.log(`     voyage picture ${a.data === b.data ? 'stands still' : 'changes'} within 0.35 s (days pass)`);
		if (!await page.until(`${shown('screen_port')} || ${shown('screen_encounter')}`, 30_000)) out.push('the voyage never ends');
		await page.eval(`__hh.setState(${JSON.stringify(fight())})`); await need(page, 'screen_encounter'); await press(page, 'enc_fight'); await need(page, 'screen_battle'); await press(page, 'speed'); await page.click('document.querySelectorAll(\'[data-screen="screen_battle"] [role="radio"]\')[0]');
		for (let n = 0; n < 200 && await page.eval(shown('screen_battle')); n++) { await page.click('[...document.querySelectorAll(\'[data-action^="skill_"], [data-value^="skill_"]\')].find(e => e.getAttribute("aria-disabled") !== "true")'); await sleep(400); }
		await need(page, 'screen_result', 20_000); await press(page, 'continue'); await sleep(800); out.push(...await page.eval('[...__moves]'));
	} catch (e) { out.push(String(e.message)); }
	check('G6-08', `less motion from the ${from}: nothing moves, a whole round can be played`, [...out, ...page.problems]); await page.close();
}
if (!part || part === 'hidden') {
	const { page, go } = await open(WATCH), out = [];
	try {
		await go(); await page.eval(`__hh.setState(${JSON.stringify(fight())})`); await need(page, 'screen_encounter'); await press(page, 'enc_fight'); await need(page, 'screen_battle'); await page.click('document.querySelectorAll(\'[data-screen="screen_battle"] [role="radio"]\')[1]'); await sleep(2500);
		const now = () => page.eval('({ hidden: document.hidden, frames: __frames, sounds: __hh.audioLog.length, events: __hh.events.filter(e => e.type !== "overlayChanged").length, clock: document.querySelector("[data-screen=screen_battle] b.num")?.textContent })'), first = await now(); await sleep(800); if ((await now()).frames <= first.frames) out.push('the battle was not running before');
		const { windowId } = await page.cdp('Browser.getWindowForTarget'); await page.cdp('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } }); if (!await page.until('document.hidden', 3000)) throw new Error('the tab could not be hidden'); await sleep(300);
		const one = await now(); await sleep(30_000); const two = await now(); for (const key of ['frames', 'sounds', 'events', 'clock']) if (one[key] !== two[key]) out.push(`${key} went on while hidden: ${one[key]} to ${two[key]}`);
		await page.cdp('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }); if (!await page.until('!document.hidden', 3000)) throw new Error('not visible again'); if (!await page.until('Boolean(document.querySelector(\'[data-overlay="overlay_settings"]:not([inert])\'))', 2000)) out.push('the settings are not open'); await sleep(1500); if ((await now()).clock !== two.clock) out.push('the clock runs behind the settings');
		console.log(`     ${JSON.stringify(one)} then ${JSON.stringify(two)}`);
	} catch (e) { out.push(String(e.message)); }
	check('G6-11', 'tab hidden for 30 s in a battle', [...out, ...page.problems]); await page.close();
}
await browser.close(); await site.close(); end();
