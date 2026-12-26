// Rules, fairness and balance of the sea battle.   node --test scripts/crowns-cargo/tests/battle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { answer, boardCost, command, createBattle, fighting, refusal, step, summary } from '../../../public/playable/crowns-cargo/sys/battle.js';
import { DRIFT, FOE, SHOTS, TPS, MANNERS, TRAITS } from '../../../public/playable/crowns-cargo/data/battle.js';
import words from '../../../public/playable/crowns-cargo/i18n/battle.en.js';
import { FIGHTS, PLAYERS, habit, play, series, setupOf } from './battle.bots.mjs';

const file = name => readFileSync(new URL(`../../../public/playable/crowns-cargo/${name}`, import.meta.url), 'utf8');
const run = (b, ticks) => { const out = []; for (let i = 0; i < ticks && !b.outcome; i++) out.push(...step(b)); return out; };
const near = (a, b, d, text) => assert.ok(Math.abs(a - b) <= d, `${text}: ${a} is not near ${b}`);

test('the rules are pure and repeat exactly', () => {
  assert.doesNotMatch(file('sys/battle.js').replace(/\/\/.*/g, ''), /Math\.random|document|window|Date|performance/);
  for (const seed of [1, 77, 4e9]) {
    const a = play(setupOf(seed, 'magpie'), PLAYERS.sensible), z = play(setupOf(seed, 'magpie'), PLAYERS.sensible);
    assert.deepEqual(a.log, z.log);
  }
});
test('a battle survives JSON in the middle', () => {
  const b = createBattle(setupOf(5, 'two')); run(b, 210);
  const copy = JSON.parse(JSON.stringify(b)); run(b, 5000); run(copy, 5000);
  assert.deepEqual(summary(b), summary(copy));
});
test('the setup is not changed, and the result has the agreed shape', () => {
  const setup = setupOf(3, 'two'), before = JSON.stringify(setup), r = summary(play(setup, PLAYERS.passive).b);
  assert.equal(JSON.stringify(setup), before);
  assert.deepEqual(Object.keys(r), ['outcome', 'hull', 'sails', 'repairsUsed', 'sunk', 'boarded', 'escaped', 'seconds', 'worst', 'fleet']);
  assert.ok(['ram', 'broadside'].includes(r.worst.kind) && r.worst.share > 0 && r.worst.share <= 1); // whoever only watches is told what hurt him
  assert.ok(r.hull <= 100 && r.hull >= 0 && Number.isInteger(r.seconds));
});
test('half of the guns fire at a time, one after the other', () => {
  for (const [level, side] of [[0, 3], [1, 4], [2, 5]]) {
    const fires = run(createBattle(setupOf(1, 'sloop', level)), 70).filter(e => e.type === 'fire' && e.from === 'player');
    assert.deepEqual(fires.map(e => e.gun), [...Array(side).keys()]);
  }
});
test('every ball that is fired also lands', () => {
  for (let seed = 1; seed < 20; seed++) {
    const { log } = play(setupOf(seed, 'two'), PLAYERS.sensible), end = log.at(-1).tick;
    const fired = log.filter(e => e.type === 'fire' && e.tick < end - 25).length, landed = log.filter(e => e.type === 'land').length;
    assert.ok(landed >= fired, `${landed} of ${fired}`);
  }
});
test('orders are refused when they are not possible', () => {
  const b = createBattle(setupOf(1, 'two'));
  assert.equal(refusal(b, { kind: 'repair' }), 'whole');
  assert.equal(refusal(b, { kind: 'board' }), 'resolve');
  assert.equal(command(b, { kind: 'shot', id: 'toString' }), false);
  assert.equal(command(b, { kind: 'target', id: 'nobody' }), false);
  assert.equal(command(b, { kind: 'dance' }), false);
  assert.equal(command(b, { kind: 'target', id: 'b' }), true);
  assert.equal(b.target, 'b');
});
test('repair is silent, mends and runs out', () => {
  const b = createBattle(setupOf(1, 'sloop')); b.planAt = 1e9; b.player.hull = 40; b.enemies[0].reload = 1e9;
  for (const left of [1, 0]) {
    const hull = b.player.hull; assert.equal(command(b, { kind: 'repair' }), true); assert.equal(refusal(b, { kind: 'board' }), 'busy');
    const events = run(b, 72); assert.ok(events.some(e => e.type === 'repaired')); assert.ok(!events.some(e => e.type === 'fire' && e.from === 'player'));
    near(b.player.hull, hull + 22, 0.01, 'hull'); assert.equal(b.player.repairs - b.player.repairsUsed, left);
  }
  assert.equal(refusal(b, { kind: 'repair' }), 'none');
});
test('boarding needs low resolve and ends the fight of that ship', () => {
  const b = createBattle(setupOf(1, 'brig')); b.enemies[0].resolve = FOE.boardAt;
  assert.equal(command(b, { kind: 'board' }), true); assert.equal(refusal(b, { kind: 'target', id: 'a' }), 'busy');
  run(b, 100); assert.deepEqual(summary(b).boarded, ['a']); assert.equal(b.outcome, 'won');
});
test('retreat takes longer with torn sails, can be taken back, and works', () => {
  const time = sails => { const b = createBattle(setupOf(1, 'sloop')); b.player.hull = 1e5; b.player.sails = sails; command(b, { kind: 'retreat' }); return b.player.order.total; };
  assert.ok(time(20) > time(100) + 60);
  const b = createBattle(setupOf(1, 'sloop')); command(b, { kind: 'retreat' }); run(b, 20); command(b, { kind: 'retreat' }); assert.equal(b.player.order, null);
  command(b, { kind: 'retreat' }); run(b, 300); assert.equal(b.outcome, 'retreated');
});
test('torn sails slow the reload and end ramming and fleeing', () => {
  const pace = sails => { const b = createBattle(setupOf(4, 'sloop')); b.planAt = 1e9; b.player.hull = b.player.hullMax = 1e6; b.player.reload = 1e9; b.enemies[0].sails = sails; b.enemies[0].fleeAt = 1e9; return run(b, 1000).filter(e => e.type === 'volley').length; };
  assert.ok(pace(10) < pace(100) * 0.62);
  for (let seed = 1; seed < 40; seed++) { const b = createBattle(setupOf(seed, 'brig')); b.enemies[0].sails = FOE.crippled; b.enemies[0].hull = 30; b.player.hull = 1e5; for (const e of run(b, 1700)) if (e.type === 'warn') assert.equal(e.plan, 'broadside'); }
});
test('level 3 never flees, and the first battle has no surprises on the plate', () => {
  for (let seed = 1; seed < 60; seed++) {
    const { log } = play(setupOf(seed, 'magpie'), PLAYERS.passive); assert.ok(!log.some(e => e.type === 'warn' && e.plan === 'flee' && e.id === 'magpie'));
    assert.equal(createBattle(setupOf(seed, 'first')).enemies[0].trait, null);
  }
});

