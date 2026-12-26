// People whom one meets again, the log at sea for the stories, the words for the choice of a captain. node --test scripts/crowns-cargo/tests/folk.test.mjs
// Before parts.switch.mjs is written: PARTS=1 node --import ./scripts/crowns-cargo/tests/tale.swap.mjs --test scripts/crowns-cargo/tests/folk.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { ASIA_ROUTES, BAY, LIN, WATER } from '../../../public/playable/crowns-cargo/data/asia.js';
import { CAPTAIN_IDS, CAPTAINS } from '../../../public/playable/crowns-cargo/data/captains.js';
import { BEFORE, HERS, SEALOG } from '../../../public/playable/crowns-cargo/data/sealog.js';
import { PORT_IDS, PORTS_BY } from '../../../public/playable/crowns-cargo/data/world.js';
import choice from '../../../public/playable/crowns-cargo/i18n/captains.en.js';
import base from '../../../public/playable/crowns-cargo/i18n/en.js';
import marks from '../../../public/playable/crowns-cargo/i18n/marks.en.js';
import folk from '../../../public/playable/crowns-cargo/i18n/folk.en.js';
import log from '../../../public/playable/crowns-cargo/i18n/sealog.en.js';
import dewit from '../../../public/playable/crowns-cargo/i18n/tale.dewit.en.js';
import tales from '../../../public/playable/crowns-cargo/i18n/tales.en.js';
import voices from '../../../public/playable/crowns-cargo/i18n/voices.en.js';
import places from '../../../public/playable/crowns-cargo/i18n/places.en.js';
import { beforeLine, taleLine, trueLines, usualLine } from '../../../public/playable/crowns-cargo/screens/sealog.js';
import { buyWater, waterPlan } from '../../../public/playable/crowns-cargo/sys/actions.js';
import { BAY as RULE } from '../../../public/playable/crowns-cargo/sys/bay.js';
import { afterToday, folkArrived, friendHere, friendTold, heardLin, linWaits, logLine, maySay, newFolk, nextTable, readFolk, sayBack, sugarWords, TABLE } from '../../../public/playable/crowns-cargo/sys/folk.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { linPart, quote, steps } from '../../../public/playable/crowns-cargo/sys/market.js';
import { wagesFor } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { begin, book, graveNow, newTale, readCard, taskAfter } from '../../../public/playable/crowns-cargo/sys/saga.js';
import { guns, holdOf, hullMax } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { land } from '../../../public/playable/crowns-cargo/sys/voyage.js';

const STORIES = Object.fromEntries(await Promise.all(['move', 'hale', 'bellini', 'dewit'].map(async id => [id, (await import(`../../../public/playable/crowns-cargo/data/tale.${id}.js`)).default])));
const GAME = new URL('../../../public/playable/crowns-cargo/', import.meta.url), words = { ...marks, ...base, ...tales, ...folk, ...log, ...choice, ...dewit };
const TALE = { ines: 'move', thomas: 'hale', annika: 'dewit', marco: 'bellini' };
const captain = (id, seed = 5, more = {}) => { const s = { ...newGame(seed, id), folk: newFolk(), asia: PORTS_BY[4], licence: true, coins: 5000, quest: { id: 'done', stage: 'done', sold: 0, tries: 0, alone: false, stopped: true }, ...more }; begin(s, TALE[id]); return s; };
const call = (s, port) => { s.trips++; s.at = port; folkArrived(s); return s.folk; };

