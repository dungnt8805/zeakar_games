// The warehouse of one port: buy the key once, then move goods between the hold and the room. Nothing costs a coin after that.
import { enlargeStore, free, putStore, storeHere, storePlan, takeStore } from '../sys/actions.js';
import { goodsOn } from '../sys/ports.js';
import { owned, priceAt } from '../sys/market.js';
import { gauge, hush, ic, repaint } from './kit.js';

const AMOUNTS = [1, 5, 10, 'all'];

export function warehouse(sheet, app, ctl) {
	const { t, num } = app, s = app.state;
	let by = 'all', said = '';
	const take = n => (by === 'all' ? n : Math.min(n, by));
	const head = amounts => `<header>${ic('warehouse')}<div><h2>${t('store.title', { port: t(`port.${s.at}`) })}</h2><p>${t('store.sub')}</p></div>${amounts}<button class="btn" data-do="close" data-k="close">${t('close')}</button></header>`;
	const elsewhere = () => {
		const lots = Object.entries(s.stores).filter(([p]) => p !== s.at).flatMap(([p, x]) => Object.entries(x.goods).map(([g, c]) => `<li>${ic(g)}${t(c.paid ? 'store.ledger' : 'store.ledgerFree', { n: c.n, good: t(`low.${g}`), port: t(`port.${p}`), paid: num(c.paid / c.n) })}</li>`));
		return lots.length ? `<section class="elsewhere"><h3>${t('store.elsewhere')}</h3><ul>${lots.join('')}</ul></section>` : '';
	};
	function row(good) {
		const c = storeHere(s).goods[good], n = c?.n ?? 0, have = owned(s, good), into = Math.min(take(have), storePlan(s).free), out = Math.min(take(n), free(s));
		const b = (act, count, all, stop) => `<button class="btn ${act === 'in' ? 'blue' : ''}" data-do="act" data-act="${act}" data-good="${good}" data-n="${count}" data-k="${act}-${good}" ${count ? '' : 'disabled'} aria-label="${t(`store.${act}`, { n: count })}${t('mark.gap')}${t(`low.${good}`)}"><span>${count ? t(`store.${act}`, { n: count }) : t(`store.${act}0`)}${!count && all ? `<small>${t(stop)}</small>` : ''}</span></button>`;
		return `<li class="lot2">${ic(good)}<div class="what"><b>${t(`good.${good}`)}</b><small class="num">${t('store.price', { n: num(priceAt(s, s.at, good, 'sell')) })}</small></div>
			<div class="counts num"><span><b>${have}</b> ${t('store.hold')}</span><span><b>${n}</b> ${t('store.room2')}${n && c.paid ? `<small>${t('store.paid', { n: num(c.paid / n) })}</small>` : ''}</span></div>${b('in', into, have, 'store.stop.store')}${b('out', out, n, 'store.stop.hold')}</li>`;
	}
	const paint = () => {
		const p = storePlan(s), short = p.next && s.coins < p.next.cost, keyButton = label => `<button class="btn ${p.size ? '' : 'red big'}" data-do="act" data-act="key" data-k="${p.size ? 'grow' : 'main'}" ${short ? 'disabled' : ''}>${label}</button>`;
		if (!p.size) return repaint(sheet, `${head('')}<div class="empty" data-scroll>${ic('key', 'huge')}<p class="speech">${t('store.none', { coins: num(p.next.cost) })}</p><p>${t('store.size', { n: p.next.room })}${t('mark.gap')}${t('store.tip')}</p><p class="${short ? 'bad' : 'soft'}">${short ? t('store.short', { n: num(p.next.cost - s.coins) }) : t('store.left', { n: num(s.coins - p.next.cost) })}</p>${keyButton(t('store.buy', { coins: num(p.next.cost) }))}${elsewhere()}</div>`);
		const goods = goodsOn(s).filter(g => owned(s, g) || storeHere(s).goods[g]);
		repaint(sheet, `${head(`<div class="amounts" role="radiogroup" aria-label="${t('store.by')}">${AMOUNTS.map(a => `<button role="radio" aria-checked="${a === by}" data-do="act" data-act="by" data-n="${a}" data-k="by-${a}">${a === 'all' ? t('store.all') : a}</button>`).join('')}</div>`)}
			<div class="stock" data-scroll><div class="fill">${gauge(t('store.fill'), p.used, p.room, 's')}</div>${goods.length ? `<ul>${goods.map(row).join('')}</ul>` : `<p class="speech small">${t('store.nothing')}</p>`}${p.next ? `<div class="grow"><p><b>${t('store.grow')}</b> ${t('store.growText', { now: p.room, next: p.next.room })}${short ? `${t('mark.gap')}<span class="bad">${t('store.short', { n: num(p.next.cost - s.coins) })}</span>` : ''}</p>${keyButton(t('store.growDo', { coins: num(p.next.cost) }))}</div>` : `<p class="soft">${t('store.full')}</p>`}${elsewhere()}</div>
			<footer aria-live="polite"><p class="${said ? 'slip buy' : 'soft'}">${said || t('store.tip')}</p></footer>`);
	};
	paint();
	return ({ act, good, n }) => {
		if (act === 'by') { by = n === 'all' ? 'all' : Number(n); app.audio.play('press'); return paint(); }
		if (act === 'key') { const first = !storePlan(s).size; if (enlargeStore(s) === null) return; said = t(first ? 'store.got' : 'store.grown', { n: storePlan(s).room }); app.audio.play('coin'); hush(); }
		if (act === 'in') { if (!putStore(s, good, Number(n))) return; said = t('store.did.in', { n, good: app.low(good, Number(n)) }); app.audio.play('sell'); }
		if (act === 'out') { if (!takeStore(s, good, Number(n))) return; said = t('store.did.out', { n, good: app.low(good, Number(n)) }); app.audio.play('buy'); }
		ctl.done(); paint();
	};
}
