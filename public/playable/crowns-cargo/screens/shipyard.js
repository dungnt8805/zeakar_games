// The shipyard. In chapter 1 one ship: repair and three upgrades. Afterwards also the fleet and the ships for sale.
// Every price stands there before the press; buying and selling a ship asks once more.
import { FLEET, TYPES, UPGRADES } from '../data/ship.js';
import { used } from '../sys/market.js';
import { nextStep } from '../sys/quests.js';
import { chapter2, dayCost, route } from '../sys/ports.js';
import { buyShip, crewCost, flag, guns, holdOf, hullMax, makeFlag, renameShip, repair, repairPlan, sailsMax, sellShip, sellShipPlan, SHIP_NAME_MOST, shipArt, shipOf, speed, upgrade, upgradePlan, yard } from '../sys/ship.js';
import { throughLin } from '../sys/captains.js';
import { gauge, hush, ic, repaint, shipName } from './kit.js';

/** Two voyages to show what a crew costs: a usual one in Europe and one over the ocean. */
const SHORT = route('lisbon', 'london').days, LONG = route('lisbon', 'havana').days;

export function shipyard(sheet, app, ctl) {
	const { t, num } = app, s = app.state, many = chapter2(s);
	/** The ship that "Next" wants to sell, if any: she is the one on the sheet when it opens. */
	const spare = () => { const step = nextStep(s); return step.key === 'next.sellShip' ? step.vars.ship : null; };
	/** The ship that "Next" wants to mend: the one that has lost most. */
	const hurt = () => (/^next\.repair/.test(nextStep(s).key) ? s.ships.slice().sort((a, b) => a.hull / hullMax(a) - b.hull / hullMax(b))[0].id : null);
	/** The ship that a story wants better guns for. */
	const wanted = () => { const step = nextStep(s); return step.go === 'shipyard' && s.ships.some(x => x.id === step.id) ? step.id : null; };
	/** A story that wants a ship opens the page with the ships for sale. */
	const wish = () => { const step = nextStep(s); return step.go === 'shipyard' && step.key.startsWith('step.') && !step.id && step.vars.ship; };
	/** The one button that "Next" means, for the ship on the sheet; none when it means nothing here: then no button is red. */
	const meant = () => { const step = nextStep(s); return step.go !== 'shipyard' ? [] : hurt() ? ['repair', 'repairAll'] : step.key === 'next.sellShip' ? [] : step.vars.ship ? [`buy ${step.vars.ship}`] : (step.id ?? flag(s).id) === id ? [step.vars.kind] : []; };
	let said = '', red = [], view = wish() ? 'sale' : 'fleet', id = spare() ?? hurt() ?? wanted() ?? flag(s).id, ask = null, naming = false;
	const button = (act, n, enabled, label, more = '') => `<button class="btn ${enabled && red.includes(more ? `${act} ${more}` : act) ? 'red' : ''}" data-do="act" data-act="${act}" data-k="${act}${more && view === 'sale' ? more : ''}" ${more ? `data-id="${more}"` : ''} ${enabled ? '' : 'disabled'}><span>${label}<small class="num">${n}</small></span></button>`;
	const figures = (hold, g, hull, crew) => `<span class="figs num"><span>${ic('hold')}${hold}</span><span>${ic('round')}${g}</span><span>${ic('hull_up')}${hull}</span><span>${ic('coin')}${t('fleet.day', { n: crew })}</span></span>`;

	function work(ship) {
		const r = repairPlan(s, ship.id), whole = r.full === 0, none = r.hull + r.sails <= 0;
		return `<ul class="jobs"><li>${ic('repair')}<div><h3>${t('yard.repair')}</h3><p>${whole ? t('yard.whole') : none ? t('yard.partNo', { full: num(r.full) }) : r.cost < r.full ? t('yard.part', { hull: r.hull, sails: r.sails, full: num(r.full) }) : t('yard.hurt')}</p></div>${button('repair', whole ? t('yard.sound') : none ? t('yard.short', { n: num(Math.max(1, r.full - s.coins)) }) : t('yard.cost', { n: num(r.cost) }), !none, t('yard.repair'))}</li>
			${Object.keys(UPGRADES).map(kind => {
			const u = upgradePlan(s, kind, ship.id), can = u.cost !== null && u.cost <= s.coins, left = s.coins - u.cost;
			return `<li>${ic(`${kind}_up`)}<div><h3>${t(`yard.${kind}`)} <span class="pips" role="img" aria-label="${t('yard.level', { n: u.level })}">${[0, 1].map(i => `<i class="${i < u.level ? 'on' : ''}"></i>`).join('')}</span></h3><p>${t(`yard.${kind}.does`)}${t('mark.gap')}${u.cost === null ? `<b class="num">${u.now}</b>` : `<b class="num">${t(`yard.from.${kind}`, { now: u.now, next: u.next })}${t('mark.end')}</b>`}${can && left < 80 && !used(s) ? `${t('mark.gap')}<span class="bad">${t('yard.thin', { n: num(left) })}</span>` : ''}</p></div>
				${button(kind, u.cost === null ? t('yard.full') : can ? t('yard.cost', { n: num(u.cost) }) : t('yard.short', { n: num(u.cost - s.coins) }), can, u.cost === null ? t('yard.done') : can ? t('yard.fit') : num(u.cost))}</li>`;
		}).join('')}</ul>`;
	}
	const picture = ship => `<div class="shipbox"><img src="${app.art(`${shipArt(s, ship)}.webp`)}" alt=""><div class="gauges">${gauge(t('hull'), ship.hull, hullMax(ship))}${gauge(t('sails'), ship.sails, sailsMax(), 's')}</div></div>`;
	function fleet() {
		const ship = shipOf(s, id), plan = sellShipPlan(s, id), all = repairPlan(s), first = ship === flag(s);
		const list = `<div class="berths" role="radiogroup" aria-label="${t('fleet.ours')}">${s.ships.map(x => `<button role="radio" aria-checked="${x.id === id}" data-do="act" data-act="pick" data-id="${x.id}" data-k="ship-${x.id}">${ic(x.type)}<span><b>${x.id === (hurt() ?? spare() ?? wanted()) ? '<i class="pennant" aria-hidden="true"></i> ' : ''}${shipName(app, x)}</b><small>${t(`ship.${x.type}`)}${x === flag(s) ? `${t('mark.list')}${t('fleet.flag')}` : ''}</small></span></button>`).join('')}</div>`;
		const own = naming ? `<div class="naming"><input id="shipname" maxlength="${SHIP_NAME_MOST}" value="${shipName(app, ship)}" aria-label="${t('fleet.name')}"><button class="btn red" data-do="act" data-act="named" data-k="named">${t('fleet.keep')}</button></div>`
			: `<div class="own-acts"><button class="btn" data-do="act" data-act="rename" data-k="rename">${t('fleet.rename')}</button>${first ? '' : `<button class="btn" data-do="act" data-act="flag" data-k="flag">${t('fleet.lead')}</button>`}<button class="btn ${!plan.stop && spare() === id ? 'red' : ''}" data-do="act" data-act="sell" data-k="sell" ${plan.stop ? 'disabled' : ''}><span>${t('fleet.sell')}<small class="num">${plan.stop ? t(`fleet.stop.${plan.stop}`) : t('yard.cost', { n: num(plan.coins) })}</small></span></button></div>`;
		return `${list}<div class="one-ship">${picture(ship)}${figures(holdOf(ship), guns(ship), hullMax(ship), TYPES[ship.type].crew)}${own}</div>${work(ship)}
			${s.ships.length > 1 && all.full > repairPlan(s, id).full ? `<div class="all">${button('repairAll', all.cost > 0 ? t('yard.cost', { n: num(all.cost) }) : t('yard.short', { n: num(Math.max(1, all.full - s.coins)) }), all.cost > 0, t('fleet.mendAll'))}</div>` : ''}`;
	}
	/** What a new ship means for the purse and the pace, before she is bought. */
	function means(type) {
		const now = dayCost(s), crew = now + TYPES[type].crew, pace = Math.min(speed(s), TYPES[type].speed), days = d => Math.max(1, Math.round(d / pace));
		return [t('sale.crew', { now, next: crew }), t('sale.trips', { short: num(crew * days(SHORT)), a: days(SHORT), long: num(crew * days(LONG)), b: days(LONG) }), pace < speed(s) ? t('sale.slower', { n: Math.round((speed(s) / pace - 1) * 100) }) : '', type === 'galleon' || crewCost(s) + TYPES[type].crew >= FLEET.dear ? t('sale.large') : ''].filter(Boolean);
	}
	function sale() {
		const offers = yard(s);
		return `${s.ships.length >= FLEET.most ? `<p class="soft">${t('sale.fullText')}</p>` : ''}<ul class="sale">${offers.map(({ type, cost, stop }) => { const x = TYPES[type]; return `<li><img src="${app.art(`${shipArt(s, type)}.webp`)}" alt=""><div><h3>${t(`ship.${type}`)}${x.ocean ? ` <small>${t('sale.ocean')}</small>` : ''}</h3>${figures(x.hold, x.guns, x.hull, x.crew)}<p>${t(`sale.${type}`)}${t('mark.gap')}${t(`sale.pace.${x.speed > 1.05 ? 'fast' : x.speed < 0.95 ? 'slow' : 'even'}`)}</p></div>${button('buy', stop === 'full' ? t('sale.full') : stop ? t('yard.short', { n: num(cost - s.coins) }) : t('yard.cost', { n: num(cost) }), !stop, stop === 'coins' ? num(cost) : t('sale.buy'), type)}</li>`; }).join('')}</ul>
			<p class="soft elsewhere">${t('sale.elsewhere', { list: Object.keys(TYPES).filter(x => !offers.some(o => o.type === x)).map(x => `${t(`ship.${x}`)}${t('mark.colon')}${TYPES[x].yards.filter(p => s.seen[p]).map(p => t(`port.${p}`)).join(t('mark.list')) || t('sale.unknown')}`).join(t('mark.stop')) })}</p>`;
	}
	function question() {
		const buying = ask.act === 'buy', type = buying ? ask.id : shipOf(s, ask.id).type, coins = buying ? TYPES[type].price : sellShipPlan(s, ask.id).coins, left = buying ? s.coins - coins : s.coins + coins;
		return `<div class="ask"><img src="${app.art(`${shipArt(s, type)}.webp`)}" alt=""><div><h3>${t(buying ? 'sale.ask' : 'fleet.ask', { ship: buying ? t(`ship.${type}`) : shipName(app, shipOf(s, ask.id)), n: num(coins) })}</h3>${buying ? means(type).map(x => `<p>${x}</p>`).join('') : `<p>${t('fleet.askText')}</p>`}<p class="${buying && left < 400 ? 'bad' : ''}">${t(buying && left < 400 ? 'sale.leftThin' : 'sale.left', { n: num(left) })}</p>
			<div class="two"><button class="btn red big" data-do="act" data-act="yes" data-k="yes">${t(buying ? 'sale.yes' : 'fleet.yes', { n: num(coins) })}</button><button class="btn big" data-do="act" data-act="no" data-k="no">${t('sale.no')}</button></div></div></div>`;
	}
	const paint = () => {
		const ship = shipOf(s, id) ?? flag(s);
		id = ship.id; red = meant();
		repaint(sheet, `<header>${ic('shipyard')}<div><h2>${t('yard.title', { port: t(`port.${s.at}`) })}</h2><p>${throughLin(s) ? t('yard.sub.lin') : many ? t('fleet.sum', { ships: app.count('ships', s.ships.length), n: dayCost(s) }) : `${shipName(app, ship)}${t('mark.stop')}${t(`ship.${ship.type}`)}`}</p></div>
			${many ? `<div class="amounts" role="radiogroup" aria-label="${t('yard.title', { port: '' })}">${['fleet', 'sale'].map(v => `<button role="radio" aria-checked="${v === view}" data-do="act" data-act="view" data-id="${v}" data-k="view-${v}">${t(`fleet.view.${v}`)}</button>`).join('')}</div>` : ''}<button class="btn" data-do="close" data-k="close">${t('close')}</button></header>
			<div class="yard ${ask ? 'asking' : many ? `${view}${s.ships.length > 1 && repairPlan(s).full > repairPlan(s, id).full ? ' hurt' : ''}` : ''}" data-scroll>${ask ? question() : !many ? picture(ship) + work(ship) : view === 'sale' ? sale() : fleet()}</div>
			<footer aria-live="polite"><p class="${said ? 'slip buy' : 'soft'}">${said || `${t('coins')}${t('mark.colon')}${num(s.coins)}`}</p></footer>`);
	};
	/** Another picture on the sheet: from the top, and the tap that brought it presses nothing more. */
	const turn = (words = '') => { said = words; hush(700); paint(); sheet.querySelector('[data-scroll]').scrollTop = 0; };
	paint();
	return ({ act, id: what }) => {
		if (act === 'view') { view = what; ask = null; naming = false; app.audio.play('press'); return turn(); }
		if (act === 'pick') { id = what; naming = false; app.audio.play('press'); said = ''; return paint(); }
		if (act === 'rename') { naming = true; app.audio.play('press'); paint(); const box = sheet.querySelector('#shipname'); box.focus(); return box.select(); }
		if (act === 'named') { renameShip(s, id, sheet.querySelector('#shipname').value); naming = false; app.audio.play('press'); ctl.done(); return paint(); }
		if (act === 'flag') { if (!makeFlag(s, id)) return; app.audio.play('bell'); ctl.done(); said = t('fleet.leads', { ship: shipName(app, shipOf(s, id)) }); return paint(); }
		if (act === 'buy' || act === 'sell') { ask = { act, id: act === 'buy' ? what : id }; app.audio.play('press'); return turn(); }
		if (act === 'no') { ask = null; app.audio.play('press'); return turn(); }
		if (act === 'yes') {
			const was = ask, name = was.act === 'sell' ? shipName(app, shipOf(s, was.id)) : t(`ship.${was.id}`), done = was.act === 'buy' ? buyShip(s, was.id, null, key => s.ships.some(x => shipName(app, x) === t(key))) : sellShip(s, was.id);
			ask = null;
			if (!done) return turn();
			if (was.act === 'buy') id = done.id;
			view = was.act === 'sell' && nextStep(s).key === 'next.ship' ? 'sale' : 'fleet'; app.audio.play('coin'); ctl.done();
			return turn(t(was.act === 'buy' ? 'sale.done' : 'fleet.sold', { ship: name }));
		}
		if (act === 'repair' || act === 'repairAll') { const only = act === 'repair' && many ? id : null; if (!repair(s, only)) return; const x = shipOf(s, id); said = act === 'repairAll' ? t('fleet.mended') : t('yard.didRepair', { hull: x.hull, sails: x.sails }); app.last.towed = false; }
		else { if (!upgrade(s, act, id)) return; said = t('yard.didUp', { what: t(`yard.${act}`).toLowerCase() }); }
		id = hurt() ?? wanted() ?? id; // the next thing to do may wait on another ship
		app.audio.play('coin');
		hush(1100); // a double tap must not buy the next level as well
		ctl.done(); paint();
	};
}
