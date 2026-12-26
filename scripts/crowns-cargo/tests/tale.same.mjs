// Is chapter 2 the same before and after the switch? Shows every prepared state of it in the game of today and in the switched game, side by side,
// presses every button of the story in both, and compares the page, the picture and the state. It can only run until the switch has been made for good.
// node scripts/crowns-cargo/tests/tale.same.mjs [width: 1280 | 360 | 740 | 320 | 568]
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';

process.env.SAME = '1';
await import('./tale.swap.mjs');
const { states } = await import('./tale.states.mjs'), { GAME } = await import('./tale.switch.mjs'), only = Number(process.argv[2]);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
async function serve(read) {
	const server = createServer((request, response) => {
		const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
		if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
		response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); response.end(read(file));
	});
	await new Promise(done => server.listen(0, '127.0.0.1', done));
	return { url: `http://127.0.0.1:${server.address().port}/?debug=1&seed=1`, close() { server.closeAllConnections(); server.close(); } };
}
/** In the page: shows a state, presses the n-th button of a kind, and tells what is there. */
const HELP = `window.shown = async (x, screen, press) => { const a = window.cc.app; a.prefs.calm = true; document.getElementById('game').classList.add('calm'); a.last = {}; a.state = structuredClone(x.state); a.resume(); if (x.open) document.querySelector('.sign[data-id=' + x.open + ']').click(); if (x.ask) { a.go(screen); document.querySelector('[data-do=ask]').click(); }
	if (press) { const b = document.querySelectorAll(press[0])[press[1]]; if (!b || b.disabled) return null; b.click(); }
	for (let i = 0; i < 40 && [...document.images].some(p => !p.complete); i++) await new Promise(done => setTimeout(done, 25));
	const at = a.place === 'story2' ? 'tale' : a.place, s = JSON.parse(JSON.stringify(a.state)); delete s.saga;
	return { at, state: JSON.stringify(s), html: ['voyage', 'battle'].includes(at) ? '' : document.getElementById('stage').innerHTML.replaceAll(location.origin, '').replace('s-story2', 's-tale'), last: JSON.stringify(a.last, (k, v) => (k === 'spoiled' ? undefined : v)) }; };`;
const BUTTONS = ['[data-do=on]', '[data-do=ask]', '[data-do=pick]', '[data-do=later]', '[data-act=report]', '[data-act=take2]', '[data-act=card]', '[data-act=main]', '[data-act=story]', '[data-do=turn]', '[data-do=show]'];

const servers = [await serve(readFileSync), await serve(globalThis.serveSwitched)], browser = await launch(), list = states('estrela').filter(x => x.name.includes(process.env.PART ?? ''));
try {
	for (const [width, height] of [[1280, 720], [360, 640], [740, 360], [320, 568], [568, 320]]) {
		if (only && only !== width) continue;
		const pages = [], bad = [], started = Date.now(); let views = 0, pictures = 0, presses = 0;
		for (const { url } of servers) { const p = await browser.page({ width, height }); await p.goto(url); if (!await p.until('window.cc && window.started', 15000)) throw new Error('no game'); await p.eval(`${HELP} document.head.insertAdjacentHTML('beforeend', '<style>* { animation: none !important; transition: none !important; caret-color: transparent !important; }</style>'); 0`); pages.push(p); }
		const both = async (x, press) => Promise.all(pages.map((p, i) => p.eval(`window.shown(${JSON.stringify(x)}, '${i ? 'tale' : 'story2'}', ${JSON.stringify(press ?? null)})`)));
		const compare = (name, [a, b]) => { views++; for (const k of ['at', 'state', 'html', 'last']) if (a[k] !== b[k]) { let i = 0; while (a[k][i] === b[k][i]) i++; bad.push(`${name}: ${k} differs: …${a[k].slice(Math.max(0, i - 40), i + 60)}… / …${b[k].slice(Math.max(0, i - 40), i + 60)}…`); return; } };
		for (const x of list) {
			compare(x.name, await both(x));
			if (!x.voyage) { const title = x.name; await sleep(60); pictures++; let same = false; for (let i = 0; i < 12 && !same; i++) { if (i) await sleep(400); const [a, b] = await Promise.all(pages.map(p => p.cdp('Page.captureScreenshot', { format: 'png' }))); same = a.data === b.data; if (!same && i === 11 && process.env.DUMP) [a, b].forEach((x, k) => writeFileSync(path.join(process.env.DUMP, `${width}-${title}-${k ? 'after' : 'before'}.png`), Buffer.from(x.data, 'base64'))); } if (!same) bad.push(`${x.name}: the pictures differ`); }
			if (only === 1280 || !only && width === 1280) for (const css of BUTTONS) for (let n = 0; n < 4; n++) { const [a, b] = await both(x, [css, n]); if (!a !== !b) { bad.push(`${x.name}: ${css} ${n} only in one of them`); break; } if (!a) { if (n > 1) break; continue; } presses++; compare(`${x.name} ${css} ${n}`, [a, b]); }
		}
		for (const p of pages) { bad.push(...p.problems); await p.close(); }
		console.log(`${bad.length ? 'FAIL' : 'PASS'} ${width}x${height}: ${list.length} states, ${pictures} pictures, ${presses} presses, ${views} pages compared, ${Math.round((Date.now() - started) / 1000)} s`);
		for (const n of bad.slice(0, 25)) console.log(`     ${n}`);
		if (bad.length) process.exitCode = 1;
	}
} finally { await browser.close(); for (const s of servers) s.close(); }
