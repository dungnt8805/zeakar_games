// Owned by QA. S8-1, S8-2: naval-combat sections 2 and 8, sea-encounters, COMBAT_TABLES. Bots and win rates: COMBAT_TABLES sections 9 and 9.1. Run: node --test scripts/haggle-harbor/unit/s8.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../lib/paths.mjs';
import * as M from '../lib/model.mjs';
import { act, atSea, BATTLE_EVENTS, data, done, event, eventProblems, finished, near, needs, omit, PORT_RULES, randomState, refused, sys } from '../lib/rig.mjs';

const { battle, encounter } = sys, GOODS = needs(8, 'data/goods', 'data/ships'), ALL = needs(8, ...PORT_RULES);
const FIGHTS = ['stance_close', 'stance_range', 'stance_withdraw'];
/** Plays the game's battle tick by tick with the same inputs as the model. */
function play(config, opening, inputsAt) {
	const b = battle.createBattle(config), events = [], trace = [];
	battle.startBattle(b, opening);
	while (!b.outcome && b.t < 500) { events.push(...battle.stepBattle(b, inputsAt(b.t + 1, b))); trace.push([b.t, Math.max(0, b.hull), Math.max(0, b.eHull), b.stance, b.mode, +b.escape.toFixed(6)].join(' ')); }
	return { b, events, trace };
}
/** Random but fixed inputs: tick -> list. */
function script(r, captainId) {
	const table = {}, own = ['skill_volley', 'skill_quick_patch', M.OWN_SKILL[captainId]], rate = [0, 0.02, 0.1][Math.floor(r() * 3)];
	for (let t = 1; t <= 450; t++) while (r() < rate) {
		const x = r(); (table[t] ??= []).push(x < 0.4 ? { kind: 'stance', id: FIGHTS[Math.floor(r() * 3)] } : x < 0.9 ? { kind: 'skill', id: own[Math.floor(r() * 3)] } : { kind: 'jettison' });
	}
	return { table, at: t => table[t] ?? [] };
}
function randomConfig(r, enemyId = Object.keys(M.ENEMIES)[Math.floor(r() * 4)]) {
	const s = randomState(r), { hull: hullMax, speed, hold, firepower } = M.shipStats(s);
	return { enemyId, captainId: s.captainId, stage: ['ch1', 'ch2', 'free_trade'][Math.floor(r() * 3)], storm: r() < 0.3, seed: Math.floor(r() * 2 ** 32), hullMul: [1, 0.8, 0.85, 0.94 ** 4][Math.floor(r() * 4)],
		ship: { shipId: s.shipId, hull: s.hull, hullMax, speed, hold, firepower }, cargo: M.dropOrder(s), sealedSlots: M.sealed(s), canJettison: enemyId !== 'black_wave_flagship' };
}

