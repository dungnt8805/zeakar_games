// The real page, following only "Next" and the red button behind it, through the paying beats to the last card: Annika, Inês and Thomas.
// Every "Next" has to change something. node scripts/crowns-cargo/tests/follow.browser.mjs [captain, or - for all] [folder for pictures]
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { load, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { note } from '../../../public/playable/crowns-cargo/sys/market.js';
import { book } from '../../../public/playable/crowns-cargo/sys/saga.js';
import { campaign } from './campaign.mjs';
import { watched } from './unfilled.mjs';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), ONE = process.argv[2] === '-' ? undefined : process.argv[2], OUT = process.argv[3];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
const server = createServer((request, response) => {
	const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
	if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
	response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`;
// from = the beat where the page takes over; picks = the choices that bring a debt; pays = the debts that have to be paid on the way
const GAMES = [{ who: 'annika', from: 'uncle', picks: ['break', 'purse'], pays: ['price', 'purse', 'last'], size: [360, 640] }, { who: 'ines', from: 'threads', picks: [], pays: ['names'], size: [1280, 720] }, { who: 'thomas', from: 'court', picks: ['widows'], pays: ['widows'], size: [740, 360] },
	// the purse is too small: Annika pays with every coin and has to find the rest, Inês has to earn it first
	{ who: 'annika', name: 'annika-poor', from: 'last', picks: [], pays: ['last'], parts: 2, start: { at: 'amsterdam', coins: 1979, cargo: { porcelain: { n: 56, paid: 2400 }, copperware: { n: 100, paid: 3300 } } }, size: [360, 640] },
	{ who: 'ines', name: 'ines-poor', from: 'names', picks: [], pays: ['names'], start: { at: 'lisbon', coins: 250, cargo: { pepper: { n: 40, paid: 700 } } }, size: [740, 360] }];

/** A save of a whole game, made on the day when this beat has begun. */
function saveAt(who, beat, seed) {
	let text = null;
	campaign(seed, who, { watch: (s, step) => { if (!text && step && book(s)?.story.id === beat && book(s).story.stage === 'active') text = store({ ...s, log: undefined, watch: undefined }); } });
	return text;
}
async function play(browser, { who, name: id = who, from, picks, pays, parts = 1, start = null, size: [width, height] }) {
	let text = saveAt(who, from, 7000);
	if (start) { const s = Object.assign(load(text), start); if (s.folk) s.folk.rest = 0; s.jobs = []; s.loan = null; note(s); text = store(s); }
	const name = `milaan.crownsCargo.save.${who}`, at = `${id} ${width}x${height}`, log = [], paid = {}, started = Date.now();
	const page = await browser.page({ width, height, before: `if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('${name}', ${JSON.stringify(text)}); localStorage.setItem('milaan.crownsCargo.captain', '${who}'); }` });
	const save = async () => load(await page.eval(`localStorage.getItem('${name}')`)), facts = s => JSON.stringify([s.at, s.day, s.trips, s.coins, s.cargo, s.ships, s.stores, s.loan, s.jobs, s.quest, s.saga, s.story2, s.licence, s.officers]);
	const place = () => page.eval(`document.getElementById('game')?.dataset.screen ?? ''`), quiet = () => page.until(`!document.getElementById('game').dataset.quiet`, 3000);
	const has = css => page.eval(`[...document.querySelectorAll(${JSON.stringify(css)})].some(e => !e.disabled && e.getClientRects().length)`);
	const press = async css => { await quiet(); if (!await page.click(`[...document.querySelectorAll(${JSON.stringify(css)})].find(e => !e.disabled && e.getClientRects().length)`)) throw new Error(`nothing to press: ${css} on ${await place()}`); await sleep(120); };
	const picture = async what => { if (OUT) writeFileSync(path.join(OUT, `follow-${id}-${what}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
	let last = '', why = '', voyages = 0, ended = false;
	try {
		await page.goto(url); await page.until(`document.querySelector('.choices button')`, 15000); await sleep(300); await press('[data-do=go]'); await sleep(900);
		for (const end = Date.now() + 25 * 60_000; Date.now() < end && !ended && !page.problems.length;) {
			const where = await place();
			if (where === 'tale') {
				if (await page.eval(`document.querySelector('.tale')?.dataset.story`) === 'end') { ended = true; await picture('end'); await press('[data-do=on]'); await sleep(500); if (await place() !== 'port' || !await has('.next')) why = 'no "Next" after the last card'; break; }
				if (await has('[data-do=ask]')) { await press('[data-do=ask]'); await press('[data-do=pick]'); }
				await press('[data-do=on]');
			} else if (where === 'port') {
				if (await page.eval(`!!document.querySelector('.s-port').dataset.sheet`)) await press('[data-do=close]');
				const [key, go, arg] = (await page.eval(`document.querySelector('.s-port').dataset.next`)).split(' '), s = await save(), now = facts(s), story = s.saga?.story;
				if (now === last) { why = `"${await page.eval(`document.querySelector('.next').innerText`)}" in ${s.at} changed nothing`; await picture('stopped'); break; }
				last = now; log.push(`${s.at} ${key}`);
				await press('.next'); await sleep(250);
				if (go === 'map') {
					if (await place() !== 'map') throw new Error('no chart');
					if (!await has('[data-do=sail]')) await press('.offers button:has(.pennant)');
					const pick = await page.eval(`document.querySelector('.voyage').dataset.pick`); if (pick !== arg) throw new Error(`"Next" says ${arg}, the chart ${pick}`);
					await press('[data-do=sail]'); voyages++; await sleep(500); continue;
				}
				if (await page.eval(`document.querySelector('.s-port').dataset.sheet`) !== go) throw new Error(`"Next" opens no ${go}`);
				if (key === 'step.pay') {
					if (!await has('.pays2 .red')) { why = 'a room without a button to pay'; await picture('stopped'); break; }
					await press('.pays2 .red'); (paid[story.id] ??= []).push(s.coins - (await save()).coins); continue;
				}
				if (go === 'market') {
					if (await has('[data-act=by][data-n=most][aria-checked=false]')) await press('[data-act=by][data-n=most]');
					const act = `[data-act=${/sell/i.test(key) ? 'sell' : 'buy'}][data-good=${arg}]`; await press(act); await sleep(100);
					if (facts(await save()) === now && await has(act)) await press(act); // goods that a job waits for ask once more
				} else if (go === 'governor') {
					const wanted = picks.map(k => `[data-key=${k}]`).join(',');
					for (let i = 0; i < 3 && await place() === 'port' && facts(await save()) === now; i++) await press(wanted && await has(wanted) ? wanted : key === 'next.job' ? '[data-act=hand]' : await has('[data-act=report]') ? '[data-act=report]' : '[data-k=main], .sheet .red');
				} else if (go === 'shipyard' && key === 'next.sellShip') { await press('[data-act=sell]'); await press('[data-act=yes]'); }
				else if (go === 'shipyard' && arg && await has(`[data-act=${arg}]`)) await press(`[data-act=${arg}]`);
				else if (go === 'warehouse') await press(await has('[data-act=in]') ? '[data-act=in]' : '[data-act=key]');
				else { await press('.sheet .red'); if (await has('[data-act=yes]')) await press('[data-act=yes]'); }
			} else if (where === 'voyage') { if (await has('[data-do=fast]')) await press('[data-do=fast]').catch(() => {}); await sleep(250); }
			else if (where === 'meeting') { await press(await has('[data-do=show]') ? '[data-do=show]' : '[data-do=fight]').catch(() => {}); await sleep(300); }
			else if (where === 'battle') {
				await page.eval(`(() => { const on = e => e && e.offsetParent && e.getAttribute('aria-disabled') !== 'true' && !e.disabled; const go = [...document.querySelectorAll('.cb button')].find(b => on(b) && b.textContent.trim() === 'Go on'); if (go) return go.click();
					const help = document.querySelector('.cb-shot[data-help=true]'); if (on(help)) return help.click(); const board = document.querySelectorAll('.cb-order')[1]; if (on(board)) board.click(); })()`).catch(() => {});
				await sleep(350);
			} else if (await has('[data-do=on]')) await press('[data-do=on]').catch(() => {});
			else await sleep(150);
		}
	} catch (error) { why = error.message; await picture('stopped').catch(() => {}); }
	for (const beat of pays) if ((paid[beat]?.length ?? 0) < parts) why ||= `${beat} was paid ${paid[beat]?.length ?? 0} times`;
	const fine = ended && !why && !page.problems.length; if (!fine) process.exitCode = 1;
	console.log(`${fine ? 'PASS' : 'FAIL'} ${at}: from ${from} ${ended ? 'to the last card' : `stopped at ${await place()}`}, ${log.length} times "Next", ${voyages} voyages, paid ${JSON.stringify(paid)}, ${Math.round((Date.now() - started) / 1000)} s ${why} ${page.problems.join(' | ')}`);
	if (!fine) console.log(`     ${log.slice(-12).join(' | ')}`);
	await page.close();
}
const browser = watched(await launch());
try { await Promise.all(GAMES.filter(g => !ONE || (g.name ?? g.who) === ONE).map(g => play(browser, g))); }
finally { await browser.close(); server.closeAllConnections(); server.close(); }
