// Stream 3: goods, hold, prices, trading, the choices of screen_market. Run: node --test scripts/haggle-harbor/dev/s3.test.mjs
// Numbers come from docs/games/haggle-harbor/balance/ECONOMY_TABLES.md.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { REASONS } from '../../../public/playable/haggle-harbor/core/actions.js';
import { eventProblems } from '../../../public/playable/haggle-harbor/core/events.js';
import { dispatch, legalActions } from '../../../public/playable/haggle-harbor/core/game.js';
import { CAPTAIN_IDS, GOOD_IDS, PORT_IDS, QUEST_IDS } from '../../../public/playable/haggle-harbor/core/ids.js';
import { mulberry32 } from '../../../public/playable/haggle-harbor/core/rng.js';
import { checkInvariants, createCampaign } from '../../../public/playable/haggle-harbor/core/state.js';
import { FAIRS } from '../../../public/playable/haggle-harbor/data/calendar.js';
import { BEST_CAP, GOODS, START_COINS } from '../../../public/playable/haggle-harbor/data/goods.js';
import * as cargo from '../../../public/playable/haggle-harbor/sys/cargo.js';
import * as calendar from '../../../public/playable/haggle-harbor/sys/calendar.js';
import * as ledger from '../../../public/playable/haggle-harbor/sys/ledger.js';
import * as market from '../../../public/playable/haggle-harbor/sys/market.js';
import * as ports from '../../../public/playable/haggle-harbor/sys/ports.js';
import * as quests from '../../../public/playable/haggle-harbor/sys/quests.js';
import * as routes from '../../../public/playable/haggle-harbor/sys/routes.js';
import * as ship from '../../../public/playable/haggle-harbor/sys/ship.js';
import * as trust from '../../../public/playable/haggle-harbor/sys/trust.js';
import * as tutorial from '../../../public/playable/haggle-harbor/sys/tutorial.js';
import * as voyage from '../../../public/playable/haggle-harbor/sys/voyage.js';
import { firstPick, firstQty, sideFor } from '../../../public/playable/haggle-harbor/screens/market.js';
import { GAME_URL, launch, serve, sleep } from '../lib/cdp.mjs';

const STUBS = { calendar, ports, quests, routes, ship, trust, tutorial, voyage };
/** Skips while a module of another stream is a stub. */
const needs = (...names) => { const missing = names.filter(n => STUBS[n].STUB); return missing.length ? { skip: `waits for sys/${missing.join(', sys/')}` } : {}; };
const PRICE = ['calendar', 'ports', 'trust'], TRADE = [...PRICE, 'routes', 'ship', 'quests'];

const doc = readFileSync(fileURLToPath(new URL('../../../docs/games/haggle-harbor/balance/ECONOMY_TABLES.md', import.meta.url)), 'utf8');
/** Body rows of the first table after a marker. */
function rows(marker) {
  const lines = doc.slice(doc.indexOf(marker)).split(/\r?\n/), from = lines.findIndex(l => l.startsWith('|'));
  const end = lines.findIndex((l, i) => i > from && !l.startsWith('|'));
  return lines.slice(from + 2, end).map(l => l.split('|').slice(1, -1).map(c => c.replaceAll('`', '').trim()));
}
const num = text => Number(text.replaceAll('.', '').replace(',', '.').replace('\u2212', '-'));

/** Campaign in port. open = every quest done, so that all five ports are open. */
function campaign({ seed = 1, open = false, trust: points = 0, ...rest } = {}) {
  const s = createCampaign({ captainId: 'captain_khoi', seed });
  if (open) { for (const id of QUEST_IDS) s.quests[id] = { state: 'done', steps: { s1: 99, s2: 99 } }; s.ending = 'fight'; }
  for (const p of PORT_IDS) s.trust[p] = points;
  return Object.assign(s, rest);
}
function act(state, type, args) {
  const before = JSON.stringify(state), r = dispatch(state, { type, ...args });
  assert.equal(JSON.stringify(state), before, 'the input must not change');
  if (r.ok) assert.deepEqual(r.events.flatMap(e => eventProblems(e)), []); else assert.ok(REASONS[r.reason], r.reason);
  return r;
}
const buy = (s, goodId, qty, credit = false) => act(s, 'market.buy', { goodId, qty, credit }), sell = (s, goodId, qty) => act(s, 'market.sell', { goodId, qty });
const why = r => [r.reason, r.data];

test('GOODS equals ECONOMY_TABLES section 3', () => {
  const table = rows('## 3. Hàng hoá');
  assert.deepEqual(table.map(r => r[0]), [...GOOD_IDS]);
  for (const [id, cat, ref, bulk, depth, ...cells] of table) {
    const g = GOODS[id];
    assert.deepEqual([g.catId, g.ref, g.bulk, g.depth, g.avg], [cat, num(ref), num(bulk), num(depth), num(cells[5])], id);
    PORT_IDS.forEach((p, i) => {
      assert.equal(g.base[p], parseInt(cells[i], 10), `${id} ${p}`);
      assert.equal(g.soldAt.includes(p), /[●○]/.test(cells[i]), `${id} sold at ${p}`);
      assert.equal(g.madeAt === p, cells[i].includes('●'), `${id} made at ${p}`);
    });
    assert.equal(g.base[g.madeAt], g.ref);
  }
  assert.deepEqual([START_COINS, BEST_CAP], [300, 10_000_000]);
  for (const p of PORT_IDS) assert.equal(GOOD_IDS.filter(id => GOODS[id].soldAt.includes(p)).length, 4);
});

test('the six price vectors', needs(...PRICE), () => {
  const vectors = rows('**Vector kiểm chứng giá**');
  assert.equal(vectors.length, 6);
  for (const [seed, portId, goodId, day, , , mid, ask, bid] of vectors) {
    const s = campaign({ open: true, seed: num(seed), portId, day: num(day) }), got = market.midPrice(s, portId, goodId);
    assert.ok(Math.abs(got - num(mid)) <= 1e-4, `${goodId} day ${day}: ${got}`);
    assert.deepEqual([market.askPrice(s, portId, goodId), market.bidPrice(s, portId, goodId)], [num(ask), num(bid)], `${goodId} day ${day}`);
    // A price for another day does not need the player to be there.
    assert.equal(market.bidPrice({ ...s, day: 1, portId: 'lantern_wharf' }, portId, goodId, num(day)), num(bid));
  }
});

test('fairFactor: 1.35 for the wanted category during the fair, except where the good is made', needs(...PRICE), () => {
  const days = Array.from({ length: 2 * calendar.CYCLE_DAYS }, (_, i) => i + 1), seen = new Set();
  assert.equal(new Set(days.map(calendar.phaseOf)).size, 3);
  for (const portId of PORT_IDS) for (const goodId of GOOD_IDS) for (const day of days) {
    const { base, catId, madeAt } = GOODS[goodId], fair = FAIRS[portId], want = fair.phaseId === calendar.phaseOf(day) && fair.catId === catId && madeAt !== portId ? 1.35 : 1;
    assert.equal(market.fairFactor(portId, goodId, day), want, `${portId} ${goodId} ${day}`);
    seen.add(want);
    // Noise is at most 16 percent, so the price shows the same factor.
    const ratio = market.midPrice(campaign({ open: true }), portId, goodId, day) / base[portId] / want;
    assert.ok(ratio > .8399 && ratio < 1.1601, `${portId} ${goodId} ${day}: ${ratio}`);
  }
  assert.deepEqual([...seen].sort(), [1, 1.35]);
});

