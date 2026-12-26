// The market sheet: prices here, what the other ports paid when we last looked, and the profit of every sale.
import { GOODS } from '../data/world.js';
import { QUESTS } from '../data/quests.js';
import { canBuy, forecastSteps, history, linPart, ourMove, owned, paidEach, priceAt, quote, running, used } from '../sys/market.js';
import { expected, gainOf, guided, isSale, mostOf, nextStep, purchase, spare, trade, whyNone } from '../sys/quests.js';
import { onward, plan } from '../sys/voyage.js';
import { BAY } from '../data/asia.js';
import { hold } from '../sys/ship.js';
import { goodsOn, reach, voyageDays } from '../sys/ports.js';
import { ic, repaint } from './kit.js';
import { linKept, linStrip, purseGot } from './folk.js';
import { sugarWords } from '../sys/folk.js';
import { newsText } from './port.js';

/** Two ports whose prices stand beside ours: where the cargo is meant to go, then the one that the buttons name most often, then the nearest. */
const columns = (s, to, named) => reach(s).sort((a, b) => (b === s.course) - (a === s.course) || (b === to) - (a === to) || (named[b] ?? 0) - (named[a] ?? 0) || voyageDays(s, a) - voyageDays(s, b)).slice(0, 2);
const AMOUNTS = [1, 5, 10, 'most'];

/** The price of the last week in the town, up to the one we see here. What our trade did to it is said below, and colours the line too: red means dearer than 7 days ago, whoever did it. */
function trend(app, prices, ours) {
	const first = prices[0], now = prices[7], change = Math.round((now / first - 1) * 100), low = Math.min(...prices), high = Math.max(...prices), kind = Math.abs(change) < 5 ? 'flat' : change > 0 ? 'up' : 'down';
	const points = prices.map((v, i) => [(i * 6.4 + 2).toFixed(1), (20 - (v - low) / (high - low || 1) * 16).toFixed(1)]);
	return `<span class="trend ${kind}"><svg viewBox="0 0 52 24" aria-hidden="true"><path d="M${points.map(p => p.join(' ')).join('L')}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${points[7][0]}" cy="${points[7][1]}" r="3.2" fill="currentColor"/></svg><span><em>${app.t('market.week')} </em><i>${app.t('market.was')} </i>${first}</span></span>${Math.abs(ours) >= Math.max(1, now * 0.04) ? `<small class="ours">${app.t('market.ours', { n: app.signed(ours) })}</small>` : ''}`;
}

