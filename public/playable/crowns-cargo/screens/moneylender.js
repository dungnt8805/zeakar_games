// The moneylender: the whole cost of a loan stands there before it is taken, also what happens when we are late.
import { loans, payLoan, takeLoan, worth } from '../sys/actions.js';
import { loanLimit } from '../sys/places.js';
import { hash } from '../core/rng.js';
import { hush, ic, repaint } from './kit.js';

export function moneylender(sheet, app, ctl) {
	const { t, num } = app, s = app.state, hello = t(`loan.hello.${1 + hash(s.at) % 3}`);
	const sums = () => [...new Set(loans(s).map(o => o.sum))];
	let sum = sums()[0], term = 'short', said = '';
	const head = `<header>${ic('money')}<div><h2>${t('loan.title', { port: t(`port.${s.at}`) })}</h2><p>${t('loan.sub')}</p></div><button class="btn" data-do="close" data-k="close">${t('close')}</button></header>`;
	const radio = (act, value, on, label, small = '') => `<button role="radio" aria-checked="${on}" data-do="act" data-act="${act}" data-n="${value}" data-k="${act}-${value}"><b class="num">${label}</b>${small ? `<small>${small}</small>` : ''}</button>`;
	const line = (name, value, cls = '') => `<div class="${cls}"><dt>${name}</dt><dd class="num">${value}</dd></div>`;
	function offer() {
		const all = loans(s), o = all.find(x => x.sum === sum && x.term === term) ?? all[0];
		return `<div class="lend" data-scroll><div class="ask2"><p class="speech">${hello}</p><p>${t('loan.limit', { n: num(loanLimit(worth(s))) })}</p>
			<h3>${t('loan.sum')}</h3><div class="picks" role="radiogroup" aria-label="${t('loan.sum')}">${sums().map(n => radio('sum', n, n === o.sum, num(n))).join('')}</div>
			<h3>${t('loan.for')}</h3><div class="picks" role="radiogroup" aria-label="${t('loan.for')}">${all.filter(x => x.sum === o.sum).map(x => radio('term', x.term, x.term === o.term, t('loan.days', { n: x.days }), t(`loan.${x.term}`))).join('')}</div></div>
			<section class="paper contract"><h3>${ic('loan')}${t('loan.paper')}</h3><dl>${line(t('loan.sum'), num(o.sum))}${line(t('loan.fee'), num(o.fee))}${line(t('loan.back'), num(o.back), 'sum')}${line(t('loan.due'), `${app.full(o.due)}`)}</dl><p>${t('loan.late', { n: num(o.raise), back: num(o.lateBack) })}</p><p>${t('loan.early')}${t('mark.gap')}${t('loan.think', { n: num(o.fee) })}</p></section></div>
			<footer><p class="${said ? 'slip win' : 'soft'}" role="status">${said || t('loan.foot', { date: `${app.full(o.due)}`, n: num(o.raise) })}</p><button class="btn red big" data-do="act" data-act="take" data-k="take">${t('loan.take', { sum: num(o.sum), back: num(o.back) })}</button></footer>`;
	}
	function open() {
		const l = s.loan, parts = [...new Set([100, Math.ceil(l.owed / 2)])].filter(n => n < l.owed && n <= s.coins), left = l.due - s.day, pay = (n, label, cls = '') => `<button class="btn ${cls}" data-do="act" data-act="pay" data-n="${n}" data-k="pay-${n}">${label}</button>`;
		return `<div class="lend" data-scroll><div class="ask2"><p class="speech">${hello}</p><p>${t(l.late ? 'loan.openLate' : 'loan.open', { n: num(l.owed), date: `${app.full(l.due)}` })}${l.late ? '' : `${t('mark.gap')}${t('loan.left', { days: app.count('days', Math.max(0, left)) })}`}</p>${l.late ? '' : `<p>${t('loan.lateOpen', { n: num(l.raise) })}</p>`}<p class="soft">${t('loan.closed')}</p></div>
			<section class="paper contract"><h3>${ic('loan')}${t('loan.owed', { n: num(l.owed) })}</h3><p>${t('loan.purse', { n: num(s.coins) })}</p><div class="pays2">${parts.map(n => pay(n, t('loan.pay', { n: num(n) }))).join('')}${s.coins >= l.owed ? pay(l.owed, t('loan.payAll', { n: num(l.owed) }), 'red') : s.coins && !parts.length ? pay(s.coins, t('loan.pay', { n: num(s.coins) })) : ''}</div></section></div>
			<footer><p class="${said ? 'slip win' : 'soft'}" role="status">${said || t('loan.anywhere')}</p></footer>`;
	}
	const paint = () => repaint(sheet, `${head}${s.loan ? open() : offer()}`);
	paint();
	return ({ act, n }) => {
		if (act === 'sum' || act === 'term') { if (act === 'sum') sum = Number(n); else term = n; said = ''; app.audio.play('press'); return paint(); }
		if (act === 'take') { if (!takeLoan(s, sum, term)) return; said = t('loan.taken', { sum: num(s.loan.sum), date: `${app.full(s.loan.due)}`, back: num(s.loan.owed) }); app.audio.play('coin'); }
		if (act === 'pay') { const paid = payLoan(s, Number(n)); if (!paid) return; said = s.loan ? t('loan.paidPart', { n: num(paid), left: num(s.loan.owed) }) : t('loan.paidAll'); sum = sums()[0]; app.audio.play('coin'); }
		hush(600, true); ctl.done(); paint(); // quick taps pay or borrow once: the same button stands there again
		sheet.querySelector('[data-scroll]').scrollTop = 0;
	};
}