test('worked example of trading-market section 4', needs(...TRADE), () => {
  let s = campaign({ seed: 77 });
  assert.equal(market.netWorth(s), 480);
  assert.equal(market.askPrice(s, 'lantern_wharf', 'fish_sauce'), 15);
  assert.deepEqual(market.maxBuy(s, 'fish_sauce', false), { n: 18, blocked: null });
  s = buy(s, 'fish_sauce', 18).state;
  assert.deepEqual([s.coins, s.cargo.fish_sauce, s.visitTrade], [18, { qty: 18, cost: 282 }, 282]);
  assert.ok(Math.abs(market.pressureAt(s, 'lantern_wharf', 'fish_sauce', 4) - 0.02596) < 1e-5);
  s = { ...s, day: 4, portId: 'lotus_float', coins: 6 };
  const r = sell(s, 'fish_sauce', 18);
  assert.deepEqual([r.state.coins, r.events[0].revenue, r.events[0].profit], [365, 359, 77]);
  assert.deepEqual(r.state.cargo, {});
});

test('first trip earns at least 3 after the fee, whatever the seed', needs(...TRADE), () => {
  for (let seed = 0; seed < 300; seed++) for (let n = 3; n <= 18; n++) {
    const s = campaign({ seed }), { total } = market.quoteBuy(s, 'fish_sauce', n);
    assert.ok(market.quoteSell({ ...s, day: 4, portId: 'lotus_float', cargo: { fish_sauce: { qty: n, cost: total } } }, 'fish_sauce', n).profit - 12 >= 3);
  }
});

test('hold: sealed cargo counts for space only and nothing can sell it', needs(...TRADE), () => {
  const sealed = { contractId: 'lantern_wharf|0|0', templateId: 'contract_deliver', fromPortId: 'lantern_wharf', toPortId: 'salt_dune', goodId: 'sedge_mats', qty: 3, slots: 6, sealed: true, rewardCoin: 35, trustDelta: 5, due: 9 };
  const s = campaign({ contracts: [sealed, { ...sealed, contractId: 'x', templateId: 'contract_procure', slots: 4, sealed: false }], cargo: { blue_ceramics: { qty: 2, cost: 100 }, sticky_rice: { qty: 3, cost: 31 }, sea_salt: { qty: 1, cost: 12 } } });
  assert.deepEqual([cargo.sealedSlots(s), cargo.holdUsed(s), cargo.holdFree(s), cargo.cargoValue(s)], [6, 17, 3, 158]);
  assert.deepEqual(cargo.dropOrder(s).map(x => x.goodId), ['sea_salt', 'sticky_rice', 'blue_ceramics']);
  assert.deepEqual(why(sell(s, 'sedge_mats', 1)), ['missingGoods', { n: 1 }]);
  assert.equal(cargo.addCargo(s, 'sea_salt', 5, 60), 1);
  assert.deepEqual(s.cargo.sea_salt, { qty: 2, cost: 24 });
  assert.equal(cargo.removeCargo(s, 'sticky_rice', 1), 10);
  assert.deepEqual(s.cargo.sticky_rice, { qty: 2, cost: 21 });
  assert.equal(cargo.removeCargo(s, 'sticky_rice', 2), 21);
  assert.equal(s.cargo.sticky_rice, undefined);
  assert.equal(cargo.addCargo(s, 'sea_salt', 3, 0), 2, 'loot has no cost');
  assert.equal(cargo.addCargo(s, 'blue_ceramics', 1, 10), 0);
});

test('refusals name the first reason: sold here, tier, hold, coins', needs(...TRADE), () => {
  const s = campaign(), reserve = routes.voyageReserve(s);
  for (const qty of [0, -1, 1.5, NaN, Infinity, '2', null, undefined, 1e30]) { assert.equal(buy(s, 'fish_sauce', qty).reason, 'invalid'); assert.equal(sell(s, 'fish_sauce', qty).reason, 'invalid'); }
  for (const goodId of ['silver', '__proto__', 'constructor', null, 3]) assert.equal(buy(s, goodId, 1).reason, 'invalid');
  for (const credit of [null, 0, 'yes']) assert.equal(buy(s, 'fish_sauce', 1, credit).reason, 'invalid');
  assert.deepEqual(why(buy(s, 'pearls', 1)), ['notSold', {}]);
  assert.deepEqual(why(buy({ ...s, coins: 0 }, 'fish_sauce', 99)), ['holdFull', {}]);
  assert.deepEqual(why(buy({ ...s, coins: 20 }, 'fish_sauce', 1)), ['needCoins', { n: 15 + reserve - 20 }]);
  assert.deepEqual(market.maxBuy({ ...s, coins: 20 }, 'fish_sauce', false), { n: 0, blocked: { reason: 'needCoins', data: { n: 15 + reserve - 20 } } });
  assert.deepEqual(why(buy(s, 'fish_sauce', 1, true)), ['needTier', { tierId: 'trust_regular' }]);
  const full = campaign({ cargo: { sticky_rice: { qty: 20, cost: 200 } } });
  assert.deepEqual(market.maxBuy(full, 'fish_sauce', false), { n: 0, blocked: { reason: 'holdFull', data: {} } });
});

test('goods of a closed port are sold nowhere', needs(...TRADE), () => {
  const sold = (s, id) => PORT_IDS.filter(p => market.isSold(s, p, id));
  for (const id of ['agarwood', 'white_pepper', 'blue_ceramics', 'cinnamon_bark']) { assert.deepEqual(sold(campaign(), id), [], id); assert.deepEqual(sold(campaign({ open: true }), id), GOODS[id].soldAt, id); }
  assert.deepEqual(['lantern_wharf', 'lotus_float', 'salt_dune'].map(p => GOOD_IDS.filter(id => market.isSold(campaign(), p, id)).length), [4, 3, 3]);
  const s = campaign({ cargo: { agarwood: { qty: 1, cost: 0 } } });
  assert.ok(sell(s, 'agarwood', 1).ok, 'loot from a closed port can be sold');
});

test('credit: several purchases of one visit make one debt', needs(...TRADE), () => {
  const s = campaign({ trust: 20, coins: 0 }), { n } = market.maxBuy(s, 'fish_sauce', true), a = buy(s, 'fish_sauce', 4, true).state, b = buy(a, 'fish_sauce', n - 4, true).state;
  const { total } = market.quoteBuy(s, 'fish_sauce', n), debt = b.debts.lantern_wharf;
  assert.deepEqual([b.coins, debt.principal, debt.amount, debt.due, b.cargo.fish_sauce.cost], [0, total, Math.ceil(total * 1.05 - 1e-6), 15, total]);
  assert.ok(debt.amount <= 200);
  assert.equal(buy(s, 'fish_sauce', n + 1, true).ok, false);
  assert.equal(buy({ ...a, day: 2 }, 'fish_sauce', 1, true).reason, 'creditBlocked');
  assert.equal(market.netWorth(b), 180 + n * 14 - debt.amount);
  // Bought on credit and sold on the spot: a loss, never a source of coins.
  const back = sell(b, 'fish_sauce', n);
  assert.ok(back.state.coins < debt.amount);
});

test('n units at once equal n single units', needs(...TRADE), () => {
  const r = mulberry32(5);
  for (let i = 0; i < 300; i++) {
    const s = campaign({ open: true, seed: i, day: 1 + Math.floor(r() * 80), portId: PORT_IDS[i % 5], coins: 9000, trust: [0, 20, 50, 100][i % 4], shipId: 'whale_barge', hull: 100 });
    const goodId = GOOD_IDS.filter(id => market.isSold(s, s.portId, id))[i % 4], n = 1 + Math.floor(r() * market.maxBuy(s, goodId, false).n), once = buy(s, goodId, n).state;
    let one = s;
    for (let k = 0; k < n; k++) one = buy(one, goodId, 1).state;
    assert.equal(one.coins, once.coins);
    assert.ok(Math.abs(one.pressure[s.portId][goodId].p - once.pressure[s.portId][goodId].p) <= 1e-12);
    const all = sell(once, goodId, n).state;
    for (let k = 0; k < n; k++) one = sell(one, goodId, 1).state;
    assert.equal(one.coins, all.coins);
  }
});

