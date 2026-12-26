// Escape inside the site's page: it closes one thing of ours and stops there; only with nothing open does the page around the game get it. And the lettering of the title stays on its plate.
// node scripts/crowns-cargo/tests/esc.browser.mjs
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.webp': 'image/webp' };
/** Listens as src/site/client/arcade-game.ts does: on the document of the frame, once it has loaded. */
const HOST = `<!DOCTYPE html><link rel="icon" href="data:,"><style>*{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe src="/index.html?debug=1&seed=3"></iframe>
<script>window.got = 0; const f = document.querySelector('iframe'); f.addEventListener('load', () => f.contentDocument.addEventListener('keydown', e => { if (e.key === 'Escape') got++; }));</script>`;
const server = createServer((q, r) => {
	const name = new URL(q.url, 'http://x').pathname, file = path.join(GAME, name);
	if (name === '/host') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(HOST); }
	if (!path.extname(name) || !existsSync(file)) { r.writeHead(404); return r.end(); }
	r.writeHead(200, { 'content-type': TYPES[path.extname(name)] ?? 'application/octet-stream' }); r.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`, browser = await launch(), WIN = `document.querySelector('iframe').contentWindow`, DOC = `${WIN}.document`;
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'BAD '} ${text}`); };
try {
	const p = await browser.page({ width: 1280, height: 720 });
	await p.goto(`${url}host`); await p.until(`${WIN}.cc`, 20_000); await sleep(400);
	const state = () => p.eval(`(() => { const d = ${DOC}, has = (css, word) => (d.querySelector(css) ? word : ''); return [d.getElementById('game').dataset.screen, has('.over', 'settings'), has('.choosing', 'choice'), has('.s-port [data-do=close]', 'sheet'), has('.voyage[data-pick]:not([data-pick=""])', 'plan'), has('.cb-paused', 'paused')].filter(Boolean).join(' '); })()`);
	const click = async css => { if (!await p.eval(`(() => { const e = ${DOC}.querySelector(${JSON.stringify(css)}); e?.click(); return !!e; })()`)) check(false, `nothing to press: ${css}`); await sleep(800); };
	/** held = how often the key repeats before it is let go */
	const esc = async (from, to, reaches = false, held = 0) => {
		const was = await state(); await p.eval(`got = 0; ${WIN}.focus()`);
		const key = { code: 'Escape', key: 'Escape', windowsVirtualKeyCode: 27 };
		for (let i = 0; i <= held; i++) await p.cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key, autoRepeat: i > 0 });
		await p.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...key }); await sleep(600);
		const now = await state(), got = await p.eval('got'); check(was === from && now === to && got > 0 === reaches, `${was} -> ${now}${held ? ', key held' : ''}; the page got it ${got} times`);
	};
	await esc('title', 'title', true);
	await click('[data-do=menu]'); await esc('title settings', 'title');
	await click('[data-do=fresh]'); await esc('title choice', 'title', false, 5);
	await p.eval(`(() => { const a = ${WIN}.cc.app; a.begin(3, 'ines'); a.state.intro = true; a.go('port'); return 0; })()`); await sleep(1000);
	await esc('port', 'port', true);
	await click('[data-id=market]'); await click('[data-do=menu]'); await esc('port settings sheet', 'port sheet'); await esc('port sheet', 'port');
	await click('[data-id=market]'); await esc('port sheet', 'port', false, 5);
	await click('[data-do=sail]'); await click('.port button[data-id]'); await esc('map plan', 'map'); await esc('map', 'port');
	// at sea: nothing of ours can be closed there but the settings
	await p.eval(`(() => { ${WIN}.cc.app.sail('seville'); return 0; })()`); await sleep(300);
	const sea = await state(); check(/^(voyage|meeting)$/.test(sea), `at sea: ${sea}`);
	await click('[data-do=menu]'); await esc(`${sea} settings`, sea); await esc(sea, sea, true);
	await p.eval(`(() => { const a = ${WIN}.cc.app; a.go('meeting', { s: a.state, v: { stage: 'meet', from: 'lisbon', to: 'london', day: 0, days: 5, meeting: { kind: 'pirates', at: 0.5, roll: 0.5, pay: 60, flee: 0.8, options: ['fight', 'flee', 'pay'], enemies: [{ id: 'a', nameKey: 'foe.plum', sprite: 'sloop', level: 1 }] } }, then() {} }); return 0; })()`); await sleep(500);
	await esc('meeting', 'meeting', true); // it wants an answer, Escape is none
	await p.eval(`${WIN}.cc.battle()`); await p.until(`${DOC}.querySelector('.s-battle canvas') && !${DOC}.querySelector('.cb-loading')`, 15_000); await sleep(1500);
	await esc('battle', 'battle'); // the first order is explained: Escape ends that
	await esc('battle', 'battle paused'); await esc('battle paused', 'battle', false, 5);
	check(!p.problems.length, `no errors ${[...new Set(p.problems)].slice(0, 4)}`); await p.close();

	const q = await browser.page({ width: 1180, height: 608 }); await q.goto(`${url}index.html`); await q.until('window.started', 15_000); await sleep(400);
	const LINES = await Promise.all(['vi', 'fr', 'ja', 'ko', 'th', 'zh'].map(async l => [l, (await import(`../../../public/playable/crowns-cargo/i18n/main.${l}.js`)).default['game.line']]));
	for (const [lang, line] of [['en', null], ...LINES]) for (const [width, height] of [[900, 500], [1024, 576], [1024, 768], [1100, 620], [1180, 608], [1280, 562], [1280, 720], [1440, 900], [1600, 500], [1600, 900], [820, 1180], [740, 360], [740, 312], [360, 640], [318, 478]]) {
		if (line) await q.eval(`document.documentElement.lang = '${lang}'; document.querySelector('.cart p').textContent = ${JSON.stringify(line)}`);
		await q.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(120);
		const out = await q.eval(`(() => { const c = document.querySelector('.cart').getBoundingClientRect(), inside = r => r.left >= c.x + c.width * 0.195 && r.right <= c.x + c.width * 0.805 && r.top >= c.y + c.height * 0.28 && r.bottom <= c.y + c.height * 0.72;
			return [...document.querySelectorAll('.cart h1, .cart p')].filter(e => e.offsetWidth).filter(e => { const n = document.createRange(); n.selectNodeContents(e); return ![...n.getClientRects()].every(inside); }).map(e => e.tagName).join(); })()`);
		if (out) check(false, `${lang} ${width}x${height}: ${out} runs over the plate`);
	}
	check(true, 'title lettering measured');
} finally { await browser.close(); server.close(); }
console.log(bad ? `${bad} BAD` : 'PASS'); process.exitCode = bad ? 1 : 0;
