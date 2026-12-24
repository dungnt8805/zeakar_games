// Stream 3: greedy trade bot of trading-market section 6. Prints the bands for M2 of ECONOMY_TABLES section 12.
// Run: node scripts/haggle-harbor/dev/s3-trade-bot.mjs [seeds, default 50]
import { dispatch } from '../../../public/playable/haggle-harbor/core/game.js';
import { GOOD_IDS, PORT_IDS, QUEST_IDS, ROUTE_IDS, UPGRADE_IDS } from '../../../public/playable/haggle-harbor/core/ids.js';
import { mulberry32 } from '../../../public/playable/haggle-harbor/core/rng.js';
import { ceilE, floorE } from '../../../public/playable/haggle-harbor/core/round.js';
import { checkInvariants, createCampaign } from '../../../public/playable/haggle-harbor/core/state.js';
import { GOODS } from '../../../public/playable/haggle-harbor/data/goods.js';
import { SHIPS } from '../../../public/playable/haggle-harbor/data/ships.js';
import { TIERS } from '../../../public/playable/haggle-harbor/data/trust.js';
import { phaseOf } from '../../../public/playable/haggle-harbor/sys/calendar.js';
import { holdFree, holdUsed, owned } from '../../../public/playable/haggle-harbor/sys/cargo.js';
import { isSold, maxBuy, quoteBuy, quoteSell, unitPrices } from '../../../public/playable/haggle-harbor/sys/market.js';
import { neighbors, travelDays, tripQuote, voyageReserve } from '../../../public/playable/haggle-harbor/sys/routes.js';
import { shipStats } from '../../../public/playable/haggle-harbor/sys/ship.js';