test('20,000 random trade sequences in one visit never end with a profit', needs(...TRADE), () => {
  const r = mulberry32(9), dice = n => Math.floor(r() * n), bare = campaign({ open: true });
  const trade = (s, type, goodId, qty) => { const draft = structuredClone(s); market.actions[type].apply(draft, { type, goodId, qty, credit: false }, () => {}); return draft; };
  let best = -Infinity;
  for (let i = 0; i < 20_000; i++) {
    const portId = PORT_IDS[i % 5], pressure = i % 2 ? { [portId]: Object.fromEntries(GOOD_IDS.map(id => [id, { p: r() - 0.5, day: 1 }])) } : {};
    let s = { ...bare, seed: i, day: 1 + dice(3), portId, coins: 100 + dice(4000), pressure, trust: { ...bare.trust, [portId]: [0, 20, 50, 100][dice(4)] } }, trades = 0;
    const start = s.coins, sold = GOOD_IDS.filter(id => market.isSold(s, portId, id));
    for (let k = 0; k < 3; k++) {
      const goodId = sold[dice(sold.length)], have = cargo.owned(s, goodId);
      if (have && r() < 0.4) { s = trade(s, 'market.sell', goodId, 1 + dice(have)); continue; }
      const { n } = market.maxBuy(s, goodId, false);
      if (!n) continue;
      s = trade(s, 'market.buy', goodId, 1 + dice(n));
      trades++;
      assert.ok(Number.isInteger(s.coins) && s.coins >= 0 && cargo.holdFree(s) >= 0);
    }
    if (i % 3 === 0) s.trust[portId] = 120;
    for (const goodId of Object.keys(s.cargo)) s = trade(s, 'market.sell', goodId, s.cargo[goodId].qty);
    if (trades) best = Math.max(best, s.coins - start); else assert.equal(s.coins, start);
  }
  assert.ok(best < 0, `best result ${best}`);
});

test('after buying the maximum every open neighbour can be reached', needs(...TRADE, 'voyage'), () => {
  for (let i = 0; i < 200; i++) {
    const s = campaign({ open: i % 2 === 0, seed: i, day: 1 + i, coins: 40 + i * 9, portId: PORT_IDS[i % 3], shipId: ['reed_skiff', 'swallow_runner', 'whale_barge'][i % 3] });
    const goodId = GOOD_IDS.filter(id => market.isSold(s, s.portId, id))[0], { n } = market.maxBuy(s, goodId, false);
    if (!n) continue;
    const full = buy(s, goodId, n).state;
    for (const to of routes.neighbors(full, full.portId)) assert.ok(dispatch(full, { type: 'voyage.castOff', toPortId: to }).ok, `${full.portId} to ${to} with ${full.coins}`);
  }
});

test('list() offers only accepted trades', needs(...TRADE), () => {
  const s = campaign({ open: true, trust: 50, coins: 900, cargo: { pearls: { qty: 3, cost: 200 } } }), all = legalActions(s).filter(a => a.type.startsWith('market.'));
  assert.ok(all.some(a => a.type === 'market.sell') && all.some(a => a.credit === true));
  for (const a of all) { const r = dispatch(s, a); assert.ok(r.ok, JSON.stringify(a)); assert.deepEqual(checkInvariants(r.state), []); }
});

test('screen: what is chosen on opening', needs(...TRADE, 'tutorial'), () => {
  const at = s => firstPick(s, market.marketGoods(s)), away = { portId: 'lotus_float', day: 4, tutorialOff: true };
  assert.deepEqual(at(campaign()), { goodId: 'fish_sauce', side: 'buy' }, 'tutorial step 2');
  const s = campaign({ ...away, cargo: { fish_sauce: { qty: 5, cost: 75 }, pearls: { qty: 2, cost: 100 }, sea_salt: { qty: 1, cost: 90 } } });
  assert.deepEqual(market.marketGoods(s).slice(0, 3), ['pearls', 'fish_sauce', 'sea_salt']);
  assert.deepEqual(at(s), { goodId: 'pearls', side: 'sell' });
  assert.deepEqual(firstPick(s, market.marketGoods(s), 'fish_sauce'), { goodId: 'fish_sauce', side: 'sell' });
  assert.equal(firstPick(s, market.marketGoods(s), 'agarwood').goodId, 'pearls', 'a good without a row falls back');
  assert.equal(sideFor(s, 'sea_salt'), 'sell', 'not sold here, so it can only be sold, even at a loss');
  assert.equal(sideFor(s, 'sticky_rice'), 'buy');
  assert.deepEqual(at(campaign(away)), { goodId: 'sticky_rice', side: 'buy' }, 'the cheapest good on sale');
  const loss = campaign({ ...away, cargo: { fish_sauce: { qty: 5, cost: 500 } } });
  assert.equal(at(loss).goodId, 'sticky_rice', 'a stock at a loss is not suggested');
});

test('a new player who follows the tutorial literally ends with more coins than at the start', needs(...TRADE, 'tutorial', 'voyage'), () => {
  let least = Infinity;
  for (const captainId of CAPTAIN_IDS) for (let seed = 1; seed <= 300; seed++) {
    let s = createCampaign({ captainId, seed });
    const start = s.coins, label = `${captainId}, seed ${seed}`;
    const buying = firstPick(s, market.marketGoods(s)), n = firstQty(s, buying.goodId, buying.side);
    assert.deepEqual([buying, n > 1, n], [{ goodId: 'fish_sauce', side: 'buy' }, true, market.maxBuy(s, 'fish_sauce', false).n], label);
    s = buy(s, 'fish_sauce', n).state;
    const sail = act(s, 'voyage.castOff', { toPortId: 'lotus_float' });
    assert.ok(sail.ok && !sail.state.voyage.encounter, label);
    s = act(sail.state, 'voyage.arrive').state;
    const selling = firstPick(s, market.marketGoods(s));
    assert.deepEqual([s.portId, selling, firstQty(s, 'fish_sauce', 'sell')], ['lotus_float', { goodId: 'fish_sauce', side: 'sell' }, n], label);
    s = sell(s, 'fish_sauce', n).state;
    assert.equal(s.quests.q_ch1_01.state, 'ready', label);
    least = Math.min(least, s.coins - start);
  }
  assert.ok(least > 0, `least gain ${least}`);
  console.log(`tutorial: least gain ${least} coins, upkeep paid, before the quest reward`);
});

/** q_ch1_02 needs 6 sticky rice at salt_dune. */
function errand(rest) {
  const s = campaign({ portId: 'blue_kiln', day: 9, tutorialOff: true, ...rest });
  s.quests.q_ch1_01.state = 'done';
  s.quests.q_ch1_02 = { state: 'active', steps: { s1: 0, s2: 0 } };
  return s;
}
test('screen: goods that a quest needs are not suggested for sale', needs(...TRADE, 'tutorial'), () => {
  const rice = qty => errand({ cargo: { sticky_rice: { qty, cost: qty } } }), pick = s => firstPick(s, market.marketGoods(s));
  assert.equal(pick(rice(6)).side, 'buy');
  assert.deepEqual(pick(rice(9)), { goodId: 'sticky_rice', side: 'sell' });
  assert.deepEqual([4, 6, 7, 9].map(n => firstQty(rice(n), 'sticky_rice', 'sell')), [1, 1, 1, 3]);
  assert.deepEqual([sideFor(rice(6), 'sticky_rice'), sideFor(rice(7), 'sticky_rice')], ['buy', 'sell']);
  const both = errand({ cargo: { sticky_rice: { qty: 6, cost: 6 }, pearls: { qty: 1, cost: 10 } } });
  assert.deepEqual(pick(both), { goodId: 'pearls', side: 'sell' }, 'the next good with a profit');
  assert.ok(sell(rice(6), 'sticky_rice', 6).ok, 'selling is never blocked');
  assert.equal(firstQty(campaign({ tutorialOff: true }), 'fish_sauce', 'buy'), 1, 'only the tutorial starts at the maximum');
});

