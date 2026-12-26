// No text on any screen has a gap like {port}, for all four captains from the first day to the last card. Whole games are played without a browser first; every new kind of moment in them is then shown in the real page:
// the port with its line "Next", all its sheets, the chart, the cards of the stories, the meetings at sea and what came of them. node scripts/crowns-cargo/tests/text.browser.mjs [games of each captain]
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { CAPTAINS } from '../../../public/playable/crowns-cargo/data/captains.js';
import { store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { book } from '../../../public/playable/crowns-cargo/sys/saga.js';
import { campaign } from './campaign.mjs';
import { watched } from './unfilled.mjs';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), N = Number(process.argv[2]) || 3, TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
const server = createServer((request, response) => {
	const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
	if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
	response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
/** The moments of some games, one of each kind. */
function moments(captain) {
	const all = new Map();
	for (let i = 0; i < N; i++) campaign(100000 + i * 7, captain, { rich: i % 2 === 0, watch(state, step) {
		const b = book(state)?.story, m = state.sea?.meeting, kind = step ? [step.key, step.go, step.aim?.kind, b?.id, b?.stage, state.at].join() : [m.kind, state.sea.stage, state.sea.card?.outcome, b?.id].join();
		if (!all.has(kind)) all.set(kind, { kind, sea: !step, save: store({ ...state, log: undefined, watch: undefined }) });
	} });
	return [...all.values()];
}
const browser = watched(await launch()); let failed = 0;
try {
	for (const [width, height] of [[360, 640], [1280, 720]]) for (const captain of Object.keys(CAPTAINS)) {
		const page = await browser.page({ width, height }), bad = new Set(), list = moments(captain); let views = 0;
		await page.goto(`http://127.0.0.1:${server.address().port}/?debug=1&seed=5`); if (!await page.until('window.started && window.cc', 20000)) throw new Error(`no game: ${page.problems}`);
		await page.eval(`(async () => { window.load = (await import('./sys/game.js')).load; await new Promise(done => window.cc.app.prepare('${captain}', done)); document.head.insertAdjacentHTML('beforeend', '<style>* { animation: none !important; transition: none !important; }</style>'); return 0; })()`);
		for (const { kind, sea, save } of list) {
			const before = page.problems.length;
			try {
				views += await page.eval(`(async () => { const a = window.cc.app, next = () => new Promise(done => setTimeout(done, 0)); let n = 1; a.last = {}; a.state = window.load(${JSON.stringify(save)}); if (!a.state) throw new Error('no state');
					if (${sea}) { a.atSea(); await next(); return n; }
					a.go('port'); await next();
					if (a.place === 'port') { a.last = { landed: { kept: [], broken: [], fell: [], short: 5 } }; a.go('port'); await next(); for (const id of [...document.querySelectorAll('.places [data-do]:not([data-do=sail])')].map(b => b.dataset.id)) { document.querySelector('.places [data-id=' + id + ']').click(); await next(); n++; document.querySelector('#sheet [data-do=close]')?.click(); } }
					a.go('map'); await next(); const ports = [...document.querySelectorAll('[data-do=pick]')]; for (const p of ports) { if (p.isConnected) p.click(); await next(); n++; }
					return n; })()`);
			} catch (error) { bad.add(`${kind}: ${error.message.split('\n')[0]}`); }
			await sleep(5);
			for (const p of page.problems.slice(before)) bad.add(`${kind}: ${p}`);
		}
		await page.close(); failed += bad.size;
		console.log(`${bad.size ? 'FAIL' : 'PASS'} ${width}x${height} ${captain}: ${list.length} moments, ${views} views`); for (const x of [...bad].slice(0, 12)) console.log(`     ${x}`);
	}
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
if (failed) process.exitCode = 1;
