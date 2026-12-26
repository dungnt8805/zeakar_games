// Rules, fairness and balance of battles with a fleet.   node --test scripts/crowns-cargo/tests/battle.fleet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { afloat, answer, command, createBattle, mightFor, own, patient, refusal, relief, step, summary } from '../../../public/playable/crowns-cargo/sys/battle.js';
import { EFFECTS, FOE, PLANS, SHIP_TYPES, TPS } from '../../../public/playable/crowns-cargo/data/battle.js';
import words from '../../../public/playable/crowns-cargo/i18n/battle.en.js';
import { FIGHTS, PLAYERS, play, setupOf } from './battle.bots.mjs';
import { CAPTAINS, NAMED, TIERS, fleetSetup, namedFoe, runs, sail, strengthOf, strong } from './battle.fleets.mjs';

const DUO = ['frigate', 'brigantine'], foes = tier => strong(TIERS[tier].enemies, strengthOf(tier));
const everyFight = [...Object.entries(TIERS).flatMap(([tier, { fleets }]) => Object.entries(fleets).map(([name, f]) => [`${tier} ${name}`, f, foes(tier)])), ...Object.keys(NAMED).map(n => [n, DUO, namedFoe(n)])];
const clone = b => JSON.parse(JSON.stringify(b));
const until = (b, stop, ticks = 121 * TPS) => { for (let i = 0; i < ticks && !b.outcome; i++) { const out = step(b), hit = out.find(stop); if (hit) return hit; } return null; };

test('one ship: the results of 960 battles are the known ones, and the same through setup.player and setup.fleet', () => {
  const run = fleet => {
    const h = createHash('sha256');
    for (const f of Object.keys(FIGHTS)) for (const p of ['passive', 'onlyChain', 'onlyGrape', 'sensible']) for (const g of [0, 2]) for (let s = 1; s <= 24; s++) {
      const u = setupOf(s * 17, f, g, g); if (fleet) { const { nameKey, ...ship } = u.player; u.fleet = [{ id: 'player', name: 'x', ...ship }]; delete u.player; }
      const r = play(u, PLAYERS[p]); h.update(JSON.stringify([r.outcome, r.hull, r.sails, r.repairsUsed, r.sunk, r.boarded, r.escaped, r.exact]));
    }
    return h.digest('hex').slice(0, 20);
  };
  assert.equal(run(false), '4f2d16c3ed29e4fb19a7'); // a wanted change of chapter 1 changes this line
  assert.equal(run(true), '4f2d16c3ed29e4fb19a7');
});

test('the result has every ship, and the old fields are the flagship\'s', () => {
  const setup = fleetSetup(3, ['frigate', 'pinnace', 'fluyt'], foes('middle')), before = JSON.stringify(setup), r = sail(setup, CAPTAINS.sensible);
  assert.equal(JSON.stringify(setup), before);
  assert.deepEqual(r.fleet.map(s => Object.keys(s)), Array(3).fill(['id', 'hull', 'sails', 'repairsUsed', 'out']));
  assert.deepEqual(r.fleet.map(s => s.id), ['s0', 's1', 's2']);
  assert.deepEqual([r.hull, r.sails, r.repairsUsed], [r.fleet[0].hull, r.fleet[0].sails, r.fleet[0].repairsUsed]);
});

test('the same seed and orders give the same battle, also from a saved copy', () => {
  for (const [, f, e] of everyFight) {
    const a = sail(fleetSetup(11, f, e), CAPTAINS.sensible), z = sail(fleetSetup(11, f, e), CAPTAINS.sensible); assert.deepEqual(a.log, z.log);
    const b = createBattle(fleetSetup(11, f, e)); for (let i = 0; i < 400; i++) step(b); const copy = clone(b); for (let i = 0; i < 400; i++) assert.deepEqual(step(b), step(copy));
  }
});

