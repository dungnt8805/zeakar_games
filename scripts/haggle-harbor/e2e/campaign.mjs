// Owned by QA. G4-01: a whole campaign on the real page with real mouse and key presses, from the title to Free Trade.
// node scripts/haggle-harbor/e2e/campaign.mjs --captain <captain_mai|captain_khoi|captain_ba_sau> --ending <fight|pact> [--seed n] [--limit minutes] [--verbose]
// Without --captain or --ending all of them run, two browsers at a time. One run takes about 3 to 6 minutes.
// Honest play: no debug mode, no state set from outside, only what a player can press (Skip on a voyage and double speed in battle included). The only thing fixed from outside is
// the seed of the new campaign, through crypto.getRandomValues, so a failure can be repeated.
// The captain of lib/bots.mjs decides. A copy of the rules in Node follows every press; the save the page writes must equal it. Battles are read from the screen and fought by hand.
// captain_mai with pact follows the tutorial by pressing only what is lit; the other runs press Skip.
// Two reloads: one in port after chapter 1, one at sea, where Continue must bring back the port the ship left.
// On failure: the step, the last presses and a picture in the temporary folder.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { acceptAsks, createCaptain, questNow } from '../lib/bots.mjs';
import { GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { data, dispatch, sys } from '../lib/rig.mjs';
import { doc, load } from '../lib/paths.mjs';

const arg = (key, other) => { const at = process.argv.indexOf(`--${key}`); return at < 0 ? other : process.argv[at + 1]; }, { TEXT } = await load('i18n/index.js'), text = Object.assign({}, ...Object.values(TEXT));
/** captain_mai, pact plays the tutorial; --tutorial makes any run do so. */
const captainId = arg('captain'), ending = arg('ending'), verbose = process.argv.includes('--verbose');
/** Window and habit per captain: mouse only on a phone, keys on a flat phone, both on a desktop. */
const STYLE = { captain_mai: { frame: [360, 640], keys: false, seed: 11 }, captain_khoi: { frame: [740, 360], keys: true, seed: 22 }, captain_ba_sau: { frame: [1280, 720], keys: true, seed: 33 } };
const SAVE = 'milaan.haggleHarbor.save', MAX_TRIPS = 70;

if (!captainId || !ending) {
	const jobs = M.CAPTAINS.filter(c => !captainId || c === captainId).flatMap(c => ['fight', 'pact'].filter(e => !ending || e === ending).map(e => [c, e]));
	let failed = 0;
	await Promise.all([0, 1].map(async () => {
		for (let job = jobs.shift(); job; job = jobs.shift()) {
			const child = spawn(process.execPath, [process.argv[1], '--captain', job[0], '--ending', job[1], ...process.argv.slice(2).filter((a, i, all) => !['--captain', '--ending'].includes(a) && !['--captain', '--ending'].includes(all[i - 1]))], { stdio: ['ignore', 'pipe', 'inherit'] });
			let out = '';
			child.stdout.on('data', d => { out += d; });
			if (await new Promise(done => child.once('exit', done)) !== 0) failed++;
			console.log(out.trim());
		}
	}));
	console.log(`campaign: ${failed ? `${failed} FAILED` : 'all passed'}`);
	process.exit(failed ? 1 : 0);
}
if (!STYLE[captainId] || !['fight', 'pact'].includes(ending)) { console.error('Use --captain captain_mai|captain_khoi|captain_ba_sau --ending fight|pact'); process.exit(2); }

const { frame: [width, height], keys, seed: usual } = STYLE[captainId], seed = Number(arg('seed', usual)), deadline = Date.now() + Number(arg('limit', 12)) * 60_000, started = Date.now();
/** For the report of a stop: what came and went above the screen, and what every press really hit. */
const DIARY = `
{ const log = globalThis.__diary = [], tell = what => { log.push(Math.round(performance.now()) + ' ms ' + what); if (log.length > 12) log.shift(); }, words = e => (e.innerText ?? e.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 60);
	addEventListener('click', e => tell('press at ' + e.clientX + ',' + e.clientY + ' hits ' + (e.target.closest?.('button, [role=option]')?.dataset.action ?? e.target.closest?.('.good')?.dataset.good ?? e.target.className)), true);
	new MutationObserver(list => { for (const m of list) { for (const [nodes, what] of [[m.addedNodes, 'appears'], [m.removedNodes, 'leaves']]) for (const n of nodes) if (n.classList?.contains('banner') || n.classList?.contains('toast')) tell((n.classList.contains('toast') ? 'toast ' : 'banner ') + what + ': ' + words(n)); } }).observe(document, { childList: true, subtree: true }); }`;
const { check, end } = report(`campaign ${captainId} ${ending}`), site = await serve(), browser = await launch();
const page = await browser.page({ width, height, before: `{ const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = a => { if (a instanceof Uint32Array && a.length === 1) { a[0] = ${seed}; return a; } return real(a); }; }${DIARY}` });
let s = null, step = 'opening the page', trips = 0, closed = 0, lessons = 0;
const learns = process.argv.includes('--tutorial') || (captainId === 'captain_mai' && ending === 'pact'), steps = [];
/** Coins at the start and after the first sale of a player who follows the tutorial to the letter. */
let taught = null;
const past = [], wrong = [], spoken = [], outcomes = [], reloads = [];
class Stop extends Error {}
const stop = why => { throw new Stop(why); }, note = message => { if (wrong.length < 20) wrong.push(`${step}: ${message}`); }, log = line => { past.push(line); if (verbose) console.log(`${((Date.now() - started) / 1000).toFixed(0)}s ${line}`); };
const q = JSON.stringify, one = selector => `document.querySelector(${q(selector)})`, onScreen = id => `${one(`[data-screen="${id}"]`)}`;

// ---------- hands ----------
/** A person looks at a new screen before pressing on it. ARCHITECTURE section 7 ignores a press within 350 ms of the last one when the screen or overlay has changed since. */
let looked = '', since = 0;
async function look() {
	for (;;) {
		const now = await page.eval('[...document.querySelectorAll("[data-screen], [data-overlay]")].map(e => e.dataset.screen ?? e.dataset.overlay).join()');
		if (now !== looked) { looked = now; since = Date.now(); }
		const left = 420 - (Date.now() - since);
		if (left <= 0) return;
		await sleep(Math.min(left, 100));
	}
}
async function key(code) {
	await look();
	const text = /^Digit\d$/.test(code) ? code.slice(5) : /^Key[A-Z]$/.test(code) ? code.slice(3).toLowerCase() : code === 'Enter' ? '\r' : undefined;
	const base = { code, key: code === 'Enter' ? 'Enter' : text ?? code, windowsVirtualKeyCode: { Tab: 9, Escape: 27, Enter: 13 }[code] ?? code.charCodeAt(code.length - 1) };
	await page.cdp('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', text, ...base });
	await page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}