test('screen: too few coins and only a loss on board opens on Sell', needs(...TRADE, 'tutorial'), () => {
  const pick = s => firstPick(s, market.marketGoods(s)), at = more => campaign({ portId: 'blue_kiln', day: 4, tutorialOff: true, ...more });
  const loss = { sticky_rice: { qty: 3, cost: 300 }, pearls: { qty: 2, cost: 4000 } };
  assert.deepEqual(pick(at({ coins: 0, cargo: loss })), { goodId: 'sticky_rice', side: 'sell' }, 'the smallest loss');
  assert.equal(pick(at({ coins: 300, cargo: loss })).side, 'buy', 'enough coins');
  assert.equal(pick(at({ coins: 0 })).side, 'buy', 'nothing on board');
  assert.equal(pick(errand({ coins: 0, cargo: { sticky_rice: { qty: 6, cost: 600 } } })).side, 'buy', 'only goods for the quest');
  const full = at({ coins: 0, cargo: { sticky_rice: { qty: ship.shipStats(at({})).hold, cost: 9999 } } });
  assert.equal(market.maxBuy(full, 'sticky_rice', false).blocked?.reason, 'holdFull');
  assert.equal(pick(full).side, 'sell', 'a full hold and no coins for the upkeep');
  assert.equal(pick({ ...full, coins: routes.voyageReserve(full) }).side, 'buy', 'a full hold that can sail');
});

const promise = (qty, toPortId, n = 0) => ({ contractId: `${toPortId}|0|${n}`, templateId: 'contract_procure', fromPortId: toPortId, toPortId, goodId: 'pearls', qty, slots: qty, sealed: false, rewardCoin: 200, trustDelta: 4, due: 40 });

test('contracts: one that no trip can meet is no need, and its goods are spare', needs(...TRADE), () => {
  const at = (portId, day, due, toPortId = 'lotus_float') => campaign({ open: true, portId, day, cargo: { pearls: { qty: 2, cost: 200 } }, contracts: [{ ...promise(3, toPortId), due }] });
  const see = s => [quests.contractNeed(s, 'pearls')?.n ?? null, quests.spareUnits(s, 'pearls')], first = routes.earliestArrival(at('lantern_wharf', 26, 26), 'lantern_wharf', 'lotus_float', 26);
  assert.ok(first > 26);
  assert.deepEqual(see(at('lantern_wharf', 26, 26)), [null, 2], 'due today at another port');
  assert.deepEqual(see(at('lantern_wharf', 26, first - 1)), [null, 2], 'one day short');
  assert.deepEqual(see(at('lantern_wharf', 26, first)), [3, 0], 'just in time');
  assert.deepEqual(see(at('lotus_float', 26, 26)), [3, 0], 'due today, here');
  const far = routes.earliestArrival(at('lotus_float', 1, 99, 'agar_bay'), 'lotus_float', 'agar_bay', 1);
  assert.deepEqual([see(at('lotus_float', 1, far, 'agar_bay')), see(at('lotus_float', 1, far - 1, 'agar_bay'))], [[3, 0], [null, 2]], 'two legs');
});

test('screen: Buy starts at what the quest and all contracts still miss', needs(...TRADE, 'tutorial'), () => {
  const pearls = (qty, contracts) => campaign({ open: true, portId: 'salt_dune', day: 15, cargo: qty ? { pearls: { qty, cost: 92 * qty } } : {}, contracts });
  const two = [promise(3, 'lotus_float', 1), { ...promise(1, 'lantern_wharf'), due: 30 }];
  assert.deepEqual([0, 1, 3, 4, 5].map(n => firstQty(pearls(n, two), 'pearls', 'buy')), [4, 3, 1, 1, 1]);
  assert.equal(firstQty(pearls(1, []), 'pearls', 'buy'), 1);
  assert.deepEqual([0, 2, 6].map(n => firstQty(errand({ cargo: n ? { sticky_rice: { qty: n, cost: n } } : {} }), 'sticky_rice', 'buy')), [6, 4, 1], 'the quest');
});

test('the first minutes stay as they are: 300, 18, 6, 365 coins', needs(...TRADE, 'tutorial', 'voyage'), () => {
  let s = createCampaign({ captainId: 'captain_khoi', seed: 1 });
  const coins = [s.coins], follow = () => { const { goodId, side } = firstPick(s, market.marketGoods(s)); s = act(s, `market.${side}`, { goodId, qty: firstQty(s, goodId, side), ...(side === 'buy' && { credit: false }) }).state; coins.push(s.coins); };
  follow();
  s = act(act(s, 'voyage.castOff', { toPortId: 'lotus_float' }).state, 'voyage.arrive').state;
  coins.push(s.coins);
  follow();
  assert.deepEqual(coins, [300, 18, 6, 365]);
});

test('screen: a broke captain sells at a loss only what the upkeep asks for', needs(...TRADE, 'tutorial'), () => {
  const at = (coins, more) => campaign({ open: true, portId: 'lantern_wharf', day: 15, tutorialOff: true, coins, cargo: { fish_sauce: { qty: 14, cost: 210 } }, ...more }), fee = routes.voyageReserve(at(0));
  const open = s => { const { goodId, side } = firstPick(s, market.marketGoods(s)); return [goodId, side, firstQty(s, goodId, side)]; }, after = (s, n) => s.coins + market.quoteSell(s, 'fish_sauce', n).total;
  assert.ok(market.quoteSell(at(0), 'fish_sauce', 14).profit < 0 && fee > 8);
  assert.deepEqual(open(at(8)), ['fish_sauce', 'sell', 1], 'one unit is enough');
  const none = at(0), [, , n] = open(none);
  assert.ok(after(none, n) >= fee && (n === 1 || after(none, n - 1) < fee), `${n} units for ${fee}`);
  assert.deepEqual(open(at(fee + 1)), ['fish_sauce', 'sell', 1], 'the upkeep is paid already, but nothing else can be bought');
  assert.equal(firstQty(at(900), 'fish_sauce', 'sell'), 1, 'a loss, and no need for coins');
  const full = coins => at(coins, { cargo: { fish_sauce: { qty: 20, cost: 400 } } });
  assert.equal(market.maxBuy(full(0), 'fish_sauce', false).blocked?.reason, 'holdFull');
  assert.deepEqual(open(full(fee - 1)), ['fish_sauce', 'sell', 1], 'a full hold, but too few coins to sail');
  assert.deepEqual(open(full(0)), ['fish_sauce', 'sell', n], 'a full hold and no coins');
  assert.equal(open(full(fee))[1], 'buy', 'a full hold that can sail');
  assert.deepEqual(open(at(8, { cargo: { fish_sauce: { qty: 14, cost: 14 } } })), ['fish_sauce', 'sell', 14], 'a profit');
  assert.deepEqual(open(at(0, { cargo: { fish_sauce: { qty: 14, cost: 210 }, pearls: { qty: 2, cost: 9000 } } })).slice(0, 2), ['fish_sauce', 'sell'], 'the smaller loss');
});

