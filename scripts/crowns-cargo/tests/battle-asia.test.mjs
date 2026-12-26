// The Asian seas: fire, hooks, ordinary pirates, Marco's sentences, and which music plays where.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FOES, MANNERS, SHOTS } from '../../../public/playable/crowns-cargo/data/battle.js';
import { CAPTAIN_EFFECTS, FOES_ASIA, MANNERS_ASIA, NAMED_ASIA, PLANS_ASIA, together } from '../../../public/playable/crowns-cargo/data/battle-asia.js';
import { answer, command, createBattle, own, refusal, step } from '../../../public/playable/crowns-cargo/sys/battle.js';
import { intelOf, intelText } from '../../../public/playable/crowns-cargo/sys/battle-intel.js';
import { asianPirates } from '../../../public/playable/crowns-cargo/sys/battle-fit.js';
import { odds } from '../../../public/playable/crowns-cargo/sys/odds.js';
import { pieceFor } from '../../../public/playable/crowns-cargo/fx/listen.js';
import words from '../../../public/playable/crowns-cargo/i18n/battle-asia.en.js';

const t = (key, vars = {}) => { assert.ok(key in words || key.startsWith('foe.'), key); return (words[key] ?? key).replace(/\{(\w+)\}/g, (_, v) => vars[v]); };
const ship = id => ({ id, name: id, sprite: 'brigantine', hull: 130, hullMax: 130, sails: 100, sailsMax: 100, guns: 10, repairs: 2 });

test('new hulls have every value the old ones have', () => { for (const f of Object.values(FOES_ASIA)) for (const k of Object.keys(FOES.raider)) assert.ok(k in f, k); });
test('no shot answers the new plans', () => { for (const plan of Object.keys(PLANS_ASIA)) assert.ok(!Object.values(SHOTS).some(s => s.answers.includes(plan))); });
test('named opponents use known hulls and manners', () => { for (const e of Object.values(NAMED_ASIA)) { assert.ok(e.sprite in { ...FOES, ...FOES_ASIA }); assert.ok(e.manner in { ...MANNERS, ...MANNERS_ASIA }); } });
test('effects multiply', () => { const all = together(CAPTAIN_EFFECTS.hale, { round: 1.15, reload: 0.9 }); assert.ok(Math.abs(all.round - 1.265) < 1e-9); assert.equal(all.reload, 0.9); assert.equal(all.grape, 1.1); });
test('the sentence is true for the coming battle', () => {
  const seen = new Set();
  for (let seed = 1; seed < 300; seed++) {
    const setup = { seed, fleet: [ship('a')], enemies: [{ id: 'x', name: 'Wren', sprite: Object.keys(FOES)[seed % 4], level: 1 + seed % 3 }, { ...NAMED_ASIA.account }] };
    const b = createBattle(setup); intelOf(setup).forEach((one, i) => { assert.equal(one.trait, b.enemies[i].trait); assert.equal(one.manner, b.enemies[i].manner); const text = intelText(one, t); assert.ok(!text.includes('undefined') && text.length < 90, text); seen.add(one.key); });
  }
  assert.equal(seen.size, 6);
});

