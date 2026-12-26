// Title: a voyage for each captain, the choice, starting again, a save from step 3, and a logbook that cannot be read.
// node scripts/crowns-cargo/tests/title.browser.mjs
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { READY_IDS } from '../../../public/playable/crowns-cargo/data/captains.js';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const server = createServer((q, r) => { const f = path.join(GAME, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!f.startsWith(GAME) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`, KEY = 'milaan.crownsCargo.';
const OUTSIDE = `[...document.querySelectorAll('.front button')].filter(e => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5 || r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }).map(e => e.textContent.trim()).join(', ')`;
const browser = watched(await launch());
let failed = 0;
try {
	for (const [width, height] of [[1280, 720], [844, 482], [740, 360], [568, 320], [360, 640], [320, 568]]) {
		const page = await browser.page({ width, height }), bad = [], must = (ok, what) => { if (!ok) bad.push(what); };
		const open = async () => { await page.goto(url); if (!await page.until(`document.querySelector('.front .choices button')`, 15000)) throw new Error('no title'); await sleep(200); };
		const press = async css => { await page.until(`!document.getElementById('game').dataset.quiet`, 4000); must(await page.click(`document.querySelector(${JSON.stringify(css)})`), `cannot press ${css}`); await sleep(120); };
		const text = css => page.eval(`document.querySelector(${JSON.stringify(css)})?.textContent ?? ''`), fits = async where => { const x = await page.eval(OUTSIDE); must(!x, `${where}, outside or small: ${x}`); };
		const saves = () => page.eval(`Object.fromEntries(Object.keys(localStorage).filter(k => /save/.test(k)).map(k => [k.slice(${KEY.length}), JSON.parse(localStorage[k]).seed]))`);
		await page.goto(url); await page.eval('localStorage.clear()'); await open(); await fits('title');
		for (const id of READY_IDS) {
			await open(); await press('[data-do=fresh]'); await press(`[data-id=${id}]`); await fits(`choice ${id}`);
			const cut = await page.eval(`(() => { const a = document.querySelector('.about'); return a.scrollHeight - a.clientHeight; })()`); must(cut <= 2 || height < 400, `text of ${id} cut by ${cut} px`);
			await press('[data-do=sail]'); must(await page.until(`['tale', 'story', 'port'].includes(document.getElementById('game').dataset.screen)`, 5000), `${id} does not begin`);
		}
		const first = await saves(); must(READY_IDS.every(id => Number.isFinite(first[`save.${id}`])), `saves: ${Object.keys(first)}`);
		await open(); must((await text('.where b')).startsWith('Marco'), 'Continue is not the last captain'); await fits('title with a voyage');
		await press('[data-do=fresh]'); await press('[data-id=ines]'); await fits('choice with a voyage'); await press('[data-do=again]'); await fits('question'); await press('[data-do=keep]');
		must((await saves())['save.ines'] === first['save.ines'], 'the voyage was lost at the question');
		await press('[data-do=again]'); await press('[data-do=sail]'); const second = await saves();
		must(second['save.ines'] !== first['save.ines'] && second['save.thomas'] === first['save.thomas'] && second['save.marco'] === first['save.marco'], 'starting again touched the wrong voyage');
		// The voyage of another captain goes on where it was.
		await open(); await press('[data-do=fresh]'); await press('[data-id=thomas]'); await press('[data-do=go]'); await sleep(200); await open(); must((await text('.where b')).startsWith('Thomas'), 'Thomas does not go on');
		// Delete one: the others stay.
		await press('[data-do=menu]'); await press('.over [data-do=delete]'); must(/Thomas Hale/.test(await text('.over')), 'the question does not say whose voyage'); await press('.over [data-do=yes]'); await sleep(200);
		const left = await saves(); must(!('save.thomas' in left) && 'save.ines' in left && 'save.marco' in left, `after deleting: ${Object.keys(left)}`);
		// A save from step 3 becomes the voyage of Inês.
		const old = { ...newGame(77), intro: true, coins: 1234 };
		await page.eval(`(() => { localStorage.clear(); localStorage['${KEY}save'] = ${JSON.stringify(store(old))}; return 0; })()`); await open();
		must(/1,234/.test(await text('.where')), 'the voyage from step 3 is not there'); await press('[data-do=go]'); await sleep(200); must(await page.eval(`document.getElementById('game').dataset.screen`) === 'port', 'the voyage from step 3 does not go on');
		// Unreadable: said on the title, kept aside.
		await page.eval(`(() => { localStorage.clear(); localStorage['${KEY}save.thomas'] = '{"v":3'; return 0; })()`); await open();
		must(/could not be read/.test(await text('.where')), 'no word about the unreadable logbook'); must(await page.eval(`localStorage['${KEY}broken.thomas'] === '{"v":3'`), 'the unreadable logbook is not kept'); await fits('title, unreadable');
		bad.push(...page.problems); await page.eval('localStorage.clear()');
		console.log(`${bad.length ? 'FAIL' : 'PASS'} ${width}x${height}`); for (const b of new Set(bad)) console.log(`   ${b}`);
		failed += bad.length; await page.close?.();
	}
} finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
