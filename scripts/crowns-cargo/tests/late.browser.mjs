// Files that come after the title are missing: the player is told, "Try again" helps, and no save is touched. node scripts/crowns-cargo/tests/late.browser.mjs
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { setOut } from '../../../public/playable/crowns-cargo/sys/open.js';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
let gone = null, asked = 0;
const server = createServer((q, r) => { const name = new URL(q.url, 'http://x').pathname, f = path.join(GAME, name.replace(/\/$/, '/index.html')); if (gone && name.endsWith(gone)) { asked++; r.writeHead(503); return r.end(); } if (!f.startsWith(GAME) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'text/plain', 'cache-control': 'no-store' }); r.end(readFileSync(f)); });
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`, KEY = 'milaan.crownsCargo.', browser = watched(await launch()), old = store(Object.assign(setOut(newGame(6, 'thomas')), { coins: 777 }));
let failed = 0;
try {
	const page = await browser.page({ width: 360, height: 640 });
	const press = async css => { await page.until(`!document.getElementById('game').dataset.quiet`, 4000); if (!await page.click(`document.querySelector(${JSON.stringify(css)})`)) throw new Error(`cannot press ${css}`); await sleep(150); }, saves = () => page.eval('JSON.stringify(localStorage)');
	const open = async () => { await page.goto(url); if (!await page.until(`document.querySelector('.front .choices button')`, 15000)) throw new Error('no title'); await sleep(200); };
	const inGame = `['tale', 'story', 'port'].includes(document.getElementById('game').dataset.screen)`;
	for (const file of ['/screens/game.js', '/screens/market.js', '/css/places.css', '/i18n/tale.hale.en.js']) for (const way of ['begin', 'begin again', 'continue']) {
		const bad = [], must = (ok, what) => { if (!ok) bad.push(what); }; gone = null; asked = 0;
		await page.goto(url); await page.eval(`(() => { localStorage.clear(); ${way === 'begin' ? '' : `localStorage['${KEY}save.thomas'] = ${JSON.stringify(old)}; localStorage['${KEY}captain'] = 'thomas';`} return 0; })()`); await open();
		const before = await saves(); gone = file;
		if (way === 'continue') await press('[data-do=go]'); else { await press('[data-do=fresh]'); await press('[data-id=thomas]'); if (way === 'begin again') await press('[data-do=again]'); await press('[data-do=sail]'); }
		must(await page.until(`/did not arrive/.test(document.body.innerText) && /Try again/.test(document.body.innerText)`, 6000), 'no message'); must(asked > 0, 'the file was never asked for'); must(await saves() === before, 'the saves changed');
		gone = null; must(await page.click(`document.querySelector('.boot button')`), 'no button'); must(await page.until(`document.querySelector('.front .choices button')`, 15000), 'Try again does not lead to the title'); await sleep(200); must(await saves() === before, 'the saves changed after trying again');
		if (way !== 'begin') { await press('[data-do=go]'); must(await page.until(inGame, 8000), 'the voyage does not go on'); must(/777/.test(await page.eval(`localStorage['${KEY}save.thomas']`)), 'another voyage'); }
		console.log(`${bad.length ? 'FAIL' : 'PASS'} ${file}, ${way}${bad.length ? `: ${bad.join('; ')}` : ''}`); failed += bad.length;
	}
	// The music is only an extra: without it everything goes on.
	gone = '/fx/music.js'; await page.goto(url); await page.eval('(() => { localStorage.clear(); return 0; })()'); await open(); await press('[data-do=fresh]'); await press('[data-do=sail]'); const on = await page.until(inGame, 8000); console.log(`${on ? 'PASS' : 'FAIL'} without music`); failed += !on;
} finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