/** Where to press an element, or what stops a hand from pressing it. */
const spot = expression => `(() => {
	const e = ${expression}; if (!e) return { why: 'is not there' };
	if (!e.getClientRects().length) return { why: 'is hidden' };
	if (e.getAttribute('aria-disabled') === 'true') return { why: 'is locked: ' + e.innerText.replace(/\\s+/g, ' ') };
	let why = '', note = null;
	for (const block of ['nearest', 'center']) {
		e.scrollIntoView({ block, inline: 'nearest' });
		const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
		if (top && e.contains(top)) return { x, y };
		why = 'is covered at ' + Math.round(x) + ',' + Math.round(y) + ' by ' + (top ? top.outerHTML.slice(0, 120) : 'the edge of the window');
		const over = top?.closest('.banner'), b = (over?.querySelector('[data-action="close-banner"]') ?? over)?.getBoundingClientRect();
		if (b) note = [b.x + b.width / 2, b.y + b.height / 2];
	}
	return { why, note };
})()`;
/** Real mouse press on the middle. Waits until a hand could do it. */
async function press(what, expression, limitMs = 5000) {
	let until = Date.now() + limitMs;
	for (let last = null; ;) {
		await look();
		const at = await page.eval(spot(expression)), still = last && last.x === at.x && last.y === at.y;
		if (at.x !== undefined && !still && Date.now() < until) { last = at; await sleep(70); continue; } // nobody hits a thing that still moves
		last = null;
		if (at.x !== undefined) {
			const mouse = { x: at.x, y: at.y, button: 'left', clickCount: 1 };
			await page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
			await page.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse });
			await page.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse });
			await sleep(60);
			return;
		}
		if (Date.now() > until) stop(`"${what}" ${at.why}`);
		// A notice lies over it: a person puts the notice away first.
		if (at.note) {
			closed++;
			for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: at.note[0], y: at.note[1], button: 'left', clickCount: 1 });
			until = Math.max(until, Date.now() + 3000);
			await sleep(420);
			continue;
		}
		// A toast stays while the pointer rests on it.
		await page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
		await sleep(100);
		await listen(0); // a scene that opens now is read first
	}
}
const tap = (action, inside = '') => press(action, one(`${inside} [data-action="${action}"]`));
const wait = async (what, expression, limitMs = 6000) => (await page.until(expression, limitMs)) || stop(`${what} did not happen in ${limitMs / 1000} s; the page shows ${await page.eval('(document.querySelector("[data-overlay]") ?? document.querySelector("[data-screen]"))?.outerHTML.replace(/<svg[\\s\\S]*?<\\/svg>/g, "").slice(0, 300)')}`);

