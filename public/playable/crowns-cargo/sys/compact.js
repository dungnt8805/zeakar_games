// The short form of a voyage, only for the storage: the four saves go into the player's account together, and there is room for 64 KB.
// Nothing is rounded or left out. Each part is written short only when reading it back gives exactly the same; otherwise it stays as it is.

/** One letter for each port and each good. These lists belong to the saves of players: only add at the end, never change the order. */
const PORTS = ['lisbon', 'seville', 'london', 'amsterdam', 'venice', 'havana', 'cartagena', 'veracruz', 'salvador', 'capetown', 'goa', 'malacca', 'macau', 'nagasaki'];
const GOODS = ['wine', 'salt', 'oil', 'saffron', 'cloth', 'clocks', 'glass', 'tobacco', 'emeralds', 'cocoa', 'sugar', 'pepper', 'nutmeg', 'tea', 'silk', 'porcelain', 'copperware'];
const letterOf = (list, id) => { const i = list.indexOf(id); if (i < 0) throw new Error(`No letter for ${id}.`); return String.fromCharCode(97 + i); };
const idOf = (list, letter) => list[letter.charCodeAt(0) - 97];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The short text of x, or x itself when the short text would not give back the same. */
const short = (x, write, read) => { try { const text = write(x); return same(read(text), x) ? text : x; } catch { return x; } };
const long = (x, read) => (typeof x === 'string' ? read(x) : x);
const each = (x, change) => (x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, change(v)])) : x);
const list = (x, change) => (Array.isArray(x) ? x.map(change) : x);

/** {wine: 296, oil: 40} as "a296,c40" */
const datesOut = told => Object.entries(told).map(([g, day]) => letterOf(GOODS, g) + day).join();
const datesIn = text => Object.fromEntries(text.split(',').filter(Boolean).map(x => [idOf(GOODS, x), Number(x.slice(1))]));

/** A page of the notebook: day, what they give for each good, how much more they ask, and what people told us. */
const pageOut = p => [p.day, GOODS.map(g => p.pays[g] ?? '').join(), GOODS.map(g => (g in p.pays ? p.asks[g] - p.pays[g] : '')).join(), ...(p.told ? [datesOut(p.told)] : [])].join(':');
const pageIn = text => {
	const [day, pays, more, told] = text.split(':'), row = f => Object.fromEntries(GOODS.map((g, i) => [g, i]).filter(([, i]) => pays.split(',')[i]).map(([g, i]) => [g, f(i)]));
	const give = pays.split(',').map(Number), add = more.split(',').map(Number);
	return { day: Number(day), pays: row(i => give[i]), asks: row(i => give[i] + add[i]), ...(told !== undefined && { told: datesIn(told) }) };
};

/** What we traded in a port: "a28.5@296" = 28.5 units of wine on day 296. */
const tradesOut = p => Object.entries(p).map(([g, x]) => `${letterOf(GOODS, g)}${x.units}@${x.day}`).join();
const tradesIn = text => Object.fromEntries(text.split(',').filter(Boolean).map(x => { const [units, day] = x.slice(1).split('@').map(Number); return [idOf(GOODS, x), { units, day }]; }));

/** News of a price: letters of port and good, + or - for the price, first day, length, the rest of the id. A fair begins with "!". */
const newsOut = e => `${e.fair ? '!' : ''}${letterOf(PORTS, e.port)}${letterOf(GOODS, e.good)}${e.up ? '+' : '-'}${e.start},${e.end - e.start},${e.id.slice(e.id.indexOf('.') + 1)}`;
const newsIn = text => {
	const fair = text[0] === '!', x = fair ? text.slice(1) : text, port = idOf(PORTS, x), [start, days, rest] = x.slice(3).split(','), first = Number(start);
	return { id: `${fair ? 'fair' : port}.${rest}`, port, good: idOf(GOODS, x[1]), up: x[2] === '+', ...(fair && { fair }), start: first, end: first + Number(days) };
};

/** A job: letters of its kind and its two ports, then its numbers. */
const KINDS = { p: 'passenger', l: 'letter', d: 'deliver', b: 'bounty' }, NUMBERS = { p: ['who', 'pay'], l: ['who', 'pay'], d: ['n', 'pay', 'each', 'usual'], b: ['pay'] };
const jobOut = j => {
	const kind = Object.keys(KINDS).find(k => KINDS[k] === j.kind);
	return [kind + letterOf(PORTS, j.from) + letterOf(PORTS, j.to) + (kind === 'd' ? letterOf(GOODS, j.good) : ''), j.id.split('.')[1], ...NUMBERS[kind].map(k => j[k]), j.until, j.last - j.until, ...(kind === 'b' ? [j.who] : [])].join();
};
const jobIn = text => {
	const [head, serial, ...rest] = text.split(','), kind = head[0], from = idOf(PORTS, head[1]), n = Object.fromEntries(NUMBERS[kind].map((k, i) => [k, Number(rest[i])])), [until, days, who] = rest.slice(NUMBERS[kind].length);
	return { id: `${from}.${serial}`, kind: KINDS[kind], from, to: idOf(PORTS, head[2]), ...(kind === 'd' && { good: idOf(GOODS, head[3]) }), ...(kind === 'b' && { who }), ...n, until: Number(until), last: Number(until) + Number(days) };
};
/** A place on a board: a job, or the day since when it is empty. */
const slotOut = s => (s.job ? jobOut(s.job) : `-${s.empty}`), slotIn = text => (text[0] === '-' ? { empty: Number(text.slice(1)) } : { job: jobIn(text) });
const boardOut = b => [b.serial, ...b.slots.map(slotOut)].join(';'), boardIn = text => { const [serial, ...slots] = text.split(';'); return { serial: Number(serial), slots: slots.map(slotIn) }; };

/** @param {object} state @returns {object} the same voyage, short */
export const pack = state => ({
	...state,
	seen: each(state.seen, p => short(p, pageOut, pageIn)), push: each(state.push, p => short(p, tradesOut, tradesIn)), boards: each(state.boards, b => short(b, boardOut, boardIn)),
	news: list(state.news, e => short(e, newsOut, newsIn)), jobs: list(state.jobs, j => short(j, jobOut, jobIn)),
});
/** @param {object} s what pack() made @returns {object} */
export const unpack = s => ({
	...s,
	seen: each(s.seen, p => long(p, pageIn)), push: each(s.push, p => long(p, tradesIn)), boards: each(s.boards, b => long(b, boardIn)),
	news: list(s.news, e => long(e, newsIn)), jobs: list(s.jobs, j => long(j, jobIn)),
});
