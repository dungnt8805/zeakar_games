// Owned by QA. Static server plus headless Chrome over the DevTools protocol. No packages.
// Closes only the Chrome process it started and removes its temporary profile. Profiles of killed runs go at a later launch().
import { spawn } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { GAME, PUBLIC, ROOT, read } from './paths.mjs';

export const sleep = ms => new Promise(done => setTimeout(done, ms));
export const FRAMES = [[318, 478], [360, 640], [740, 312], [740, 360], [1280, 720]];
export const GAME_URL = '/playable/haggle-harbor/index.html';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
const BROWSERS = [
	process.env.CHROME_PATH,
	'C:/Program Files/Google/Chrome/Application/chrome.exe',
	'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
	'/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

/** The sandbox the site really gives first-party games. */
export function siteSandbox() {
	const found = read(path.join(ROOT, 'src/site/data/arcade.ts')).match(/FIRST_PARTY_SANDBOX = '([^']+)'/);
	if (!found) throw new Error('FIRST_PARTY_SANDBOX not found in src/site/data/arcade.ts');
	return found[1];
}

/** @param {{rewrite?: (urlPath: string, text: string) => string}} [options] rewrite changes a served text file, to inject faults */
export async function serve({ rewrite } = {}) {
	const server = createServer((request, response) => {
		const url = new URL(request.url, 'http://localhost');
		const send = (status, type, body) => { response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); response.end(body); };
		if (url.pathname === '/favicon.ico') return send(204, 'image/x-icon', '');
		if (url.pathname === '/__host.html') {
			return send(200, MIME['.html'], `<!DOCTYPE html><title>host</title><body style="margin:0"><button id="host">host</button><div style="height:1500px"></div>
<iframe id="game" style="width:360px;height:640px" sandbox="${siteSandbox()}" src="${GAME_URL}${url.search}"></iframe><div style="height:1500px"></div>`);
		}
		const base = GAME_URL.replace('index.html', ''), asked = decodeURIComponent(url.pathname), inGame = asked.startsWith(base), file = inGame ? path.join(GAME, asked.slice(base.length)) : path.join(PUBLIC, asked); // HH_GAME reaches the browser too
		if (!file.startsWith(inGame ? GAME : PUBLIC) || !existsSync(file) || !statSync(file).isFile()) return send(404, 'text/plain', 'not found');
		const type = MIME[path.extname(file)];
		if (rewrite && type) return send(200, type, rewrite(url.pathname, readFileSync(file, 'utf8')));
		return send(200, type ?? 'application/octet-stream', readFileSync(file));
	});
	await new Promise(done => server.listen(0, '127.0.0.1', done));
	return { origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(done => { server.closeAllConnections(); server.close(done); }) };
}

/** In every profile: the script that made it, and when. A folder without this file is never touched. */
const MARK = 'hh-qa-owner.json', HOUR = 3_600_000;
/** Tries again for a while: after the exit of the browser its helpers and the virus scanner hold files a little longer. The marker goes last, so that a rest is still known as ours. */
async function removeProfile(profile, limitMs) {
	for (const end = Date.now() + limitMs; ;) {
		try {
			for (const name of readdirSync(profile)) if (name !== MARK) rmSync(path.join(profile, name), { recursive: true, force: true });
			rmSync(profile, { recursive: true, force: true }); return true;
		} catch { if (!existsSync(profile)) return true; if (Date.now() > end) return false; await sleep(250); }
	}
}
function runs(pid) { try { process.kill(pid, 0); return true; } catch (error) { return error.code !== 'ESRCH'; } } // signal 0 only asks
/** Removes profiles in the temp folder that carry the marker, are older than an hour and whose script no longer runs. */
async function removeOldProfiles() {
	const end = Date.now() + 15_000;
	for (const name of readdirSync(os.tmpdir())) {
		if (Date.now() > end) return; // the rest at the next launch
		if (!/^hh-qa-\w{6}$/.test(name)) continue;
		const profile = path.join(os.tmpdir(), name); let owner;
		try { if (!lstatSync(profile).isDirectory()) continue; owner = JSON.parse(readFileSync(path.join(profile, MARK), 'utf8')); } catch { continue; }
		if (!Number.isInteger(owner?.pid) || owner.pid <= 0 || !Number.isFinite(owner.started) || Date.now() - owner.started < HOUR || runs(owner.pid)) continue;
		await removeProfile(profile, 2000);
	}
}

