// Whole games of all four captains, following only what the port shows (shownStep in sys/guide.js, the same function as the page): every advice can be carried out, and it changes something.
// FOLLOW_SEEDS=n plays more games of each kind.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CAPTAINS } from '../../../public/playable/crowns-cargo/data/captains.js';
import { buy, note, quote } from '../../../public/playable/crowns-cargo/sys/market.js';
import { newGame } from '../../../public/playable/crowns-cargo/sys/game.js';
import { voyageDays } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { shownStep } from '../../../public/playable/crowns-cargo/sys/guide.js';
import { nextStep } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { acceptStory, begin, book, newTale, payStory, readCard, storyHere } from '../../../public/playable/crowns-cargo/sys/saga.js';
import { campaign } from './campaign.mjs';
import { captain } from './tale.states.mjs';

const GAMES = Number(process.env.FOLLOW_SEEDS) || 5;
const facts = s => JSON.stringify([s.at, s.day, s.trips, s.coins, s.cargo, s.ships, s.stores, s.loan, s.jobs, s.quest, s.saga, s.story2, s.licence, s.officers]);
test('every advice can be followed, and none comes twice for the same state, in whole games of all captains', () => {
	let quiet = 0, paid = 0;
	for (const who of Object.keys(CAPTAINS)) for (const red of [false, true]) for (let i = 0; i < GAMES; i++) {
		let last = '';
		const s = campaign(7000 + i * 37, who, { rich: i % 2 === 0, red, watch: (state, step) => {
			if (!step) { last = ''; return; }
			const now = facts(state); assert.notEqual(now, last, `${who} ${i} ${red ? 'red' : ''}: ${step.key} in ${state.at} changed nothing, or came again`); last = now;
			if (step.quiet) quiet++;
			if (step.key === 'step.pay') { paid++; assert.ok(state.coins > 0, `${who} ${i}: pay without a coin`); }
		} });
		assert.equal(s.log.stuck, null, `${who}, game ${i}${red ? ', pays every coin' : ''}`);
	}
	assert.ok(quiet > 0 && paid > 0, `${quiet} quiet steps, ${paid} payments`);
});

test('a debt that takes every coin is not asked for again before there are coins', () => {
	const s = captain('dewit', { ...newTale('dewit'), id: 'last', stage: 'active', sold: 0, card: null });
	Object.assign(s, { at: 'amsterdam', coins: 1979, cargo: { porcelain: { n: 56, paid: 2400 }, copperware: { n: 100, paid: 3300 } } }); s.folk.rest = 0; note(s);
	assert.equal(storyHere(s)?.stage, 'pay'); payStory(s, s.coins); assert.equal(s.coins, 0);
	const step = shownStep(s); assert.notEqual(step.go, 'governor', step.key); assert.deepEqual(step, nextStep(s));
});

test('after a heavy scene the story stands there once: any deal, any day and any voyage ends it', () => {
	const scene = () => { const s = captain('dewit', { ...newTale('dewit'), id: 'book', stage: 'report', card: 'copper' }); s.at = 'nagasaki'; s.coins = 3000; s.cargo = {}; note(s); readCard(s); return s; };
	assert.ok(book(scene()).tale.rest.includes('copper')); const s = scene(), step = shownStep(s);
	if (!nextStep(s).key.startsWith('step.')) assert.ok(step.quiet, step.key);
	for (const change of [x => { x.coins -= 5; }, x => { x.day++; }, x => { x.trips++; }]) { const x = scene(); change(x); assert.deepEqual(shownStep(x), nextStep(x)); }
});

test('"sell n more here" counts only what is aboard', () => {
	const s = captain('dewit', { ...newTale('dewit'), id: 'sign', stage: 'active', sold: 0, card: null });
	Object.assign(s, { at: 'lisbon', coins: 46, cargo: { clocks: { n: 3, paid: 281 } }, jobs: [] }); note(s);
	const step = shownStep(s); assert.equal(step.key, 'step.sell'); assert.equal(step.good, 'clocks'); assert.equal(step.vars.n, 3);
});

test('a task that wants eight of one good loads eight, and the whole load still pays when it arrives', () => {
	for (let i = 0; i < 200; i++) {
		const s = newGame(i * 7 + 1, 'marco'); begin(s, 'bellini'); s.saga.story.card = null; assert.ok(acceptStory(s));
		const step = shownStep(s); assert.ok(step.good === 'glass' && step.n >= 8, `seed ${s.seed}: ${step.n}`);
		assert.ok(buy(s, 'glass', step.n, 99)); s.day += voyageDays(s, step.to); s.at = step.to;
		assert.ok(quote(s, 'glass', step.n, 'sell') > s.cargo.glass.paid, `seed ${s.seed}`);
	}
});
