// A port: the painting with its signs, the captain's words, the next step, and the sheets that open over it.
import { flag, hullMax, worst } from '../sys/ship.js';
import { letterAboard } from '../sys/voyage.js';
import { guided, huntReady, magpieOdds, mayWork } from '../sys/quests.js';
import { shownStep } from '../sys/guide.js';
import { owned, running, used } from '../sys/market.js';
import { bar, hush, ic, presses, stats } from './kit.js';
import { market } from './market.js';
import { shipyard } from './shipyard.js';
import { governor } from './governor.js';
import { tavern } from './tavern.js';
import { warehouse } from './warehouse.js';
import { moneylender } from './moneylender.js';
import { ledger } from './ledger.js';
import { aimText, stepText } from './step.js';
import { spoiledText } from './talk.js';
import { door, newDoor } from '../sys/doors.js';
import { book, captainOf, graveNow } from '../sys/saga.js';
import { homeOf, linShut, ownDoor } from '../sys/captains.js';
import { BAY, BAY_PLACES } from '../data/asia.js';

/** Views with room for signs on the painting and for the notice with the news. */
const WIDE = '(min-width: 701px) and (min-height: 481px)';
const PLACES = ['governor', 'money', 'market', 'warehouse', 'tavern', 'shipyard'], OPEN = { market, shipyard, governor, tavern, warehouse, money: moneylender, ledger };

export const newsText = (app, e) => app.t(e.port === app.state.at ? 'news.here' : 'news.from', { port: app.t(`port.${e.port}`), what: app.t(e.fair ? running(e, app.state.day) ? 'news.fair' : 'news.fairSoon' : running(e, app.state.day) ? (e.up ? 'news.up' : 'news.down') : e.up ? 'news.soonUp' : 'news.soonDown', { from: app.date(e.start), low: app.t(`low.${e.good}`), good: app.t(`${e.up ? 'good' : 'low'}.${e.good}`), date: app.date(e.end) }) });

/** What came of our jobs and of the loan when we made fast. */
function landedText(app) {
	const { t, num, last: { landed } } = app;
	if (!landed) return '';
	const kept = landed.kept ?? [], broken = landed.broken ?? [], loan = app.state.loan;
	return [
		spoiledText(app), ...kept.map(({ job, pay }) => `${t(pay > job.pay ? 'job.keptExtra' : 'job.kept', { n: num(job.pay), extra: num(pay - job.pay) })}${job.kind === 'passenger' ? `${t('mark.gap')}${t(`who.${job.who}.bye`)}` : job.kind === 'letter' ? `${t('mark.gap')}${t('job.keptLetter')}` : ''}`),
		...broken.map(job => t('job.failed', { port: t(`port.${job.from}`) })), ...(landed.fell ?? []).map(p => t('standing.down', { port: t(`port.${p}`) })), landed.late && loan ? t('loan.becameLate', { n: num(loan.raise) }) : '',
	].filter(Boolean).join(t('mark.gap'));
}
/** One of several ways to say the same, another one each time. The variants of the other captains have their own names (key.2~thomas); without them the line comes less often. @returns {string | null} */
function turns(app, key, count) {
	const who = captainOf(app.state), own = who === 'ines' ? '' : `~${who}`, all = [key, ...[2, 3, 4, 5].map(i => `${key}.${i}`).filter(k => app.has(k + own))];
	return all.length > 1 ? app.t(all[count % all.length]) : count % 3 === 0 ? app.t(key) : null;
}
/** @returns {[string, 'calm' | 'amused' | 'worried']} */
function speech(app) {
	const { t, state: s, last } = app, q = s.quest;
	if (mayWork(s)) return [t('say.poor'), 'worried'];
	if (!s.trips) return owned(s, 'wine') >= 10 ? [t('say.loaded'), 'amused'] : [t(captainOf(s) === 'ines' || (!used(s) && book(s)?.story.stage === 'offer') ? 'say.start' : `say.${s.at}.${s.trips % 4 + 1}`), 'calm']; // the others speak of an empty hold and of somebody to meet
	if (last.towed) return [t('say.towed'), 'worried'];
	if (worst(s) < 0.5) return [t('say.hurt'), 'worried'];
	if (last.landed?.short && s.coins <= last.purse) return [t('say.short', { n: app.num(last.landed.short) }), 'worried'];
	if (last.sale < 0) return [t('say.loss'), 'worried'];
	const praise = last.sale > 0 && s.trips % 2 ? turns(app, 'say.profit', s.trips >> 1) : null, victory = last.won ? turns(app, 'say.won', s.won) : null;
	if (praise) return [praise, 'amused'];
	const fresh = newDoor(s);
	if (fresh) return [t(`door.${fresh}.open`), 'amused'];
	if (s.loan && !s.loan.late && s.loan.due - s.day <= 14) return [t('loan.soon', { date: app.date(s.loan.due), n: app.num(s.loan.owed) }), 'calm'];
	if (last.news?.length && !matchMedia(WIDE).matches) return [newsText(app, last.news[0]), 'calm'];
	if (victory) return [victory, 'amused'];
	if (letterAboard(s) && !q.stopped) return [t('say.letter'), 'calm'];
	if (q.id === 'magpie' && q.stage === 'active') { const { word } = magpieOdds(s); if (!huntReady(s)) return [`${t(q.alone ? 'say.magpieAlone' : 'say.magpie')}${t('mark.gap')}${t(`odds.magpie.${word}`)}`, 'calm']; if (flag(s).hull >= hullMax(flag(s)) * 0.8) return [t('say.ready'), 'calm']; }
	if (q.id === 'done' && last.ended) return [t('say.after'), 'calm'];
	return [t(`say.${s.at}.${s.trips % 4 + 1}`), s.trips % 2 ? 'amused' : 'calm'];
}