test('screen: opens on what the quest and the contracts still need, before the cheapest good', needs(...TRADE, 'tutorial'), () => {
  const open = s => { const { goodId, side } = firstPick(s, market.marketGoods(s)); return [goodId, side, firstQty(s, goodId, side)]; }, deal = (goodId, qty, toPortId, due) => ({ ...promise(qty, toPortId, due), goodId, due });
  const dune = more => campaign({ open: true, portId: 'salt_dune', day: 9, coins: 704, tutorialOff: true, ...more }), pearls = deal('pearls', 2, 'lantern_wharf', 30);
  assert.deepEqual(open(dune()), ['sea_salt', 'buy', 1], 'nothing needed: the cheapest');
  assert.deepEqual(open(dune({ contracts: [pearls] })), ['pearls', 'buy', 2]);
  assert.deepEqual(open(dune({ contracts: [pearls], cargo: { pearls: { qty: 2, cost: 208 } } })), ['sea_salt', 'buy', 1], 'all on board');
  assert.equal(open(dune({ contracts: [pearls], coins: 150 }))[0], 'pearls', 'one is a start');
  assert.deepEqual(open(dune({ contracts: [pearls], coins: 60 })), ['sea_salt', 'buy', 1], 'too dear');
  assert.deepEqual(open(dune({ contracts: [pearls, deal('sedge_mats', 3, 'lotus_float', 20)] })), ['sedge_mats', 'buy', 3], 'the one due first');
  assert.deepEqual(open(dune({ contracts: [pearls], cargo: { lotus_silk: { qty: 2, cost: 2 } } })), ['lotus_silk', 'sell', 2], 'a sale with a profit comes first');
  assert.deepEqual(firstPick(dune({ contracts: [pearls] }), market.marketGoods(dune()), 'sedge_mats').goodId, 'sedge_mats', 'the good asked for');
  const task = errand({ coins: 900, contracts: [deal('lotus_silk', 2, 'lantern_wharf', 12)] });
  assert.deepEqual(open(task), ['sticky_rice', 'buy', 6], 'the quest before a contract');
  assert.equal(open({ ...task, coins: 60 })[0], 'sticky_rice', 'the quest takes a part');
});

test('screen: the default purchase is not a known loss', needs(...TRADE, 'tutorial'), () => {
  const note = (goodId, sell) => ({ [goodId]: { sell, day: 9, source: 'seen' } }), at = (more, coins = 353) => campaign({ open: true, portId: 'blue_kiln', day: 9, coins, tutorialOff: true, ledger: { salt_dune: more } }), pick = s => firstPick(s, market.marketGoods(s)).goodId;
  assert.equal(pick(at({})), 'sticky_rice', 'nothing known');
  assert.equal(pick(at({ ...note('sticky_rice', 9) })), 'sticky_rice', 'no other profit is known');
  assert.equal(pick(at({ ...note('sticky_rice', 9), ...note('cinnamon_bark', 90) })), 'cinnamon_bark');
  assert.equal(pick(at({ ...note('sticky_rice', 90), ...note('cinnamon_bark', 90) })), 'sticky_rice');
  assert.equal(pick(at({ ...note('sticky_rice', 9), ...note('blue_ceramics', 900) }, 60)), 'sticky_rice', 'too dear');
});

test('bestKnown leaves out a fair that is over on the earliest arrival', needs(...PRICE, 'routes'), () => {
  // Salt Dune wants fine goods until day 10.
  const at = day => campaign({ open: true, portId: 'lantern_wharf', day, ledger: { salt_dune: { blue_ceramics: { sell: 330, day: 7, source: 'seen' } }, lotus_float: { blue_ceramics: { sell: 90, day: 7, source: 'seen' } } } });
  const there = day => routes.earliestArrival(at(day), 'lantern_wharf', 'salt_dune', day), last = [10, 9, 8, 7].find(day => there(day) <= 10);
  assert.ok(last && last < 10, 'the fair is still on, but not when the ship gets there');
  assert.equal(ledger.bestKnown(at(last), 'blue_ceramics').portId, 'salt_dune');
  assert.equal(ledger.bestKnown(at(last + 1), 'blue_ceramics').portId, 'lotus_float');
});

const browser = await launch().catch(() => null);
after(() => browser?.close());
/** Presses the same spot, or the same key on the element that has the focus, n times, gap ms from press to press. Real input. */
async function burst(page, way, target, gap, n = 2) {
  const spot = await page.eval(`(() => { const e = ${target}; e.scrollIntoView({ block: 'nearest' }); e.focus(); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  const keyed = way === 'space' ? { code: 'Space', key: ' ', windowsVirtualKeyCode: 32 } : { code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 }, began = Date.now(), sent = [];
  for (let i = 1; i <= n; i++) {
    if (way === 'mouse') for (const type of ['mousePressed', 'mouseReleased']) sent.push(page.cdp('Input.dispatchMouseEvent', { type, ...spot, button: 'left', clickCount: i }));
    else if (way === 'touch') for (const type of ['touchStart', 'touchEnd']) sent.push(page.cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [spot] : [] }));
    else for (const type of ['keyDown', 'keyUp']) sent.push(page.cdp('Input.dispatchKeyEvent', { type, ...keyed, ...(type === 'keyDown' && { text: way === 'space' ? ' ' : '\r' }) }));
    if (i < n) await sleep(Math.max(0, began + i * gap - Date.now()));
  }
  await Promise.all(sent);
  await sleep(100);
}
const one = query => `document.querySelector('[data-screen="screen_market"] ${query}')`, TRADE_BUTTON = one('[data-action="trade"]');
/** name, fish sauce owned, press Half first, where the press lands, ways, units after a double press, units after one more calm press */
const DOUBLE = [
  ['buy half', 0, true, TRADE_BUTTON, ['mouse', 'touch', 'enter', 'space'], 9, 10],
  ['sell 8 of 16', 16, true, TRADE_BUTTON, ['mouse', 'touch', 'enter', 'space'], 8, 0],
  ['sell all', 5, false, TRADE_BUTTON, ['mouse', 'touch', 'enter', 'space'], 0, 0],
  ['sell the last one', 1, false, TRADE_BUTTON, ['mouse', 'touch', 'enter', 'space'], 0, 0],
  ['row of an own good', 5, false, one('.good[aria-selected="true"]'), ['enter', 'space'], 5, 0],
  ['quantity box', 5, false, one('[role="spinbutton"]'), ['enter'], 5, 0],
];
for (const [width, height] of [[318, 478], [1280, 720]]) test(`screen: a double press trades once, a calm one trades again, ${width}x${height}`, { skip: browser ? false : 'no Chrome' }, async t => {
  const site = await serve();
  t.after(() => site.close());
  const found = await Promise.all(['mouse', 'touch', 'enter', 'space'].map(async way => {
    const bad = [], page = await browser.page({ width, height }), units = () => page.eval('__hh.getState().cargo.fish_sauce?.qty ?? 0');
    await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_market`);
    await page.until('window.__hh && __hh.ready.then(() => true)');
    const open = async (qty, half) => {
      const patch = { tutorialOff: true, day: 4, portId: qty ? 'lotus_float' : 'lantern_wharf', coins: 300, cargo: qty ? { fish_sauce: { qty, cost: qty * 10 } } : {}, pressure: {} };
      await page.eval(`(() => { __hh.goTo('screen_title'); __hh.setState({ ...__hh.getState(), ...${JSON.stringify(patch)} }); __hh.goTo('screen_market', { goodId: 'fish_sauce' }); })()`);
      if (half) await page.eval(`${one('[data-action="qty-half"]')}.click()`);
      await sleep(400);
    };
    for (const [name, qty, half, target, ways, once, calm] of DOUBLE) if (ways.includes(way)) for (const [gap, n] of [[120, 2], [250, 2], [110, 3]]) {
      const label = `${name}, ${way}, ${n} x ${gap} ms`;
      await open(qty, half);
      await burst(page, way, target, gap, n);
      if (await units() !== once) bad.push(`${label}: ${await units()} units, not ${once}`);
      await sleep(400);
      await burst(page, way, TRADE_BUTTON, 0, 1);
      if (await units() !== calm) bad.push(`${label}, then a calm press: ${await units()} units, not ${calm}`);
    }
    for (const [name, qty, n, left] of [['buy', 0, 4, 4], ['sell', 5, 3, 2]]) {
      await open(qty, false);
      if (qty) for (let i = 1; i < qty; i++) await page.eval(`${one('[data-action="qty-less"]')}.click()`);
      await burst(page, way, TRADE_BUTTON, 90, n);
      if (await units() !== left) bad.push(`${name} one by one, ${way}: ${await units()} units, not ${left}`);
    }
    await page.close();
    return [...bad, ...page.problems];
  }));
  assert.deepEqual(found.flat(), []);
});

