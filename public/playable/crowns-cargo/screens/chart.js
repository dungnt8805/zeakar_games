// The painted chart with its ports, used by the map and by the voyage.
import { CHARTS } from '../art/sheets.js';
import { ASIA_CHART } from '../data/asia.js';
import { CHART } from '../data/world.js';
import { asia, atlantic, openPorts } from '../sys/ports.js';
import { chartShip, paragraphs } from './kit.js';

export const WIDTH = 1280, HEIGHT = 760;
/** A soft line through the points. */
export function curve(p) {
	let d = `M${p[0]}`;
	for (let i = 0; i + 1 < p.length; i++) {
		const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], e = p[i + 2] ?? c;
		d += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`;
	}
	return d;
}
/** @param {{here?: string, open?: string[], goal?: string | null, beyond?: string | null, hunt?: boolean}} what */
export function chartHtml(app, { here, open = [], goal = null, beyond = null, hunt = false }) {
	const { t } = app, known = openPorts(app.state), east = asia(app.state), west = atlantic(app.state);
	// The sheets are lifted one after the other: first America, then Asia. Under a sheet there are no names.
	const ports = east ? { ...CHART, ...ASIA_CHART } : west ? Object.fromEntries(Object.entries(CHART).filter(([id]) => !ASIA_CHART[id] || id === 'capetown')) : CHART;
	return `<div class="chart" style="background-image:url(${app.art(east ? CHARTS.world : west ? CHARTS.atlantic2 : CHARTS.europe)})"><img class="rose" src="${app.art('rose.webp')}" alt="" draggable="false">
		${west ? '' : `<div class="uncharted" style="left:92px;top:262px;--r:-14deg">${paragraphs(t('map.blank'))}</div>`}${east ? '' : `<div class="uncharted" style="left:1158px;top:${west ? 128 : 205}px;--r:8deg">${paragraphs(t('map.blank'))}</div>`}
		<div class="cart small"><b>${t('game.name')}</b><span>${t('map.cart1')}</span><span>${t('map.cart2')}</span></div>
		<svg class="route" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true"><path class="r0"/><path class="r1"/><path class="r2 dash"/></svg>
		${Object.entries(ports).filter(([id, c]) => c[3] !== 'hunt' || hunt).map(([id, [x, y, side, kind = '']]) => {
		const can = open.includes(id);
		return `<div class="port ${id === here ? 'here' : ''} ${can || known.includes(id) ? '' : 'far'} ${kind === 'hunt' ? 'foe' : ''}" data-port="${id}" data-s="${side}" style="--x:${x}px;--y:${y}px"><button ${can ? `data-do="pick" data-id="${id}" data-k="${id}" aria-pressed="false"` : 'tabindex="-1" disabled'}><i class="dot"></i><span class="tag">${goal === id || beyond === id ? `<i class="pennant" role="img" aria-label="${t('map.flag')}"></i>` : ''}${t(`port.${id}`)}</span></button></div>`;
	}).join('')}<i class="ship" style="background-image:url(${chartShip(app)})"></i></div>`;
}
export function drawRoute(root, via) { for (const p of root.querySelectorAll('.route path')) p.setAttribute('d', via ? curve(via) : ''); }
