// The short form of a save (sys/compact.js): nothing is lost, older saves read as before, and four late voyages fit into the account.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campaign } from './campaign.mjs';
import { CAPTAIN_IDS } from '../../../public/playable/crowns-cargo/data/captains.js';
import { GOOD_IDS, PORT_IDS } from '../../../public/playable/crowns-cargo/data/world.js';
import { load, newGame, store, STORED_VERSION } from '../../../public/playable/crowns-cargo/sys/game.js';
import { pack, unpack } from '../../../public/playable/crowns-cargo/sys/compact.js';

const plain = x => JSON.parse(JSON.stringify(x)), bare = ({ log, watch, ...s }) => plain(s);
/** Characters that this save takes in the text that the site sends: a text inside a text. */
const sent = text => JSON.stringify(text).length;

const most = {};
for (const who of CAPTAIN_IDS) test(`${who}: every step of whole voyages reads back the same, also from the long form of before`, () => {
	let steps = 0;
	for (const seed of [3, 21, 42]) campaign(seed, who, { watch: live => {
		const s = bare(live), text = store(s); steps++;
		assert.deepEqual(plain(load(text)), s);
		assert.equal(JSON.stringify(load(text)), JSON.stringify(load(JSON.stringify(s)))); // the same order of keys too
		most[who] = Math.max(most[who] ?? 0, sent(text));
		for (const part of ['seen', 'push', 'boards']) for (const [port, x] of Object.entries(pack(s)[part])) assert.equal(typeof x, 'string', `${part} ${port} stays long`);
		for (const part of ['news', 'jobs']) for (const x of pack(s)[part]) assert.equal(typeof x, 'string', `${part} stays long`);
	} });
	assert.ok(steps > 100, `${steps} steps`);
});
test('four late voyages together stay under 48 KB, each under 12', () => {
	assert.equal(Object.keys(most).length, 4);
	for (const [who, size] of Object.entries(most)) assert.ok(size < 12_000, `${who} ${size}`);
	assert.ok(Object.values(most).reduce((a, b) => a + b) < 48_000);
});
test('the state itself keeps its version; the text has one of its own', () => {
	for (const s of [newGame(5), newGame(5, 'marco')]) { assert.equal(JSON.parse(store(s)).v, STORED_VERSION); assert.equal(load(store(s)).v, s.v); }
	assert.equal(load(JSON.stringify({ ...newGame(5), v: STORED_VERSION + 1 })), null);
});
test('what has no short form stays as it is', () => {
	const odd = { ...newGame(5, 'ines'), push: { lisbon: { wine: { units: 1 / 3, day: 2 }, mystery: { units: 1, day: 2 } }, seville: { wine: { units: -1e-9, day: 2 } } }, news: [{ id: 'a;b', port: 'lisbon', good: 'wine', up: true, start: 1, end: 2 }], jobs: [{ id: 'x', kind: 'dance' }], boards: { lisbon: { serial: 1, slots: [{ empty: -5 }] } } };
	const s = JSON.parse(JSON.stringify(pack(odd))); assert.equal(typeof s.push.lisbon, 'object'); assert.equal(typeof s.push.seville, 'string'); assert.deepEqual(unpack(s), plain(odd));
});
test('a damaged short text is refused or repaired, it never throws', () => {
	const text = store(newGame(5, 'ines'));
	for (let i = 0; i < text.length; i += 7) for (const bad of [text.slice(0, i), text.slice(0, i) + text.slice(i + 1), `${text.slice(0, i)}9${text.slice(i + 1)}`]) assert.doesNotThrow(() => load(bad));
});
test('the letters of ports and goods in the saves of players never change', () => {
	const row = Object.fromEntries(GOOD_IDS.map((g, i) => [g, { units: i, day: 1 }])), seen = { lisbon: '1:5,6:1,1' };
	assert.deepEqual(unpack({ seen }).seen.lisbon, { day: 1, pays: { wine: 5, salt: 6 }, asks: { wine: 6, salt: 7 } });
	assert.equal(typeof pack({ push: { lisbon: row } }).push.lisbon, 'string', 'every good has a letter: add new ones at the end of the list in compact.js');
	assert.deepEqual(unpack({ news: ['mq+4,20,3.asia', '!ea-9,28,2.asia'] }).news.map(e => [e.id, e.port, e.good, e.up, e.end]), [['macau.3.asia', 'macau', 'copperware', true, 24], ['fair.2.asia', 'venice', 'wine', false, 37]]);
	for (const port of PORT_IDS) assert.equal(typeof pack({ jobs: [{ id: `${port}.1`, kind: 'letter', from: port, to: port, who: 1, pay: 5, until: 3, last: 9 }] }).jobs[0], 'string', port);
});
