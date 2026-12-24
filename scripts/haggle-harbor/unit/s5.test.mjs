// Owned by QA. S5-1: voyage-map, ECONOMY_TABLES section 5, GAME_FEEL section 6.1. S5-2 is in e2e/screens.mjs. Run: node --test scripts/haggle-harbor/unit/s5.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../lib/paths.mjs';
import * as M from '../lib/model.mjs';
import { act, atSea, data, dispatch, done, event, finished, needs, PORT_RULES, randomState, refused, SEA_RULES, sys } from '../lib/rig.mjs';

const { routes } = sys, PORT = needs(5, ...PORT_RULES), SEA = needs(5, ...SEA_RULES), { legPlan } = await load('screens/voyage_scene.js');

finished(5);
test('S5 seven routes', () => { for (const [id, r] of Object.entries(M.ROUTES)) { assert.deepEqual({ ...data.routes.ROUTES[id], ports: [...data.routes.ROUTES[id].ports] }, { ports: r.ports, dist: r.dist, refDays: r.ref }); for (const [a, b] of [r.ports, [...r.ports].reverse()]) assert.equal(routes.routeBetween(a, b), id); } assert.equal(routes.routeBetween('lotus_float', 'agar_bay'), null); assert.equal(routes.routeBetween('lotus_float', 'lotus_float'), null); });
test('S5-1 the 126 cells of the day table, 7 routes x 2 ways x 3 winds x 3 ships, and the fee', PORT, () => {
	let n = 0; const first = { phase_south_wind: 1, phase_north_wind: 11, phase_storm: 21 };
	for (const row of M.economy('| Tuyến | Gió Nồm, Đi')) { const [a, b] = row[0].split('__'); [[a, b, 'phase_south_wind', 1], [b, a, 'phase_south_wind', 2], [a, b, 'phase_north_wind', 3], [b, a, 'phase_north_wind', 4], [a, b, 'phase_storm', 5], [b, a, 'phase_storm', 5]].forEach(([from, to, phase, col]) => row[col].split('/').forEach((cell, i) => {
		const shipId = M.SHIP_IDS[i], want = Number(cell); assert.equal(routes.travelDays(from, to, phase, M.SHIPS[shipId].speed), want, `${from} ${to} ${phase} ${shipId}`); n++;
		for (const captainId of M.CAPTAINS) { const s = M.makeState({ quest: null, portId: from, day: first[phase], shipId, captainId, coins: 5000 }), q = routes.tripQuote(s, to), fee = want * M.SHIPS[shipId].upkeep; assert.deepEqual([q.days, q.upkeep, q.arriveDay, q.wind, q.blocked], [want, captainId === 'captain_ba_sau' ? Math.max(1, Math.round(0.9 * fee)) : fee, s.day + want, M.windOf(from, to, phase), null], `${from} ${to} ${phase} ${shipId} ${captainId}`); }
	})); }
	assert.equal(n, 126);
});
test('S5-1 quotes on 2,000 random states: days, fee, wind change, reserve, neighbours, detour', PORT, () => {
	const r = M.stream(51); let turns = 0;
	for (let i = 0; i < 2000; i++) {
		const s = randomState(r); assert.deepEqual([...routes.neighbors(s, s.portId)], M.neighbors(s, s.portId)); assert.equal(routes.voyageReserve(s), M.reserve(s));
		for (const to of M.neighbors(s, s.portId)) { const phase = M.phaseOf(s.day), days = M.days(s.portId, to, phase, M.shipStats(s).speed), fee = M.fee(s, to), own = Object.keys(s.cargo).length > 0, q = routes.tripQuote(s, to), then = M.phaseOf(s.day + days); assert.deepEqual([q.routeId, q.days, q.arriveDay, q.wind, q.windTurnsTo, q.blocked?.reason ?? null], [M.routeOf(s.portId, to), days, s.day + days, M.windOf(s.portId, to, phase), then === phase ? null : then, s.coins < fee && own ? 'noUpkeep' : null], `state ${i} ${to}`); if (!q.blocked) assert.equal(q.upkeep, Math.min(fee, s.coins)); if (q.windTurnsTo) turns++; }
	}
	assert.ok(turns > 100); const all = M.makeState({ quest: null, portId: 'lotus_float' }); assert.equal(routes.viaPort(all, 'agar_bay'), 'lantern_wharf', '18 + 32 beats 24 + 36'); assert.deepEqual(routes.tripQuote(all, 'agar_bay').blocked, { reason: 'noRoute', data: { viaPortId: 'lantern_wharf' } }); assert.equal(routes.tripQuote(M.makeState(), 'blue_kiln').blocked.reason, 'portLocked');
});
test('S5-1 cast off: what the map says is what is paid; the save is the state before', SEA, () => {
	const r = M.stream(52); let met = 0;
	for (let i = 0; i < 2000; i++) {
		const s = randomState(r, { visitTrade: [0, 60, 400, 2000][i % 4] }); if (!s.quests.q_ch2_03 || s.quests.q_ch2_03.state === 'done') s.ending = 'fight'; const to = M.neighbors(s, s.portId)[i % M.neighbors(s, s.portId).length], q = routes.tripQuote(s, to); if (q.blocked) { refused(s, 'voyage.castOff', { toPortId: to }, 'noUpkeep'); continue; }
		const x = done(s, 'voyage.castOff', { toPortId: to }), v = x.state.voyage, e = event(x, 'voyageStarted'), gain = [0, 1, 2, 3][i % 4], after = { ...structuredClone(s), voyageIndex: s.voyageIndex + 1 }, want = M.meet(after, { routeId: q.routeId, toPortId: to, phaseId: M.phaseOf(s.day), days: q.days }); if (want) met++;
		assert.deepEqual([s.coins - x.state.coins, x.state.day, x.state.voyageIndex, x.state.visitTrade, x.state.trust[s.portId]], [q.upkeep, s.day, s.voyageIndex + 1, 0, Math.min(120, s.trust[s.portId] + gain)], `state ${i}`); assert.equal(x.persist, s, 'the save is the state before the trip');
		assert.deepEqual(v, { routeId: q.routeId, fromPortId: s.portId, toPortId: to, landPortId: to, days: q.days, phaseId: M.phaseOf(s.day), leg: 'sailing', towed: false, turnedBack: false, encounter: want }); assert.deepEqual([e.upkeep, e.days, e.encounterDay, e.holdUsed, e.hold], [q.upkeep, q.days, want?.day ?? null, M.used(s), M.shipStats(s).hold]);
		assert.deepEqual(e.windByDay, Array.from({ length: q.days }, (_, k) => { const p = M.phaseOf(s.day + k + 1); return { phaseId: p, wind: M.windOf(s.portId, to, p) }; })); assert.deepEqual(dispatch(s, { type: 'voyage.castOff', toPortId: to }).state, x.state, 'the same trip again after a reload');
	}
	assert.ok(met > 100);
	for (const bad of ['moon', null, '__proto__', 'lantern_wharf']) refused(M.makeState(), 'voyage.castOff', { toPortId: bad }); refused(M.makeState({ quest: null, portId: 'lotus_float' }), 'voyage.castOff', { toPortId: 'agar_bay' }, 'noRoute'); refused(M.makeState(), 'voyage.castOff', { toPortId: 'agar_bay' }, 'portLocked');
});
test('S5-1 no money: an empty hold may leave, 5 coins and one salt may not until it is sold', SEA, () => {
	for (const quest of ['q_ch1_01', null]) for (const day of [1, 11, 21]) for (const shipId of M.SHIP_IDS) for (const portId of M.openPorts(M.makeState({ quest }))) for (const to of M.neighbors(M.makeState({ quest }), portId)) for (const coins of [0, 3]) assert.equal(done(M.makeState({ quest, day, shipId, portId, coins }), 'voyage.castOff', { toPortId: to }).state.coins, 0);
	const s = M.makeState({ coins: 5, cargo: { sea_salt: { qty: 1, cost: 20 } } }); assert.equal(M.fee(s, 'lotus_float'), 12); refused(s, 'voyage.castOff', { toPortId: 'lotus_float' }, 'noUpkeep'); done(done(s, 'market.sell', { goodId: 'sea_salt', qty: 1 }).state, 'voyage.castOff', { toPortId: 'lotus_float' });
});
test('S5-1 landing: day, delivery before failure, debts, price book, news, in that order', SEA, () => {
	const base = M.makeState({ quest: null, portId: 'lotus_float', day: 13, trust: 40, coins: 5000, shipId: 'whale_barge' }), deliver = { ...M.board(base)[0] }, other = { ...M.board({ ...base, portId: 'lantern_wharf' })[0], toPortId: 'blue_kiln', due: 14 }, days = M.days('lotus_float', 'salt_dune', M.phaseOf(13), M.shipStats(base).speed); assert.equal(deliver.toPortId, 'salt_dune');
	const s = { ...base, rumorHeard: true, contracts: [{ ...deliver, due: 13 + days }, other], debts: { blue_kiln: { principal: 10, amount: 11, due: 13, latePenalties: 0, day: 1 } } }, r = done(atSea(s, 'salt_dune'), 'voyage.arrive'), types = r.events.map(e => e.type), at = t => types.indexOf(t);
	assert.deepEqual([r.state.day, r.state.portId, r.state.voyage, r.state.contracts, r.state.rumorHeard, r.state.visitTrade], [13 + days, 'salt_dune', null, [], false, 0]); assert.deepEqual([r.state.coins, r.state.trust.lotus_float, r.state.trust.lantern_wharf, r.state.trust.blue_kiln], [5000 + deliver.rewardCoin, 45, 32, 30]);
	assert.ok(at('arrived') === 0 && at('arrived') < at('contractCompleted') && at('contractCompleted') < at('contractFailed') && at('contractFailed') < at('debtOverdue'), types.join()); assert.deepEqual(r.state.ledger.salt_dune, Object.fromEntries(M.GOOD_IDS.map(g => [g, { sell: M.bid(r.state, 'salt_dune', g), day: r.state.day, source: 'seen' }]))); assert.equal(r.persist, r.state);
	const late = done(atSea({ ...s, contracts: [{ ...deliver, due: 12 + days }], debts: {} }, 'salt_dune'), 'voyage.arrive'); assert.deepEqual([event(late, 'contractFailed').trustDelta, late.state.coins], [-8, 5000]);
	const towed = done(atSea({ ...s, contracts: [deliver], debts: {} }, 'salt_dune', 'returning', { outcome: 'lose' }, { landPortId: 'lotus_float', towed: true }), 'voyage.arrive'); assert.deepEqual([towed.state.day, towed.state.portId, event(towed, 'arrived').towed, towed.state.contracts.length], [13 + days, 'lotus_float', true, 1]);
});
test('S5 order of steps at sea', SEA, () => {
	const s = M.makeState({ quest: null }), sail = atSea(s, 'lotus_float', 'sailing', 'reef_raider'); refused(sail, 'voyage.arrive', {}, 'invalid'); refused(sail, 'voyage.resume', {}, 'invalid'); const met = done(sail, 'voyage.meet').state; assert.equal(met.voyage.leg, 'encounter'); refused(met, 'voyage.arrive', {}, 'invalid'); refused(met, 'voyage.meet', {}, 'invalid');
	for (const [outcome, towed, leg] of [['win', false, 'sailing'], ['lose', true, 'returning']]) { const result = atSea(s, 'lotus_float', 'result', { outcome, choiceId: 'enc_fight' }, { towed, landPortId: towed ? 'lantern_wharf' : 'lotus_float' }), on = done(result, 'voyage.resume'); assert.equal(on.state.voyage.leg, leg); assert.equal(event(on, 'voyageResumed').returning, towed); assert.equal(done(on.state, 'voyage.arrive').state.portId, towed ? 'lantern_wharf' : 'lotus_float'); }
	assert.equal(act(M.makeState(), 'voyage.arrive').ok, false); refused(atSea(s, 'lotus_float'), 'voyage.meet', {}, 'invalid');
});
test('S5-2 plan of a trip: length, stop at the encounter, days', () => {
	for (let days = 1; days <= 10; days++) for (const d of [null, Math.ceil(days / 2)]) for (const reduced of [false, true]) {
		const v = atSea(M.makeState(), 'lotus_float', 'sailing', d && { day: d }, { days }).voyage, p = legPlan(v, reduced), T = reduced ? M.clamp(150 * days + 700, 1000, 1800) : M.clamp(1800 + 300 * days, 2400, 4200), label = `${days} days, day ${d}, reduced ${reduced}`; assert.equal(p.totalMs, T, label);
		if (!reduced) { assert.deepEqual([p.sailMs, p.dockMs], [T - 1100, 500], label); if (d) assert.ok(Math.abs(p.meetAtMs - (600 + (T - 1100) * (d - 0.5) / days)) <= 1, `${label}: meets at ${p.meetAtMs}`); } if (d) assert.ok(p.meetAtMs > 0 && p.meetAtMs < p.totalMs, label); else assert.equal(p.meetAtMs, null);
		let last = 0; for (let ms = 0; ms <= T; ms += 50) { const k = p.dayAt(ms); assert.ok(Number.isInteger(k) && k >= last && k <= days, `${label}: day ${k} at ${ms}`); last = k; } assert.equal(p.dayAt(0), 0); assert.equal(p.dayAt(T), days, label); if (d) assert.equal(p.dayAt(p.meetAtMs), d, `${label}: the encounter happens on its day`);
	}
});