test('screen: tutorial quantity, quest line, upkeep reason', { skip: browser ? false : 'no Chrome' }, async t => {
  const site = await serve(), page = await browser.page({ width: 740, height: 312 });
  t.after(async () => { await page.close(); await site.close(); });
  await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_market`);
  await page.until('window.__hh && __hh.ready.then(() => true)');
  const text = query => page.eval(`${one(query)}.innerText`), press = async action => { await page.eval(`${one(`[data-action="${action}"]`)}.click()`); await sleep(80); };
  const put = async (state, goodId) => { await page.eval(`(() => { __hh.goTo('screen_title'); __hh.setState(${JSON.stringify(state)}); __hh.goTo('screen_market', { goodId: '${goodId}' }); })()`); await sleep(100); };
  assert.equal(await text('[data-action="trade"]'), 'Buy 18 \u00b7 282');
  await put(errand({ cargo: { sticky_rice: { qty: 9, cost: 9 } } }), 'sticky_rice');
  const need = async () => [await text('.tray-need'), await page.eval(`${one('.tray-need')}.classList.contains('is-warn')`), Number(await text('[role="spinbutton"]'))];
  assert.deepEqual(await need(), ['Your task needs 6 at Salt Dune', false, 3]);
  await press('qty-max');
  assert.deepEqual(await need(), ['Your task needs 6 at Salt Dune', true, 9], 'Max is everything');
  await press('qty-less'); await press('qty-less'); await press('qty-less'); await press('qty-less');
  await press('trade');
  assert.deepEqual([await text('[data-action="trade"] .btn-label'), (await need())[2]], ['Press again', 5], '5 of 9, 6 are needed');
  await press('trade');
  assert.deepEqual(await need(), ['Your task needs 6 at Salt Dune', true, 1], 'what is left after a sale goes back to the spare units');
  const poor = campaign({ coins: 20, tutorialOff: true }), keep = routes.voyageReserve(poor), n = market.maxBuy(poor, 'fish_sauce', false).blocked.data.n;
  await put(poor, 'fish_sauce');
  assert.equal(await text('[data-action="trade"] .is-reason'), `Short by ${n}: ${keep} kept for upkeep`);
  assert.equal(market.maxBuy(poor, 'fish_sauce', false).blocked.reason, 'needCoins', 'the rules still answer needCoins');
  assert.deepEqual(page.problems, []);
});

test('screen: 12 units and 20 quick presses of "Sell 1" are 12 sales and no purchase', { skip: browser ? false : 'no Chrome' }, async t => {
  const site = await serve(), found = [];
  t.after(() => site.close());
  for (const way of ['mouse', 'enter']) for (const gap of [90, 400]) {
    const page = await browser.page({ width: 360, height: 640 });
    await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_market`);
    await page.until('window.__hh && __hh.ready.then(() => true)');
    await page.eval(`(() => { __hh.goTo('screen_title'); __hh.setState(${JSON.stringify(campaign({ portId: 'lotus_float', day: 4, tutorialOff: true, cargo: { fish_sauce: { qty: 12, cost: 120 } } }))}); __hh.goTo('screen_market'); })()`);
    await page.eval(`for (let i = 1; i < 12; i++) ${one('[data-action="qty-less"]')}.click()`);
    const coins = await page.eval('__hh.getState().coins');
    let s = await page.eval('__hh.getState()');
    for (let i = 0; i < 12; i++) s = sell(s, 'fish_sauce', 1).state;
    await sleep(400);
    await burst(page, way, TRADE_BUTTON, gap, 20);
    const label = `${way}, every ${gap} ms`, end = await page.eval('__hh.getState()');
    // Coins and pressure of exactly 12 single sales; a purchase would change both.
    assert.deepEqual([end.coins, end.cargo, end.pressure], [s.coins, {}, s.pressure], label);
    assert.ok(end.coins > coins);
    assert.deepEqual(await page.eval(`[${one('')}.dataset.side, ${TRADE_BUTTON}.innerText, ${TRADE_BUTTON}.getAttribute('aria-disabled'), document.activeElement.dataset.action]`), ['sell', 'Sell\nNone on board', 'true', 'trade'], label);
    if (way === 'enter') {
      // Choosing the side is what turns the tray to Buy.
      await page.eval(`${one('[data-value="buy"]')}.click()`);
      assert.equal(await page.eval(`${one('')}.dataset.side`), 'buy');
      assert.match(await page.eval(`${TRADE_BUTTON}.innerText`), /^Buy 1 /);
    }
    found.push(...page.problems);
    await page.close();
  }
  assert.deepEqual(found, []);
});

