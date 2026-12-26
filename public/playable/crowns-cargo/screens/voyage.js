// At sea: the ship runs along the chart, days pass, small things happen. Then a sail, or land.
import { hash } from '../core/rng.js';
import { dayAt, letterAboard } from '../sys/voyage.js';
import { regionOf } from '../data/world.js';
import { PACE } from '../data/asia.js';
import { ownLine } from './seatalk.js';
import { usualNumber } from '../sys/folk.js';
import { usualLine } from './sealog.js';
import { bar, dateHtml, flagName, presses, shape, stats } from './kit.js';
import { chartHtml, drawRoute, HEIGHT, WIDTH } from './chart.js';

/** @param {{s: object, v: object, from?: number, until?: number, home?: boolean, word?: string, then: () => void}} leg from and until = parts of the way, 0 to 1 */
export function voyage(root, app, { s, v, from = 0, until = 1, home = false, word, then }) {
	const { t } = app, to = home ? 'seville' : v.to, sub = to === 'cape' ? t('map.hunt') : t('sea.to', { port: t(`port.${to}`) });
	const east = !v.hunt && [v.from, v.to].some(p => ['bay', 'asia'].includes(regionOf(p)));
	root.innerHTML = `${bar(app, { title: sub, sub: flagName(app, s) })}<div class="view atsea${east ? ' east' : ''}">${chartHtml(app, { here: v.from, hunt: v.hunt })}<div class="clouds" aria-hidden="true"></div><div class="glow" aria-hidden="true"></div>
		<div class="log panel"><b class="num" id="day"></b><p id="log" aria-live="polite"></p></div><button class="btn blue fast" data-do="fast">${t('sea.fast')}</button></div>`;
	stats(root, app, s);
	const view = root.querySelector('.view'), chart = root.querySelector('.chart'), ship = root.querySelector('.ship'), path = root.querySelector('.r2'), log = root.querySelector('#log'), day = root.querySelector('#day'), date = root.querySelector('[data-stat=date]');
	drawRoute(root, home ? v.home : v.via);
	const length = path.getTotalLength(), box = path.getBBox(), days = v.hunt ? v.days / 2 : v.days, calm = app.calm();
	const seconds = Math.max(word ? 5 : 0, (calm ? 2.6 : Math.min(3 + days * 0.5, east ? PACE.most : Infinity)) * Math.max(0.35, until - from)); // what came of a meeting has to be read before we call out the land
	const first = hash(`${s.seed}|log|${s.trips}`), pick = i => t(usualLine(s, s.folk ? usualNumber(s, i, (first >>> 0) / 2 ** 32) : (first + i) % 12 + 1));
	const own = ownLine(app, s, v);
	const words = word ? [[from, word]] : v.hunt && !home ? [[0, t(s.quest.alone ? 'log.huntAlone' : 'log.hunt')]] : letterAboard(s) && v.meeting?.kind === 'first' ? [[0, pick(0)], [0.3, t('log.letter')]] : from > 0 || home ? [[from, t('log.after')]] : days > 5 ? [[0, own ?? pick(0)], [0.52, pick(own ? 0 : 1)]] : [[0, own ?? pick(0)]];
	/** The whole route with its names stays in sight, clear of the log and of the button. */
	function frameRoute() {
		const w = view.clientWidth, h = view.clientHeight, { slim } = shape(), note = root.querySelector('.log'), side = slim ? [70, 34] : [130, 110], top = slim || h < 420 ? 66 : 50, low = h - note.offsetTop + 34, long = slim && east;
		if (long) for (const e of chart.querySelectorAll(`.port.here, [data-port=${to}]`)) side[e.dataset.s === 'l' ? 0 : 1] = 128; // room for the names at both ends
		const k = Math.max(long ? 0.4 : Math.max(w / WIDTH, h / HEIGHT), Math.min(2.4, (w - side[0] - side[1]) / box.width, (h - top - low) / box.height));
		const ox = Math.min(0, Math.max(w - WIDTH * k, side[0] + (w - side[0] - side[1]) / 2 - (box.x + box.width / 2) * k)), oy = Math.min(0, Math.max((long ? note.offsetTop + 20 : h) - HEIGHT * k, top + (h - top - low) / 2 - (box.y + box.height / 2) * k));
		chart.style.transform = `translate(${ox}px, ${oy}px) scale(${k})`; chart.style.setProperty('--k', k);
	}
	let clock = 0, last = 0, speed = 1, frame = 0, over = false, said = -1;
	function place(part) {
		const at = path.getPointAtLength(length * part), ahead = path.getPointAtLength(Math.min(length, length * part + 3)), back = path.getPointAtLength(Math.max(0, length * part - 3));
		ship.style.left = `${at.x}px`; ship.style.top = `${at.y}px`; ship.style.setProperty('--face', ahead.x < back.x - 0.5 ? -1 : 1);
		const d = dayAt(v, part, home);
		day.textContent = t('sea.day', { n: d, of: v.days }); date.innerHTML = dateHtml(app, s.day + d);
		for (let i = words.length - 1; i > said; i--) if (part >= words[i][0]) { said = i; log.textContent = words[i][1]; break; }
	}
	let rest = 0; // the moment at the end, when we call out what we see
	function tick(now) {
		if (over) return;
		const step = last && !document.querySelector('[data-overlay]') ? Math.min(100, now - last) / 1000 : 0; // open settings stop the ship
		last = now; frame = requestAnimationFrame(tick);
		if (rest) { rest -= step; if (rest <= 0) { over = true; cancelAnimationFrame(frame); then(); } return; }
		clock += step * speed;
		const x = Math.min(1, clock / seconds), eased = from === 0 && until === 1 ? x * x * (3 - 2 * x) : x;
		place(from + (until - from) * eased);
		if (x < 1) return;
		rest = speed > 1 ? 0.35 : 0.9;
		if (until === 1 && !(v.hunt && !home)) { app.audio.play('bell'); log.textContent = t('sea.home', { port: t(`port.${to}`) }); } else { app.audio.play('warn'); log.textContent = t('sea.sail'); }
	}
	frameRoute(); addEventListener('resize', frameRoute);
	place(from); frame = requestAnimationFrame(tick);
	presses(root, { menu: () => app.settings(), fast: (_, b) => { speed = 5; b.disabled = true; } });
	return () => { removeEventListener('resize', frameRoute); over = true; cancelAnimationFrame(frame); };
}
