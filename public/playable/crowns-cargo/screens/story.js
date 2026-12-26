// Story moments and the end card.
import { chartShip, ic, paragraphs, presses } from './kit.js';

export function story(root, app, { id, then }) {
	const { t } = app;
	root.innerHTML = `<div class="view tale" data-story="${id}"><div class="chartback" style="background-image:url(${app.art('chart.webp')})"></div><div class="shade"></div>${id === 'letters' && app.rook() ? `<img class="captain rook" src="${app.rook()}" alt="${t('rook.alt')}">` : `<img class="captain" src="${app.ines(id === 'cargo' ? 'worried' : 'calm')}" alt="${t('ines.alt')}">`}
		<section class="panel page"><h1>${t(`story.${id}.title`)}</h1><div data-scroll>${paragraphs(t(`story.${id}`))}</div><button class="btn red big" data-do="on">${t(`story.${id}.go`)}</button></section></div>`;
	presses(root, { on: () => { app.audio.play('page'); then(); } });
	root.querySelector('button').focus({ preventScroll: true });
	app.audio.play('page');
}

export function end(root, app) {
	const { t, num, state: s } = app, e = s.ended;
	const figure = (icon, name, value) => `<div>${ic(icon)}<dt>${t(`end.${name}`)}</dt><dd class="num">${num(value)}</dd></div>`;
	root.innerHTML = `<div class="view tale ending"><div class="chartback west" style="background-image:url(${app.art('chart.webp')})"><i class="ship" style="background-image:url(${chartShip(app)})"></i></div><div class="shade"></div>
		<section class="panel page"><div data-scroll><p class="soft">${t('end.kicker')}</p><h1>${t('end1.title')}</h1><p>${t(!s.captain || s.captain === 'ines' ? 'end1.text' : 'end1.other')}</p><dl class="figures">${figure('date', 'days', e.day)}${figure('coin', 'coins', e.coins)}${figure('round', 'won', e.won)}${figure('sail', 'trips', e.trips)}</dl></div>
		<div class="two"><button class="btn red big" data-do="on">${t('end.go')}</button><button class="btn" data-do="title">${t('end.title2')}</button></div></section></div>`;
	if (!s.endSeen) { s.endSeen = true; app.commit(); }
	app.audio.play('win');
	presses(root, { on: () => { app.audio.play('press'); app.go('port'); }, title: () => { app.audio.play('press'); app.go('title'); } });
	root.querySelector('button').focus({ preventScroll: true });
}
