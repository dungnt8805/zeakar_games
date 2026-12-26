// Title, the choice of a captain, and settings.
import { TITLE } from '../art/sheets.js';
import { CAPTAINS } from '../data/captains.js';
import { FACE_OF } from '../sys/saga.js';
import { hush, ic, presses, repaint } from './kit.js';

/** Where the others stand while somebody of the four is still missing. [face, centre x %, top y %, height %] */
const THREE = { wide: [['hale', 48, 39, 70], ['ines-amused', 18, 39, 72], ['marco', 79, 44, 66]], tall: [['hale', 52, 38, 45], ['ines-amused', 25, 52, 42], ['marco', 80, 54, 40]] };
/** What each captain does better, in percent, from the same numbers as the rules. */
const PERCENT = { ines: c => (c.speed - 1) * 100, thomas: c => (c.battle.round - 1) * 100, annika: c => (1 - c.buy) * 100, marco: () => 0 };
const where = ({ t, date, year, num }, s) => t(s.sea ? 'title.whereSea' : 'title.where', { port: t(`port.${s.sea?.hunt ? 'cape' : s.sea?.to ?? s.at}`), date: date(s.day), year: year(s.day), coins: num(s.coins) });

export function title(root, app, { choose = false } = {}) {
	const { t } = app, all = app.voyages(), s = app.state, crowd = all.length === 4 ? { wide: TITLE.people, tall: TITLE.peopleTall } : THREE;
	const people = view => crowd[view].map(([face, x, y, h]) => `<img class="${view}" src="${app.face(face)}" alt="" style="--x:${x}%;--y:${y}%;--h:${h}%">`).join('');
	root.innerHTML = `<div class="view front" style="--wide:url(${app.art(TITLE.wide)});--tall:url(${app.art(TITLE.tall)})"><div class="sky"></div><div class="crowd" role="img" aria-label="${t('title.crowd')}">${people('wide')}${people('tall')}</div>
		<div class="cart"><h1>${t('game.name').replace('&', '<b>&amp;</b>')}</h1><p>${t('game.line')}</p></div><div class="host"></div></div>`;
	const view = root.firstChild, host = view.querySelector('.host');
	let who = s?.captain ?? 'ines', ask = false;
	const main = () => {
		app.esc = null;
		view.classList.remove('choosing');
		host.innerHTML = `<div class="choices" id="choices">${s ? `<p class="where"><span><b>${t(who)}${t('mark.end')}</b>${t('mark.gap')}${where(app, s)}</span></p>` : app.broken ? `<p class="where"><span>${t('title.broken')}</span></p>` : ''}
			${s ? `<button class="btn red big" data-do="go">${ic('sail')}${t('title.continue')}</button>` : ''}<button class="btn ${s ? '' : 'red big'}" data-do="fresh">${s ? '' : ic('sail')}${t(s ? 'title.captains' : 'title.new')}</button><button class="btn" data-do="menu">${t('title.settings')}</button></div>`;
	};
	const list = () => {
		app.esc = () => { if (ask) keep(); else back(); return true; };
		view.classList.add('choosing');
		const { state, broken } = all.find(v => v.captain === who), face = FACE_OF[who];
		repaint(host, `<section class="panel choose" aria-label="${t('choose.title')}"><header><h2>${t('choose.title')}</h2><button class="btn" data-do="back" data-k="close">${t('back')}</button></header>
			<div class="who">${all.map(v => `<button class="${v.captain === who ? 'on' : ''}" data-do="pick" data-id="${v.captain}" data-k="${v.captain}" aria-pressed="${v.captain === who}"><img src="${app.face(`${FACE_OF[v.captain]}-medal`)}" alt=""><span>${t(`${v.captain}.first`)}</span>${v.state ? `<small>${t('choose.saved')}</small>` : ''}</button>`).join('')}</div>
			<div class="about" data-scroll><img src="${app.face(face)}" alt=""><div><h3>${t(who)}</h3><p class="voice">${t(`choose.${who}.voice`)}</p>
				<p><b>${t('choose.better')}${t('mark.end')}</b>${t('mark.gap')}${t(`choose.${who}.does`, { percent: Math.round(PERCENT[who](CAPTAINS[who])) })}</p><p><b>${t('choose.story')}${t('mark.end')}</b>${t('mark.gap')}${t(`choose.${who}.story`)}</p></div></div>
			${state ? `<p class="saved">${ask ? t('title.over', { port: t(`port.${state.at}`), date: app.date(state.day) }) : where(app, state)}</p>` : broken ? `<p class="saved">${t('title.broken')}</p>` : ''}
			<div class="two">${ask ? `<button class="btn red" data-do="sail" data-k="yes">${t('title.overYes')}</button><button class="btn" data-do="keep" data-k="no">${t('title.overNo')}</button>`
		: state ? `<button class="btn red" data-do="go" data-k="go">${t('title.continue')}</button><button class="btn" data-do="again" data-k="again">${t('title.overYes')}</button>` : `<button class="btn red" data-do="sail" data-k="go">${ic('sail')}${t('choose.sail')}</button>`}</div></section>`);
	};
	const turn = (sound, paint, focus) => { app.audio.play(sound); paint(); host.querySelector(focus)?.focus({ preventScroll: true }); };
	const back = () => { ask = false; who = s?.captain ?? 'ines'; hush(); turn('press', main, 'button'); }, keep = () => { ask = false; turn('press', list, '[data-k=go]'); };
	if (choose) list(); else main();
	presses(root, {
		go: () => { app.audio.play('press'); app.resume(all.find(v => v.captain === who).state); },
		menu: () => app.settings(),
		fresh: () => { hush(); turn('page', list, `[data-id=${who}]`); },
		back,
		pick: d => { who = d.id; ask = false; turn('press', list, `[data-id=${who}]`); },
		again: () => { ask = true; hush(); turn('press', list, '[data-k=no]'); },
		keep,
		sail: () => { app.audio.play('bell'); app.begin(undefined, who); },
	});
}

