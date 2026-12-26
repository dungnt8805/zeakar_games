// The story screens of all captains in headless Chrome: every prepared state of tale.states.mjs is shown and its layout is checked; then the parts that are new are used with real mouse, touch and keys.
// node scripts/crowns-cargo/tests/tale.browser.mjs [folder for pictures, or -] [width: 1280 | 360 | 740 | 320 | 568] [states: a part of their names, or "use" for the second half only; with a part of names, only the first half]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { FIXED } from './fixed.check.mjs';
import { openPage } from './tale.page.mjs';

const { captain } = await import('./tale.states.mjs'), saga = await import('../../../public/playable/crowns-cargo/sys/saga.js'), { load } = await import('../../../public/playable/crowns-cargo/sys/game.js');
const OUT = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : null, only = Number(process.argv[3]), part = process.argv[4] ?? '', KEY = 'milaan.crownsCargo.save';
if (OUT && !existsSync(OUT)) mkdirSync(OUT, { recursive: true });
const LAYOUT = readFileSync(new URL('./places.browser.mjs', import.meta.url), 'utf8').match(/const LAYOUT = `([\s\S]*?)`;/)[1].replaceAll('\\\\', '\\');
/** Contrast of all words on plain ground is checked by eye; here: nothing may lie over a word of the chart, and every button of the view answers. */
const MORE = `(() => { const bad = [], spots = [...document.querySelectorAll('.last-chart i')].map(e => e.getBoundingClientRect()); spots.forEach((a, i) => spots.forEach((b, j) => { if (j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) bad.push('white places ' + (i + 1) + ' and ' + (j + 1) + ' touch'); }));
	if (document.querySelectorAll('.btn.red.big').length > 1) bad.push('two main buttons'); for (const e of document.querySelectorAll('.meet')) if (e.scrollHeight > e.clientHeight + 2) bad.push('the meeting has to be scrolled: ' + (e.scrollHeight - e.clientHeight) + ' px'); const p = document.querySelector('.captain'); if (p && !p.alt) bad.push('no description'); return bad; })()`;

