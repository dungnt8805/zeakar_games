// Owned by QA. S2-1, S2-2: monsoon-almanac, save-settings, DATA_SCHEMA section 5. Run: node --test scripts/haggle-harbor/unit/s2.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as M from '../lib/model.mjs';
import { atSea, data, finished, needs, PORT_RULES, problemsOf, randomState, sys } from '../lib/rig.mjs';

const { calendar, save } = sys, SOUND = needs(2, ...PORT_RULES), DEFAULTS = { sound: true, haptics: true, reducedMotion: null, shortcuts: true };

finished(2);
test('S2-1 200 days: phases, days left, first day of the phase, fairs', () => {
	assert.deepEqual([1, 10, 11, 20, 21, 28, 29].map(d => [calendar.phaseOf(d), calendar.daysLeft(d)]), [['phase_south_wind', 10], ['phase_south_wind', 1], ['phase_north_wind', 10], ['phase_north_wind', 1], ['phase_storm', 8], ['phase_storm', 1], ['phase_south_wind', 10]]);
	let first = 1;
	for (let day = 1; day <= 200; day++) {
		if (day > 1 && M.phaseOf(day) !== M.phaseOf(day - 1)) first = day;
		assert.deepEqual([calendar.phaseOf(day), calendar.daysLeft(day), calendar.phaseStart(day)], [M.phaseOf(day), M.daysLeft(day), first], `day ${day}`);
		for (const p of M.PORTS) assert.deepEqual([calendar.fairAt(p, day), calendar.fairDaysUntil(p, day)], [M.fairAt(p, day), M.fairIn(p, day)], `${p} day ${day}`);
	}
	assert.deepEqual(M.PHASES.map(p => calendar.nextPhase(p)), [M.PHASES[1], M.PHASES[2], M.PHASES[0]]); assert.deepEqual(M.PHASES.map(p => data.calendar.PHASES[p].days), [10, 10, 8]);
	for (const [p, f] of Object.entries(M.FAIRS)) assert.deepEqual({ ...data.calendar.FAIRS[p] }, { phaseId: f.phase, catId: f.cat });
	for (const a of M.PORTS) for (const b of M.PORTS) if (a !== b) for (const p of M.PHASES) assert.deepEqual([calendar.windFactor(a, b, p), calendar.windOf(a, b, p)], [M.windFactor(a, b, p), M.windOf(a, b, p)], `${a} ${b} ${p}`);
});
test('S2-1 almanac: three cards, countdown, fairs of open ports only', needs(2, 'sys/ports', 'data/ports'), () => {
	for (const quest of ['q_ch1_01', 'q_ch1_03', null]) for (let day = 1; day <= 60; day++) {
		const s = M.makeState({ quest, day }), cards = calendar.almanac(s); let at = day;
		assert.equal(cards.length, 3); assert.equal(cards[0].inDays, 0);
		for (const c of cards) { assert.equal(c.phaseId, M.phaseOf(at)); assert.equal(c.inDays, at - day); assert.deepEqual([...c.fairs].map(f => [f.portId, f.catId]), M.openPorts(s).filter(p => M.FAIRS[p].phase === c.phaseId).map(p => [p, M.FAIRS[p].cat])); at += M.daysLeft(at); }
	}
	const south = quest => calendar.almanac(M.makeState({ quest }))[0].fairs.length; assert.deepEqual([south('q_ch1_01'), south('q_ch1_03')], [1, 2], 'the second fair of the south wind needs blue_kiln');
});
test('S2-2 1,000 random states come back exactly as they were, the smallest pressure included', SOUND, () => {
	const r = M.stream(21);
	for (let i = 0; i < 1000; i++) {
		const s = randomState(r); if (s.quests.q_ch2_03.state === 'done') s.ending = 'pact';
		if (i % 4 === 0) s.rumors = Array.from({ length: 8 }, () => M.rumor(s)); for (const p of M.PORTS) if (r() < 0.5) s.ledger[p] = Object.fromEntries(M.GOOD_IDS.map(g => [g, { sell: M.bid(s, p, g), day: s.day, source: 'seen' }]));
		(s.pressure.salt_dune ??= {}).pearls = { p: 0.0004, day: s.day }; assert.deepEqual(problemsOf(s), []);
		const text = save.serialize(s), back = save.deserialize(text); assert.equal(back.status, 'ok', `state ${i}`); assert.ok(Buffer.byteLength(text) < 20 * 1024, `${text.length} characters`);
		assert.deepEqual(back.state, s, `state ${i}`);
	}
});
test('S2-2 a voyage is never saved', SOUND, () => { assert.throws(() => save.serialize(atSea(M.makeState(), 'lotus_float'))); const text = JSON.stringify(atSea(M.makeState(), 'lotus_float')); assert.notEqual(save.deserialize(text).status, 'ok'); });
test('S2-2 broken saves are reported, never thrown', SOUND, () => {
	assert.deepEqual(save.deserialize(null), { status: 'none', state: null });
	const good = M.makeState({ quest: null, trust: 30, cargo: { pearls: { qty: 2, cost: 9 } }, contracts: [M.board(M.makeState({ quest: null }))[0]] }), text = save.serialize(good), bad = ['', ' ', 'null', '[]', '0', '"x"', 'undefined', '{}', '{"v":1}']; assert.equal(save.deserialize(text).status, 'ok');
	for (let i = 1; i <= 100; i++) bad.push(text.slice(0, Math.floor(text.length * i / 101)));
	const change = f => { const s = structuredClone(good); f(s); bad.push(JSON.stringify(s)); };
	for (const v of [0, 2, 99, '1', null, 1.5]) change(s => { s.v = v; });
	for (const key of ['seed', 'captainId', 'coins', 'day', 'portId', 'shipId', 'cargo', 'contracts']) { change(s => { delete s[key]; }); for (const v of [null, -1, 'zzz', [1], { a: 1 }, 1.5]) change(s => { s[key] = v; }); }
	for (const f of [s => { s.hull = 0; }, s => { s.hull = 9999; }, s => { s.cargo.pearls.qty = 99; }, s => { s.cargo.pearls.qty = -1; }, s => { s.cargo.gold = { qty: 1, cost: 1 }; }, s => { s.cargo.pearls = 5; }, s => { s.trust.salt_dune = 121; }, s => { s.trust.salt_dune = -1; }, s => { delete s.trust.salt_dune; }, s => { s.upgrades.upg_hull = 4; }, s => { s.debts.salt_dune = { principal: -1 }; }, s => { s.debts.moon = {}; }, s => { s.contracts[0].goodId = 'x'; }, s => { s.contracts[0].due = 0; }, s => { s.contracts.push(s.contracts[0]); }, s => { s.pressure.salt_dune = { pearls: { p: 7, day: 1 } }; }, s => { s.voyage = { leg: 'sailing' }; }, s => { s.quests.q_ch1_01.state = 'lost'; }, s => { s.ending = 'x'; }]) change(f);
	assert.ok(bad.length >= 160); for (const t of bad) { const r = save.deserialize(t); assert.deepEqual([r.status, r.state], ['broken', null], t.slice(0, 90)); }
	const r = M.stream(22); for (let i = 0; i < 300; i++) { const at = Math.floor(r() * text.length), junk = text.slice(0, at) + String.fromCharCode(32 + Math.floor(r() * 90)) + text.slice(at + 1), out = save.deserialize(junk); if (out.status === 'ok') assert.deepEqual(problemsOf(out.state), []); else assert.equal(out.status, 'broken'); }
	const poison = save.deserialize(text.replace('"cargo":{', '"__proto__":{"polluted":1},"cargo":{')); assert.equal({}.polluted, undefined); assert.ok(['ok', 'broken'].includes(poison.status));
});
test('S2-2 missing side fields and odd quests repair themselves', SOUND, () => {
	const good = M.makeState({ quest: 'q_ch1_03', trust: 5, tutorialOff: false, takenOffers: { board: 0, ids: [] } }), open = f => { const s = structuredClone(good); f(s); return save.deserialize(JSON.stringify(s)); };
	for (const key of ['flags', 'losses', 'tutorialOff', 'takenOffers', 'rumors']) assert.deepEqual(open(s => { delete s[key]; }), { status: 'ok', state: good }, key);
	assert.deepEqual(open(s => { s.quests.q_ch9_99 = { state: 'active', steps: {} }; }), { status: 'ok', state: good }, 'an unknown quest is dropped'); assert.deepEqual(open(s => { delete s.quests.q_ch2_02; }).state?.quests.q_ch2_02.state, 'locked');
	for (const id of M.QUESTS) { const fresh = M.makeState({ quest: id }), hole = structuredClone(fresh); delete hole.quests[id]; assert.deepEqual(save.deserialize(JSON.stringify(hole)), { status: 'ok', state: fresh }, `${id} missing`); }
	const gone = open(s => { delete s.quests.q_ch1_03; }); assert.equal(gone.status, 'ok'); assert.equal(gone.state.quests.q_ch1_03.state, 'active', 'the first unfinished quest opens');
});
test('S2-2 settings field by field, best within limits', () => {
	assert.deepEqual({ ...save.DEFAULT_SETTINGS }, DEFAULTS); for (const t of [null, '', '{', 'null', '[]', '7', '{}']) assert.deepEqual({ ...save.parseSettings(t) }, DEFAULTS, String(t));
	const mine = { sound: false, haptics: false, reducedMotion: true, shortcuts: false }; for (const [k, v] of Object.entries(mine)) { assert.deepEqual({ ...save.parseSettings(JSON.stringify({ [k]: v })) }, { ...DEFAULTS, [k]: v }); assert.deepEqual({ ...save.parseSettings(JSON.stringify({ ...mine, [k]: 'yes' })) }, { ...mine, [k]: DEFAULTS[k] }); }
	assert.equal(save.parseSettings('{"reducedMotion":false}').reducedMotion, false); assert.equal(Object.hasOwn(save.parseSettings('{"hack":1}'), 'hack'), false);
	for (const [t, n] of [['0', 0], ['480', 480], ['10000000', 1e7], [null, 0], ['', 0], ['x', 0], ['1.5', 0], ['-4', 0], ['NaN', 0], ['{}', 0]]) assert.equal(save.parseBest(t), n, String(t)); const over = save.parseBest('99999999999'); assert.ok(over >= 0 && over <= 1e7);
});
