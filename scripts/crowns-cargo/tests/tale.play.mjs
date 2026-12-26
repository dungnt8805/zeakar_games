// Plays the story of Inês, Thomas or Marco from the first to the last card in headless Chrome: real clicks, real voyages, real battles. It does what "Next" says, like somebody who follows every hint.
// At every card it keeps the save in the folder (<captain>-<nn>-<card>.save); FROM=<file> goes on from such a save instead of day 1.
// node scripts/crowns-cargo/tests/tale.play.mjs <ines | thomas | marco> [folder for pictures, or -] [width: 1280 | 360 | 740] [seed] [choices, e.g. court=widows,iron=mount]
import './tale.swap.mjs';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { GAME } from './tale.switch.mjs';
import { load } from '../../../public/playable/crowns-cargo/sys/game.js';

const [, , who = 'thomas', OUT = '-', wide = '1280', seed = '11', wishes = ''] = process.argv, width = Number(wide), height = { 1280: 720, 360: 640, 740: 360 }[width], CHOICE = Object.fromEntries(wishes.split(',').filter(Boolean).map(x => x.split('=')));
if (OUT !== '-' && !existsSync(OUT)) mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
/** Plays on a copy of the game, so that nobody can change a file under a long run. */
const COPY = mkdtempSync(path.join(tmpdir(), 'cc-play-')) + path.sep; cpSync(GAME, COPY, { recursive: true }); process.on('exit', () => rmSync(COPY, { recursive: true, force: true }));
const server = createServer((request, response) => {
	const file = path.join(COPY, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
	if (!file.startsWith(COPY) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
	response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`, first = process.env.FROM ? readFileSync(process.env.FROM, 'utf8') : null, KEY = `milaan.crownsCargo.save.${who}`;

/** What is wrong with the layout now: sideways scrolling, small targets, buttons outside, text under 14 px. */
const LAYOUT = `(() => { const bad = [], seen = e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); };
	if (document.documentElement.scrollWidth > innerWidth) bad.push('scrolls sideways');
	for (const e of document.querySelectorAll('.screen button:not([tabindex="-1"])')) { if (!seen(e)) continue; const r = e.getBoundingClientRect(), name = (e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 24);
		if (r.width < 43.5 || r.height < 43.5) bad.push('small: ' + name); if (!e.closest('[data-scroll], .chart') && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1)) bad.push('outside: ' + name); if (e.scrollWidth > e.clientWidth + 3 && !e.closest('.chart')) bad.push('cut: ' + name); }
	for (const e of document.querySelectorAll('.screen *')) if (seen(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14) bad.push('tiny: ' + e.textContent.slice(0, 20));
	return [...new Set(bad)]; })()`;

/** One round of thought in a battle: the marked button if there is one, otherwise boarding, mending, Round. */
const FIGHT = `(() => { const on = e => e && e.offsetParent && e.getAttribute('aria-disabled') !== 'true' && !e.disabled, all = [...document.querySelectorAll('.cb button')], go = all.find(b => on(b) && b.textContent.trim() === 'Go on'); if (go) return go.click();
	const help = all.find(b => on(b) && b.dataset.help === 'true'); if (help) return help.click();
	const [repair, board] = document.querySelectorAll('.cb-order'); if (on(board)) return board.click();
	if (!document.querySelector('.cb-plate[data-state=plan]')) { const round = document.querySelector('.cb-shot'); if (round && round.getAttribute('aria-checked') !== 'true') round.click(); const hull = parseInt(document.querySelector('.cb').innerText.match(/(\\d+)%/)?.[1] ?? '100'); if (hull < 60 && on(repair)) repair.click(); } })()`;

/** Words of Inês on the screen of somebody else; what another captain in the tavern says may name her. */
const HERS = `(() => { const said = [...document.querySelectorAll('.beside')].map(e => e.innerText); let all = document.querySelector('.screen').innerText; for (const x of said) all = all.replace(x, ''); return all.match(/(?:my|your) father|\\baunt\\b|logbook|Maré Alta|Boa Viagem|our way home|Duarte|Estrela|Tansley|Magpie|Branca|Inês/gi) ?? []; })()`;

const browser = watched(await launch()), page = await browser.page({ width, height, before: `crypto.getRandomValues = a => a.fill(${Number(seed)}); if (!sessionStorage.seeded) { sessionStorage.seeded = 1; ${first ? `localStorage.setItem('${KEY}', ${JSON.stringify(first)}); localStorage.setItem('milaan.crownsCargo.captain', '${who}');` : ''} }` });
/** Errors of the page, without the one that only says that this computer has lost its loudspeaker. */
const faults = () => page.problems.filter(p => !/AudioContext encountered an error from the audio device/.test(p));
const START = Number(process.env.FROM?.match(/-(\d\d)-\w+\.save$/)?.[1] ?? 0);
const notes = new Set(), taken = new Set(), cards = [], logs = new Map(), met = [], battles = [], started = Date.now(); let voyages = 0, ended = false, stuck = 0, same = '', lost = {}, tries = 0;
const value = js => page.eval(js), place = () => value(`document.getElementById('game')?.dataset.screen ?? ''`), has = css => value(`(() => { const e = document.querySelector(${JSON.stringify(css)}); return !!e && !e.disabled; })()`), shoot = async name => { if (OUT !== '-') writeFileSync(path.join(OUT, `${who}-${width}-${name}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
const click = async css => { await page.until(`!document.getElementById('game').dataset.quiet`, 4000); if (!await page.click(`document.querySelector(${JSON.stringify(css)})`)) throw new Error(`nothing to press: ${css} on ${await place()}`); };
const look = async (name, once = true) => { if (once && taken.has(name)) return; taken.add(name); await sleep(420); for (const n of await value(LAYOUT)) notes.add(`${name}: ${n}`); const raw = await value(`document.querySelector('.screen').innerText.match(/\\b(?:hale|bellini|move|tale|step|gov|bay|lin|met|sealog|log|next2?|say|hello|from|port|low|good)\\.[a-z0-9.]+/g) ?? []`); for (const r of raw) notes.add(`${name}: raw text ${r}`); if (who !== 'ines' && !/^(card|after|title|choice)/.test(name)) for (const r of (await value(HERS)).filter(r => who !== 'annika' || !/father/i.test(r))) notes.add(`${name}: only Inês can say ${r}`); await shoot(name); };
/** The piece of music that is wanted now, noted where the story asks for silence or might. */
const heard = [], listenTo = async name => { if (who === 'annika') heard.push(`${name}: ${await value(`import(new URL('fx/music.js', location.href)).then(m => String(m.music.wanted))`)}`); };
const saved = async () => load(await value(`localStorage.getItem('${KEY}')`));
try {
	await page.goto(url); if (!await page.until(`document.querySelector('.choices button')`, 20000)) throw new Error(`no title: ${faults()}`); await sleep(600); await look('title');
	if (first) await click('[data-do=go]'); else { await click('[data-do=fresh]'); await sleep(400); await click(`[data-do=pick][data-id=${who}]`); await look('choice'); await click('[data-do=sail]'); }
	if (!await page.until(`document.getElementById('game').dataset.screen !== 'title'`, 20000)) throw new Error('the voyage does not begin');
	for (const end = Date.now() + 80 * 60_000; Date.now() < end && !faults().length;) {
		const where = await place();
		if (where !== 'voyage' && where !== 'battle') { const now = await value(`document.querySelector('.screen').innerText`); stuck = now === same ? stuck + 1 : 0; same = now; if (stuck > 14) throw new Error(`stuck on ${where}`); }
		if (where === 'tale' || where === 'lin') {
			const card = await value(`document.querySelector('.tale').dataset.story`); await look(`card-${String(START + cards.length).padStart(2, '0')}-${card}`, false); if (OUT !== '-') writeFileSync(path.join(OUT, `${who}-${String(START + cards.length).padStart(2, '0')}-${card}.save`), await value(`localStorage.getItem('${KEY}')`) ?? ''); await listenTo(`card ${card}`); cards.push(card);
			if (card === 'end' && /end of the story of/i.test(await value(`document.querySelector('.screen').innerText`))) { ended = true; await click('[data-do=on]'); await sleep(400); await look('after-the-end'); break; }
			if (await has('[data-do=ask]')) { await click('[data-do=ask]'); const id = Object.keys(CHOICE).find(k => CHOICE[k] && card === k); await click(id ? `[data-key=${CHOICE[id]}]` : '[data-do=pick]'); }
			await click('[data-do=on]');
		} else if (where === 'title') await click('[data-do=go]');
		else if (where === 'story' || where === 'end') { await look(`${where}-${await value(`document.querySelector('.tale')?.dataset.story ?? ''`)}`); await click('[data-do=on]'); }
		else if (where === 'port') {
			const [key, go, arg] = (await value(`document.querySelector('.s-port').dataset.next`)).split(' '), sheet = await value(`document.querySelector('.s-port').dataset.sheet ?? ''`), at = await value(`document.querySelector('.port').dataset.port`);
			if (!sheet) { await look(`port-${at}`); await click(`.next`); continue; }
			await look(`${sheet}-${sheet === 'governor' ? `${at}-${key}` : at}`);
			if (go !== sheet) { await click('[data-k=close]'); continue; }
			if (sheet === 'governor') {
				await listenTo(`governor ${at} ${key}`);
				const ways = await value(`[...document.querySelectorAll('.options [data-key]:not(:disabled)')].map(b => b.dataset.key)`), s = ways.length ? await saved() : null, want = s && CHOICE[s.saga?.story.id];
				if (key === 'step.jobs' && await has('.offer:has(.pennant)')) { await click('.offer:has(.pennant)'); await look('job-of-next'); await click('[data-act=take]'); }
				else if (await has('[data-act=report][data-key][data-k=main]')) await click('[data-act=report][data-key][data-k=main]'); // the debt is signed
				else if (ways.length) await click(`[data-key=${ways.includes(want) ? want : ways[0]}]`);
				else if (await has('.pays2 .red')) await click('.pays2 .red');
				else if (key === 'next.job' && await has('[data-act=hand]')) await click('[data-act=hand]');
				else if (await has('[data-k=main]')) await click('[data-k=main]');
				else if (await has('[data-act=quick]')) await click('[data-act=quick]');
				else await click('[data-k=close]');
			} else if (sheet === 'tavern') { await click(`[data-act=who][data-id=${arg}]`).catch(() => {}); if (await has('[data-act=hire]')) await click('[data-act=hire]'); else if (await has('[data-act=round]')) await click('[data-act=round]'); await sleep(1100); }
			else if (sheet === 'shipyard') {
				if (/ship$/i.test(key) && !/sell/i.test(key)) { await click('[data-act=view][data-id=sale]'); const type = await value(`(window.cc?.app, document.querySelector('.s-port').dataset.next)`); await click(`[data-act=buy][data-id=fluyt]`); await click('[data-act=yes]'); void type; }
				else if (/sellShip/.test(key)) { await click('[data-act=sell].red'); await click('[data-act=yes]'); }
				else if (await has('.sale') && await has('[data-act=buy].red')) { await click('[data-act=buy].red'); await click('[data-act=yes]'); }
				else await click(await has('.jobs .red') ? '.jobs .red' : `[data-act=${key.startsWith('next.repair') && await has('[data-act=repairAll]') ? 'repairAll' : ['guns', 'hull', 'hold'].includes(arg) ? arg : 'repair'}]`);
			} else if (sheet === 'market') {
				if (await has('[data-act=by][data-n=most][aria-checked=false]')) await click('[data-act=by][data-n=most]');
				const red = await value(`(() => { const b = document.querySelector('.good .btn.red:not(:disabled)'); return b ? b.dataset.act : null; })()`);
				await click(red ? '.good .btn.red' : `[data-act=${/sell/i.test(key) ? 'sell' : 'buy'}][data-good=${arg}]`);
			} else if (sheet === 'warehouse') await click(await has(`[data-act=in][data-good=${arg}]`) ? `[data-act=in][data-good=${arg}]` : await has('.sheet .red') ? '.sheet .red' : '[data-act=key]'); else await click('[data-k=close]');
		} else if (where === 'map') {
			await look('map');
			if (await value(`!!document.querySelector('.voyage').dataset.pick`)) { await look(`plan-${await value(`document.querySelector('.voyage').dataset.pick`)}`); await click('[data-do=sail]'); voyages++; }
			else await value(`(document.querySelector('.offers .pennant')?.closest('button') ?? document.querySelector('.offers button')).click()`);
		} else if (where === 'voyage') { await sleep(700); const line = await value(`document.querySelector('#log')?.textContent ?? ''`); if (line) logs.set(line, (logs.get(line) ?? 0) + 1); if (voyages % 6 === 1) await look(`voyage-${voyages}`); if (await has('[data-do=fast]')) await value(`document.querySelector('[data-do=fast]')?.click()`); await sleep(250); }
		else if (where === 'meeting') {
			const hail = await value(`document.querySelector('.meet').innerText`), told = await value(`!!document.querySelector('.told')`); if (told) { met.push(hail.split('\n').slice(0, 3).join(' ')); await look(`story-meeting-${met.length}`, false); }
			const quiet = /quiet|depths|harbours|coast/.test((await saved()).saga?.story.id ?? ''), n = lost[hail] ?? 0;
			const weak = !told && /Poor|Very poor/.test(await value(`document.querySelector('.screen').innerText`)), out = weak && (await has('[data-do=pay]') ? '[data-do=pay]' : await has('[data-do=flee]') ? '[data-do=flee]' : null); // a sensible captain does not fight every battle
			if (out) await click(out); else if (told && n > 1 && await has('[data-do=show], [data-do=toll]')) await click('[data-do=show], [data-do=toll]'); else if (quiet && await has('[data-do=pay]')) await click('[data-do=pay]'); else { lost[hail] = n + 1; await click('[data-do=fight]'); }
		} else if (where === 'battle') { const began = Date.now(); await sleep(1200); await look(`battle-${battles.length}`, false); while (await place() === 'battle' && Date.now() - began < 240_000) { await value(FIGHT).catch(() => {}); await sleep(300); } battles.push(Math.round((Date.now() - began) / 1000)); }
		else if (where === 'result') { await look(`result-${battles.length}`, false); await click('[data-do=on]'); }
		else await sleep(100);
	}
} catch (error) { notes.add(error.message); await shoot('stopped').catch(() => {}); }
const s = await saved().catch(() => null);
console.log(`${ended && !faults().length && !notes.size ? 'PASS' : 'FAIL'} ${who} ${width}x${height} seed ${seed}: ${ended ? 'last card' : `stopped at ${await place()} in ${s?.saga?.story.id}`}, day ${s?.day}, ${s?.coins} coins, ${voyages} voyages, ${battles.length} battles (${battles.join('+')} s), ${Math.round((Date.now() - started) / 1000)} s`);
console.log(`cards: ${cards.join(' ')}`); for (const m of met) console.log(`met: ${m}`); if (heard.length) console.log(`music: ${heard.join(', ')}`); console.log('log:'); for (const [l, n] of logs) console.log(`  ${n}x ${l}`);
for (const n of [...notes, ...faults()]) console.log(`!! ${n}`);
await browser.close(); server.closeAllConnections(); server.close(); process.exit(ended && !faults().length && !notes.size ? 0 : 1);