async function visit(browser, home, width, height) {
	const notes = [], touch = width < 1000, started = Date.now(), check = (ok, text) => { if (!ok) notes.push(text); }; let views = 0;
	const shoot = async (page, name) => { if (OUT) writeFileSync(path.join(OUT, `${width}-${name}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
	const look = async (page, name) => { await sleep(120); views++; for (const n of [...await page.eval(LAYOUT), ...await page.eval(MORE), ...await page.eval(FIXED)]) notes.push(`${name}: ${n}`); await shoot(page, name); };

	if (part !== 'use') {
		const page = await browser.page({ width, height });
		await page.goto(`${home.url}?debug=1&seed=1`); if (!await page.until('window.cc && window.show && window.started', 20000)) throw new Error(`no game: ${page.problems}`);
		await page.eval(`document.head.insertAdjacentHTML('beforeend', '<style>* { animation: none !important; transition: none !important; }</style>'); window.cc.app.prefs.calm = true; 0`);
		for (const x of home.list.filter(x => x.name.includes(part))) {
			const before = page.problems.length;
			await page.eval(`window.show(${JSON.stringify(x)}).then(async () => { for (let i = 0; i < 60 && [...document.images].some(p => !p.complete); i++) await new Promise(done => setTimeout(done, 25)); return 0; })`).catch(error => notes.push(`${x.name}: ${error.message.slice(0, 200)}`));
			await look(page, x.name);
			if (page.problems.length > before) notes.push(`${x.name}: ${page.problems.slice(before).join(' ')}`);
		}
		await page.close();
	}

	if (part && part !== 'use') { console.log(`${notes.length ? 'FAIL' : 'PASS'} ${width}x${height} ${part}: ${views} views`); for (const n of notes) console.log(`     ${n}`); if (notes.length) process.exitCode = 1; return; }

	// ---- used like a player does
	let page = null, who = 'ines'; const q = css => `document.querySelector(${JSON.stringify(css)})`;
	const enter = async () => { if (!await page.until(q('[data-do=go]'), 20000)) throw new Error('no title'); await press('[data-do=go]'); await page.until(`document.getElementById('game').dataset.screen !== 'title'`, 20000); await sleep(150); };
	const start = async state => { if (page) { notes.push(...page.problems); await page.close(); } page = await browser.page({ width, height, before: `if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('${KEY}.${who = state.captain ?? 'ines'}', ${JSON.stringify(JSON.stringify(state))}); localStorage.setItem('milaan.crownsCargo.captain', '${who}'); }` }); if (touch) await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: true }); await page.goto(home.url); await enter(); };
	const reload = async () => { await page.goto(home.url); await enter(); }, saved = async () => load(await page.eval(`localStorage.getItem('${KEY}.${who}')`)), place = () => page.eval(`document.getElementById('game').dataset.screen`), words = css => page.eval(`${q(css)}?.innerText ?? ''`);
	const press = async (css, times = 1) => {
		await page.until(`!document.getElementById('game').dataset.quiet`, 3000);
		const at = await page.eval(`(() => { const e = ${q(css)}; if (!e || e.disabled) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y); return e.contains(hit) ? [x, y] : hit?.className ?? 'nothing'; })()`);
		if (!Array.isArray(at)) throw new Error(`cannot press ${css} on ${await place()}: ${at === null ? 'missing or off' : `covered by ${at}`}`);
		for (let i = 0; i < times; i++) {
			if (touch) { await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] }); await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
			else for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
			await sleep(60);
		}
		await sleep(80);
	};
	const pick = name => home.list.find(x => x.name === name).state;

	// Thomas: the debt is read before it is taken on, can be left, and is taken once
	await start(pick('hale-court-debt-widows-600')); await press('.next'); let s = await saved(); const purse = s.coins;
	await press('[data-act=debt]'); let paper = await words('.contract');
	check(/1,500/.test(paper) && /600/.test(paper) && /900/.test(paper) && /none/i.test(paper) && /London/.test(paper) && /as many parts/.test(paper), `the paper says: ${paper}`); check((await saved()).saga.story.id === 'court', 'reading is not signing'); await look(page, 'use-debt');
	await press('[data-act=undebt]'); check(await page.eval(`!!${q('[data-key=silent]')}`), 'one can go back to the three ways'); await press('[data-act=debt]'); await press('[data-act=report]', 3);
	s = await saved(); check(s.saga.story.id === 'widows' && s.saga.story.chosen.court === 'widows' && s.coins === purse, `signed: ${s.saga.story.id}, ${s.coins} coins`); check(await place() === 'tale', 'the card follows'); await look(page, 'use-signed');
	await reload(); check(await place() === 'tale' && (await saved()).coins === purse, 'the card comes back after a reload'); await press('[data-do=on]');
	// and pays in parts
	await press('.sign[data-id=governor]'); await look(page, 'use-pay'); await press('[data-n="200"]', 3); s = await saved(); check(s.coins === purse - 200 && s.saga.story.sold === 200, `three quick taps paid ${purse - s.coins}`); check(/1,300/.test(await words('.contract')), 'the rest stands on the paper'); await look(page, 'use-paid');
	await reload(); s = await saved(); check(s.coins === purse - 200 && s.saga.story.sold === 200, 'a reload keeps the part'); await press('.sign[data-id=governor]'); await press('.pays2 .red'); s = await saved(); check(s.coins === 0 && s.saga.story.sold === 600, `the whole purse: ${s.coins} left, ${s.saga.story.sold} paid`); await look(page, 'use-empty');
	check(await page.eval(`!${q('.pays2 .btn')}`), 'an empty purse has nothing to press'); await press('[data-act=main]'); await look(page, 'use-room-pay'); check(/900/.test(await words('.caller')), `the caller says: ${await words('.caller')}`); await press('.caller'); await press('[data-k=close]');
	await start({ ...pick('hale-widows-pay-whole'), coins: 1700 }); await press('.next'); await press('.pays2 .red', 3); s = await saved(); check(s.coins === 200 && s.saga.story.stage === 'report', `paid whole: ${s.coins}`); await look(page, 'use-paid-all'); await press('[data-act=report]', 3); s = await saved(); check(s.coins === 200 && s.saga.story.id === 'done', 'the books are closed'); await press('[data-do=on]');
	check(await page.eval(`${q('.tale')}?.dataset.story`) === 'end', 'the last page follows'); const names = await words('.page'); check(/Toby/.test(names) && /Pike/.test(names), 'the names'); await press('[data-do=on]'); check(await place() === 'port' && !(await saved()).saga.story.card, 'and the voyage goes on');

	// Marco: a fight spoils a drawing, the list and the pay say so
	const e = home.list.find(x => x.name === 'bellini-pass-report').state; await start(e); await press('.next'); const list = await words('.sheets'); check(/600 coins, less 2 x 60/.test(list) && /480/.test(list), `the list says: ${list}`); const c = e.coins; await press('[data-key=note]', 3); s = await saved(); check(s.coins === c + 480, `paid ${s.coins - c}`); check(await place() === 'tale', 'the card of the island');
	const west = captain('bellini', { ...saga.newTale('bellini'), card: null, id: 'coast', stage: 'active', list: [], sheets: {} }, { at: 'havana', trips: 21 }), sail = (from, fought) => { const x = structuredClone(west); x.at = 'veracruz'; const n = saga.storyArrived(x, { from, fought }); return [n, x]; };
	const [n, hurt] = sail('havana', true); check(n === 1 && hurt.saga.story.sheets.veracruz === 1, 'a fight spoils the drawing'); check(sail('havana', false)[0] === 0, 'a quiet voyage does not');
	await start(hurt); await press('[data-do=open][data-id=governor]'); check(/spoiled/.test(await words('.sheets')), 'the list in the room'); await look(page, 'use-sheets');

	// Quick: the way without a battle takes what it says
	const meet = pick('move-threads-meet-again'); await start(meet); check(await place() === 'meeting', `at sea: ${await place()}`); check(/220 coins today/.test(await words('.options')), `half of 440: ${await words('.options')}`); await press('[data-do=toll]', 3); s = await saved(); check(s.coins === meet.coins - 220 && s.saga.story.shown && s.saga.story.stage === 'report', `the toll: ${meet.coins - s.coins}`); await reload(); check((await saved()).coins === s.coins, 'the toll is paid once'); await page.until(`document.getElementById('game').dataset.screen === 'port'`, 2000);
	await start(pick('move-threads-meet')); await press('[data-do=turn]', 3); s = await saved(); check(s.saga.story.met && s.saga.story.stage === 'active' && !s.saga.story.shown, 'we turned back');
	await start(pick('hale-account-lost')); check(/We go again/.test(await words('.meet')), 'what Thomas writes after a lost battle'); await press('[data-do=on]'); s = await saved(); check(s.at === 'malacca' && s.saga.story.tries === 1, `after a lost battle: ${s.at}`);

	// a passenger is accepted from the board, once, and nothing else with it
	const quiet = pick('bellini-coast-task'); await start(quiet); await press('[data-do=open][data-id=governor]'); const quick = await page.eval(`${q('.quick')}?.dataset.id ?? ''`), before = quiet.jobs.length; check(quick, 'a harmless job can be accepted from the board');
	check(/What could stop it/.test(await words('.work')) && /drops by/.test(await words('.work')), 'the board says what could stop it and what it costs'); check(await page.eval(`[...document.querySelectorAll('.quick')].every(b => !/^(Wanted|Goods)/.test(b.closest('li').innerText.trim()))`), 'only letters and passengers');
	await press('.quick', 3); s = await saved(); check(s.jobs.length === before + 1 && s.jobs.at(-1).id === quick, `accepted from the board: ${s.jobs.length - before} jobs`); await look(page, 'use-quick'); await reload(); check((await saved()).jobs.length === before + 1, 'and still ours after a reload');

	// with the keyboard alone: read the debt, go back, read it again
	if (!touch) {
		await start(pick('hale-court-debt-widows-2500')); await press('.next'); const focus = key => page.eval(`(() => { const e = ${q(key)}; e.focus(); return document.activeElement === e; })()`), on = () => page.eval(`document.activeElement.dataset.act ?? document.activeElement.dataset.do ?? document.activeElement.tagName`);
		check(await focus('[data-act=debt]'), 'the choice takes the focus'); await sleep(550); await page.key('Enter'); await sleep(550); check(/enough|keep 1,000/.test(await words('.contract')), `with a full purse: ${await words('.contract')}`); check(await on() !== 'BODY' && await on() !== 'report', `the focus after the paper opens: ${await on()}`);
		await page.key('Escape'); await sleep(550); check((await saved()).saga.story.id === 'court', 'Escape signs nothing');
	}
	notes.push(...page.problems); await page.close();
	console.log(`${notes.length ? 'FAIL' : 'PASS'} ${width}x${height} ${touch ? 'touch' : 'mouse'}: ${views} views, ${Math.round((Date.now() - started) / 1000)} s`);
	for (const n of notes) console.log(`     ${n}`);
	if (notes.length) process.exitCode = 1;
}
const home = await openPage(), browser = watched(await launch());
try { for (const [w, h] of [[1280, 720], [360, 640], [740, 360], [320, 568], [568, 320]]) if (!only || only === w) await visit(browser, home, w, h).catch(error => { console.log(`FAIL ${w}x${h}: ${error.stack}`); process.exitCode = 1; }); }
finally { await browser.close(); home.close(); }
