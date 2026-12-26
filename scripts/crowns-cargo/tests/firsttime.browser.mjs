// What a first-time player stumbled over: a loss shown on goods she owns, wages after a defeat, the way to Asia, the captain's role and home, old remarks, tips after a heavy scene.
// node scripts/crowns-cargo/tests/firsttime.browser.mjs [folder for pictures]
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), OUT = process.argv[2], TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2' };
if (OUT) mkdirSync(OUT, { recursive: true });
const server = createServer((request, response) => {
	const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
	if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
	response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = watched(await launch());
let failed = 0;
const check = (ok, what, more = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${ok ? '' : `: ${more}`}`); };
try {
	for (const [width, height] of [[1280, 720], [740, 360], [360, 640], [320, 568], [568, 320]]) {
		const page = await browser.page({ width, height }), size = `${width}x${height}`;
		await page.goto(`http://127.0.0.1:${server.address().port}/?debug=1&seed=9`); await page.until('!!window.cc', 9000);
		const shot = async name => { await sleep(350); if (OUT) writeFileSync(path.join(OUT, `first-${name}-${size}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
		const text = selector => page.eval(`(document.querySelector('${selector}')?.textContent ?? '').replace(/\\s+/g, ' ')`), press = selector => page.eval(`document.querySelector('${selector}').click()`);
		/** A voyage of Annika in the East. */
		const begin = (saga, more = {}, hull = 100) => page.eval(`(async () => { const a = window.cc.app, { newGame, load, store } = await import('./sys/game.js'), { newShip } = await import('./sys/ship.js'), { note } = await import('./sys/market.js'), { openPorts } = await import('./sys/ports.js'), s = newGame(5, 'annika'), more = ${JSON.stringify(more)};
			Object.assign(s, { intro: true, quest: { ...s.quest, id: 'done', stage: 'done' }, ended: { day: 1, coins: 1, won: 1, trips: 1, profit: 1 }, endSeen: true, licence: true, asia: ['capetown', 'goa', 'malacca', 'macau', 'nagasaki'], day: 300, trips: 30, met: true, coins: 1500, at: 'amsterdam', cargo: { saffron: { n: 7, paid: 430 }, wine: { n: 30, paid: 480 } } }, more, { saga: { id: 'dewit', story: { stage: 'active', sold: 0, card: null, chosen: {}, ...${JSON.stringify(saga)} }, past: [] } });
			if (more.rest) { delete s.rest; s.folk.rest = s.trips + 1; }
			s.ships = ['caravel', 'fluyt'].map((type, i) => Object.assign(newShip('s' + (i + 1), type), { hull: ${hull} })); for (const p of openPorts(s)) note(s, p);
			await new Promise(done => a.prepare('annika', done)); a.last = {}; a.state = load(store(s)); a.go('port'); return 0; })()`);
		await begin({ id: 'uncle' }, {}, 40);
		check(await page.eval(`document.querySelector('.town small').textContent === window.cc.app.t('port.home')`), `${size}: Amsterdam is Annika's home`);
		// ---- the shipyard: the button for the whole fleet is in sight
		await press('.sign[data-id=shipyard]'); await shot('yard');
		check(await page.eval(`(() => { const b = document.querySelector('[data-act=repairAll]'), r = b?.getBoundingClientRect(); return !!r && b.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 3)) && b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 3)); })()`), `${size}: Mend the whole fleet is not cut`);
		await press('[data-do=close]');
		// ---- the market: what was paid is always there; a loss is said where one buys
		await press('.sign[data-id=market]');
		const rows = await page.eval(`(async () => { const a = window.cc.app, { gainOf } = await import('./sys/quests.js'), out = []; for (const amount of ['1', 'most', '10']) { document.querySelector('[data-act=by][data-n="' + amount + '"]').click(); for (const row of document.querySelectorAll('.goods > .good')) { const buy = row.querySelector('[data-act=buy]'), n = +buy.dataset.n; if (n) out.push([buy.dataset.good, n, gainOf(a.state, buy.dataset.good, n) < 0, buy.textContent.includes(a.t('market.bad')), row.querySelector('.own').textContent]); } } return out; })()`);
		check(rows.every(r => r[2] === r[3] && !r[4].includes('loss')) && rows.some(r => r[2]) && rows.filter(r => ['saffron', 'wine'].includes(r[0])).every(r => /paid \d/.test(r[4])), `${size}: market`, JSON.stringify(rows));
		await page.cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
		const loss = rows.find(r => r[2]); if (loss) { await page.eval(`document.querySelector('[data-act=buy][data-good=${loss[0]}]').focus()`); await shot('market'); }
		check(await page.eval(`[...document.querySelectorAll('.acts .dear')].every(e => !e.getClientRects().length || (e.scrollWidth <= e.parentElement.clientWidth && e.getBoundingClientRect().bottom <= e.parentElement.getBoundingClientRect().bottom))`), `${size}: the words for a loss fit into the button`);
		// ---- the chart: Malacca lies behind Table Bay, whatever is aboard and whatever comes first
		for (const [name, cargo] of [['empty', {}], ['saffron', { saffron: { n: 7, paid: 430 } }], ['cloth', { cloth: { n: 60, paid: 2600 } }]]) {
			await begin({ id: 'uncle' }, { cargo }); await page.eval(`window.cc.app.go('map')`); await shot(`map-${name}`);
			check((await text('[data-id=capetown] small')).includes('Malacca'), `${size}: chart, ${name}: the way to Malacca`, await text('.voyage'));
			await press('[data-id=capetown]'); await shot(`bay-${name}`); check(/our task in Malacca/i.test(await text('.voyage')), `${size}: plan, ${name}`, await text('.voyage'));
		}
		// ---- a defeat: the card tells the wages, and they are what is missing in port
		await begin({ id: 'uncle' }, { at: 'london' });
		await page.eval(`(async () => { const a = window.cc.app, s = a.state, { castOff, meet, decide, battleSetup } = await import('./sys/voyage.js'), { playBattle } = await import('./sys/odds.js'); let v; for (let i = 0; i < 400; i++) { s.seed = i; v = castOff(s, 'salvador'); if (v.meeting) break; } meet(s, v); decide(s, 'fight'); decide(s, 'end', { ...playBattle(battleSetup(s, v.meeting)), outcome: 'lost' }); a.atSea(); return 0; })()`);
		await shot('beaten'); const card = await text('.meet'), before = await page.eval('window.cc.app.state.coins');
		await press('.meet [data-do=on]'); await page.until(`window.cc.app.place === 'port'`, 16000); const after = await page.eval('window.cc.app.state.coins');
		check(before > after && card.includes(`${(before - after).toLocaleString('en')} of them`) && card.includes(`${after.toLocaleString('en')} are left`), `${size}: beaten, wages of ${before - after}`, card);
		// ---- wages were short, but then money came in
		await begin({ id: 'uncle' }, { coins: 4400 }); const remark = () => page.eval(`document.querySelector('#say').textContent.includes('323')`);
		await page.eval(`Object.assign(window.cc.app.last, { landed: { short: 323 }, purse: 0 }); window.cc.app.go('port')`); check(!await remark(), `${size}: no old remark about wages`);
		await page.eval(`Object.assign(window.cc.app.last, { landed: { short: 323 }, purse: 4400 }); window.cc.app.go('port')`); check(await remark(), `${size}: short wages are told`);
		// ---- after a heavy scene only the story speaks
		await begin({ id: 'contract' }, { rest: true, at: 'salvador', cargo: {} }); await shot('grave');
		const next = await page.eval(`document.querySelector('.s-port .view, .view.port, [data-next]')?.dataset.next ?? document.querySelector('[data-next]')?.dataset.next ?? ''`); check(!/^next\.(buy|sell|upgrade|hold|aim|repair)/.test(next) && !/hold|Load/.test(await text('.next')), `${size}: Next is quiet: ${next}`, await text('.next'));
		for (const choice of ['house', 'own', 'none']) { await begin({ id: 'done', stage: 'done', chosen: { last: choice } }); check(await page.eval(`document.querySelector('.talk h2 small').textContent === window.cc.app.t('annika.role.${choice}')`), `${size}: role ${choice}`, await text('.talk h2')); }
		check(!page.problems.length, `${size}: no problems`, page.problems.slice(0, 3).join('; ')); await page.close();
	}
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
console.log(failed ? `${failed} FAIL` : 'All right.'); process.exitCode = failed ? 1 : 0;