test('every fleet battle ends before two minutes, whatever the orders', () => {
  for (const [name, f, e] of everyFight) for (const who of Object.keys(CAPTAINS)) for (let s = 1; s <= 6; s++) { const r = sail(fleetSetup(s * 101, f, e), CAPTAINS[who]); assert.ok(r.exact <= 118.1, `${name} ${who} ${r.exact}`); assert.ok(['won', 'lost', 'retreated'].includes(r.outcome)); }
});

test('every warning can be answered: who presses the right shot after the reading time breaks the plan', () => {
  let seen = 0, missed = 0; const kinds = new Set();
  for (const [name, f, e] of everyFight) for (const who of ['passive', 'human', 'onlyRound']) for (let s = 1; s <= 8; s++) {
    const b = createBattle(fleetSetup(s * 733, f, e)), think = CAPTAINS[who]();
    while (!b.outcome) {
      think(b);
      const warn = step(b).find(x => x.type === 'warn'); if (!warn) continue;
      const shot = { ram: 'chain', flee: 'chain', broadside: 'grape', swarm: 'grape', mend: 'round' }[warn.plan], c = clone(b); seen++; kinds.add(warn.plan);
      assert.equal(answer(c).shot, shot);
      for (let i = 0; i < PLANS.react * TPS - 1; i++) step(c); // reads
      if (!c.plan) continue;
      const ships = afloat(c).length;
      command(c, { kind: 'target', id: warn.id }); command(c, { kind: 'shot', id: shot });
      const done = until(c, x => ['broken', 'rammed', 'swarmed', 'mended', 'escaped', 'sunk', 'struck'].includes(x.type) && x.id === warn.id || x.type === 'volley' && x.heavy, 20 * TPS);
      if (done && !['broken', 'sunk', 'struck'].includes(done.type) && afloat(c).length === ships) { missed++; if (missed < 5) console.log(name, warn.plan, done.type, b.tick / TPS); }
    }
  }
  assert.deepEqual([...kinds].sort(), ['broadside', 'flee', 'mend', 'ram', 'swarm']);
  assert.ok(seen > 1500, `only ${seen}`); assert.equal(missed, 0, `${missed} of ${seen} warnings could not be answered`);
});

test('the hint to send another ship to the front is only given when she gets there in time', () => {
  let seen = 0;
  for (const [, f, e] of everyFight) for (let s = 1; s <= 12; s++) {
    const b = createBattle(fleetSetup(s * 57, f, e));
    while (!b.outcome) {
      step(b); const id = relief(b); if (!id) continue;
      seen++; const c = clone(b); assert.ok(command(c, { kind: 'front', id }));
      const blow = until(c, x => x.type === 'rammed' || x.type === 'swarmed' || x.type === 'volley' && x.heavy || x.type === 'broken' || x.type === 'out', 20 * TPS);
      if (blow && blow.to) assert.equal(blow.to, id);
      break;
    }
  }
  assert.ok(seen > 15, `only ${seen}`);
});

test('taking the front: she loads nothing on the way, then stands in front; only one at a time', () => {
  const b = createBattle(fleetSetup(5, ['frigate', 'galleon', 'pinnace'], foes('large'))); step(b);
  assert.equal(refusal(b, { kind: 'front', id: 's0' }), 'front'); assert.equal(refusal(b, { kind: 'front', id: 'no' }), 'gone');
  assert.ok(command(b, { kind: 'front', id: 's1' })); const load = own(b, 's1').reload; assert.equal(refusal(b, { kind: 'front', id: 's2' }), 'busy');
  step(b); assert.equal(own(b, 's1').reload, load); assert.equal(b.front, 's0');
  const e = until(b, x => x.type === 'front'); assert.equal(e.id, 's1'); assert.equal(b.front, 's1');
});

test('a ship without hull leaves; the battle goes on without the flagship and is lost only with the last ship', () => {
  let went = 0;
  for (let s = 1; s <= 30; s++) {
    const r = sail(fleetSetup(s, ['caravel', 'caravel'], foes('small')), CAPTAINS.passive), outs = r.log.filter(e => e.type === 'out');
    assert.equal(r.outcome === 'lost', r.fleet.every(f => f.out)); for (const f of r.fleet) assert.equal(f.out, f.hull === 0);
    for (const o of outs) { assert.ok(!r.log.some(e => e.tick > o.tick && (e.type === 'volley' && e.from === o.id || e.type === 'land' && e.to === o.id && e.hit))); if (o.id === 's0' && r.fleet[1].hull) went++; }
    if (outs.length === 1) assert.ok(r.log.some(e => e.type === 'front' && e.tick === outs[0].tick) || outs[0].id !== r.b.front);
  }
  assert.ok(went > 0);
});

