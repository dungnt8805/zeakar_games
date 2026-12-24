// Owned by QA. G2-01, G2-02, G2-06, G2-07. Run: node scripts/haggle-harbor/e2e/smoke.mjs
import { FRAMES, GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import { load } from '../lib/paths.mjs';

const { HTML_LANG, LANGS } = await load('core/ids.js');
const { TEXT } = await load('i18n/index.js');
const TITLE = 'document.querySelector(\'[data-screen="screen_title"]\')?.getBoundingClientRect().height > 0';
const inGame = expression => `document.getElementById('game').contentWindow.eval(${JSON.stringify(expression)})`;
const out = report('smoke');
const browser = await launch();
const site = await serve();
const broken = await serve({
	// G2-07: every call to the debug backend throws, as a blocked or full localStorage does.
	rewrite: (urlPath, text) => urlPath.endsWith('/core/storage.js')
		? `${text.replace(/export (const|function) memoryBackend/, '$1 unusedBackend')}\nexport function memoryBackend() { const no = () => { throw new DOMException('blocked', 'SecurityError'); }; return { getItem: no, setItem: no, removeItem: no }; }\n`
		: text,
});

try {
	for (const [width, height] of FRAMES) {
		const page = await browser.page({ width, height });
		await page.goto(`${site.origin}${GAME_URL}?lang=en`);
		const ready = await page.until(TITLE);
		await sleep(300);
		const wide = ready ? await page.eval('document.documentElement.scrollWidth - innerWidth') : 0;
		const leak = await page.eval('typeof window.__hh');
		out.check('G2-01', `boots at ${width}x${height}`, [...(ready ? [] : ['screen_title not visible within 5 s']), ...(wide > 0 ? [`scrolls sideways by ${wide}px`] : []),
			...(leak === 'undefined' ? [] : ['window.__hh exists without ?debug=1']), ...page.problems]);
		await page.close();
	}

	const debug = await browser.page();
	await debug.goto(`${site.origin}${GAME_URL}?lang=en&debug=1&seed=1&fx=0`);
	const members = ['ready', 'getState', 'setState', 'dispatch', 'goTo', 'openOverlay', 'events', 'stepBattle', 'audioLog', 'tapAudio'];
	const has = await debug.until(`window.__hh && window.__hh.ready.then(() => ${JSON.stringify(members)}.filter(k => !(k in window.__hh)).concat('done'))`);
	out.check('G2-01', 'debug handle is complete and ready', has ? [...has.filter(k => k !== 'done').map(k => `__hh.${k} missing`), ...debug.problems] : ['__hh.ready did not resolve in 5 s', ...debug.problems]);
	await debug.close();

	const host = await browser.page({
		width: 900, height: 700,
		before: 'for (const k of ["alert","confirm","prompt"]) window[k] = () => { (window.top.__dialogs ??= []).push(k); };',
	});
	await host.goto(`${site.origin}/__host.html?lang=en`);
	const framed = await host.until(inGame(TITLE));
	await sleep(500);
	const focus = await host.eval('document.activeElement === document.body && scrollY === 0');
	const dialogs = await host.eval('window.__dialogs ?? []');
	out.check('G2-02', 'boots in the site iframe without taking focus', [...(framed ? [] : ['screen_title not visible in the iframe within 5 s']),
		...(focus ? [] : ['focus or scroll moved before the first press']), ...dialogs.map(d => `called ${d}()`), ...host.problems]);
	await host.close();

	for (const raw of [...LANGS, 'xx', '']) {
		const page = await browser.page();
		await page.goto(`${site.origin}${GAME_URL}?lang=${raw}`);
		await page.until(TITLE);
		const lang = await page.eval('document.documentElement.lang'), want = HTML_LANG[raw] ?? 'en';
		const ready = await page.eval(TITLE);
		out.check('G2-06', `lang=${raw || '(empty)'}`, [...(ready ? [] : ['screen_title not visible']), ...(lang === want ? [] : [`<html lang="${lang}">, expected ${want}`]), ...page.problems]);
		await page.close();
	}

	const denied = await browser.page({ before: 'Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("blocked", "SecurityError"); } });' });
	await denied.goto(`${site.origin}${GAME_URL}?lang=en`);
	out.check('G2-07', 'boots when reading window.localStorage throws', [...(await denied.until(TITLE) ? [] : ['screen_title not visible']), ...denied.problems]);
	await denied.close();

	const text = JSON.stringify(TEXT.common['common.save_failed'][0]);
	const full = await browser.page();
	await full.goto(`${broken.origin}${GAME_URL}?lang=en&debug=1&seed=1&fx=0`);
	const up = await full.until('window.__hh && window.__hh.ready.then(() => true)');
	const problems = up ? [] : ['did not start'];
	if (up) {
		// Counts how often the notice goes from absent to present, whatever element shows it.
		await full.eval(`(() => { const shown = () => [...document.querySelectorAll('*')].some(e => !e.children.length && e.textContent.trim() === ${text} && e.getClientRects().length); let was = false; window.__seen = 0; setInterval(() => { const now = shown(); if (now && !was) window.__seen++; was = now; }, 20); })()`);
		for (const [i, id] of ['screen_market', 'screen_shipyard', 'screen_guild_hall'].entries()) {
			const ok = await full.eval(`__hh.dispatch({ type: 'campaign.start', captainId: 'captain_mai', seed: ${i + 1} }).ok`);
			if (!ok) problems.push('campaign.start refused');
			await full.eval(`void __hh.goTo('${id}')`);
			if (!await full.until(`document.querySelector('[data-screen="${id}"]') !== null`, 2000)) problems.push(`${id} did not open`);
			await sleep(150);
			// Closing the notice must not bring it back on the next failed write.
			await full.click(`[...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') ?? b.textContent).trim() === 'Close' && !b.closest('[data-overlay]'))`);
		}
		const seen = await full.eval('window.__seen');
		if (seen !== 1) problems.push(`common.save_failed appeared ${seen} times, expected 1`);
	}
	out.check('G2-07', 'three screens with a failing store', [...problems, ...full.problems]);
	await full.close();
} finally {
	await browser.close();
	await Promise.all([site.close(), broken.close()]);
}
out.end();