export function market(sheet, app, ctl) {
	const { t, num } = app, s = app.state;
	let slip = null, tip = null, sure = false, armed = null, step = nextStep(s);
	const most = Object.fromEntries(goodsOn(s).map(g => [g, mostOf(s, g, step)])), others = columns(s, step.go === 'market' ? step.to : null, Object.values(most).reduce((sum, m) => (m?.n ? { ...sum, [m.port]: (sum[m.port] ?? 0) + 1 } : sum), {}));
	/** What one more unit should bring in a port when we get there: the number that Most and the advice count with. */
	const next = (port, good) => forecastSteps(s, port, good, owned(s, good) + 1, s.day + voyageDays(s, port)).at(-1);
	/** What we carry comes first, then what is worth buying here, then the rest. Once for each visit: no row moves under a finger. */
	const rows = (() => { const worth = Object.fromEntries(goodsOn(s).map(g => [g, owned(s, g) ? Infinity : step.go === 'market' && step.good === g ? 1e9 : most[g]?.n ? Math.max(0, most[g].gain) : 0])); return [...goodsOn(s)].sort((a, b) => (worth[a] === worth[b] ? 0 : worth[b] - worth[a])); })();
	const amount = () => app.amount;
	/** units that a press on Buy would take now, and why not when it is none */
	function offer(good) {
		const able = canBuy(s, good, amount() === 'most' ? hold(s) : amount(), hold(s));
		if (!able.n || amount() !== 'most') return { ...able, gain: able.n ? gainOf(s, good, able.n) : 0 };
		const best = mostOf(s, good, step);
		return best?.n ? { n: best.n, cost: best.cost, gain: best.gain, port: best.port, stop: null } : { n: 0, cost: 0, gain: 0, stop: whyNone(s, good) };
	}
	function row(good) {
		const here = priceAt(s, s.at, good), n = owned(s, good), o = offer(good), kept = n - spare(s, good), loose = spare(s, good) || n, sells = Math.min(loose, amount() === 'most' ? loose : amount()), pledged = n > 0 && kept === n, paid = paidEach(s, good), name = t(`good.${good}`);
		const each = sells ? quote(s, good, sells, 'sell') / sells - paid : 0, costs = o.n ? t(o.port && o.port !== s.at ? 'market.forTo' : 'market.for', { n: num(o.cost), port: o.port && t(`port.${o.port}`) }) : t(`market.stop.${o.stop}`);
		const named = o.port && o.port !== s.at && !others.includes(o.port) ? o.port : null, shown = named ? [others[0], named] : others; // the port that the button names stands beside our price
		const pays = shown.map(p => {
			const v = next(p, good), news = s.news.find(e => e.port === p && e.good === good && running(e, s.day + voyageDays(s, p))); // it counts if it runs when we get there
			return `<div class="pays ${v > here ? 'good' : ''}${p === named ? ' else' : ''}"><i>${p === named ? t(`port.${p}`) : t('market.pays', { port: t(`port.${p}`) })} </i><b class="num">${v}</b>${news ? `<small class="${news.up ? 'up' : 'down'}">${news.up ? '▲' : '▼'} ${t('market.news')}</small>` : ''}</div>`;
		}).join('');
		return `<li class="good${n ? '' : ' bare'}" data-good="${good}"><div class="name">${ic(good)}<span>${tip === good ? '<i class="pennant" aria-hidden="true"></i> ' : ''}${name}<small>${GOODS[good].maker === s.at ? t('from.here') : t(`from.${GOODS[good].maker}`)}</small></span></div>
			<div class="price"><span class="num">${ic('coin')}<span class="sr">${t('market.price')} </span>${here}</span>${trend(app, [...history(s, good).slice(0, 7), here], ourMove(s, good))}</div><div class="ports">${pays}</div>
			<div class="own num">${n ? `<b>${t('market.own', { n })}</b><small>${paid ? t('market.paid', { n: num(paid) }) : t('market.free')}</small><small class="${each < -0.5 ? 'bad' : each > 0.5 ? 'fine' : ''}">${t('market.each', { n: app.signed(each) })}</small>${kept && !pledged ? `<small class="kept">${t('market.kept', { n: kept })}</small>` : ''}` : `<small class="nothing">${t('market.none')}</small>`}</div>
			<div class="acts"><button class="btn ${sure && tip === good && !isSale(step) && o.gain >= 0 ? 'red' : ''}" data-do="act" data-act="buy" data-good="${good}" data-n="${o.n}" data-k="buy-${good}" ${o.n ? '' : 'disabled'} aria-label="${t('market.buy', { n: o.n })} ${app.low(good, o.n)}${t('mark.list')}${costs}${o.n && o.gain < 0 ? `${t('mark.list')}${t('market.bad')}` : ''}"><span>${o.n ? t('market.buy', { n: o.n }) : t('market.buy0')}<em> ${app.low(good, o.n)}</em><small class="num">${costs}</small>${o.n && o.gain < 0 ? `<small class="dear">${t('market.bad')}</small>` : ''}</span></button>
			<button class="btn ${tip === good && isSale(step) && !pledged ? 'red' : 'blue'}" data-do="act" data-act="sell" data-good="${good}" data-n="${sells}" data-k="sell-${good}" ${sells ? '' : 'disabled'} aria-label="${t('market.sell', { n: sells })} ${app.low(good, sells)}${t('mark.list')}${sells ? t('market.for', { n: num(quote(s, good, sells, 'sell')) }) : t('market.stop.none')}"><span>${sells ? t('market.sell', { n: sells }) : t('market.sell0')}<em> ${app.low(good, sells)}</em><small class="num">${sells ? pledged && armed !== good ? t('market.pledged') : t('market.for', { n: num(quote(s, good, sells, 'sell')) }) : t('market.stop.none')}</small></span></button></div></li>`;
	}
	/** What the cargo should earn on its way, against what the crew costs. */
	function wages() {
		const to = [s.course, ...others].find(p => p && p !== s.at), way = to === BAY ? onward(s) : null, p = way ?? plan(s, to), earns = p.lines.reduce((sum, l) => sum + l.get - l.paid, 0), v = { port: t(`port.${p.to}`), earns: app.signed(earns), cost: num(p.cost) };
		return p.gain < 0 && earns > 0 ? `<p class="bad">${t('market.eaten', v)}</p>` : `<p class="soft">${t('market.trip', v)}</p>`;
	}
	function foot() {
		const q = s.quest, rule = QUESTS.cargo, lines = [];
		if (slip) lines.push(`<p class="slip ${slip.kind}">${slip.text}</p>`);
		if (q.id === 'cargo' && q.stage === 'active') lines.push(`<p>${s.at === rule.to ? t('market.task', { n: q.sold, of: rule.count }) : t('market.taskAboard', { n: Math.min(rule.count, owned(s, rule.good)), of: rule.count })}</p>`);
		else if (slip?.says) lines.push(`<p>${slip.says}</p>`);
		else if (used(s) && s.trips) lines.push(wages());
		else if (!slip) lines.push(`<p class="soft">${s.news.length ? newsText(app, s.news.at(-1)) : t('market.tip')}</p>`);
		return lines.join('');
	}
	const paint = () => { step = nextStep(s); tip = step.go === 'market' ? step.good : null; sure = guided(s) || !!step.act || !step.key.startsWith('next.buy'); // later the flag still shows what Next means, and the button leaves the choice to the captain
		 repaint(sheet, `<header>${ic('market')}<div><h2>${t('market.title', { port: t(`port.${s.at}`) })}</h2><p>${t('market.sub')}</p></div>
		<div class="amounts" role="radiogroup" aria-label="${t('market.by')}"><span>${t('market.by')}</span>${AMOUNTS.map(a => `<button role="radio" aria-checked="${a === amount()}" data-do="act" data-act="by" data-n="${a}" data-k="by-${a}" ${a === 'most' ? `title="${t('market.mostHint')}"` : ''}>${a === 'most' ? t('market.most') : a}</button>`).join('')}</div>
		<button class="btn" data-do="close" data-k="close">${t('close')}</button></header>
		<div class="cols" aria-hidden="true"><span>${t('market.goods')}</span><span>${t('market.price')}<small>${t('market.change')}</small></span>${others.map(p => `<span>${t(`port.${p}`)}<small>${t('market.seen', { date: app.short(s.seen[p].day) })}</small></span>`).join('')}<span>${t('market.aboard')}</span><span></span></div>
		<ul class="goods" data-scroll>${rows.map(row).join('')}</ul><footer aria-live="polite">${linStrip(app)}${foot()}</footer>`); };
	paint();
	if (tip) sheet.querySelector(`[data-good=${tip}]`)?.scrollIntoView({ block: 'nearest' });
	return ({ act, good, n }) => {
		if (act === 'by') { app.amount = n === 'most' ? 'most' : Number(n); app.audio.play('press'); slip = n === 'most' ? { kind: 'soft', text: t('market.mostHint') } : null; return paint(); }
		if (act === 'buy') {
			const done = purchase(s, good, Number(n));
			if (!done) return;
			const best = expected(s, good);
			slip = { kind: 'buy', text: `${t('market.bought', { n: done.n, good: app.low(good, done.n), each: num(done.cost / done.n), cost: num(done.cost) })}${t('mark.gap')}${best ? t(owned(s, good) > 1 ? 'market.expect' : 'market.expectOne', { port: t(`port.${best.port}`), n: owned(s, good), each: num(best.each) }) : t('market.expectNone')}` };
			const says = sugarWords(s, good); if (says) slip.says = t(says);
			app.audio.play('buy');
		} else {
			const pledged = !spare(s, good) && owned(s, good) > 0, job = s.jobs.find(j => j.good === good);
			if (pledged && armed !== good) { armed = good; app.audio.play('press'); slip = { kind: 'lose', text: job ? t('market.sure', { n: owned(s, good), good: app.low(good, owned(s, good)), port: t(`port.${job.to}`), date: app.date(job.last) }) : t('market.sureClock') }; return paint(); }
			armed = null;
			const free = !paidEach(s, good), his = linPart(s, good, Number(n)), done = trade(s, good, Number(n));
			if (!done) return;
			app.last.sale = (app.last.sale ?? 0) + done.profit;
			slip = { kind: done.profit > 0 ? 'win' : done.profit < 0 ? 'lose' : '', text: `${t(free ? 'market.soldFree' : 'market.sold', { n: done.n, good: app.low(good, done.n), paid: num(done.paid / done.n), each: num(done.got / done.n) })}${t('mark.gap')}<b class="num">${done.profit > 0 ? t('market.profit', { n: app.signed(done.profit) }) : done.profit < 0 ? t('market.loss', { n: num(done.profit) }) : t('market.even')}</b>${linKept(app, his)}${purseGot(app, done.given)}` };
			app.audio.play('sell');
			if (done.profit > 0) setTimeout(() => app.audio.play('coin'), 160);
		}
		ctl.done();
		paint();
	};
}
