// Small pieces that all screens share.
import { CHART_SHIPS2, ICONS, ICONS2, ICONS3 } from '../art/sheets.js';
import { flag, hold, nameKey, shipArt } from '../sys/ship.js';
import { used } from '../sys/market.js';

/** A picture from one of the three icon sheets. */
const SHEETS = [[ICONS, ''], [ICONS2, 'ic2 '], [ICONS3, 'ic3 ']];
export const ic = (name, cls = '') => { const [sheet, own] = SHEETS.find(([x]) => x.cell[name]) ?? SHEETS[0], [x, y] = sheet.cell[name] ?? ICONS.cell.hold; return `<i class="ic ${own}${cls}" style="--x:${x};--y:${y}${own ? `;--icon-rows:${sheet.rows}` : ''}" aria-hidden="true"></i>`; };
document.documentElement.style.setProperty('--icon-rows', ICONS.rows);

const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg>';
const COG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2.2" fill="#2c1a10"/><circle cx="16" cy="12" r="2.2" fill="#2c1a10"/><circle cx="8" cy="18" r="2.2" fill="#2c1a10"/></svg>';

/** The name of a ship: her own, or the usual one of her type. */
export const shipName = (app, ship) => ship.name ?? app.t(nameKey(ship));
export const flagName = (app, state = app.state) => shipName(app, flag(state));
/** The flagship as she stands on the chart. */
export const chartShip = (app, state = app.state) => app.art(CHART_SHIPS2[shipArt(state, flag(state))] ?? CHART_SHIPS2[flag(state).type] ?? CHART_SHIPS2.caravel);

/** The walnut bar. do = what the button on the left does: menu or back. */
export const bar = (app, { title, sub, act = 'menu' }) => {
	const { t } = app;
	return `<header class="bar"><button class="back" data-do="${act}" aria-label="${t(act)}">${act === 'back' ? BACK : COG}</button><h1>${title}<small>${sub}</small></h1><div class="stats">
		<span class="stat">${ic('coin')}<span class="num"><span class="sr">${t('coins')} </span><span data-stat="coins"></span></span></span>
		<span class="stat day">${ic('date')}<span class="num"><span class="sr">${t('date')} </span><span data-stat="date"></span></span></span>
		<span class="stat">${ic('hold')}<span class="num"><span class="sr">${t('hold')} </span><span data-stat="hold"></span></span></span></div></header>`;
};
/** The date in the bar: narrow screens show "30 Sept" without the year. */
export const dateHtml = (app, day) => `<span class="long">${app.full(day)}</span><span class="brief">${app.short(day)}</span>`;
/** Writes the figures of the bar. Coins run to their new value. */
export function stats(root, app, state = app.state, day = state.day) {
	const put = (name, text) => { for (const e of root.querySelectorAll(`[data-stat=${name}]`)) e.textContent = text; };
	const date = root.querySelector('[data-stat=date]'); if (date) date.innerHTML = dateHtml(app, day);
	put('hold', `${used(state)} / ${hold(state)}`);
	const e = root.querySelector('[data-stat=coins]');
	if (!e) return;
	const from = Number(e.dataset.now ?? state.coins), to = state.coins;
	e.dataset.now = String(to);
	clearInterval(e.timer);
	if (from === to || app.calm()) { e.textContent = app.num(to); return; }
	let i = 0;
	e.timer = setInterval(() => { i++; e.textContent = app.num(from + (to - from) * Math.min(1, i / 12)); if (i >= 12) clearInterval(e.timer); }, 35);
	e.parentElement.classList.remove('up', 'down'); void e.offsetWidth; e.parentElement.classList.add(to > from ? 'up' : 'down');
}

/** Replaces the content and keeps the focus (by data-k) and the scroll position. */
export function repaint(host, html) {
	const key = host.contains(document.activeElement) ? document.activeElement.dataset.k : null, y = host.querySelector('[data-scroll]')?.scrollTop;
	host.innerHTML = html;
	const box = host.querySelector('[data-scroll]');
	if (box && y) box.scrollTop = y;
	if (!key) return;
	const again = host.querySelector(`[data-k="${key}"]`);
	(again && !again.disabled ? again : host.querySelector('[data-k=close]'))?.focus({ preventScroll: true });
}
/** The two small layouts, the same as in base.css: slim = a phone upright, low = a phone on its side. */
export const SLIM = '(max-width: 700px) and (min-height: 481px), (max-width: 700px) and (max-aspect-ratio: 1/1)', LOW = '(max-height: 480px) and (min-aspect-ratio: 1001/1000)';
export const shape = () => ({ slim: matchMedia(SLIM).matches, low: matchMedia(LOW).matches });