test('she tells us her name at the second return after we said that we would come back, and never before', () => {
	for (const id of CAPTAIN_IDS) {
		const s = captain(id); call(s, BAY);
		assert.ok(friendHere(s) && maySay(s)); assert.equal(s.folk.today, null);
		for (let i = 0; i < 3; i++) call(s, BAY);
		assert.equal(friendTold(s), false); // coming back alone is not enough: she has not been told
		assert.ok(sayBack(s)); assert.equal(sayBack(s), false);
		for (let i = 1; i < RULE.returns; i++) { call(s, 'goa'); assert.equal(s.folk.today, null); call(s, BAY); assert.equal(s.folk.today, 'second'); assert.equal(friendTold(s), false); }
		call(s, BAY); assert.equal(s.folk.today, 'told'); assert.ok(friendTold(s) && !maySay(s)); assert.ok(folk[`bay.told.${id}`]);
		call(s, BAY); assert.equal(s.folk.today, null); assert.ok(friendTold(s));
	}
	assert.equal(tales['gov.capetown.friend'].includes('Kate'), false);
});
test('after Marco has drawn the spring the beach is empty: at once, and for three calls', () => {
	const s = captain('marco'); call(s, BAY); s.saga.story = { ...s.saga.story, chosen: { spring: 'draw' }, id: 'rooms' };
	assert.equal(friendHere(s), false); assert.equal(sayBack(s), false);
	for (let i = 0; i < RULE.shy; i++) { call(s, 'goa'); call(s, BAY); assert.equal(friendHere(s), false); }
	call(s, BAY); assert.ok(friendHere(s)); call(s, BAY); assert.ok(friendHere(s));
	const t = captain('marco'); call(t, BAY); t.saga.story = { ...t.saga.story, chosen: { spring: 'white' }, id: 'rooms' }; call(t, BAY); assert.ok(friendHere(t));
});
test('water and meat: what the sheet promises is what the voyage costs', () => {
	const s = captain('thomas', 5, { at: BAY, day: 7, cargo: { tobacco: { n: 30, paid: 900 } } });
	while (waterPlan(s).rest) s.day++;
	const plan = waterPlan(s);
	for (const days of [WATER.long - 1, WATER.long, 30, 49]) assert.ok(Math.abs(wagesFor(s, days) - wagesFor({ ...s, water: true }, days) - plan.saves(days)) <= 1, `${days} days`);
	assert.ok(Object.entries(ASIA_ROUTES).filter(([k]) => k.includes(BAY)).every(([, r]) => r.days >= WATER.long)); assert.ok(buyWater(s, 'tobacco')); assert.equal(waterPlan(s), null);
});
test('Lin Shouyi speaks before the first sale, and his share is what the words say', () => {
	const of = Math.round(1 / LIN.share); assert.equal(LIN.share, 1 / of);
	for (const id of CAPTAIN_IDS) {
		const s = captain(id, 5, { cargo: { clocks: { n: 20, paid: 900 } } }); call(s, LIN.port);
		if (CAPTAINS[id].enters) { assert.equal(linWaits(s), false); assert.equal(s.folk.lin, 0); assert.equal(linPart(s, 'clocks', 20), 0); continue; }
		assert.ok(linWaits(s)); assert.ok(heardLin(s)); assert.equal(linWaits(s), false); call(s, 'macau'); call(s, LIN.port); assert.equal(linWaits(s), false); assert.equal(s.folk.lin, 2);
		for (const n of [1, 5, 20]) { const mine = quote(s, 'clocks', n, 'sell'), his = linPart(s, 'clocks', n); assert.ok(his >= (mine + his) / of - 1e-6 && his < (mine + his) / of + 1, `${n}: he keeps ${his} of ${mine + his}`); }
		assert.equal(steps(s, 'clocks', 3, 'buy').reduce((a, b) => a + b), quote(s, 'clocks', 3, 'buy'));
	}
	assert.match(tales['lin.offer'], /one coin in twenty/); assert.equal(of, 20);
});
test('the captains meet in taverns only, each other captain once, with rest between, and the same evening comes back from a save', () => {
	let met = 0;
	for (let seed = 1; seed <= 60; seed++) for (const id of CAPTAIN_IDS) {
		const s = captain(id, seed), ports = PORT_IDS.filter(p => p !== 'cape'), seen = []; let last = -99;
		for (let i = 0; i < 60; i++) {
			const port = ports[(i * 7 + seed) % ports.length]; call(s, port);
			if (!s.folk.table) continue;
			assert.ok(!TABLE.none.includes(port) && s.folk.table !== id); if (i % 3 === 0) continue; // we did not go in: nothing was used up
			const who = nextTable(s); assert.equal(nextTable(s), who); assert.ok(!seen.includes(who)); assert.ok(s.trips - last >= TABLE.rest); last = s.trips; seen.push(who); assert.ok(words[`met.${id}.${who}`]);
			assert.deepEqual(readFolk(JSON.parse(JSON.stringify(s.folk)), id), s.folk);
		}
		met += seen.length;
	}
	assert.ok(met > 60 * 4 * 2.5, `${met} evenings`);
	const s = captain('ines'); s.quest.id = 'cargo'; for (let i = 0; i < 50; i++) call(s, 'lisbon'); assert.equal(s.folk.table, null);
});
test('a voyage without a captain has none of it, and broken saves are read', () => {
	const s = newGame(5); assert.ok(!s.folk); folkArrived(s); assert.equal(nextTable(s), null); assert.equal(linWaits(s), false); assert.equal(sayBack(s), false); assert.ok(friendHere(s));
	for (const raw of [null, undefined, 7, 'x', [], { bay: 3, today: 'x', lin: -4, met: ['ines', 'x', 'marco', 'marco'], table: 'ines', last: 'y' }]) { const f = readFolk(raw, 'ines'); assert.ok(f.lin >= 0 && !f.met.includes('ines') && f.table !== 'ines' && f.met.length <= 1); }
});
test('in the game: the save keeps it, and making fast counts it', { skip: !readFileSync(new URL('main.js', GAME), 'utf8').includes('folk.js') && !process.env.PARTS }, () => {
	const s = newGame(5, 'thomas'); assert.deepEqual(s.folk, newFolk()); assert.equal('folk' in newGame(5), false);
	Object.assign(s, { licence: true, asia: PORTS_BY[4], coins: 9000, at: 'malacca', quest: { ...s.quest, id: 'done' } }); begin(s, 'hale');
	land(s, { from: 'malacca', to: BAY, days: 35 }); assert.equal(s.folk.bay.visits, 1);
	const again = load(store(s)); assert.ok(again); assert.deepEqual(again.folk, s.folk);
});

