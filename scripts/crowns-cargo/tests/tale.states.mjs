// Prepared states of all stories, made with the rules of the game: every card, every choice, everybody who has business with us, every meeting and what comes of it, and the last pages.
// Needs the switched game: import tale.swap.mjs first.
const G = '../../../public/playable/crowns-cargo/', { newGame } = await import(`${G}sys/game.js`), { note } = await import(`${G}sys/market.js`), { openPorts } = await import(`${G}sys/ports.js`), { PORTS_BY } = await import(`${G}data/world.js`), { buyShip } = await import(`${G}sys/ship.js`);
const { castOff, decide, meet } = await import(`${G}sys/voyage.js`), { KINDS, tell } = await import(`${G}sys/story.js`), saga = await import(`${G}sys/saga.js`);
export const TALES = Object.fromEntries(await Promise.all(['estrela', 'move', 'hale', 'bellini', 'dewit'].map(async id => [id, (await import(`${G}data/tale.${id}.js`)).default])));
const HOME = { ines: 'lisbon', thomas: 'london', marco: 'venice', annika: 'amsterdam' };

/** A captain with the licence and a fluyt, in the middle of a story. */
export function captain(id, story, more = {}) {
	const who = id === 'estrela' ? null : TALES[id].captain, s = { ...newGame(5, who), ...(who && { asia: PORTS_BY[4] }), intro: true, coins: 8000, met: true, fought: true, foughtFleet: true, licence: true, at: 'amsterdam', quest: { id: 'done', stage: 'done', sold: 12, tries: 0, alone: false, stopped: true }, story2: { ...saga.newTale('estrela'), card: null }, ended: { day: 90, coins: 900, won: 2, trips: 9, profit: 500 }, endSeen: true, trips: 14, won: 7, day: 260 };
	if (!buyShip(s, 'fluyt')) throw new Error('no ship');
	if (id === 'estrela') s.story2 = story; else { s.story2 = id === 'move' ? saga.newTale('estrela') : null; if (s.story2) s.story2 = { ...s.story2, id: 'done', stage: 'done', card: null, chosen: { chairs: 'own', clock: 'gift', passenger: 'powder', wake: 'alone', moves: 'stay' } }; s.saga = { id, story, past: [] }; }
	if (s.folk) s.folk.heard = true; // Lin Shouyi has said what he takes: his page would come before the port of Nagasaki
	const { armed, ...rest } = more;
	Object.assign(s, { coins: 3000 }, rest);
	if (armed) for (const x of s.ships) x.up.guns = 2;
	for (const p of openPorts(s)) note(s, p);
	return s;
}
/** @returns {{name: string, state: object, open?: string, debt?: string}[]} open = the sheet to open, debt = the choice whose debt is read, ask = the choice of a card is opened */
export function states(only) {
	const list = [];
	for (const tale of Object.values(TALES)) {
		if (only && tale.id !== only) continue;
		const e = tell(tale), base = e.newStory(), ids = Object.keys(tale.beats).filter(id => !tale.waits?.includes(id)), ahead = id => Object.keys(tale.beats).slice(0, Object.keys(tale.beats).indexOf(id));
		const first = id => Object.keys(tale.beats[id].choice?.options ?? {})[0], past = (id, more = {}) => ({ ...Object.fromEntries(ahead(id).filter(first).map(x => [x, first(x)])), ...more });
		const at = (id, more = {}) => ({ ...base, card: null, id, stage: tale.beats[id]?.begin ?? 'done', chosen: past(id, more.chosen), ...more, ...(more.chosen && { chosen: past(id, more.chosen) }) });
		const add = (name, story, more, extra) => list.push({ name: `${tale.id}-${name}`, state: captain(tale.id, story, more), ...extra });
		const cardOf = id => tale.cards[id].place ?? 'lisbon', here = p => ({ at: p });
		add('card-start', { ...base }, here(HOME[tale.captain]));
		for (const id of ids) {
			const beat = tale.beats[id], { task } = beat, goods = task.good ?? task.goods?.[0], load = KINDS[task.kind].takes || task.kind === 'load' ? { cargo: { [goods]: { n: task.count, paid: task.count * 20 } } } : {}, full = { sold: ['sell', 'pay', 'jobs', 'quiet'].includes(task.kind) ? task.count : task.kind === 'visit' ? task.ports.length - 2 : 0, ...(task.kind === 'visit' && { list: task.ports, blots: 2, sheets: Object.fromEntries(task.ports.map((p, i) => [p, i % 2])) }) };
			const by = beat.by ? Object.keys(tale.beats[beat.by].choice.options).map(k => [`-${k}`, { [beat.by]: k }]) : [['', {}]], drawn = beat.blot && task.kind !== 'visit' ? { blots: 2, sheets: Object.fromEntries(beat.blot.ports.map((p, i) => [p, i % 2])) } : {};
			const ready = { ...load, ...(task.kind === 'guns' && { officers: ['gunner'], armed: true }), ...(task.kind === 'store' && { stores: { [beat.to]: { size: 3, goods: { wine: { n: task.count, paid: task.count * 14 } } } } }), ...(task.kind === 'officer' && { officers: [task.officer] }) };
			if (beat.begin === 'offer') add(`${id}-offer`, at(id), here(beat.from), { open: 'governor' });
			if (beat.begin === 'choose') { add(`${id}-ask`, at(id), here(beat.from), { ask: true }); add(`${id}-caller`, at(id), here(beat.from), { open: 'governor' }); }
			const chosen = beat.choice?.at === 'choose' ? { [id]: first(id) } : {};
			if (!beat.auto) add(`${id}-task`, at(id, { stage: 'active', chosen, ...drawn, ...(task.kind === 'visit' && { list: task.ports.slice(0, 2), sheets: { [task.ports[0]]: 0, [task.ports[1]]: 1 }, sold: 1, blots: 1 }) }), here(beat.to === 'lisbon' ? 'seville' : 'lisbon'), { open: 'governor' });
			else add(`${id}-task`, at(id, { ...(task.kind === 'visit' && { list: task.ports.slice(0, 2), sheets: { [task.ports[0]]: 0, [task.ports[1]]: 1 }, sold: 1, blots: 1 }) }), here('havana'), { open: 'governor' });
			if (task.kind === 'pay') for (const [n, sold, coins] of [['whole', 0, task.count + 900], ['part', Math.round(task.count * 0.4), 260], ['poor', 0, 30], ['empty', 100, 0]]) add(`${id}-pay-${n}`, at(id, { stage: 'active', chosen, sold }), { ...here(beat.to), coins }, { open: 'governor' });
			if (!beat.auto) for (const [end, more] of by) add(`${id}-report${end}`, at(id, { stage: KINDS[task.kind].have ? 'active' : 'report', ...drawn, ...full, chosen: { ...chosen, ...more } }), { ...here(beat.to), ...ready }, { open: 'governor' });
			for (const [key, o] of Object.entries(beat.choice?.options ?? {})) if (tale.beats[o.next]?.task.kind === 'pay') for (const coins of [600, tale.beats[o.next].task.count + 1000]) add(`${id}-debt-${key}-${coins}`, at(id, { stage: 'report' }), { ...here(beat.to), coins }, { open: 'governor', debt: key });
			if (task.foe) {
				if (tale.id !== 'estrela') add(`${id}-report-shown`, at(id, { stage: 'report', shown: true, met: true, chosen }), here(beat.to), { open: 'governor' });
				for (const met of [false, true]) for (const alone of [false, true]) {
					if (alone && task.foe.ships.length < 2) continue;
					for (const key of beat.choice?.at === 'choose' ? Object.keys(beat.choice.options) : [null]) for (const own of task.foe.named ? Object.keys(tale.beats[task.foe.named].choice.options) : [null]) {
						const s = captain(tale.id, at(id, { stage: 'active', met, alone, chosen: { ...(key && { [id]: key }), ...(own && { [task.foe.named]: own }) } }), { at: beat.from, coins: met ? 440 : 3000, cargo: { wine: { n: 9, paid: 120 } } }), v = castOff(s, beat.to);
						meet(s, v); list.push({ name: [tale.id, id, 'meet', met && 'again', alone && 'alone', key, own].filter(Boolean).join('-'), state: s });
						if (!met || alone || key !== first(id) && key || own && own !== first(task.foe.named)) continue;
						const enemy = task.foe.ships[0].id, end = (name, outcome, sunk) => { const x = structuredClone(s); decide(x, 'fight'); decide(x, 'end', { outcome, sunk, boarded: [], fleet: x.ships.map(y => ({ id: y.id, hull: y.hull * 0.6, sails: 50, out: outcome === 'lost' })) }); list.push({ name: `${tale.id}-${id}-${name}`, state: x }); };
						end('won', 'won', s.sea.meeting.enemies.map(x => x.id)); end('lost', 'lost', []); end('away', 'retreated', []);
						const x = structuredClone(s); decide(x, s.sea.meeting.options[2]); list.push({ name: `${tale.id}-${id}-shown`, state: x, voyage: true, enemy });
					}
				}
			}
			const card = tale.cards[id], next = o => o?.next ?? beat.next, kinds = beat.choice ? Object.entries(beat.choice.options) : card.by ? Object.keys(tale.beats[card.by].choice.options).map(k => [k, null]) : [['', null]];
			for (const [key, o] of kinds) { const story = { ...at(next(o), { chosen: { ...past(next(o)), ...(key && { [beat.choice ? id : card.by]: key }) } }), card: id }; add(`card-${id}${key && `-${key}`}`, story, here(cardOf(id))); }
		}
		for (const m of tale.moments ?? []) add(`card-${m.id}`, at(m.during, { stage: 'active', card: m.id, pace: m.after }), here('seville'));
		if (tale.waits) continue;
		// the last page: each choice once
		const asked = Object.keys(tale.beats).filter(first), most = Math.max(...asked.map(id => Object.keys(tale.beats[id].choice.options).length));
		for (let i = 0; i < most; i++) add(`end-${i + 1}`, { ...base, id: 'done', stage: 'done', card: 'end', chosen: Object.fromEntries(asked.map(id => { const k = Object.keys(tale.beats[id].choice.options); return [id, k[i % k.length]]; })), ...(tale.tracks && { blots: i ? 3 : 0 }) }, here(HOME[tale.captain]));
		add('after', { ...base, id: 'done', stage: 'done', card: null, chosen: Object.fromEntries(asked.map(id => [id, first(id)])) }, here(HOME[tale.captain]), { open: 'governor' });
	}
	return list;
}
