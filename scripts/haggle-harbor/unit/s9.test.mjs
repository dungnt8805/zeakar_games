// Owned by QA. S9-2: AUDIO_DIRECTION sections 3 and 4. Real sound is e2e/audio.mjs, S9-1 is e2e/screens.mjs. Run: node --test scripts/haggle-harbor/unit/s9.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { code, doc, gameFiles, load, packed } from '../lib/paths.mjs';
import { BATTLE_EVENTS, finished } from '../lib/rig.mjs';

const { SFX, createAudioEngine } = await load('fx/audio.js'), { soundOf } = await load('fx/director.js'), { SFX_IDS } = await load('core/ids.js'), { EVENTS } = await load('core/events.js');
const REAL = new Function(`${doc('design/AUDIO_DIRECTION.md').match(/const SFX = \{[\s\S]*?\n\};/)[0]}; return SFX;`)();
const make = (type, fields = {}) => ({ type, ...Object.fromEntries((EVENTS[type] ?? BATTLE_EVENTS[type]).map(k => [k, null])), ...fields }), C = (rate, at) => ({ at, rate, only: ['coin', 'ring'] });
const norm = s => s && { id: s.id, steps: (s.steps ?? [{}]).map(x => ({ at: 0, rate: 1, gain: 1, dur: 1, only: null, ...x, ...(x.only ? { only: [...x.only].sort() } : {}) })) };
const plays = (event, id, steps, label) => { const got = norm(soundOf(event)), want = norm({ id, steps }); assert.ok(got, `${label}: no sound`); assert.equal(got.id, id, label); assert.deepEqual(got.steps.map(s => ({ ...s, rate: +s.rate.toFixed(3), gain: +s.gain.toFixed(3) })), want.steps.map(s => ({ ...s, rate: +s.rate.toFixed(3), gain: +s.gain.toFixed(3) })), label); };