// ---------- eyes ----------
/** Reads every line of an open scene. quietMs: how long no scene may appear before going on. */
async function listen(quietMs = 150) {
	for (let quiet = Date.now(); ;) {
		const line = await page.eval(`(() => { const d = ${one('[data-overlay="overlay_dialogue"]')}; return d && { said: d.querySelector('.talk-in')?.textContent, count: d.querySelector('.talk-count')?.textContent }; })()`);
		if (!line) { if (Date.now() - quiet >= quietMs) return; await sleep(50); continue; }
		spoken.push(line.said);
		await sleep(600); // a new conversation takes no press for its first 400 ms, and a person reads
		if (keys) await key('Enter'); else await tap('dialogue-continue');
		await wait('the next line of the scene', `(() => { const d = ${one('[data-overlay="overlay_dialogue"]')}; return !d || d.querySelector('.talk-count')?.textContent !== ${q(line.count)}; })()`);
		quiet = Date.now();
	}
}
const readSave = () => page.eval(`localStorage.getItem(${q(SAVE)})`), written = () => sys.save.serialize(s);
/** Entries in any order, every value exact. */
const plain = o => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map(k => [k, plain(o[k])])) : Array.isArray(o) ? o.map(plain) : o);
const alike = (a, b) => q(plain(a)) === q(plain(b));
/** The page saves what the rules in Node expect. */
async function same(what, expected = written()) {
	const a = JSON.parse(expected);
	let b = null;
	for (const until = Date.now() + 4000; Date.now() < until; await sleep(50)) { b = JSON.parse(await readSave() ?? 'null'); if (alike(a, b)) return; }
	stop(`${what}: the save is not what the rules give. ${b ? Object.keys(a).filter(k => q(plain(a[k])) !== q(plain(b[k]))).map(k => `${k}: expected ${q(a[k])?.slice(0, 200)}, saved ${q(b[k])?.slice(0, 200)}`).join('; ') : 'There is no save.'}`);
}
/** Applies an action to the copy in Node. */
function follow(action) {
	const r = dispatch(s, action);
	if (!r.ok) stop(`the rules refuse ${q(action)}: ${r.reason}`);
	s = r.state;
	return r;
}
async function goTo(screen, dock, digit) {
	if (await page.eval(`Boolean(${onScreen(screen)})`)) return;
	for (let tries = 0; ; tries++) {
		await listen();
		if (keys) await key(`Digit${digit}`); else await press(dock, one(`[data-tut="${dock}"]`));
		if (await page.until(`Boolean(${onScreen(screen)})`, 1500)) break;
		// The next scene may have opened under the press.
		if (tries > 2 || !await page.eval(`Boolean(${one('[data-overlay="overlay_dialogue"]')})`)) await wait(`opening ${screen}`, `Boolean(${onScreen(screen)})`);
	}
	await listen();
	// Tips of the first quest: one run follows them (learn), the others put them away.
	if (!learns && await page.eval(`Boolean(${one('[data-action="tutorial-skip"]')}?.getClientRects().length)`)) { await sleep(400); await tap('tutorial-skip'); follow({ type: 'tutorial.off' }); await same('Skip on the tutorial'); await sleep(400); }
}

// ---------- every action of a port visit ----------
const MARKET = '[data-screen="screen_market"]', GUILD = '[data-screen="screen_guild_hall"]', YARD = '[data-screen="screen_shipyard"]';
/** The line of voyage.late: it names the good and the port of another contract. */
const LATE = text['voyage.late'][0].split(':')[0];
const card = (list, c) => `[...document.querySelectorAll('${GUILD} .guild-${list} article')].find(e => e.querySelector('h3').textContent.trim() === ${q(text[`name.${c.templateId}`][0])} && [${q(text[`name.${c.goodId}`][0])}, ${q(text[`name.${c.toPortId}`][0])}].every(n => e.innerText.split('\\n').filter(l => !l.includes(${q(LATE)})).join().includes(n)) && e.querySelector('.guild-cargo').textContent.match(/\\d+/)[0] === '${c.qty}')?.querySelector('button')`;
const offered = contractId => [M.consign(s), ...M.board(s)].find(o => o?.contractId === contractId);
/** SCREEN_SPECS sections 4 and 6: selling more than the units to spare, and handing over goods that the quest or another contract still in time needs, take a second press.
 * ARCHITECTURE 8.10: so does accepting a contract that does not raise the number of contracts one route can keep. */
