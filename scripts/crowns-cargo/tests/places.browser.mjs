// Uses the tavern, the warehouse, the moneylender, the governors' boards and the whole story of chapter 2 in headless Chrome, with real mouse and touch.
// node scripts/crowns-cargo/tests/places.browser.mjs [folder for pictures] [width: 1280 | 360 | 740 | 568 | 320 | 768]
// The battle against Kalfas is not fought here (see battle.browser.mjs); he is let past with the rules.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { LICENCE } from '../../../public/playable/crowns-cargo/data/world.js';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { note } from '../../../public/playable/crowns-cargo/sys/market.js';
import { openPorts } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { buyShip } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { newStory2 } from './story.engine.mjs';

/** The screen with a card of the story: story2 before the switch, tale after it. */
const isCard = name => ['story2', 'tale'].includes(name);

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), OUT = process.argv[2], only = Number(process.argv[3]);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
const server = createServer((request, response) => {
	const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
	if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
	response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`, KEY = 'milaan.crownsCargo.save.ines'; // the states here are from before the four captains: the game moves them there

/** Sideways scrolling, small targets, things outside or cut, text under 14 px, and content that is lost because its box cannot scroll. */
const LAYOUT = `(() => { const bad = [], seen = e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); }, name = e => (e.textContent.trim() || e.getAttribute('aria-label') || e.className).slice(0, 26);
	if (document.documentElement.scrollWidth > innerWidth) bad.push('scrolls sideways');
	for (const e of document.querySelectorAll('.screen button')) { if (!seen(e) || e.closest('.chart')) continue; const r = e.getBoundingClientRect();
		if (r.width < 43.5 || r.height < 43.5) bad.push('small: ' + name(e)); if (!e.closest('[data-scroll]') && (r.bottom > innerHeight + 1 || r.top < -1)) bad.push('outside: ' + name(e)); if (r.right > innerWidth + 1 || r.left < -1) bad.push('outside: ' + name(e)); if (e.scrollWidth > e.clientWidth + 3) bad.push('cut: ' + name(e)); }
	for (const e of document.querySelectorAll('.screen *')) if (seen(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) { if (parseFloat(getComputedStyle(e).fontSize) < 14) bad.push('tiny: ' + name(e)); if (/\\{\\w+\\}|undefined|NaN|\\b[a-z]+[0-9]?\\.[a-z]+(\\.[a-z0-9]+)*\\b/.test([...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(' '))) bad.push('raw text: ' + e.textContent.slice(0, 60)); }
	for (const e of document.querySelectorAll('.sheet, .sheet [data-scroll], .page [data-scroll]')) if (seen(e) && e.scrollWidth > e.clientWidth + 1) bad.push('wider than its box: ' + e.className);
	const sheet = document.querySelector('.sheet:not([hidden]), .page'); if (sheet && sheet.scrollHeight > sheet.clientHeight + 2) bad.push('lost at the bottom: ' + (sheet.scrollHeight - sheet.clientHeight) + ' px');
	const box = document.querySelector('.sheet:not([hidden]) [data-scroll], .page [data-scroll]'); if (box && box.scrollHeight > box.clientHeight + 2 && box.clientHeight < 120) bad.push('only ' + box.clientHeight + ' px to read in');
	return [...new Set(bad)]; })()`;

/** A captain after chapter 1. ocean = with licence and fluyt. */
function captain(more = {}, ocean = false) {
	const s = { ...newGame(5), intro: true, coins: 6000, met: true, fought: true, quest: { id: 'done', stage: 'done', sold: 12, tries: 0, alone: false, stopped: true }, story2: { ...newStory2(), card: null }, ended: { day: 90, coins: 900, won: 2, trips: 9, profit: 500 }, endSeen: true, trips: 12, day: 100 };
	if (ocean) { s.licence = true; s.at = 'amsterdam'; if (!buyShip(s, 'fluyt')) throw new Error('no ship'); }
	Object.assign(s, more);
	for (const p of openPorts(s)) note(s, p);
	return s;
}

async function visit(browser, width, height) {
	const touch = width < 1000, notes = [], taken = new Set(), started = Date.now(), check = (ok, text) => { if (!ok) notes.push(text); };
	let page = null;
	const q = css => `document.querySelector(${JSON.stringify(css)})`;
	const start = async state => {
		if (page) { notes.push(...page.problems); await page.close(); }
		page = await browser.page({ width, height, before: `if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('milaan.crownsCargo.save', ${JSON.stringify(store(state))}); }` });
		if (touch) await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
		await page.goto(url); await enter();
	};
	const enter = async () => { if (!await page.until(q('[data-do=go]'), 15000)) throw new Error('no title'); await press('[data-do=go]'); await page.until(`document.getElementById('game').dataset.screen !== 'title'`, 15000); await sleep(120); };
	const reload = async () => { await page.goto(url); await enter(); await page.until(`document.getElementById('game').dataset.screen !== 'title'`); };
	const saved = async () => load(await page.eval(`localStorage.getItem('${KEY}')`));
	const place = () => page.eval(`document.getElementById('game').dataset.screen`);
	/** One press in the middle of an element, times = taps at once. */
	const press = async (css, times = 1, gap = 60) => {
		await page.until(`!document.getElementById('game').dataset.quiet`, 3000);
		const at = await page.eval(`(() => { const e = ${q(css)}; if (!e || e.disabled) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y); return e.contains(hit) ? [x, y] : hit?.className ?? 'nothing'; })()`);
		if (!Array.isArray(at)) throw new Error(`cannot press ${css} on ${await place()}: ${at === null ? 'missing or off' : `covered by ${at}`}`);
		for (let i = 0; i < times; i++) {
			if (touch) { await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] }); await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
			else for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
			await sleep(gap);
		}
		await sleep(60);
	};
	const look = async name => {
		if (taken.has(name)) return;
		taken.add(name); await sleep(430);
		for (const n of await page.eval(LAYOUT)) notes.push(`${name}: ${n}`);
		if (OUT) writeFileSync(path.join(OUT, `${width}-${name}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
	};
	const words = css => page.eval(`${q(css)}?.innerText ?? ''`);
	const open = async id => { await press(`.sign[data-id=${id}]`); check(await page.eval(`document.querySelector('.s-port').dataset.sheet`) === id, `${id} did not open`); };

	// chapter 1: shut doors say when they open
	await start({ ...newGame(5), intro: true }); await look('port-first');
	check(await page.eval(`document.querySelectorAll('.sign.shut').length`) === 3, 'three doors are shut in chapter 1');
	for (const id of ['tavern', 'warehouse', 'money']) { const before = await words('#say'); await press(`.sign[data-id=${id}]`); check(await words('#say') !== before, `the shut ${id} says nothing`); }
	await look('port-shut');
	await start({ ...newGame(5), intro: true, at: 'london', trips: 3, day: 30, met: true, coins: 300, quest: { ...newGame(5).quest, id: 'letters', stage: 'active' } }); await look('port-tavern-new');
	await open('tavern'); await look('tavern-first'); check(!await page.eval(`!!${q('[data-act=hire]')}`), 'nobody can be hired in chapter 1');

	// from the last report of chapter 1 to the start of chapter 2; a reload at every card
	await start({ ...newGame(5), intro: true, at: 'seville', trips: 9, day: 90, met: true, fought: true, coins: 300, quest: { ...newGame(5).quest, id: 'magpie', stage: 'report' } });
	await press('.next'); await press('[data-k=main]'); await press('[data-do=on]'); await look('end1'); await press('[data-do=on]');
	check(isCard(await place()), 'the first card of chapter 2 comes after the end card'); await look('card-start');
	await reload(); check(isCard(await place()), 'a reload brings the card back'); await press('[data-do=on]'); check(await place() === 'port', 'the card leads to the port');
	await look('port-chapter2'); await reload(); check(await place() === 'port', 'a card is read once');

	// board, licence, a job
	await open('governor'); await look('governor-room');
	const coins = (await saved()).coins; check(await page.eval(`${q('[data-act=licence]')}?.disabled`) === (coins < LICENCE.cost), `the licence with ${coins} coins`);
	const offers = await page.eval(`[...document.querySelectorAll('.offer b')].map(e => e.innerText).join()`); await reload(); await open('governor');
	check(await page.eval(`[...document.querySelectorAll('.offer b')].map(e => e.innerText).join()`) === offers, 'a reload changed the board');
	const wanted = Object.values((await saved()).boards.seville.slots).filter(x => x.job).map(x => x.job);
	for (const job of wanted) { await press(`[data-id="${job.id}"]`); await look(`job-${job.kind}`); await press('[data-k=leave]'); }
	const easy = wanted.find(j => j.kind !== 'deliver') ?? wanted[0];
	await press(`[data-id="${easy.id}"]`); await press('[data-act=take]', 3); let s = await saved();
	check(s.jobs.length === 1 && s.jobs[0].id === easy.id, `three quick taps took ${s.jobs.length} jobs`); check(s.coins === coins, 'a job costs nothing'); await look('governor-taken');
	await start(captain({ at: 'seville', coins: 3000 })); await open('governor'); await look('governor-licence'); await press('[data-act=licence]', 3); s = await saved();
	check(s.licence && s.coins < 3000 && s.coins > 1000, `licence: ${s.coins} coins left`); await look('governor-licence-done');

	// a job handed over, warnings, a wanted pirate
	const job = (id, more) => ({ id, kind: 'letter', from: 'seville', to: 'lisbon', good: null, n: 0, pay: 200, last: 200, until: 130, who: 1, ...more });
	const goods = job('a', { kind: 'deliver', to: 'havana', good: 'wine', n: 12, pay: 420, each: 35, usual: 28, who: undefined }), rogue = job('w', { kind: 'bounty', from: 'havana', to: 'veracruz', who: 'flett', pay: 700, last: 300 });
	await start(captain({ at: 'havana', trips: 14, cargo: { wine: { n: 20, paid: 200 } }, standing: { havana: 4, seville: 1 }, jobs: [goods, job('b', { kind: 'passenger', to: 'veracruz', from: 'havana', last: 103 })], boards: { havana: { serial: 9, slots: [{ job: rogue }, { job: job('c', { from: 'havana', to: 'london', last: 104 }) }, { job: job('d', { kind: 'passenger', from: 'havana', to: 'veracruz', who: 4, last: 140 }) }] } } }, true));
	await open('governor'); await look('governor-havana');
	await press('[data-act=see][data-id=w]'); await look('job-bounty'); await press('[data-k=leave]');
	await press('[data-act=see][data-id=c]'); await look('job-late'); check(await page.eval(`!!${q('.alarm.grave')}`), 'a job that cannot be kept warns first'); await press('[data-k=leave]');
	const before = (await saved()).coins; await press('[data-act=hand]', 3); s = await saved(); check(s.coins === before + 420 && s.cargo.wine.n === 8 && s.standing.havana === 4 && s.standing.seville === 2, `handed over: ${s.coins - before} coins, ${s.cargo.wine?.n} wine`); await look('governor-handed');

	// tavern
	await start(captain({ at: 'lisbon', trips: 9 })); await look('port-hands'); await open('tavern'); await look('tavern');
	{ const here = await page.eval(`(() => { const e = ${q('[data-act=hire]')}; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); for (let i = 0; i < 6; i++) { for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: here[0], y: here[1], button: 'left', clickCount: 1 }); await sleep(250); } } // six taps on one spot, over a second and a half
	s = await saved(); check(s.officers.length === 1, `six quick taps hired ${s.officers.length}`); await look('tavern-hired');
	const purse = s.coins; if (await page.eval(`!!${q('[data-act=round]')}`)) { await press('[data-act=round]', 3); s = await saved(); check(s.coins === purse - 15, `a round cost ${purse - s.coins}`); await look('tavern-round'); }
	const talk = await words('.gossip'); await reload(); await open('tavern'); check(await words('.gossip') === talk, 'a reload changed the talk');
	await press('[data-act=who][data-id=pilot]'); if (await page.eval(`!!${q('[data-act=leave]')}`)) { await press('[data-act=leave]'); check((await saved()).officers.length === 0, 'let go'); await look('tavern-gone'); }

	// warehouse
	await start(captain({ at: 'lisbon', trips: 10, cargo: { wine: { n: 20, paid: 200 }, glass: { n: 6, paid: 300 } }, stores: { london: { size: 1, goods: { cloth: { n: 9, paid: 270 } } } } })); await look('port-warehouse');
	await open('warehouse'); await look('warehouse-key'); await press('[data-act=key]', 3); s = await saved(); check(s.stores.lisbon?.size === 1 && s.coins === 5820, `the key: size ${s.stores.lisbon?.size}, ${s.coins} coins`); await look('warehouse');
	await press('[data-act=in][data-good=wine]'); await press('[data-act=by][data-n="5"]'); await press('[data-act=out][data-good=wine]'); s = await saved();
	check(s.stores.lisbon.goods.wine.n === 15 && s.cargo.wine.n === 5 && s.stores.lisbon.goods.wine.paid + s.cargo.wine.paid === 200, 'wine is neither made nor lost'); await look('warehouse-used');

	// moneylender
	await start(captain({ at: 'lisbon', trips: 11, coins: 500 })); await look('port-money'); await open('money'); await look('money');
	await press('.picks:last-of-type [data-n=long]'); await press('.picks button:last-child'); await look('money-long');
	const paper = await words('.contract'), taps = 3; await press('[data-act=take]', taps); s = await saved(); check(s.loan && s.coins === 500 + s.loan.sum, `one loan: ${s.coins} coins`); check(paper.replace(/,/g, '').includes(String(s.loan.owed)), 'the paper named another sum'); await look('money-open');
	await reload(); check(JSON.stringify((await saved()).loan) === JSON.stringify(s.loan), 'a reload changed the loan'); await open('money');
	await press('[data-act=pay][data-n="100"]', 4, 200); // four quick taps pay once
	await sleep(700); check((await saved()).loan.owed === s.loan.owed - 100, 'a part was paid'); await look('money-part');

	// the story of chapter 2, with a reload in the middle of every beat
	const story = (id, more = {}) => ({ ...newStory2(), card: null, id, stage: 'active', ...more });
	await start(captain({ at: 'havana', trips: 14, story2: story('chairs', { sold: 30, stage: 'report' }), cargo: { clocks: { n: 1, paid: 50 } } }, true)); await look('port-story'); await press('.next'); await look('story-chairs');
	await press('[data-key=own]', 3); check(isCard(await place()), 'the card follows the report'); s = await saved(); check(s.story2.id === 'clock' && s.story2.chosen.chairs === 'own', 'the choice is kept'); await look('card-chairs'); const paid = s.coins;
	await reload(); check(isCard(await place()) && (await saved()).coins === paid, 'the card comes back, and nothing is paid twice'); await press('[data-do=on]');
	const beat = async (at, more) => start(captain({ at, trips: 16, ...more }, true));
	await beat('veracruz', { story2: story('clock', { chosen: { chairs: 'own' } }), cargo: { clocks: { n: 1, paid: 50 } } }); await press('.next'); await look('story-clock'); await press('[data-key=gift]'); await look('card-clock'); await press('[data-do=on]');
	await press('.next'); await look('story-offer'); await press('[data-act=take2]'); check((await saved()).story2.stage === 'active', 'Dona Branca is aboard');
	await beat('cartagena', { story2: story('passenger', { stage: 'report' }) }); await press('.next'); await look('story-passenger'); await press('[data-key=powder]'); await look('card-passenger'); await press('[data-do=on]');
	check(await page.eval(`document.querySelector('.tale')?.dataset.story`) === 'rook', 'Rook waits after the report'); await look('card-rook'); await press('[data-do=ask]'); await look('choice-rook'); await press('[data-do=later]'); check(await place() === 'port', 'the choice can wait');
	await reload(); check(await place() === 'port', 'and does not come by itself'); await open('governor'); await look('governor-rook'); await press('[data-act=card]'); await press('[data-do=ask]'); await press('[data-key=rook]'); s = await saved(); check(s.story2.chosen.wake === 'rook', 'Rook sails with us'); await look('chosen-rook'); await press('[data-do=on]');
	await beat('salvador', { story2: story('wake', { stage: 'report', chosen: { wake: 'rook' } }) }); await press('.next'); await look('story-wake'); await press('[data-act=report]', 3); await look('card-wake'); await press('[data-do=on]'); await look('card-bell'); await press('[data-do=ask]'); await look('choice-bell'); await press('[data-key=stay]'); await press('[data-do=on]');
	await beat('lisbon', { story2: story('moves', { stage: 'report', chosen: { chairs: 'own', clock: 'gift', passenger: 'powder', wake: 'rook', moves: 'stay' } }) }); await press('.next'); await look('story-moves'); await press('[data-act=report]', 3); await look('card-moves'); await press('[data-do=on]'); await look('end2'); await reload(); check(await page.eval(`document.querySelector('.tale')?.dataset.story`) === 'end', 'the end card comes back'); await press('[data-do=on]');
	check(await place() === 'tale' && await page.eval(`document.querySelector('.tale')?.dataset.story`) === 'start', 'the third chapter begins after the end of the second'); await look('card-start3'); await press('[data-do=on]');
	check(await place() === 'port', 'the voyage goes on after the end'); await open('governor'); await look('governor-after');
	if (!touch) { await page.key('Escape'); await sleep(550); check(await page.eval(`document.activeElement.dataset.id`) === 'governor', 'the focus returns to the sign'); await page.key('Enter'); await sleep(550); check(await page.eval(`document.activeElement.dataset.k`) === 'close', 'the keyboard opens the sheet'); }

	// what came of our jobs on arrival
	await start(captain({ at: 'seville', trips: 12, jobs: [job('p', { kind: 'passenger', who: 4 }), job('l', { who: 2 })] })); await press('.sail'); await sleep(300);
	await page.eval(`[...document.querySelectorAll('.chart .port button')].find(b => /Lisbon/.test(b.textContent)).click()`); await sleep(550); if (await place() === 'map') { await press('[data-do=sail]'); await sleep(900); await look('voyage-guest'); await page.eval(`${q('[data-do=fast]')}?.click()`); await page.until(`document.getElementById('game').dataset.screen === 'port' || document.getElementById('game').dataset.screen === 'meeting'`, 15000); }
	if (await place() === 'port') { check(/goose/.test(await words('#say')), `arrival says: ${await words('#say')}`); await look('port-arrived'); } else notes.push(`the voyage ended at ${await place()}`);

	notes.push(...page.problems); await page.close();
	console.log(`${notes.length ? 'FAIL' : 'PASS'} ${width}x${height} ${touch ? 'touch' : 'mouse'}: ${taken.size} views, ${Math.round((Date.now() - started) / 1000)} s`);
	for (const n of notes) console.log(`     ${n}`);
	if (notes.length) process.exitCode = 1;
}

const browser = watched(await launch());
try { for (const [w, h] of [[1280, 720], [360, 640], [740, 360], [568, 320], [320, 568], [768, 1024]]) if (!only || w === only) await visit(browser, w, h).catch(error => { console.log(`FAIL ${w}x${h}: ${error.message}`); process.exitCode = 1; }); }
finally { await browser.close(); server.closeAllConnections(); server.close(); }
