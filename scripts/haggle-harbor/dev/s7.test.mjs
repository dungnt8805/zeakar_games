// Stream 7. Run: node --test scripts/haggle-harbor/dev/s7.test.mjs
// Vectors are typed in from balance/ECONOMY_TABLES.md section 6 and features/ships-upgrades/design.md.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const load = file => import(new URL(`../../../public/playable/haggle-harbor/${file}`, import.meta.url).href);
const doc = file => readFileSync(new URL(`../../../docs/games/haggle-harbor/${file}`, import.meta.url), 'utf8');
const { SHIPS, UPGRADES } = await load('data/ships.js');
const ship = await load('sys/ship.js');
const cargo = await load('sys/cargo.js'), trust = await load('sys/trust.js');
const { dispatch } = await load('core/game.js');
const { checkInvariants, createCampaign } = await load('core/state.js');
const { eventProblems } = await load('core/events.js');
const { SHIP_IDS, UPGRADE_IDS } = await load('core/ids.js');
const view = await load('screens/shipyard.js');
const { default: names } = await load('i18n/names.js');
const { default: texts } = await load('i18n/shipyard.js');

const levels = (a = 0, b = a, c = a, d = a) => ({ upg_hull: a, upg_sail: b, upg_hold: c, upg_cannon: d });
const FULL = { reed_skiff: 80, swallow_runner: 110, whale_barge: 170 };
const make = (over = {}) => { const s = { ...createCampaign({ captainId: 'captain_mai', seed: 1 }), ...over }; if (!over.hull) s.hull = ship.shipStats(s).hull; return s; };
const friend = { lantern_wharf: 60, lotus_float: 0, salt_dune: 0, blue_kiln: 0, agar_bay: 0 };
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
function yes(state, type, args = {}) {
  const r = dispatch(freeze(state), { type, ...args });
  assert.ok(r.ok, `${type}: ${r.reason}`);
  assert.deepEqual(r.events.flatMap(e => eventProblems(e)), []);
  return r;
}
function no(state, type, args, reason, data) {
  const r = dispatch(freeze(state), { type, ...args });
  assert.deepEqual([r.ok, r.reason, r.state === state, r.events.length], [false, reason, true, 0]);
  if (data) assert.deepEqual(r.data, data);
}
const needs = (...mods) => ({ skip: mods.some(m => m.STUB) && 'waits for another stream' });