export async function launch() {
	const exe = BROWSERS.find(p => p && existsSync(p));
	if (!exe) throw new Error('No Chromium browser found; set CHROME_PATH');
	await removeOldProfiles();
	const profile = mkdtempSync(path.join(os.tmpdir(), 'hh-qa-'));
	writeFileSync(path.join(profile, MARK), JSON.stringify({ pid: process.pid, started: Date.now() }));
	const child = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
		'--disable-background-networking', '--disable-component-update', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
	const exited = new Promise(done => child.once('exit', done));
	const cleanUp = async () => {
		if (child.exitCode === null && child.signalCode === null) { child.kill(); await Promise.race([exited, sleep(5000)]); }
		if (!await removeProfile(profile, 20_000)) console.error(`temporary profile not removed, a later launch tries again: ${profile}`);
	};
	const endpoint = await new Promise((done, fail) => {
		let text = '';
		child.stderr.on('data', chunk => { text += chunk; const m = text.match(/DevTools listening on (ws:\S+)/); if (m) done(m[1]); });
		child.once('exit', status => fail(new Error(`browser exited early (${status})`)));
		setTimeout(() => fail(new Error('browser did not start in 20 s')), 20_000).unref();
	}).catch(async error => { await cleanUp(); throw error; });
	const socket = new WebSocket(endpoint);
	await new Promise((done, fail) => { socket.onopen = done; socket.onerror = () => fail(new Error('DevTools socket failed')); });
	let id = 0;
	const waiting = new Map(), sessions = new Map();
	socket.onmessage = ({ data }) => {
		const message = JSON.parse(data);
		if (message.id) {
			const { done, fail } = waiting.get(message.id);
			waiting.delete(message.id);
			if (message.error) fail(new Error(message.error.message)); else done(message.result);
		} else sessions.get(message.sessionId)?.(message);
	};
	const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
		waiting.set(++id, { done, fail });
		socket.send(JSON.stringify({ id, method, params, sessionId }));
	});
	return {
		/** @param {{width?: number, height?: number, before?: string}} [options] before = script that runs ahead of the page's own */
		async page({ width = 360, height = 640, before } = {}) {
			// A context of its own: no storage shared with other pages.
			const { browserContextId } = await send('Target.createBrowserContext');
			const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
			const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
			const cdp = (method, params) => send(method, params, sessionId);
			const problems = [];
			sessions.set(sessionId, ({ method, params }) => {
				if (method === 'Runtime.exceptionThrown') problems.push(`exception: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`);
				if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) problems.push(`console.${params.type}: ${params.args.map(a => a.value ?? a.description).join(' ')}`);
				if (method === 'Log.entryAdded' && params.entry.level === 'error') problems.push(`log: ${params.entry.text} ${params.entry.url ?? ''}`);
				if (method === 'Network.responseReceived' && params.response.status >= 400) problems.push(`HTTP ${params.response.status}: ${params.response.url}`);
				if (method === 'Network.requestWillBeSent' && !/^(http:\/\/127\.0\.0\.1:|data:|blob:|about:)/.test(params.request.url)) problems.push(`outside request: ${params.request.url}`);
				if (method === 'Page.javascriptDialogOpening') { problems.push(`dialog: ${params.type}`); cdp('Page.handleJavaScriptDialog', { accept: false }).catch(() => {}); }
			});
			await Promise.all(['Page', 'Runtime', 'Log', 'Network'].map(d => cdp(`${d}.enable`)));
			await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
			if (before) await cdp('Page.addScriptToEvaluateOnNewDocument', { source: before });
			// The game ignores a press within 350 ms of the one before when the screen changed in between (ui/frame.js). A player who sees the
			// new screen is slower than that, so key() and click() wait for it; without a change of screen they do not wait.
			let pressedAt = 0, place = '', lastKey = '';
			const where = () => page.eval('[...document.querySelectorAll("[data-screen], [data-overlay]")].map(e => e.dataset.screen ?? e.dataset.overlay).join()').catch(() => '');
			// Enter or Space twice in a row also waits: a screen may have moved the focus to a costly button in between (ARCHITECTURE section 7, moved()).
			// A new conversation takes no press for its first 400 ms, counted from 160 ms after the one before was closed (ARCHITECTURE section 7), so a later one gets 160 ms more here. Seen here first, so the wait is never too short.
			const talkLeft = () => page.eval(`(() => { const all = [...document.querySelectorAll('[data-overlay="overlay_dialogue"]')], seen = window.__talkSeen ??= new WeakMap(); if (!all.length) return 0; if (all.length > 1) return 60; if (!seen.has(all[0])) { seen.set(all[0], performance.now() + (window.__talked ? 160 : 0)); window.__talked = true; } return Math.max(0, 440 - (performance.now() - seen.get(all[0]))); })()`).catch(() => 0);
			const ready = async (fast, code = '') => { if (!fast) for (let i = 0, left; i < 20 && (left = await talkLeft()) > 0; i++) await sleep(left); const now = await where(), left = 420 - (Date.now() - pressedAt), again = code === lastKey && ['Enter', 'NumpadEnter', 'Space'].includes(code); if (!fast && left > 0 && (now !== place || again)) await sleep(left); pressedAt = Date.now(); place = now; lastKey = code; };
			const page = {
				cdp, problems,
				goto: url => cdp('Page.navigate', { url }),
				async eval(expression) {
					const { result, exceptionDetails } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: false });
					if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
					return result.value;
				},
				/** Polls until the expression is truthy. Returns the value, or null after the limit. */
				async until(expression, limitMs = 5000) {
					const end = Date.now() + limitMs;
					for (;;) {
						const value = await page.eval(expression).catch(() => null);
						if (value) return value;
						if (Date.now() > end) return null;
						await sleep(50);
					}
				},
				/** @param {string} code @param {string} [key] @param {{fast?: boolean}} [options] fast = do not wait for the guard, to test a slip */
				async key(code, key = code, { fast = false } = {}) {
					await ready(fast, code);
					const text = /^Digit\d$/.test(code) ? code.slice(5) : /^Key[A-Z]$/.test(code) ? code.slice(3).toLowerCase() : { Enter: '\r', Space: ' ' }[code]; // without the text, Enter does not press a button
					const base = { code, key: code === 'Space' ? ' ' : code === 'Enter' ? 'Enter' : text ?? key, windowsVirtualKeyCode: { Escape: 27, Enter: 13, Space: 32, Tab: 9 }[code] ?? code.charCodeAt(code.length - 1) };
					await cdp('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', text, ...base });
					await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
					await sleep(80);
				},
				/** Real mouse click on the centre of an element. False when it is missing or has no size. fast = do not wait for the guard, to test a slip. */
				async click(expression, { fast = false } = {}) {
					await ready(fast);
					const at = await page.eval(`(() => { const e = ${expression}; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.width && r.height ? [r.x + r.width / 2, r.y + r.height / 2] : null; })()`);
					if (!at) return false;
					const mouse = { x: at[0], y: at[1], button: 'left', clickCount: 1 };
					await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse });
					await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse });
					await sleep(80);
					return true;
				},
				async close() { sessions.delete(sessionId); await Promise.race([send('Target.disposeBrowserContext', { browserContextId }), exited, sleep(5000)]); },
			};
			return page;
		},
		async close() {
			await Promise.race([send('Browser.close').catch(() => {}), exited, sleep(3000)]); // the socket may close before the answer comes
			await Promise.race([exited, sleep(5000)]);
			socket.close();
			await cleanUp();
		},
	};
}

/** Collects results, prints one line each, sets the exit code. */
export function report(title) {
	let failed = 0;
	return {
		check(id, name, problems) {
			const list = Array.isArray(problems) ? problems : problems ? [] : ['not true'];
			if (list.length) failed++;
			console.log(`${list.length ? 'FAIL' : 'PASS'} ${id} ${name}${list.length ? `\n     ${list.slice(0, 8).join('\n     ')}` : ''}`);
		},
		end() { console.log(`${title}: ${failed ? `${failed} FAILED` : 'all passed'}`); process.exitCode = failed ? 1 : 0; },
	};
}