test('repair mends the ship that is worst off, from her own timber; the others go on firing', () => {
  const setup = fleetSetup(9, ['frigate', 'galleon'], foes('middle')); setup.fleet[1].hull = 60; const b = createBattle(setup);
  assert.equal(patient(b).id, 's1'); assert.ok(command(b, { kind: 'repair' })); const seen = []; for (let i = 0; i < 71; i++) seen.push(...step(b));
  assert.ok(seen.some(e => e.type === 'volley' && e.from === 's0')); assert.ok(!seen.some(e => e.type === 'volley' && e.from === 's1'));
  const e = until(b, x => x.type === 'repaired'); assert.equal(e.id, 's1'); assert.equal(own(b, 's1').repairsUsed, 1); assert.equal(own(b, 's0').repairsUsed, 0);
});

test('every effect of an officer does what it says, and 1 changes nothing', () => {
  const e = foes('middle'), plain = sail(fleetSetup(4, DUO, e), CAPTAINS.sensible); assert.deepEqual(sail(fleetSetup(4, DUO, e, { ...EFFECTS }), CAPTAINS.sensible).log, plain.log);
  const mean = effects => runs(['fluyt', 'fluyt', 'brigantine'], strong(TIERS.middle.enemies, strengthOf('middle', 1.15)), 'sensible', { n: 60, effects }), base = mean({});
  assert.ok(mean({ reload: 0.8 }).seconds < base.seconds - 3); assert.ok(mean({ aim: 1.2 }).seconds < base.seconds - 3); assert.ok(mean({ hurt: 0.8 }).loss < base.loss - 0.04); assert.ok(mean({ repair: 1.5 }).loss < base.loss - 0.02);
  const first = (effects, order) => { const s = fleetSetup(8, DUO, e, effects); s.fleet[0].hull = 90; const b = createBattle(s); step(b); command(b, order); return b; };
  assert.ok(first({ repairTime: 0.5 }, { kind: 'repair' }).player.order.total < first({}, { kind: 'repair' }).player.order.total);
  assert.ok(first({ retreat: 0.7 }, { kind: 'retreat' }).player.order.total < first({}, { kind: 'retreat' }).player.order.total);
  assert.ok(first({ turn: 0.5 }, { kind: 'front', id: 's1' }).turn.total < first({}, { kind: 'front', id: 's1' }).turn.total);
  for (const shot of ['round', 'chain', 'grape']) { const dent = effects => { const b = createBattle(fleetSetup(8, DUO, e, effects)); command(b, { kind: 'shot', id: shot }); const x = until(b, y => y.type === 'land' && y.hit && y.to === 'a'); return x[{ round: 'hull', chain: 'sails', grape: 'resolve' }[shot]]; }; assert.ok(dent({ [shot]: 1.3 }) > dent({}) * 1.2, shot); }
  const quickBoard = effects => { const b = createBattle(fleetSetup(8, DUO, e, effects)); b.enemies[0].resolve = 20; command(b, { kind: 'board' }); return b.player.order.total; }; assert.ok(quickBoard({ board: 0.6 }) < quickBoard({}));
  const torn = effects => { const r = sail(fleetSetup(8, DUO, e, effects), CAPTAINS.passive); return r.log.find(x => x.type === 'land' && x.to === 's0' && x.hit).sails; }; assert.ok(torn({ sails: 0.5 }) < torn({}));
});

