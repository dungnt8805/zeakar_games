// Plays the whole story to the end card in headless Chrome, with real clicks and the real battle, in the three sizes.
// node scripts/crowns-cargo/tests/play.browser.mjs [folder for pictures] [size: 1280 | 360 | 740, or 0 for all] [chapters: 1 | 2]
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), OUT = process.argv[2], only = Number(process.argv[3]), CHAPTERS = Number(process.argv[4] ?? 1);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
let sent = 0;
const server = createServer((request, response) => {
	const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
	if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
	const body = readFileSync(file); sent += body.length;
	response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); response.end(body);
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`;

/** What is wrong with the layout now: sideways scrolling, small targets, buttons outside, text under 14 px. */
const LAYOUT = `(() => { const bad = [], seen = e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); };
	if (document.documentElement.scrollWidth > innerWidth) bad.push('scrolls sideways');
	for (const e of document.querySelectorAll('.screen button:not([tabindex="-1"])')) { if (!seen(e)) continue; const r = e.getBoundingClientRect(), name = (e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 24);
		if (r.width < 43.5 || r.height < 43.5) bad.push('small: ' + name); if (!e.closest('[data-scroll], .chart') && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1)) bad.push('outside: ' + name); if (e.scrollWidth > e.clientWidth + 3 && !e.closest('.chart')) bad.push('cut: ' + name); }
	for (const e of document.querySelectorAll('.screen *')) if (seen(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14) bad.push('tiny: ' + e.textContent.slice(0, 20));
	return [...new Set(bad)]; })()`;

async function play(browser, width, height) {
	const page = await browser.page({ width, height }), started = Date.now(), notes = new Set(), taken = new Set(), log = { voyages: 0, battles: [], first: 0 };
	const place = () => page.eval(`document.getElementById('game')?.dataset.screen ?? ''`), has = css => page.eval(`!!document.querySelector(${JSON.stringify(css)}) && !document.querySelector(${JSON.stringify(css)}).disabled`);
	const click = async css => { await page.until(`!document.getElementById('game').dataset.quiet`, 3000); if (!await page.click(`document.querySelector(${JSON.stringify(css)})`)) { if (OUT) writeFileSync(path.join(OUT, `${width}-stopped.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); console.log(await page.eval(`document.querySelector(${JSON.stringify(css)})?.outerHTML ?? 'not there'`)); throw new Error(`${width}: nothing to press: ${css} on ${await place()}`); } };
	const look = async name => {
		if (taken.has(name)) return;
		taken.add(name); await sleep(420);
		for (const n of await page.eval(LAYOUT)) notes.add(`${name}: ${n}`);
		if (OUT) writeFileSync(path.join(OUT, `${width}-${name}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
	};
	sent = 0;
	await page.goto(url); await page.until(`document.querySelector('.choices button')`, 15000); await sleep(400); log.load = sent; await look('title');
	await click('[data-do=fresh]'); await look('captains'); await click('[data-do=sail]'); await page.until(`document.getElementById('game').dataset.screen !== 'title'`, 15000); // the screens of the voyage come now
	let reloaded = false, again = false, second = false;
	for (const end = Date.now() + (CHAPTERS > 1 ? 45 : 15) * 60_000; Date.now() < end;) {
		if (page.problems.length) break; // an error can leave a screen that no longer answers
		const where = await place();
		if (where === 'end') { await look('end'); if (CHAPTERS < 2) break; log.first = `${log.voyages} voyages`; await click('[data-do=on]'); continue; }
		if (where === 'tale') {
			const card = await page.eval(`document.querySelector('.tale').dataset.story`);
			await look(`story2-${card}`);
			if (card === 'end') { second = true; break; }
			if (await has('[data-do=ask]')) { await click('[data-do=ask]'); await look(`choice-${card}`); await click('[data-do=pick]'); await look(`chosen-${card}`); }
			await click('[data-do=on]'); continue;
		}
		if (where === 'title') { await click('[data-do=go]'); await page.until(`document.getElementById('game').dataset.screen !== 'title'`, 15000); }
		else if (where === 'story') { await look(`story-${await page.eval(`document.querySelector('.tale').dataset.story`)}`); await click('[data-do=on]'); }
		else if (where === 'port') {
			const [key, go, arg] = (await page.eval(`document.querySelector('.s-port').dataset.next`)).split(' '), at = await page.eval(`document.querySelector('.port').dataset.port`);
			const sheet = await page.eval(`document.querySelector('.s-port').dataset.sheet ?? ''`);
			if (!sheet) { await look(`port-${at}`); await click('.next'); continue; }
			await look(`${sheet}-${sheet === 'governor' ? key : at}`);
			if (go !== sheet) { await click('[data-do=close]'); continue; }
			if (sheet === 'governor') await click(await has('[data-act=report]') ? '[data-act=report]:not(:disabled)' : key === 'next.job' ? '[data-act=hand]' : '[data-k=main]');
			if (sheet === 'shipyard' && key === 'next.ship') { await click('[data-act=view][data-id=sale]'); await look('sale-ships'); await click('[data-act=buy][data-id=fluyt]'); await look('ask-ship'); await click('[data-act=yes]'); await look('ship-bought'); }
			else if (sheet === 'shipyard' && key === 'next.sellShip') { await click('[data-act=sell].red'); await look('ask-sell'); await click('[data-act=yes]'); await look('ship-sold'); }
			else if (sheet === 'shipyard') await click(`[data-act=${key.startsWith('next.repair') && await has('[data-act=repairAll]') ? 'repairAll' : arg || 'repair'}]`);
			if (sheet === 'market') {
				if (await has('[data-act=by][data-n=most][aria-checked=false]')) await click('[data-act=by][data-n=most]');
				const act = /^next2?\.sell/.test(key) ? 'sell' : 'buy';
				await click(`[data-act=${act}][data-good=${arg}]`);
				if (act === 'sell') { log.sale ??= (Date.now() - started) / 1000; await look('sale'); }
			}
		} else if (where === 'map') {
			await look('map');
			if (await page.eval(`!!document.querySelector('.voyage').dataset.pick`)) {
				await look(`plan-${await page.eval(`document.querySelector('.voyage').dataset.pick`)}`);
				await click('[data-do=sail]'); log.voyages++;
				if (!reloaded && log.voyages === 2) { reloaded = true; await sleep(900); await page.goto(url); await page.until(`document.querySelector('[data-do=go]')`, 15000); log.voyages--; if (!/London/.test(await page.eval(`document.querySelector('.where').textContent`))) notes.add('reload at sea did not return to London'); }
			} else await page.eval(`document.querySelector('.offers .pennant')?.closest('button').click()`);
		} else if (where === 'voyage') { await sleep(1200); await look('voyage'); if (await has('[data-do=fast]')) await page.eval(`document.querySelector('[data-do=fast]')?.click()`); await sleep(250); }
		else if (where === 'meeting') { await look(`meeting-${await page.eval(`document.querySelectorAll('.vessel').length`)}`); 
			// A reload at the meeting must bring back the same meeting, with the same coins and day.
			const facts = `[document.querySelector('.bar').innerText, document.querySelector('.meet').innerText].join('|')`;
			if (!again) { again = true; const before = await page.eval(facts); await page.goto(url); await page.until(`document.querySelector('[data-do=go]')`, 15000); if (!/At sea/.test(await page.eval(`document.querySelector('.where').textContent`))) notes.add('the title does not say that we are at sea'); await click('[data-do=go]'); await page.until(`document.querySelector('.meet')`, 5000); if (await page.eval(facts) !== before) notes.add('a reload changed the meeting'); }
			await click('[data-do=fight]'); }
		else if (where === 'battle') {
			const began = Date.now(); await sleep(1500); await look('battle');
			while (await place() === 'battle' && Date.now() - began < 200_000) {
				await page.eval(`(() => { const on = e => e && e.offsetParent && e.getAttribute('aria-disabled') !== 'true' && !e.disabled; const go = [...document.querySelectorAll('.cb button')].find(b => on(b) && b.textContent.trim() === 'Go on'); if (go) return go.click();
					const help = document.querySelector('.cb-shot[data-help=true]'); if (on(help)) return help.click();
					const [repair, board] = document.querySelectorAll('.cb-order'); if (on(board)) return board.click();
					const plan = document.querySelector('.cb-plate[data-state=plan]'); if (!plan) { const round = document.querySelector('.cb-shot'); if (round.getAttribute('aria-checked') !== 'true') round.click(); const hull = parseInt(document.querySelector('.cb').innerText.match(/(\\d+)%/)?.[1] ?? '100'); if (hull < 60 && on(repair)) repair.click(); } })()`).catch(() => {});
				await sleep(350);
			}
			log.battles.push(Math.round((Date.now() - began) / 1000));
		} else if (where === 'result') { await look(`result-${await page.eval(`document.querySelector('.after').classList[3] ?? document.querySelector('.after').className.split(' ').at(-1)`)}`); await click('[data-do=on]'); }
		else await sleep(100);
	}
	const ended = CHAPTERS > 1 ? second : await place() === 'end', figures = ended ? await page.eval(`[...document.querySelectorAll('.figures dd')].map(e => e.textContent).join('/')`) : '';
	if (ended) { await click('[data-do=on]'); await sleep(300); if (await place() === 'tale') { await click('[data-do=on]'); await sleep(300); } if (await place() !== 'port') notes.add('no way on after the end card'); }
	console.log(`${ended && !page.problems.length && !notes.size ? 'PASS' : 'FAIL'} ${width}x${height}: ${ended ? (CHAPTERS > 1 ? `end of chapter 2 (chapter 1: ${log.first})` : 'end card') : `stopped at ${await place()}`}, days/coins/battles won/voyages ${figures}, ${Math.round((Date.now() - started) / 1000)} s, first sale after ${Math.round(log.sale)} s, battles ${log.battles.join('+')} s, first load ${Math.round(log.load / 1024)} KB`);
	for (const n of [...notes, ...page.problems]) console.log(`     ${n}`);
	if (!ended || page.problems.length || notes.size) process.exitCode = 1;
	await page.close();
}

const browser = watched(await launch());
try { await Promise.all([[1280, 720], [360, 640], [740, 360]].filter(([w]) => !only || w === only).map(([w, h]) => play(browser, w, h).catch(async error => { console.log(`FAIL ${w}x${h}: ${error.message}`); process.exitCode = 1; }))); }
finally { await browser.close(); server.closeAllConnections(); server.close(); }
