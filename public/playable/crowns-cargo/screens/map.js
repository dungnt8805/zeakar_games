// The sea chart: choose a port, see days, risk and an honest expected profit, set sail.
import { MAGPIE } from '../data/quests.js';
import { magpieOdds, nextStep, storyOnly } from '../sys/quests.js';
import { intelText } from '../sys/battle-intel.js';
import { ahead, choices, letterAboard, onward, plan, spared, tooWeak, waitCost, waitDay, withPay } from '../sys/voyage.js';
import { regionOf } from '../data/world.js';
import { BAY } from '../data/asia.js';
import { atlantic, atlanticPlan, chapter2, inAmericas } from '../sys/ports.js';
import { bar, hush, ic, oddsText, presses, shape, repaint, stats } from './kit.js';
import { checklist } from './ledger.js';
import { pursePlan } from './folk.js';
import { chartHtml, drawRoute, HEIGHT, WIDTH } from './chart.js';

/** Where our ship lies while nothing is chosen: at sea before the port, clear of the names. */
const ANCHOR = { lisbon: [510, 340], seville: [496, 464], london: [572, 290], amsterdam: [672, 186], venice: [705, 380], havana: [266, 384], cartagena: [334, 442], veracruz: [240, 388], salvador: [470, 556],
	capetown: [735, 706], goa: [1030, 505], malacca: [1085, 530], macau: [1200, 452], nagasaki: [1236, 404] };
const eastern = port => ['bay', 'asia'].includes(regionOf(port));
const riskStep = r => (r >= 1 ? 4 : r > 0.2 ? 3 : r > 0.1 ? 2 : r > 0 ? 1 : 0);