function promisedAway({ type, goodId, qty, contractId }) {
	if (type === 'market.sell') return qty > M.spareUnits(s, goodId);
	if (type === 'guild.accept') return acceptAsks(s, offered(contractId));
	if (type !== 'quest.deliver' && type !== 'guild.handOver') return false;
	const mine = s.contracts.find(c => c.contractId === contractId), good = mine?.goodId ?? M.DELIVER[questNow(s)].goodId, need = M.questNeed(s, good)?.n ?? 0, have = s.cargo[good]?.qty ?? 0;
	const others = s.contracts.filter(c => c !== mine && !c.sealed && c.goodId === good && M.earliest(s, c.toPortId) <= c.due).reduce((n, c) => n + c.qty, 0) + (mine ? need : 0);
	return have - (mine ? mine.qty : Math.min(have, need)) < others;
}
/** Presses a button that may ask again. The first press must not do it yet; whether it asks must be what the documents say. */
async function maybeTwice(action, screen, once) {
	const due = promisedAway(action), asks = `[...document.querySelectorAll('${screen} button')].some(b => b.getClientRects().length && b.innerText.includes(${q(text['common.confirm_again'][0])}))`, before = await readSave();
	await once();
	const asked = await page.until(asks, due ? 2000 : 250);
	if (Boolean(asked) !== due) note(`the button ${asked ? 'asks for a second press, no contract or quest suffers' : 'does not ask for a second press, a contract or the quest suffers'}`);
	if (!asked) return;
	await sleep(600);
	if (await readSave() !== before) note('the first of two presses already does it');
	log('  asks for a second press');
	await once();
}
const DO = {
	async trade({ type, goodId, qty, credit }) {
		const side = type.slice(7);
		await goTo('screen_market', 'dock-market', 1);
		await press(`market row ${goodId}`, one(`${MARKET} .good[data-good="${goodId}"]`));
		if (await page.eval(`${one(MARKET)}.dataset.good`) !== goodId) stop(`a press on the row of ${goodId} chooses ${await page.eval(`${one(MARKET)}.dataset.good`)}`);
		if (await page.eval(`${one(MARKET)}.dataset.side`) !== side) await press(`${side} side`, one(`${MARKET} [data-value="${side}"]`));
		if (side === 'buy') {
			const now = await page.eval(`(() => { const t = ${one(`${MARKET} [data-action="credit"]`)}; return Boolean(t?.getClientRects().length) && t.getAttribute('aria-checked') === 'true'; })()`);
			if (now !== Boolean(credit)) await tap('credit', MARKET);
		}
		const number = `${MARKET} [role="spinbutton"]`, shown = `${one(number)}.getAttribute('aria-valuenow')`;
		if (Number(await page.eval(shown)) !== qty) {
			if (Number(await page.eval(`${one(number)}.getAttribute('aria-valuemax')`)) === qty) await tap('qty-max', MARKET);
			else { await press('the quantity', one(number)); for (const d of String(qty)) await key(`Digit${d}`); }
		}
		await wait(`quantity ${qty} of ${goodId}`, `${shown} === '${qty}'`);
		const price = M.trade(s, goodId, qty, side).total, label = await page.eval(`${one(`${MARKET} [data-action="trade"]`)}.innerText`);
		if (!label.replace(/[,\s]/g, '').includes(String(price))) note(`the button says "${label}", the price in the tables is ${price}`);
		if (keys) { await press('the quantity', one(number)); await key('Enter'); await sleep(420); }
		await maybeTwice({ type, goodId, qty }, MARKET, () => (keys ? key('Enter') : tap('trade', MARKET)));
	},
	'market.buy': a => DO.trade(a),
	'market.sell': a => DO.trade(a),
	async guild(action) { await goTo('screen_guild_hall', 'dock-guild', 2); await tap(action, GUILD); },
	'guild.listen': () => DO.guild('guild.listen'),
	'guild.payDebt': () => DO.guild('guild.payDebt'),
	async 'quest.deliver'(a) { await goTo('screen_guild_hall', 'dock-guild', 2); await maybeTwice(a, GUILD, () => tap('quest.deliver', GUILD)); },
	async 'quest.report'() { await goTo('screen_guild_hall', 'dock-guild', 2); await sleep(650); await tap('quest.report', GUILD); },
	async 'guild.accept'({ contractId }) { await goTo('screen_guild_hall', 'dock-guild', 2); const c = offered(contractId), names = [...s.contracts, c].map(x => [x.goodId, x.toPortId].map(id => text[`name.${id}`][0]));
		const late = (await page.eval(`${card('board', c)}?.closest('article').innerText ?? ''`)).split('\n').filter(l => l.includes(LATE)), due = promisedAway({ type: 'guild.accept', contractId });
		if ((late.length > 0) !== due) note(`the card ${late.length ? `warns "${late[0]}", every contract can be kept` : 'does not say which contract is lost'}`);
		if (late.some(l => !names.some(n => n.every(x => l.includes(x))))) note(`the card warns of a contract that is not there: "${late}"`);
		await maybeTwice({ type: 'guild.accept', contractId }, GUILD, () => press(`Accept ${contractId}`, card('board', c)));
	},
	async 'guild.handOver'({ contractId }) { await goTo('screen_guild_hall', 'dock-guild', 2); await maybeTwice({ type: 'guild.handOver', contractId }, GUILD, () => press(`hand over ${contractId}`, card('active', s.contracts.find(c => c.contractId === contractId)))); },
	async yard(action, tab) { await goTo('screen_shipyard', 'dock-shipyard', 3); if (tab && await page.eval(`${one(`${YARD} [role="tab"][data-value="${tab}"]`)}?.getClientRects().length > 0`)) await press(`tab ${tab}`, one(`${YARD} [role="tab"][data-value="${tab}"]`)); await tap(action, YARD); },
	'shipyard.repair': () => DO.yard('repair'),
	'shipyard.upgrade': ({ upgradeId }) => DO.yard(`upgrade-${upgradeId}`, 'upgrades'),
	async 'shipyard.swap'({ shipId }) { await DO.yard(`swap-${shipId}`, 'ships'); await sleep(450); await tap(`swap-${shipId}`, YARD); },
	async 'voyage.castOff'({ toPortId }) {
		await goTo('screen_sea_map', 'dock-sail', 5);
		await press(`${toPortId} on the map`, one(`button.node[data-port="${toPortId}"]`));
		await tap('cast-off');
	},
};
async function inPort(action) {
	step = `trip ${trips + 1}, day ${s.day}, ${s.portId}: ${q(action).slice(0, 150)}`;
	log(step);
	await listen();
	// Nobody accepts, hands over or buys twice in half a second; the Guild Hall takes that for a double press.
	await sleep(500);
	await DO[action.type](action);
	const r = follow(action);
	await same(action.type, sys.save.serialize(r.persist));
	if (r.events.some(e => e.type === 'questStateChanged' || e.type === 'questProgressed')) await listen(1200);
}

