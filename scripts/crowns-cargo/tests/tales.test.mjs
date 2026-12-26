// The stories of all four captains, played on the shared engine. node --test scripts/crowns-cargo/tests/tales.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { FACES } from '../../../public/playable/crowns-cargo/art/sheets.js';
import { EFFECTS } from '../../../public/playable/crowns-cargo/data/battle.js';
import { OFFICERS } from '../../../public/playable/crowns-cargo/data/places.js';
import { GOOD_IDS, PORT_IDS } from '../../../public/playable/crowns-cargo/data/world.js';
import bellini from '../../../public/playable/crowns-cargo/data/tale.bellini.js';
import dewit from '../../../public/playable/crowns-cargo/data/tale.dewit.js';
import estrela from '../../../public/playable/crowns-cargo/data/tale.estrela.js';
import hale from '../../../public/playable/crowns-cargo/data/tale.hale.js';
import move from '../../../public/playable/crowns-cargo/data/tale.move.js';
import { AMERICAS, ASIA, BAY as TABLE, EUROPE } from '../../../public/playable/crowns-cargo/data/tale.regions.js';
import base from '../../../public/playable/crowns-cargo/i18n/en.js';
import marks from '../../../public/playable/crowns-cargo/i18n/marks.en.js';
import deeds from '../../../public/playable/crowns-cargo/i18n/deeds.en.js';
import places from '../../../public/playable/crowns-cargo/i18n/places.en.js';
import old from '../../../public/playable/crowns-cargo/i18n/story2.en.js';
import shared from '../../../public/playable/crowns-cargo/i18n/tales.en.js';
import tBellini from '../../../public/playable/crowns-cargo/i18n/tale.bellini.en.js';
import tDewit from '../../../public/playable/crowns-cargo/i18n/tale.dewit.en.js';
import tHale from '../../../public/playable/crowns-cargo/i18n/tale.hale.en.js';
import tMove from '../../../public/playable/crowns-cargo/i18n/tale.move.en.js';
import { BAY, call, hurt, newBay, readBay, say, there, words as bayWords } from '../../../public/playable/crowns-cargo/sys/bay.js';
import { KINDS, tell } from '../../../public/playable/crowns-cargo/sys/story.js';

const TALES = { move, hale, bellini, dewit }, NEW = { shared, tMove, tHale, tBellini, tDewit }, words = Object.assign({}, marks, base, places, deeds, old, ...Object.values(NEW));
const PORTS = [...EUROPE, ...AMERICAS, TABLE, ...ASIA], GOODS = [...GOOD_IDS, 'pepper', 'nutmeg', 'tea', 'silk', 'porcelain', 'copperware'], HOME = { move: 'lisbon', hale: 'london', bellini: 'venice', dewit: 'amsterdam' };
const has = key => assert.ok(Object.hasOwn(words, key), `no text ${key}`);
const region = p => (EUROPE.includes(p) ? 'europe' : AMERICAS.includes(p) ? 'americas' : 'asia');

/**
 * Plays a story by its own "Next" line and nothing else, on a stand-in for the world: goods and coins are there when they are needed, the rest is the engine.
 * how.pick(id, keys) chooses; how.battle(try) = win | lose | turn; how.rough = every voyage has a fight. Every state on the way is saved and read again.
 */
