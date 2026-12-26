// The music as notes: node --test scripts/crowns-cargo/tests/music.test.mjs. No browser and no sound; ears are still needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PHRASES, PLACES, arrange, hertz, music, planOf } from '../../../public/playable/crowns-cargo/fx/music.js';

const DRUMS = new Set(['drum', 'frame']);
const pitched = notes => notes.filter(n => n.m && !DRUMS.has(n.by));
const ALL = [...PLACES, ...PHRASES], beat = name => planOf(name).seconds / planOf(name).length;
const seconds = name => planOf(name).seconds;

test('importing and asking changes nothing without a browser', () => {
  assert.equal(music.playing, null);
  music.play('title'); music.hush(true); music.setLevel(0.5); music.mood('warning'); music.play(null); music.hush(false);
  assert.equal(music.playing, null);
});
test('every place has at least two minutes before it repeats', () => { for (const name of PLACES) assert.ok(seconds(name) >= 120, `${name} ${seconds(name)}`); });
test('a part is the same each time it is asked for', () => { for (const name of ALL) for (const p of planOf(name).parts) assert.deepEqual(arrange(name, p.i, 1), arrange(name, p.i, 1)); });
test('the second time round is not the first', () => { for (const name of PLACES) assert.ok(planOf(name).parts.some(p => JSON.stringify(arrange(name, p.i, 0)) !== JSON.stringify(arrange(name, p.i, 1))), name); });
test('notes are in order, inside their part and in a sensible range', () => {
  for (const name of ALL) for (const p of planOf(name).parts) for (const round of [0, 1, 2]) {
    let last = -1;
    for (const n of arrange(name, p.i, round)) {
      assert.ok(n.t >= last - 1e-6 && n.t < p.length * beat(name) + 0.2 && n.d > 0 && Number.isFinite(n.v), `${name} ${p.i}`); last = n.t;
    }
    for (const n of pitched(arrange(name, p.i, round))) assert.ok(hertz(n.m) > 50 && hertz(n.m) < 1800, `${name} ${n.by} ${n.m}`);
  }
});
test('no part is empty for longer than four seconds', () => {
  for (const name of PLACES) for (const p of planOf(name).parts) { let end = 0; for (const n of arrange(name, p.i)) { assert.ok(n.t - end < 4, `${name} ${p.i} at ${n.t}`); end = Math.max(end, n.t + n.d); } }
});