// ---------- at sea ----------
/** Fights by what the screen shows: Close while the enemy is exposed, Withdraw while it takes aim, Range else. */
async function battle() {
	await look();
	const see = `(() => { const r = ${onScreen('screen_battle')}; if (!r) return null; const hull = [...r.querySelectorAll('.bt-hud [role="meter"]')].map(m => m.getAttribute('aria-valuenow') / m.getAttribute('aria-valuemax'));
		return { over: 'over' in r.dataset, hint: Boolean(r.querySelector('[data-action="battle-hint"]')), mode: r.querySelector('.bt-intent .is-charging') ? 'charging' : r.querySelector('.bt-intent .is-exposed') ? 'exposed' : '', hull,
		stance: r.querySelector('.choice[aria-checked="true"]')?.dataset.value ?? '', locked: r.querySelector('.segment').classList.contains('is-locked'), fast: r.querySelector('[data-action="speed"]').getAttribute('aria-pressed') === 'true',
		ready: [...r.querySelectorAll('.bt-skills button')].map(b => b.getAttribute('aria-disabled') !== 'true') }; })()`;
	const stances = ['stance_close', 'stance_range', 'stance_withdraw'], own = M.OWN_SKILL[captainId], hand = async (code, selector) => { if (keys) await key(code); else { const at = await page.eval(spot(one(`[data-screen="screen_battle"] ${selector}`))); if (at.x !== undefined) for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 }); } };
	await hand('Digit2', '[data-value="stance_range"]');
	await wait('the battle to start', `Boolean(${onScreen('screen_battle')}?.querySelector('[aria-checked="true"]'))`);
	for (let until = Date.now() + 90_000, open = false; ;) {
		const b = await page.eval(see);
		if (!b) return;
		// SCREEN_SPECS section 10: the lesson of the heavy shot opens once, only while the enemy takes aim and Withdraw can be pressed.
		if (b.hint && !open) { lessons++; log('  the lesson of the heavy shot'); if (b.locked || b.mode !== 'charging') note(`the lesson of the heavy shot opens while ${b.locked ? 'the stances are locked' : 'the enemy does not take aim'}`); if (lessons > 1) note('the lesson of the heavy shot opens again'); }
		open = b.hint;
		if (Date.now() > until) stop('the battle does not end in 90 s');
		if (b.over) { if (keys) await key('Enter'); await sleep(200); continue; }
		if (!b.fast) await hand('KeyF', '[data-action="speed"]');
		const [mine, foe] = b.hull, want = b.mode === 'charging' ? 2 : b.mode === 'exposed' || (foe < 0.2 && mine > 0.35) ? 0 : 1;
		if (b.hint || (b.stance !== stances[want] && !b.locked)) await hand(`Digit${want + 1}`, `[data-value="${stances[want]}"]`);
		if (b.ready[1] && mine < 0.75) await hand('Digit5', '[data-action="skill_quick_patch"]');
		if (b.ready[0] && b.mode === 'exposed' && b.stance === 'stance_close') await hand('Digit4', '[data-action="skill_volley"]');
		if (b.ready[2] && (own === 'skill_borrow_wind' ? b.mode !== 'exposed' : b.mode === 'charging')) await hand('Digit6', `[data-action="${own}"]`);
		await sleep(40);
	}
}
async function sail(captain) {
	const { day } = s, to = s.voyage.toPortId, plan = s.voyage;
	let met = false, fought = false;
	for (const until = Date.now() + 150_000; ;) {
		if (Date.now() > until) stop('the voyage does not end in 150 s');
		await listen(60);
		const screen = await page.eval('document.querySelector("[data-screen]")?.dataset.screen ?? ""');
		if (screen === 'screen_voyage') {
			// The scene after the boss opens together with the voyage, so look once more right before the press: Skip is not meant for the scene.
			const free = `Boolean(!${one('[data-overlay="overlay_dialogue"]')} && ${one('[data-screen="screen_voyage"] [data-action="skip"]')})`;
			if (await page.eval(free)) { await look(); if (await page.eval(free)) { if (keys) await key('Enter'); else await page.click(one('[data-screen="screen_voyage"] [data-action="skip"]')); } }
			await sleep(120);
			continue;
		}
		if (screen === 'screen_encounter') {
			if (met) { await sleep(100); continue; }
			met = true;
			if (!plan.encounter) stop('an enemy appears that the rules do not have');
			follow({ type: 'voyage.meet' });
			const { enemyId } = plan.encounter, { choiceId, drop } = captain.meet(s);
			step = `trip ${trips}, ${plan.fromPortId} to ${to}, ${enemyId}: ${choiceId}`;
			log(`${step}${drop.length ? ` after throwing ${q(drop)}` : ''}`);
			await listen(500);
			await sleep(300);
			if (drop.length) {
				if (keys) await key('KeyJ'); else await tap('jettison');
				for (const { goodId, qty } of drop) for (let n = 0; n < qty; n++) await tap(`more-${goodId}`);
				await tap('drop');
				follow({ type: 'encounter.jettison', items: drop });
				await sleep(300);
			}
			await wait('the choices', `Boolean(${one(`[data-action="${choiceId}"]`)}?.getClientRects().length)`);
			if (keys) await key(`Digit${{ enc_parley: 1, enc_settle: 1, enc_evade: 2, enc_fight: 3 }[choiceId]}`); else await tap(choiceId);
			follow(choiceId === 'enc_settle' ? { type: 'encounter.settle' } : { type: 'encounter.choose', choiceId });
			if (choiceId === 'enc_settle') outcomes.push(`${enemyId} settled`);
			await wait('an answer to the choice', `!${onScreen('screen_encounter')} || ${onScreen('screen_encounter')}.dataset.scene`);
			continue;
		}
		if (screen === 'screen_battle') {
			if (s.voyage.leg !== 'battle') stop(`a battle starts, the rules are at "${s.voyage.leg}"`);
			fought = true;
			step = `trip ${trips}, battle with ${plan.encounter.enemyId}`;
			await battle();
			continue;
		}
		if (screen === 'screen_result') {
			const outcome = await page.eval(`${onScreen('screen_result')}.dataset.outcome`);
			outcomes.push(`${plan.encounter.enemyId} ${outcome}`);
			log(`trip ${trips}: ${plan.encounter.enemyId} ${outcome}`);
			await sleep(300);
			// The heading has the focus here (SCREEN_SPECS): Tab goes to the button.
			for (let n = 0; keys && n < 4 && await page.eval('document.activeElement?.dataset.action') !== 'continue'; n++) await key('Tab');
			if (keys) await key('Enter'); else await tap('continue');
			await wait('leaving the result', `!${onScreen('screen_result')}`);
			if (!fought) follow({ type: 'voyage.resume' });
			continue;
		}
		if (screen === 'screen_port') break;
		await sleep(80);
	}
	step = `trip ${trips}, landing`;
	if (!fought) {
		if (!met && plan.encounter) stop(`the ship passes ${plan.encounter.enemyId} without meeting it`);
		follow({ type: 'voyage.arrive' });
		await same('arriving');
	} else {
		await wait('the save after landing', `JSON.parse(localStorage.getItem(${q(SAVE)})).day === ${day + plan.days}`);
		const back = sys.save.deserialize(await readSave());
		if (back.status !== 'ok') stop(`the save after a battle is ${back.status}`);
		if (!alike(back.state.pressure, s.pressure)) note('a voyage without a trade changed the price pressure in the save');
		s = back.state;
		const won = outcomes.at(-1).split(' ')[1], home = won === 'lose' || (plan.encounter.isBoss && won !== 'win');
		if (s.portId !== (home ? plan.fromPortId : to)) note(`after ${outcomes.at(-1)} the ship lies in ${s.portId}`);
	}
	await listen(900);
}
/** The status bar shows the money of the rules, and every reload keeps the campaign. */
async function reload(where) {
	step = `trip ${trips}, reload ${where}`;
	log(step);
	const before = await readSave();
	await page.cdp('Page.reload', {});
	await sleep(400);
	await wait('the title after a reload', `Boolean(${onScreen('screen_title')})`, 15_000);
	await tap('continue', '[data-screen="screen_title"]');
	await wait('the port after Continue', `Boolean(${onScreen('screen_port')})`);
	const back = sys.save.deserialize(await readSave());
	if (await readSave() !== before || back.status !== 'ok') stop('the reload changed the save');
	if (back.state.portId !== s.portId || back.state.day !== s.day) stop(`Continue goes to ${back.state.portId} day ${back.state.day}, the ship was in ${s.portId} day ${s.day}`);
	const title = await page.eval(`${onScreen('screen_port')}.innerText`);
	if (!title.includes(text[`name.${s.portId}`][0])) note(`after the reload the port screen does not name ${s.portId}`);
	s = back.state;
	reloads.push(where);
	await listen(900);
}