test('every line of the log has its words, none is left over, and none can be false', () => {
	const need = new Set([...CAPTAIN_IDS.filter(id => id !== 'ines').map(id => `sealog.usual.${id}`), ...Object.entries(SEALOG).flatMap(([t, l]) => l.map(x => `sealog.${t}.${x.id}`)), ...Object.entries(BEFORE).flatMap(([t, b]) => Object.values(b).map(id => `sealog.${t}.${id}`))]);
	assert.deepEqual([...need].sort(), [...Object.keys(log), ...Object.keys(dewit).filter(k => k.startsWith('sealog.'))].sort()); // Annika's lines after the turn stand with her story
	for (const [tale, list] of Object.entries(SEALOG)) for (const x of list) {
		assert.ok(new Set(list.map(y => y.id)).size === list.length); const { beats } = STORIES[tale];
		for (const b of x.beats ?? []) assert.ok(beats[b] || b === 'done', `${tale}.${x.id}: ${b}`);
		if (x.chose) { assert.ok(beats[x.chose[0]].choice.options[x.chose[1]], x.id); for (const b of x.beats) assert.ok(b === 'done' || Object.keys(beats).indexOf(b) >= Object.keys(beats).indexOf(x.chose[0]), `${x.id} before its choice`); }
	}
	for (const [tale, list] of Object.entries(BEFORE)) for (const beat of Object.keys(list)) assert.equal(STORIES[tale].beats[beat].task.kind, 'battle');
});
test('the story speaks in every beat, not twice the same in a row, and only of what is there', () => {
	for (const id of CAPTAIN_IDS) for (const beat of [...Object.keys(STORIES[TALE[id]].beats), 'done']) {
		const s = captain(id, 9); s.saga.story = { ...newTale(TALE[id]), id: beat, stage: beat === 'done' ? 'done' : 'active' }; const v = { from: 'lisbon', to: 'havana', days: 20 };
		assert.ok(id === 'ines' || trueLines(s, v).length > 1, `${id} ${beat}`);
		let last = null; for (let i = 0; i < 12; i++) { s.trips++; const line = taleLine(s, v); if (trueLines(s, v).length > 1) assert.notEqual(line, last); last = line; }
	}
	const s = captain('ines', 9), v = { to: 'malacca', days: 14 }, has = id => trueLines(s, v).includes(`sealog.move.${id}`);
	s.saga.story = { ...s.saga.story, id: 'paper', stage: 'choose', chosen: { stone: 'read' } }; assert.ok(!has('fish') && !has('read')); s.saga.story.stage = 'active'; s.saga.story.chosen.paper = 'ashore'; assert.ok(has('fish') && !has('mended')); s.saga.story.chosen.paper = 'aboard'; assert.ok(has('mended'));
	s.saga.story.id = 'threads'; assert.equal(beforeLine(s, { meeting: { kind: 'story' } }), 'sealog.move.paint'); assert.equal(beforeLine(s, { meeting: { kind: 'pirate' } }), null);
	assert.deepEqual(HERS, [11]); assert.match(base['log.11'], /my father/); assert.equal(usualLine(captain('ines'), 11), 'log.11'); assert.equal(usualLine(newGame(5), 11), 'log.11'); assert.equal(usualLine(captain('marco'), 11), 'sealog.usual.marco'); assert.equal(usualLine(captain('marco'), 3), 'log.3');
});

