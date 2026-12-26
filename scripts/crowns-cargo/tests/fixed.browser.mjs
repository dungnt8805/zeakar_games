// Every sheet and every card of step 3: do the fixed buttons (Close, the footer, the button of a card) take a press at every scroll position of the list beside them?
// node scripts/crowns-cargo/tests/fixed.browser.mjs [folder of another copy of the game, to compare]
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { FIXED } from './fixed.check.mjs';

const GAME = path.resolve(process.argv[2] ?? fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url))), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
const server = createServer((request, response) => {
	const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
	if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
	response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
/** The screen with a card of the story: story2 before the switch, tale after it. */
const CARD = String(globalThis.serveSwitched?.(path.join(GAME, 'main.js')) ?? readFileSync(path.join(GAME, 'main.js'))).includes('./screens/story2.js') ? 'story2' : 'tale';
/** In the page: a captain in chapter 2, a sheet, and presses inside it. */
const HELP = `window.view = (more, sheet, ...then) => { const a = window.cc.app; a.last = {}; a.begin(5); Object.assign(a.state, { intro: true, coins: 4000, trips: 12, day: 100, met: true, fought: true, endSeen: true, ended: { day: 90, coins: 900, won: 2, trips: 9, profit: 5 }, quest: { id: 'done', stage: 'done', sold: 12, tries: 0, alone: false, stopped: true }, licence: true, story2: { ...window.fresh, card: null } }, more);
	a.state = window.load(JSON.stringify(a.state)); if (!a.state) throw new Error('no state'); a.go(sheet === 'card' ? '${CARD}' : 'port'); if (sheet !== 'card') document.querySelector('.sign[data-id=' + sheet + '], [data-do=open][data-id=' + sheet + ']').click(); for (const css of then) { const b = document.querySelector(css); if (!b) throw new Error('nothing at ' + css); b.click(); } return 0; };`;
const story = (id, more = {}) => ({ id, stage: 'active', sold: 0, tries: 0, alone: false, met: false, shown: false, chosen: {}, card: null, ...more }), goods = { wine: { n: 9, paid: 90 }, salt: { n: 9, paid: 90 }, oil: { n: 9, paid: 90 }, cloth: { n: 9, paid: 90 }, glass: { n: 3, paid: 90 } };
const job = (id, kind, more) => ({ id, kind, from: 'seville', to: 'lisbon', good: null, n: 0, pay: 200, last: 200, until: 130, who: 1, ...more }), jobs = [job('a', 'passenger', { who: 4 }), job('b', 'letter', { to: 'london' }), job('c', 'deliver', { good: 'wine', n: 12, each: 20, usual: 15 })];
const VIEWS = {
	tavern: [{ at: 'lisbon' }, 'tavern'], 'tavern after a round': [{ at: 'lisbon' }, 'tavern', '[data-act=round]'], 'tavern, crew hired': [{ at: 'lisbon' }, 'tavern', '[data-act=hire]'],
	'warehouse, no key': [{ at: 'lisbon' }, 'warehouse'], warehouse: [{ at: 'lisbon', cargo: goods, stores: { lisbon: { size: 2, goods }, london: { size: 1, goods: { cloth: { n: 3, paid: 90 } } } } }, 'warehouse'],
	money: [{ at: 'lisbon' }, 'money'], 'money, a loan': [{ at: 'lisbon', loan: { sum: 500, fee: 50, raise: 40, day: 90, due: 130, owed: 550, late: false } }, 'money'],
	governor: [{ at: 'seville', licence: false }, 'governor'], 'governor, jobs taken': [{ at: 'seville', jobs }, 'governor'], 'one job': [{ at: 'seville' }, 'governor', '.offer'], 'one job, taken': [{ at: 'seville', jobs }, 'governor', '.offer[data-id=a]'],
	'story, report': [{ at: 'havana', story2: story('chairs', { stage: 'report', sold: 12 }) }, 'governor'], 'story, offer': [{ at: 'veracruz', story2: { ...story('passenger'), stage: 'offer' } }, 'governor'], 'story, caller': [{ at: 'cartagena', story2: story('wake', { stage: 'choose' }) }, 'governor'],
	...Object.fromEntries(['start', 'chairs', 'clock', 'passenger', 'wake', 'moves', 'end'].map((card, i, all) => [`card ${card}`, [{ at: 'havana', story2: story(['chairs', 'clock', 'passenger', 'wake', 'moves', 'done', 'done'][i], { card, stage: i > 4 ? 'done' : 'active' }) }, 'card']])),
	'card, a choice': [{ at: 'cartagena', story2: story('wake', { stage: 'choose' }) }, 'card', '[data-do=ask]'], market: [{ at: 'lisbon', cargo: goods }, 'market'], shipyard: [{ at: 'london' }, 'shipyard'], ledger: [{ at: 'lisbon' }, 'ledger'],
};
const browser = watched(await launch()); let failed = 0;
try {
	for (const [width, height] of [[1280, 720], [360, 640], [740, 360], [320, 568], [568, 320], [701, 414], [844, 390]]) {
		const page = await browser.page({ width, height }), bad = [];
		await page.goto(`http://127.0.0.1:${server.address().port}/?debug=1&seed=5`); if (!await page.until('window.started && window.cc', 20000)) throw new Error(`no game: ${page.problems}`);
		await page.eval(`(async () => { window.load = (await import('/sys/game.js')).load; window.fresh = ${JSON.stringify(story('chairs'))}; ${HELP} document.head.insertAdjacentHTML('beforeend', '<style>* { animation: none !important; transition: none !important; }</style>'); return 0; })()`);
		for (const [name, args] of Object.entries(VIEWS)) { await page.eval(`window.view(...${JSON.stringify(args)})`).catch(error => bad.push(`${name}: ${error.message.split('\n')[0]}`)); await sleep(60); bad.push(...(await page.eval(FIXED)).map(x => `${name}: ${x}`)); }
		bad.push(...page.problems); await page.close(); failed += bad.length;
		console.log(`${bad.length ? 'FAIL' : 'PASS'} ${width}x${height}: ${Object.keys(VIEWS).length} views`); for (const x of bad) console.log(`     ${x}`);
	}
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
if (failed) process.exitCode = 1;