// ---------- the tutorial ----------
/** What the bubble says and the control it lights. */
const lit = () => page.eval(`(() => { const words = ${one('.coach-text')}, ring = ${one('.coach-ring')}; if (!words?.getClientRects().length) return null;
	const e = [...document.querySelectorAll('[data-tut]')].find(e => (e.getAttribute('aria-describedby') ?? '').split(' ').includes(words.id)); if (!e) return { words: words.textContent };
	const a = ring.getBoundingClientRect(), b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, market = ${onScreen('screen_market')};
	return { words: words.textContent, count: ${one('.coach-count')}.textContent, tut: e.dataset.tut, ringed: x > a.left && x < a.right && y > a.top && y < a.bottom, port: ${onScreen('screen_sea_map')}?.dataset.port, good: market?.dataset.good, side: market?.dataset.side, qty: Number(market?.querySelector('[role="spinbutton"]')?.getAttribute('aria-valuenow')) }; })()`);
/** A new player: presses only what is lit, until the bubble has nothing more to show. */
async function learn(captain) {
	const purse = s.coins;
	for (let n = 0; n < 20; n++) {
		step = `tutorial, step ${steps.at(-1) ?? 0}`;
		await listen(300);
		let tip = null;
		for (const until = Date.now() + 3000; Date.now() < until && !tip?.tut; await sleep(100)) { tip = await lit(); if (!tip && steps.at(-1) === 6 && await page.eval(`Boolean(${onScreen('screen_guild_hall')})`)) return; }
		if (!tip?.tut) stop(`no control is lit; the bubble says ${q(tip?.words ?? null)}`);
		const now = Number(tip.count.split('/')[0]);
		if (now !== steps.at(-1)) { steps.push(now); log(`tutorial ${tip.count}: "${tip.words}"`); }
		if (tip.words !== text[`story.tut.${now}`]?.[0]) note(`step ${now} says "${tip.words}"`);
		if (!tip.ringed) note(`step ${now}: the ring is not around ${tip.tut}`);
		step = `tutorial ${tip.count}, pressing ${tip.tut}`;
		log(step);
		await sleep(400);
		await press(tip.tut, one(`[data-tut="${tip.tut}"]`));
		if (tip.tut === 'market-action') { const r = follow({ type: `market.${tip.side}`, goodId: tip.good, qty: tip.qty, ...(tip.side === 'buy' && { credit: false }) }); await same(step, sys.save.serialize(r.persist)); log(`${tip.side} ${tip.qty}, ${s.coins} coins`); if (tip.side === 'sell') { taught = [purse, s.coins]; } }
		if (tip.tut === 'map-depart') { const r = follow({ type: 'voyage.castOff', toPortId: tip.port }); await same(step, sys.save.serialize(r.persist)); trips++; await sail(captain); }
	}
	stop('the tutorial does not end after 20 presses');
}

