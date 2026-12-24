// Owned by QA. G6-05: buy, sail, sell, take and deliver a contract, fight a battle with the keyboard only; once with the shortcuts, once with them
// switched off (in the settings, by keyboard) and only Tab, arrows, Enter and Escape. Every stop must show a focus ring; Tab must reach everything and come back.
// node scripts/haggle-harbor/e2e/keyboard.mjs [--shortcuts on|off]
import { GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { atSea } from '../lib/rig.mjs';

const only = process.argv.includes('--shortcuts') ? process.argv[process.argv.indexOf('--shortcuts') + 1] : '', { check, end } = report('keyboard'), browser = await launch(), site = await serve();
const HERE = `(() => { const e = document.activeElement; if (!e || e === document.body) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(), over = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
	const id = e.dataset.action ?? e.dataset.tut ?? e.dataset.value ?? e.dataset.port ?? e.dataset.good ?? e.id ?? '';
	return { id, tag: e.tagName, role: e.getAttribute('role') ?? '', text: (e.getAttribute('aria-label') ?? e.textContent).replace(/\\s+/g, ' ').trim().slice(0, 40), ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2, inside: r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, free: Boolean(over && (e.contains(over) || over.contains(e))), inert: Boolean(e.closest('[inert]')) }; })()`;

async function run(shortcuts, width, height) {
	const page = await browser.page({ width, height }), out = [], problem = t => { if (!out.includes(t)) out.push(t); };
	const state = () => page.eval('__hh.getState()'), focus = () => page.eval(HERE);
	/** Tab until the wanted element has the focus, like a person who looks for it. */
	async function tabTo(what, selector, max = 45) {
		for (let n = 0; n <= max; n++) {
			if (await page.eval(`Boolean(document.activeElement?.matches(${JSON.stringify(selector)}))`)) return true;
			await page.key('Tab', 'Tab'); const at = await focus();
			if (at) { if (!at.ring && at.tag !== 'H1') problem(`no focus ring on ${at.id || at.text}`); if (!at.inside) problem(`the focus is outside the window on ${at.id || at.text}`); else if (!at.free) problem(`the focus is covered on ${at.id || at.text}`); if (at.inert) problem(`the focus is on something inert: ${at.id || at.text}`); }
		}
		throw new Error(`Tab never reaches "${what}" (${selector}); the focus is on ${JSON.stringify(await focus())}`);
	}
	const enter = async (what, selector) => { await tabTo(what, selector); await page.key('Enter'); await sleep(120); };
	const wait = async (what, expression, ms = 6000) => { if (!await page.until(expression, ms)) throw new Error(`${what} did not come; the focus is on ${JSON.stringify(await focus())}`); }, shown = id => `Boolean(document.querySelector('[data-screen="${id}"]')?.getClientRects().length)`, wide = ms => sleep(ms);
	/** Conversations and the tutorial, by keyboard. */
	async function clear() {
		for (let i = 0; i < 25; i++) { const o = await page.eval('[...document.querySelectorAll("[data-overlay]")].filter(e => e.getClientRects().length).map(e => e.dataset.overlay).join()'); if (o.includes('overlay_dialogue')) { await page.key('Enter'); await sleep(200); } else if (o.includes('overlay_tutorial')) await enter('skip the tutorial', '[data-action="tutorial-skip"]'); else return; }
		throw new Error('the conversation never ends');
	}
	const put = async (s, screen) => { await page.eval(`__hh.setState(${JSON.stringify(s)})`); if (screen === 'screen_port') await page.eval('void __hh.goTo("screen_port")'); await wait(screen, shown(screen)); await wide(450); };
	/** Dock: number key, or Tab and Enter. */
	const dock = async (index, tut, screen) => { if (shortcuts) await page.key(`Digit${index}`); else await enter(tut, `[data-tut="${tut}"]`); await wait(screen, shown(screen)); await wide(420); };
	try {
		await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=5&lang=en`); await wait('the title', 'window.__hh && __hh.ready.then(() => true)', 15_000);
		if (!shortcuts) { await enter('settings', '[data-action="settings"]'); await wait('settings', 'Boolean(document.querySelector(\'[data-overlay="overlay_settings"]\'))'); await tabTo('the shortcuts switch', '[role="switch"][data-action="shortcuts"]'); await page.key('Space'); if (await page.eval('document.activeElement.getAttribute("aria-checked")') !== 'false') problem('Space does not switch the shortcuts off'); await page.key('Escape'); await wide(420); }
		await enter('new game', '[data-screen="screen_title"] [data-action="new-game"], [data-screen="screen_title"] .btn--primary'); await wait('captains', shown('screen_captain_select')); await wide(420);
		await tabTo('a captain', '[role="radio"]'); await page.key('ArrowRight', 'ArrowRight'); await enter('begin', '[data-action="begin"]'); await wide(500); await clear();
		// buy, sail, sell
		await dock(1, 'dock-market', 'screen_market'); await clear(); await tabTo('the goods', '[role="option"]');
		for (let n = 0; n < 12 && await page.eval('document.activeElement.dataset.good') !== 'fish_sauce'; n++) await page.key('ArrowDown', 'ArrowDown');
		const start = await state(), first = await page.eval('document.activeElement.dataset.good'); await enter('two more', '[data-action="qty-more"]'); await enter('buy', '[data-action="trade"]'); const bought = await state();
		if (bought.coins >= start.coins || !bought.cargo[first]) throw new Error(`buying ${first} did nothing`);
		await page.key('Escape'); await wait('the port', shown('screen_port')); await wide(420);
		await dock(5, 'dock-sail', 'screen_sea_map'); await tabTo('a port on the map', '[data-port]'); const seen = new Set(); for (const arrow of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight']) { await page.key(arrow, arrow); seen.add(await page.eval('document.activeElement.dataset.port ?? ""')); } if (seen.size < 2) problem('the arrows do not move between ports');
		for (let n = 0; n < 8 && await page.eval('document.querySelector(\'[data-action="cast-off"]\')?.getAttribute("aria-disabled")') === 'true'; n++) await page.key(['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'][n % 4], ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'][n % 4]);
		await enter('cast off', '[data-action="cast-off"]'); await wait('the voyage', shown('screen_voyage')); await wide(420); await enter('skip', '[data-action="skip"]');
		await wait('the other port', `${shown('screen_port')} || ${shown('screen_encounter')}`, 15_000); await wide(450); if (await page.eval(shown('screen_encounter'))) throw new Error('an encounter on the first trip'); await clear();
		await dock(1, 'dock-market', 'screen_market'); await clear(); await tabTo('the goods', '[role="option"]'); for (let n = 0; n < 12 && await page.eval('document.activeElement.dataset.good') !== first; n++) await page.key('ArrowUp', 'ArrowUp'); const before = await state();
		if (await page.eval(`document.querySelectorAll('[data-screen="screen_market"] [role="radio"]')[1].getAttribute('aria-checked')`) !== 'true') { await tabTo('buy or sell', '[data-screen="screen_market"] [role="radio"]'); await page.key('ArrowRight', 'ArrowRight'); } await enter('sell', '[data-action="trade"]'); if ((await state()).coins <= before.coins) throw new Error('selling did nothing');
		// a contract: take it at the guild, deliver it at the other port
		const offer = M.makeState({ quest: 'q_ch2_02', portId: 'lantern_wharf', coins: 900, trust: { lantern_wharf: 40, lotus_float: 40, salt_dune: 40 } }); await put(offer, 'screen_port'); await clear(); await dock(2, 'dock-guild', 'screen_guild_hall'); await clear();
		await enter('take a contract', '[data-action="guild.accept"]:not([aria-disabled="true"])'); if (!(await state()).contracts.length) throw new Error('no contract was taken');
		// goods that came with the contract are handed over on arrival, so a contract to buy for is needed for the button
		const own = c => !c.sealed; for (let n = 0; n < 6 && !(await state()).contracts.some(own); n++) { await page.key('Tab', 'Tab'); await enter('take one more contract', '[data-action="guild.accept"]:not([aria-disabled="true"])'); } const taken = (await state()).contracts.filter(own); if (!taken.length) throw new Error('no contract to buy for');
		const there = { ...await state(), contracts: taken, portId: taken[0].toPortId, cargo: { [taken[0].goodId]: { qty: taken[0].qty, cost: 10 * taken[0].qty } } }; await put(there, 'screen_port'); await clear(); await dock(2, 'dock-guild', 'screen_guild_hall'); await clear(); const rich = (await state()).coins; await enter('deliver', '[data-action="guild.handOver"]:not([aria-disabled="true"])'); const paid = await state();
		if (paid.contracts.length || paid.coins <= rich) throw new Error('the contract was not delivered');
		// a battle
		const sea = atSea(M.makeState({ quest: 'q_ch2_02', coins: 200, shipId: 'swallow_runner', upgrades: { upg_cannon: 2, upg_hull: 2 }, cargo: { sea_salt: { qty: 4, cost: 40 } } }), 'lotus_float', 'encounter', 'reef_raider'); sea.flags.metRaider = true; sea.flags.seenHeavyHint = true; await put(sea, 'screen_encounter');
		if (shortcuts) await page.key('Digit3'); else await enter('fight', '[data-action="enc_fight"]'); await wait('the battle', shown('screen_battle')); await wide(450);
		if (shortcuts) { await page.key('Digit1'); await page.key('KeyF'); } else { await tabTo('a stance', '[role="radio"]'); await page.key('Enter'); await enter('double speed', '[data-action="speed"]'); /* small windows show the speed only after the start */ }
		for (let n = 0; n < 400 && await page.eval(shown('screen_battle')); n++) { if (shortcuts) await page.key(`Digit${4 + n % 3}`); else { await page.key('Tab', 'Tab'); const at = await focus(); if (at && /skill_/.test(at.id)) await page.key('Enter'); if (at && !at.ring) problem(`no focus ring in battle on ${at.id || at.text}`); } await sleep(120); }
		await wait('the result', shown('screen_result'), 15_000); await wide(700); await enter('continue', '[data-action="continue"]'); await wait('a port', shown('screen_port'), 20_000).catch(async () => { if (await page.eval(shown('screen_voyage'))) { await enter('skip', '[data-action="skip"]'); await wait('a port', shown('screen_port'), 10_000); } else throw new Error('no port after the battle'); }); await clear();
		// no trap: on every dock screen, the ledger and the almanac Tab comes back to where it was; Escape leads out
		for (const id of ['screen_port', 'screen_market', 'screen_guild_hall', 'screen_shipyard', 'screen_sea_map', 'screen_ledger']) {
			await page.eval(`void __hh.goTo('${id}')`); await wide(450); const stops = []; for (let n = 0; n < 60; n++) { await page.key('Tab', 'Tab'); const at = await focus(); stops.push(at ? `${at.tag} ${at.id} ${at.text}` : ''); if (at && !at.ring) problem(`${id}: no focus ring on ${at.id || at.text}`); }
			const kinds = new Set(stops); if (kinds.size < 4) problem(`${id}: Tab stays on ${[...kinds].slice(0, 3)}`); if (stops.slice(-1)[0] === stops.slice(-2)[0]) problem(`${id}: Tab is stuck on ${stops.at(-1)}`); if (!stops.some(s => /dock-|close-ledger/.test(s) || /Market|Ledger/.test(s))) problem(`${id}: the dock is out of reach`);
			if (id !== 'screen_port') { await page.key('Escape'); await wide(420); if (!await page.eval(shown('screen_port')) && id !== 'screen_ledger') problem(`${id}: Escape does not lead to the port`); }
		}
	} catch (e) { out.push(String(e.message)); }
	check('G6-05', `${width}x${height}, shortcuts ${shortcuts ? 'on' : 'off, only Tab, arrows, Enter, Escape'}`, [...out, ...page.problems]); await page.close();
}
for (const [shortcuts, width, height] of [[true, 1280, 720], [false, 1280, 720], [true, 740, 360], [false, 360, 640]]) if (!only || (only === 'on') === shortcuts) await run(shortcuts, width, height);
await browser.close(); await site.close(); end();
