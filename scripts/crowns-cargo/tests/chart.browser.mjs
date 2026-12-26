// The sea chart from every port, for every captain: nothing throws, every port can be reached by its name on the chart and in the list, nothing stands outside or under something else.
// node scripts/crowns-cargo/tests/chart.browser.mjs [folder for pictures, or -] [one width]
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { CAPTAIN_IDS } from '../../../public/playable/crowns-cargo/data/captains.js';
import { PORT_IDS, PORTS_BY } from '../../../public/playable/crowns-cargo/data/world.js';
import { newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { note } from '../../../public/playable/crowns-cargo/sys/market.js';
import { openAsia } from '../../../public/playable/crowns-cargo/sys/actions.js';
import { reach } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { newShip } from '../../../public/playable/crowns-cargo/sys/ship.js';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), OUT = process.argv[2] === '-' ? null : process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const server = createServer((q, r) => { const f = path.join(GAME, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!f.startsWith(GAME) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(done => server.listen(0, '127.0.0.1', done));

/** world = how much of the world is open: 1 = three ports, 2 = Europe, 3 = with America, 4 = with Asia. */
function at(captain, port, world) {
	const s = newGame(9, captain); Object.assign(s, { intro: true, endSeen: true, day: 143, coins: 5000, trips: 20, met: true, fought: true, cargo: { clocks: { n: 5, paid: 500 } } });
	if (world > 1) Object.assign(s, { quest: { ...s.quest, id: 'done', stage: 'done' }, ended: { day: 1, coins: 1, won: 1, trips: 1, profit: 1 } });
	if (world > 2) { s.licence = true; s.ships.push(newShip('s2', 'fluyt')); }
	if (world > 3) openAsia(s, PORTS_BY[4]);
	s.at = port; note(s, port);
	return s;
}
const FIRST = { ines: ['lisbon', 'seville', 'london'], thomas: ['london', 'amsterdam', 'lisbon'], annika: ['amsterdam', 'london', 'lisbon'], marco: ['venice', 'seville', 'lisbon'] };
const EUROPE = ['lisbon', 'seville', 'london', 'amsterdam', 'venice'], ATLANTIC = [...EUROPE, 'havana', 'veracruz', 'cartagena', 'salvador'];
const allCases = CAPTAIN_IDS.flatMap(c => [...FIRST[c].map(p => [c, p, 1]), ...PORT_IDS.map(p => [c, p, 4]), ...(c === 'ines' ? [...EUROPE.map(p => [c, p, 2]), ...ATLANTIC.map(p => [c, p, 3])] : [])]);

const browser = watched(await launch());
let failed = 0;
try {
	for (const [width, height] of [[1280, 720], [740, 360], [360, 640], [568, 320], [320, 568], [844, 482]].filter(([w]) => !Number(process.argv[3]) || w === Number(process.argv[3]))) {
		const page = await browser.page({ width, height }), bad = new Set();
		await page.goto(`http://127.0.0.1:${server.address().port}/?debug=1&seed=9`); await page.until('!!window.cc', 9000);
		await page.eval(`import('./sys/game.js').then(m => { window.load = m.load; const c = document.createElement('style'); c.textContent = '* { animation: none !important; transition: none !important }'; document.head.append(c); return 0; })`);
		const cases = [1280, 740, 360].includes(width) ? allCases : allCases.filter(([c, , w]) => (c === 'ines' && w > 2) || (c === 'marco' && (w === 1 || w === 4)));
		const wait = () => page.until(`!document.getElementById('game').dataset.quiet`, 3000);
		for (const [captain, port, world] of cases) {
			const name = `${captain} in ${port}, world ${world}`, s = at(captain, port, world), must = (ok, what) => { if (!ok) bad.add(`${name}: ${what}`); };
			const threw = await page.eval(`(() => { try { const a = window.cc.app; a.last = {}; a.state = window.load(${JSON.stringify(store(s))}); a.go('map'); return ''; } catch (e) { return String(e); } })()`);
			if (threw) { must(false, threw); continue; }
			const to = reach(s), look = await page.eval(`(() => { const r = e => e.getBoundingClientRect(), card = r(document.querySelector('.voyage')), bar = r(document.querySelector('.bar')), out = [];
				if (card.top < bar.bottom - 1 || card.bottom > innerHeight + 1 || card.right > innerWidth + 1 || card.left < -1) out.push('the list stands outside');
				for (const b of document.querySelectorAll('.voyage .go button')) { const x = r(b); if (x.top < card.top || x.bottom > card.bottom || x.left < card.left || x.right > card.right || x.bottom > innerHeight || x.height < 43.5) out.push('the button "' + b.textContent.trim() + '" stands outside the panel'); }
				if (r(document.querySelector('.voyage .offers button')).bottom > r(document.querySelector('.voyage .go')).top) out.push('no port of the list in view');
				const all = [...document.querySelectorAll('.offers [data-do=pick]')].map(b => b.dataset.id); return { out, all }; })()`);
			look.out.forEach(x => must(false, x));
			must(to.every(p => look.all.includes(p)), `not in the list: ${to.filter(p => !look.all.includes(p))}`);
			if (OUT && captain === 'ines') writeFileSync(path.join(OUT, `chart-${width}-${world}-${port}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
			for (const p of to) for (const way of ['list', 'chart']) {
				if (way === 'chart' && captain !== 'ines' && world > 1) continue; // the same chart as hers
				await page.eval(`window.cc.app.go('map')`); if (captain === 'ines' && way === 'chart') await wait();
				const css = way === 'list' ? `.offers [data-id=${p}]` : `.chart [data-port=${p}] button`;
				// A finger moves the chart until the name lies free, then taps it.
				const spot = await page.eval(`(() => { const e = document.querySelector('${css}'), view = document.querySelector('.view.map'); if (!e) return 'missing';
					if ('${way}' === 'list') e.scrollIntoView({ block: 'nearest' });
					const mid = () => { const r = (e.querySelector('.tag') ?? e).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r]; }, free = ([x, y, r]) => r.left >= -1 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight && e.contains(document.elementFromPoint(x, y));
					if (free(mid())) return mid().slice(0, 2);
					if ('${way}' === 'list') return 'covered';
					const v = view.getBoundingClientRect(), move = (type, x, y) => (type === 'pointerdown' ? view : window).dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true }));
					for (const [fx, fy] of [[.5, .4], [.3, .3], [.3, .6], [.7, .3], [.2, .2], [.8, .8], [.15, .8]]) { const [x, y] = mid(), tx = v.x + v.width * fx, ty = v.y + v.height * fy; move('pointerdown', x, y); move('pointermove', tx, ty); move('pointerup', tx, ty); if (free(mid())) { move('pointerdown', 5, 5); move('pointerup', 5, 5); return mid().slice(0, 2); } }
					return 'cannot be brought into the free part'; })()`);
				if (typeof spot === 'string') { must(false, `${p} by ${way}: ${spot}`); continue; }
				if (captain !== 'ines' || way === 'list') await page.eval(`document.elementFromPoint(${spot}).click()`); // real taps for one captain are enough
				else for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: spot[0], y: spot[1], button: 'left', clickCount: 1 });
				const got = await page.eval(`(() => { const c = document.querySelector('.voyage'), b = c.querySelector('[data-do=sail]')?.getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect().bottom, r = c.getBoundingClientRect(); return { pick: c.dataset.pick, sail: [...c.querySelectorAll('.go button')].every(e => { const x = e.getBoundingClientRect(); return x.top >= r.top && x.bottom <= r.bottom && x.bottom <= innerHeight; }) && !!b && b.top >= bar, card: r.top >= bar - 1 && r.bottom <= innerHeight + 1, line: document.querySelector('.r2').getAttribute('d').length > 9 }; })()`);
				const outside = await page.eval(`(() => { const r = document.querySelector('.voyage').getBoundingClientRect(); return [...document.querySelectorAll('.voyage .go button')].filter(b => { const x = b.getBoundingClientRect(); return x.left < r.left || x.right > r.right || x.bottom > r.bottom + 1 || x.bottom > innerHeight || b.scrollWidth > b.clientWidth + 1; }).map(b => b.textContent).join(); })()`);
				must(!outside, `${p}: outside or cut off: ${outside}`); must((captain === 'marco') === await page.eval(`!!document.querySelector('.voyage [data-do=wait]')`), `${p}: waiting is for Marco only`);
				must(got.pick === p, `${p} by ${way}: chose ${got.pick || 'nothing'}`); must(got.sail, `${p} by ${way}: no button to sail in view`); must(got.card, `${p}: the card stands outside`); must(got.line, `${p}: no route`);
				if (OUT && way === 'chart' && world === 4 && ['capetown', 'nagasaki'].includes(port)) writeFileSync(path.join(OUT, `route-${width}-${port}-${p}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
			}
		}
		// Marco lets a day go by: one day, the wages, the same port still chosen.
		{
			const s = at('marco', 'venice', 2), [day, coins] = [s.day, s.coins];
			await page.eval(`(() => { const a = window.cc.app; a.last = {}; a.state = window.load(${JSON.stringify(store(s))}); a.go('map', { to: 'lisbon' }); document.querySelector('.voyage [data-do=wait]').click(); return 0; })()`);
			const now = await page.eval(`({ day: window.cc.state.day, coins: window.cc.state.coins, pick: document.querySelector('.voyage').dataset.pick, why: document.querySelector('.voyage .why').textContent })`);
			if (now.day !== day + 1 || now.coins >= coins || now.pick !== 'lisbon' || !/quiet today|Out there today/.test(now.why)) bad.add(`waiting a day: ${JSON.stringify(now)}`);
			if (OUT) writeFileSync(path.join(OUT, `wait-${width}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
		}
		// One voyage on the chart at sea, through Asia.
		for (const [from, to] of [['capetown', 'goa'], ['macau', 'nagasaki']]) {
			await page.eval(`(() => { const a = window.cc.app; a.last = {}; a.state = window.load(${JSON.stringify(store(at('ines', from, 4)))}); a.sail('${to}'); return 0; })()`); await sleep(500);
			const seen = await page.eval(`(() => [...document.querySelectorAll('.atsea .here .tag, .atsea [data-port=${to}] .tag')].every(e => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight; }))()`);
			if (!seen) bad.add(`at sea ${from} to ${to}: a name stands outside`);
			if (OUT) writeFileSync(path.join(OUT, `sea-${width}-${to}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
		}
		for (const p of page.problems) bad.add(p);
		console.log(`${bad.size ? 'FAIL' : 'PASS'} ${width}x${height}, ${cases.length} charts`); for (const b of [...bad].slice(0, 25)) console.log(`   ${b}`);
		failed += bad.size; await page.close?.();
	}
} finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
