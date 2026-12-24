// Owned by QA. G4-03: the page is reloaded at the worst moments. Nothing is lost, nothing is counted twice.
// node scripts/haggle-harbor/e2e/reload.mjs [--only word]   about a minute; --only win runs the checks with "win" in the name
// Rules: sea-encounters section 3 (a trip reloads in the port the ship left), save-settings, story-quests section 7 (an ending is kept at once), ARCHITECTURE section 5.
// Each scene starts from a save in localStorage, as a player's own would be; then only real presses and a real reload. No debug mode.
import { GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { dispatch, sys } from '../lib/rig.mjs';

const SAVE = 'milaan.haggleHarbor.save', BEST = 'milaan.haggleHarbor.best', q = JSON.stringify;
const one = selector => `document.querySelector(${q(selector)})`, screen = id => one(`[data-screen="${id}"]`), DIALOGUE = one('[data-overlay="overlay_dialogue"]');
const plain = o => (Array.isArray(o) ? o.map(plain) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, plain(o[k])])) : o);
/** Fields of two states that differ, one line each. */
const differ = (what, want, got) => (got ? Object.keys({ ...want, ...got }).filter(k => q(plain(want[k])) !== q(plain(got[k]))).map(k => `${what}: ${k} is ${q(got[k])?.slice(0, 160)}, expected ${q(want[k])?.slice(0, 160)}`) : [`${what}: there is no save`]);
const { check, end } = report('reload'), site = await serve(), browser = await launch();

// ---------- scenes ----------
const FLAGS = { metRaider: true, bossMet: true, pactReady: false, seenHeavyHint: true };
const strong = { shipId: M.SHIP_IDS.at(-1), upgrades: { upg_hull: 3, upg_sail: 3, upg_hold: 3, upg_cannon: 3 } };
const port = over => M.makeState({ quest: 'q_ch1_02', coins: 900, day: 5, cargo: { fish_sauce: { qty: 5, cost: 60 } }, flags: FLAGS, ...over });
/** The first seed for which this trip meets the enemy, or meets nobody (null). Only picks a scene; what is expected comes from the docs. */
function meeting(to, enemyId, over) {
	for (let seed = 1; seed < 3000; seed++) {
		const s = port({ seed, quest: 'q_ch2_02', portId: 'salt_dune', ...over }), r = dispatch(s, { type: 'voyage.castOff', toPortId: to });
		if (r.ok && (r.state.voyage.encounter?.enemyId ?? null) === enemyId) return s;
	}
	throw new Error(`scene: no seed meets ${enemyId} on the way to ${to}`);
}
const boss = over => port({ quest: 'q_ch2_03', portId: 'agar_bay', coins: 3000, trust: 30, ...strong, flags: { ...FLAGS, pactReady: true }, ...over });

