// A tenth of every profit for the purse in Salvador: only for Annika, only after she has said so, never from a loss. node --test scripts/crowns-cargo/tests/share.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import dewit from '../../../public/playable/crowns-cargo/data/tale.dewit.js';
import { begin } from '../../../public/playable/crowns-cargo/sys/saga.js';
import { newGame } from '../../../public/playable/crowns-cargo/sys/game.js';
import { giveShare } from '../../../public/playable/crowns-cargo/sys/share.js';
import { tell } from '../../../public/playable/crowns-cargo/sys/story.js';

test('a tenth of a profit, rounded up, and nothing without the promise or from a loss', () => {
	const s = { ...newGame(5, 'annika'), coins: 1000 }; begin(s, 'dewit');
	assert.equal(giveShare(s, 500), 0); assert.equal(s.coins, 1000);
	s.saga.story = { ...s.saga.story, id: 'last', chosen: { book: 'tenth' } };
	assert.equal(giveShare(s, 500), 50); assert.equal(giveShare(s, 1), 1); assert.equal(giveShare(s, 0), 0); assert.equal(giveShare(s, -80), 0); assert.equal(s.coins, 949);
	assert.equal(tell(dewit).pickVars('book', 'tenth').percent, 10);
	s.saga.story.chosen.book = 'purse'; assert.equal(giveShare(s, 500), 0);
});
