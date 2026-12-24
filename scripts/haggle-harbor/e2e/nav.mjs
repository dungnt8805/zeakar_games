// Owned by QA. G2-03: 12 screens, 4 overlays, dock, Escape, focus return. Run: node scripts/haggle-harbor/e2e/nav.mjs
// Sea screens are opened with goTo only while they are contract stubs; real ones need a voyage and are covered by G4 campaign runs.
import { GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import { load } from '../lib/paths.mjs';

const { DOCK_SCREENS, OVERLAY_IDS, SCREEN_IDS } = await load('core/ids.js');
const FILES = { screen_voyage: 'voyage', screen_encounter: 'encounter', screen_battle: 'battle', screen_result: 'result' };
const DOCK = ['dock-market', 'dock-guild', 'dock-shipyard', 'dock-ledger', 'dock-sail'];
const out = report('nav');
const browser = await launch();
const site = await serve();
const visible = id => `(document.querySelector('[data-screen="${id}"]')?.getBoundingClientRect().height ?? 0) > 0`;
const overlay = id => `(document.querySelector('[data-overlay="${id}"]')?.getClientRects().length ?? 0) > 0`;
const tut = anchor => `document.querySelector('[data-tut="${anchor}"]')`;

try {
	const page = await browser.page();
	const start = async () => {
		await page.goto('about:blank');
		await page.goto(`${site.origin}${GAME_URL}?lang=en&debug=1&seed=1&fx=0`);
		const ok = await page.until('window.__hh && window.__hh.ready.then(() => true)');
		if (!ok) return false;
		await page.eval('__hh.dispatch({ type: "campaign.start", captainId: "captain_mai", seed: 1 }).ok');
		await page.until('document.querySelector(\'[data-overlay="overlay_dialogue"]\') !== null', 600);
		for (let i = 0; i < 5 && await page.eval(overlay('overlay_dialogue')); i++) await page.key('Escape');
		await page.until('document.querySelector(\'[data-overlay="overlay_dialogue"]\') === null', 1500); // off the page, not only closing: the next conversation starts its quiet 400 ms after that
		return true;
	};
	if (!await start()) out.check('G2-03', 'starts', ['window.__hh.ready did not resolve in 5 s', ...page.problems]);
	else {
		out.check('G2-03', 'a new campaign lands on screen_port', await page.until(visible('screen_port'), 2000) ? [] : ['screen_port not visible']);
		for (const [i, id] of DOCK_SCREENS.entries()) {
			const problems = [];
			for (const [how, open] of [['key', () => page.key(`Digit${i + 1}`)], ['click', () => page.click(tut(DOCK[i]))]]) {
				await open();
				if (!await page.until(visible(id), 1500)) problems.push(`${how}: did not open`);
				if (!await page.eval('document.activeElement !== document.body && document.activeElement !== null')) problems.push(`${how}: focus is on body`);
				await page.key('Escape');
				if (!await page.until(visible('screen_port'), 1500)) problems.push(`${how}: Escape did not return to screen_port`);
				if (await page.eval(overlay('overlay_settings'))) { problems.push(`${how}: Escape also opened overlay_settings`); await page.key('Escape'); }
			}
			out.check('G2-03', `dock ${i + 1} ${id}`, problems);
		}
		for (const [id, opener] of [['overlay_almanac', tut('wind')], ['overlay_settings', 'document.querySelector(\'button[aria-label="Pause and Settings"]\')']]) {
			const problems = [];
			if (!await page.click(opener)) problems.push('button not found');
			else {
				await page.eval(`window.__opener = ${opener}`);
				if (!await page.until(overlay(id), 1500)) problems.push('did not open');
				if (!await page.eval(`document.querySelector('[data-overlay="${id}"]')?.contains(document.activeElement) ?? false`)) problems.push('focus is not inside');
				if (!await page.eval(`${visible('screen_port')} && document.querySelector('[data-screen="screen_port"]').closest('[inert]') !== null`)) problems.push('screen below is not inert');
				await page.key('Escape');
				if (await page.eval(overlay(id))) problems.push('Escape did not close it');
				if (!await page.eval('document.activeElement === window.__opener')) problems.push('focus did not return to its button');
			}
			out.check('G2-03', `${id} from its button`, problems);
		}
		for (const id of OVERLAY_IDS.filter(o => !['overlay_almanac', 'overlay_settings'].includes(o))) {
			await start();
			const problems = [];
			await page.eval(`${tut(DOCK[0])}?.focus()`);
			const params = id === 'overlay_dialogue' ? ', { questId: "q_ch1_01", scene: "start" }' : '';
			await page.eval(`void __hh.openOverlay('${id}'${params})`);
			if (!await page.until(overlay(id), 1500)) problems.push('did not open');
			if (id === 'overlay_dialogue') await page.key('Escape');
			if (!await page.eval(`document.activeElement === ${tut(DOCK[0])}`)) problems.push(id === 'overlay_dialogue' ? `focus did not return${await page.eval(overlay(id)) ? ', the conversation is still open' : ''}` : 'took the focus');
			out.check('G2-03', id, problems);
		}
		// The router hands a freshly mounted screen the events that led to it, once.
		await start();
		await page.eval(`(async () => {
			window.__updates = [];
			for (const file of ['port', 'market']) {
				const { screen } = await import('/playable/haggle-harbor/screens/' + file + '.js'), mount = screen.mount;
				screen.mount = (...args) => { const made = mount(...args), update = made.update; made.update = (state, events) => { window.__updates.push([file, events.map(e => e.type)]); return update.call(made, state, events); }; return made; };
			}
		})()`);
		await page.eval('void __hh.goTo("screen_market")');
		await page.until('window.__updates.length', 1500);
		await page.eval('__hh.dispatch({ type: "campaign.start", captainId: "captain_khoi", seed: 2 }).ok');
		await page.until('window.__updates.some(u => u[0] === "port")', 5000);
		await sleep(300);
		const updates = await page.eval('window.__updates'), market = updates.filter(u => u[0] === 'market'), port = updates.filter(u => u[0] === 'port');
		out.check('G2-03', 'router calls update once after mount, with the events that led there', [
			...(market[0] && !market[0][1].length && market.filter(u => !u[1].length).length === 1 ? [] : [`market opened by hand: ${JSON.stringify(market)}`]),
			...(port.length === 1 && port[0][1].includes('campaignStarted') ? [] : [`port after campaign.start: ${JSON.stringify(port)}`])]);
		await start();
		for (const id of SCREEN_IDS) {
			if (FILES[id] && !(await load(`screens/${FILES[id]}.js`)).STUB) { console.log(`SKIP G2-03 goTo ${id}: real screen, see G4-01`); continue; }
			await page.eval(`void __hh.goTo('${id}')`);
			const open = await page.until(`${visible(id)} && document.querySelectorAll('[data-screen]:not([hidden])').length`, 1500);
			out.check('G2-03', `goTo ${id}`, [...(open ? [] : ['not visible']), ...(open > (id === 'screen_ledger' ? 2 : 1) ? [`${open} screens mounted at once`] : [])]);
			if (id === 'screen_ledger') await page.key('Escape');
		}
		out.check('G2-03', 'no errors while moving around', page.problems);
	}
} finally {
	await browser.close();
	await site.close();
}
out.end();