test('every warning can be answered, with slow hands and torn sails too', () => {
  // Answers 1.8 s after each warning, does nothing else, and must never be hit by a plan.
  let warned = 0; const slow = habit({ main: () => 'round', orders: false, react: 1.8 });
  for (const fight of Object.keys(FIGHTS)) for (const guns of [0, 1, 2]) for (let seed = 1; seed <= 60; seed++) {
    const setup = setupOf(seed * 31, fight, guns, 2); setup.player.sails = seed % 3 ? 100 : 25;
    const { log } = play(setup, slow);
    log.forEach((e, i) => {
      if (e.type !== 'warn') return; warned++;
      const then = log.slice(i + 1), next = then.find(x => (x.type === 'broken' && x.id === e.id) || (['sunk', 'struck'].includes(x.type) && x.id === e.id) || x.type === 'end' || (x.type === 'volley' && x.heavy) || x.type === 'rammed' || x.type === 'escaped');
      assert.ok(!next || ['broken', 'sunk', 'struck', 'end'].includes(next.type), `${fight} seed ${setup.seed}: ${e.plan} ended with ${next?.type}`);
    });
  }
  assert.ok(warned > 1500, `${warned} warnings`);
});
test('at the start of a warning the answer is possible, and no order is running', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const b = createBattle(setupOf(seed, 'magpie')), think = PLAYERS.sensible();
    while (!b.outcome) { think(b); for (const e of step(b)) if (e.type === 'warn') { assert.equal(b.player.order, null); const a = answer(b); assert.ok(a.possible || a.done); assert.ok(SHOTS[a.shot].answers.includes(e.plan)); } }
  }
});
test('no battle without an end', () => {
  const chaos = () => { let n = 0; return b => { n = (n * 1103515245 + 12345 + b.tick) >>> 0; if (n % 23 === 0) command(b, { kind: ['shot', 'target', 'repair', 'board', 'shot'][n % 5], id: ['round', 'chain', 'grape', 'a', 'b'][(n >>> 8) % 5] }); if (n % 401 === 0) { command(b, { kind: 'retreat' }); command(b, { kind: 'retreat' }); } }; };
  for (const fight of Object.keys(FIGHTS)) for (const g of [0, 2]) for (let seed = 1; seed <= 120; seed++) for (const p of [chaos, PLAYERS.passive, PLAYERS.onlyChain]) assert.ok(play(setupOf(seed, fight, g, g), p).exact <= DRIFT.end);
});

