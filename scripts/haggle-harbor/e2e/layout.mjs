// Owned by QA. Sn-C4: screens of one stream at two frames, English and Vietnamese; for stream 1 the shell at all five frames,
// seven languages and 40% longer text. Run: node scripts/haggle-harbor/e2e/layout.mjs --stream <1..10>
import { FRAMES, GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import { doc } from '../lib/paths.mjs';

const stream = Number(process.argv[process.argv.indexOf('--stream') + 1]);
if (!process.argv.includes('--stream') || !(stream >= 1 && stream <= 10)) { console.error('Use: --stream <1..10>'); process.exit(2); }
const covers = doc('tech/DEV_STREAMS.md').match(new RegExp(`^S${stream} covers: (.*)$`, 'm'))[1].trim().split(' ');
const views = stream === 1 ? ['screen_port', 'screen_ledger'] : covers.filter(id => /^(screen|overlay)_/.test(id));
const LANGS = stream === 1 ? ['en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko', 'en&pseudo=1'] : ['en', 'vi'];
const frames = stream === 1 ? FRAMES : [FRAMES[0], FRAMES.at(-1)];

/** Runs in the page. share: 1 = nothing of the element is outside the window or cut by a scrolling or clipping parent. */
const measure = (root, shell) => {
	const out = [], name = e => `${e.dataset.action ?? e.dataset.tut ?? e.getAttribute('role') ?? e.tagName} "${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30)}"`;
	const share = el => {
		const r = el.getBoundingClientRect(), box = { l: Math.max(0, r.left), t: Math.max(0, r.top), r: Math.min(innerWidth, r.right), b: Math.min(innerHeight, r.bottom) };
		for (let p = el.parentElement; p; p = p.parentElement) {
			if (getComputedStyle(p).overflow === 'visible') continue;
			const q = p.getBoundingClientRect();
			box.l = Math.max(box.l, q.left); box.t = Math.max(box.t, q.top); box.r = Math.min(box.r, q.right); box.b = Math.min(box.b, q.bottom);
		}
		return Math.max(0, box.r - box.l) * Math.max(0, box.b - box.t) / (r.width * r.height);
	};
	if (document.documentElement.scrollWidth > innerWidth) out.push(`scrolls sideways: ${document.documentElement.scrollWidth} > ${innerWidth}`);
	const area = document.querySelector(root);
	if (!area) return [...out, `${root} is not on the page`];
	if (!shell && area.classList.contains('is-placeholder')) out.push('still a placeholder');
	const shown = [...document.querySelectorAll(shell ? '.status, .dock' : root)]
		.flatMap(a => [...a.querySelectorAll('button, a[href], input, select, [role="button"], [role="radio"], [role="tab"], [role="switch"], [role="spinbutton"], [tabindex="0"]')])
		.filter(e => e.getClientRects().length && !e.closest('[inert]'));
	for (const e of new Set(shown)) {
		const r = e.getBoundingClientRect();
		if (r.width < 43.99 || r.height < 43.99) out.push(`${name(e)} is ${Math.round(r.width)}x${Math.round(r.height)}`);
		if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`${name(e)} leaves the window`);
		if (e.scrollWidth > e.clientWidth + 1) out.push(`${name(e)}: text is wider than the button`);
	}
	const main = shell ? [document.querySelector('[data-tut="dock-sail"]')] : shown.filter(e => e.classList.contains('btn--primary'));
	for (const e of main) if (share(e) < 0.99) out.push(`main button ${name(e)}: ${Math.round(share(e) * 100)}% visible without scrolling`);
	return out;
};

const { check, end } = report(`layout S${stream}`);
if (!views.length) console.log(`S${stream} has no screen; Sn-C4 does not apply`);
const browser = await launch(), site = await serve();
for (const id of views) for (const [width, height] of frames) for (const lang of LANGS) {
	const page = await browser.page({ width, height }), overlay = id.startsWith('overlay_');
	await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&fx=0&lang=${lang}&screen=${overlay ? 'screen_port' : id}${overlay ? `&overlay=${id}` : ''}`);
	const ready = await page.until('window.__hh && __hh.ready.then(() => true)');
	await sleep(120);
	const root = `[data-${overlay ? 'overlay' : 'screen'}="${id}"]`;
	const found = ready ? await page.eval(`(${measure})(${JSON.stringify(root)}, ${stream === 1})`) : ['not ready in 5 s'];
	check(`S${stream}-C4`, `${id} ${width}x${height} ${lang}`, [...found, ...page.problems]);
	await page.close();
}
await browser.close();
await site.close();
end();
