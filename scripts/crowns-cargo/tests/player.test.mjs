// What first-time players stumbled over, as far as the rules decide it. The pages themselves: firsttime.browser.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newFolk, readFolk, usualNumber } from '../../../public/playable/crowns-cargo/sys/folk.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { buy, hearNews, note, priceAt } from '../../../public/playable/crowns-cargo/sys/market.js';
import { openUp, setOut } from '../../../public/playable/crowns-cargo/sys/open.js';
import { choices, land, castOff, plan, waitDay } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { goodsOn, notedGoods, openPorts, reach } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { mayWork, mostOf, nextStep } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { hold, newShip } from '../../../public/playable/crowns-cargo/sys/ship.js';

const begin = (seed, who) => { const s = setOut(newGame(seed, who)); s.intro = true; if (s.saga) s.saga.story.card = null; return s; };
const truth = s => { for (const p of reach(s)) { assert.equal(s.seen[p].day, s.day, `${p} on day ${s.day}`); for (const g of notedGoods(s)) { assert.equal(s.seen[p].pays[g], priceAt(s, p, g, 'sell')); assert.equal(s.seen[p].asks[g], priceAt(s, p, g, 'buy')); } } };

test('Marco has the prices of today of every port that he can sail to, in port, after a voyage and after a day of waiting', () => {
	for (let seed = 0; seed < 20; seed++) {
		const s = begin(seed, 'marco'); truth(s);
		for (let i = 0; i < 6; i++) { const ports = reach(s), v = castOff(s, ports[(seed + i) % ports.length]); land(s, v); hearNews(s); truth(s); s.coins = Math.max(s.coins, 90); if (waitDay(s)) truth(s); }
	}
	const s = begin(3, 'thomas'); land(s, castOff(s, reach(s)[0])); assert.ok(reach(s).some(p => s.seen[p].day < s.day), 'the others only know what they have seen');
});

test('the flag never points away from the port for which "Most" has bought', () => {
	for (let seed = 0; seed < 120; seed++) { const s = begin(seed, 'marco'), step = nextStep(s); for (const g of goodsOn(s)) {
		const c = structuredClone(s), most = mostOf(c, g, step); if (!most?.n) continue;
		buy(c, g, most.n, hold(c)); const next = nextStep(c);
		if (next.go === 'map') assert.ok(plan(c, next.to).gain >= Math.max(...choices(c).map(p => plan(c, p).gain)) - 1, `${seed} ${g}: ${next.key} ${next.to}`);
	} }
});

test('with an empty hold and hardly any coins there is work, and never a voyage across the ocean with nothing aboard', () => {
	for (let seed = 0; seed < 40; seed++) for (const coins of [0, 40, 75, 95, 130, 180]) {
		const s = begin(seed, 'thomas'); Object.assign(s, { at: 'london', coins, day: 174, trips: 22, met: true, licence: true, cargo: {}, quest: { ...s.quest, id: 'done', stage: 'done' }, saga: { id: 'hale', story: { id: 'iron', stage: 'active', sold: 0, card: null, chosen: {} }, past: [] } });
		s.ships = [s.ships[0], newShip('s2', 'brigantine')]; for (const p of openPorts(s)) note(s, p);
		const step = nextStep(s);
		if (coins <= 75) assert.equal(step.key, 'next.work'); else if (step.go === 'map') assert.ok(plan(s, step.to).cost <= coins && step.key === 'next.sailEmpty', `${seed} ${coins}: ${step.key} ${step.to}`);
		assert.equal(mayWork(s), step.key === 'next.work');
	}
	const s = begin(1, 'ines'); s.coins = 70; assert.ok(!mayWork(s), 'one small ship still trades with 70 coins');
});

test('a general line of the log comes again only when all the others have been read', () => {
	const s = { trips: 0, folk: newFolk() }, seen = [];
	for (; s.trips < 40; s.trips++) { const one = usualNumber(s, 0, (s.trips * 0.37) % 1); assert.equal(usualNumber(s, 0, 0.9), one); seen.push(one); if (s.trips % 3) seen.push(usualNumber(s, 1, 0.5)); s.folk = readFolk(JSON.parse(JSON.stringify(s.folk)), 'ines'); }
	for (let i = 0; i + 12 <= seen.length; i++) assert.equal(new Set(seen.slice(i, i + 12)).size, 12, `from ${i}`);
	assert.deepEqual(readFolk({ usual: [[3, 1], [99, 1], 'x', [3, 4]] }, 'ines').usual, [[3, 4]]);
});

test('the end of chapter 1 has its card for every captain, once, also after a reload; old voyages do not see it again', () => {
	for (const [who, id] of [['thomas', 'hale'], ['annika', 'dewit'], ['marco', 'bellini']]) {
		const s = begin(5, who), all = Object.keys(s.saga ?? {}); assert.ok(all.includes('story')); assert.equal(s.endSeen, true);
		s.saga.story.id = { hale: 'cloth', dewit: 'order', bellini: 'coast' }[id]; const fresh = openUp(s);
		if (!fresh.includes('chapter2')) continue;
		assert.equal(s.endSeen, false); assert.ok(s.ended); assert.equal(load(store(s)).endSeen, false); s.endSeen = true; openUp(s); assert.equal(s.endSeen, true);
	}
});
