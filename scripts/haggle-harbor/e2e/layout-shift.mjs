// Owned by QA. No control may move unless the player does something: strips and banners come and go by themselves over the market, the Guild Hall and the port.
// node scripts/haggle-harbor/e2e/layout-shift.mjs   about 2 minutes; --frame 360x640 for one size
// Found on the page: the strip of a new trust tier pushed every row down 55 px and let go 3.9 s later, so a press meant for one row bought from the next.
// Debug mode only builds the landing; every press that is judged is a real one.
import { FRAMES, GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { createCampaign, dispatch } from '../lib/rig.mjs';

const SCREENS = { market: ['screen_market', 'Digit1'], 'Guild Hall': ['screen_guild_hall', 'Digit2'], port: ['screen_port', null] };
const LIFE = 6500; // a strip lives about 4 s; two notices in a row fit as well

/** In salt_dune, one trip from agar_bay, no enemy on the way. */
function docked() {
	const s = structuredClone(createCampaign({ captainId: 'captain_khoi', seed: 22 }));
	Object.assign(s, { day: 32, portId: 'salt_dune', shipId: 'swallow_runner', hull: 110, coins: 600, encounterImmune: true });
	Object.assign(s.flags, { metRaider: true });
	if ('tutorialOff' in s) s.tutorialOff = true;
	for (const q of M.QUESTS.slice(0, 4)) s.quests[q].state = 'done';
	s.quests.q_ch2_02 = { state: 'active', steps: { s1: 0 } };
	for (const p of M.PORTS) s.trust[p] = 15;
	return s;
}
const must = r => { if (!r.ok) throw new Error(`scene: ${r.reason}`); return r.state; };
const LANDINGS = {
	/** Trading 1000 coins lifts salt_dune to Regular; told on landing. */
	strip: () => Object.assign(docked(), { visitTrade: 1000, trust: { ...docked().trust, salt_dune: 18 } }),
	/** A promise to salt_dune runs out on the way; still in the same tier. */
	banner: () => { let s = docked(); s = must(dispatch(s, { type: 'guild.accept', contractId: M.board(s).find(c => c.templateId === 'contract_deliver').contractId })); s.contracts[0].due = s.day; return s; },
	/** A new tier and a missed promise together. */
	both: () => { const s = LANDINGS.banner(); s.trust.salt_dune = 27; return s; },
};
/** Every control on the page each frame: where it is, and whether a hand would hit it there. */
const WATCH = `(() => { const names = new WeakMap(); let n = 0; const log = window.__shift = [], t0 = performance.now();
	(function look() { const at = {}, main = document.querySelector('.content');
		for (const e of document.querySelectorAll('.content button, .content [role=option], .content [role=spinbutton], .dock button')) { const r = e.getClientRects()[0]; if (!r || e.closest('.banner, .toast')) continue; if (!names.has(e)) names.set(e, (e.dataset.good ?? e.dataset.action ?? e.dataset.value ?? 'control') + '#' + n++); at[names.get(e)] = [r.x, r.y, r.width, r.height]; }
		log.push({ ms: Math.round(performance.now() - t0), screen: [...document.querySelectorAll('[data-screen]')].at(-1)?.dataset.screen, notes: [...document.querySelectorAll('.banner')].filter(e => e.getClientRects().length).length, at });
		if (performance.now() - t0 < 12000) requestAnimationFrame(look); })(); })()`;
const NOTE = '[...document.querySelectorAll(".banner")].at(-1)';

const { check, end } = report('layout-shift'), site = await serve(), browser = await launch();
/** Lands in agar_bay with the notices of this landing and opens the screen at once. */
async function land(kind, [width, height], [screen, digit]) {
	const page = await browser.page({ width, height });
	await page.goto(`${site.origin}${GAME_URL}?debug=1&lang=en`);
	await page.until('window.__hh?.getState');
	await page.eval(`__hh.setState(${JSON.stringify(LANDINGS[kind]())})`);
	await page.eval('__hh.goTo("screen_sea_map")');
	if (!await page.eval('__hh.dispatch({ type: "voyage.castOff", toPortId: "agar_bay" }).ok')) throw new Error('scene: cast off refused');
	await sleep(450);
	await page.eval(WATCH);
	if (!await page.eval('Boolean(__hh.getState().voyage === null || __hh.dispatch({ type: "voyage.arrive" }).ok)')) throw new Error('scene: landing refused');
	await sleep(100);
	if (digit) await page.key(digit);
	if (!await page.until(`document.querySelector('[data-screen="${screen}"]')`, 3000)) throw new Error(`scene: ${screen} did not open`);
	return page;
}
async function still(kind, frame, name) {
	const page = await land(kind, frame, SCREENS[name]), wrong = [];
	await sleep(LIFE);
	const log = (await page.eval('__shift')).filter(f => f.screen === SCREENS[name][0]), first = log[0]?.ms ?? 0;
	if (!log.some(f => f.notes)) wrong.push('no notice appeared, so this proves nothing');
	for (let i = 1; i < log.length && wrong.length < 6; i++) {
		const moved = Object.keys(log[i].at).filter(k => log[i - 1].at[k]).map(k => [k, log[i].at[k][0] - log[i - 1].at[k][0], log[i].at[k][1] - log[i - 1].at[k][1]]);
		// The entrance of a screen slides sideways for 260 ms (GAME_FEEL M01, M02); it never goes up or down.
		const bad = moved.filter(([, x, y]) => Math.abs(y) > 1 || (Math.abs(x) > 1 && log[i].ms - first > 350));
		if (bad.length) wrong.push(`${log[i].ms - first} ms after the screen opened ${bad.length} controls move by ${bad[0].slice(1).map(Math.round)} px (${bad[0][0]}); notices ${log[i - 1].notes} -> ${log[i].notes}`);
	}
	wrong.push(...page.problems);
	await page.close();
	return wrong;
}
/** A press on a notice puts it away and does nothing else; what lay under it gets the next press. */
async function dismiss(kind, frame) {
	const page = await land(kind, frame, SCREENS.market), wrong = [];
	if (!await page.until(`${NOTE}`, 4000)) wrong.push('no notice appeared');
	else {
		await sleep(700);
		const facts = '({ notes: [...document.querySelectorAll(".banner")].filter(e => e.getClientRects().length).length, state: JSON.stringify(__hh.getState()), good: document.querySelector("[data-screen=screen_market]")?.dataset.good, screen: [...document.querySelectorAll("[data-screen]")].at(-1).dataset.screen })';
		const before = await page.eval(facts), way = kind === 'strip' ? NOTE : `${NOTE}.querySelector('[data-action="close-banner"]')`;
		if (!await page.click(way)) wrong.push('the notice cannot be pressed');
		await sleep(400);
		const after = await page.eval(facts);
		if (after.notes >= before.notes) wrong.push('the press does not put the notice away');
		for (const k of ['state', 'good', 'screen']) if (after[k] !== before[k]) wrong.push(`the press on the notice also changes the ${k}`);
	}
	await page.close();
	return wrong;
}
/** A banner with a Close button stays and follows the player; how many fit; the toast sits below the lowest one. */
async function stay(frame) {
	const page = await land('both', frame, SCREENS['Guild Hall']), wrong = [], most = frame[1] < 420 ? 1 : 2, lasting = '[...document.querySelectorAll(".banner")].filter(e => e.querySelector("[data-action=close-banner]"))';
	if (!await page.until(`${lasting}.length`, 6000)) wrong.push('no banner with a Close button appeared');
	await sleep(LIFE);
	if (await page.eval(`${lasting}.length`) !== 1) wrong.push(`${await page.eval(`${lasting}.length`)} lasting banners after ${LIFE / 1000} s, expected 1`);
	await page.key('Digit1');
	await sleep(500);
	if (await page.eval(`${lasting}.length`) !== 1) wrong.push('the banner does not follow to the market');
	await page.eval('(__hh.dispatch({ type: "market.buy", goodId: "white_pepper", qty: 1, credit: false }), 0)');
	await sleep(250);
	const box = await page.eval('(() => { const low = Math.max(...[...document.querySelectorAll(".banner")].map(e => e.getBoundingClientRect().bottom)), t = document.querySelector(".toast")?.getBoundingClientRect(); return { low, top: t?.top ?? null }; })()');
	if (box.top === null) wrong.push('no toast after a trade'); else if (box.top < box.low - 1) wrong.push(`the toast starts at ${box.top}, the lowest banner ends at ${box.low}`);
	const shown = Math.max(...(await page.eval('__shift')).map(f => f.notes));
	if (shown > most) wrong.push(`${shown} notices at once, at most ${most}`);
	await page.close();
	return wrong;
}
const run = async job => { try { return await job(); } catch (error) { return [error.message]; } };
const jobs = [];
const only = process.argv[process.argv.indexOf('--frame') + 1];
for (const frame of FRAMES.filter(f => !process.argv.includes('--frame') || f.join('x') === only)) {
	for (const kind of Object.keys(LANDINGS)) for (const name of Object.keys(SCREENS)) jobs.push([`${frame.join('x')} ${name}, ${kind === 'both' ? 'strip and banner' : kind}: no control moves by itself`, () => still(kind, frame, name)]);
	jobs.push([`${frame.join('x')} a banner stays until closed, follows the player, and the toast sits below it`, () => stay(frame)]);
	for (const kind of ['strip', 'banner']) jobs.push([`${frame.join('x')} a press on a ${kind} only puts it away`, () => dismiss(kind, frame)]);
}
// Each page waits most of the time, so several can wait together; each has its own window and focus.
const results = new Map();
const queue = [...jobs];
await Promise.all(Array.from({ length: 8 }, async () => { for (let job = queue.shift(); job; job = queue.shift()) results.set(job[0], await run(job[1])); }));
for (const [label] of jobs) check('G4 layout shift', label, results.get(label));
await browser.close();
await site.close();
end();
