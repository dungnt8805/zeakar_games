// Can every fixed button be pressed, however far the list beside it is scrolled? Runs in the page; used by fixed.browser.mjs and tale.browser.mjs.
// Scrolls every list in steps of 20 px and asks at 25 points of every button outside the lists what a press would hit.
export const FIXED = `(() => { const bad = [], seen = e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); }, buttons = [...document.querySelectorAll('.sheet button, .page button, .meet button')].filter(b => seen(b) && !b.closest('[data-scroll]'));
	for (const list of [...document.querySelectorAll('[data-scroll]')].filter(seen)) { const was = list.scrollTop, end = list.scrollHeight - list.clientHeight, dead = new Map();
		for (let y = 0; ; y = Math.min(end, y + 20)) { list.scrollTop = y;
			for (const b of buttons) { const r = b.getBoundingClientRect(); let miss = 0, by = ''; for (let i = 0; i < 25; i++) { const e = document.elementFromPoint(r.x + r.width * (0.1 + 0.2 * (i % 5)), r.y + r.height * (0.1 + 0.2 * Math.floor(i / 5))); if (!b.contains(e)) { miss++; by = e?.className || e?.tagName || 'nothing'; } } if (miss > (dead.get(b)?.[0] ?? 0)) dead.set(b, [miss, y, by]); }
			if (y >= end) break; }
		list.scrollTop = was; for (const [b, [n, y, by]] of dead) bad.push('"' + b.textContent.trim().slice(0, 24) + '": ' + n + ' of 25 points dead at scroll ' + y + ', under ' + by); }
	return bad; })()`;
