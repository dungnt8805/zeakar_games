// The tavern: people at the long table who can be hired, and what the house talks about. Prices and dates in the talk are true.
import { OFFICERS, OFFICERS_MOST, TAVERN } from '../data/places.js';
import { dismissOfficer, hands, hireOfficer, payRound, talk } from '../sys/actions.js';
import { door } from '../sys/doors.js';
import { tavernTurn, wages } from '../sys/places.js';
import { chapter2 } from '../sys/ports.js';
import { tablePart } from './folk.js';
import { hush, ic, repaint } from './kit.js';

export function tavern(sheet, app, ctl) {
	const { t, num } = app, s = app.state, hiring = door(s, 'hands').open;
	const beside = tablePart(app); // another captain, noted before the save
	talk(s); ctl.done(); // what we have heard is noted, and the talk stays the same until it changes
	const guests = () => [...hands(s), ...s.officers], here = hands(s);
	let who = here[0] ?? s.officers[0] ?? null, said = null;

	/** One piece of talk, with names and dates in the player's words. */
	const line = x => t(x.key, { ...x.vars, port: x.vars.port && t(`port.${x.vars.port}`), good: x.vars.good && t(`${x.key.startsWith('rumour.soon') ? 'good' : 'low'}.${x.vars.good}`), from: Number.isFinite(x.vars.from) ? app.date(x.vars.from) : '', until: Number.isFinite(x.vars.until) ? app.date(x.vars.until) : '', date: Number.isFinite(x.vars.date) ? app.date(x.vars.date) : '' });
	function speaker() {
		if (!who) return `<div class="chat"><p>${t('tavern.nobody')}</p></div>`;
		const o = OFFICERS[who], ours = s.officers.includes(who), full = !ours && s.officers.length >= OFFICERS_MOST, name = `officer.${who}`;
		const words = !hiring ? t('tavern.shy') : said ?? t(ours ? `${name}.hired` : `${name}.pitch`);
		return `<div class="chat"><h3>${t(name)} <small>${t(`${name}.role`)}</small></h3><p class="speech small">${words}</p><p class="does"><b>${t(`${name}.does`, { n: o.show })}</b> ${t(`${name}.who`)}</p>
			${!hiring ? '' : said && !ours ? `<p class="soft">${t('officer.found', { ports: o.ports.map(p => t(`port.${p}`)).join(t('mark.list')) })}</p>` : ours ? `<div class="deal"><span>${t('officer.aboard', { n: o.wage })}</span><button class="btn" data-do="act" data-act="leave" data-k="leave">${t('officer.leave')}</button></div>`
			: `<div class="deal"><span>${full ? t('officer.full') : t('officer.terms')}</span><button class="btn red" data-do="act" data-act="hire" data-k="hire" ${full ? 'disabled' : ''}>${t('officer.hire', { n: o.wage })}</button></div>`}</div>`;
	}
	const paint = () => {
		const now = talk(s), all = guests(), next = (tavernTurn(s.day) + 1) * TAVERN.fresh, poor = s.coins < now.cost, done = s.beaten.length >= 3 && chapter2(s);
		repaint(sheet, `<header>${ic('tavern')}<div><h2>${t('tavern.title', { port: t(`port.${s.at}`) })}</h2><p>${t('tavern.sub')}</p></div><button class="btn" data-do="close" data-k="close">${t('close')}</button></header>
			<div class="inn" data-scroll><div class="table" role="group" aria-label="${t('tavern.hands')}"><div class="scene" style="${app.scenery(s.at)}" aria-hidden="true"><i class="window"></i><b class="shelf">${ic('wine')}${ic('tavern')}${ic('glass')}</b><i class="candle a"></i><i class="candle b"></i></div>${all.map(id => `<button class="seat" data-do="act" data-act="who" data-id="${id}" data-k="who-${id}" aria-pressed="${id === who}"><img class="face" src="${app.face(`officer-${id}`)}" alt=""><b>${t(`officer.${id}`).split(/[ ·・]/)[0]}</b><small>${s.officers.includes(id) ? t('tavern.ours') : t(`tavern.trade.${id}`)}</small></button>`).join('')}</div>
			<section class="hire">${speaker()}${hiring ? `<p class="soft">${t('officer.most')}${t('mark.gap')}${s.officers.length ? t('officer.cost', { n: num(wages(s.officers)) }) + t('mark.end') : ''} ${s.officers.length && s.coins < 60 ? t('officer.unpaid') : ''}</p>` : ''}</section>
			<section class="gossip">${beside}<h3>${t('tavern.talk')}</h3><ul>${now.list.map(x => `<li>${ic('rumour')}<p>${line(x)}${x.event ? ` <small>${t('tavern.noted')}</small>` : ''}</p></li>`).join('')}${done ? `<li>${ic('bounty')}<p>${t('rogues.done')}</p></li>` : ''}</ul>
			${now.more ? `<button class="btn round" data-do="act" data-act="round" data-k="round" ${poor ? 'disabled' : ''}><span>${t('tavern.round', { coins: num(now.cost) })}<small>${t(now.more === 1 ? 'tavern.roundOne' : 'tavern.roundText', { n: now.more })}</small></span></button>` : `<p class="soft">${t('tavern.dry', { date: app.date(next) })}</p>`}</section></div>`);
	};
	paint();
	let last = 0; // quick taps in a row are one press: they must not hire somebody and let them go again
	return ({ act, id }) => {
		if (act === 'hire' || act === 'leave') { const now = performance.now(), again = now - last < 1000; last = now; if (again) return; }
		if (act === 'who') { last = 0; who = id; said = null; app.audio.play('press'); return paint(); }
		if (act === 'hire') { if (!hiring || !hireOfficer(s, who)) return; said = t(`officer.${who}.hired`); app.audio.play('bell'); }
		if (act === 'leave') { if (!dismissOfficer(s, who)) return; said = t(`officer.${who}.gone`); app.audio.play('page'); }
		if (act === 'round') { if (!payRound(s)) return; app.audio.play('coin'); }
		hush(); ctl.done(); paint();
		if (act === 'leave' && !guests().includes(who)) { who = guests()[0] ?? null; }
	};
}
