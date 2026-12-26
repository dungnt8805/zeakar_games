// The great fairs of Europe: known long before, paid as promised, and nothing before the ocean is open.
import assert from 'node:assert/strict';
import test from 'node:test';
import { FAIR, PORTS_BY, homeOf } from '../../../public/playable/crowns-cargo/data/world.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { eventsOn, fairIn, forecast, hearNews, priceAt } from '../../../public/playable/crowns-cargo/sys/market.js';

const west = (seed, day) => Object.assign(newGame(seed), { day, licence: true, quest: { id: 'done', stage: 'done', sold: 0, tries: 0, alone: false, stopped: true } });
test('a fair is heard of at least two months before it opens, by everybody who can cross the ocean, and by nobody else', () => {
	for (let seed = 1; seed < 40; seed++) for (const k of [0, 1, 4]) {
		const [far, asian] = fairIn(seed, k), s = west(seed, Math.max(1, far.start - 60));
		assert.ok([...PORTS_BY[1], ...PORTS_BY[2]].includes(far.port)); assert.equal(homeOf(far.good), 'americas'); assert.equal(homeOf(asian.good), 'asia');
		hearNews(s); assert.ok(s.news.some(e => e.id === far.id)); assert.ok(!s.news.some(e => e.id === asian.id));
		assert.deepEqual(load(store(s)).news.find(e => e.id === far.id), far);
		const home = newGame(seed); home.day = s.day; hearNews(home); assert.ok(!home.news.some(e => e.fair));
	}
});
test('the fair pays what the news says, and the forecast knows it', () => {
	for (let seed = 1; seed < 40; seed++) {
		const [e] = fairIn(seed, 1), s = west(seed, e.start - 40), day = e.start + 5; hearNews(s);
		const plain = { ...s, news: [] }; assert.ok(forecast(s, e.port, e.good, 5, day) > forecast(plain, e.port, e.good, 5, day) * 1.4);
		assert.equal(eventsOn(seed, e.port, day).filter(x => x.good === e.good).length, 1);
		assert.ok(priceAt(s, e.port, e.good, 'sell', day) > priceAt(s, e.port, e.good, 'sell', e.end + 1) * 1.1 || eventsOn(seed, e.port, e.end + 1).some(x => x.good === e.good));
	}
	assert.ok(FAIR.ahead >= 80);
});
