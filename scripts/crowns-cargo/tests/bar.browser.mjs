// The bar at the top on every screen size: with the longest figures nothing is cut off, and there is room left for longer words of other languages.
// node scripts/crowns-cargo/tests/bar.browser.mjs [folder for pictures]
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), OUT = process.argv[2], TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const DAY = 870; // 30 September 1652, a long date
const SPARE = 8; // pixels that must be free between the figures together
if (OUT) mkdirSync(OUT, { recursive: true });
const server = createServer((request, response) => {
	const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
	if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
	response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = watched(await launch());
let failed = 0;
try {
	for (const [width, height] of [[320, 568], [360, 640], [568, 320], [740, 360], [844, 390], [768, 1024], [1280, 720]]) {
		const page = await browser.page({ width, height }), bad = []; let least = Infinity;
		await page.goto(`http://127.0.0.1:${server.address().port}/?debug=1&seed=9`); await page.until('!!window.cc', 9000);
		for (const screen of ['port', 'map']) {
			await page.eval(`(async () => { const a = window.cc.app, { newGame, load, store } = await import('./sys/game.js'), { newShip } = await import('./sys/ship.js'), s = newGame(9);
				Object.assign(s, { intro: true, coins: 1234567, day: ${DAY}, quest: { ...s.quest, id: 'done', stage: 'done' }, ended: { day: 1, coins: 1, won: 1, trips: 1, profit: 1 }, endSeen: true, trips: 20 });
				s.ships = [1, 2, 3, 4].map(i => Object.assign(newShip('s' + i, 'galleon'), {})); a.last = {}; a.state = load(store(s)); if (a.state.story2) a.state.story2.card = null; a.go('${screen}'); return 0; })()`);
			await sleep(700);
			await page.eval(`document.querySelectorAll('[data-stat=hold]').forEach(e => { e.textContent = '720 / 720'; })`);
			const seen = await page.eval(`(() => {
				const bar = document.querySelector('.bar'), box = bar.getBoundingClientRect(), shown = e => e.getClientRects().length > 0, r = e => { const x = document.createRange(); x.selectNodeContents(e); return x.getBoundingClientRect(); };
				const items = [bar.querySelector('.back'), ...[bar.querySelector('h1')].filter(shown), ...[...bar.querySelectorAll('.stat')].filter(shown)].map(e => ({ text: e.innerText.trim().replace(/\\s+/g, ' '), a: r(e).left, b: r(e).right, own: e.tagName === 'H1' && e.scrollWidth > e.clientWidth }));
				const edge = box.right - parseFloat(getComputedStyle(bar).paddingRight), used = items.reduce((n, x) => n + x.b - x.a, 0);
				return { texts: items.map(x => x.text).join(' | '), cut: items.filter(x => x.b > edge + 0.5 || x.a < box.left - 0.5 || x.own).map(x => x.text), over: items.some((x, i) => i && items[i - 1].b > x.a + 0.5), spare: Math.round(items.slice(1).reduce((n, x, i) => n + x.a - items[i].b, 0) + edge - items.at(-1).b), long: [...bar.querySelectorAll('.long')].some(shown) };
			})()`);
			least = Math.min(least, seen.spare);
			if (seen.cut.length) bad.push(`${screen}: cut off: ${seen.cut.join(', ')}`); if (seen.over) bad.push(`${screen}: figures overlap: ${seen.texts}`); if (seen.spare < SPARE) bad.push(`${screen}: only ${seen.spare} px left: ${seen.texts}`);
			if (!/1,234,567/.test(seen.texts) || !/720 \/ 720/.test(seen.texts) || (screen === 'port' && !/30 Sept/.test(seen.texts))) bad.push(`${screen}: not the figures of the test: ${seen.texts}`);
			if (OUT) writeFileSync(path.join(OUT, `bar-${screen}-${width}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
		}
		bad.push(...page.problems); await page.close(); failed += bad.length;
		console.log(`${bad.length ? 'FAIL' : 'PASS'} ${width}x${height}, room left ${least} px`); for (const x of bad) console.log(`     ${x}`);
	}
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
if (failed) process.exitCode = 1;