finished(8);
test('S8-1 mulberry32(12345) and the voyage streams', async () => {
	const rng = await load('core/rng.js'), next = rng.mulberry32(12345);
	assert.deepEqual([next(), next(), next()], [0.9797282677609473, 0.3067522644996643, 0.484205421525985]);
	for (const name of ['encounter', 'evade', 'battle', 'loot']) assert.equal(rng.streamSeed(7, name, 3), M.fnv(`7|${name}|3`));
});
test('S8 tables equal COMBAT_TABLES', () => {
	for (const [id, e] of Object.entries(M.ENEMIES)) {
		const all = data.enemies.ENEMIES[id], { factionId, fleeBelow, rageBelow, rageReload, phase2Below, heavyEvery2 } = all, { flee, rage, rageReload: reload, phase2, heavyEvery2: heavy2, ...want } = e;
		assert.deepEqual(Object.fromEntries(Object.keys(want).map(k => [k, k === 'lootGoods' ? [...all[k]] : all[k]])), want, id); assert.deepEqual([fleeBelow, rageBelow, rageReload, phase2Below, heavyEvery2], [flee, rage, reload, phase2, heavy2], `${id} traits`);
		assert.equal(factionId, id === 'copper_star_enforcer' ? 'copper_star_house' : 'black_wave_band');
	}
	for (const [id, t] of Object.entries(M.T)) assert.deepEqual({ ...data.enemies.STAGES[id] }, { t, threat: M.THREAT[id] });
	const group = { nam: 'south', 'tây bắc': 'northwest', 'đông bắc': 'northeast' };
	for (const [id, r] of Object.entries(M.RISK)) assert.deepEqual({ ...data.enemies.ROUTE_RISK[id] }, { risk: r.risk, group: group[r.group] }, id);
	for (const [id, s] of Object.entries(M.STANCES)) assert.deepEqual({ ...data.skills.STANCES[id] }, s);
	for (const [id, [cd, startDelay]] of Object.entries(M.SKILLS)) assert.deepEqual([data.skills.SKILLS[id].cd, data.skills.SKILLS[id].startDelay], [cd, startDelay], id);
	assert.deepEqual([data.skills.SKILLS.skill_smoke_veil.duration, data.skills.SKILLS.skill_borrow_wind.duration], [40, 60]);
	assert.equal(battle.TICK_MS, 100);
});
test('S8-1 the five battles of COMBAT_TABLES section 8', GOODS, () => {
	for (const v of M.VECTORS) {
		const { b } = play(v.config, 'stance_range', t => v.inputs[t] ?? []);
		assert.equal([b.outcome, b.t, `${b.hull}/${b.hullMax}`, `${b.eHull}/${b.eHullMax}`].join(' '), v.expected, v.config.enemyId);
	}
});
test('S8-2 2,000 random battles equal the independent simulation, tick by tick and event by event', GOODS, () => {
	const r = M.stream(81), ends = {};
	for (let i = 0; i < 2000; i++) {
		const config = randomConfig(r), opening = FIGHTS[Math.floor(r() * 3)], { at } = script(r, config.captainId), want = M.battle(config, opening, at), copy = JSON.stringify(config), { b, events, trace } = play(config, opening, at), label = `battle ${i} ${config.enemyId}`;
		const first = trace.findIndex((row, k) => row !== want.trace[k]); assert.equal(first, -1, `${label}: tick ${first + 1} is ${trace[first]}, expected ${want.trace[first]}`);
		assert.deepEqual(events, want.events, label); assert.deepEqual(events.flatMap(e => eventProblems(e, BATTLE_EVENTS)), []); assert.equal(events.at(-1).type, 'end');
		assert.deepEqual([b.outcome, b.t, b.heavySeen, b.dropped], [want.outcome, want.t, want.heavySeen, want.dropped], label); assert.ok(b.t <= 450);
		assert.equal(JSON.stringify(config), copy, 'config is never changed'); assert.deepEqual(JSON.parse(JSON.stringify(b)), b, 'plain JSON');
		const again = battle.replayBattle(config, b.log); assert.deepEqual(again, b, `${label}: the log replays to the same end`);
		ends[b.outcome] = (ends[b.outcome] ?? 0) + 1;
	}
	for (const outcome of ['win', 'rout', 'escape', 'lose', 'timeout']) assert.ok(ends[outcome], `no battle ended with ${outcome}`);
});
test('S8-2 buttons: locks, one jettison, the boss forbids it, 20 presses count once', GOODS, () => {
	const v = M.VECTORS[1], cargo = [{ goodId: 'sticky_rice', qty: 4 }, { goodId: 'pearls', qty: 2 }], open = (more = {}) => { const b = battle.createBattle({ ...v.config, cargo, ...more }); battle.startBattle(b, 'stance_range'); return b; };
	const reason = (b, input) => battle.inputBlock(b, input)?.reason ?? null, drop = { kind: 'jettison' }, volley = { kind: 'skill', id: 'skill_volley' };
	const b = open(); assert.equal(reason(b, drop), 'needStance'); assert.equal(battle.inputBlock(b, drop).data.stanceId, 'stance_withdraw'); assert.ok(reason(b, volley), 'volley is not ready at the start');
	battle.stepBattle(b, [drop, { kind: 'stance', id: 'stance_withdraw' }]); assert.equal(b.stance, 'stance_withdraw'); assert.equal(b.jettisoned, false); assert.ok(reason(b, { kind: 'stance', id: 'stance_close' }), 'a new stance holds for 2 s');
	const [{ items, units }] = battle.stepBattle(b, [drop, drop]).filter(e => e.type === 'jettison'); assert.deepEqual([units, items], [3, [{ goodId: 'sticky_rice', qty: 3 }]]); assert.equal(reason(b, drop), 'dropUsed');
	const boss = open({ enemyId: 'black_wave_flagship', canJettison: false }); battle.stepBattle(boss, [{ kind: 'stance', id: 'stance_withdraw' }]); assert.equal(reason(boss, drop), 'noDrop');
	const empty = open({ cargo: [], sealedSlots: 8 }); battle.stepBattle(empty, [{ kind: 'stance', id: 'stance_withdraw' }]); assert.equal(reason(empty, drop), 'nothingToDrop');
	const spam = open(); let used = 0; for (let t = 0; t < 60; t++) used += battle.stepBattle(spam, Array(20).fill(volley)).filter(e => e.type === 'skill').length; assert.equal(used, 1);
});
test('S8-2 a golden shot while charging cancels the heavy shot in the same tick', GOODS, () => {
	const v = M.VECTORS[3], b = battle.createBattle(v.config); battle.startBattle(b, 'stance_range');
	while (b.mode !== 'charging') battle.stepBattle(b, []);
	const events = battle.stepBattle(b, [{ kind: 'skill', id: 'skill_golden_shot' }]); assert.equal(b.mode, 'exposed'); assert.ok(events.some(e => e.type === 'mode' && e.mode === 'exposed')); assert.ok(!events.some(e => e.type === 'shot' && e.heavy));
});
test('S8-2 a log that was tampered with is refused', GOODS, () => {
	const { config } = M.VECTORS[0];
	for (const log of [[], [[5, 'skill', 'skill_volley']], [[0, 'stance', 'stance_x']], [[0, 'stance', 'stance_range'], [3, 'win', null]], null, 'x']) assert.equal(battle.replayBattle(config, log), null, JSON.stringify(log));
	const open = [0, 'stance', 'stance_range'], foreign = battle.replayBattle(config, [open, [40, 'skill', 'skill_golden_shot']]); assert.ok(foreign === null || JSON.stringify(foreign) === JSON.stringify(battle.replayBattle(config, [open])), 'the skill of another captain never works');
});
test('S8-2 encounters: 6,000 random cast-offs meet what the seed decides, and the map label says the same', ALL, () => {
	const r = M.stream(82), met = {}; let labels = 0;
	for (let i = 0; i < 6000; i++) {
		const s = randomState(r, { encounterImmune: r() < 0.2, losses: { cutter: i % 6, boss: i % 7 }, ending: null }), to = M.neighbors(s, s.portId)[i % M.neighbors(s, s.portId).length];
		s.flags.metRaider = i % 2 === 0;
		if (s.quests.q_ch2_03.state === 'done') s.ending = 'pact';
		const phaseId = M.phaseOf(s.day), trip = { routeId: M.routeOf(s.portId, to), toPortId: to, phaseId, days: M.days(s.portId, to, phaseId, M.shipStats(s).speed) };
		const draft = { ...structuredClone(s), voyageIndex: s.voyageIndex + 1 }, want = M.meet(draft, trip), got = encounter.rollEncounter(draft, trip);
		assert.deepEqual(got, want, `cast-off ${i}`); if (want) met[want.enemyId] = (met[want.enemyId] ?? 0) + 1;
		const random = s.quests.q_ch1_02.state === 'done' && !want?.script; assert.equal(draft.encounterImmune, random ? false : s.encounterImmune, `cast-off ${i}: immunity is spent by one random trip`);
		const label = encounter.riskOf(s, to), scripted = Boolean(want?.script);
		assert.equal(label.enemyId, want?.isBoss ? 'black_wave_flagship' : null);
		if (!scripted && random && !s.encounterImmune) { const p = M.odds(s, trip.routeId, phaseId); near(label.p, p, 1e-12); assert.equal(label.level, M.riskLevel(p)); labels++; }
		if (!scripted && !random) assert.equal(label.p, 0);
	}
	assert.ok(labels > 500); assert.equal(Object.keys(met).length, 4, 'all four enemies turn up');
});
test('S8-2 how often: 20,000 cast-offs per route and wind stay within one point', ALL, () => {
	for (const routeId of Object.keys(M.ROUTES)) for (const phaseId of M.PHASES) {
		const s = M.makeState({ quest: null }), [, toPortId] = M.ROUTES[routeId].ports; let n = 0;
		for (let i = 1; i <= 20_000; i++) { s.voyageIndex = i; s.encounterImmune = false; if (encounter.rollEncounter(s, { routeId, toPortId, phaseId, days: 3 })) n++; }
		near(n / 20_000, M.odds(s, routeId, phaseId), 0.01, `${routeId} ${phaseId}`);
	}
});
const others = s => omit(s, 'coins', 'cargo', 'hull', 'voyage', 'encounterImmune', 'ledger', 'quests', 'flags', 'losses', 'ending');
const seaState = (r, enemyId = Object.keys(M.ENEMIES)[Math.floor(r() * 3)]) => {
	const boss = enemyId === 'black_wave_flagship', s = randomState(r, boss ? { quest: 'q_ch2_03', portId: 'salt_dune' } : {}), near2 = M.neighbors(s, s.portId);
	return atSea(s, boss ? 'agar_bay' : near2[Math.floor(r() * near2.length)], 'encounter', enemyId);
};
const gone = (s, lost) => { const cargo = structuredClone(s.cargo); for (const { goodId, qty } of lost) { cargo[goodId].qty -= qty; if (!cargo[goodId].qty) delete cargo[goodId]; } return Object.fromEntries(Object.entries(cargo).map(([g, c]) => [g, c.qty])); };
const amounts = s => Object.fromEntries(Object.entries(s.cargo).map(([g, c]) => [g, c.qty]));
test('S8-2 numbers on the encounter screen', ALL, () => {
	const r = M.stream(83);
	for (let i = 0; i < 1500; i++) {
		const s = seaState(r), q = encounter.encounterQuote(s), t = M.toll(s), ratio = M.threatRatio(s);
		assert.deepEqual([q.toll, q.tollCargo, q.evadePercent, q.turnBack, q.settle, q.level], [t.coins, t.taken, Math.floor(100 * M.evade(s) + 1e-9), false, null, ratio >= 0.95 ? 'low' : ratio >= 0.6 ? 'medium' : 'high'], `state ${i}`);
		assert.equal(q.drop.blocked?.reason ?? null, Object.keys(s.cargo).length ? null : 'nothingToDrop');
		const [g] = Object.keys(s.cargo); if (g) { const extra = [{ goodId: g, qty: 1 }]; assert.equal(encounter.encounterQuote(s, extra).evadePercent, Math.floor(100 * M.evade(s, M.GOODS[g].bulk) + 1e-9), 'goods picked in the tray count'); }
	}
});
test('S8-2 parley, evade and jettison on 3,000 random states', ALL, () => {
	const r = M.stream(84); let away = 0, caught = 0;
	for (let i = 0; i < 3000; i++) {
		let s = seaState(r); const held = Object.entries(s.cargo);
		if (held.length && i % 3 === 0) {
			const items = held.slice(0, 1 + i % 2).map(([goodId, c]) => ({ goodId, qty: 1 + Math.floor(r() * c.qty) })), slots = items.reduce((n, x) => n + x.qty * M.GOODS[x.goodId].bulk, 0), before = M.evade(s), x = done(s, 'encounter.jettison', { items });
			assert.deepEqual(amounts(x.state), gone(s, items)); assert.equal(x.state.voyage.encounter.droppedSlots, slots); assert.deepEqual(event(x, 'cargoJettisoned'), { type: 'cargoJettisoned', items, slots, holdUsed: M.used(x.state), hold: M.shipStats(s).hold });
			assert.ok(M.evade(x.state) > before || before >= 0.95 - 1e-9); s = structuredClone(x.state);
		}
		const t = M.toll(s), pay = done(s, 'encounter.choose', { choiceId: 'enc_parley' }), won = event(pay, 'encounterResolved');
		assert.deepEqual([pay.state.coins, amounts(pay.state), pay.state.hull, pay.state.voyage.leg, pay.state.voyage.landPortId, pay.state.encounterImmune], [s.coins - t.coins, gone(s, t.taken), s.hull, 'sailing', s.voyage.toPortId, true], `parley ${i}`);
		assert.deepEqual([won.outcome, won.choiceId, won.coinDelta + 0, won.cargoLost, won.loot], ['passed', 'enc_parley', 0 - t.coins, t.taken, []]); assert.deepEqual(others(pay.state), others(s));
		const lucky = M.voyageStream(s, 'evade')() < M.evade(s), run = done(s, 'encounter.choose', { choiceId: 'enc_evade' });
		assert.deepEqual([run.state.coins, amounts(run.state)], [s.coins, amounts(s)]);
		if (lucky) { away++; assert.deepEqual([run.state.hull, run.state.voyage.leg, event(run, 'encounterResolved').outcome, run.state.encounterImmune], [s.hull, 'sailing', 'passed', true]); } else { caught++; assert.deepEqual([run.state.hull, run.state.voyage.leg], [Math.max(1, s.hull - Math.round(0.12 * M.shipStats(s).hull)), 'battle']); assert.deepEqual(event(run, 'evadeFailed'), { type: 'evadeFailed', enemyId: s.voyage.encounter.enemyId, hullBefore: s.hull, hullAfter: run.state.hull }); refused(run.state, 'encounter.choose', { choiceId: 'enc_parley' }, 'invalid'); }
		if (i % 20 === 0) for (const bad of ['enc_settle', 'x', null]) refused(s, 'encounter.choose', { choiceId: bad }, 'invalid');
	}
	assert.ok(away > 300 && caught > 300);
	const s = seaState(M.stream(1)); s.cargo = { pearls: { qty: 2, cost: 9 } };
	for (const items of [[], null, [{ goodId: 'pearls', qty: 0 }], [{ goodId: 'pearls', qty: 3 }], [{ goodId: 'pearls', qty: 1.5 }], [{ goodId: 'pearls', qty: 2 }, { goodId: 'pearls', qty: 1 }], [{ goodId: 'sea_salt', qty: 1 }]]) refused(s, 'encounter.jettison', { items }, 'invalid');
	refused({ ...s, cargo: {} }, 'encounter.jettison', { items: [{ goodId: 'pearls', qty: 1 }] }, 'nothingToDrop'); refused(s, 'encounter.settle');
});
test('S8-2 what each end of a battle costs and gives, 1,500 random fights and the boss', ALL, () => {
	const r = M.stream(85), seen = new Set();
	for (let i = 0; i < 1500; i++) {
		const enemyId = Object.keys(M.ENEMIES)[i % 4], boss = i % 4 === 3, start = done(seaState(r, enemyId), 'encounter.choose', { choiceId: 'enc_fight' }).state, st = M.shipStats(start), T = M.T[M.stageOf(start)], label = `fight ${i} ${enemyId}`;
		assert.equal(start.voyage.leg, 'battle');
		const config = encounter.battleConfig(start);
		assert.deepEqual({ ...config, cargo: [...config.cargo].sort((a, b) => M.GOOD_IDS.indexOf(a.goodId) - M.GOOD_IDS.indexOf(b.goodId)) }, { enemyId, captainId: start.captainId, stage: M.stageOf(start), storm: start.voyage.phaseId === 'phase_storm', seed: M.fnv(`${start.seed}|battle|${start.voyageIndex}`), hullMul: 1,
			ship: { shipId: start.shipId, hull: start.hull, hullMax: st.hull, speed: st.speed, hold: st.hold, firepower: st.firepower }, cargo: M.GOOD_IDS.filter(g => start.cargo[g]).map(goodId => ({ goodId, qty: start.cargo[goodId].qty })), sealedSlots: M.sealed(start), canJettison: !boss }, label);
		const opening = FIGHTS[Math.floor(r() * 3)], { table, at } = script(r, start.captainId), b = M.battle(config, opening, at), log = [[0, 'stance', opening], ...Object.entries(table).filter(([t]) => t <= b.t).flatMap(([t, list]) => list.map(x => [+t, x.kind, x.id ?? null]))];
		const x = done(start, 'battle.end', { log }), e = event(x, 'encounterResolved'), s = x.state, v = s.voyage, left = gone(start, b.dropped), o = b.outcome, R = M.voyageStream(start, 'loot'), a = R(), z = R();
		let coins = start.coins, hull = b.hull, lootQty = 0, lootGood = null;
		if (!boss && ['win', 'rout'].includes(o)) coins += o === 'win' ? Math.round(M.ENEMIES[enemyId].loot * T * (0.9 + 0.2 * a)) : Math.round(Math.round(M.ENEMIES[enemyId].loot * T * (0.9 + 0.2 * a)) / 2);
		if (!boss && o === 'win' && b.stance === 'stance_close') { lootGood = M.ENEMIES[enemyId].lootGoods[z < 0.5 ? 0 : 1]; const units = Math.max(1, Math.ceil(0.08 * st.hold - 1e-9)), free = st.hold - M.sealed(start) - Object.entries(left).reduce((n, [g, q]) => n + q * M.GOODS[g].bulk, 0); lootQty = Math.min(units, Math.floor(free / M.GOODS[lootGood].bulk)); if (lootQty) left[lootGood] = (left[lootGood] ?? 0) + lootQty; assert.equal(e.leftBehind, units - lootQty, label); seen.add('loot'); }
		if (o === 'lose') { hull = Math.max(1, Math.round(0.3 * st.hull)); if (!boss) { coins -= Math.min(Math.floor(0.1 * start.coins + 1e-9), Math.round(0.7 * T)); for (const g of Object.keys(left)) { left[g] -= Math.ceil(0.25 * left[g]); if (!left[g]) delete left[g]; } } }
		assert.deepEqual([e.outcome, s.coins, s.hull, amounts(s)], [o, coins, hull, left], label); assert.equal(e.coinDelta + 0, coins - start.coins, label);
		assert.deepEqual(e.loot, lootQty ? [{ goodId: lootGood, qty: lootQty }] : [], label); assert.deepEqual([e.hullBefore, e.hullAfter], [start.hull, hull], label);
		const back = o === 'lose' || (boss && ['escape', 'timeout'].includes(o)); assert.deepEqual([v.leg, v.landPortId, v.towed, v.turnedBack, s.encounterImmune], ['result', back ? v.fromPortId : v.toPortId, o === 'lose', back && o !== 'lose', true], label);
		assert.deepEqual(others(s), others(start), `${label}: ship, upgrades, trust, sealed goods and debts are untouched`); if (b.heavySeen) assert.equal(s.flags.seenHeavyHint, true);
		if (lootQty && !start.cargo[lootGood]) assert.equal(s.cargo[lootGood].cost, 0, 'loot cost nothing'); seen.add(`${boss ? 'boss ' : ''}${o}`);
		if (i % 50 === 0) { refused(start, 'battle.end', { log: [] }, 'invalid'); refused(s, 'battle.end', { log }, 'invalid'); }
	}
	for (const x of ['win', 'rout', 'escape', 'lose', 'loot', 'boss win', 'boss lose', 'boss escape']) assert.ok(seen.has(x), `${x} never happened`);
});
test('S8-2 the boss: settle, turn back, no drop, weaker after each loss', ALL, () => {
	const s = M.makeState({ quest: 'q_ch2_03', portId: 'salt_dune', trust: { lantern_wharf: 20, lotus_float: 20, salt_dune: 20, blue_kiln: 20, agar_bay: 19 }, cargo: { pearls: { qty: 2, cost: 9 } } }), sea = atSea(s, 'agar_bay', 'encounter', 'black_wave_flagship');
	const q = encounter.encounterQuote(sea); assert.deepEqual([q.evadePercent, q.turnBack, q.drop.blocked.reason, q.settle.have, q.settle.need, q.settle.blocked.reason], [null, true, 'noDrop', 4, 5, 'pactNotReady']);
	refused(sea, 'encounter.settle', {}, 'pactNotReady', { tierId: 'trust_regular', need: 5, have: 4 }); refused(sea, 'encounter.jettison', { items: [{ goodId: 'pearls', qty: 1 }] }, 'noDrop'); refused(sea, 'encounter.choose', { choiceId: 'enc_parley' });
	const ready = { ...sea, trust: { ...sea.trust, blue_kiln: 12 }, flags: { ...sea.flags, pactReady: true } }, pact = done(ready, 'encounter.settle');
	assert.deepEqual([pact.state.coins, pact.state.cargo, pact.state.hull, pact.state.voyage.leg, pact.state.voyage.landPortId, event(pact, 'encounterResolved').outcome, event(pact, 'encounterResolved').choiceId], [s.coins, s.cargo, sea.hull, 'sailing', 'agar_bay', 'settled', 'enc_settle']);
	const back = done(sea, 'encounter.choose', { choiceId: 'enc_evade' }); assert.deepEqual([back.state.voyage.leg, back.state.voyage.landPortId, back.state.voyage.turnedBack, back.state.cargo, back.state.hull, event(back, 'encounterResolved').turnedBack], ['returning', 'salt_dune', true, s.cargo, sea.hull, true]);
	for (const [boss, hull] of [[0, 255], [1, 240], [2, 225], [3, 212], [4, 199], [9, 199]]) {
		const draft = { ...structuredClone(s), voyageIndex: 1, losses: { cutter: 0, boss } }, e = encounter.rollEncounter(draft, { routeId: 'salt_dune__agar_bay', toPortId: 'agar_bay', phaseId: 'phase_south_wind', days: 3 });
		assert.equal(e.isBoss, true); assert.equal(battle.createBattle(encounter.battleConfig({ ...sea, voyage: { ...sea.voyage, leg: 'battle', encounter: e } })).eHullMax, hull, `${boss} losses`);
	}
});
test('S8-2 no coins and an empty hold always pass by parley', ALL, () => {
	for (const enemyId of Object.keys(M.ENEMIES).slice(0, 3)) { const s = atSea(M.makeState({ quest: null, coins: 0, hull: 1 }), 'lotus_float', 'encounter', enemyId), r = act(s, 'encounter.choose', { choiceId: 'enc_parley' }); assert.ok(r.ok); assert.deepEqual([r.state.coins, r.state.hull, r.state.voyage.leg], [0, 1, 'sailing']); }
});