const SEEDS = Number(process.argv[2] ?? 50), LOOK_AHEAD = 0.8, began = performance.now();
let failed = 0;
function row(name, value, band, ok) { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(58)} ${String(value).padStart(10)}   ${band}`); }

/** All five ports open, no quests, no contracts. */
function campaign({ seed = 1, shipId = 'reed_skiff', level = 0, trust = 0, coins = 300, portId = 'lantern_wharf' } = {}) {
  const s = createCampaign({ captainId: 'captain_khoi', seed });
  for (const id of QUEST_IDS) s.quests[id] = { state: 'done', steps: { s1: 99, s2: 99 } };
  for (const id of UPGRADE_IDS) s.upgrades[id] = level;
  for (const id of PORT_IDS) s.trust[id] = trust;
  Object.assign(s, { shipId, coins, portId, ending: 'fight', tutorialOff: true });
  s.hull = shipStats(s).hull;
  return s;
}
/** @throws when the rules refuse */
function act(s, action) { const r = dispatch(s, action); if (!r.ok) throw new Error(`${JSON.stringify(action)} refused: ${r.reason} ${JSON.stringify(r.data)}`); return r.state; }

const live = { buy: (s, portId, id, day) => unitPrices(s, portId, id, 'buy', day), sell: (s, portId, id, day) => unitPrices(s, portId, id, 'sell', day) };
/** Cargo for one trip, unit by unit, best gain per share of hold or purse first. @returns {{qty: Record<string, number>, spent: number, earned: number}} */
function load(s, to, day, prices, keep) {
  const room = shipStats(s).hold, budget = s.coins - keep;
  let free = holdFree(s), spent = 0, earned = 0;
  const qty = {}, items = GOOD_IDS.filter(id => isSold(s, s.portId, id)).map(id => {
    const ask = prices.buy(s, s.portId, id, s.day), bid = prices.sell(s, to, id, day);
    return { id, ask, bid, pay: ask().price, get: bid().price, bulk: GOODS[id].bulk };
  });
  for (;;) {
    let best = null, top = 0;
    for (const x of items) {
      if (x.bulk > free || spent + x.pay > budget) continue;
      const score = (x.get - x.pay) / Math.max(x.bulk / room, x.pay / s.coins);
      if (score > top) { top = score; best = x; }
    }
    if (!best) return { qty, spent, earned };
    qty[best.id] = (qty[best.id] ?? 0) + 1;
    free -= best.bulk; spent += best.pay; earned += best.get;
    best.pay = best.ask().price; best.get = best.bid().price;
  }
}
/** Best next port by profit - fee + 0.8 x the same for the trip after it. */
function choose(s, depth) {
  let best = null;
  for (const to of neighbors(s, s.portId)) {
    const { days, upkeep } = tripQuote(s, to), plan = load(s, to, s.day + days, live, voyageReserve(s)), gain = plan.earned - plan.spent - upkeep;
    let score = gain;
    if (depth) {
      const pressure = { ...s.pressure, [to]: { ...s.pressure[to] } };
      for (const [id, n] of Object.entries(plan.qty)) {
        const next = live.sell(s, to, id, s.day + days);
        let p = 0;
        for (let i = 0; i < n; i++) p = next().x;
        pressure[to][id] = { p, day: s.day + days };
      }
      const there = { ...s, day: s.day + days, portId: to, coins: Math.max(0, s.coins + gain), cargo: {}, pressure };
      score += LOOK_AHEAD * choose(there, depth - 1).score;
    }
    if (!best || score > best.score) best = { to, score, plan };
  }
  return best;
}
const sellAll = s => Object.keys(s.cargo).reduce((now, goodId) => act(now, { type: 'market.sell', goodId, qty: now.cargo[goodId].qty }), s);
/** One trip through the real rules. The bot does not fight: every trip is made as if the last one had met a ship. */
function sail(s, to) {
  const out = act({ ...s, encounterImmune: true }, { type: 'voyage.castOff', toPortId: to });
  if (out.voyage.encounter) throw new Error('met a ship while immune');
  return act(out, { type: 'voyage.arrive' });
}
/** @returns {{state: object, coins: number[]}} coins after everything is sold, before trip 1 and after each trip */
function campaignRun(s, trips, watch) {
  const coins = [s.coins];
  for (let i = 0; i < trips; i++) {
    const { to, plan } = choose(s, 1);
    for (const [goodId, qty] of Object.entries(plan.qty)) s = act(s, { type: 'market.buy', goodId, qty, credit: false });
    watch?.(s);
    s = sellAll(sail(s, to));
    watch?.(s);
    coins.push(s.coins);
  }
  return { state: s, coins };
}

console.log('Dải cho test tự động ở M2, ECONOMY_TABLES section 12\n');
{
  let broken = 0, stuck = 0, richest = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { coins } = campaignRun(campaign({ seed }), 200, s => {
      const stats = shipStats(s);
      if (!Number.isSafeInteger(s.coins) || s.coins < 0 || holdUsed(s) > stats.hold || holdUsed(s) < 0) broken++;
      if (!neighbors(s, s.portId).some(to => !tripQuote(s, to).blocked)) stuck++;
    });
    richest = Math.max(richest, ...coins);
  }
  row(`200 trips x ${SEEDS} seeds: bad coins or hold`, broken, '0', broken === 0);
  row(`200 trips x ${SEEDS} seeds: no port to sail to`, stuck, `0 (most coins ${richest})`, stuck === 0);
}
for (const [shipId, level, trust, coins, lo, hi, ref] of [['whale_barge', 2, 50, 4000, 550, 950, 771], ['swallow_runner', 1, 20, 1200, 300, 560, 432]]) {
  let sum = 0, bad = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = campaignRun(campaign({ seed, shipId, level, trust, coins }), 30);
    sum += (r.coins[30] - r.coins[14]) / 16;
    bad += checkInvariants(r.state).length;
  }
  const mean = Math.round(sum / SEEDS);
  row(`${shipId}: coins per trip, trips 15-30`, mean, `${lo}-${hi} (reference ${ref})`, mean >= lo && mean <= hi && !bad);
}

/** Prices without noise and fairs, as in the table of repeated trips. Same order of operations as sys/market.js. */
const quiet = (() => {
  const units = side => (s, portId, id, day) => {
    const cell = s.pressure[portId]?.[id], { spread } = TIERS.trust_stranger, step = 1 / GOODS[id].depth;
    let x = cell?.p ?? 0;
    for (let d = cell?.day ?? day; d < day; d++) x *= 0.92;
    return () => {
      const before = x;
      x = side === 'buy' ? Math.min(0.5, x + step) : Math.max(-0.5, x - step);
      return { x, price: side === 'buy' ? Math.max(1, ceilE(GOODS[id].base[portId] * (1 + before) * (1 + spread))) : Math.max(1, floorE(GOODS[id].base[portId] * (1 + x) * (1 - spread))) };
    };
  };
  return { buy: units('buy'), sell: units('sell') };
})();
console.log('\nOne route again and again, swallow_runner, 3,000 coins before each trip, no noise, no fairs');
const REFERENCE = [[322, 55], [234, 34], [362, 235], [570, 225], [382, 49], [571, 283], [614, 188]];
ROUTE_IDS.forEach((routeId, i) => {
  const [a, b] = routeId.split('__'), rounds = [];
  let s = campaign({ shipId: 'swallow_runner', portId: a });
  for (let k = 0; k < 6; k++) {
    let gain = 0;
    for (const to of [b, a]) {
      s.coins = 3000;
      const days = travelDays(s.portId, to, phaseOf(s.day), shipStats(s).speed), fee = days * SHIPS[s.shipId].upkeep, plan = load(s, to, s.day + days, quiet, fee);
      for (const [id, n] of Object.entries(plan.qty)) for (const [portId, side, day] of [[s.portId, 'buy', s.day], [to, 'sell', s.day + days]]) {
        const next = quiet[side](s, portId, id, day);
        let p = 0;
        for (let u = 0; u < n; u++) p = next().x;
        (s.pressure[portId] ??= {})[id] = { p, day };
      }
      gain += plan.earned - plan.spent - fee;
      s.day += days;
      s.portId = to;
    }
    rounds.push(gain);
  }
  const ratio = rounds[5] / rounds[0];
  row(`${routeId}: ${rounds.join(' ')}`, ratio.toFixed(2), `<= 0.75 (reference ${REFERENCE[i].join(' .. ')})`, ratio <= 0.75);
});

console.log('\nBuying and selling in the same port');
{
  // Every port, tier, day of the monsoon cycle and good, at random pressure, up to the largest load; also with a jump to the top tier before selling.
  const r = mulberry32(3);
  let best = -Infinity, tried = 0;
  for (let seed = 1; seed <= 12; seed++) for (const portId of PORT_IDS) for (let day = 1; day <= 56; day++) for (const points of [0, 20, 50, 100]) {
    const s = campaign0(seed, portId, day, points);
    for (const id of GOOD_IDS) {
      if (!isSold(s, portId, id)) continue;
      s.pressure = { [portId]: { [id]: { p: r() - 0.5, day } } };
      const { n } = maxBuy(s, id, false);
      if (!n) continue;
      for (const qty of [1, n]) {
        const cost = quoteBuy(s, id, qty).total, last = buyPressure(s, id, qty), top = { ...s, trust: { ...s.trust, [portId]: 120 }, cargo: { [id]: { qty, cost } }, pressure: { [portId]: { [id]: { p: last, day } } } };
        best = Math.max(best, quoteSell(top, id, owned(top, id)).profit);
        tried++;
      }
    }
  }
  row(`best of ${tried} round trips, tier raised before selling`, best, 'below 0', best < 0);
}
function campaign0(seed, portId, day, trust) { return Object.assign(campaign({ seed, portId, trust, coins: 20_000, shipId: 'whale_barge', level: 3 }), { day }); }
function buyPressure(s, id, qty) { const next = unitPrices(s, s.portId, id, 'buy'); let p = 0; for (let i = 0; i < qty; i++) p = next().x; return p; }

console.log(`\n${failed ? `${failed} FAILED` : 'all bands met'}, ${((performance.now() - began) / 1000).toFixed(1)} s`);
process.exitCode = failed ? 1 : 0;