/** Accepted Procurement contracts for pearls. */
const NEEDS = [
  // name, state, start quantity, lines, warning at the start
  ['1 of 4 promised', { contracts: [promise(1, 'agar_bay')] }, 3, ['A contract needs 1 at Agar Bay'], false],
  ['the port of the contract itself', { contracts: [promise(1, 'blue_kiln')] }, 3, ['A contract needs 1 at Blue Kiln'], false],
  ['all promised', { contracts: [promise(4, 'agar_bay')] }, 1, ['A contract needs 4 at Agar Bay'], true],
  ['no contract', {}, 4, [], false],
];
test('screen: goods promised to a contract are not suggested for sale', needs(...TRADE, 'tutorial'), () => {
  for (const [name, more, start] of NEEDS) {
    const s = errand({ cargo: { pearls: { qty: 4, cost: 40 } }, ...more });
    assert.equal(firstQty(s, 'pearls', 'sell'), start, name);
    assert.equal(firstPick(s, market.marketGoods(s)).goodId === 'pearls', start > 1, name);
    assert.ok(sell(s, 'pearls', 4).ok, 'selling is never blocked');
  }
});
test('screen: the contract line, alone and next to the quest line', { skip: browser ? false : 'no Chrome' }, async t => {
  const site = await serve(), page = await browser.page({ width: 360, height: 640 });
  t.after(async () => { await page.close(); await site.close(); });
  await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_market`);
  await page.until('window.__hh && __hh.ready.then(() => true)');
  const put = async (state, goodId) => { await page.eval(`(() => { __hh.goTo('screen_title'); __hh.setState(${JSON.stringify(state)}); __hh.goTo('screen_market', { goodId: '${goodId}' }); })()`); await sleep(120); if (await page.eval(`${one('')}.dataset.side`) !== 'sell') await page.eval(`${one('[data-value="sell"]')}.click()`); await sleep(450); };
  const seen = () => page.eval(`(() => { const all = [...${one('')}.querySelectorAll('.tray-need')].filter(e => e.getClientRects().length); return [Number(${one('[role="spinbutton"]')}.innerText), all.map(e => e.innerText), all.map(e => e.classList.contains('is-warn'))]; })()`);
  for (const [name, more, start, lines, warn] of NEEDS) {
    await put(errand({ cargo: { pearls: { qty: 4, cost: 40 } }, ...more }), 'pearls');
    assert.deepEqual(await seen(), [start, lines, lines.map(() => warn)], name);
    await page.eval(`${one('[data-action="qty-max"]')}.click()`);
    assert.deepEqual(await seen(), [4, lines, lines.map(() => true)], `${name}, Max`);
    assert.ok(await page.click(TRADE_BUTTON));
    if (lines.length) {
      assert.equal(await page.eval(`${TRADE_BUTTON}.querySelector('.btn-label').innerText`), 'Press again', name);
      assert.equal(await page.eval('__hh.getState().cargo.pearls.qty'), 4, `${name}: the first press sells nothing`);
      await sleep(450);
      assert.ok(await page.click(TRADE_BUTTON));
    }
    assert.deepEqual(await page.eval('__hh.getState().cargo'), {}, `${name}: Max sells everything`);
  }
  // Rice for the quest and for a contract: both lines where they fit, else the line of the quest. Turning the screen decides again.
  const both = errand({ cargo: { sticky_rice: { qty: 12, cost: 12 } }, contracts: [{ ...promise(2, 'agar_bay'), goodId: 'sticky_rice' }] }), quest = 'Your task needs 6 at Salt Dune', contract = 'A contract needs 2 at Agar Bay';
  await put(both, 'sticky_rice');
  assert.deepEqual(await seen(), [4, [quest, contract], [false, false]]);
  const frame = async (width, height) => { await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(300); return (await seen())[1]; };
  assert.deepEqual(await frame(740, 312), [quest]);
  assert.deepEqual(await frame(1280, 720), [quest, contract]);
  assert.deepEqual(page.problems, []);
});

test('screen: tutorial step 2 keeps its ring on Fish Sauce, the buy and sell motion starts from the traded row', { skip: browser ? false : 'no Chrome' }, async t => {
  const site = await serve(), page = await browser.page({ width: 360, height: 640, before: `(() => { window.moving = []; const { animate } = Element.prototype;
    Element.prototype.animate = function (...args) { const good = this.closest('.good'); if (good) moving.push(good.dataset.good); return animate.apply(this, args); }; })()` });
  t.after(async () => { await page.close(); await site.close(); });
  await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_market`);
  await page.until('window.__hh && __hh.ready.then(() => true)');
  await sleep(500);
  const row = id => one(`.good[data-good="${id}"]`), anchor = () => page.eval(`[...document.querySelectorAll('[data-tut="market-row"]')].map(e => e.dataset.good).join()`);
  const ringed = target => page.eval(`(() => { const r = document.querySelector('.coach-ring').getBoundingClientRect(), e = ${target}.getBoundingClientRect(); return r.width > 0 && Math.abs(r.x + 6 - e.x) < 2 && Math.abs(r.y + 6 - e.y) < 2 && Math.abs(r.width - 12 - e.width) < 2; })()`);
  const tap = async target => { assert.ok(await page.click(target)); await sleep(450); }, chosen = () => page.eval(`${one('')}.dataset.good`);
  assert.ok(await ringed(TRADE_BUTTON), 'Fish Sauce is chosen on opening');
  await tap(row('sea_salt'));
  assert.deepEqual([await chosen(), await anchor(), await ringed(row('fish_sauce'))], ['sea_salt', 'fish_sauce', true], 'Kiln Salt chosen');
  await tap(row('fish_sauce'));
  assert.deepEqual([await chosen(), await anchor(), await ringed(TRADE_BUTTON)], ['fish_sauce', 'fish_sauce', true], 'Fish Sauce chosen');
  await tap(row('sea_salt'));
  await page.eval('void (moving.length = 0)');
  await tap(TRADE_BUTTON);
  assert.deepEqual([await page.eval('__hh.getState().cargo.sea_salt.qty'), await anchor(), await page.eval('[...new Set(moving)]')], [1, 'sea_salt', ['sea_salt']], 'bought in step 2');
  await tap(one('[data-value="sell"]'));
  await page.eval('void (moving.length = 0)');
  await tap(TRADE_BUTTON);
  assert.deepEqual([await page.eval('__hh.getState().cargo'), await page.eval('[...new Set(moving)]')], [{}, ['sea_salt']], 'sold again, which goes back to step 2');
  await sleep(500);
  assert.deepEqual([await chosen(), await anchor(), await ringed(row('fish_sauce'))], ['sea_salt', 'fish_sauce', true], 'step 2 again');
  await page.eval(`__hh.dispatch({ type: 'tutorial.off' })`);
  for (const id of ['sea_salt', 'sedge_mats', 'fish_sauce']) { await tap(row(id)); assert.equal(await anchor(), id, 'after the tutorial the anchor follows the choice'); }
  assert.deepEqual(page.problems, []);
});