test('balance: the first battle', () => {
  const lazy = series('passive', 'first'), good = series('sensible', 'first');
  assert.equal(lazy.won, 1); assert.ok(lazy.loss > 0.25 && lazy.loss < 0.6, `passive loses ${lazy.loss}`);
  assert.equal(good.won, 1); assert.ok(good.loss < lazy.loss * 0.75, `sensible loses ${good.loss} against ${lazy.loss}`);
});
test('balance: length', () => {
  for (const fight of Object.keys(FIGHTS)) { const r = series('sensible', fight); assert.ok(r.seconds >= 28 && r.seconds <= 62 && r.max < 90, `${fight}: ${r.seconds}, max ${r.max}`); }
});
test('balance: the sensible player is always clearly better than the passive one', () => {
  for (const fight of ['sloop', 'brig', 'two']) for (const g of [0, 1, 2]) for (const h of [0, 1, 2]) { const a = series('sinker', fight, { n: 80, guns: g, hull: h }), z = series('passive', fight, { n: 80, guns: g, hull: h }); assert.ok(a.loss < z.loss * 0.75, `${fight} ${g}${h}: ${a.loss} against ${z.loss}`); }
});
test('balance: the Magpie is a bad bet at first, a fair one with one upgrade, a good one with guns and hull', () => {
  const at = (guns, hull) => series('sensible', 'magpie', { guns, hull, n: 300 }).won;
  const bare = at(0, 0); assert.ok(bare > 0.3 && bare < 0.5, `bare ${bare}`);
  for (const [g, h] of [[1, 0], [0, 1]]) assert.ok(at(g, h) > bare + 0.2 && at(g, h) < 0.95, `one upgrade ${at(g, h)}`);
  for (const [g, h] of [[1, 1], [2, 0], [0, 2]]) assert.ok(at(g, h) >= 0.93, `guns ${g} hull ${h}: ${at(g, h)}`);
});
test('balance: the best plan depends on the enemy', () => {
  const plans = ['round', 'grape', 'roundGrape', 'chainRound', 'chainGrape'], by = (fight, key, options) => Object.fromEntries(plans.map(p => [p, series(p, fight, { n: 100, ...options })[key]])), least = o => Object.keys(o).sort((x, y) => o[x] - o[y])[0];
  const quick = trait => least(by('brig', 'seconds', { trait })); // the quickest way
  assert.match(quick('rotten'), /^round/); assert.equal(quick('raw'), 'grape'); assert.match(quick('stubborn'), /^round/); assert.match(quick('drilled'), /^chainGrape$/);
  const whole = by('brig', 'loss'); assert.match(least(whole), /^chain/); // Chain first saves hull against a brig, and costs time
  assert.ok(series('chainRound', 'brig').seconds > series('roundGrape', 'brig').seconds);
  const magpie = by('magpie', 'won'); assert.ok(magpie.roundGrape > magpie.grape + 0.15 && magpie.roundGrape > magpie.chainGrape + 0.1, JSON.stringify(magpie)); // there is no time for it against the Magpie
  for (const p of ['onlyRound', 'onlyChain', 'onlyGrape']) assert.ok(series(p, 'magpie').won < 0.25, p);
});
test('balance: boarding brings prizes, sinking is safer, Grape alone is not the way', () => {
  for (const fight of ['sloop', 'brig', 'two']) {
    const sink = series('sinker', fight), board = series('roundGrape', fight), grape = series('grape', fight); // against a pair the gain is small
    assert.ok(sink.loss < board.loss * (fight === 'two' ? 1 : 0.86) && board.boarded > sink.boarded + 0.9 && board.seconds < sink.seconds, fight); assert.ok(grape.loss > board.loss, fight);
  }
  assert.ok(series('gentle', 'brig').loss < series('roundGrape', 'brig').loss); // waiting until her crew has lost more heart
});
test('Round silences guns, torn sails make her easier to hit, fear spreads, and the last one gives up sooner', () => {
  const b = createBattle(setupOf(3, 'brig')); b.planAt = 1e9; b.enemies[0].hull *= 0.5; b.enemies[0].resolve = 30; b.player.hull = b.player.hullMax = 1e5; const guns = b.enemies[0].side; const e = run(b, 200).find(x => x.type === 'silenced'); assert.ok(e && b.enemies[0].side < guns && b.enemies[0].side >= 1);
  const hits = sails => { let n = 0; for (let seed = 1; seed < 60; seed++) { const c = createBattle(setupOf(seed, 'brig', 2)); c.enemies[0].sails = sails; c.planAt = 1e9; n += run(c, 90).filter(x => x.type === 'land' && x.from === 'player' && x.hit).length; } return n; }; assert.ok(hits(0) > hits(100) * 1.15);
  const two = createBattle(setupOf(3, 'two')); two.enemies[1].hull = 1; two.target = 'b'; const seen = run(two, 160), fear = seen.find(x => x.type === 'afraid'); assert.ok(fear && fear.id === 'a' && fear.alone); assert.ok(two.enemies[0].resolve <= 72);
  const cost = resolve => { const c = createBattle(setupOf(3, 'brig')); c.enemies[0].resolve = resolve; return boardCost(c.enemies[0]); }; assert.ok(cost(35) > cost(5) + 4);
  const weak = createBattle(setupOf(3, 'brig')); weak.enemies[0].resolve = 35; weak.player.hull = 5; assert.equal(refusal(weak, { kind: 'board' }), 'weak');
});