async function play() {
	const captain = createCaptain({ ending });
	await page.goto(`${site.origin}${GAME_URL}?lang=en`);
	await wait('the title', `Boolean(${onScreen('screen_title')})`, 15_000);
	step = 'new game';
	if (await page.eval(`Boolean(${one('[data-action="continue"]')}?.getClientRects().length)`)) note('Continue is offered without a save');
	await tap('new-game');
	await wait('the captains', `Boolean(${onScreen('screen_captain_select')})`);
	await press(captainId, one(`[role="radio"][data-value="${captainId}"]`));
	await tap('begin');
	follow({ type: 'campaign.start', captainId, seed });
	await wait('the first port', `Boolean(${onScreen('screen_port')})`);
	await same('the new campaign');
	await listen(1500);
	if (learns) {
		await learn(captain);
		if (questNow(s) !== 'q_ch1_01' || s.quests.q_ch1_01.state !== 'ready') note(`after the tutorial the first quest is ${s.quests.q_ch1_01.state}`);
	}
	const coins = `${one('[data-tut="coins"]')}.innerText.replace(/[,\\s]/g, '').includes`;
	while (s.quests.q_ch2_03.state !== 'done') {
		if (Date.now() > deadline) stop('out of time');
		if (trips >= MAX_TRIPS) stop(`no end after ${trips} trips`);
		if (s.coins < 10_000 && !await page.until(`${coins}('${s.coins}')`, 3000)) note(`the status bar does not show ${s.coins} coins`);
		if (!reloads.includes('in port') && s.quests.q_ch1_03.state === 'done') await reload('in port');
		if (learns && s.quests.q_ch1_01.state === 'done' && !steps.over) { steps.over = true; if (await page.eval(`Boolean(${one('[data-overlay="overlay_tutorial"]')})`)) note('the tutorial is still open after the first quest'); if (s.tutorialOff) note('the tutorial was switched off, it did not end by itself'); }
		log(`--- trip ${trips + 1}, day ${s.day}, ${s.portId}, ${s.coins} coins, ${questNow(s)}, trust ${Object.values(s.trust)}`);
		const plan = captain.inPort(s);
		let next = plan.next();
		while (!next.done) {
			const before = s;
			await inPort(next.value);
			if (next.value.type === 'voyage.castOff') {
				if (!reloads.includes('at sea') && s.quests.q_ch2_01.state === 'done') {
					s = before;
					await wait('the voyage', `Boolean(${onScreen('screen_voyage')})`);
					await reload('at sea');
					await inPort(next.value);
				}
				trips++;
				await sail(captain);
			}
			next = plan.next(s);
			if (s.quests.q_ch2_03.state === 'done') break;
		}
	}
	// Free Trade goes on: one more trip.
	step = 'free trade';
	await listen(1500);
	log(`the last quest is done on trip ${trips}, day ${s.day}`);
	if (M.stageOf(s) !== 'free_trade') note(`the stage is ${M.stageOf(s)}`);
	for (const type of ['voyage.castOff']) { const to = M.neighbors(s, s.portId)[0]; await inPort({ type, toPortId: to }); trips++; await sail(captain); }
	step = 'the end';
}

