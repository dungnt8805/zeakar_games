// The "Next" line in words, for the port and for whoever waits in the governor's room.
import { guided } from '../sys/quests.js';
import { shipOf } from '../sys/ship.js';
import { shipName } from './kit.js';

/** What the step saves for, or ''. */
export function aimText(app, step) {
	const { aim } = step, { t, num } = app, sale = aim?.sale;
	if (!aim) return '';
	const key = sale ? 'next.aimSell' : { east: 'next.aimEast', story: 'next.aimPay', licence: 'next.aimSea', ship: 'next.aimSea' }[aim.kind] ?? (app.state.quest.id === 'magpie' ? 'next.aim' : 'next.aimFor');
	return t(key, { ...(sale && { ship: shipName(app, shipOf(app.state, sale.id)), sale: num(sale.coins) }), coins: num(aim.coins), keep: num(aim.keep ?? 0), short: num(aim.short), ...(app.has(`what.${aim.kind}`) && { what: t(`what.${aim.kind}`) }) });
}
/** Text of the next step with all names filled in. */
export function stepText(app, step) {
	const { t } = app, v = { ...step.vars };
	if (step.goal && step.go === 'map') return t('next.onward', { stop: t(`port.${step.to}`), port: t(`port.${step.goal}`) }); // the chart flags the stop, so the line names both
	if (step.key === 'next.sellShip' && !v.type) return t(v.first ? 'next.sellEldest' : 'next.sellSpare', { ship: shipName(app, shipOf(app.state, v.ship)) }); // not for another ship: the purse is too small for so many crews
	if (step.key === 'next.sellShip') return t(step.key, { ship: shipName(app, shipOf(app.state, v.ship)), type: t(`ship.${v.type}`).toLowerCase() });
	if (step.key === 'step.guns' && step.id) return t('step.gunsFit', { ship: shipName(app, shipOf(app.state, step.id)), n: v.n });
	if (step.key === 'step.guns' && v.ship) return t('step.gunsBuy', { ship: t(`ship.${v.ship}`).toLowerCase(), n: v.n });
	if (v.port) v.port = t(`port.${v.port}`);
	if (v.want) v.want = t(`low.${v.want}`);
	if (v.good) v.good = v.n === 1 ? app.low(v.good, 1) : t(`low.${v.good}`);
	if (v.ship) v.ship = t(`ship.${v.ship}`).toLowerCase();
	if (v.kind) v.what = t(`what.${v.kind}`);
	for (const name of ['who', 'officer']) if (v[name] && app.has(v[name])) v[name] = t(v[name]); // people of the stories
	if (v.n > 999) v.n = app.num(v.n);
	return t(step.key === 'next.buy' && !guided(app.state) ? 'next.load' : step.key, v);
}