function play(tale, { pick = (id, keys) => keys[0], battle = () => 'lose', rough = () => false, coins = 200 } = {}) {
	const e = tell(tale), at0 = HOME[tale.id], open = new Set(tale.id === 'move' ? [...EUROPE, ...AMERICAS] : EUROPE), w = { at: at0, cargo: {}, coins, guns: 6, officers: [], stored: 0 }, log = { voyages: 0, fights: 0, cards: [], stand: {}, paid: 0, tolls: [], beats: [], got: 0, repaid: 0 };
	let s = e.newStory();
	const here = () => ({ at: w.at, cargo: w.cargo, free: 60, coins: w.coins, guns: w.guns, officers: w.officers, stored: w.stored });
	const gain = g => { w.coins += g.coins ?? 0; log.got += g.coins ?? 0; for (const [p, n] of Object.entries(g.standing ?? {})) log.stand[p] = (log.stand[p] ?? 0) + n; for (const [x, n] of Object.entries(g.take ?? {})) { assert.ok(w.cargo[x] >= n, 'took what was not there'); w.cargo[x] -= n; } };
	const see = () => { while (s.card) { log.cards.push(s.card); if (s.card !== 'end' && !tale.waits?.includes(s.card)) { has(e.textKey(s, 'card', s.card, 'title')); has(e.textKey(s, 'card', s.card)); if (s.id !== 'done' || s.card !== 'end') has(e.textKey(s, 'card', s.card, 'go')); } s = e.read(s); } };
	const opens = () => { for (const x of e.opened(s)) for (const p of x === 'chapter2' ? AMERICAS : x === 'asia' ? [TABLE, ...ASIA] : [x]) open.add(p); };
	for (let i = 0; s.id !== 'done' || s.card; i++) {
		assert.ok(i < 400, `stuck in ${tale.id}: ${JSON.stringify(s)} at ${w.at}`);
		assert.deepEqual(e.readStory(JSON.parse(JSON.stringify(s))), s, 'a reload changes the story');
		see(); opens();
		if (s.id === 'done') break;
		const id = s.id, beat = tale.beats[id], now = e.business(s, here()), step = e.step(s, here());
		has(step.key); assert.ok(step.to === null || PORTS.includes(step.to)); if (step.vars.who && !tale.waits?.includes(id)) has(step.vars.who);
		if (now) {
			assert.equal(step.go, 'governor');
			if (now.stage === 'offer') { s = e.accept(s, here()); continue; }
			if (now.stage === 'pay') { w.coins += 90; const part = e.payIn(s, 170, here()); assert.ok(part.paid > 0 && part.paid <= w.coins); w.coins -= part.paid; log.repaid += part.paid; s = part.story; continue; }
			const keys = Object.keys(beat.choice?.options ?? {}), asks = beat.choice?.at === (now.stage === 'choose' ? 'choose' : 'report'), key = asks ? pick(id, keys) : undefined;
			if (now.stage === 'choose') assert.equal(e.cardHere(s, here()), beat.ask);
			const done = now.stage === 'choose' ? e.choose(s, key, here()) : e.report(s, key, here());
			assert.ok(done, `${id} refused ${key}`); gain(done.gain); s = done.story;
			if (s.id !== id) log.beats.push([id, log.voyages]);
			continue;
		}
		if (step.go === 'market' && beat.task.kind === 'sell') { const n = Math.min(7, step.vars.n); s = e.sold(s, { at: w.at, good: step.need[0], n, profit: 1 }); continue; }
		if (step.go === 'market') { assert.ok(step.need.every(g => GOODS.includes(g))); w.cargo[step.need[0]] = (w.cargo[step.need[0]] ?? 0) + step.vars.n; continue; }
		if (step.go === 'shipyard') { w.guns += step.vars.n; continue; }
		if (step.go === 'warehouse') { w.stored += step.vars.n; continue; }
		if (step.go === 'tavern') { w.officers.push(beat.task.officer); continue; }
		if (step.go === 'governor' && beat.task.kind === 'jobs') { const to = [...open].find(p => ASIA.includes(p) && p !== w.at); assert.ok(to, 'no town for a job'); w.at = to; log.voyages++; s = e.jobKept(s, { at: to }); continue; }
		// to sea
		assert.equal(step.go, 'map'); assert.ok(open.has(step.to), `${tale.id}/${id}: sent to ${step.to}, which is closed`); assert.notEqual(step.to, w.at, `${id}: sent to where we are`);
		const from = w.at, to = step.to, m = e.meeting(s, { to, coins: w.coins }); log.voyages++;
		if (m) {
			log.fights++; assert.ok(m.hard > 0 && m.enemies.length);
			const third = m.options[2], how = battle(log.fights, m), act = how === 'win' || how === 'turn' ? how : third && s.tries + (s.met ? 1 : 0) > 3 ? third : 'lose';
			if (m.toll !== undefined) assert.ok(m.toll <= w.coins / 2 && m.toll <= 300);
			if (act === 'win') s = e.fought(s, { sunk: [m.enemies[0].id] }); else if (act === 'lose') { s = e.fought(s, {}); continue; } else if (act === 'turn') { s = e.turned(s); if (log.fights > 2) s = e.show(s); else continue; } else { if (act === 'toll') { w.coins -= m.toll; log.tolls.push(m.toll); } s = e.show(s); }
			assert.equal(s.stage, 'report');
		}
		const hit = e.wantsPirates(s, { from, to }) || rough(log.voyages);
		if (hit) s = e.prize(s, { from, to });
		w.at = to; s = e.arrived(s, { at: to, from, fought: hit });
	}
	return { e, s, w, log };
}

