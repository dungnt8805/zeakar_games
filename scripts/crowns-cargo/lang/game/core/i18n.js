// Text lookup, numbers and dates. Text is written {name}; a missing key shows itself.
import { START } from '../data/world.js';

const GLUE = '\u2060';
/** What must not lie on two lines, for the languages besides English: the names of ports and goods where words have no spaces between them, and a number with its unit. */
function keeper(table, locale) {
	if (locale.startsWith('en')) return { text: s => s, date: s => s };
	const glue = s => [...new Intl.Segmenter(locale).segment(s)].map(x => x.segment).join(GLUE), date = s => (/^(zh|ja)/.test(locale) ? glue(s) : s.replaceAll(' ', '\u00a0'));
	const unit = s => s.replace(/(\d) (?=(?:วัน|ngày|jours?)(?!\p{L}))/gu, '$1\u00a0').replace(/(\d)(?=\p{Script=Han})/gu, `$1${GLUE}`);
	if (!/^(th|zh|ja)/.test(locale)) return { text: unit, date };
	const names = [...new Set(Object.keys(table).filter(k => /^(port|good|low)\.[a-z]+$/i.test(k)).map(k => table[k]))].filter(x => x.length > 1).sort((a, b) => b.length - a.length);
	const find = names.length ? new RegExp(names.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : null;
	const text = s => unit(find ? s.replace(find, glue) : s);
	if (!locale.startsWith('th')) return { text, date };
	// Thai has no spaces between words, and the glue in a name misleads the browser about its neighbours: so we say where a word ends.
	const words = new Intl.Segmenter(locale, { granularity: 'word' }), known = new Map(), ends = s => { let out = '', last = false; for (const { segment, isWordLike } of words.segment(s)) { out += (last && isWordLike ? '\u200b' : '') + segment; last = isWordLike; } return out; };
	// a short name may be a part of another word: tea stands in the word for son
	const alone = (s, m) => m[0].length > 4 || (cuts => cuts.has(m.index) && cuts.has(m.index + m[0].length))(new Set([s.length, ...[...words.segment(s)].map(x => x.index)]));
	const split = s => { let out = '', from = 0; if (find) for (const m of s.matchAll(find)) { if (!alone(s, m)) continue; out += ends(s.slice(from, m.index)) + (m.index && /\p{L}|\p{M}/u.test(s[m.index - 1]) ? '\u200b' : '') + glue(m[0]); from = m.index + m[0].length; if (/^\p{L}/u.test(s.slice(from, from + 1))) out += '\u200b'; } return out + ends(s.slice(from)); };
	return { text: s => { s = s.replace(/\u200b|(?<=[\p{L}\p{M}])\u2060(?=\p{L})/gu, ''); let out = known.get(s); if (out === undefined) { if (known.size > 3000) known.clear(); known.set(s, out = unit(split(s))); } return out; }, date };
}

/** @param {Record<string, string>} table @param {string} [locale] */
export function createText(table, locale = 'en-GB') {
	const plural = new Intl.PluralRules(locale), group = new Intl.NumberFormat(locale), dates = how => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', ...how });
	const day = dates({ month: 'long' }), brief = dates({ month: 'short' }), whole = dates({ month: 'long', year: 'numeric' });
	const keep = keeper(table, locale);
	/** A table may hold a form of its own for one thing: 'key@one', used when {n} is a number that this language counts as one. */
	const form = (key, n) => (/^\d+$/.test(String(n ?? '')) && Object.hasOwn(table, `${key}@one`) && plural.select(Number(n)) === 'one' ? `${key}@one` : key);
	const fill = (key, vars) => { const k = form(key, vars.n); return (Object.hasOwn(table, k) ? table[k] : k).replace(/\{(\w+)\}/g, (slot, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : slot)); };
	const t = (key, vars = {}) => keep.text(fill(key, vars));
	const when = n => new Date(Date.UTC(START.year, START.month, START.date + n));
	const num = n => (Math.round(n) < 0 ? '\u2212' : '') + group.format(Math.abs(Math.round(n)));
	return {
		t, num,
		has: key => Object.hasOwn(table, key),
		signed: n => (Math.round(n) > 0 ? '+' : '') + num(n),
		/** picks key.one or key.other; a language without the form uses .other */
		count: (key, n, vars = {}) => { const own = `${key}.${plural.select(n)}`; return t(Object.hasOwn(table, own) ? own : `${key}.other`, { n: num(n), ...vars }); },
		/** "14 May" for a day of the voyage */
		date: n => keep.date(day.format(when(n))),
		/** "14 May 1650", in the order of the language */
		full: n => whole.format(when(n)).replace('ค.ศ. ', ''),
		/** "25 Sept", where there is little room */
		short: n => keep.date(brief.format(when(n))),
		/** the day in the price table of the ledger, a narrow column */
		led: n => keep.date((/^(th|fr|vi)/.test(locale) ? brief : day).format(when(n))),
		year: n => when(n).getUTCFullYear(),
	};
}
