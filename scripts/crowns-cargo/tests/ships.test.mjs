// Names of the ships, and enemies of every kind: a meeting survives a reload, and a won battle pays.
import assert from 'node:assert/strict';
import test from 'node:test';
import { FOES } from '../../../public/playable/crowns-cargo/data/battle.js';
import { FOES_ASIA } from '../../../public/playable/crowns-cargo/data/battle-asia.js';
import { PIRATES } from '../../../public/playable/crowns-cargo/data/ship.js';
import words from '../../../public/playable/crowns-cargo/i18n/en.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { buyShip, nameKey, newShip, sellShip } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { playBattle } from '../../../public/playable/crowns-cargo/sys/odds.js';
import { ahead, battleSetup, castOff, choices, decide, harbour, meet, tooWeak, waitCost, waitDay } from '../../../public/playable/crowns-cargo/sys/voyage.js';

const SPRITES = [...new Set([...Object.keys(FOES), ...Object.keys(FOES_ASIA)])];
/** A captain who has just met one enemy of this kind. */
function met(sprite) {
	const s = newGame(5); Object.assign(s, { intro: true, trips: 9, met: true, fought: true, quest: { id: 'done', stage: 'done', sold: 12, tries: 0, alone: true, stopped: true } });
	for (let seed = 1; seed < 400; seed++) {
		s.seed = seed;
		const v = castOff(s, 'london');
		if (v.meeting?.kind !== 'pirate') continue;
		v.meeting.enemies = [{ ...v.meeting.enemies[0], sprite }];
		meet(s, v);
		return s;
	}
	throw new Error('no pirate');
}
test('every kind of enemy has a prize and a line about it', () => {
	assert.ok(SPRITES.includes('grab') && SPRITES.includes('junk'));
	for (const x of SPRITES) { assert.ok(PIRATES.prize[x], x); assert.ok(words[`prize.${x}`], `prize.${x}`); }
});
test('a meeting with every kind of enemy survives a reload', () => {
	for (const x of SPRITES) assert.deepEqual(load(store(met(x)))?.sea?.meeting, met(x).sea.meeting, x);
	assert.equal(load(store(met('kraken'))).sea, null);
});
test('a won battle against every kind of enemy pays, also against one without an entry', () => {
	for (const x of [...SPRITES, 'unheard']) for (const how of ['sunk', 'boarded']) {
		const s = met(x), coins = s.coins, id = s.sea.meeting.enemies[0].id;
		decide(s, 'fight');
		decide(s, 'end', { outcome: 'won', sunk: [], boarded: [], [how]: [id], fleet: s.ships.map(o => ({ id: o.id, hull: 50, sails: 50 })) });
		assert.ok(s.coins > coins, `${x} ${how}`);
	}
});
test('no two ships of a fleet have the same usual name', () => {
	const s = newGame(3); Object.assign(s, { coins: 9000, quest: { ...s.quest, id: 'done' } });
	for (let i = 0; i < 3; i++) assert.ok(buyShip(s, 'pinnace'));
	const names = () => s.ships.map(o => words[nameKey(o)]), first = names();
	assert.ok(first.every(Boolean)); assert.equal(new Set(first).size, 4);
	sellShip(s, s.ships[1].id);
	assert.deepEqual(names(), first.filter((_, i) => i !== 1)); // selling one renames nobody
	buyShip(s, 'pinnace');
	assert.equal(new Set(names()).size, 4);
	assert.deepEqual(load(store(s)).ships, s.ships);
	const old = newGame(3); old.ships.push(newShip('s2', 'pinnace'), newShip('s3', 'pinnace'));
	assert.equal(new Set(load(store(old)).ships.map(nameKey)).size, 3); // a save from before
	const named = newGame(3); Object.assign(named, { coins: 9000, quest: { ...named.quest, id: 'done' } });
	assert.notEqual(nameKey(buyShip(named, 'pinnace', null, key => words[key] === words['ship.usual.pinnace'])), 'ship.usual.pinnace'); // the player has used that name
});
test('a pirate ship that was sunk or taken does not come back under the same name', () => {
	const s = met('sloop'), seen = [];
	for (let i = 0; i < 16; i++) {
		s.seed += 1000; s.at = 'lisbon'; s.sea = null;
		let v = castOff(s, 'london'); while (v.meeting?.kind !== 'pirate') { s.seed++; v = castOff(s, 'london'); }
		const names = v.meeting.enemies.map(e => e.nameKey); assert.equal(new Set(names).size, names.length);
		for (const n of names) { assert.ok(words[n], n); assert.ok(!seen.includes(n), `${n} again`); }
		meet(s, v); decide(s, 'fight'); decide(s, 'end', { outcome: 'won', sunk: v.meeting.enemies.map(e => e.id), boarded: [], fleet: [] }); seen.push(...names); s.sea = null;
		assert.deepEqual(load(store(s)).gone, s.gone);
		if (seen.length > 16) break;
	}
	for (const n of PIRATES.names) assert.ok(words[`foe.${n}`], n);
});
test('Marco lets a day go by for the wages of a day, nobody else does, and other ships are out there', () => {
	const s = newGame(4, 'marco'), before = structuredClone(s), cost = waitCost(s); let changed = 0;
	assert.equal(waitCost(newGame(4)), null); assert.equal(waitDay(newGame(4)), null);
	assert.ok(waitDay(s)); assert.deepEqual([s.day, s.coins], [before.day + 1, before.coins - cost]);
	assert.equal(waitDay({ ...structuredClone(before), coins: 0 }), null);
	for (let seed = 0; seed < 60; seed++) { const a = Object.assign(newGame(seed, 'marco'), { trips: 9, met: true }), first = JSON.stringify(ahead(a, 'seville')); waitDay(a); if (JSON.stringify(ahead(a, 'seville')) !== first) changed++; }
	assert.ok(changed > 10, `${changed}`);
});
test('a voyage saved before the seas of Asia had fire pots and hooks still loads', () => { const old = JSON.parse(store(newGame(3))); delete old.foughtEast; assert.equal(load(JSON.stringify(old)).foughtEast, false); });
test('one ship alone in Europe meets pirates that a slow captain beats too', () => {
	for (const up of [{}, { guns: 1 }]) {
		let n = 0, won = 0;
		for (let seed = 0; n < 50; seed++) {
			const s = Object.assign(newGame(seed), { at: 'lisbon', day: 120, trips: 12, met: true, fought: true, quest: { id: 'done', stage: 'done', sold: 0, tries: 0 } }); Object.assign(s.ships[0].up, up);
			const v = castOff(s, 'london'); if (v.meeting?.kind !== 'pirate') continue;
			n++; if (playBattle(battleSetup(s, v.meeting), 'steady', { wait: 2.2, miss: 3, swaps: false, grape: true, small: true }).outcome === 'won') won++;
		}
		assert.ok(won / n >= 0.7, `${JSON.stringify(up)}: ${won / n}`);
	}
});
test('a weak fleet is warned before it leaves Europe, and goes on after any number of lost battles', () => {
	const fleet = (...types) => { const s = Object.assign(newGame(8), { at: 'lisbon', day: 120, trips: 12, met: true, fought: true, licence: true, coins: 700, quest: { id: 'done', stage: 'done', sold: 0, tries: 0 } }); s.ships = types.map((type, i) => newShip(`s${i + 1}`, type)); return s; };
	assert.ok(tooWeak(fleet('fluyt'), 'havana')); assert.ok(!tooWeak(fleet('fluyt'), 'london')); assert.ok(!tooWeak(fleet('frigate', 'brigantine'), 'havana'));
	const armed = fleet('fluyt', 'caravel'); for (const x of armed.ships) Object.assign(x.up, { guns: 1, hull: 1 }); assert.ok(!tooWeak(armed, 'havana'));
	const s = fleet('fluyt'); let lost = 0;
	assert.equal(sellShip(Object.assign(fleet('fluyt', 'caravel'), { at: 'havana' }), 's1'), null, 'the only ship that can bring us home stays');
	for (let i = 0; i < 60; i++) {
		const to = s.at === 'lisbon' ? 'havana' : 'lisbon', v = castOff(s, to);
		if (!v.meeting) { s.day += 1; s.trips++; continue; }
		assert.ok(v.meeting.options.includes('flee') && v.meeting.options.includes('pay'));
		meet(s, v); decide(s, 'fight'); decide(s, 'end', { outcome: 'lost', sunk: [], boarded: [], fleet: [{ id: 's1', hull: 0, sails: 0, repairsUsed: 0, out: true }] }); harbour(s); lost++;
		assert.ok(s.ships.length === 1 && s.ships[0].hull > 0 && choices(s).length > 0);
	}
	assert.ok(lost > 5, `${lost}`);
});