test('every story can be finished by a captain who never wins a battle, with every choice', () => {
	for (const tale of Object.values(TALES)) for (let n = 0; n < 24; n++) {
		const { s, log } = play(tale, { pick: (id, keys) => keys[(n + (n >> 2) * id.length) % keys.length] });
		assert.equal(s.id, 'done'); assert.equal(log.cards.at(-1), 'end'); assert.equal(log.cards[0], 'start');
	}
	for (const [id, tale] of Object.entries(TALES)) for (const b of Object.values(tale.beats)) if (b.choice) for (const key of Object.keys(b.choice.options)) assert.ok(Array.from({ length: 24 }, (_, n) => play(tale, { pick: (_id, keys) => (keys.includes(key) ? key : keys[n % keys.length]) }).s.chosen).some(c => Object.values(c).includes(key)), `${id}: ${key} is never offered`);
});
test('winners, those who only turn back, and those with an empty purse get there as well', () => {
	for (const tale of Object.values(TALES)) { assert.equal(play(tale, { battle: () => 'win' }).s.id, 'done'); assert.equal(play(tale, { battle: () => 'turn' }).s.id, 'done'); assert.equal(play(tale, { coins: 0 }).s.id, 'done'); }
});
test('a rough sea spoils drawings but never the story', () => {
	const calm = play(bellini), rough = play(bellini, { rough: n => n % 2 === 0 });
	assert.equal(calm.s.blots, 0); assert.ok(rough.s.blots > 2); assert.ok(rough.log.got < calm.log.got); assert.ok(rough.log.voyages > calm.log.voyages);
	assert.equal(bellini.beats.coast.blot.cost, bellini.beats.pass.blot.cost); // what the text of the coast says is what Lisbon takes off
	const e = tell(bellini); assert.equal(e.rewardOf({ ...e.newStory(), id: 'pass', sheets: { havana: 1, veracruz: 1, cartagena: 1, salvador: 1 } }), 360); assert.equal(e.rewardOf({ ...e.newStory(), id: 'pass', blots: 3, sheets: { havana: 1, seville: 1, lisbon: 1 } }), 540); // Lisbon pays for the American sheets only
});
test('the ends of Thomas: what he promises he pays, and nothing else costs him anything', () => {
	const end = key => play(hale, { pick: (id, keys) => (keys.includes(key) ? key : keys[0]) });
	assert.equal(end('widows').log.repaid, 1500); assert.equal(end('aloud').log.repaid, 0); assert.equal(end('silent').log.repaid, 0);
	const e = tell(hale), v = e.pickVars('court', 'widows'); assert.equal(v.sum, 1500);
	const armed = { ...e.newStory(), id: 'account', stage: 'active', chosen: { iron: 'mount' } }; assert.deepEqual(e.meeting(armed, { to: 'goa' }).effects, { round: 1.15 }); assert.deepEqual(e.meeting({ ...armed, id: 'anchor' }, { to: 'london' }).effects, {});
});
test('the East opens by a deed, and Inês never reaches Macau before she knows who waits there', () => {
	for (const tale of [hale, bellini, dewit]) { const e = tell(tale); assert.ok(!e.opened(e.newStory()).includes('asia')); }
	const e = tell(move); for (const id of ['fleet', 'stone', 'stores', 'paper']) assert.ok(!e.opened({ ...e.newStory(), id }).includes('macau'), id);
	assert.ok(e.opened({ ...e.newStory(), id: 'threads' }).includes('macau'));
});
test('the data names only things that exist', () => {
	const seen = new Set();
	for (const [name, tale] of Object.entries({ estrela, ...TALES })) for (const [id, b] of Object.entries(tale.beats)) {
		for (const p of [b.to, b.from, b.task.at, b.task.by, ...(b.task.ports ?? []), ...(b.task.from ?? []), ...(b.task.into ?? [])].filter(Boolean)) assert.ok(PORTS.includes(p), `${id}: ${p}`);
		for (const g of [b.task.good, ...(b.task.goods ?? [])].filter(Boolean)) assert.ok(GOODS.includes(g), g);
		assert.ok(KINDS[b.task.kind], id); assert.ok(b.next === 'done' || tale.beats[b.next], b.next); assert.ok(tale.cards[id], `card ${id}`); if (b.ask) assert.ok(tale.cards[b.ask]);
		if (b.task.officer) assert.ok(OFFICERS[b.task.officer].ports.includes(b.task.at));
		for (const o of Object.values(b.choice?.options ?? {})) { if (o.next) assert.ok(tale.beats[o.next]); for (const k of Object.keys({ ...o.battle, ...o.effects })) assert.ok(Object.hasOwn(EFFECTS, k) || ['repairs', 'for', 'tenth'].includes(k), k); for (const p of Object.keys(o.standing ?? {})) assert.ok(PORTS.includes(p)); }
		if (b.task.foe) for (const x of b.task.foe.ships) { assert.ok(!seen.has(x.id) || name === 'estrela', x.id); seen.add(x.id); has(x.nameKey); assert.ok(['sloop', 'brig', 'raider', 'xebec', 'grab', 'junk'].includes(x.sprite)); }
	}
	for (const p of PORT_IDS) assert.ok(PORTS.includes(p));
});
test('the people of the second book are nobody else in the game', async () => {
	const own = tDewit['dewit.end.names'].split('.').map(x => x.split(',')[0].trim()).filter(Boolean); assert.equal(own.length, 19); assert.equal(new Set(own).size, 19);
	const names = new Set(own.flatMap(x => x.split(' '))), dir = new URL('../../../public/playable/crowns-cargo/', import.meta.url), taken = [];
	for (const part of ['i18n', 'data']) for (const file of readdirSync(new URL(`${part}/`, dir))) {
		if (file === 'tale.dewit.turn.en.js' || (part === 'i18n' && file !== 'en.js' && !file.endsWith('.en.js'))) continue; // the other languages are not checked here
	 const all = readFileSync(new URL(`${part}/${file}`, dir), 'utf8');
		for (const name of names) if (new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, 'u').test(all)) taken.push(`${name}: ${file}`);
	}
	assert.deepEqual(taken, []); assert.ok(names.has('Vicente'));
	for (const id of dewit.still) assert.ok(id === 'end' || dewit.beats[id], id);
});
test('every face is painted, or on the list of those that the artist still paints', () => {
	const COMING = ['governor-goa', 'governor-malacca', 'governor-macau', 'governor-nagasaki', 'governor-tablebay', 'rui', 'rui-open', 'fell', 'children', 'agnese', 'esperanca', 'esperanca-grave'];
	const used = new Set(Object.values(TALES).flatMap(t => [...Object.values(t.beats).flatMap(b => [b.face, b.offerFace]), ...Object.values(t.cards).map(c => c.face)]).filter(Boolean));
	for (const face of used) assert.ok(FACES[face] || COMING.includes(face), face);
	for (const face of COMING) assert.ok(used.has(face), `${face} is on the list, and nobody asks for it`);
});
test('every text of a finished beat is there, with no empty place in it, and the numbers are those of the rules', () => {
	const NAMES = ['port', 'who', 'officer', 'have', 'names', 'sum'];
	for (const tale of Object.values(TALES)) {
		const e = tell(tale), T = tale.text, open = id => !tale.waits?.includes(id), text = (key, vars) => { has(key); for (const [, v] of words[key].matchAll(/\{(\w+)\}/g)) assert.ok(NAMES.includes(v) || vars[v] > 0, `${key}: {${v}} is ${vars[v]}`); };
		has(`${tale.id}.name`); for (const x of ['', '.title', '.go']) has(`${T.card}.start${x}`);
		for (const [id, b] of Object.entries(tale.beats).filter(([id]) => open(id))) {
			const v = e.taskVars(id), states = b.by ? Object.keys(tale.beats[b.by].choice.options).map(k => ({ chosen: { [b.by]: k } })) : [{ chosen: {} }];
			text(`${T.task}.${id}`, v); text(`${T.task}.${id}.do`, v); if (b.begin === 'offer') text(`${T.task}.${id}.offer`, v);
			if (!b.auto) for (const s of states) text(e.textKey({ ...s, id, shown: false }, 'task', id, 'report'), v);
			if (b.task.foe) { text(`${T.task}.${id}.reportShown`, v); for (const x of ['hail', 'again', 'way', 'wayText', 'won', 'lost', 'away', 'shown']) text(`${T.meet}.${id}.${x}`, v); }
			if (b.choice) { text(`${T.pick}.${id}`, v); for (const key of Object.keys(b.choice.options)) { const p = e.pickVars(id, key); text(`${T.pick}.${key}`, p); text(`${T.pick}.${key}.does`, p); text(`${T.pick}.${key}.done`, p); has(`${T.end}.${key}`); } }
			const card = tale.cards[id]; for (const k of card.by ? Object.keys(tale.beats[card.by].choice.options) : [null]) text(k ? `${T.card}.${id}.${k}` : `${T.card}.${id}`, v);
			for (const x of ['title', 'go']) has(`${T.card}.${id}.${x}`);
			if (b.ask) for (const x of ['', '.title', '.ask']) has(`${T.card}.${b.ask}${x}`);
			// what an option gives has to stand in its text
			for (const [key, o] of Object.entries(b.choice?.options ?? {})) { const says = words[`${T.pick}.${key}.does`]; if (o.coins) assert.match(says, /\{coins\}/, key); if (o.standing) assert.match(says, /\{standing\}/, key); if (o.battle || o.effects) assert.match(says, /\{percent\}/, key); if (tale.beats[o.next]?.task.kind === 'pay') assert.match(says, /\{sum\}/, key); }
			if (b.coins && !b.auto) assert.match(['', '.do', '.offer', '.report', '.reportShown'].map(x => words[`${T.task}.${id}${x}`] ?? '').join(' '), /\{coins\}/, `${id} pays and does not say so`);
		}
		if (open('done') && !tale.waits) for (const x of ['kicker', 'title', 'text']) has(`${T.end}.${x}`);
	}
	assert.match(tMove['move.meet.threads.wayText'], new RegExp(`${move.beats.threads.task.foe.way.toll}, or half`));
	assert.equal(tHale['hale.end.names'].split('. ').length, 23); assert.match(tHale['hale.pick.aloud.does'], /23/);
	for (const p of bellini.white) for (const k of p.by ? Object.keys(bellini.beats[p.by].choice.options) : [null]) has(`bellini.white.${p.id}${k ? `.${k}` : ''}`); assert.equal(bellini.white.length, 7);
});
test('the people of the East and the greetings are complete, and no name stands in two tables', () => {
	for (const p of [TABLE, ...ASIA]) { for (const x of [`port.${p}`, `port.${p}.sub`, `gov.${p}`, `gov.${p}.role`, `gov.idle.${p}`, ...[1, 2, 3, 4].map(n => `say.${p}.${n}`)]) has(x); for (const c of ['ines', 'thomas', 'annika', 'marco']) has(`hello.${p}.${c}`); }
	for (const p of [...EUROPE, ...AMERICAS]) for (const c of ['thomas', 'annika', 'marco']) has(`hello.${p}.${c}`);
	const captains = ['ines', 'thomas', 'annika', 'marco']; for (const a of captains) for (const b of captains) if (a !== b) has(`met.${a}.${b}`);
	const where = {}; for (const [name, table] of Object.entries({ base, places, old, ...NEW })) for (const key of Object.keys(table)) { assert.ok(!where[key], `${key} in ${where[key]} and ${name}`); where[key] = name; }
	for (const table of Object.values(NEW)) for (const [key, text] of Object.entries(table)) { assert.doesNotMatch(text, /[—"]|\s\s|\|\|| \.(?!\.\.)|undefined/, key); assert.doesNotMatch(text, /'/, `${key}: straight apostrophe`); }
});
test('her name: one says that one will come back, and comes back', () => {
	let b = call(newBay()); assert.equal(b.told, false); for (let i = 0; i < 9; i++) b = call(b); assert.equal(b.told, false); // coming often is not enough without a word
	b = say(call(newBay())); assert.equal(b.told, false); b = call(b); assert.equal(b.told, false); assert.equal(bayWords(b), 'bay.second'); const third = call(b); assert.equal(third.told, true); assert.equal(third.visits, 3); assert.equal(bayWords(third, true), 'bay.told'); assert.equal(bayWords(call(third)), null);
	assert.equal(say(newBay()).said, 0); b = hurt(b); for (let i = 0; i < BAY.shy; i++) { assert.equal(there(b), false); b = call(b); } assert.equal(there(b), true); assert.equal(call(b).told, true);
	assert.deepEqual(readBay(JSON.parse(JSON.stringify(b))), b); assert.deepEqual(readBay({ visits: -4, said: 9, told: 1, shy: 99 }), { visits: 0, said: 0, told: false, shy: 3 }); assert.deepEqual(readBay(null), newBay());
});
test('broken saves of every story are read with care', () => {
	for (const tale of Object.values(TALES)) { const e = tell(tale); for (const bad of [null, 5, [], { id: 'toString' }, { id: '__proto__' }]) assert.deepEqual(e.readStory(bad), e.newStory());
		for (const id of Object.keys(tale.beats)) for (const stage of ['offer', 'choose', 'active', 'report', 'x']) for (const sold of [-1, 9999, 'x']) { const s = e.readStory({ id, stage, sold, list: ['x', 'lisbon'], blots: -2, chosen: { x: 1 }, card: 'x' }); assert.ok(e.step(s, { at: 'lisbon' })); assert.deepEqual(e.readStory(structuredClone(s)), s); } }
});
test('small moments on a long wait: each comes once, stops nothing, and stands in its save', () => {
	for (const tale of [estrela, ...Object.values(TALES)]) for (const m of tale.moments ?? []) {
		assert.ok(tale.beats[m.during] && !tale.beats[m.id] && !tale.cards[m.id].place, m.id); for (const x of ['', '.title', '.go']) has(`${tale.text.card}.${m.id}${x}`);
		const e = tell(tale); let s = { ...e.newStory(), card: null, id: m.during, stage: 'active' }, seen = 0;
		for (let i = 1; i < 30; i++) { s = e.arrived(s, { at: i % 2 ? 'seville' : 'london', from: 'amsterdam', licensed: true }); assert.deepEqual(e.readStory(structuredClone(s)), s); if (s.card === m.id) { seen++; assert.equal(i, m.after); } if (s.card) s = e.read(s); }
		assert.equal(seen, 1); assert.equal(s.id, m.during); assert.equal(s.stage, 'active');
		// The last one comes on the crossing, if it has not come before; the others follow, one a voyage, and none twice.
		const go = crossed => { s = e.arrived(s, { at: crossed ? 'veracruz' : 'london', from: 'seville', licensed: true, crossed }); const c = s.card; if (c) { assert.deepEqual(e.readStory(structuredClone(s)), s); s = e.read(s); } return c; };
		s = { ...e.newStory(), card: null, id: m.during, stage: 'active' }; const last = tale.moments.find(x => x.during === m.during && x.crossing), first = go(true); assert.equal(first, last?.id ?? null); const rest = Array.from({ length: 20 }, () => go(false)).filter(Boolean); assert.deepEqual([first, ...rest].filter(Boolean).sort(), tale.moments.filter(x => x.during === m.during).map(x => x.id).sort());
	}
});
test('how long the stories are (voyages when one follows "Next")', () => {
	for (const tale of Object.values(TALES)) { const w = play(tale, { battle: () => 'win' }).log, l = play(tale).log; console.log(`${tale.id}: ${w.voyages} voyages, ${l.voyages} for one who never wins; pays ${w.got} coins; ${w.beats.map(([id, n]) => `${id} ${n}`).join(', ')}`); }
});
test('every fixed text of the story screens is there, and a debt is only taken on where its paper is shown', () => {
	const G = new URL('../../../public/playable/crowns-cargo/', import.meta.url), found = [];
	for (const f of ['tale', 'talk', 'step']) { const code = readFileSync(new URL(`screens/${f}.js`, G), 'utf8'); for (const [, key] of code.matchAll(/\b(?:word|t)\('([\w.]+)'/g)) { has(key); found.push(key); } }
	assert.ok(found.length > 20);
	for (const [group, names] of Object.entries({ debt: ['sum', 'parts', 'where', 'fee', 'last', 'purse'], sheet: ['good', 'bad', 'todo'] })) for (const x of names) has(`${group}.${x}`);
	for (const x of ['count', 'need', 'guns', 'stored', 'turn', 'places']) has(`tale.${x}`); has('debt.thanks');
	for (const c of ['ines', 'thomas', 'annika', 'marco']) for (const x of ['', '.role', '.alt']) has(c + x);
	for (const tale of Object.values(TALES)) for (const b of Object.values(tale.beats)) for (const o of Object.values(b.choice?.options ?? {})) if (tale.beats[o.next]?.task.kind === 'pay') assert.equal(b.choice.at, 'report'); // screens/talk.js shows the paper there
	for (const tale of Object.values(TALES)) for (const key of tale.more ?? []) has(`${tale.text.end}.${key}`);
	for (const p of bellini.white) if (p.drawn) assert.ok(p.drawn.every(k => bellini.beats[p.by].choice.options[k]));
});
test('the new files keep the rules of the house', () => {
	const G = new URL('../../../public/playable/crowns-cargo/', import.meta.url);
	for (const f of ['sys/story.js', 'sys/saga.js', 'sys/bay.js', ...readdirSync(new URL('data/', G)).filter(f => f.startsWith('tale.')).map(f => `data/${f}`)]) assert.doesNotMatch(readFileSync(new URL(f, G), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''), /Math\.random|Date\.now|new Date|document\.|window\.|localStorage/, f);
});
