// Keys that are put together in the code, like `what.${kind}`: every one that can come out of it is a text. A new one in the code fails here until its values stand in VALUES.
// And every step of "Next" and every sum it saves for: seen in whole games, or built here, and always complete.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ASIA, BAY } from '../../../public/playable/crowns-cargo/data/asia.js';
import { CAPTAINS } from '../../../public/playable/crowns-cargo/data/captains.js';
import * as P from '../../../public/playable/crowns-cargo/data/places.js';
import { QUESTS } from '../../../public/playable/crowns-cargo/data/quests.js';
import { PIRATES, TYPES } from '../../../public/playable/crowns-cargo/data/ship.js';
import { GOODS, PORT_IDS } from '../../../public/playable/crowns-cargo/data/world.js';
import { newGame } from '../../../public/playable/crowns-cargo/sys/game.js';
import { setOut } from '../../../public/playable/crowns-cargo/sys/open.js';
import { IDS as DEEDS } from '../../../public/playable/crowns-cargo/sys/deeds.js';
import { campaign } from './campaign.mjs';
import { stepFault, wordsOf } from './unfilled.mjs';

const GAME = new URL('../../../public/playable/crowns-cargo/', import.meta.url), WHO = Object.keys(CAPTAINS), GOOD = Object.keys(GOODS), TYPE = Object.keys(TYPES), OLD = PORT_IDS.filter(p => p !== BAY && !ASIA.includes(p));
const upTo = n => Array.from({ length: n }, (_, i) => i + 1);
/** [folder/file]: every `...` in the code that looks like a key, with * for what is put in. */
function built() {
	const found = new Map();
	for (const dir of ['', 'sys/', 'screens/']) for (const f of readdirSync(new URL(dir || '.', GAME)).filter(f => f.endsWith('.js'))) {
		if (/^battle/.test(f) || f.startsWith('dev-')) continue; // the texts of the battle have their own tests
		const text = readFileSync(new URL(dir + f, GAME), 'utf8');
		for (const [, key] of text.matchAll(/`([a-z]\w*\.(?:[\w.-]|\$\{[^{}`]*\})*)`/g)) if (key.includes('${')) { const p = key.replace(/\$\{[^}]*\}/g, '*'); if (!/^(broken|save)\.\*$/.test(p)) found.set(p, `${dir}${f}`); } // broken, save: names in the storage
	}
	return found;
}
const kinds = ['deliver', 'passenger', 'letter'], jobs = [...kinds, 'bounty'], up = ['hold', 'guns', 'hull'], OFFICERS = Object.keys(P.OFFICERS), STORIES = ['intro', 'cargo', 'letters', 'magpie'];
const VALUES = {
	'port.*': [...PORT_IDS, 'cape'], 'port.*.sub': PORT_IDS, 'good.*': GOOD, 'low.*': GOOD, 'from.*': [...new Set(GOOD.map(g => GOODS[g].maker))], 'ship.*': TYPE, 'ship.usual.*': TYPE, 'ship.spare.*': [1], 'sale.*': TYPE,
	'gov.*': PORT_IDS, 'gov.*.role': PORT_IDS, 'gov.idle.*': PORT_IDS, 'sign.*': ['governor', 'money', 'market', 'warehouse', 'tavern', 'shipyard'],
	'say.*.*': PORT_IDS.flatMap(p => upTo(4).map(i => `say.${p}.${i}`)), 'task.*': Object.keys(QUESTS).filter(q => QUESTS[q].to || QUESTS[q].from), 'task.*.*': ['cargo.report', 'letters.offer', 'letters.report', 'magpie.offer', 'magpie.report'].map(x => `task.${x}`), 'task.*.do': ['cargo', 'letters', 'magpie'],
	'next.*': ['offer', 'report'], 'what.*': [...up, 'licence', 'ship', 'store', 'east'], 'yard.*': up, 'yard.*.does': up, 'yard.from.*': up,
	'job.*': jobs, 'job.*.do': jobs, 'job.risk.*': jobs, 'job.deliver.*': upTo(3), 'led.job.*': kinds, 'job.warn.*': ['full', 'lapsed', 'late', 'alone', 'tight', 'room', 'coins'], 'standing.*': [0, 1, 2, 3], 'letter.*': upTo(6), 'who.*': upTo(8), 'who.*.bye': upTo(8),
	'loan.*': ['short', 'long'], 'loan.hello.*': upTo(3), 'door.left.*': [1, 2], 'door.*.open': ['money', 'warehouse', 'board', 'tavern'], 'door.*.when': ['tavern', 'warehouse', 'money'], 'door.*.shut': ['tavern', 'warehouse', 'money'], 'door.*.lin': ['tavern', 'warehouse', 'money'], 'door.*.left': ['warehouse', 'money'],
	'led.*': ['prices', 'affairs', 'fleet', 'deeds'], 'led.sub.*': ['prices', 'affairs', 'fleet', 'deeds'], 'fleet.view.*': ['fleet', 'sale'], 'fleet.stop.*': ['last', 'cargo', 'ocean'], 'store.*': ['in', 'out'], 'store.*0': ['in', 'out'],
	'market.stop.*': ['coins', 'room'], 'map.risk.*': upTo(3), 'odds.magpie.*': ['hurt', 'poor', 'even', 'fair', 'nearly', 'good'], 'battle.cost.*': ['ram', 'broadside', 'fire', 'hook'], 'battle.missed.*': ['ram', 'broadside', 'fire', 'hook'], 'result.*': ['won', 'lost', 'retreated'], 'meet.*': ['away', 'paid'], 'sheet.*': ['todo', 'bad', 'good'],
	'choose.*.voice': WHO, 'choose.*.story': WHO, 'choose.*.does': WHO, 'sealog.usual.*': WHO.filter(w => w !== 'ines'), 'met.*.*': WHO.flatMap(a => WHO.filter(b => b !== a).map(b => `met.${a}.${b}`)), 'bay.told.*': WHO, 'guest.*': upTo(8), 'log.*': upTo(12), 'prize.*': ['sloop', 'brig', 'raider', 'xebec', 'junk', 'grab'],
	'sugar.**': [...WHO, 'annika.again'].map(x => `sugar.${x}`), 'set.*': ['sound', 'motion'], 'end.*': ['coins', 'days', 'won', 'trips'], 'debt.*': ['fee', 'last', 'parts', 'purse', 'sum', 'where'], 'story.*': STORIES, 'story.*.title': STORIES, 'story.*.go': STORIES,
	'tavern.trade.*': OFFICERS, 'officer.*': OFFICERS, 'officer.*.hired': OFFICERS, 'officer.*.gone': OFFICERS, 'officer.*.log': OFFICERS, 'deed.*': DEEDS, 'deed.*.*': DEEDS.flatMap(d => [`deed.${d}.done`, `deed.${d}.do`]), 'rumour.*.*': ['now.up', 'now.down', 'soon.up', 'soon.down', ...Object.keys(P.ROGUES).flatMap(r => [`${r}.1`, `${r}.2`]), ...upTo(P.TAVERN.tales).map(i => `tale.${i}`)].map(x => `rumour.${x}`),
	'one.*': ['clocks', 'emeralds'], 'foe.*': PIRATES.names, 'led.**': ['fair', 'fairSoon', 'short', 'shortSoon', 'plenty', 'plentySoon'].map(x => `led.${x}`), 'meet2.*': ['own', 'borrowed'], 'log2.branca.*': upTo(3), 'sale.pace.*': ['fast', 'slow', 'even'], 'bellini.blot.*': upTo(6),
};
/** Only asked with app.has first, or tested with the story they belong to (tales.test, story.test, deeds.test). */
const ELSEWHERE = ['sign.*.*', 'gov.after.*', 'map.via.*-*', 'hello.*.*', 'hello.*', 'after.*.*', 'sealog.*.*', 'step.*', 'active.*', 'fair.*.*'];

test('every key that the code puts together is a text, for every captain', () => {
	const missing = [], unknown = [...built()].filter(([p]) => !(p in VALUES) && !ELSEWHERE.includes(p)).map(([p, f]) => `${p} in ${f}`);
	for (const captain of WHO) { const app = wordsOf(setOut(newGame(1, captain))); for (const [p, list] of Object.entries(VALUES)) for (const x of p.startsWith('bellini') && captain !== 'marco' ? [] : list) { const key = String(x).includes('.') ? x : p.replace('*', x); if (!app.has(key) && !app.has(`${key}~${captain}`)) missing.push(key); } }
	assert.deepEqual([[...new Set(missing)], unknown], [[], []]);
});

/** Steps that whole games hardly ever meet, as the code builds them. */
const trip = (key, more = {}) => ({ step: { key, vars: { port: 'london', ...more }, go: 'map', to: 'london' } }), sum = (kind, more) => ({ step: { key: 'next.sailEmpty', vars: { port: 'london' }, go: 'map', to: 'london', aim: { kind, coins: 500, keep: 160, short: 40, ...more } } });
const RARE = {
	wages: { step: { key: 'next.sellWages', vars: { good: 'cloth' }, go: 'market', good: 'cloth' } }, work: { step: { key: 'next.work', vars: {}, go: 'governor' } }, governor: trip('next.governorAt'), wine: trip('next.backForWine'), swap: { step: { key: 'next.sellFor', vars: { good: 'salt' }, go: 'market', good: 'salt' } },
	loanAway: trip('next.loanAt'), job: trip('next.jobSail'), loan: { step: { key: 'next.loan', vars: {}, go: 'money' } }, any: { step: { key: 'next.buyAny', vars: { good: 'glass', n: 3 }, go: 'market', good: 'glass', act: 'buy' } }, back: trip('step.back'), out: trip('step.out'), visit: trip('step.visit', { n: 2 }), quiet: trip('step.quiet', { n: 2 }),
	eldest: { step: { key: 'next.sellShip', vars: { ship: 's1', first: true }, go: 'shipyard' } }, spare: { step: { key: 'next.sellShip', vars: { ship: 's1' }, go: 'shipyard' } }, room: { step: { key: 'next.sellShip', vars: { ship: 's1', type: 'fluyt' }, go: 'shipyard' } },
	east: sum('east'), store: sum('store'), debt: sum('story'), guns: sum('guns'), sale: sum('ship', { sale: { id: 's1', coins: 90 } }), licence: sum('licence'),
};
test('every step and every sum to save for has complete words, in whole games or built here', () => {
	const seen = new Set(), sums = new Set(), faults = new Set();
	for (const captain of WHO) for (let i = 0; i < 6; i++) campaign(4000 + i * 53, captain, { rich: i % 2 === 0, watch(state, step) { if (!step) return; seen.add(step.key); if (step.aim) sums.add(step.aim.kind); const f = stepFault(state, step); if (f) faults.add(f); } });
	for (const [name, { captain = 'thomas', more, step }] of Object.entries(RARE)) { const s = setOut(newGame(1, captain)); Object.assign(s, more); seen.add(step.key); if (step.aim) sums.add(step.aim.kind); const f = stepFault(s, step); if (f) faults.add(`${name}: ${f}`); }
	const code = ['quests', 'guide', 'story'].map(f => readFileSync(new URL(`sys/${f}.js`, GAME), 'utf8')).join('\n'), app = wordsOf(setOut(newGame(1, 'ines')));
	const keys = [...new Set([...code.matchAll(/'((?:next2?|step)\.\w+)'/g)].map(m => m[1]).concat([...code.matchAll(/line\('(\w+)'/g)].map(m => `step.${m[1]}`)))];
	const kinds = [...new Set([...code.matchAll(/kind: '(\w+)', coins/g), ...code.matchAll(/aim\('(\w+)'/g)].map(m => m[1]).concat('guns', 'hull'))];
	assert.deepEqual([[...faults], keys.filter(k => !seen.has(k)), kinds.filter(k => !sums.has(k)), keys.filter(k => !app.has(k))], [[], [], [], []]);
});

test('no key stands in two English tables', async () => {
	const files = readdirSync(new URL('i18n/', GAME)).filter(f => f === 'en.js' || f.endsWith('.en.js')), home = new Map(), twice = [];
	const takes = Object.fromEntries(files.map(f => [f, [...readFileSync(new URL(`i18n/${f}`, GAME), 'utf8').matchAll(/import \w+ from '\.\/([\w.-]+\.en\.js)'/g)].map(m => m[1])])); // battle.en.js and tale.dewit.en.js take in another table as a whole
	for (const f of files) {
		const table = (await import(new URL(`i18n/${f}`, GAME))).default, others = new Set((await Promise.all(takes[f].map(async g => Object.keys((await import(new URL(`i18n/${g}`, GAME))).default)))).flat());
		for (const key of Object.keys(table)) { if (typeof table[key] !== 'string' || others.has(key)) continue; if (home.has(key)) twice.push(`${key}: ${home.get(key)}, ${f}`); home.set(key, f); }
	}
	assert.ok(home.size > 1000); assert.deepEqual(twice, []);
});