/**
 * For a moment after a change on the screen no press counts. The page says so in data-quiet.
 * firm = every press that comes in meanwhile starts the moment again: for cards that are shown only once, so that nobody taps them away unread.
 * It ends after three seconds all the same, and data-wait lets the button show that it is not ready yet.
 */
const FIRM_MOST = 3000;
let until = 0, calm = 0, again = 0, last = Infinity;
export function hush(ms = 480, firm = false) {
	const root = document.getElementById('game');
	if (!firm) last = Infinity; else if (last === Infinity || !again || !quiet()) last = performance.now() + FIRM_MOST;
	again = firm ? ms : 0;
	ms = Math.max(0, Math.min(ms, last - performance.now()));
	until = performance.now() + ms; root.dataset.quiet = '1'; root.toggleAttribute('data-wait', firm);
	clearTimeout(calm); calm = setTimeout(() => { delete root.dataset.quiet; root.removeAttribute('data-wait'); }, ms);
}
export const quiet = () => performance.now() < until;
/** Swallows a press while it is quiet. @returns {boolean} */
export function swallow() { if (!quiet()) return false; if (again) hush(again, true); return true; }
/** One listener for all buttons with data-do. */
export function presses(root, acts) {
	root.addEventListener('click', event => {
		const b = event.target.closest('[data-do]');
		if (b && root.contains(b) && !b.disabled) acts[b.dataset.do]?.(b.dataset, b);
	});
}
export const gauge = (label, value, max, cls = '') => `<div class="gauge ${cls}" style="--v:${Math.round(value / max * 100)}"><span>${label}</span><i></i><b class="num">${Math.round(value)} / ${max}</b></div>`;
export const paragraphs = text => text.split('|').map(p => `<p>${p}</p>`).join('');

export const oddsText = (app, share) => app.t('odds.of', { word: app.t(share >= 0.8 ? 'odds.good' : share >= 0.55 ? 'odds.fair' : share >= 0.4 ? 'odds.even' : share >= 0.2 ? 'odds.poor' : 'odds.bad'), n: Math.min(9, Math.max(1, Math.round(share * 10))) });

/** Waterlines of the ships, drawn by the artist. The same file serves the battle. */
let lines = null;
export const fleet = () => (lines ??= new Promise(done => { if (window.FLEET) return done(); const s = document.createElement('script'); s.src = new URL('../art/fleet.js', import.meta.url).href; s.onload = s.onerror = () => done(); document.head.append(s); }));
const HORIZON = 0.297; // of sea.webp
/** Ships in the water. ships = [{ sprite, x: share of the width, deep: share of the height below the horizon, wide: share of the width, most: px, list: degrees, hurt }] */
export function afloat(view, app, ships) {
	const box = document.createElement('div');
	box.className = 'afloat'; view.querySelector('.water').after(box);
	const draw = () => {
		const W = view.clientWidth, H = view.clientHeight, k = Math.max(W / 1920, H / 1080), horizon = (H - 1080 * k) * 0.4 + HORIZON * 1080 * k;
		box.innerHTML = ships.map(s => {
			const f = window.FLEET?.[s.sprite] ?? { w: 300, h: 260, o: [140, 235], wl: [[20, 235], [280, 235]] }, w = Math.min(s.most, W * s.wide), z = w / f.w, sink = (s.list ? f.h * 0.05 : 0), line = f.wl.map(([x, y]) => [x * z, y * z]), src = app.art(`${s.sprite}.webp`);
			const cut = `polygon(-20% -30%, 120% -30%, 120% ${line.at(-1)[1]}px, ${[...line].reverse().map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(', ')}, -20% ${line[0][1]}px)`;
			const path = `M${line.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}`;
			return `<div class="vessel ${s.hurt ? 'hurt' : ''}" style="left:${W * s.x - f.o[0] * z}px;top:${horizon + H * s.deep - f.o[1] * z}px;width:${w}px;height:${f.h * z}px"><img class="mirror" src="${src}" alt="" style="transform-origin:50% ${f.o[1] * z}px"><div class="hullcut" style="clip-path:${cut}"><img src="${src}" alt="" style="transform-origin:${f.o[0] * z}px ${f.o[1] * z}px;--list:${s.list ?? 0}deg;--sink:${sink * z}px"></div><svg aria-hidden="true"><path d="${path}"/><path d="${path}" class="thin"/></svg></div>`;
		}).join('');
	};
	draw(); fleet().then(() => box.isConnected && draw());
	addEventListener('resize', draw);
	return () => removeEventListener('resize', draw);
}
