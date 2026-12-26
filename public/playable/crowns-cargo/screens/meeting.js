// A meeting at sea: Fight, Flee or Pay, each with its chance or price before the press. Then the card after a battle.
import { MAGPIE } from '../data/quests.js';
import { odds } from '../sys/odds.js';
import { battleSetup, dayAt, decide, harbour } from '../sys/voyage.js';
import { used } from '../sys/market.js';
import { captainOf } from '../sys/saga.js';
import { chapter2 } from '../sys/ports.js';
import { flag, hullMax, sailsMax, shipArt } from '../sys/ship.js';
import { afloat, bar, flagName, gauge, hush, ic, oddsText, presses, shape, stats } from './kit.js';
import { hookHint } from './hint.js';
import { storyHail, storyResult, storyWay } from './talk.js';

/** What the captains with a name say, from the story and from the governors' board. */
function special(app, s, m) {
	const { t } = app;
	if (m.kind === 'story') return storyHail(app, s);
	if (m.kind === 'bounty') return t(`${m.who}.hail`);
	if (m.kind !== 'kalfas') return null;
	return `${t(m.enemies[1] ? 'meet2.kalfas' : 'meet2.kalfasAlone', { b: m.enemies[1] && t(m.enemies[1].nameKey) })}${t('mark.gap')}${t(s.story2.met ? 'meet2.again' : `meet2.${m.name ?? 'own'}`)}`;
}
export function meeting(root, app, { s, v, then }) {
	const { t, num } = app, m = v.meeting, names = m.enemies.map(e => t(e.nameKey)), share = odds(battleSetup(s, m));
	const text = special(app, s, m) ?? (m.kind === 'first' ? t('meet.first', { a: names[0] }) : m.kind === 'magpie' ? t(names[1] ? 'meet.magpie' : 'meet.magpieAlone', { b: names[1] }) + (s.quest.tries >= MAGPIE.help ? `${t('mark.gap')}${t('meet.magpieHelp')}` : s.quest.tries >= MAGPIE.worn ? `${t('mark.gap')}${t('meet.magpieWorn')}` : '') : t(names[1] ? 'meet.two' : 'meet.one', { a: names[0], b: names[1] }));
	const can = act => m.options?.includes(act);
	const option = (act, icon, title, words, { cls = '', off = false } = {}) => `<button class="btn option ${cls}" data-do="${act}" ${off ? 'disabled' : ''}>${ic(icon)}<span><b>${title}</b><small>${words}</small></span></button>`;
	root.innerHTML = `${bar(app, { title: t('meet.title'), sub: names.join(t('mark.list')) })}<div class="view meeting${m.kind === 'story' ? ' told' : ''}"><div class="water" style="background-image:url(${app.art('sea.webp')})"></div>
		${v.hunt && app.rook() ? `<img class="captain rook" src="${app.rook()}" alt="${t('rook.alt')}">` : `<img class="captain" src="${app.captain('worried')}" alt="${t(`${captainOf(s)}.alt`)}">`}
		<section class="panel meet">${v.hunt && app.rook() ? `<img class="face medal" src="${app.rookFace()}" alt="">` : ''}<h2>${t('meet.title')}</h2><p>${text}</p>${hookHint(app, s, m)}${m.kind === 'pirate' && chapter2(s) ? `<p class="soft">${[...new Set(m.enemies.map(e => e.sprite))].filter(x => app.has(`prize.${x}`)).map(x => t(`prize.${x}`)).join(t('mark.gap'))}</p>` : ''}<div class="options">
			${option('fight', 'round', t('meet.fight'), `${t('meet.fightText', { odds: oddsText(app, share) })}${t('mark.gap')}${t(used(s) ? 'meet.lose' : 'meet.loseEmpty')}`, { cls: 'red' })}
			${m.kind === 'story' ? storyWay(app, m, option) : can('guard') ? option('guard', 'sail', t('meet.magpieGuard'), t('meet.magpieGuardText')) : can('show') ? option('show', 'chart', t('meet2.show'), t('meet2.showText')) : ''}
			${can('turn') ? option('turn', 'retreat', t('meet.turn'), v.hunt ? t('meet.turnText') : t({ kalfas: 'meet2.turnText', story: 'tale.turn' }[m.kind] ?? 'meet.turnBack', { port: t(`port.${v.from}`) })) : `${option('flee', 'canvas', t('meet.flee'), t('meet.fleeText', { n: Math.min(9, Math.round(m.flee * 10)) }))}
			${option('pay', 'coin', t('meet.pay', { n: num(m.pay) }), t(m.pay <= s.coins ? 'meet.payText' : 'meet.payNo', { n: num(m.pay), of: num(s.coins) }), { off: m.pay > s.coins })}`}</div></section></div>`;
	stats(root, app, s, s.day + dayAt(v, v.hunt ? 1 : m.at));
	const section = root.querySelector('.meet');
	const caught = () => { section.innerHTML = `<h2>${t('meet.title')}</h2><p>${t('meet.caught')}</p><div class="options">${option('fight', 'round', t('meet.fight'), t('meet.fightText', { odds: oddsText(app, share) }), { cls: 'red' })}</div>`; };
	if (v.stage === 'caught') caught();
	const { slim, low } = shape(), big = m.enemies.map((e, i) => ({ sprite: e.sprite, ...(slim || low ? { x: i ? 0.17 : names[1] ? 0.62 : 0.45, wide: i ? 0.27 : 0.5 } : { x: i ? 0.13 : 0.4, wide: i ? 0.13 : 0.26 }), ...(low && { x: i ? 0.08 : 0.24, wide: i ? 0.13 : 0.26 }), deep: slim ? (i ? 0.015 : 0.04) : i ? 0.035 : 0.1, most: i ? 170 : 370 })).reverse();
	const off = afloat(root.querySelector('.view'), app, big);
	const act = (choice, sound) => () => { if (!decide(s, choice)) return; app.audio.play(sound); then(); };
	presses(root, {
		menu: () => app.settings(),
		fight: act('fight', 'bell'), pay: act('pay', 'coin'), turn: act('turn', 'press'), show: act('show', 'page'), toll: act('toll', 'coin'), guard: act('guard', 'bell'),
		flee: () => {
			app.audio.play('sail');
			if (!decide(s, 'flee')) return;
			if (v.stage !== 'caught') return then();
			app.commit(); hush(); caught();
			app.audio.play('warn'); section.querySelector('button').focus({ preventScroll: true });
		},
	});
	return off;
}