/** Annika has the key of her warehouse at home from the first day. lin = shut for good, because we trade through Lin Shouyi. */
const doorOf = (s, id) => (linShut(s, id) ? { open: false, fresh: false, left: 0, lin: true } : ownDoor(s, id) && !door(s, id).open ? { open: true, fresh: false, left: 0 } : door(s, id));

/** Who the captain is now: a choice of the story may change it (annika.role.<what was chosen>). */
const roleKey = app => { const who = captainOf(app.state); return Object.values(book(app.state)?.story.chosen ?? {}).map(c => `${who}.role.${c}`).findLast(app.has) ?? `${who}.role`; };

export function port(root, app, { open } = {}) {
	const { t } = app, s = app.state, name = t(`port.${s.at}`), sub = t(s.at === homeOf(s) ? 'port.home' : `port.${s.at}.sub`);
	root.innerHTML = `${bar(app, { title: name, sub })}<div class="view port" data-port="${s.at}">
		<div class="world" style="${app.scenery(s.at)}"><h2 class="town" aria-hidden="true"><b>${name}</b><small>${sub}</small></h2></div>
		<img class="captain" alt="${t(`${captainOf(s)}.alt`)}">
		<section class="talk panel" aria-live="polite"><h2>${t(captainOf(s))} <small>${t(roleKey(app))}</small></h2><p id="say"></p><button class="next" data-do="next"></button></section>
		<p class="notice" id="notice" hidden></p>
		<nav class="places" aria-label="${name}">${(s.at === BAY ? BAY_PLACES : PLACES).map(id => { const { open, fresh, left, lin } = doorOf(s, id), shut = !open, own = `sign.${id}.${s.at}`, note = lin ? t('door.lin.when') : shut ? t(left ? `door.left.${left}` : `door.${id}.when`) : fresh ? t('door.new') : ''; return `<button class="sign ${shut ? 'shut' : ''}" data-do="${shut ? 'shut' : 'open'}" data-id="${id}">${ic(id)}<span>${t(app.has(own) ? own : `sign.${id}`)}${note ? `<small class="${shut ? '' : 'fresh'}">${note}</small>` : ''}</span></button>`; }).join('')}
			<button class="btn sail" data-do="sail">${ic('sail')}${t('sign.sail')}</button>${s.trips >= 2 ? `<button class="btn book-btn" data-do="open" data-id="ledger" aria-label="${t('led.title')}">${ic('ledger')}<span>${t('led.title')}</span></button>` : ''}</nav>
		<section class="sheet panel" id="sheet" hidden></section></div>`;
	const view = root.querySelector('.view'), sheet = root.querySelector('#sheet'), say = root.querySelector('#say'), face = root.querySelector('.captain'), next = root.querySelector('.next');
	const world = root.querySelector('.world'), places = root.querySelector('.places');
	const signs = [...root.querySelectorAll('.sign')], sail = root.querySelector('.sail');
	for (const sign of signs) { const [l, top, pole] = app.signs(s.at, sign.dataset.id); sign.style.cssText = `--l:${l}%;--t:${top}%;--pole:${pole}px`; }
	// On a large view the signs belong to the painting; on phones they are a grid beside or under it.
	const wide = matchMedia(WIDE);
	/** Nothing may cut off or cover a sign: the edges of the view, the panels, the captain, another sign. */
	function clear() {
		const frame = view.getBoundingClientRect(), box = e => e.getBoundingClientRect(), hers = box(face), boxes = signs.map(box);
		const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
		const others = [...view.querySelectorAll('.talk, .notice:not([hidden]), .sail, .book-btn')].map(box).concat({ left: hers.left, top: hers.top + hers.height * 0.06, right: hers.left + hers.width * 0.72, bottom: hers.bottom });
		return boxes.every((b, i) => b.left > frame.left + 4 && b.right < frame.right - 4 && b.top > frame.top + 4 && b.bottom < frame.bottom - 4 && !others.some(o => over(b, o)) && !boxes.some((c, j) => j > i && over(b, c)));
	}
	/** On a phone the name stands beside the captain's words: a long one gets smaller letters, so that it never runs under them. */
	function fitTown() {
		const town = root.querySelector('.town'), name = town.firstChild; town.style.fontSize = '';
		if (!town.getClientRects().length) return;
		const room = root.querySelector('.talk').getBoundingClientRect().left - name.getBoundingClientRect().left - 6, wide = name.getBoundingClientRect().width;
		if (wide > room) town.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(town).fontSize) * room / wide * 2) / 2}px`;
	}
	/** The signs hang in the painting when all of them can be seen, otherwise they stand in a grid beside it. */
	function place() {
		view.classList.remove('tablet');
		if (wide.matches) world.append(...signs);
		const fits = wide.matches && clear();
		view.classList.toggle('tablet', wide.matches && !fits);
		if (!fits) for (const sign of signs) places.insertBefore(sign, sail);
	}

	let step, current = null, shown = null, told = false;
	const talk = (text, mood) => { say.textContent = text; const src = app.captain(mood); if (face.getAttribute('src') !== src) face.src = src; };
	function refresh() {
		const grave = graveNow(s) && !mayWork(s); // after a heavy scene the captain does not smile until we sail
		step = shownStep(s);
		stats(root, app);
		const [words, mood] = speech(app), landed = app.last.sale ? '' : landedText(app);
		const look = grave && mood === 'amused' ? 'calm' : mood;
		talk(landed ? `${landed}${app.last.towed || worst(s) < 0.5 ? ` ${words}` : ''}` : words, app.last.landed?.broken?.length ? 'worried' : look);
		next.innerHTML = `<i class="pennant" aria-hidden="true"></i><span><b>${t('next')}${t('mark.colon')}</b>${stepText(app, step)}</span>`;
		// One thing at a time: news of a door or of a job first, the sum we save for when we look up again.
		const news = !!landed || !!newDoor(s);
		if (step.aim && (told || !news)) {
			const sum = aimText(app, step);
			say.textContent = news ? sum : `${say.textContent} ${sum}`;
		}
		told = true;
		for (const sign of signs) sign.classList.toggle('mark', sign.dataset.id === step.go);
		for (const c of ['mark', 'red']) sail.classList.toggle(c, step.go === 'map');
		const note = root.querySelector('#notice'), latest = s.news.at(-1);
		note.hidden = !latest; if (latest) note.textContent = newsText(app, latest);
		if (!current && !view.matches('.tablet')) place();
		root.dataset.next = `${step.key} ${step.go} ${step.good ?? step.vars.kind ?? step.to ?? ''}`;
	}
	const ctl = {
		sheet, refresh,
		done() { app.commit(); refresh(); },
		close(focus = true) {
			if (!current) return;
			hush();
			view.classList.remove('open'); sheet.hidden = true; sheet.innerHTML = ''; root.dataset.sheet = '';
			const id = current; current = null; shown = null;
			refresh();
			if (focus) places.parentElement.querySelector(`[data-do=open][data-id=${id}]`)?.focus({ preventScroll: true });
		},
	};
	function show(id) {
		if (current) ctl.close(false);
		hush();
		current = id; view.classList.add('open'); sheet.hidden = false; sheet.className = `sheet panel ${id}`; root.dataset.sheet = id;
		shown = OPEN[id](sheet, app, ctl);
		sheet.querySelector('[data-k=close]')?.focus({ preventScroll: true });
	}
	presses(root, {
		menu: () => app.settings(),
		open: ({ id }) => { app.audio.play('press'); show(id); },
		shut: ({ id }) => { const { left, lin } = doorOf(s, id); app.audio.play('press'); talk(lin ? t(`door.${id}.lin`) : left ? t(`door.${id}.left`, { voyages: app.count('voyages', left) }) : t(`door.${id}.shut`), 'calm'); },
		next: () => { app.audio.play('press'); if (step.go !== 'map') return show(step.go); app.go('map', step.quiet ? { to: step.to } : {}); if (step.quiet) document.querySelector('.voyage [data-do=sail]')?.focus({ preventScroll: true }); }, // the chart marks trade: the way of the story is opened there at once
		sail: () => { app.audio.play('press'); app.go('map'); },
		close: () => { app.audio.play('press'); ctl.close(); },
		act: (data, b) => shown?.(data, b),
	});
	app.esc = () => { if (!current) return false; ctl.close(); return true; };
	addEventListener('resize', place); addEventListener('resize', fitTown); fitTown(); document.fonts?.ready.then(() => { if (view.isConnected) fitTown(); });
	refresh();
	if (open) show(open);
	return () => { removeEventListener('resize', place); removeEventListener('resize', fitTown); };
}
