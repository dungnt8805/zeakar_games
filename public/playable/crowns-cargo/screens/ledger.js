// The ledger: prices as last seen in every port, promises with a day, and what the fleet costs.
import { GOODS } from '../data/world.js';
import { TYPES } from '../data/ship.js';
import { OFFICERS } from '../data/places.js';
import { jobPlan } from '../sys/actions.js';
import { CARGO, deeds, fortune } from '../sys/deeds.js';
import { owned, running } from '../sys/market.js';
import { door } from '../sys/doors.js';
import { atlantic, atlanticPlan, chapter2, dayCost, goodsOn, openPorts, voyageDays } from '../sys/ports.js';
import { crewCost, hold, holdOf, hullMax } from '../sys/ship.js';
import { ic, repaint, shipName } from './kit.js';
import { storyEntry } from './talk.js';

/** The three things that open the ocean, with a tick for each that we have. Also shown on the chart. */
export function checklist(app) {
	const { t, num, state: s } = app, p = atlanticPlan(s);
	return `<div class="ocean"><h3>${t('ocean.title')}</h3><ul>${[[p.chapter, 'ocean.chapter', {}], [p.licence, 'ocean.licence', { port: t(`port.${p.port}`), n: num(p.cost) }], [p.ship, 'ocean.ship', {}]].map(([done, key, vars]) => `<li class="${done ? 'done' : ''}"><i aria-hidden="true">${done ? '✓' : ''}</i><span class="sr">${t(done ? 'ocean.done' : 'ocean.open')}${t('mark.colon')}</span>${t(key, vars)}</li>`).join('')}</ul></div>`;
}

