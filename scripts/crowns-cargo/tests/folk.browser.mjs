// Table Bay, Lin Shouyi, a tavern with another captain, and the hint about hooks in headless Chrome, at five sizes: layout, fixed buttons, and used like a player does.
// PARTS=hooks node scripts/crowns-cargo/tests/folk.browser.mjs [folder for pictures, or -] [width]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { FIXED } from './fixed.check.mjs';
import { openPage } from './tale.page.mjs';

const { captain } = await import('./tale.states.mjs'), saga = await import('../../../public/playable/crowns-cargo/sys/saga.js'), { newFolk } = await import('../../../public/playable/crowns-cargo/sys/folk.js'), { waterPlan } = await import('../../../public/playable/crowns-cargo/sys/actions.js'), { buyShip } = await import('../../../public/playable/crowns-cargo/sys/ship.js'), { castOff, meet } = await import('../../../public/playable/crowns-cargo/sys/voyage.js');
const OUT = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : null, only = Number(process.argv[3]);
if (OUT && !existsSync(OUT)) mkdirSync(OUT, { recursive: true });
const LAYOUT = readFileSync(new URL('./places.browser.mjs', import.meta.url), 'utf8').match(/const LAYOUT = `([\s\S]*?)`;/)[1].replaceAll('\\\\', '\\');
const story = (id, beat, more = {}) => ({ ...saga.newTale(id), card: null, id: beat, stage: 'active', ...more }), goods = { tobacco: { n: 12, paid: 400 }, cloth: { n: 1, paid: 30 }, clocks: { n: 9, paid: 500 } };
const make = (id, beat, more, folk = {}, chosen = {}) => { const s = captain(id, story(id, beat, { chosen }), { cargo: structuredClone(goods), ...more }); s.folk = { ...newFolk(), bay: { visits: 1, said: 0, told: false, shy: 0 }, ...folk }; return s; };
const selling = s => { while (waterPlan(s)?.rest) s.day++; return s; }, resting = s => { while (!waterPlan(s).rest) s.day++; return s; };
const BAY = { at: 'capetown' }, NAGA = { at: 'nagasaki' };
const quick = fleet => { const s = make('move', 'threads', { at: 'malacca' }, {}, { stone: 'read', paper: 'aboard' }); if (fleet) buyShip({ ...s, at: 'amsterdam' }, 'fluyt'); if (fleet && s.ships.length < 2) s.ships.push({ ...structuredClone(s.ships[0]), id: 's9', name: null }); if (!fleet) s.ships = s.ships.slice(-1); const v = castOff(s, 'macau'); meet(s, v); for (const e of s.sea.meeting.enemies) e.manner = 'grappler'; return s; };
const LEFT = { id: 'goa.1', kind: 'deliver', from: 'goa', to: 'capetown', good: 'clocks', n: 5, pay: 400, each: 80, usual: 70, until: 262, last: 270 };
const VIEWS = {
	'bay, she sells': [selling(make('hale', 'pilot', BAY)), 'governor'], 'bay, course': [selling(make('bellini', 'rooms', { ...BAY, course: 'goa' }, {}, { spring: 'white' })), 'governor'], 'bay, not today': [resting(make('hale', 'pilot', BAY)), 'governor'], 'bay, all aboard': [make('hale', 'pilot', { ...BAY, water: true }), 'governor'],
	...Object.fromEntries([['hale', 'pilot'], ['move', 'paper'], ['bellini', 'rooms'], ['dewit', 'contract']].map(([id, beat]) => [`bay, told ${id}`, [selling(make(id, beat, BAY, { today: 'told', bay: { visits: 4, said: 2, told: true, shy: 0 } }, id === 'move' ? { stone: 'read', paper: 'aboard' } : {})), 'governor']])),
	'bay, second': [selling(make('hale', 'pilot', BAY, { today: 'second', bay: { visits: 2, said: 1, told: false, shy: 0 } })), 'governor'], 'bay, empty': [make('bellini', 'rooms', BAY, { today: 'away' }, { spring: 'draw' }), 'governor'],
	'bay, empty with a job': [make('bellini', 'rooms', { ...BAY, jobs: [LEFT] }, { today: 'away' }, { spring: 'draw' }), 'governor'], 'bay, empty and poor': [make('bellini', 'rooms', { ...BAY, coins: 0, cargo: {} }, { today: 'away' }, { spring: 'draw' }), 'governor'],
	...Object.fromEntries(['capetown', 'goa', 'malacca', 'macau', 'nagasaki'].map(at => [`sign, ${at}`, [make('hale', 'account', { at }, { heard: true }), null]])),
	'lin, terms': [make('hale', 'account', NAGA, { lin: 1 }), null], 'lin, market': [make('hale', 'account', NAGA, { lin: 1, heard: true }), 'market'], 'lin, hair': [make('hale', 'account', NAGA, { lin: 2, heard: true }), 'market'], 'lin, sold': [make('hale', 'account', NAGA, { lin: 1, heard: true }), 'market', '[data-act=sell][data-good=clocks]'],
	'annika, market': [make('dewit', 'copper', NAGA), 'market'], 'junk, interpreter': [make('hale', 'account', NAGA, { lin: 1, heard: true }), 'governor'],
	...Object.fromEntries([['move', 'thomas'], ['hale', 'marco'], ['dewit', 'ines'], ['bellini', 'annika']].map(([id, who]) => [`table, ${id} ${who}`, [make(id, { move: 'fleet', hale: 'receipts', dewit: 'contract', bellini: 'coast' }[id], { at: 'havana' }, { table: who }), 'tavern']])),
	'quick, fleet': [quick(true), null], 'quick, alone': [quick(false), null],
};
const SHOW = 'window.view = async ([state, sheet, ...then]) => { const a = window.cc.app; a.last = {}; a.state = structuredClone(state); a.resume(); if (sheet) document.querySelector(`.sign[data-id=${sheet}]`).click(); for (const css of then) { const b = document.querySelector(css); if (!b) throw new Error(`nothing at ${css}`); await new Promise(d => setTimeout(d, 550)); b.click(); } for (let i = 0; i < 60 && [...document.images].some(p => !p.complete); i++) await new Promise(d => setTimeout(d, 25)); return 0; }; 0';