// ---------- hands and eyes ----------
/** A browser with this save, at the port after Continue. */
async function open(state) {
	const text = sys.save.serialize(state), page = await browser.page({ width: 360, height: 640, before: `if (!sessionStorage.qaSeeded) { sessionStorage.qaSeeded = 1; localStorage.setItem(${q(SAVE)}, ${q(text)}); }` }), wrong = [];
	const must = async (what, expression, ms = 8000) => { const value = await page.until(expression, ms); if (!value) throw new Error(`${what} did not come; the page shows ${await page.eval('(document.querySelector("[data-overlay]") ?? document.querySelector("[data-screen]"))?.innerText.replace(/\\s+/g, " ").slice(0, 200)')}`); return value; };
	const g = {
		page, wrong, must,
		save: async () => JSON.parse(await page.eval(`localStorage.getItem(${q(SAVE)})`)),
		best: () => page.eval(`localStorage.getItem(${q(BEST)})`),
		async tap(what, expression) { await must(what, `Boolean(${expression}?.getClientRects().length)`); await sleep(520); if (!await page.click(expression)) throw new Error(`${what} cannot be pressed`); },
		action: name => g.tap(name, one(`[data-action="${name}"]`)),
		async castOff(to) { await g.tap('the map', one('[data-tut="dock-sail"]')); await g.tap(to, one(`button.node[data-port="${to}"]`)); await g.action('cast-off'); await must('the voyage', `Boolean(${screen('screen_voyage')} || ${screen('screen_encounter')} || ${DIALOGUE})`); },
		skip: () => page.eval(`Boolean(${one('[data-screen="screen_voyage"] [data-action="skip"]')}?.getClientRects().length)`).then(async there => { if (there) await page.click(one('[data-screen="screen_voyage"] [data-action="skip"]')); }),
		async until(what, expression, ms = 40_000) { for (const stop = Date.now() + ms; !await page.eval(`Boolean(${expression})`); await sleep(60)) { if (Date.now() > stop) await must(what, expression, 1); await g.skip(); } },
		meet: async () => { await g.until('the enemy', screen('screen_encounter')); await must('the choices', `Boolean(${one('[data-action="enc_fight"]')}?.getClientRects().length)`); await sleep(500); },
		/** Every line of every open scene. Returns what was said. */
		async listen(quiet = 900) { const said = []; for (let since = Date.now(); Date.now() - since < quiet; await sleep(50)) if (await page.eval(`Boolean(${DIALOGUE})`)) { await sleep(600); said.push(await page.eval(`${DIALOGUE}?.innerText`)); await page.click(one('[data-action="dialogue-continue"]')); await sleep(150); since = Date.now(); } return said; },
		/** Range, Withdraw while the enemy aims, Close while it is exposed; own skills as they come; double speed. */
		async fight() {
			await must('the battle', `Boolean(${screen('screen_battle')})`);
			await sleep(500);
			await page.key('Digit2');
			for (const stop = Date.now() + 90_000; ;) {
				const b = await page.eval(`(() => { const r = ${screen('screen_battle')}; return r && { over: 'over' in r.dataset, fast: r.querySelector('[data-action="speed"]').getAttribute('aria-pressed') === 'true', aim: Boolean(r.querySelector('.bt-intent .is-charging')), open: Boolean(r.querySelector('.bt-intent .is-exposed')), at: r.querySelector('.choice[aria-checked="true"]')?.dataset.value }; })()`);
				if (!b) return;
				if (Date.now() > stop) throw new Error('the battle does not end in 90 s');
				if (b.over) { await sleep(60); continue; }
				if (!b.fast) await page.key('KeyF');
				const [code, stance] = b.aim ? ['Digit3', 'stance_withdraw'] : b.open ? ['Digit1', 'stance_close'] : ['Digit2', 'stance_range'];
				if (b.at !== stance) await page.key(code);
				for (const skill of ['Digit4', 'Digit5', 'Digit6']) await page.key(skill);
			}
		},
		/** Reloads now, presses Continue, waits for the port and for scenes that must not come again. */
		async reload(what, want) {
			await page.cdp('Page.reload', {});
			await sleep(300);
			await must('the title', `Boolean(${screen('screen_title')})`, 15_000);
			await g.tap('Continue', one('[data-screen="screen_title"] [data-action="continue"]'));
			await must('the port', `Boolean(${screen('screen_port')})`);
			await sleep(1500);
			if (await page.eval(`Boolean(${DIALOGUE})`)) wrong.push(`${what}: a scene plays again after the reload`);
			wrong.push(...differ(what, want, await g.save()));
			const shown = (await page.eval(`${one('[data-tut="coins"]')}.innerText`)).replace(/,/g, '').match(/\d+/g) ?? []; // the figure, and once more in words for a screen reader
			if (!shown.length || shown.some(n => n !== String(want.coins))) wrong.push(`${what}: the status bar shows ${shown} coins, expected ${want.coins}`);
		},
	};
	await page.goto(`${site.origin}${GAME_URL}?lang=en`);
	await must('the title', `Boolean(${screen('screen_title')})`, 15_000);
	await g.tap('Continue', one('[data-screen="screen_title"] [data-action="continue"]'));
	await must('the port', `Boolean(${screen('screen_port')})`);
	return g;
}
/** ECONOMY and voyage-map: what a trip without a loss costs. */
const landed = (s, to) => ({ coins: s.coins - M.fee(s, to), day: s.day + M.days(s.portId, to, M.phaseOf(s.day), M.shipStats(s).speed), portId: to });
const only = (what, want, got) => differ(what, want, Object.fromEntries(Object.keys(want).map(k => [k, got[k]])));