export function ledger(sheet, app) {
	const { t, num } = app, s = app.state, goods = goodsOn(s);
	let view = 'prices', good = goods.slice().sort((a, b) => owned(s, b) - owned(s, a))[0];
	function prices() {
		const ports = openPorts(s).map(p => ({ p, seen: s.seen[p], days: p === s.at ? 0 : voyageDays(s, p), news: s.news.find(e => e.port === p && e.good === good) })).filter(x => x.seen), top = Math.max(...ports.map(x => x.seen.pays[good])), low = Math.min(...ports.map(x => x.seen.asks[good]));
		return `<div class="kinds" role="radiogroup" aria-label="${t('market.goods')}">${goods.map(g => `<button role="radio" aria-checked="${g === good}" aria-label="${t(`good.${g}`)}" data-do="act" data-act="good" data-id="${g}" data-k="good-${g}">${ic(g)}</button>`).join('')}</div>
			<h3 class="which">${t(`good.${good}`)} <small>${t(`from.${GOODS[good].maker}`)}${owned(s, good) ? `${t('mark.list')}${t('market.own', { n: owned(s, good) })}` : ''}</small></h3>
			<table class="num"><thead><tr><th>${t('led.port')}</th><th>${t('led.asks')}</th><th>${t('led.pays')}</th><th>${t('led.seen')}</th></tr></thead><tbody>${ports.map(({ p, seen, days, news }) => `<tr><th>${t(`port.${p}`)}<small>${days ? app.count('days', days) : t('led.here')}</small></th><td class="${seen.asks[good] === low ? 'fine' : ''}">${seen.asks[good]}</td><td class="${seen.pays[good] === top ? 'fine' : ''}">${seen.pays[good]}${news ? `<small class="${news.up ? 'up' : 'down'}">${t(running(news, s.day) ? (news.up ? 'led.up' : 'led.down') : news.up ? 'led.fromUp' : 'led.fromDown', { from: app.date(news.start), date: app.date(news.end) })}</small>` : ''}</td><td>${app.led(seen.day)}</td></tr>`).join('')}</tbody></table>`;
	}
	function affairs() {
		const now = storyEntry(app), plan = jobPlan(s), stores = Object.entries(s.stores).filter(([, x]) => Object.keys(x.goods).length);
		const jobs = s.jobs.map(j => `<li>${ic({ deliver: j.good, passenger: 'passenger', letter: 'letter', bounty: 'bounty' }[j.kind])}<span><b>${j.kind === 'bounty' ? t(j.who) : t(`led.job.${j.kind}`, { n: j.n, good: j.good ? app.low(j.good, j.n) : '', port: t(`port.${j.to}`) })}</b><small class="${plan.late?.includes(j.id) ? 'bad' : ''}">${t('led.last', { date: app.date(j.last), n: num(j.pay) })}</small></span></li>`);
		return `${chapter2(s) && !(atlantic(s) && atlanticPlan(s).ship) ? checklist(app) : ''}
			${now ? `<h3>${t('choose.story')}</h3><ul class="entries present"><li>${ic('rumour')}<span><b>${now.title}</b><small>${now.text}</small></span></li></ul>` : ''}
			<h3>${t('led.jobs')}</h3>${jobs.length ? `<ul class="entries">${jobs.join('')}</ul>` : `<p class="soft">${t(door(s, 'board').open ? 'led.nojobs' : 'led.noboard')}</p>`}
			${s.loan ? `<h3>${t('sign.money')}</h3><ul class="entries"><li>${ic('loan')}<span><b>${t('led.loan', { n: num(s.loan.owed) })}</b><small class="${s.loan.late ? 'bad' : ''}">${t('led.due', { date: app.date(s.loan.due) })}</small></span></li></ul>` : ''}
			${stores.length ? `<h3>${t('sign.warehouse')}</h3><ul class="entries">${stores.map(([p, x]) => `<li>${ic('warehouse')}<span><b>${t(`port.${p}`)}</b><small>${Object.entries(x.goods).map(([g, c]) => `${c.n} ${app.low(g, c.n)}`).join(t('mark.list'))}</small></span></li>`).join('')}</ul>` : ''}
			${s.news.length ? `<h3>${t('led.news')}</h3><ul class="entries">${s.news.map(e => `<li>${ic(e.good)}<span><b>${t(`port.${e.port}`)}</b><small>${t(`led.${e.fair ? 'fair' : e.up ? 'short' : 'plenty'}${running(e, s.day) ? '' : 'Soon'}`, { from: app.date(e.start), good: t(`low.${e.good}`), date: app.date(e.end) })}</small></span></li>`).join('')}</ul>` : ''}`;
	}
	function fleet() {
		const wages = s.officers.reduce((n, id) => n + OFFICERS[id].wage, 0);
		return `<ul class="entries">${s.ships.map((x, i) => `<li>${ic(x.type)}<span><b>${shipName(app, x)}</b><small>${t(`ship.${x.type}`)}${i ? '' : `${t('mark.list')}${t('fleet.flag')}`}${t('mark.stop')}${t('led.ship', { hold: holdOf(x), hull: x.hull, of: hullMax(x), sails: x.sails })}</small></span><em class="num">${t('fleet.day', { n: TYPES[x.type].crew })}</em></li>`).join('')}
			${s.officers.map(id => `<li>${ic('officer')}<span><b>${t(`officer.${id}`)}</b><small>${t('led.officer')}</small></span><em class="num">${t('fleet.day', { n: OFFICERS[id].wage })}</em></li>`).join('')}</ul>
			<dl class="sums"><dt>${t('hold')}</dt><dd class="num">${hold(s)}</dd><dt>${t('led.running')}</dt><dd class="num">${t('fleet.day', { n: crewCost(s) + wages })}</dd><dt>${t('led.worth')}</dt><dd class="num">${num(fortune(s))}</dd></dl><p class="soft">${t('led.wages', { n: num(dayCost(s) * 10) })}</p>`;
	}
	function fame() {
		const now = fortune(s), rows = deeds(s, app.fame.told()), top = s.deeds?.top;
		const row = x => {
			const said = t(`deed.${x.id}.${x.done ? 'done' : 'do'}`, x.id === 'cargo' ? { goal: num(CARGO), ...(top && { good: t(`good.${top.good}`), port: t(`port.${top.port}`), coins: num(top.coins) }) } : { captain: t(s.captain ?? 'ines') });
			const side = x.done ? (x.day === null ? '' : t('deeds.day', { date: app.date(x.day), year: app.year(x.day) })) : x.of ? t('deeds.count', { have: x.have, of: x.of }) : x.id === 'cargo' && top ? t('deeds.record', { coins: num(top.coins) }) : '';
			return `<li class="${x.done ? 'done' : ''}"><i class="tick" aria-hidden="true">${x.done ? '✓' : ''}</i><span><b>${t(`deed.${x.id}`)}</b><span class="sr">${t('mark.stop')}${t(x.done ? 'deeds.done' : 'deeds.open')}${t('mark.stop')}</span><small>${said}</small></span>${side ? `<em class="num">${side}</em>` : ''}</li>`;
		};
		return `<dl class="fortune num"><div><dt>${t('deeds.worth')}</dt><dd>${num(now)}</dd></div><div><dt>${t('deeds.best')}</dt><dd>${num(Math.max(app.fame.best(), now))}</dd></div></dl><p class="soft">${t('deeds.rule')}</p><h3>${t('deeds.title')}</h3><ul class="entries deeds">${rows.map(row).join('')}</ul>`;
	}
	const paint = () => repaint(sheet, `<header>${ic('ledger')}<div><h2>${t('led.title')}</h2><p>${t(`led.sub.${view}`)}</p></div><div class="amounts" role="radiogroup" aria-label="${t('led.title')}">${['prices', 'affairs', 'fleet', 'deeds'].map(v => `<button role="radio" aria-checked="${v === view}" data-do="act" data-act="view" data-id="${v}" data-k="view-${v}">${t(`led.${v}`)}</button>`).join('')}</div><button class="btn" data-do="close" data-k="close">${t('close')}</button></header>
		<div class="book" data-scroll>${{ prices, affairs, fleet, deeds: fame }[view]()}</div>`);
	paint();
	return ({ act, id }) => { app.audio.play('press'); if (act === 'view') { view = id; paint(); sheet.querySelector('[data-scroll]').scrollTop = 0; } else if (act === 'good') { good = id; paint(); } };
}
