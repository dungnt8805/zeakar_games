// Owned by QA. G6-09: size, and a cold load over HTTP/2 with gzip at 4 Mbps, 100 ms latency, processor 4 times slower: a button works within 2 s.
// G6-10: 45 s of battle at 360x640, two pixels per point, processor 4 times slower: median at least 55 frames a second, 95 of 100 frames within 20 ms; after 20 battles less than 10 MB more memory.
// node scripts/haggle-harbor/e2e/speed.mjs [--part load|frames|memory]. Run it alone: anything else on the machine makes it slower.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createSecureServer } from 'node:http2';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { ROOT } from '../lib/paths.mjs';
import { atSea } from '../lib/rig.mjs';

const part = process.argv[2] === '--part' ? process.argv[3] : '', { check, end } = report('speed'), PUBLIC = path.join(ROOT, 'public'), GAME = process.env.HH_GAME ? path.resolve(process.env.HH_GAME) : path.join(PUBLIC, 'playable/haggle-harbor'), browser = await launch();
const middle = (list, share = 0.5) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))], shown = id => `Boolean(document.querySelector('[data-screen="${id}"]')?.getClientRects().length)`;
if (!part || part === 'load') {
	const files = readdirSync(GAME, { recursive: true }).map(f => path.join(GAME, f)).filter(f => statSync(f).isFile()), raw = files.reduce((n, f) => n + statSync(f).size, 0), packed = files.reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0);
	console.log(`     ${files.length} files, ${(raw / 1024).toFixed(1)} KB, ${(packed / 1024).toFixed(1)} KB after gzip`); check('G6-09', 'size: at most 750 KB, 300 KB after gzip', raw <= 750 * 1024 && packed <= 300 * 1024);
	// a certificate for this run only
	const folder = mkdtempSync(path.join(os.tmpdir(), 'hh-qa-cert-')), ssl = [process.env.OPENSSL, 'C:/Program Files/Git/mingw64/bin/openssl.exe', 'C:/Program Files/Git/usr/bin/openssl.exe'].find(f => f && existsSync(f)) ?? 'openssl';
	execFileSync(ssl, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', path.join(folder, 'k.pem'), '-out', path.join(folder, 'c.pem')], { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
	const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
	const server = createSecureServer({ key: readFileSync(path.join(folder, 'k.pem')), cert: readFileSync(path.join(folder, 'c.pem')) }, (request, response) => { const asked = decodeURIComponent(new URL(request.url, 'https://localhost').pathname), base = '/playable/haggle-harbor/', inGame = asked.startsWith(base), file = inGame ? path.join(GAME, asked.slice(base.length)) : path.join(PUBLIC, asked); if (!file.startsWith(inGame ? GAME : PUBLIC) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(request.url === '/favicon.ico' ? 204 : 404); response.end(); return; } response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-encoding': 'gzip' }); response.end(gzipSync(readFileSync(file))); });
	await new Promise(done => server.listen(0, '127.0.0.1', done)); rmSync(folder, { recursive: true, force: true }); const times = [], used = new Set(), out = [];
	for (let n = 0; n < 5; n++) {
		// Ready = the main button of the title is there and takes a press: pressed as soon as it can be seen, counted until the next screen stands.
		const page = await browser.page({ width: 360, height: 640, before: 'window.__ready = 0; new MutationObserver(() => { if (!__ready && document.querySelector("[data-screen=screen_title] [data-action=new-game]")?.getClientRects().length) __ready = performance.now(); }).observe(document, { subtree: true, childList: true, attributes: true });' });
		await page.cdp('Security.enable'); await page.cdp('Security.setIgnoreCertificateErrors', { ignore: true }); await page.cdp('Network.setCacheDisabled', { cacheDisabled: true }); await page.cdp('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 4e6 / 8, uploadThroughput: 4e6 / 8 }); await page.cdp('Emulation.setCPUThrottlingRate', { rate: 4 });
		await page.goto(`https://127.0.0.1:${server.address().port}${GAME_URL}`); const at = await page.until('window.__ready', 20_000); if (!at) { out.push('never ready'); break; } times.push(at); (await page.eval('[...new Set(performance.getEntriesByType("resource").map(e => e.nextHopProtocol))]')).forEach(p => used.add(p));
		if (!await page.click('document.querySelector("[data-screen=screen_title] [data-action=new-game]")') || !await page.until(shown('screen_captain_select'), 5000)) out.push('the button does not work'); await page.close();
	}
	console.log(`     button on the screen after ${times.map(t => Math.round(t)).join(', ')} ms, protocol ${[...used]}`); if (![...used].every(p => p === 'h2')) out.push(`not HTTP/2: ${[...used]}`); if (!times.length || middle(times) > 2000) out.push(`median ${Math.round(middle(times))} ms, the limit is 2000`); check('G6-09', 'cold load, 4 Mbps, 100 ms, processor 4 times slower', out); server.close();
}
const fight = seed => { const s = atSea(M.makeState({ quest: 'q_ch2_02', seed, coins: 200, shipId: 'swallow_runner', cargo: { sea_salt: { qty: 4, cost: 40 } } }), 'lotus_float', 'battle', 'reef_raider'); s.voyage.encounter.choiceId = 'enc_fight'; s.flags.metRaider = true; s.flags.seenHeavyHint = true; return s; };
const site = await serve(), open = async (seed = 1) => { const page = await browser.page({ width: 360, height: 640 }); await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=${seed}&lang=en`); await page.until('window.__hh && __hh.ready.then(() => true)', 20_000); return page; };
const start = async (page, seed, stance = 1) => { await page.eval(`__hh.setState(${JSON.stringify(fight(seed))})`); if (!await page.until(shown('screen_battle'), 10_000)) throw new Error('no battle'); await sleep(500); await page.click(`document.querySelectorAll('[data-screen="screen_battle"] [role="radio"]')[${stance}]`); };
if (!part || part === 'frames') {
	const page = await open(), out = [];
	try {
		await page.cdp('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 2, mobile: false }); await page.cdp('Emulation.setCPUThrottlingRate', { rate: 4 }); const gaps = [];
		for (let seed = 1; gaps.reduce((n, g) => n + g, 0) < 45_000 && seed < 12; seed++) {
			await start(page, seed); await page.eval('window.__gaps = []; { let last = 0; const step = t => { if (!document.querySelector("[data-screen=screen_battle]")) return; if (last) __gaps.push(t - last); last = t; requestAnimationFrame(step); }; requestAnimationFrame(step); }');
			for (let n = 0; n < 60 && await page.eval(shown('screen_battle')); n++) { await page.key(`Digit${4 + n % 3}`, undefined, { fast: true }); if (n % 5 === 4) await page.key(`Digit${1 + n % 2}`, undefined, { fast: true }); await sleep(700); if (await page.eval('__gaps.reduce((a, b) => a + b, 0)') + gaps.reduce((n2, g) => n2 + g, 0) > 45_500) break; }
			gaps.push(...await page.eval('__gaps')); await page.eval('void __hh.goTo("screen_title")'); await sleep(200);
		}
		const mid = middle(gaps), late = middle(gaps, 0.95), good = gaps.filter(g => g <= 20).length / gaps.length; console.log(`     ${gaps.length} frames in ${(gaps.reduce((a, b) => a + b, 0) / 1000).toFixed(1)} s, median ${(1000 / mid).toFixed(1)} a second, 95 of 100 within ${late.toFixed(1)} ms, ${(good * 100).toFixed(1)}% within 20 ms, longest ${Math.max(...gaps).toFixed(0)} ms`);
		if (1000 / mid < 55) out.push('median below 55 a second'); if (late > 20) out.push('95 of 100 frames take more than 20 ms');
	} catch (e) { out.push(String(e.message)); }
	check('G6-10', 'frames in 45 s of battle, processor 4 times slower', [...out, ...page.problems]); await page.close();
}
if (!part || part === 'memory') {
	const page = await open(), out = [], heap = async () => { await page.eval('void __hh.goTo("screen_title")'); await sleep(1200); await page.eval('__hh.events.length = 0; __hh.audioLog.length = 0'); for (let i = 0; i < 3; i++) { await page.cdp('HeapProfiler.collectGarbage'); await sleep(150); } return (await page.cdp('Runtime.getHeapUsage')).usedSize / 1048576; };
	try {
		const battle = async seed => { await start(page, seed, seed % 2); for (let n = 0; n < 60 && await page.eval(shown('screen_battle')); n++) { await page.eval('__hh.stepBattle(20)'); await sleep(60); } if (!await page.until(shown('screen_result'), 15_000)) throw new Error(`battle ${seed} does not end`); await sleep(400); };
		await battle(1); const before = await heap(); for (let seed = 2; seed <= 21; seed++) await battle(seed); const after = await heap(); console.log(`     ${before.toFixed(2)} MB, after 20 more battles ${after.toFixed(2)} MB`); if (after - before >= 10) out.push(`${(after - before).toFixed(1)} MB more`);
	} catch (e) { out.push(String(e.message)); }
	check('G6-10', 'memory after 20 battles', [...out, ...page.problems]); await page.close();
}
await browser.close(); await site.close(); end();