finished(9);
test('S9-2 twelve recipes as written; peaks may move 30%', () => {
	assert.deepEqual(Object.keys(SFX).sort(), [...SFX_IDS].sort()); assert.equal(SFX_IDS.length, 12);
	for (const [id, r] of Object.entries(REAL)) { assert.deepEqual([SFX[id].prio, SFX[id].max, SFX[id].gapMs], [r.prio, r.max, r.gapMs], id); assert.deepEqual(Object.keys(SFX[id].layers), Object.keys(r.layers)); for (const [k, l] of Object.entries(r.layers)) { const { peak, ...rest } = SFX[id].layers[k], { peak: ref, ...want } = l; assert.deepEqual({ ...rest }, want, `${id} ${k}`); assert.ok(peak >= ref * 0.7 - 1e-9 && peak <= ref * 1.3 + 1e-9, `${id} ${k} peak ${peak}`); } }
});
test('S9-2 the right sound for trade, trust, contracts and sea events', () => {
	const sale = (costBasis, profit) => make('goodsSold', { goodId: 'pearls', qty: 9, revenue: costBasis + profit, costBasis, profit, coinBefore: 0, coinAfter: 1, holdUsed: 0, hold: 20 });
	for (const [m, steps] of [[-0.1, [{ only: ['dull'] }]], [0.05, [C(1, 0)]], [0.3, [C(1, 0), C(1.189, 75)]], [0.6, [C(1, 0), C(1.189, 75), C(1.122, 150), { at: 150, only: ['bloom'] }]], [1.2, [C(1, 0), C(1.189, 75), C(1.122, 150), C(1.498, 225), { at: 225, gain: 1.3, only: ['bloom'] }]]]) plays(sale(10_000, 10_000 * m), 'sfx_sell', steps, `margin ${m}`);
	for (const [used, hold] of [[0, 20], [10, 20], [20, 20]]) plays(make('goodsBought', { goodId: 'pearls', qty: 1, cost: 1, credit: false, coinBefore: 2, coinAfter: 1, holdUsed: used, hold }), 'sfx_buy', [{ rate: 1.05 - 0.2 * used / hold }], `hold ${used}/${hold}`);
	for (const [type, f] of [['upgradeBought', { upgradeId: 'upg_hull', level: 1 }], ['shipRepaired', { hullBefore: 1, hullAfter: 2 }]]) plays(make(type, f), 'sfx_buy', [{}, { at: 140, rate: 1.15, only: ['crate', 'wood'] }], type);
	const trust = (tierBefore, tierAfter, up = 5) => make('trustChanged', { portId: 'salt_dune', before: 20, after: 20 + up, tierBefore, tierAfter, cause: 'contract' }); plays(trust('trust_stranger', 'trust_regular'), 'sfx_trust', [{ rate: 1 }], 'regular'); plays(trust('trust_regular', 'trust_friend'), 'sfx_trust', [{ rate: 1.122, gain: 1.05 }], 'friend'); plays(trust('trust_friend', 'trust_kin'), 'sfx_trust', [{ rate: 1.335, gain: 1.15 }], 'kin'); plays(trust('trust_regular', 'trust_regular'), 'sfx_trust', [{ rate: 2, gain: 0.5, dur: 0.35, only: ['gong1', 'gong2'] }], 'same tier'); plays(trust('trust_regular', 'trust_regular', -5), 'sfx_deny', [{ rate: 0.85 }], 'trust falls');
	plays(make('contractAccepted', { rewardCoin: 5 }), 'sfx_trust', [{ gain: 0.5, only: ['stamp', 'paper'] }], 'contract taken'); plays(make('contractCompleted', { rewardCoin: 5, trustDelta: 5 }), 'sfx_trust', [{ only: ['stamp', 'paper'] }, { gain: 0.6, dur: 0.5, only: ['gong1', 'gong2'] }], 'contract kept');
	const go = (phaseId, wind) => make('voyageStarted', { days: 2, windByDay: [{ phaseId, wind }, { phaseId: 'phase_storm', wind: 'cross' }], upkeep: 4, holdUsed: 1, hold: 20 }); for (const [wind, rate] of [['fair', 1], ['cross', 0.94], ['head', 0.88]]) plays(go('phase_south_wind', wind), 'sfx_cast_off', [{ rate }], wind); plays(go('phase_storm', 'cross'), 'sfx_cast_off', [{ rate: 0.8, gain: 1.1 }], 'storm');
	plays(make('encounterStarted', { enemyId: 'reef_raider', isBoss: false, day: 1 }), 'sfx_cast_off', [{ rate: 0.75, only: ['bell1', 'bell2'] }, { at: 260, rate: 0.75, only: ['bell1', 'bell2'] }], 'encounter'); plays(make('cargoJettisoned', { items: [], slots: 1, holdUsed: 1, hold: 20 }), 'sfx_dock', [{ rate: 0.9, only: ['splash'] }, { at: 110, rate: 0.75, only: ['bump', 'splash'] }], 'jettison');
	assert.equal(soundOf({ type: 'actionRejected', action: {}, reason: 'invalid', data: {} }), null);
});
test('S9-2 every sound has a caller outside its recipe file', () => { const text = gameFiles().filter(f => f.endsWith('.js') && !['fx/audio.js', 'core/ids.js'].includes(f)).map(f => code(f)).join('\n'); assert.deepEqual(SFX_IDS.filter(id => !new RegExp(`['"\`]${id}['"\`]`).test(text)), []); });
test('S9-2 muted or at volume 0 no AudioContext is made; without Web Audio nothing breaks', () => {
	for (const settings of [{ soundOn: false, volume: 1 }, { soundOn: true, volume: 0 }]) { let made = 0; const e = createAudioEngine({ getSettings: () => settings, createContext: () => { made++; return null; } }); e.unlock(); for (const id of SFX_IDS) assert.equal(e.play(id), false); e.refresh(); assert.equal(made, 0); assert.equal(e.tap(), null); }
	for (const createContext of [() => null, () => { throw new Error('blocked'); }]) { const e = createAudioEngine({ getSettings: () => ({ soundOn: true, volume: 1 }), createContext }); e.unlock(); e.unlock(); for (const id of [...SFX_IDS, 'nope', null]) assert.equal(e.play(id), false); e.refresh(); assert.equal(e.state(), 'none'); }
});
test('S9-2 fx/ is at most 30 KB gzipped', () => { const size = packed(gameFiles().filter(f => f.startsWith('fx/'))); assert.ok(size <= 30 * 1024, `${size} bytes`); });