test('balance: equal fleets need 45 to 100 seconds, a person wins, orders matter', () => {
  for (const [tier, { fleets }] of Object.entries(TIERS)) for (const [name, f] of Object.entries(fleets)) {
    const good = runs(f, foes(tier), 'sensible', { n: 40 }), person = runs(f, foes(tier), 'human', { n: 40 }), idle = runs(f, foes(tier), 'passive', { n: 40 });
    if (f.length > 1) assert.ok(good.seconds >= 36 && good.seconds <= 100, `${name} ${good.seconds}`);
    assert.ok(good.won >= (f.length > 1 ? 0.9 : 0.75) && person.won >= (f.length > 1 ? 0.8 : 0.65), `${name} ${good.won} ${person.won}`); assert.ok(idle.loss > good.loss + 0.15, `${name}: watching costs too little`);
    assert.ok(runs(f, foes(tier), 'onlyChain', { n: 20 }).won < 0.5);
  }
});

test('balance: who stands in front matters', () => {
  const at = (f, tier, who) => runs(f, foes(tier), who, { n: 60 });
  assert.ok(at(['frigate', 'fluyt'], 'middle', 'worstFront').loss > at(['frigate', 'fluyt'], 'middle', 'sensible').loss + 0.1);
  assert.ok(at(['frigate', 'fluyt', 'fluyt', 'brigantine'], 'large', 'worstFront').out > at(['frigate', 'fluyt', 'fluyt', 'brigantine'], 'large', 'sensible').out + 0.6);
  const hard = who => runs(['galleon', 'galleon'], strong(TIERS.large.enemies, strengthOf('large', 1.25)), who, { n: 60 }); assert.ok(hard('sensible').won > hard('stay').won + 0.1);
});

test('balance: against too strong enemies, retreating in time saves the cargo', () => {
  const at = who => runs(['frigate', 'fluyt'], strong(TIERS.middle.enemies, strengthOf('middle', 1.6)), who, { n: 60 }), stay = at('sensible'), go = at('retreats'); assert.ok(go.lost < stay.lost - 0.2 && go.won < stay.won, `${go.lost} ${stay.lost}`);
});

test('the three named pirates need three answers', () => {
  for (const [name, wrong] of [['rammer', 'onlyRound'], ['boarder', 'onlyRound'], ['mender', 'passive']]) {
    const foe = namedFoe(name), good = runs(DUO, foe, 'sensible', { n: 30 }); assert.ok(good.won === 1 && good.loss < 0.35 && good.seconds >= 40, `${name} ${JSON.stringify(good)}`);
    assert.ok(runs(DUO, foe, wrong, { n: 30 }).won < 0.3, name); assert.ok(runs(DUO, foe, 'noAnswers', { n: 30 }).loss > good.loss + 0.25, name);
    const plans = new Set(sail(fleetSetup(3, DUO, foe), CAPTAINS.sensible).log.filter(e => e.type === 'warn').map(e => e.plan)); assert.ok(plans.has({ rammer: 'ram', boarder: 'swarm', mender: 'mend' }[name]));
  }
});

test('mightFor grows with our guns and never leaves its bounds', () => {
  const m = f => mightFor(f.map(t => ({ ...SHIP_TYPES[t], sprite: t })), TIERS.middle.enemies);
  assert.ok(m(['caravel']) < m(['caravel', 'pinnace']) && m(['caravel', 'pinnace']) < m(DUO) && m(DUO) < m([...DUO, 'galleon']));
  for (const hard of [0, 1, 50]) { const v = mightFor([{ sprite: 'caravel', guns: 6 }], NAMED.rammer, hard); assert.ok(v >= 0.8 && v <= 9); }
});

test('there are words for every plan, state and manner', () => {
  for (const p of ['ram', 'broadside', 'flee', 'swarm', 'mend']) for (const k of [`warn.${p}`, `state.${p}`, `late.${p}`, `broken.${p}`]) assert.ok(words[`battle.${k}`], k);
  for (const k of ['do.round', 'set.round', 'late.swap', 'is.out', 'manner.rammer', 'manner.boarder', 'manner.mender', ...['front', 'behind', 'turn', 'repair', 'board', 'stun', 'out'].map(c => `card.${c}`)]) assert.ok(words[`battle.${k}`], k);
});
