// Worth and deeds of free trade. node --test scripts/crowns-cargo/tests/deeds.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { createStorage, memory } from '../../../public/playable/crowns-cargo/core/storage.js';
import { UPGRADES } from '../../../public/playable/crowns-cargo/data/ship.js';
import { ROGUES } from '../../../public/playable/crowns-cargo/data/places.js';
import { GOOD_IDS, PORT_IDS } from '../../../public/playable/crowns-cargo/data/world.js';
import words from '../../../public/playable/crowns-cargo/i18n/deeds.en.js';
import { loans, payLoan, takeLoan } from '../../../public/playable/crowns-cargo/sys/actions.js';
import { CARGO, createFame, deeds, fortune, IDS, readDeeds, watch } from '../../../public/playable/crowns-cargo/sys/deeds.js';
import { load, newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { buy, owned, quote, sell } from '../../../public/playable/crowns-cargo/sys/market.js';
import { setOut } from '../../../public/playable/crowns-cargo/sys/open.js';
import { createSaves } from '../../../public/playable/crowns-cargo/sys/saves.js';
import { buyShip, hold, shipWorth, upgrade } from '../../../public/playable/crowns-cargo/sys/ship.js';

const CAPTAINS = ['ines', 'thomas', 'annika', 'marco'];
const begin = (captain = 'ines', seed = 7) => { const s = setOut(newGame(seed, captain)); watch(s); return s; };
const won = (s, told) => deeds(s, told).filter(d => d.done).map(d => d.id);
const arrive = (s, port, extra = {}) => { s.sea = null; Object.assign(s, { at: port, day: s.day + 30, trips: s.trips + 1 }, extra); return watch(s); };

test('worth: coins, goods at the falling price where they lie, ships at what the yard pays, less the debt', () => {
  const s = { ...begin(), coins: 1000, cargo: { salt: { n: 20, paid: 1 } }, stores: { london: { size: 1, goods: { wine: { n: 30, paid: 1 } } } }, loan: { owed: 400 } };
  const expected = 1000 + quote(s, 'salt', 20, 'sell') + quote({ ...s, at: 'london' }, 'wine', 30, 'sell') + s.ships.reduce((n, x) => n + shipWorth(x), 0) - 400;
  assert.equal(fortune(s), expected);
  assert.ok(quote(s, 'salt', 20, 'sell') < 20 * quote(s, 'salt', 1, 'sell'), 'the price falls with the quantity');
  const both = { ...s, cargo: { wine: { n: 10, paid: 0 } }, at: 'london' };
  assert.equal(fortune(both), 1000 + quote(both, 'wine', 40, 'sell') + s.ships.reduce((n, x) => n + shipWorth(x), 0) - 400, 'hold and warehouse of one port are one quantity');
  assert.equal(fortune({ ...s, coins: 0, cargo: {}, stores: {}, ships: [], loan: { owed: 9 } }), 0);
});

test('buying, selling, ships, upgrades and loans never raise the worth', () => {
  for (const captain of CAPTAINS) for (const seed of [3, 11, 29]) for (const good of ['wine', 'salt', 'cloth', 'saffron', 'glass']) {
    const s = begin(captain, seed); s.coins = 9000; s.stores = { [s.at]: { size: 2, goods: { [good]: { n: 60, paid: 0 } } } };
    let before = fortune(s); const never = what => { const now = fortune(s); assert.ok(now <= before, `${captain} ${seed} ${good}: ${what} ${before} -> ${now}`); before = now; };
    for (const n of [1, 5, 1, 12, 3]) { if (buy(s, good, n, hold(s))) never(`buy ${n}`); if (owned(s, good) > 1) { sell(s, good, Math.ceil(owned(s, good) / 2)); never('sell'); } }
    if (owned(s, good)) { sell(s, good, owned(s, good)); never('sell all'); }
    buyShip(s, 'caravel'); never('a ship');
    for (const kind of Object.keys(UPGRADES)) { upgrade(s, kind, s.ships[0].id); never(`upgrade ${kind}`); }
    const o = loans(s)[0]; assert.ok(takeLoan(s, o.sum, o.term)); never('a loan'); payLoan(s); never('paid back');
  }
});

test('the best worth is a plain whole number, in port only, over all captains, at most 10,000,000', () => {
  const box = memory(), storage = createStorage(() => box), saves = createSaves(storage), KEY = 'milaan.crownsCargo.best';
  const rich = begin('marco'); rich.coins = 50_000; saves.write(rich);
  const fame = createFame(storage, saves), s = begin('ines'); fame.watch(s);
  assert.equal(box.getItem(KEY), String(fortune(rich)), 'a voyage that waits counts the first time');
  s.coins = 60_000.4; fame.watch(s); const top = box.getItem(KEY);
  assert.match(top, /^\d+$/); assert.equal(Number(top), fortune(s));
  s.coins = 5; fame.watch(s); assert.equal(box.getItem(KEY), top, 'it never falls');
  s.coins = 90_000; s.sea = { stage: 'meet' }; fame.watch(s); assert.equal(box.getItem(KEY), top, 'not at sea');
  s.sea = null; s.coins = 1e9; fame.watch(s); assert.equal(box.getItem(KEY), '10000000');
  box.setItem(KEY, 'x1'); assert.equal(fame.best(), 0);
  createFame(createStorage(() => { throw new Error('blocked'); }), saves).watch(s);
});

test('an old save counts what it can prove, without a day, and invents nothing', () => {
  const s = begin(); delete s.deeds;
  Object.assign(s, { trips: 40, day: 700, at: 'lisbon', beaten: Object.keys(ROGUES), standing: { london: 9 }, stores: { venice: { size: 1, goods: {} } } });
  watch(s);
  assert.deepEqual(new Set(s.deeds.ports), new Set(['lisbon', 'venice', 'london']));
  assert.deepEqual(won(s).sort(), ['friend', 'wanted']);
  assert.ok(deeds(s).filter(d => d.done).every(d => d.day === null));
  assert.equal(s.deeds.top, null); assert.equal(s.deeds.calm, false);
});

test('each deed comes from its own fact, with the day, and stays', () => {
  assert.deepEqual(won(begin()), []);
  let s = begin(); for (const p of PORT_IDS) arrive(s, p, {}); assert.ok(won(s).includes('ports'));
  s = begin(); arrive(s, 'havana'); assert.deepEqual(won(s), ['calm']); assert.equal(s.deeds.won.calm, 30);
  s = begin(); s.sea = { stage: 'battle' }; watch(s); s = load(store({ ...s, sea: null })) /* a reload */; arrive(s, 'havana'); assert.deepEqual(won(s), [], 'a battle on the way'); arrive(s, 'salvador'); assert.deepEqual(won(s), [], 'no ocean between'); arrive(s, 'lisbon'); assert.deepEqual(won(s), ['calm']);
  s = begin(); s.sea = { stage: 'meet' }; watch(s); arrive(s, s.deeds.from); assert.deepEqual(won(s), [], 'turned back');
  s = begin(); s.cargo = { silk: { n: 400, paid: 0 } }; let coins = 0; while (coins < CARGO) coins += sell(s, 'silk', 5).got; watch(s); assert.ok(won(s).includes('cargo'), 'many presses are one cargo'); assert.equal(s.deeds.top.coins, coins);
  const top = s.deeds.top; s.day++; sell(s, 'silk', 1); assert.deepEqual(s.deeds.top, top); assert.equal(s.deeds.now.n, 1);
  s = begin(); for (const g of GOOD_IDS) { s.cargo[g] = { n: 1, paid: 0 }; sell(s, g, 1); } watch(s); assert.deepEqual(won(s), ['goods']);
  s = begin(); s.loan = { owed: 100, late: false }; watch(s); s.loan = null; watch(s); assert.deepEqual(won(s), ['loan']);
  s = begin(); s.loan = { owed: 100, late: false }; watch(s); s.loan.late = true; watch(s); s.loan = null; watch(s); assert.deepEqual(won(s), [], 'late is late');
  s = begin(); while (s.ships.length < 4) s.ships.push({ ...s.ships[0], id: 50 + s.ships.length }); watch(s); assert.deepEqual(won(s), ['fleet']); s.ships.length = 1; watch(s); assert.deepEqual(won(s), ['fleet']);
});

test('stories: the own one, and all four over all saves', () => {
  const box = memory(), storage = createStorage(() => box), saves = createSaves(storage), fame = createFame(storage, saves), LAST = { ines: 'move', thomas: 'hale', annika: 'dewit', marco: 'bellini' };
  CAPTAINS.forEach((c, i) => { const s = begin(c); s.saga = { id: LAST[c], past: [], story: { id: 'done', chosen: {}, card: null } }; fame.watch(s); assert.deepEqual(won(s, fame.told()), i < 3 ? ['story'] : ['story', 'stories']); });
  assert.equal(fame.told().length, 4);
  assert.deepEqual(won(begin('ines'), []), []);
});

test('deeds survive a save, and a damaged one loses only what cannot be true', () => {
  const s = begin(); arrive(s, 'havana'); s.cargo = { sugar: { n: 9, paid: 0 } }; sell(s, 'sugar', 9); arrive(s, 'lisbon');
  assert.deepEqual(load(store(s)).deeds, s.deeds);
  const d = readDeeds({ ports: ['havana', 'atlantis', 3], goods: 'x', top: { coins: 'many' }, from: 7, loan: 'x', won: { calm: 30, cargo: 'x', nothing: 1 } });
  assert.deepEqual(d, { ports: ['havana'], goods: [], top: null, now: null, from: null, fought: false, loan: null, calm: false, won: { calm: 30, cargo: null } });
  for (const bad of [5, 'x', null]) assert.equal(load(JSON.stringify({ ...s, deeds: bad })).deeds, undefined);
  const plain = newGame(1, 'ines'); assert.equal(load(store(plain)).deeds, undefined, 'without the watch a save stays as it was');
});

test('every deed has its words', () => {
  for (const id of IDS) for (const key of [`deed.${id}`, `deed.${id}.do`, `deed.${id}.done`]) assert.ok(words[key], key);
});