const foe = (manner, might = 3) => [{ id: 'x', name: 'Wren', sprite: manner === 'burner' ? 'junk' : 'grab', level: 3, manner, might }];
/** Runs until the enemy announces this plan. */
const until = (b, kind) => { for (let i = 0; i < 2400 && !b.outcome && b.plan?.kind !== kind; i++) step(b); return b.plan?.kind === kind; };
const after = b => { const out = []; for (let i = 0; i < 300 && b.plan; i++) out.push(...step(b)); return out; };
test('Douse puts the fire out, costs no timber and no hull, and works without timber', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const b = createBattle({ seed, fleet: [ship('a'), ship('b')], enemies: foe('burner') }); assert.ok(until(b, 'fire'));
    const p = own(b, b.plan.victim), used = p.repairsUsed, a = answer(b); for (const s of [b.player, ...b.mates]) s.repairsUsed = s.repairs; assert.deepEqual([a.order, a.possible], ['repair', true]);
    for (let i = 0; i < 40; i++) step(b); assert.ok(command(b, { kind: 'repair' })); const told = after(b);
    assert.ok(told.some(e => e.type === 'broken' && e.plan === 'fire') && !told.some(e => e.type === 'burned')); assert.equal(used, 0);
  }
});
test('a fire can be put out while another ship takes the front', () => { const b = createBattle({ seed: 3, fleet: [ship('a'), ship('b')], enemies: foe('burner') }); until(b, 'fire'); command(b, { kind: 'front', id: 'b' }); assert.equal(refusal(b, { kind: 'repair' }), null); command(b, { kind: 'repair' }); assert.ok(!after(b).some(e => e.type === 'burned')); });
test('another ship in front escapes the hooks; answer() names her', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const b = createBattle({ seed, fleet: [ship('a'), ship('b')], enemies: foe('grappler') }); assert.ok(until(b, 'hook')); const a = answer(b); assert.deepEqual([a.order, a.ship, a.possible], ['front', 'b', true]);
    for (let i = 0; i < 40; i++) step(b); command(b, { kind: 'front', id: a.ship }); assert.ok(!after(b).some(e => e.type === 'hooked'));
  }
});
test('however strong they are, one blow never sinks a sound ship', () => { for (const [manner, kind, type] of [['burner', 'fire', 'burned'], ['grappler', 'hook', 'hooked']]) { let hits = 0; for (let seed = 1; seed <= 20; seed++) { const b = createBattle({ seed, fleet: [ship('a'), ship('b')], enemies: foe(manner, 6) }); until(b, kind); const hit = after(b).find(e => e.type === type); if (hit) { hits++; assert.ok(hit.hull <= 130 * PLANS_ASIA[kind].most + 1e-9); } } assert.ok(hits > 5, `${hits}`); } });
test('one ship alone: the grappler rams, and the sentence says so', () => { const setup = { seed: 1, fleet: [ship('a')], enemies: foe('grappler') }; for (let seed = 1; seed <= 30; seed++) { const b = createBattle({ ...setup, seed }); while (!b.plan) step(b); assert.equal(b.plan.kind, 'ram'); } assert.equal(intelOf(setup)[0].key, 'intel.manner.rammer'); });
test('ordinary pirates: the same dice give the same pirates, and the odds differ', () => {
  const fleet = [ship('s1'), { ...ship('s2'), sprite: 'caravel', hull: 100, hullMax: 100, guns: 6 }], dice = list => () => list.shift(), seen = new Set();
  for (const a of [0.1, 0.5, 0.9]) for (const c of [0.1, 0.6, 0.95]) { const e = asianPirates(fleet, dice([a, c])); assert.deepEqual(e, asianPirates(fleet, dice([a, c]))); assert.ok(e.every(x => x.might >= 0.8 && x.might <= 9)); seen.add(Math.round(odds({ fleet, enemies: e.map(x => ({ ...x, name: 'W' })), effects: {} }) * 10)); }
  assert.ok(seen.size >= 3, [...seen].join());
});
test('music by place', () => {
  assert.equal(pieceFor('title', null), 'title'); assert.equal(pieceFor('port', { at: 'lisbon' }), 'europe'); assert.equal(pieceFor('port', { at: 'capetown' }), 'asia'); assert.equal(pieceFor('battle', { at: 'goa' }), 'battle');
  assert.equal(pieceFor('voyage', { at: 'lisbon', sea: { to: 'havana' } }), 'americas'); assert.equal(pieceFor('voyage', { at: 'seville', sea: { to: 'cape' } }), 'europe');
  assert.equal(pieceFor('tale', { at: 'goa' }, 'title'), undefined); assert.equal(pieceFor('result', { at: 'goa' }, 'battle'), 'asia');
});
test('the Good Account mends more than others, when nobody stops her', () => {
  const most = mends => { let best = 0; for (let seed = 1; seed <= 12; seed++) { const b = createBattle({ seed, fleet: [ship('a'), ship('b')], enemies: [{ ...NAMED_ASIA.account, might: 2, mends }] }); b.enemies[0].hull *= 0.4; command(b, { kind: 'shot', id: 'chain' }); for (let i = 0; i < 2400 && !b.outcome; i++) for (const e of step(b)) if (e.type === 'mended') best = Math.max(best, e.hull / b.enemies[0].hullMax); } return best; };
  assert.ok(most(undefined) <= 0.19 + 1e-9); assert.ok(most(1.8) > 0.25 && most(1.8) <= 0.19 * 1.8 + 1e-9);
});