const LATER = { ines: () => Math.round((CAPTAINS.ines.speed - 1) * 100), thomas: () => Math.round((CAPTAINS.thomas.battle.round - 1) * 100), annika: () => Math.round((1 - CAPTAINS.annika.buy) * 100), marco: () => null };
test('the choice of a captain: every advantage is one of the rules, and no rule is left out', () => {
	const does = id => choice[`choose.${id}.does`];
	for (const id of CAPTAIN_IDS) { for (const x of ['voice', 'does', 'story']) assert.ok(choice[`choose.${id}.${x}`].length < 135, `${id} ${x}`); assert.equal(does(id).includes('{percent}'), LATER[id]() !== null); }
	assert.deepEqual(LATER.ines(), 10); assert.deepEqual(LATER.thomas(), 10); assert.deepEqual(LATER.annika(), 4);
	assert.equal(new Set(Object.values(CAPTAINS.thomas.battle)).size, 1); assert.ok(CAPTAINS.thomas.ship.up.guns && CAPTAINS.thomas.ship.up.hull); assert.ok(CAPTAINS.annika.store); assert.ok(CAPTAINS.marco.foresight);
	const told = ['home', 'near', 'ship', 'coins', 'speed', 'battle', 'buy', 'store', 'enters', 'foresight']; for (const c of Object.values(CAPTAINS)) for (const k of Object.keys(c)) assert.ok(told.includes(k), `nobody tells of ${k}`);
});
test('the words keep to the house style, and every word that a screen asks for exists', () => {
	for (const [key, text] of Object.entries({ ...folk, ...log, ...choice, ...voices })) { assert.doesNotMatch(text, /['"\u2014]|\s{2}|!!/, key); assert.ok(text === text.trim() && text.length < 320, key); }
	for (const key in voices) { const [usual, who] = key.split('~'), base1 = { ...places, ...words }[usual]; assert.ok(base1 && CAPTAIN_IDS.includes(who) && who !== 'ines', key); const slots = x => [...x.matchAll(/\{\w+\}/g)].join(); assert.equal(slots(voices[key]), slots(base1), key); }
	for (const file of ['folk', 'sealog', 'hint']) for (const [, key] of readFileSync(new URL(`screens/${file}.js`, GAME), 'utf8').matchAll(/\bword\('([\w.]+)'/g)) assert.ok(Object.hasOwn(words, key), `${file}: ${key}`);
	for (const file of ['sys/folk.js', 'data/sealog.js', 'screens/sealog.js']) assert.doesNotMatch(readFileSync(new URL(file, GAME), 'utf8'), /Math\.random|Date\b|localStorage|window|document/);
	for (const key of ['hint.hooks', 'hint.hooksAlone']) assert.ok(words[key]);
	assert.ok(readdirSync(new URL('i18n/', GAME)).includes('folk.en.js'));
});

/** Words that only fit Inês: her family, her ships, the people of her story. */
const HER_WORDS = /\b(my|your|her) father\b|\baunt\b|\blogbook\b|\bTia\b|Maré Alta|Boa Viagem|\bour way home\b|\bour own language\b|\bDuarte\b|\bEstrela\b|\bTansley\b|\bMagpie\b|\bBranca\b|\bInês\b|\bRui\b|\bSimão\b|\bLuzia\b/i;
/** Keys that only her story, or a sentence about her by name, ever asks for. */
const HER_KEYS = [/^(game\.first|title\.broken|port\.cape|ines|ines\.first|ines\.alt|rui|rui\.alt|rook\.alt|foe\.magpie|map\.hunt|log\.11|children|children\.alt)$/, /^next\.(hunt|toCape|aim)$/, /^say\.magpie/, /^task\.(cargo|letters|magpie)/, /^story\./, /^meet\.magpie/, /^result\.magpie/, /^(hello|choose|met|after)\.(\w+\.)?ines(\.\w+)?$/];
/** Their own stories speak of their own fathers, books and of her by name. */
const OWN = { 'tale.hale.en.js': 'thomas', 'tale.bellini.en.js': 'marco', 'tale.dewit.en.js': 'annika', 'tale.dewit.turn.en.js': 'annika' }, HERS_ONLY = ['story2.en.js', 'tale.move.en.js', 'voices.en.js'];
test('no captain but Inês gets a text that only fits her', async () => {
	const unguarded = [];
	for (const file of readdirSync(new URL('i18n/', GAME)).filter(f => (f === 'en.js' || f.endsWith('.en.js')) && !HERS_ONLY.includes(f) && !OWN[f])) for (const [key, text] of Object.entries((await import(new URL(`i18n/${file}`, GAME))).default)) {
		if (!HER_WORDS.test(text) || HER_KEYS.some(k => k.test(key)) || /^sealog\.move\./.test(key) || /^(hello|choose|after)\.(\w+\.)?annika/.test(key)) continue;
		for (const who of ['thomas', 'annika', 'marco']) if (!voices[`${key}~${who}`]) unguarded.push(`${file} ${key}~${who}`);
	}
	assert.deepEqual(unguarded, []);
	for (const [key, text] of Object.entries(voices)) assert.doesNotMatch(text, HER_WORDS, key);
	for (const who of ['thomas', 'annika', 'marco']) assert.equal(new Set(['ship.name', ...['caravel', 'pinnace', 'fluyt', 'brigantine', 'frigate', 'galleon'].map(x => `ship.usual.${x}`)].map(k => voices[`${k}~${who}`])).size, 7);
});
test('an empty beach never holds up a job, the work or a story: whatever "Next" sends us to the sheet for can be done there', async () => {
	const { captain: made, TALES } = await import('./tale.states.mjs'), { newTale, storyHere } = await import('../../../public/playable/crowns-cargo/sys/saga.js'), { mayWork, nextStep } = await import('../../../public/playable/crowns-cargo/sys/quests.js'), { closeJob, readyJobs } = await import('../../../public/playable/crowns-cargo/sys/actions.js');
	const job = { id: 'goa.1', kind: 'deliver', from: 'goa', to: BAY, good: 'pepper', n: 5, pay: 200, each: 40, usual: 30, until: 262, last: 265 }; let seen = 0;
	for (const tale of Object.values(TALES)) for (const id of Object.keys(tale.beats)) for (const stage of ['offer', 'choose', 'active', 'report']) for (const more of [{}, { coins: 0 }, { jobs: [job], cargo: { pepper: { n: 5, paid: 80 } } }, { coins: 0, jobs: [job], cargo: { pepper: { n: 5, paid: 80 } } }]) {
		const s = made(tale.id, { ...newTale(tale.id), card: null, id, stage, chosen: { spring: 'draw' } }, { at: BAY, ...structuredClone(more) }), here = storyHere(s), step = nextStep(s), name = `${tale.id} ${id} ${stage} ${step.key}`;
		if (s.folk) s.folk.today = 'away';
		assert.ok(!here || here.stage !== 'choose', `${name}: a card would wait in the room`);
		if (step.go !== 'governor') continue;
		seen++;
		assert.ok(here || (step.key === 'next.job' && readyJobs(s).length) || (step.key === 'next.work' && mayWork(s)), name);
		if (step.key === 'next.job') { const coins = s.coins; assert.ok(closeJob(s, readyJobs(s)[0].id)); assert.ok(s.coins >= coins + job.pay); }
	}
	assert.ok(seen > 100);
});
test('sugar of Salvador: one remark for each captain, a second one for Annika, never twice on a voyage', () => {
	for (const id of ['ines', 'thomas', 'marco']) {
		const s = captain(id, 9); s.at = 'salvador'; s.trips = 20;
		assert.equal(sugarWords(s, 'tobacco'), null); assert.equal(sugarWords(s, 'sugar'), `sugar.${id}`); s.trips = 24; assert.equal(sugarWords(s, 'sugar'), null); assert.ok(words[`sugar.${id}`]);
	}
	const s = captain('annika', 9), { chosen } = s.saga.story; s.at = 'salvador'; s.trips = 20; delete chosen.holder; delete chosen.uncle;
	assert.equal(sugarWords(s, 'sugar'), null, 'before the page she says nothing');
	chosen.holder = 'tell'; assert.equal(sugarWords(s, 'sugar'), 'sugar.annika'); assert.equal(sugarWords(s, 'sugar'), null);
	s.trips = 22; assert.equal(sugarWords(s, 'sugar'), null, 'the second line quotes her uncle, whom she has not seen'); chosen.uncle = 'break';
	assert.equal(sugarWords(s, 'sugar'), 'sugar.annika.again'); s.trips = 30; assert.equal(sugarWords(s, 'sugar'), null); assert.ok(words['sugar.annika.again']);
});

test('no line of the log comes again before the others have been used, and not soon after that', () => {
	const s = captain('annika', 9), keys = ['a', 'b', 'c', 'c'], seen = [];
	for (let i = 0; i < 40; i++) { s.trips = i; const line = logLine(s, keys, (i * 0.37) % 1); assert.equal(logLine(s, keys, 0.9), line ?? logLine(s, keys, 0.9)); if (line) seen.push([line, i]); }
	assert.equal(new Set(seen.slice(0, 3).map(x => x[0])).size, 3);
	for (const [i, [line, trip]] of seen.entries()) for (const [other, before] of seen.slice(0, i)) if (other === line) assert.ok(trip - before >= 12, `${line} after ${trip - before}`);
	assert.deepEqual(readFolk(JSON.parse(JSON.stringify(s.folk))).log, s.folk.log);
	assert.deepEqual(readFolk({ log: [['x'], 7, [1, 2]], sugar: 'x', after: { nowhere: 3 } }).log, [['x', 0]]);
});

test('after the end two or three people have a word for each captain, in ports that he can reach', () => {
	for (const id of ['ines', 'thomas', 'annika', 'marco']) { const found = Object.keys(words).filter(k => new RegExp(`^after\\.\\w+\\.${id}(\\.drink)?$`).test(k)); assert.ok(found.length >= 2 && found.length <= 3, `${id}: ${found}`); for (const k of found) assert.ok(PORT_IDS.includes(k.split('.')[1]), k); }
	const s = captain('annika', 9); s.at = 'salvador'; s.trips = 31; assert.ok(afterToday(s)); assert.ok(afterToday(s)); s.trips = 32; assert.ok(!afterToday(s)); s.trips = 33; assert.ok(afterToday(s));
	for (const sign of ['house', 'own', 'none']) assert.ok(words[`annika.role.${sign}`]);
});

test('a heavy scene stays quiet until we sail, also after the game was loaded again', () => {
	const s = captain('annika', 9), e = book(s); s.saga.story = { ...s.saga.story, id: 'uncle', stage: 'active', card: 'holder' }; s.at = 'salvador';
	assert.ok(graveNow(s)); readCard(s); assert.ok(graveNow(s)); s.folk = readFolk(JSON.parse(JSON.stringify(s.folk))); assert.ok(graveNow(s)); s.trips++; assert.ok(!graveNow(s));
	for (const id of ['ines', 'thomas', 'annika', 'marco']) { const { tale } = book(captain(id, 9)); for (const card of tale.rest) assert.ok(tale.cards[card], `${id} ${card}`); }
	assert.ok(e);
});

test('what the beginning says is what the captain has', () => {
	const [, coins, less] = dewit['dewit.card.start'].match(/(\d+) coins, less (\d+)/); assert.equal(coins - less, newGame(1, 'annika').coins); assert.ok(base['story.intro'].includes(`${newGame(1, 'ines').coins} coins`));
	const his = newGame(1, 'thomas').ships[0], usual = newGame(1, 'ines').ships[0]; assert.equal(guns(his), guns(usual)); assert.ok(hullMax(his) >= hullMax(usual) * 0.95 && holdOf(his) < holdOf(usual)); assert.ok(CAPTAINS.thomas.battle.round > 1);
	for (const n of [1, 4]) assert.ok(voices[`say.nagasaki.${n}~annika`], 'she sails in and does not look at the town from behind the islands');
	for (const who of ['thomas', 'annika', 'marco']) assert.ok(voices[`result.wonText.2~${who}`]);
});

test('a task that nobody offers is named on the card before it, except after a heavy scene', () => {
	for (const id of ['ines', 'thomas', 'annika', 'marco']) {
		const s = captain(id, 9), { tale } = book(s);
		for (const [card, beat] of Object.entries(tale.beats)) { const next = tale.beats[beat.next]; if (!next || next.begin !== 'active') continue; s.saga.story = { ...s.saga.story, id: beat.next, stage: 'active', card }; assert.equal(taskAfter(s, card), tale.rest.includes(card) ? null : beat.next, `${id} ${card}`); }
	}
	const s = captain('marco', 9); s.saga.story = { ...s.saga.story, id: 'quiet', stage: 'active', card: 'lens' }; assert.equal(taskAfter(s, 'lens'), 'quiet');
});