/** Opens over any screen. */
export function settings(root, app) {
	const { t } = app, before = document.activeElement, box = document.createElement('div');
	box.className = 'over';
	box.dataset.overlay = 'settings';
	let ask = false, how = false;
	const close = () => { removeEventListener('keydown', key, true); box.remove(); hush(); before?.focus?.({ preventScroll: true }); };
	const key = e => {
		if (e.key !== 'Tab') return;
		const all = [...box.querySelectorAll('button:not(:disabled)')], at = all.indexOf(document.activeElement);
		if (e.shiftKey ? at <= 0 : at === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
	};
	const row = (name, on, yes, no) => `<div class="setrow"><span>${t(`set.${name}`)}</span><button class="btn ${on ? 'blue' : ''}" data-do="${name}" role="switch" aria-checked="${on}" aria-label="${t(`set.${name}`)}">${on ? yes : no}</button></div>`;
	/** How loud the music is; one press goes on to the next. */
	const LOUD = [[0.7, 'set.normal'], [1, 'set.full'], [0, 'set.off'], [0.4, 'set.soft']], at = () => Math.max(0, LOUD.findIndex(([v]) => v === app.prefs.music));
	const musicRow = () => { const [value, word] = LOUD[at()]; return `<div class="setrow"><span>${t('set.music')}</span><button class="btn ${value ? 'blue' : ''}" data-do="music" aria-label="${t('set.music')}${t('mark.colon')}${t(word)}">${t(word)}</button></div>`; };
	const paint = focus => {
		if (how) { box.innerHTML = `<section class="panel small how" role="dialog" aria-modal="true" aria-label="${t('how.title')}"><header><h2>${t('how.title')}</h2><button class="btn" data-do="back">${t('close')}</button></header><div data-scroll tabindex="0">${t('how.text').split('|').map(p => `<p>${p}</p>`).join('')}</div></section>`; box.querySelector('.btn').focus({ preventScroll: true }); return; }
		box.innerHTML = `<section class="panel small" role="dialog" aria-modal="true" aria-label="${t('set.title')}"><header><h2>${t('set.title')}</h2><button class="btn" data-do="close">${t('close')}</button></header>
			${row('sound', app.prefs.sound, t('set.on'), t('set.off'))}${musicRow()}${row('motion', !app.calm(), t('set.full'), t('set.less'))}
			<button class="btn how-btn" data-do="how">${t('how.title')}</button>
			<p class="soft">${t(app.state?.sea ? 'set.savedSea' : 'set.saved')}</p>
			${ask ? `<p>${t('set.deleteAsk', { name: t(app.state.captain ?? 'ines'), coins: app.num(app.state.coins), day: app.num(app.state.day + 1) })}</p><div class="two"><button class="btn red" data-do="yes">${t('set.deleteYes')}</button><button class="btn" data-do="no">${t('set.deleteNo')}</button></div>`
		: `<div class="two">${app.place === 'title' ? '' : `<button class="btn" data-do="title">${t('set.title2')}</button>`}<button class="btn" data-do="delete" ${app.state ? '' : 'disabled'}>${t(app.state ? 'set.delete' : 'set.none')}</button></div>`}</section>`;
		box.querySelector(`[data-do=${focus}]`)?.focus({ preventScroll: true });
	};
	presses(box, {
		close,
		sound: () => { app.setPref('sound', !app.prefs.sound); app.audio.play('press'); paint('sound'); },
		music: () => { app.setPref('music', LOUD[(at() + 1) % LOUD.length][0]); app.audio.play('press'); paint('music'); },
		motion: () => { app.setPref('calm', !app.calm()); app.audio.play('press'); paint('motion'); },
		how: () => { how = true; app.audio.play('page'); hush(); paint(); },
		back: () => { how = false; app.audio.play('press'); hush(); paint('how'); },
		delete: () => { ask = true; hush(); paint('no'); },
		no: () => { ask = false; paint('delete'); },
		yes: () => { close(); app.erase(); },
		title: () => { close(); app.go('title'); },
	});
	root.append(box);
	addEventListener('keydown', key, true);
	paint('close');
	return { close, get open() { return box.isConnected; } };
}