test('every text key that the screen asks for exists, and none is left over', () => {
  const code = file('screens/battle.js'), used = new Set([...code.matchAll(/'(battle\.[\w.]+)'/g)].map(m => m[1]));
  const add = (stem, list) => list.forEach(x => used.add(stem + x)), plans = ['ram', 'broadside', 'flee', 'swarm', 'mend', 'fire', 'hook'], over = ['sunk', 'struck', 'boarded', 'escaped'];
  add('battle.', ['round', 'chain', 'grape', 'repair', 'board', 'retreat', 'round.does', 'chain.does', 'grape.does']); add('battle.trait.', Object.keys(TRAITS));
  for (const k of ['warn.', 'late.', 'broken.', 'state.', 'learn.']) add(`battle.${k}`, plans); add('battle.state.', over); add('battle.is.', over); add('battle.do.', ['round', 'chain', 'grape', 'repair', 'front']); add('battle.set.', ['round', 'chain', 'grape']); add('battle.aim.', ['round', 'chain', 'grape']); add('battle.missed.', plans); add('battle.cost.', ['ram', 'broadside', 'mend', 'fire', 'hook']);
  add('battle.card.', ['front', 'behind', 'turn', 'repair', 'board', 'stun', 'out', 'douse', 'held']); for (const k of ['', '.does']) { add('battle.manner.', Object.keys(MANNERS).map(x => x + k)); add('battle.trait.', Object.keys(TRAITS).map(x => x + k)); }
  add('battle.busy.', ['mend', 'repair', 'board', 'retreat']); add('battle.no.', ['weak', 'resolve', 'none', 'whole']); add('battle.lost.', ['hull', 'sails', 'resolve']); add('battle.end.', ['won', 'lost', 'retreated']);
  assert.deepEqual([...used].filter(k => !Object.hasOwn(words, k)), []);
  assert.deepEqual(Object.keys(words).filter(k => k.startsWith('battle.') && !used.has(k)), []); // intel.*: battle-asia.test.mjs
});
test('a gun that falls silent names the shot that did it, and the worst blow is one blow, not the sum of a long battle', () => {
  const b = createBattle(setupOf(3, 'brig')); b.planAt = 1e9; b.shot = 'chain'; b.enemies[0].hull = b.enemies[0].hullMax * 0.5; b.enemies[0].resolve = 30; b.player.hull = b.player.hullMax = 1e5;
  const quiet = run(b, 300).filter(x => x.type === 'silenced'); assert.ok(quiet.length && quiet.every(x => x.shot === 'chain')); // the page praises Round only for what Round did
  for (let seed = 1; seed < 20; seed++) {
    const c = createBattle(setupOf(seed, 'two')); c.player.hull = c.player.hullMax = 1e4; const e = run(c, 200), top = Math.max(0, ...e.filter(x => x.type === 'rammed').map(x => x.hull)), balls = e.filter(x => x.type === 'land' && x.heavy && x.hit).map(x => x.hull), { worst } = summary(c);
    if (worst) assert.ok(worst.share * 1e4 <= (worst.kind === 'ram' ? top : Math.max(...balls) * 8) + 1e-6, `${seed}: ${worst.kind} ${worst.share}`);
  }
});