// ---------- bots, written from COMBAT_TABLES section 9.1 only ----------
const pct = cell => M.clean(cell).split('/').map(x => parseInt(x, 10)), dec = cell => Number(M.clean(cell).replace(/ s$/, '').replace(',', '.')), OPEN = 'stance_range';
const KITS = Object.fromEntries(M.combat('## 1. Kinh tế').map(r => [r[0], { shipId: r[1].split(' ')[0], hull: M.num(r[2]), hullMax: M.num(r[2]), speed: M.num(r[3]), hold: M.num(r[4]), firepower: M.num(r[5]) }]));
const STYLE = { handy: { D: 9, notice: 0.6, spread: 36 }, skilled: { D: 4, notice: 0.95, spread: 6, smart: true } };
function makeBot(seed, captainId, { D, notice, spread, smart = false, only = null }) {
	const rand = M.stream((seed ^ 0x5bd1e995) >>> 0), own = M.OWN_SKILL[captainId], skills = ['skill_volley', 'skill_quick_patch', own], wait = Object.fromEntries(skills.map(k => [k, null]));
	let lastMode = 'normal', age = 0, seen = false, draws = 0; const draw = () => { draws++; return rand(); };
	const fits = (k, b) => (k === 'skill_quick_patch' ? b.hull / b.hullMax < 0.75 : !smart || { skill_volley: (b.mode === 'exposed' && b.stance === 'stance_close') || b.eHull < 20, skill_golden_shot: b.mode === 'charging' && b.modeLeft < 14, skill_smoke_veil: b.mode === 'charging', skill_borrow_wind: b.mode !== 'exposed' }[k]);
	return { get draws() { return draws; }, think(b) {
		const out = []; if (b.mode !== lastMode) { lastMode = b.mode; age = 0; seen = draw() < notice; } else age++;
		let want = OPEN; if (seen && age >= D) { if (b.mode === 'charging') want = 'stance_withdraw'; if (b.mode === 'exposed') want = 'stance_close'; }
		if (b.mode === 'normal' && age < D) want = b.stance;
		if (b.eHull / b.eHullMax < 0.25 && b.mode !== 'charging' && (smart || b.hull / b.hullMax > 0.35)) want = 'stance_close';
		if (only) want = only; if (want !== b.stance) out.push({ kind: 'stance', id: want });
		for (const k of skills) { if (b.cooldown[k] > 0) { wait[k] = null; continue; } wait[k] ??= Math.round(D + spread * draw()); if (wait[k] > 0) { wait[k]--; continue; } if (fits(k, b)) out.push({ kind: 'skill', id: k }); }
		return out;
	} };
}
/** One battle as section 9.1 sets it up, on the game's own rules. load is made with sealed slots. */
function duel(kit, captainId, enemyId, seed, style, { stage = 'ch2', hullMul = 1, storm = false, load = 0.5, hull = kit.hull } = {}) {
	const b = battle.createBattle({ enemyId, captainId, stage, storm, seed, hullMul, ship: { ...kit, hull }, cargo: [], sealedSlots: load * kit.hold, canJettison: false }), bot = style && makeBot(seed, captainId, style); assert.equal(b.load, load); battle.startBattle(b, OPEN);
	while (!b.outcome) battle.stepBattle(b, bot ? bot.think(b) : []); return { b, bot };
}
/** Win % by captain, all times in seconds. */
function series(kit, enemyId, style, n, more) { const wins = [], times = []; for (const c of M.CAPTAINS) { let won = 0; for (let i = 0; i < n; i++) { const { b } = duel(kit, c, enemyId, i * 7919 + 13, style, more); if (['win', 'rout'].includes(b.outcome)) won++; times.push(b.t / 10); } wins.push(100 * won / n); } times.sort((a, b) => a - b); return { wins, median: times[Math.floor(times.length / 2)], p95: times[Math.floor(times.length * 0.95)] }; }
const PAIRS = M.combat('Thắng % (gồm').map(r => { const [kit, enemyId] = r[0].split(' – '); return { name: r[0], kit: KITS[kit], enemyId: enemyId.split(' ')[0], passive: pct(r[1]), handy: pct(r[2]), skilled: pct(r[3]), times: r[4].split(';').map(dec) }; });
const WORD = { volley: 'skill_volley', patch: 'skill_quick_patch', smoke: 'skill_smoke_veil', golden: 'skill_golden_shot', wind: 'skill_borrow_wind' };
test('S8 balance: battles B1-B3 from the log and with the bot deciding', GOODS, () => {
	const list = M.combat('**Trận mẫu do bot đánh.**'); assert.equal(list.length, 3);
	for (const [id, who, style, seed, orders, outcome, ticks, mine, foe, draws] of list) {
		const [kit, name, enemyId] = who.split(', '), captainId = { Mai: 'captain_mai', Khôi: 'captain_khoi', 'Bà Sáu': 'captain_ba_sau' }[name], want = [outcome, +ticks, mine, foe];
		const log = orders.split('; ').map(o => { const [, t, w] = o.match(/^@(\d+) (\w+)$/); return WORD[w] ? [+t, 'skill', WORD[w]] : [+t, 'stance', `stance_${w}`]; }), end = b => [b.outcome, b.t, `${b.hull}/${b.hullMax}`, `${b.eHull}/${b.eHullMax}`];
		const config = { enemyId, captainId, stage: 'ch2', storm: false, seed: +seed, hullMul: 1, ship: KITS[kit], cargo: [], sealedSlots: KITS[kit].hold / 2, canJettison: false }, replay = battle.replayBattle(config, [[0, 'stance', OPEN], ...log]); assert.deepEqual(end(replay), want, `${id} from the log`);
		const { b, bot } = duel(KITS[kit], captainId, enemyId, +seed, STYLE[style === 'Khéo' ? 'skilled' : 'handy']); assert.deepEqual([...end(b), b.log.slice(1), bot.draws], [...want, log, +draws], `${id} with the bot`);
	}
});
test('S8 balance: every band of section 9, 1,000 battles per captain, and Khoi against the lowest', GOODS, t => {
	const bad = [], say = (ok, text) => { t.diagnostic(`${ok ? 'ok ' : 'OUT'} ${text}`); if (!ok) bad.push(text); }, show = w => w.map(x => x.toFixed(1)).join(' / '), seen = {};
	for (const p of PAIRS) for (const [key, style] of [['passive', null], ['handy', STYLE.handy], ['skilled', STYLE.skilled]]) { const got = seen[`${p.name}|${key}`] = series(p.kit, p.enemyId, style, 1000), gap = got.wins[1] - Math.min(got.wins[0], got.wins[2]); say(gap <= 18, `${p.name} ${key}: ${show(got.wins)}, Khoi +${gap.toFixed(1)}`); if (key === 'handy') say(got.median >= 12 && got.median <= 38, `${p.name}: median ${got.median} s`); }
	let used = 0;
	for (const [pair, band] of M.combat('**Dải cho test tự động ở M2**')) {
		const range = band.match(/^(≥|≤)? ?(\d+)(?:–(\d+))?%$/); if (!range || !pair.includes(' – ')) continue; used++;
		const [lo, hi] = range[1] === '≥' ? [+range[2], 100] : range[1] === '≤' ? [0, +range[2]] : [+range[2], +range[3]], key = pair.startsWith('Bot thụ động') ? 'passive' : 'handy', names = pair.replace(/^Bot thụ động, /, '').split(/, (?=[A-Z])/), foe = names.at(-1).split(' – ')[1];
		for (const n of names) { const row = PAIRS.find(p => p.name.split(' ')[0] === n.split(' ')[0] && p.enemyId === (n.split(' – ')[1] ?? foe).split(' ')[0]); assert.ok(row, `no row for ${n}`); const { wins } = seen[`${row.name}|${key}`]; say(wins.every(w => w >= lo && w <= hi), `band ${n.trim()} ${key} ${band}: ${show(wins)}`); }
	}
	assert.equal(used, 7, 'bands read from the document'); assert.deepEqual(bad, []);
});
test('S8 balance: a fixed stance wins less than changing stance in the even pairs', GOODS, t => {
	const bad = [];
	for (const r of M.combat('**Một thế trận có trội không?**')) { const [kit, enemyId] = r[0].split(' – '), moving = series(KITS[kit], enemyId, STYLE.handy, 1000), line = [];
		for (const only of ['stance_close', OPEN, 'stance_withdraw']) { const got = series(KITS[kit], enemyId, { ...STYLE.handy, notice: 0, only }, 1000); line.push(got.wins.map(Math.round).join('/')); got.wins.forEach((w, i) => { if (w >= moving.wins[i]) bad.push(`${r[0]} ${only} ${M.CAPTAINS[i]}: ${w} against ${moving.wins[i]}`); }); }
		t.diagnostic(`${r[0]}: close, range, withdraw ${line.join('; ')}; changing ${moving.wins.map(Math.round).join('/')}`); }
	assert.deepEqual(bad, []);
});