const SCENES = {
	async 'in the Market, after a trade'() {
		const s = port({ coins: 2000 }), g = await open(s), N = 12, price = M.trade(s, 'fish_sauce', N, 'buy').total, box = '[data-screen="screen_market"] ', first = M.trade(s, 'fish_sauce', 1, 'buy').total;
		const choose = async n => {
			await g.tap('fish sauce', one('.good[data-good="fish_sauce"]'));
			await g.tap('the Buy side', one(`${box}[data-value="buy"]`));
			await g.tap('the quantity', one(`${box}[role="spinbutton"]`));
			for (const d of String(n)) await g.page.key(`Digit${d}`);
			await g.must(`quantity ${n}`, `${one(`${box}[role="spinbutton"]`)}.getAttribute('aria-valuenow') === '${n}'`);
			return Number((await g.page.eval(`${one(`${box}[data-action="trade"]`)}.innerText`)).replace(/,/g, '').match(/\d+/g).at(-1));
		};
		await g.tap('the market', one('[data-tut="dock-market"]'));
		await choose(N);
		await g.action('trade');
		await sleep(600);
		const kept = await g.save(), before = await choose(1);
		g.wrong.push(...only(`after buying ${N}`, { coins: s.coins - price, day: s.day, portId: s.portId, cargo: { fish_sauce: { qty: 5 + N, cost: 60 + price } } }, kept));
		if (before <= first) g.wrong.push(`buying ${N} does not raise the price (${first} to ${before}), so this proves only half`);
		await g.reload('Market', kept);
		await g.tap('the market', one('[data-tut="dock-market"]'));
		const again = await choose(1);
		if (again !== before) g.wrong.push(`one more costs ${again} after the reload, ${before} before it`);
		return g;
	},
	async 'on a Voyage'() {
		const s = meeting('lotus_float', null), g = await open(s);
		await g.castOff('lotus_float');
		await sleep(300);
		if (!await g.page.eval(`Boolean(${screen('screen_voyage')})`)) g.wrong.push('the scene is not at sea, so this proves nothing');
		await g.reload('Voyage', s);
		// The same trip again, to the end: the fee once, the days once.
		await g.castOff('lotus_float');
		await g.until('the port', screen('screen_port'));
		await sleep(500);
		g.wrong.push(...only('the trip after the reload', { ...landed(s, 'lotus_float'), cargo: s.cargo, voyageIndex: s.voyageIndex + 1 }, await g.save()));
		return g;
	},
	async 'in an Encounter, after throwing cargo'() {
		const s = meeting('lotus_float', 'reef_raider'), g = await open(s), face = `${screen('screen_encounter')}.innerText`;
		await g.castOff('lotus_float');
		await g.meet();
		const first = await g.page.eval(face);
		await g.action('jettison');
		await g.action('more-fish_sauce');
		await g.action('drop');
		await sleep(500);
		if (await g.page.eval(face) === first) g.wrong.push('nothing was thrown, so this proves only half');
		await g.reload('Encounter', s);
		await g.castOff('lotus_float');
		await g.meet();
		const second = await g.page.eval(face);
		if (second !== first) g.wrong.push(`the same trip meets another enemy or another price: "${second.replace(/\s+/g, ' ').slice(0, 140)}", before "${first.replace(/\s+/g, ' ').slice(0, 140)}"`);
		return g;
	},
	async 'in mid-battle'() {
		const s = meeting('lotus_float', 'reef_raider'), g = await open(s);
		await g.castOff('lotus_float');
		await g.meet();
		await g.action('enc_fight');
		await g.must('the battle', `Boolean(${screen('screen_battle')})`);
		await sleep(500);
		await g.page.key('Digit1');
		await sleep(2500);
		if (!await g.page.eval(`Boolean(${screen('screen_battle')}) && !('over' in ${screen('screen_battle')}.dataset)`)) g.wrong.push('the battle is not running, so this proves nothing');
		await g.reload('Battle', s);
		return g;
	},
	async 'on the Result of a won battle'() {
		const s = meeting('lotus_float', 'reef_raider', strong), g = await open(s), best = await g.best();
		await g.castOff('lotus_float');
		await g.meet();
		await g.action('enc_fight');
		await g.fight();
		await g.must('the result', `Boolean(${screen('screen_result')})`);
		const outcome = await g.page.eval(`${screen('screen_result')}.dataset.outcome`);
		if (outcome !== 'win') g.wrong.push(`the outcome is ${outcome}, the scene needs loot`);
		await g.reload('Result', s);
		if (await g.best() !== best) g.wrong.push(`the best Net Worth went from ${best} to ${await g.best()} for loot that is gone`);
		return g;
	},
	async 'in mid-dialogue, after handing in a quest'() {
		const s = port({ ready: true, portId: 'salt_dune', trust: 12 }), g = await open(s);
		await g.tap('the Guild Hall', one('[data-tut="dock-guild"]'));
		await sleep(400);
		await g.action('quest.report');
		await g.must('the scene', `Boolean(${DIALOGUE})`);
		await sleep(600);
		await g.page.click(one('[data-action="dialogue-continue"]'));
		await sleep(200);
		if (!await g.page.eval(`Boolean(${DIALOGUE})`)) g.wrong.push('the scene is over, so this proves nothing');
		// story-quests section 5: 160 coins, salt_dune +10; the next quest is open, and with it blue_kiln.
		const want = { ...s, coins: s.coins + 160, trust: { ...s.trust, salt_dune: 22 }, quests: M.questsAt('q_ch1_03') };
		const kept = await g.save(); // the prices of this port enter the ledger with the first action
		g.wrong.push(...differ('right after Report back', { ...want, ledger: kept.ledger }, kept));
		await g.reload('Dialogue', kept);
		await g.tap('the Guild Hall', one('[data-tut="dock-guild"]'));
		await sleep(700);
		if (await g.page.eval(`Boolean(${one('[data-action="quest.report"]')}?.getClientRects().length)`)) g.wrong.push('the reward can be taken again');
		return g;
	},
	async 'in mid-dialogue, on landing with a promise to keep'() {
		const base = port({ quest: 'q_ch1_03', portId: 'lotus_float', trust: 12, encounterImmune: true, cargo: {} });
		let s = null;
		for (let seed = 1; !s && seed < 500; seed++) { const c = M.board({ ...base, seed }).find(o => o.templateId === 'contract_deliver' && o.toPortId === 'blue_kiln'); if (c) s = { ...base, seed, contracts: [c], takenOffers: { ...base.takenOffers, ids: [c.contractId] } }; }
		if (!s) throw new Error('scene: no delivery to blue_kiln');
		const [c] = s.contracts, g = await open(s), home = landed(s, 'blue_kiln');
		await g.castOff('blue_kiln');
		await g.until('the scene of the first landing', `${DIALOGUE} && ${screen('screen_port')}`);
		// trust-contracts: the port that gave the promise thanks for it.
		const want = { portId: 'blue_kiln', day: home.day, coins: home.coins + c.rewardCoin, trust: { ...s.trust, lotus_float: 17 }, contracts: [], voyage: null }, kept = await g.save();
		g.wrong.push(...only('on landing', want, kept));
		await g.reload('Dialogue on landing', kept);
		return g;
	},
	'right after the win over the boss': () => ending('fight', async g => { await g.action('enc_fight'); await g.fight(); }),
	'in the scene after the win over the boss': () => ending('fight', async g => { await g.action('enc_fight'); await g.fight(); await g.must('the result', `Boolean(${screen('screen_result')})`); await g.action('continue'); await g.must('the scene', `Boolean(${DIALOGUE})`); await sleep(300); }),
	'right after settling with the boss': () => ending('pact', g => g.action('enc_settle')),
	async 'no reload: the save at the end of the boss trip is the one written when the ending was decided'() {
		const g = await open(boss());
		await g.castOff('salt_dune');
		await g.meet();
		await g.action('enc_settle');
		const early = await decided(g);
		await g.listen(1500);
		await g.until('the port', screen('screen_port'));
		await sleep(600);
		g.wrong.push(...differ('after watching to the end', early, await g.save()));
		return g;
	},
};
const decided = async g => { await g.must('the ending in the save', `JSON.parse(localStorage.getItem(${q(SAVE)})).ending`, 3000); return g.save(); };
/** The boss trip agar_bay to salt_dune, decided by act; reload; then home to lantern_wharf for the one reward. */
async function ending(way, act) {
	const s = boss(), g = await open(s), trip = landed(s, 'salt_dune');
	await g.castOff('salt_dune');
	await g.meet();
	g.wrong.push(...differ('before the choice', s, await g.save()));
	await act(g);
	const kept = await decided(g);
	// No loot and no price from the boss; the ship is in the port it sailed to; the hull only wears in a battle.
	g.wrong.push(...only('when the ending is decided', { ...trip, ending: way, cargo: s.cargo, trust: s.trust, contracts: [], quests: M.questsAt('q_ch2_03', true), voyage: null, ...(way === 'pact' && { hull: s.hull }) }, kept));
	await g.reload('Ending', kept);
	const home = landed(kept, 'lantern_wharf');
	await g.castOff('lantern_wharf');
	await g.until('lantern_wharf', screen('screen_port'));
	await sleep(500);
	await g.tap('the Guild Hall', one('[data-tut="dock-guild"]'));
	await sleep(400);
	await g.action('quest.report');
	await g.must('the last scene', `Boolean(${DIALOGUE})`);
	const paid = { ...home, coins: home.coins + 1250, ending: way, trust: Object.fromEntries(M.PORTS.map(p => [p, s.trust[p] + 5])), quests: M.questsAt(null) }, last = await g.save();
	g.wrong.push(...only('after the last reward', paid, last));
	await g.reload('Last scene', last);
	return g;
}

const only1 = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '', names = Object.keys(SCENES).filter(n => n.includes(only1)), results = new Map(), queue = [...names];
await Promise.all(Array.from({ length: 4 }, async () => {
	for (let name = queue.shift(); name; name = queue.shift()) {
		try { const g = await SCENES[name](); results.set(name, [...g.wrong, ...g.page.problems]); await g.page.close(); } catch (error) { results.set(name, [error.stack.split('\n').slice(0, 4).join(' ')]); }
	}
}));
for (const name of names) check('G4-03', name.startsWith('no reload') ? name : `reload ${name}`, results.get(name));
if (!names.length) check('G4-03', `a scene named ${only1}`, false);
await browser.close();
await site.close();
end();