test('screen: Buy says what a quest or a contract still needs, without a scrolling tray', { skip: browser ? false : 'no Chrome' }, async t => {
  const site = await serve(), page = await browser.page({ width: 318, height: 478 });
  t.after(async () => { await page.close(); await site.close(); });
  await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_market`);
  await page.until('window.__hh && __hh.ready.then(() => true)');
  const look = async state => {
    await page.eval(`(() => { __hh.goTo('screen_title'); __hh.setState(${JSON.stringify(state)}); __hh.goTo('screen_market', { goodId: 'sticky_rice' }); })()`);
    await sleep(450);
    if (await page.eval(`${one('')}.dataset.side`) !== 'buy') { await page.eval(`${one('[data-value="buy"]')}.click()`); await sleep(450); }
    return page.eval(`(() => { const root = ${one('')}, body = ${one('.tray-body')}, shown = q => [...root.querySelectorAll(q)].filter(e => e.getClientRects().length);
      return { good: root.dataset.good, qty: Number(${one('[role="spinbutton"]')}.innerText), lines: shown('.tray-need').map(e => e.innerText), warn: shown('.tray-need.is-warn').length, best: shown('.tray-result').length, over: Math.max(root.scrollHeight - root.clientHeight, body.scrollHeight - body.clientHeight), height: ${one('.tray')}.offsetHeight }; })()`);
  };
  const ledger = { lotus_float: { sticky_rice: { buy: 0, sell: 99, day: 9 } } }, contracts = [{ ...promise(5, 'agar_bay'), goodId: 'sticky_rice' }], hint = 'A contract needs 5 at Agar Bay';
  const at = (qty, more) => campaign({ portId: 'blue_kiln', day: 9, tutorialOff: true, ledger, cargo: qty ? { sticky_rice: { qty, cost: qty * 9 } } : {}, ...more });
  const plain = await look(at(2));
  assert.deepEqual([plain.good, plain.lines, plain.best], ['sticky_rice', [], 1], 'the best known price without a need');
  for (const qty of [0, 2, 4]) {
    const { height, ...rest } = await look(at(qty, { contracts }));
    assert.deepEqual(rest, { good: 'sticky_rice', qty: 5 - qty, lines: [hint], warn: 0, best: 0, over: 0 }, `${qty} of 5`);
    assert.ok(height <= plain.height, `tray ${height} against ${plain.height}`);
  }
  const done = await look(at(5, { contracts }));
  assert.deepEqual([done.lines, done.best], [[], 1], '5 of 5');
  // A quest and a contract for the same good: the quest line always, the contract line where it fits.
  // Both stay until the hold has enough for both: 6 + 5.
  const quest = 'Your task needs 6 at Salt Dune', load = qty => (qty ? { sticky_rice: { qty, cost: qty * 9 } } : {});
  for (const qty of [0, 5, 6, 10, 11]) {
    const { lines, warn, best, over } = await look(errand({ ledger, contracts, cargo: load(qty) }));
    assert.deepEqual([lines, warn, best, over], qty < 11 ? [[quest, hint], 0, 0, 0] : [[], 0, 1, 0], `${qty} of 11`);
  }
  assert.deepEqual([(await look(errand({ ledger, cargo: load(5) }))).lines, (await look(errand({ ledger, cargo: load(6) }))).lines], [[quest], []], 'the quest alone');
  assert.deepEqual(page.problems, []);
});

test('screen: two contracts for one good, and a second press before promised goods are sold', { skip: browser ? false : 'no Chrome' }, async t => {
  const site = await serve(), page = await browser.page({ width: 360, height: 640 });
  t.after(async () => { await page.close(); await site.close(); });
  await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_market`);
  await page.until('window.__hh && __hh.ready.then(() => true)');
  const put = async (qty, more, side) => {
    const state = campaign({ open: true, portId: 'salt_dune', day: 15, coins: 811, tutorialOff: true, cargo: qty ? { pearls: { qty, cost: 10 * qty } } : {}, ...more });
    await page.eval(`(() => { __hh.goTo('screen_title'); __hh.setState(${JSON.stringify(state)}); __hh.goTo('screen_market', { goodId: 'pearls' }); })()`);
    await sleep(450);
    if (await page.eval(`${one('')}.dataset.side`) !== side) { await page.eval(`${one(`[data-value="${side}"]`)}.click()`); await sleep(450); }
  };
  const lines = () => page.eval(`[...${one('')}.querySelectorAll('.tray-need')].filter(e => e.getClientRects().length).map(e => e.innerText)`), label = () => page.eval(`${TRADE_BUTTON}.querySelector('.btn-label').innerText`), own = () => page.eval('__hh.getState().cargo.pearls?.qty ?? 0');
  const contracts = [promise(3, 'lotus_float', 1), { ...promise(1, 'lantern_wharf'), due: 30 }], wharf = 'A contract needs 1 at Lantern Wharf', lotus = 'A contract needs 3 at Lotus Float';
  for (const [qty, want] of [[0, [wharf]], [1, [lotus]], [3, [lotus]], [4, []]]) { await put(qty, { contracts }, 'buy'); assert.deepEqual(await lines(), want, `${qty} of 1 + 3`); }
  await put(1, { contracts }, 'buy');
  assert.match(await label(), /^Buy 3 /);
  await put(2, { contracts: [{ ...contracts[0], due: 15 }] }, 'sell');
  assert.deepEqual([await lines(), (await label()).slice(0, 7)], [[], 'Sell 2 '], 'too late for the contract');

  // 4 pearls, 1 of them promised: "Sell 3" needs one press, the last one two. The button keeps its place.
  await put(4, { contracts: [contracts[1]] }, 'sell');
  assert.match(await label(), /^Sell 3 /);
  assert.ok(await page.click(TRADE_BUTTON));
  assert.equal(await own(), 1);
  await sleep(450);
  const box = () => page.eval(`(r => [r.y, r.height])(${TRADE_BUTTON}.getBoundingClientRect())`), before = await box();
  assert.ok(await page.click(TRADE_BUTTON));
  assert.deepEqual([await own(), await label(), await box()], [1, 'Press again', before]);
  await sleep(450);
  const spoken = await page.eval(`[[...document.querySelectorAll('[role="status"]')].map(e => e.textContent).join(' '), document.getElementById(${TRADE_BUTTON}.getAttribute('aria-describedby')).textContent]`);
  assert.ok(spoken.every(text => text.includes(wharf)), `a screen reader hears why: ${spoken}`);
  assert.ok(await page.click(TRADE_BUTTON));
  assert.equal(await own(), 0, 'the second press sells');
  assert.deepEqual(page.problems, []);
});

test('screen: Sell names the contract that comes up short; needed goods carry a mark that costs no room', { skip: browser ? false : 'no Chrome' }, async t => {
  const site = await serve(), page = await browser.page({ width: 1280, height: 720 });
  t.after(async () => { await page.close(); await site.close(); });
  await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_market`);
  await page.until('window.__hh && __hh.ready.then(() => true)');
  const put = async (state, goodId) => { await page.eval(`(() => { __hh.goTo('screen_title'); __hh.setState(${JSON.stringify(state)}); __hh.goTo('screen_market', { goodId: '${goodId}' }); })()`); await sleep(450); };
  const lines = () => page.eval(`[...${one('')}.querySelectorAll('.tray-need')].filter(e => e.getClientRects().length).map(e => [e.innerText, e.classList.contains('is-warn')])`), press = async action => { await page.eval(`${one(`[data-action="${action}"]`)}.click()`); await sleep(80); };
  const lotus = more => campaign({ open: true, portId: 'lotus_float', day: 12, coins: 66, tutorialOff: true, cargo: { pearls: { qty: 6, cost: 624 } }, contracts: [{ ...promise(1, 'lotus_float'), due: 13 }, { ...promise(1, 'lantern_wharf', 1), due: 30 }], ...more });
  await put(lotus(), 'pearls');
  assert.deepEqual(await lines(), [['A contract needs 1 at Lotus Float', false]], 'Sell 4 keeps both');
  await press('qty-more');
  assert.deepEqual(await lines(), [['A contract needs 1 at Lantern Wharf', true]], 'Sell 5 leaves one, for the contract due first');
  await press('qty-max');
  assert.deepEqual(await lines(), [['A contract needs 1 at Lotus Float', true]], 'Sell 6');

  // 13 rice, 6 for the quest and 5 for a contract. Where only one line fits it is the one that warns.
  const rice = errand({ cargo: { sticky_rice: { qty: 13, cost: 13 } }, contracts: [{ ...promise(5, 'agar_bay'), goodId: 'sticky_rice' }] }), quest = 'Your task needs 6 at Salt Dune', contract = 'A contract needs 5 at Agar Bay';
  await put(rice, 'sticky_rice');
  await press('qty-more');
  assert.deepEqual(await lines(), [[quest, false], [contract, true]]);
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 740, height: 312, deviceScaleFactor: 1, mobile: false });
  await sleep(300);
  assert.deepEqual(await lines(), [[contract, true]]);
  await press('qty-max');
  assert.deepEqual(await lines(), [[quest, true]]);

  const marks = () => page.eval(`[...${one('')}.querySelectorAll('.good')].filter(e => e.querySelector('.good-need > *')).map(e => [e.dataset.good, /needs/.test(e.getAttribute('aria-label'))])`);
  const rows = () => page.eval(`[...${one('')}.querySelectorAll('.good')].map(e => [e.dataset.good, e.offsetWidth, e.offsetHeight, e.scrollWidth, e.querySelector('.good-name').offsetWidth])`);
  const needy = { contracts: [{ ...promise(2, 'lantern_wharf'), goodId: 'lotus_silk' }] };
  for (const [width, height] of [[318, 478], [360, 640], [740, 312], [740, 360], [1280, 720]]) {
    await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await put(lotus({ cargo: {}, contracts: [] }), 'fish_sauce');
    const plain = await rows();
    assert.deepEqual(await marks(), []);
    await put(lotus({ cargo: {}, ...needy }), 'fish_sauce');
    assert.deepEqual(await marks(), [['lotus_silk', true]], `${width}x${height}`);
    assert.deepEqual(await rows(), plain, `${width}x${height}: the rows keep their size`);
  }
  assert.deepEqual(page.problems, []);
});