let died = '';
try { await play(); } catch (error) {
	died = `stopped at: ${step}\n     ${error instanceof Stop ? error.message : error.stack}\n     last presses:\n       ${past.slice(-10).join('\n       ')}`;
	try {
		died += `\n     on the page:\n       ${(await page.eval('__diary')).join('\n       ')}`;
		const shot = path.join(os.tmpdir(), `hh-campaign-${captainId}-${ending}.png`);
		writeFileSync(shot, Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
		died += `\n     picture: ${shot}`;
	} catch { /* the browser is gone */ }
}
const { QUESTS } = data.quests, scenes = Object.entries(QUESTS).flatMap(([, quest]) => Object.entries(quest.scenes).filter(([name]) => !(ending === 'fight' ? ['pact'] : ['boss_win']).includes(name)).flatMap(([, lines]) => lines.map(l => text[l.key][0])));
check('G4-01', `${captainId}, ${ending}, seed ${seed}: from the title to Free Trade in ${trips} trips, ${((Date.now() - started) / 60_000).toFixed(1)} min`, died ? [died] : []);
if (!died) {
	check('G4-01', `the ending is ${ending}, all six quests are done`, s.ending === ending && M.QUESTS.every(id => s.quests[id].state === 'done') ? [] : [`${s.ending} ${q(s.quests)}`]);
	check('G4-01', `every line of the story is spoken once (${scenes.length})`, [...scenes.filter(l => !spoken.includes(l)).map(l => `never said: ${l}`), ...spoken.filter((l, i) => spoken.indexOf(l) !== i).map(l => `said twice: ${l}`), ...spoken.filter(l => !scenes.includes(l)).map(l => `does not belong to this ending: ${l}`),
		...(doc('GDD.md') && scenes.length !== { fight: 36, pact: 38 }[ending] ? [`the scenes hold ${scenes.length} lines, story-quests has ${{ fight: 36, pact: 38 }[ending]}`] : [])]);
	check('G4-01', 'the campaign survives a reload in port and one at sea', reloads.length === 2);
	if (learns) check('G4-01', 'a new player who presses only what is lit sees the six tutorial steps, each once and in order, and the tutorial ends by itself', steps.join() === '1,2,3,4,5,6' && steps.over ? [] : [`steps seen: ${steps}; ended: ${Boolean(steps.over)}`]);
	// round 2: one unit does not pay for the trip, a full hold does. The upkeep has been paid by then.
	if (learns) check('G4-01', `following the tutorial to the letter earns money: ${taught?.join(' coins at the start, ')} after the first sale`, taught && taught[1] > taught[0]);
}
check('G4-01', 'what the page shows agrees with the rules', wrong);
check('G4-01', 'no error in the console, no failed or outside request', page.problems);
console.log(`     battles: ${outcomes.join(', ') || 'none'}; notices put away because they lay over something: ${closed}`);
await page.close().catch(() => {});
await browser.close();
await site.close();
end();