/** What the crew gets when we are in port again, before anybody wonders where the coins have gone. */
function wages({ t, num, count }, s) { const then = structuredClone(s), { cost, days } = harbour(then); return cost ? t('result.lostWages', { n: num(cost), days: count('days', days), left: num(then.coins) }) : ''; }
/** The announced blow that cost us most, and what would have stopped it. */
function lesson({ t, has }, { worst }) { return worst && has(`battle.cost.${worst.kind}`) && has(`battle.missed.${worst.kind}`) ? `<p class="soft lesson">${t(`battle.cost.${worst.kind}`, { n: worst.n })}${t('mark.stop')}${t(`battle.missed.${worst.kind}`)}${t('mark.end')}</p>` : ''; }
export function result(root, app, { s, v, then }) {
	const { t } = app, card = v.card, won = card.outcome === 'won', lost = card.outcome === 'lost', goods = list => (list.length ? list.map(c => `<span class="lot">${ic(c.good)}${c.n} ${app.low(c.good, c.n)}</span>`).join('') : t('result.nothing'));
	const none = won && !card.sunk && !card.boarded, head = t(none ? 'result.away' : `result.${card.outcome}`);
	const named = card.kind === 'kalfas' ? 'result2' : card.kind === 'bounty' ? card.who : null;
	const words = card.kind === 'story' ? storyResult(app, card, lost) : named ? `${t(`${named}.${card.done ? 'won' : lost ? 'lost' : 'away'}`)}${card.bounty ? `${t('mark.gap')}${t('result.bounty', { n: app.num(card.bounty) })}` : ''}` : card.magpie ? t(won && card.book ? 'result.magpieWon' : lost ? (card.alone ? 'result.magpieLostAlone' : 'result.magpieLost') : 'result.magpieRetreat') : won ? t(none ? 'result.awayText' : card.away ? 'result.someAway' : ['result.wonText', 'result.wonText.2', 'result.wonText.3', 'result.wonText.4'][s.won % 4]) : lost ? `${t('result.lostText', { port: t(`port.${card.port}`) })}${t('mark.gap')}${t('result.lostSafe')} ${wages(app, s)}` : t('result.retreatedText');
	root.innerHTML = `${bar(app, { title: head, sub: flagName(app, s) })}<div class="view meeting after ${card.outcome}${card.kind === 'story' ? ' told' : ''}"><div class="water" style="background-image:url(${app.art('sea.webp')})"></div><img class="captain" src="${app.captain(won ? 'amused' : 'worried')}" alt="${t(`${captainOf(s)}.alt`)}">
		<section class="panel meet result ${card.outcome}"><h2>${head}</h2><p>${v.unseen ? `${t('result.unseen')}${t('mark.gap')}` : ''}${words}</p>${lost ? lesson(app, card) : ''}
		<dl class="spoils">${won && !none ? `<dt>${t('result.coins')}</dt><dd class="num fine">${ic('coin')}${app.signed(card.coins)}</dd><dt>${t('result.cargo')}</dt><dd>${goods(card.cargo)}${card.left ? ` <small>${t('result.left', { n: card.left })}</small>` : ''}</dd>` : ''}${lost ? `<dt>${t('result.lostCargo')}</dt><dd class="bad">${goods(card.lost)}</dd>` : ''}</dl>
		<div class="gauges">${gauge(t('hull'), card.hull, hullMax(flag(s)))}${gauge(t('sails'), card.sails, sailsMax(), 's')}</div>${card.hull < hullMax(flag(s)) * 0.6 ? `<p class="soft">${t('result.hurt')}</p>` : ''}
		<button class="btn red big" data-do="on">${ic('sail')}${lost ? t('result.toPort', { port: t(`port.${card.port}`) }) : t('result.sail')}</button></section></div>`;
	stats(root, app, s, s.day + dayAt(v, v.hunt ? 1 : v.meeting.at));
	const { slim, low } = shape(), worn = 1 - card.hull / hullMax(flag(s));
	const off = afloat(root.querySelector('.view'), app, [{ sprite: shipArt(s, flag(s)), x: slim ? 0.45 : low ? 0.2 : 0.4, wide: slim ? 0.52 : low ? 0.3 : 0.27, most: 340, deep: slim ? 0.05 : 0.12, list: lost ? 9 : worn > 0.4 ? 4 : 0, hurt: worn > 0.4 }]);
	presses(root, { menu: () => app.settings(), on: () => { app.audio.play('press'); then(); } });
	root.querySelector('[data-do=on]').focus({ preventScroll: true });
	return off;
}
