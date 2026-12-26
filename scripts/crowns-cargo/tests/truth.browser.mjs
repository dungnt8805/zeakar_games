// What the screens say must be true: market, news, yard, meeting, chart, cards that are shown once.
// node scripts/crowns-cargo/tests/truth.browser.mjs [folder for pictures]
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { store, newGame } from '../../../public/playable/crowns-cargo/sys/game.js';
import { note } from '../../../public/playable/crowns-cargo/sys/market.js';
import { newShip } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { castOff, meet, settle } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { newTale } from '../../../public/playable/crowns-cargo/sys/saga.js';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), OUT = process.argv[2], TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
if (OUT) mkdirSync(OUT, { recursive: true });
const server = createServer((request, response) => {
	const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
	if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
	response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));

const PORTS = ['lisbon', 'seville', 'london', 'amsterdam', 'venice', 'havana', 'veracruz', 'cartagena', 'salvador'];
/** A captain of chapter 2 with a fluyt as her second ship. */
function second(at, more = {}) {
	const s = newGame(9);
	Object.assign(s, { quest: { ...s.quest, id: 'done', stage: 'done' }, ended: { day: 1, coins: 1, won: 1, trips: 1, profit: 1 }, endSeen: true, intro: true, licence: true, story2: { ...newTale('estrela'), card: null }, at, day: 143, coins: 2500, trips: 20, met: true, fought: true, foughtFleet: true });
	s.ships.push(newShip('s2', 'fluyt'));
	for (const p of PORTS) note(s, p);
	return Object.assign(s, more);
}
const news = (start, port = 'venice') => [{ id: 'x1', port, good: 'glass', up: true, start, end: start + 20 }];
const deliver = { id: 'j1', kind: 'deliver', from: 'london', to: 'venice', good: 'saffron', n: 2, pay: 400, last: 230, until: 230 };
const browser = watched(await launch());
let failed = 0;
try {
	for (const [width, height] of [[1280, 720], [844, 482], [740, 360], [568, 320], [360, 640], [320, 568]]) {
		const page = await browser.page({ width, height }), bad = [], must = (ok, what) => { if (!ok) bad.push(what); };
		await page.goto(`http://127.0.0.1:${server.address().port}/?debug=1&seed=9`);
		await page.until('!!window.cc', 9000);
		await page.eval(`import('./sys/game.js').then(m => { window.load = m.load; return 0; })`);
		const show = async (s, sheet) => { await page.eval(`(() => { const a = window.cc.app; a.last = {}; a.state = window.load(${JSON.stringify(store(s))}); a.go('port'); ${sheet ? `document.querySelector('[data-do=open][data-id=${sheet}]').click();` : ''} return 0; })()`); await sleep(300); };
		const text = css => page.eval(`[...document.querySelectorAll(${JSON.stringify(css)})].map(e => e.textContent).join(' | ')`);
		const press = css => page.eval(`(() => { const e = document.querySelector(${JSON.stringify(css)}); if (e) e.click(); return !!e; })()`);
		const picture = async name => { if (OUT) writeFileSync(path.join(OUT, `${name}-${width}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };

		// Market: headings side by side, promised goods, the red button.
		for (const day of [143, 118]) for (const at of ['salvador', 'veracruz', 'london']) {
			const s = second(at, { day }); s.seen = {}; for (const p of PORTS) note(s, p); for (const p of PORTS) if (p !== at) s.seen[p].day = 118; // 9 or 27 September
			await show(s, 'market');
			const over = await page.eval(`(() => { const box = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, all = [...document.querySelectorAll('.cols > span')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && e.textContent.trim()).map(e => [box(e), e.textContent]); return all.filter(([r], i) => all[i + 1] && r.right > all[i + 1][0].left - 1).map(x => x[1]).join(); })()`);
			must(!over, `headings overlap in ${at}: ${over}`); if (at === 'salvador') await picture(`market-${day}`);
		}
		await show(second('veracruz', { cargo: { saffron: { n: 2, paid: 160 } }, jobs: [deliver] }), 'market');
		await press('[data-k=sell-saffron]'); await sleep(150);
		must(/promised to Venice/.test(await text('.market footer')), 'no word about the promise'); must(await page.eval('window.cc.app.state.cargo.saffron?.n === 2'), 'the first press sold promised goods');
		await press('[data-k=sell-saffron]'); await sleep(150); must(await page.eval('!window.cc.app.state.cargo.saffron'), 'the second press did not sell');
		await show(second('havana', { cargo: { wine: { n: 20, paid: 300 } }, story2: { ...{ ...newTale('estrela'), card: null }, id: 'chairs', stage: 'active' } }), 'market');
		const red = await page.eval(`[...document.querySelectorAll('.market .acts .red')].map(e => e.dataset.act).join()`); must(red === 'sell', `red in Havana: ${red}`);

		// News that has not begun names its first day.
		const later = second('lisbon', { news: news(150) }), now = second('lisbon', { news: news(140) });
		await show(later); must(/from about/.test(await text('#notice')), `notice: ${await text('#notice')}`); await show(now); must(!/from about/.test(await text('#notice')), `notice of a running event: ${await text('#notice')}`);
		await show(later, 'ledger'); await press('[data-k=good-glass]'); await sleep(100); must(/short from .* until/.test(await text('.ledger table')), 'ledger, prices'); await press('[data-k=view-affairs]'); await sleep(100); must(/from about .* until/.test(await text('.ledger .entries')), 'ledger, news'); await picture('ledger');
		await page.eval(`(() => { const a = window.cc.app; a.last = {}; a.begin(5); a.state.intro = true; a.go('port'); document.querySelector('[data-do=open][data-id=ledger]')?.click(); document.querySelector('[data-k=view-affairs]')?.click(); return 0; })()`); await sleep(150);
		const first = await text('.ledger .book'); must(!first || !/boards in the ports/.test(first), 'the ledger of chapter 1 speaks of jobs');

		// Shipyard: the hurt ship is the one on the sheet; an empty purse mends nothing for 0.
		// The words for a loss stand on every row that needs them, not only under the finger; red = dearer than 7 days ago, also when we did it; the flag is never missing.
		await show(second('venice', { coins: 3000, news: [] }), 'market'); await press('[data-k=by-10]'); await sleep(80);
		const marks = JSON.parse(await page.eval(`(async () => { const { gainOf } = await import('./sys/quests.js'), a = window.cc.app; return JSON.stringify([...document.querySelectorAll('.goods > li')].map(li => { const b = li.querySelector('[data-act=buy]'), d = b.querySelector('.dear'), n = +b.dataset.n; return [li.dataset.good, n > 0 && gainOf(a.state, li.dataset.good, n) < 0, !!d?.getClientRects().length, !d || (d.scrollWidth <= b.clientWidth && d.getBoundingClientRect().bottom <= b.getBoundingClientRect().bottom)]; })); })()`));
		must(marks.some(m => m[1]) && marks.every(m => m[1] === m[2] && m[3]), `words for a loss: ${JSON.stringify(marks.filter(m => m[1] !== m[2] || !m[3]))}`); await picture('dear');
		await press('[data-act=buy][data-good=glass]'); await sleep(80); await press('[data-act=buy][data-good=glass]'); await sleep(80);
		const [was, here, kind] = JSON.parse(await page.eval(`(() => { const li = document.querySelector('[data-good=glass]'), e = li.querySelector('.trend'); return JSON.stringify([+e.querySelector('span').lastChild.textContent, +li.querySelector('.price .num').lastChild.textContent, e.className]); })()`));
		must(kind.includes(Math.abs(here / was - 1) < 0.045 ? 'flat' : here > was ? 'up' : 'down'), `trend ${was} to ${here}: ${kind}`);
		for (const at of ['lisbon', 'london', 'seville']) { await show(second(at, { coins: 900, news: [] }), ''); const next = await page.eval(`document.querySelector('[data-next]').dataset.next`); if (!/ market /.test(next)) continue; await press('[data-do=open][data-id=market]'); await sleep(80); must(await page.eval(`document.querySelectorAll('.goods .pennant').length === 1`), `no flag in ${at}: ${next}`); }

		// One truth for every number: jobs in the voyage, the port that a button names, the red button of the yard, what hurt us most.
		const paid = second('london', { news: [], coins: 900, cargo: { clocks: { n: 8, paid: 900 } }, jobs: [{ id: 'p1', kind: 'passenger', from: 'london', to: 'amsterdam', pay: 900, last: 230, until: 230 }] });
		await show(paid, ''); await page.eval(`window.cc.app.go('map', { to: 'amsterdam' }), 0`); await sleep(400); await picture('paid');
		must(/passenger/i.test(await text('.voyage .lines')) && /\+/.test(await text('.voyage .facts .big')) && !/lose money/.test(await text('.voyage .why')), `the pay of a passenger: ${await text('.voyage')}`);
		let named = 0;
		for (const at of ['seville', 'lisbon', 'london', 'venice', 'havana']) {
			await show(second(at, { coins: 4000 }), 'market'); await press('[data-k=by-most]'); await sleep(60);
			const lost = await page.eval(`(() => { const a = window.cc.app, out = [], ports = ${JSON.stringify(PORTS)}.map(p => a.t('port.' + p)); let n = 0; for (const li of document.querySelectorAll('.goods > li')) { const small = li.querySelector('[data-act=buy] small')?.textContent ?? '', to = ports.find(p => small.includes(p)); if (!to) continue; n++; if (![...li.querySelectorAll('.pays i')].some(i => i.textContent.includes(to))) out.push(li.dataset.good + ' to ' + to); const x = li.querySelector('.pays.else'); if (x && x.scrollWidth > x.clientWidth + 1) out.push('cut ' + x.textContent); } return JSON.stringify([n, out]); })()`), [n, out] = JSON.parse(lost); named += n;
			must(!out.length, `no price for the named port in ${at}: ${out}`); if (at === 'seville') await picture('named');
		}
		must(named > 0, `only ${named} named ports`);
		await show(second('lisbon', { coins: 9000, cargo: { wine: { n: 5, paid: 60 } } }), 'shipyard');
		must(await page.eval(`window.cc.app && document.querySelectorAll('.shipyard .jobs .red').length <= 1`), 'several red upgrades'); await picture('yard-red');
		const beaten = { ...newGame(9), at: 'lisbon', trips: 9, met: true, fought: true, intro: true, coins: 300 }; beaten.quest = { ...beaten.quest, id: 'magpie', stage: 'active' };
		{ const v = castOff(beaten, 'cape'); meet(beaten, v); beaten.sea.stage = 'after'; beaten.sea.card = settle(beaten, v, { outcome: 'lost', hull: 0, sails: 60, sunk: [], boarded: [], worst: { kind: 'ram', share: 0.28 } }); }
		await page.eval(`(() => { const a = window.cc.app; a.last = {}; a.resume(window.load(${JSON.stringify(store(beaten))})); return 0; })()`); await sleep(900); await picture('beaten');
		must(/Rammed! 28% hull lost\. Chain would have stopped her\./.test(await text('.result')), `the lesson: ${await text('.result')}`);
		const hurt = second('lisbon'); hurt.ships[1].hull = 40; await show(hurt, 'shipyard');
		must(await page.eval(`document.querySelector('.berths [aria-checked=true]').dataset.id === 's2' && !!document.querySelector('.berths [data-id=s2] .pennant') && !document.querySelector('.berths [data-id=s1] .pennant') && document.querySelector('[data-k=repair]').classList.contains('red')`), 'the yard does not open on the hurt ship'); await picture('yard');
		const poor = second('lisbon', { coins: 0 }); poor.ships[0].hull -= 30; await show(poor, 'shipyard'); await press('.berths [data-id=s1]'); await sleep(100);
		const yard = await text('.shipyard .jobs li:first-child, .shipyard .all'); must(!/\+0|for 0/.test(yard) && /short/.test(yard), `empty purse: ${yard}`);
		// The flagship by her own name.
		const lead = second('lisbon', { licence: false }); lead.ships.pop(); lead.ships[0].name = 'Andorinha'; await show(lead); must(!/Boa Viagem/.test(await text('.talk')), await text('.talk')); must(/Andorinha is not one/.test(await page.eval(`window.cc.app.t('licence.noShip')`)), 'the licence speaks of the old name');

		// Meeting: never ten in ten.
		let met = null;
		for (let trip = 20; !met; trip++) { const s = second('lisbon', { trips: trip }), v = castOff(s, 'london'); if (v.meeting) { meet(s, v); s.sea.meeting.flee = 0.95; met = s; } }
		await page.eval(`(() => { const a = window.cc.app; a.last = {}; a.state = window.load(${JSON.stringify(store(met))}); a.resume(); return 0; })()`);
		await sleep(200); const flee = await text('[data-do=flee]'); must(!/10 times in 10/.test(flee), flee); must(/9 times in 10/.test(flee), `no meeting: ${flee}`);

		// After a lost battle with a mixed cargo the button stays in view.
		const lots = ['wine', 'salt', 'oil', 'cloth', 'clocks', 'glass', 'saffron', 'cocoa', 'sugar', 'tobacco'].map(good => ({ good, n: 12 }));
		await page.eval(`(() => { const a = window.cc.app; a.go('result', { s: a.state, v: { ...a.state.sea, card: { outcome: 'lost', kind: 'pirate', port: 'salvador', coins: 0, cargo: [], left: 0, lost: ${JSON.stringify(lots)}, sunk: 0, boarded: 0, away: 1, hull: 12, sails: 40 } }, then() {} }); return 0; })()`); await sleep(250); await picture('lost');
		must(await page.eval(`(() => { const b = document.querySelector('.result .btn'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.bottom <= innerHeight && b.contains(e); })()`), 'the button after a lost battle is outside the view');

		// Chart: the list begins under the bar and its last button can be reached.
		await show(second('lisbon')); await page.eval(`window.cc.app.go('map')`); await sleep(300);
		const list = await page.eval(`(() => { const c = document.querySelector('.voyage').getBoundingClientRect(), h = document.querySelector('.voyage h2').getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect(), b = document.querySelector('.voyage .go .btn'); b.scrollIntoView({ block: 'nearest' }); const g = b.getBoundingClientRect(), hit = document.elementFromPoint(g.x + g.width / 2, g.y + g.height / 2); return { top: c.top >= bar.bottom - 6 && h.top >= bar.bottom - 6, foot: !!hit && b.contains(hit) }; })()`);
		must(list.top, 'the list of ports runs under the bar'); must(list.foot, 'the button under the list cannot be pressed'); await picture('chart');

		// A card that is shown once: it waits, says so, and opens after three seconds however often one taps.
		await page.eval(`(() => { const a = window.cc.app; a.state.story2.card = 'start'; a.go('port'); return 0; })()`);
		const spot = await page.eval(`(() => { const b = document.querySelector('.s-tale .btn'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, getComputedStyle(b).filter]; })()`);
		must(await page.eval(`document.getElementById('game').hasAttribute('data-wait')`), 'no sign that the card waits'); await sleep(250); await picture('card');
		const begun = Date.now(); let left = 0, taps = 0;
		while (!left && Date.now() - begun < 6000) { for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: spot[0], y: spot[1], button: 'left', clickCount: 1 }); taps++; await sleep(90); if (await page.eval(`!window.cc.app.state.story2.card`)) left = Date.now() - begun; }
		must(left > 1200 && left < 3600, `the card left after ${left} ms and ${taps} taps`);

		bad.push(...page.problems); await page.close(); failed += bad.length;
		console.log(`${bad.length ? 'FAIL' : 'PASS'} ${width}x${height}`); for (const x of bad) console.log(`     ${x}`);
	}
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
if (failed) process.exitCode = 1;