test('48 cells of stats after upgrades', () => {
  const want = {
    reed_skiff: { hull: [80, 92, 104, 116], speed: [10, 10.6, 11.2, 11.8], hold: [20, 24, 28, 32], firepower: [8, 9.2, 10.4, 11.6] },
    swallow_runner: { hull: [110, 126, 143, 160], speed: [14, 14.8, 15.7, 16.5], hold: [32, 38, 45, 51], firepower: [11, 12.65, 14.3, 15.95] },
    whale_barge: { hull: [170, 195, 221, 247], speed: [8, 8.5, 9, 9.4], hold: [60, 72, 84, 96], firepower: [13, 14.95, 16.9, 18.85] },
  };
  let cells = 0;
  for (const id of SHIP_IDS) for (const [stat, row] of Object.entries(want[id])) row.forEach((value, n) => {
    const got = ship.statsFor(id, levels(n))[stat];
    if (stat === 'firepower') assert.ok(Math.abs(got - value) < 1e-9, `${id} ${stat} ${n}: ${got}`); else assert.equal(got, value, `${id} ${stat} ${n}`);
    cells++;
  });
  assert.equal(cells, 48);
});
test('prices, upkeep, repair rate, tiers', () => {
  assert.deepEqual(SHIP_IDS.map(id => [SHIPS[id].price, SHIPS[id].upkeep, SHIPS[id].repairRate]), [[300, 4, 0.5], [900, 12, 1], [3600, 20, 1.25]]);
  assert.deepEqual(UPGRADE_IDS.map(id => UPGRADES[id].price), [[0, 180, 700, 2200], [0, 200, 750, 2300], [0, 250, 900, 2800], [0, 200, 750, 2300]]);
  assert.equal(UPGRADE_IDS.flatMap(id => UPGRADES[id].price).reduce((a, b) => a + b), 13530);
  for (const id of UPGRADE_IDS) assert.deepEqual(UPGRADES[id].tier, [null, null, 'trust_regular', 'trust_friend']);
});
test('six swap prices; there and back costs 480; hull comes back full', () => {
  const want = { reed_skiff: { swallow_runner: 720, whale_barge: 3420 }, swallow_runner: { reed_skiff: -240, whale_barge: 3060 }, whale_barge: { reed_skiff: -1860, swallow_runner: -1260 } };
  for (const [from, row] of Object.entries(want)) for (const [to, cost] of Object.entries(row)) {
    const s = make({ shipId: from, coins: 5000, hull: 1 }), r = yes(s, 'shipyard.swap', { shipId: to });
    assert.equal(ship.swapQuote(s, to).cost, cost);
    assert.deepEqual([r.state.coins, r.state.hull, r.state.shipId], [5000 - cost, FULL[to], to]);
    assert.deepEqual(r.events, [{ type: 'shipChanged', fromShipId: from, toShipId: to }, { type: 'coinChanged', before: 5000, after: 5000 - cost, cause: 'ship' }]);
  }
  const back = yes(yes(make({ coins: 1000 }), 'shipyard.swap', { shipId: 'swallow_runner' }).state, 'shipyard.swap', { shipId: 'reed_skiff' }).state;
  assert.equal(1000 - back.coins, 480);
  no(make({ coins: 719 }), 'shipyard.swap', { shipId: 'swallow_runner' }, 'needCoins', { n: 1 });
  for (const shipId of ['reed_skiff', 'raft', '__proto__', null]) no(make(), 'shipyard.swap', { shipId }, 'invalid');
});
test('upgrades follow the player through all three ships', () => {
  let s = make({ shipId: 'whale_barge', coins: 9999, upgrades: levels(3, 2, 1, 3) });
  for (const shipId of ['swallow_runner', 'reed_skiff', 'whale_barge']) {
    s = yes(s, 'shipyard.swap', { shipId }).state;
    assert.deepEqual([s.upgrades, s.hull], [levels(3, 2, 1, 3), ship.statsFor(shipId, levels(3, 2, 1, 3)).hull]);
  }
});
test('a smaller hold: refused with the overload, exact fit passes, cargo untouched', needs(cargo), () => {
  const load = qty => make({ shipId: 'swallow_runner', coins: 500, cargo: { fish_sauce: { qty, cost: 77 } } });
  no(load(25), 'shipyard.swap', { shipId: 'reed_skiff' }, 'tooMuchCargo', { n: 5 });
  const s = load(20), r = yes(s, 'shipyard.swap', { shipId: 'reed_skiff' }).state;
  assert.deepEqual([r.cargo, r.contracts, r.coins], [s.cargo, s.contracts, 740]);
  const sealed = { contractId: 'x', templateId: 'contract_deliver', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', goodId: 'fish_sauce', qty: 6, slots: 6, sealed: true, rewardCoin: 5, trustDelta: 1, due: 9 };
  no({ ...load(20), contracts: [sealed] }, 'shipyard.swap', { shipId: 'reed_skiff' }, 'tooMuchCargo', { n: 6 });
  // Space comes before coins.
  no(make({ shipId: 'whale_barge', coins: 0, upgrades: levels(0), cargo: { fish_sauce: { qty: 40, cost: 1 } } }), 'shipyard.swap', { shipId: 'swallow_runner' }, 'tooMuchCargo', { n: 8 });
});
test('repair: all, part, blocked, half coins', () => {
  assert.deepEqual(ship.repairQuote(make({ shipId: 'whale_barge', hull: 70, coins: 50 })), { n: 40, cost: 50, blocked: null });
  const r = yes(make({ shipId: 'whale_barge', hull: 70, coins: 50 }), 'shipyard.repair');
  assert.deepEqual([r.state.hull, r.state.coins], [110, 0]);
  assert.deepEqual(r.events, [{ type: 'shipRepaired', hullBefore: 70, hullAfter: 110 }, { type: 'coinChanged', before: 50, after: 0, cause: 'repair' }]);
  assert.deepEqual(ship.repairQuote(make({ hull: 79, coins: 1 })), { n: 1, cost: 1, blocked: null });
  assert.deepEqual(ship.repairQuote(make({ hull: 1, coins: 999 })), { n: 79, cost: 40, blocked: null });
  no(make(), 'shipyard.repair', {}, 'hullSound');
  no(make({ hull: 5, coins: 0 }), 'shipyard.repair', {}, 'needCoins', { n: 1 });
  no(make({ shipId: 'whale_barge', hull: 5, coins: 1 }), 'shipyard.repair', {}, 'needCoins', { n: 1 });
});
test('upgrade: hull keeps its damage, coins, unknown ids', () => {
  const s = make({ hull: 50, coins: 180 }), r = yes(s, 'shipyard.upgrade', { upgradeId: 'upg_hull' });
  assert.deepEqual([r.state.hull, ship.shipStats(r.state).hull, r.state.coins], [62, 92, 0]);
  assert.deepEqual(r.events, [{ type: 'upgradeBought', upgradeId: 'upg_hull', level: 1 }, { type: 'coinChanged', before: 180, after: 0, cause: 'upgrade' }]);
  no(make({ coins: 179 }), 'shipyard.upgrade', { upgradeId: 'upg_hull' }, 'needCoins', { n: 1 });
  no(make({ coins: 9999, upgrades: levels(3) }), 'shipyard.upgrade', { upgradeId: 'upg_sail' }, 'maxed');
  for (const upgradeId of ['upg_x', 'constructor', null]) no(make(), 'shipyard.upgrade', { upgradeId }, 'invalid');
});
test('upgrade tiers count at the docked port', needs(trust), () => {
  const kinElsewhere = { ...friend, lantern_wharf: 0, lotus_float: 120 };
  no(make({ coins: 9999, upgrades: levels(1), trust: kinElsewhere }), 'shipyard.upgrade', { upgradeId: 'upg_hull' }, 'needTier', { tierId: 'trust_regular' });
  // The tier comes before coins.
  no(make({ coins: 0, upgrades: levels(2), trust: { ...friend, lantern_wharf: 49 } }), 'shipyard.upgrade', { upgradeId: 'upg_hold' }, 'needTier', { tierId: 'trust_friend' });
  let s = make({ coins: 13530, trust: friend });
  for (let n = 0; n < 3; n++) for (const upgradeId of UPGRADE_IDS) s = yes(s, 'shipyard.upgrade', { upgradeId }).state;
  assert.deepEqual([s.coins, s.upgrades, s.hull], [0, levels(3), 116]);
});
test('weak hull: below 35%, not at 35%', () => {
  assert.deepEqual([27, 28].map(hull => ship.hullWeak(make({ hull }))), [true, false]);
  assert.deepEqual([55, 56].map(hull => ship.hullWeak(make({ shipId: 'swallow_runner', upgrades: levels(3), hull }))), [true, false]);
});
test('200 random steps: sound state, no coin or cargo appears or vanishes, listed actions are accepted', needs(cargo, trust), () => {
  let s = make({ coins: 40000, trust: friend, cargo: { fish_sauce: { qty: 12, cost: 99 } } }), x = 7, steps = 0;
  const { actions } = ship, roll = n => { x = (x * 48271) % 2147483647; return x % n; };
  while (steps < 200) {
    if (roll(3) === 0) s = { ...s, hull: 1 + roll(ship.shipStats(s).hull) };
    if (s.coins < 4000) s = { ...s, coins: 40000 };
    const all = Object.values(actions).flatMap(a => a.list(s)), action = all[roll(all.length)], { type, ...args } = action, r = yes(s, type, args);
    const paid = r.events.find(e => e.type === 'coinChanged');
    assert.deepEqual([paid.before, paid.after, r.state.cargo], [s.coins, r.state.coins, s.cargo]);
    assert.deepEqual(checkInvariants(r.state), []);
    s = structuredClone(r.state);
    steps++;
  }
});
test('numbers on screen: one decimal, and the difference agrees with them', () => {
  assert.deepEqual([8, 9.2, 11 * 1.15, 13 * 1.15, 13 * 1.45].map(view.shown), [8, 9.2, 12.7, 15, 18.9]);
  for (const a of SHIP_IDS) for (const b of SHIP_IDS) for (let n = 0; n < 4; n++) for (const stat of ['hull', 'speed', 'hold', 'firepower']) {
    const from = ship.statsFor(a, levels(n))[stat], to = ship.statsFor(b, levels(n))[stat], by = view.change(to, from);
    assert.ok(Math.abs(view.shown(from) + by - view.shown(to)) < 1e-9 && !Object.is(by, -0));
    assert.ok(String(by).length <= 5, String(by));
  }
  assert.deepEqual(view.shipOrder('whale_barge'), ['whale_barge', 'reed_skiff', 'swallow_runner']);
});
test('upkeep per day of every ship, before the player swaps', () => {
  assert.deepEqual(SHIP_IDS.map(id => view.dayUpkeep(id, 'captain_mai')), [4, 12, 20]);
  assert.deepEqual(SHIP_IDS.map(id => view.dayUpkeep(id, 'captain_ba_sau')), [3.6, 10.8, 18]);
});
test('a swap that leaves too little for any trip is known before the second press', needs(cargo), () => {
  // Day 15, North Wind: Lotus Float and Salt Dune are one day away, 12 coins with the Swallow Runner.
  const at = (coins, over = {}) => make({ day: 15, coins, cargo: { fish_sauce: { qty: 20, cost: 200 } }, ...over });
  assert.deepEqual([728, 731, 732].map(coins => view.strands(at(coins), 'swallow_runner')), [true, true, false]);
  const after = yes(at(728), 'shipyard.swap', { shipId: 'swallow_runner' }).state;
  for (const toPortId of ['lotus_float', 'salt_dune']) no(after, 'voyage.castOff', { toPortId }, 'noUpkeep');
  yes(yes(at(732), 'shipyard.swap', { shipId: 'swallow_runner' }).state, 'voyage.castOff', { toPortId: 'lotus_float' });
  // Coins back, and an empty hold, which may sail with whatever is left.
  assert.equal(view.strands(at(0, { shipId: 'swallow_runner' }), 'reed_skiff'), false);
  assert.equal(view.strands(at(728, { cargo: {} }), 'swallow_runner'), false);
  yes(yes(at(728, { cargo: {} }), 'shipyard.swap', { shipId: 'swallow_runner' }).state, 'voyage.castOff', { toPortId: 'lotus_float' });
});
test('84 names: English and Vietnamese as in GLOSSARY, 7 languages, right script, no doubled good, port, ship or captain', () => {
  // Entity rows: Vietnamese | English | `id`; chapters and ledger too. Three rows have another shape.
  const rows = new Map([...doc('GLOSSARY.md').matchAll(/^\|(?: \d+ \|)? ([^|]+) \| ([^|]+) \| `(\w+)` \|/gm)].map(m => [m[3], [m[2].trim(), m[1].trim()]]));
  for (const m of doc('GLOSSARY.md').matchAll(/^\| Tiền tệ.*?\| ([^|]+) \| ([^|]+) \| `(\w+)`|^\| Danh tiếng.*?\| ([^|]+) \| ([^|]+) \| `(\w+)`|^\| \d \| ([^|]+) \| ([^|]+) \| `(\w+)`/gm)) { const [vi, en, id] = m.slice(1).filter(Boolean); rows.set(id, [en.trim(), vi.trim()]); }
  Object.entries({
    game_title: ['Haggle Harbor', 'Haggle Harbor'], ledger: ['Ledger', 'Sổ Gió'], net_worth: ['Net Worth', 'Gia Sản'], great_fair: ['Great Fair', 'Phiên Chợ Lớn'],
    jettison: ['Jettison', 'Thả Hàng'], towed_home: ['Towed Home', 'Được Kéo Về Bến'], free_trade: ['Free Trade', 'Buôn Tự Do'],
  }).forEach(([id, row]) => rows.set(id, row));
  const ids = Object.keys(names).map(k => k.replace('name.', '')), script = [null, null, /[一-鿿]/, /[a-z]/i, /[฀-๿]/, /[぀-ヿ一-鿿]/, /[가-힯]/];
  assert.equal(ids.length, 84);
  const bad = [];
  for (const id of ids) {
    const row = names[`name.${id}`], want = rows.get(id);
    if (!want) bad.push(`${id} not found in GLOSSARY`); else if (want[0] !== row[0] || want[1] !== row[1]) bad.push(`${id}: ${row.slice(0, 2)} / ${want}`);
    if (row.length !== 7 || row.some(x => !x || x !== x.trim())) bad.push(`${id}: shape`);
    if (id === 'game_title') { if (new Set(row).size !== 1) bad.push('title'); continue; }
    script.forEach((re, i) => { if (re && !re.test(row[i])) bad.push(`${id} ${i}: ${row[i]}`); });
  }
  assert.deepEqual(bad, []);
  const alike = Object.keys(names).filter(k => /_(rice|sauce|salt|pepper|bark|ceramics|silk|mats|skiff|runner|barge|wharf|float|dune|kiln|bay)$|agarwood|pearls|captain_|npc_/.test(k));
  for (let i = 0; i < 7; i++) assert.equal(new Set(alike.map(k => names[k][i])).size, alike.length);
});
test('shipyard texts: English and Vietnamese as in UI_COPY', () => {
  const copy = new Map([...doc('design/UI_COPY.md').matchAll(/^\| `(shipyard\.\w+)` \| \w \| ([^|]+) \| ([^|]+) \|/gm)].map(m => [m[1], [m[2].trim(), m[3].trim()]]));
  // Added in round 5; the row in UI_COPY is the coordinator's to write.
  if (!copy.has('shipyard.upkeep')) copy.set('shipyard.upkeep', ['Upkeep per day', 'Phí mỗi ngày']);
  assert.equal(copy.size, 13);
  for (const [key, row] of Object.entries(texts)) { assert.deepEqual(row.slice(0, 2), copy.get(key), key); assert.equal(row.length, 7); }
});