const home = await openPage(), browser = watched(await launch()); let bad = 0;
for (const [width, height] of [[1280, 720], [360, 640], [740, 360], [320, 568], [568, 320]].filter(x => !only || x[0] === only)) {
	const page = await browser.page({ width, height }), notes = [], check = (ok, text) => { if (!ok) notes.push(text); };
	await page.goto(`${home.url}?debug=1&seed=1`); if (!await page.until('window.cc && window.started', 20000)) throw new Error(`no game: ${page.problems}`);
	await page.eval(`document.head.insertAdjacentHTML('beforeend', '<style>* { animation: none !important; transition: none !important; }</style>'); window.cc.app.prefs.calm = true; ${SHOW}`);
	const words = css => page.eval(`document.querySelector(${JSON.stringify(css)})?.innerText ?? ''`), press = async css => { await page.until(`!document.getElementById('game').dataset.quiet`, 3000); const ok = await page.eval(`(() => { const b = document.querySelector(${JSON.stringify(css)}); if (!b || b.disabled) return false; b.click(); return true; })()`); if (!ok) notes.push(`cannot press ${css}`); await sleep(100); }, state = () => page.eval('structuredClone(window.cc.app.state)');
	for (const [name, x] of Object.entries(VIEWS)) {
		await page.eval(`window.view(${JSON.stringify(x)})`).catch(e => notes.push(`${name}: ${e.message.slice(0, 200)}`)); await sleep(120);
		for (const n of [...await page.eval(LAYOUT), ...await page.eval(FIXED)]) notes.push(`${name}: ${n}`);
		if (await page.eval(`[...document.querySelectorAll('.meet')].some(e => e.scrollHeight > e.clientHeight + 2)`)) notes.push(`${name}: the meeting has to be scrolled`);
		if (OUT) writeFileSync(path.join(OUT, `${width}-${name.replaceAll(/\W+/g, '-')}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
	}
	// used
	await page.eval(`window.view(${JSON.stringify(VIEWS['bay, empty with a job'])})`); { const had = (await state()).coins; await press('[data-act=hand]'); const now = await state(); check(now.coins === had + LEFT.pay && !now.jobs.length && now.cargo.clocks.n === 4 && /under a stone/.test(await words('.sheet')), 'goods for a job can be left at an empty beach'); check(!await page.eval(`!!document.querySelector('.sheet [data-act=hand], .sheet [data-act=see], .sheet [data-act=water]')`), 'and there is no board'); }
	await page.eval(`window.view(${JSON.stringify(VIEWS['bay, empty and poor'])})`); await press('[data-act=work]'); check((await state()).coins > 0, 'and there is work');
	await page.eval(`window.view(${JSON.stringify(VIEWS['bay, she sells'])})`); await press('[data-act=name]'); check(/More than that/.test(await words('.sheet')), 'her name has no price'); await press('[data-act=back]'); check((await state()).folk.bay.said === 1 && /They all say it/.test(await words('.sheet')), 'we said that we come back'); check(!await page.eval(`!!document.querySelector('[data-act=back]')`), 'one says it once');
	await press('[data-act=water][data-id=tobacco]'); let s = await state(); check(s.water && s.cargo.tobacco?.n < 12 && /keep for one voyage/.test(await words('.sheet')), 'meat and water aboard'); check(!await page.eval(`!!document.querySelector('[data-act=water]')`), 'only once');
	await page.eval(`window.view(${JSON.stringify(VIEWS['lin, terms'])})`); check(await page.eval(`document.getElementById('game').dataset.screen`) === 'lin', 'his terms come first'); await page.until(`!document.getElementById('game').dataset.quiet`, 3000); await press('.page > [data-do=on]'); check((await state()).folk.heard && await page.eval(`document.getElementById('game').dataset.screen`) === 'port', 'then the port');
	await page.eval(`window.view(${JSON.stringify(VIEWS['lin, market'])})`); check(/1 coin in 20/.test(await words('.lin')), 'his share stands in the market'); const before = (await state()).coins; await press('[data-act=sell][data-good=clocks]'); s = await state(); check(/Lin Shouyi has kept \d+/.test(await words('footer')) && s.coins > before, 'and what he kept');
	await page.eval(`window.view(${JSON.stringify(VIEWS['annika, market'])})`); check(await words('.lin') === '', 'Annika needs nobody');
	await page.eval(`window.view(${JSON.stringify(VIEWS['table, hale marco'])})`); check((await state()).folk.met.includes('marco') && /upside down/.test(await words('.beside')), 'Marco sits at the next table');
	await page.eval(`window.view(${JSON.stringify(VIEWS['quick, fleet'])})`); check(/another ship to the front/.test(await words('.meet')), 'hooks, with a fleet'); await page.eval(`window.view(${JSON.stringify(VIEWS['quick, alone'])})`); check(/keep Chain ready/.test(await words('.meet')), 'hooks, alone');
	notes.push(...page.problems); bad += notes.length; await page.close();
	console.log(`${width}x${height}: ${notes.length ? `${notes.length} problems\n  ${[...new Set(notes)].join('\n  ')}` : 'PASS'}`);
}
browser.close(); home.close(); process.exit(bad ? 1 : 0);