export function map(root, app, { to = null } = {}) {
	const { t, num } = app, s = app.state, open = choices(s), step = nextStep(s), goal = step.go === 'map' ? step.to : null, beyond = (step.go === 'map' ? step.goal : null) ?? storyOnly(s)?.goal ?? null, // where the task lies behind Table Bay, whatever we do first
		on = open.includes(BAY) ? onward(s, beyond) : null, paidOn = on && withPay(s, on); // on = the way behind Table Bay
	root.innerHTML = `${bar(app, { title: t('map.title'), sub: t('map.sub'), act: 'back' })}<div class="view map">${chartHtml(app, { here: s.at, open, goal, beyond, hunt: open.includes('cape') })}<section class="voyage panel" aria-live="polite"></section></div>`;
	stats(root, app);
	const view = root.querySelector('.view'), chart = root.querySelector('.chart'), card = root.querySelector('.voyage'), ship = root.querySelector('.ship');
	let pick = null, k = 1, ox = 0, oy = 0, hunt = null;

	const flags = n => `<span class="risk" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
	const profit = g => `<b class="num ${g > 0 ? 'fine' : g < 0 ? 'bad' : ''}">${app.signed(g)}</b>`;
	/** The task lies behind Table Bay, and the line of the cargo does not say so. */
	const toward = (id, way) => (id === BAY && beyond && way?.to !== beyond ? t('map.toward', { port: t(`port.${beyond}`) }) : '');
	function list() {
		return `<h2>${t('map.where')}</h2><div class="offers" data-scroll>${open.map(id => {
			const p = withPay(s, plan(s, id)), way = id === BAY ? paidOn : null, small = [toward(id, way), way ? t('map.onward', { port: t(`port.${way.to}`), days: app.count('days', way.days) }) : ''].filter(Boolean).join('<br>');
			return `<button data-do="pick" data-id="${id}" data-k="go-${id}">${goal === id ? `<i class="pennant" role="img" aria-label="${t('map.flag')}"></i>` : '<i></i>'}<b>${id === 'cape' ? t('map.hunt') : t(`port.${id}`)}</b>${small ? `<small class="num">${small}</small>` : ''}<span class="num">${app.count('days', p.days)}</span>${p.hunt ? '<span></span>' : `<span>${profit((way ?? p).gain)}</span>`}</button>`;
		}).join('')}${chapter2(s) && !(atlantic(s) && atlanticPlan(s).ship) ? checklist(app) : ''}</div><div class="go"><button class="btn" data-do="back">${t('map.port')}</button></div>`;
	}
	function detail() {
		const p = withPay(s, plan(s, pick)), way = pick === BAY ? paidOn : null, { lines, jobs, gain, cost, to: end } = way ?? p, lossy = !way && p.lines.length > 0 && p.gain + p.cost < 0, seen = p.hunt ? null : s.seen[end].day;
		if (p.hunt) hunt ??= magpieOdds(s);
		const eyes = p.hunt ? undefined : ahead(s, pick), n = eyes === undefined ? riskStep(p.risk) : eyes ? 4 : 0, sees = eyes === undefined ? '' : `${t('mark.gap')}<b>${eyes ? `${t('map.sees')} ${eyes.intel.map(one => intelText(one, t)).join(t('mark.gap'))}` : t('map.seesNone')}</b>`; // only for a captain who sees who waits
		const why = p.hunt ? t(s.quest.tries >= MAGPIE.help ? 'odds.magpie.help' : `odds.magpie.${hunt.word}`) : p.risk === 1 && letterAboard(s) ? t('map.riskLetter') : p.risk ? `${t('map.riskText', { n: Math.round(p.risk * 100) })}${spared(s) && p.risk < 1 ? `${t('mark.gap')}${t('map.spared')}` : ''}` : t('map.riskNone');
		return `<h2>${p.hunt ? t('map.hunt') : t('map.route', { from: t(`port.${s.at}`), to: t(`port.${pick}`) })}</h2><p class="sub">${p.hunt ? t('map.huntSub') : app.has(`map.via.${s.at}-${pick}`) ? t(`map.via.${s.at}-${pick}`) : ''}</p>
			<dl class="facts"><dt>${t('map.sea')}</dt><dd class="num">${app.count('days', p.days)}</dd><dt>${p.hunt ? t('map.odds') : t('map.risk')}</dt><dd>${p.hunt ? oddsText(app, hunt.chance) : `${t(`map.risk.${n}`)} ${flags(n)}`}</dd>${p.hunt ? '' : `<dt>${t('map.gain')}</dt><dd class="big">${profit(gain)}</dd>`}</dl>${toward(pick, way) ? `<p class="onward"><b>${toward(pick, way)}</b></p>` : ''}${way ? `<p class="onward num"><b>${t('map.onward', { port: t(`port.${end}`), days: app.count('days', way.days) })}</b> <small>${t('map.itself', { port: t(`port.${BAY}`), n: app.signed(p.gain) })}</small></p>` : ''}
			${p.hunt ? '' : lines.length + jobs.length ? `<ul class="lines num">${jobs.map(({ job, pay }) => `<li>${ic(job.good ?? job.kind)}<span>${t(`led.job.${job.kind}`, { n: job.n, good: job.good ? app.low(job.good, job.n) : '', port: t(`port.${job.to}`) })}${t('mark.colon')}<b class="fine">${app.signed(pay)}</b></span></li>`).join('')}${lines.map(l => `<li>${ic(l.good)}<span>${way ? `<b>${t(`port.${l.port}`)}${t('mark.colon')}</b>` : ''}${t(l.paid ? 'map.line' : 'map.lineFree', { n: l.n, good: app.low(l.good, l.n), paid: num(l.paid / l.n), get: num(l.get / l.n) })}</span></li>`).join('')}</ul>` : ''}
			<p class="why">${p.hunt ? '' : p.lines.length + p.jobs.length ? `${lossy ? `<b class="bad">${t('map.lossy')}</b>${t('mark.gap')}` : ''}${t(s.news.some(e => e.port === end) ? 'map.costsNews' : 'map.costs', { n: num(cost), date: app.date(seen) })}${pursePlan(app)}${t('mark.gap')}` : `<b class="bad">${t('map.empty')}</b>${t('mark.gap')}`}${sees ? '' : why}${sees}${!eyes && eyes !== undefined || !tooWeak(s, pick) ? '' : `${t('mark.gap')}<b class="bad">${t(s.ships.length > 1 ? 'map.weak' : 'map.weakAlone')}</b>`}${p.cost > s.coins ? `${t('mark.gap')}<b class="bad">${t('map.wages', { have: num(s.coins), n: num(p.cost) })}</b>` : ''}</p>
			<div class="go"><button class="btn red" data-do="sail" data-k="sail">${ic('sail')}${t('sign.sail')}</button>${eyes === undefined ? '' : `<button class="btn wait" data-do="wait" data-k="wait" ${s.coins < waitCost(s) ? 'disabled' : ''}>${t('map.wait')}<small class="num">${t('map.waitCost', { n: num(waitCost(s)) })}</small></button>`}<button class="btn" data-do="back">${t('map.port')}</button></div>`;
	}

	const small = () => shape().slim, low = () => shape().low;
	const free = () => ({ w: view.clientWidth - (low() ? card.offsetWidth : 0), h: view.clientHeight - (small() ? card.offsetHeight : 0) });
	function put() {
		const f = free(), phone = small() || low(), under = !phone && f.w < 1100 ? card.offsetWidth : 0, left = card.classList.contains('west');
		// On a phone the names at both rims reach beyond the chart; in a small window every port can be pulled out from under the list.
		const edge = phone ? open.some(eastern) ? 100 : 0 : left ? 0 : under, west = phone ? open.some(inAmericas) ? 60 : 0 : left ? under : 0;
		ox = Math.min(west, Math.max(f.w - edge - WIDTH * k, ox)); oy = Math.min(0, Math.max(f.h - HEIGHT * k, oy));
		chart.style.transform = `translate(${ox}px, ${oy}px) scale(${k})`; chart.style.setProperty('--small', Math.min(1, k));
	}
	/** Small views: bring the open ports, or the whole route, into the free part. */
	function fit() {
		const f = free();
		if (!small() && !low()) {
			// The chart fills the view. A narrow view shows our side of the ocean, or the whole route.
			const xs = pick ? route0(pick).map(p => p[0]) : [], left = Math.min(...xs) - 110, right = Math.max(...xs) + 110, cover = Math.max(f.w / WIDTH, f.h / HEIGHT);
			k = pick ? Math.max(f.w / WIDTH, Math.min(cover, f.w / (right - left))) : cover;
			ox = pick ? f.w / 2 - (left + right) / 2 * k : inAmericas(s.at) ? 0 : regionOf(s.at) === 'asia' ? f.w - WIDTH * k : Math.max(f.w - WIDTH * k - (f.w < 1100 ? card.offsetWidth : 0), -430 * k); oy = Math.min(0, (f.h - HEIGHT * k) * 0.72);
			if (pick && f.w / f.h > 1.6) ox = (f.w - WIDTH * k) / 2;
			return put();
		}
		const ids = pick ? [s.at, pick] : [s.at, ...open.filter(id => id === 'cape' || (eastern(s.at) ? regionOf(id) === 'asia' : regionOf(id) === regionOf(s.at)))], names = ids.map(id => chart.querySelector(`[data-port=${id}]`));
		chart.dataset.pair = pick ? '1' : '';
		k = 1.02;
		// The names keep their size on the glass, so they grow on a chart that shrinks: a second look settles it.
		for (let i = 0; i < 3; i++) {
			chart.style.setProperty('--small', Math.min(1, k));
			const points = names.flatMap(c => { const [x, y] = [parseFloat(c.style.getPropertyValue('--x')), parseFloat(c.style.getPropertyValue('--y'))], w = c.firstElementChild.offsetWidth - 14; return [[c.dataset.s === 'l' ? x - w : x - 14, y - 16 / k], [c.dataset.s === 'l' ? x + 14 : x + w, y + 16 / k]]; }).concat(pick ? route0(pick).flatMap(([x, y]) => [[x - 34, y - 30], [x + 34, y + 10]]) : [[ANCHOR[s.at][0] - 30, ANCHOR[s.at][1] - 46], [ANCHOR[s.at][0] + 30, ANCHOR[s.at][1] + 8]]);
			const low = n => Math.min(...points.map(q => q[n])), high = n => Math.max(...points.map(q => q[n]));
			k = Math.max(0.45, Math.min(1.02, (f.w - 12) / (high(0) - low(0)), (f.h - 12) / (high(1) - low(1))));
			ox = f.w / 2 - (low(0) + high(0)) / 2 * k; oy = f.h / 2 - (low(1) + high(1)) / 2 * k;
		}
		put();
	}
	const route0 = id => plan(s, id).via;
	function shipAt(x, y) { ship.style.left = `${x}px`; ship.style.top = `${y}px`; }
	/** A place on the route where the ship hides no name. */
	function clearSpot() {
		const path = root.querySelector('.r2'), all = path.getTotalLength(), names = [...chart.querySelectorAll('.port:not(.far) .tag')].map(e => { const b = e.parentElement, c = b.parentElement, x = parseFloat(c.style.getPropertyValue('--x')), y = parseFloat(c.style.getPropertyValue('--y')); return c.dataset.s === 'l' ? [x - b.offsetWidth, x, y] : [x, x + b.offsetWidth, y]; });
		const spots = [0.36, 0.42, 0.48, 0.54, 0.6, 0.3, 0.66, 0.24, 0.72, 0.18, 0.8].map(part => path.getPointAtLength(all * part));
		return spots.find(p => names.every(([x1, x2, y]) => p.x + 32 < x1 || p.x - 32 > x2 || p.y + 10 < y - 14 || p.y - 52 > y + 14)) ?? (pick === 'cape' ? spots[2] : { x: ANCHOR[pick][0], y: ANCHOR[pick][1] });
	}
	function choose(id) {
		pick = id;
		for (const b of chart.querySelectorAll('.port button[data-id]')) b.setAttribute('aria-pressed', b.dataset.id === id);
		drawRoute(root, id ? route0(id) : null);
		if (id === 'cape') shipAt(...ANCHOR.seville); else if (id) { const at = clearSpot(); shipAt(at.x, at.y); } else shipAt(...ANCHOR[s.at]);
		card.dataset.pick = id ?? '';
		card.classList.toggle('west', eastern(s.at) && !(id && inAmericas(id))); // the list never lies on the ports of Asia
		repaint(card, id ? detail() : list());
		fit();
	}
	let from = null, moved = false;
	view.addEventListener('pointerdown', e => { if (e.target.closest('.voyage')) return; from = [e.clientX - ox, e.clientY - oy]; moved = false; });
	const drag = e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; if (moved || Math.hypot(x - ox, y - oy) > 6) { moved = true; ox = x; oy = y; put(); } }, drop = () => { from = null; };
	addEventListener('pointermove', drag); addEventListener('pointerup', drop); addEventListener('pointercancel', drop); addEventListener('resize', fit);
	app.esc = () => { if (pick) choose(null); else app.go('port'); return true; };
	presses(root, {
		pick: ({ id }) => { if (moved) return; app.audio.play('press'); hush(); const list = !pick; choose(id); if (list) card.querySelector('[data-do=sail]')?.focus({ preventScroll: true }); },
		back: () => { app.audio.play('press'); app.go('port'); },
		wait: () => { const done = waitDay(s); if (!done) return; app.audio.play('press'); app.last = { news: done.news, landed: done }; app.commit(); app.go('map', { to: pick }); }, // tomorrow other ships are out there
		sail: () => { if (pick) { app.audio.play('sail'); app.sail(pick); } },
	});
	choose(open.includes(to) ? to : null);
	if (to) card.querySelector('[data-do=wait]:not(:disabled)')?.focus({ preventScroll: true });
	return () => { removeEventListener('pointermove', drag); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); removeEventListener('resize', fit); };
}
