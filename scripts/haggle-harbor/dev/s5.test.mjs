// Stream 5: routes, travel days, upkeep, cast off, arrival, voyage timing. Run: node --test scripts/haggle-harbor/dev/s5.test.mjs
// Expected numbers are typed in from ECONOMY_TABLES sections 5 and 6; states come from QA's rig.
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, test } from 'node:test';
import { FRAMES, GAME_URL, launch, serve, sleep } from '../lib/cdp.mjs';
import { act, atSea, data, done, event, randomState, refused, sys } from '../lib/rig.mjs';
import { makeState, stream } from '../lib/model.mjs';
import { load } from '../lib/paths.mjs';

const { PHASE_IDS, PORT_IDS, ROUTE_IDS, SHIP_IDS, CAPTAIN_IDS } = await load('core/ids.js');
const { fx } = await load('fx/fx.js');
const { legPlan, voyageFacts, loadLook } = await load('screens/voyage_scene.js'), { portTowards, lateContracts, firstChoice, portLabel } = await load('screens/sea_map.js');
const { TEXT } = await load('i18n/index.js'), { createI18n } = await load('core/i18n.js');
const { routes, calendar } = sys, all = { quest: 'q_ch2_03' }; // every port is open
const DAY = { phase_south_wind: 1, phase_north_wind: 11, phase_storm: 21 };

/** reed_skiff / swallow_runner / whale_barge; out = route ID order, back = the other way. */
const DAYS = {
	lantern_wharf__lotus_float: { dist: 18, ref: 3, south: ['323', '212'], north: ['212', '323'], storm: '323' },
	lantern_wharf__salt_dune: { dist: 18, ref: 3, south: ['323', '212'], north: ['212', '323'], storm: '323' },
	lantern_wharf__blue_kiln: { dist: 28, ref: 4, south: ['323', '435'], north: ['435', '323'], storm: '435' },
	lantern_wharf__agar_bay: { dist: 32, ref: 5, south: ['323', '536'], north: ['536', '323'], storm: '435' },
	lotus_float__salt_dune: { dist: 24, ref: 4, south: ['323', '323'], north: ['323', '323'], storm: '334' },
	lotus_float__blue_kiln: { dist: 36, ref: 5, south: ['324', '546'], north: ['546', '324'], storm: '546' },
	salt_dune__agar_bay: { dist: 36, ref: 5, south: ['324', '546'], north: ['546', '324'], storm: '546' },
};
/** upg_sail level 0..3, digits fair-head-storm (cross-storm for 24). */
const SAIL = {
	18: ['233 233 232 222', '122 122 122 122', '233 233 233 233'],
	24: ['33 33 33 33', '23 22 22 22', '34 34 34 34'],
	28: ['344 244 243 243', '233 233 233 233', '355 354 354 344'],
	32: ['354 344 344 344', '233 233 233 233', '365 355 355 355'],
	36: ['355 355 354 344', '244 243 233 233', '466 466 365 355'],
};
const UPKEEP = { reed_skiff: 4, swallow_runner: 12, whale_barge: 20 };
const ship = (shipId, level = 0) => ({ shipId, upgrades: { upg_sail: level } });

describe('routes', () => {
	test('seven routes with DIST and REF_DAYS', () => {
		assert.deepEqual(Object.entries(data.routes.ROUTES).map(([id, r]) => [id, r.dist, r.refDays, r.ports.join('__')]), Object.entries(DAYS).map(([id, r]) => [id, r.dist, r.ref, id]));
	});
	test('126 cells of the day table, by travelDays and by tripQuote', () => {
		let cells = 0;
		for (const [id, row] of Object.entries(DAYS)) for (const phaseId of PHASE_IDS) for (const [i, shipId] of SHIP_IDS.entries()) for (const back of [0, 1]) {
			const ends = id.split('__'), [from, to] = back ? ends.reverse() : ends, want = Number(phaseId === 'phase_storm' ? row.storm[i] : row[phaseId === 'phase_south_wind' ? 'south' : 'north'][back][i]);
			const s = makeState({ ...all, ...ship(shipId), portId: from, day: DAY[phaseId], coins: 9999 }), q = routes.tripQuote(s, to), label = `${from} ${to} ${phaseId} ${shipId}`;
			assert.equal(routes.travelDays(from, to, phaseId, sys.ship.shipStats(s).speed), want, label);
			assert.deepEqual([q.routeId, q.days, q.upkeep, q.arriveDay, q.blocked], [id, want, want * UPKEEP[shipId], s.day + want, null], label);
			const r = done(s, 'voyage.castOff', { toPortId: to });
			assert.deepEqual([r.state.coins, r.state.voyage.days], [9999 - q.upkeep, want], `${label}: the map must show what is taken`);
			cells++;
		}
		assert.equal(cells, 126);
	});
	test('every cell of the sail upgrade table', () => {
		let cells = 0;
		for (const id of ROUTE_IDS) for (const [i, shipId] of SHIP_IDS.entries()) for (const level of [0, 1, 2, 3]) {
			const [from, to] = id.split('__'), { dist } = DAYS[id], want = SAIL[dist][i].split(' ')[level], { speed } = sys.ship.statsFor(shipId, { upg_hull: 0, upg_sail: level, upg_hold: 0, upg_cannon: 0 });
			const seen = { fair: 0, head: 0, cross: 0, storm: routes.travelDays(from, to, 'phase_storm', speed) };
			for (const [a, b] of [[from, to], [to, from]]) seen[calendar.windOf(a, b, 'phase_south_wind')] = routes.travelDays(a, b, 'phase_south_wind', speed);
			assert.equal(dist === 24 ? `${seen.cross}${seen.storm}` : `${seen.fair}${seen.head}${seen.storm}`, want, `${id} ${shipId} sail ${level}`);
			cells++;
		}
		assert.equal(cells, 84);
	});
	test('captain_ba_sau pays max(1, round(0.9 x fee)); reserve is the dearest open trip', () => {
		for (const shipId of SHIP_IDS) for (const day of Object.values(DAY)) for (const portId of PORT_IDS) {
			const of = captainId => makeState({ ...all, ...ship(shipId), captainId, day, portId, coins: 9999 }), mai = of('captain_mai'), sau = of('captain_ba_sau'), near = routes.neighbors(mai, portId);
			for (const to of near) assert.equal(routes.tripQuote(sau, to).upkeep, Math.max(1, Math.round(0.9 * routes.tripQuote(mai, to).upkeep)));
			for (const s of [mai, sau]) assert.equal(routes.voyageReserve(s), Math.max(...near.map(to => routes.tripQuote(s, to).upkeep)));
		}
		assert.equal(routes.voyageReserve(makeState()), 12, 'day 1 at lantern_wharf');
	});
	test('neighbours follow GLOSSARY route order and leave out closed ports', () => {
		assert.deepEqual(routes.neighbors(makeState(), 'lantern_wharf'), ['lotus_float', 'salt_dune']);
		assert.deepEqual(routes.neighbors(makeState(all), 'lantern_wharf'), ['lotus_float', 'salt_dune', 'blue_kiln', 'agar_bay']);
		assert.deepEqual(routes.neighbors(makeState(all), 'salt_dune'), ['lantern_wharf', 'lotus_float', 'agar_bay']);
	});
	test('no direct route: the first stop of the shortest open path', () => {
		const from = (portId, more = {}) => makeState({ ...all, portId, ...more });
		assert.deepEqual(refused(from('lotus_float'), 'voyage.castOff', { toPortId: 'agar_bay' }, 'noRoute').data, { viaPortId: 'lantern_wharf' }); // 50 beats 60
		assert.equal(routes.viaPort(from('blue_kiln'), 'salt_dune'), 'lantern_wharf'); // 46 beats 60
		assert.equal(routes.viaPort(from('blue_kiln'), 'agar_bay'), 'lantern_wharf');
		assert.equal(routes.viaPort(from('lotus_float'), 'salt_dune'), 'salt_dune');
		assert.equal(routes.viaPort(from('lotus_float'), 'lotus_float'), null);
		assert.equal(routes.viaPort(makeState({ portId: 'lotus_float' }), 'agar_bay'), null, 'closed');
		assert.equal(routes.travelDays('lotus_float', 'agar_bay', 'phase_storm', 10), Infinity);
	});
	test('wind that turns on the way: days stay, windTurnsTo and windByDay tell', () => {
		const s = makeState({ day: 9 }), q = routes.tripQuote(s, 'lotus_float'), r = done(s, 'voyage.castOff', { toPortId: 'lotus_float' });
		assert.deepEqual([q.days, q.wind, q.windTurnsTo], [3, 'head', 'phase_north_wind']); // days 10, 11, 12
		assert.deepEqual(event(r, 'voyageStarted').windByDay, [{ phaseId: 'phase_south_wind', wind: 'head' }, { phaseId: 'phase_north_wind', wind: 'fair' }, { phaseId: 'phase_north_wind', wind: 'fair' }]);
		assert.equal(r.state.voyage.phaseId, 'phase_south_wind');
		assert.equal(routes.tripQuote(makeState({ day: 7 }), 'lotus_float').windTurnsTo, null, 'arrives on day 10, still south wind');
		assert.equal(done(r.state, 'voyage.arrive').state.day, 12);
	});
});

describe('cast off', () => {
	test('refusals: unknown port, here, closed, no route, no upkeep', () => {
		for (const toPortId of ['atlantis', '', null, 3, 'lantern_wharf', '__proto__']) refused(makeState(), 'voyage.castOff', { toPortId }, 'invalid');
		refused(makeState(), 'voyage.castOff', { toPortId: 'blue_kiln' }, 'portLocked');
		refused(makeState({ portId: 'salt_dune' }), 'voyage.castOff', { toPortId: 'blue_kiln' }, 'portLocked');
		refused(makeState({ ...all, portId: 'salt_dune' }), 'voyage.castOff', { toPortId: 'blue_kiln' }, 'noRoute');
		refused(atSea(makeState(), 'lotus_float'), 'voyage.castOff', { toPortId: 'salt_dune' }, 'invalid');
	});
	test('5 coins, one sea_salt, fee 12: refused; allowed once the salt is sold', () => {
		const s = makeState({ coins: 5, cargo: { sea_salt: { qty: 1, cost: 5 } } });
		assert.equal(routes.tripQuote(s, 'lotus_float').upkeep, 12);
		refused(s, 'voyage.castOff', { toPortId: 'lotus_float' }, 'noUpkeep');
		const sold = done(s, 'market.sell', { goodId: 'sea_salt', qty: 1 }).state, r = done(sold, 'voyage.castOff', { toPortId: 'lotus_float' });
		assert.equal(r.state.coins, Math.max(0, sold.coins - 12));
	});
	test('no coins and no own goods: always sails, from every port, in every ship, phase and captain; coins end at 0', () => {
		const sealed = portId => ({ contractId: 'consign|x|1', templateId: 'contract_consign', fromPortId: portId, toPortId: portId === 'lantern_wharf' ? 'lotus_float' : 'lantern_wharf', goodId: 'sea_salt', qty: 1, slots: 1, sealed: true, rewardCoin: 30, trustDelta: 2, due: 400 });
		let n = 0;
		for (const quest of ['q_ch1_01', 'q_ch2_03']) for (const portId of PORT_IDS) for (const shipId of SHIP_IDS) for (const captainId of CAPTAIN_IDS) for (const day of Object.values(DAY)) for (const coins of [0, 1]) for (const consigned of [false, true]) {
			const s = makeState({ quest, portId, ...ship(shipId), captainId, day, coins, contracts: consigned ? [sealed(portId)] : [] });
			if (!sys.ports.isOpen(s, portId)) continue;
			for (const to of routes.neighbors(s, portId)) {
				assert.equal(routes.tripQuote(s, to).upkeep, coins, 'the fee shown is what is left');
				assert.equal(done(s, 'voyage.castOff', { toPortId: to }).state.coins, 0);
				n++;
			}
		}
		assert.ok(n > 1000, String(n));
	});
	test('order: visit trust, then the index, the fee and the encounter; the save is the state before all of it', () => {
		const s = makeState({ ...all, portId: 'agar_bay', visitTrade: 5000, voyageIndex: 4, encounterImmune: true, coins: 1000 }), before = structuredClone(s);
		const r = done(s, 'voyage.castOff', { toPortId: 'lantern_wharf' }), types = r.events.map(e => e.type);
		assert.ok(types.indexOf('trustChanged') >= 0 && types.indexOf('trustChanged') < types.indexOf('voyageStarted'), types.join());
		assert.deepEqual([r.state.voyageIndex, r.state.visitTrade, r.state.encounterImmune, r.state.day, r.state.portId], [5, 0, false, 1, 'agar_bay']);
		assert.deepEqual(r.persist, before);
	});
	test('the event carries the hold and the day of the encounter', () => {
		const s = makeState({ quest: 'q_ch1_03', coins: 500, cargo: { sea_salt: { qty: 4, cost: 20 } } }), r = done(s, 'voyage.castOff', { toPortId: 'salt_dune' }), e = event(r, 'voyageStarted');
		assert.deepEqual([e.holdUsed, e.hold, e.encounterDay], [sys.cargo.holdUsed(s), 20, r.state.voyage.encounter?.day ?? null]);
	});
	test('closing the tab at sea cannot reroll: same days, fee, enemy, prices and evade luck', () => {
		const rand = stream(77);
		let met = 0;
		for (let i = 0; i < 300; i++) {
			const s = randomState(rand, { voyage: null }), list = sys.voyage.actions['voyage.castOff'].list(s);
			if (!list.length) continue;
			const { toPortId } = list[Math.floor(rand() * list.length)], first = done(s, 'voyage.castOff', { toPortId });
			const again = done(JSON.parse(JSON.stringify(first.persist)), 'voyage.castOff', { toPortId });
			assert.deepEqual(again.state, first.state);
			assert.deepEqual(again.events, first.events);
			if (!first.state.voyage.encounter) continue;
			met++;
			const choose = state => done(done(state, 'voyage.meet').state, 'encounter.choose', { choiceId: 'enc_evade' });
			assert.deepEqual(choose(again.state), choose(first.state));
		}
		assert.ok(met > 20, `only ${met} encounters`);
	});
});

describe('at sea', () => {
	const base = makeState({ ...all, coins: 500 });
	test('an enemy ahead must be met; meet and arrive are refused elsewhere', () => {
		const ahead = atSea(base, 'lotus_float', 'sailing', 'reef_raider');
		refused(ahead, 'voyage.arrive', {}, 'invalid');
		refused(ahead, 'voyage.resume', {}, 'invalid');
		assert.deepEqual(sys.voyage.actions['voyage.arrive'].list(ahead), []);
		const r = done(ahead, 'voyage.meet');
		assert.equal(r.state.voyage.leg, 'encounter');
		assert.equal(r.persist, null);
		assert.deepEqual(event(r, 'encounterStarted'), { type: 'encounterStarted', enemyId: 'reef_raider', isBoss: false, day: ahead.voyage.encounter.day });
		for (const type of ['voyage.meet', 'voyage.arrive', 'voyage.resume']) refused(r.state, type, {}, 'invalid');
		const calm = atSea(base, 'lotus_float');
		for (const type of ['voyage.meet', 'voyage.resume']) refused(calm, type, {}, 'invalid');
		for (const type of ['voyage.meet', 'voyage.resume', 'voyage.arrive']) refused(base, type, {}, 'invalid');
	});
	test('parley: the same voyage goes on and lands on the promised day', () => {
		const s = done(done(atSea(base, 'lotus_float', 'sailing', 'reef_raider'), 'voyage.meet').state, 'encounter.choose', { choiceId: 'enc_parley' }).state;
		assert.equal(s.voyage.leg, 'sailing');
		refused(s, 'voyage.meet', {}, 'invalid');
		const r = done(s, 'voyage.arrive');
		assert.deepEqual([r.state.portId, r.state.day, r.state.voyage], ['lotus_float', 1 + s.voyage.days, null]);
	});
	test('resume after a battle: on to the port when won, back home when lost or turned away by the boss', () => {
		const from = { ...base, portId: 'salt_dune' };
		for (const [outcome, enemy, trip, returning] of [['win', 'reef_raider', {}, false], ['timeout', 'reef_raider', {}, false], ['lose', 'reef_raider', { landPortId: 'salt_dune', towed: true }, true], ['escape', 'black_wave_flagship', { landPortId: 'salt_dune', turnedBack: true }, true]]) {
			const s = atSea(from, 'agar_bay', 'result', { enemyId: enemy, outcome, choiceId: 'enc_fight' }, trip), r = done(s, 'voyage.resume');
			assert.equal(r.state.voyage.leg, returning ? 'returning' : 'sailing', outcome);
			assert.deepEqual(event(r, 'voyageResumed'), { type: 'voyageResumed', enemyId: enemy, isBoss: enemy === 'black_wave_flagship', outcome, returning });
			const home = done(r.state, 'voyage.arrive'), e = event(home, 'arrived');
			assert.deepEqual([home.state.portId, home.state.day, e.towed, e.turnedBack], [returning ? 'salt_dune' : 'agar_bay', 1 + s.voyage.days, Boolean(trip.towed), Boolean(trip.turnedBack)], outcome);
		}
		refused(atSea(from, 'agar_bay', 'result', 'reef_raider'), 'voyage.resume', {}, 'invalid');
	});
	test('evading the boss turns the ship round: home port, full days, nothing refunded', () => {
		const s = atSea({ ...base, portId: 'salt_dune' }, 'agar_bay', 'encounter', 'black_wave_flagship'), r = done(s, 'encounter.choose', { choiceId: 'enc_evade' });
		assert.deepEqual([r.state.voyage.leg, r.state.voyage.landPortId, r.state.voyage.turnedBack], ['returning', 'salt_dune', true]);
		const home = done(r.state, 'voyage.arrive').state;
		assert.deepEqual([home.portId, home.day, home.coins], ['salt_dune', 1 + s.voyage.days, 500]);
	});
	test('arrival: due today is kept, one day late is missed; ledger noted, visit reset; saved', () => {
		const parcel = due => ({ contractId: `a${due}`, templateId: 'contract_deliver', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', goodId: 'sea_salt', qty: 2, slots: 2, sealed: true, rewardCoin: 40, trustDelta: 5, due });
		const s = atSea({ ...base, rumorHeard: true, visitTrade: 9, contracts: [parcel(4), parcel(3)] }, 'lotus_float'), r = done(s, 'voyage.arrive'), types = r.events.map(e => e.type);
		assert.equal(s.voyage.days, 3);
		assert.deepEqual([event(r, 'contractCompleted').contractId, event(r, 'contractFailed').contractId], ['a4', 'a3']);
		assert.ok(types[0] === 'arrived' && types.indexOf('contractCompleted') < types.indexOf('contractFailed'), types.join());
		assert.deepEqual([r.state.contracts, r.state.rumorHeard, r.state.visitTrade], [[], false, 0]);
		assert.equal(Object.values(r.state.ledger.lotus_float).filter(c => c.day === 4 && c.source === 'seen').length, 10);
		assert.deepEqual(r.persist, r.state);
	});
	test('late debt is charged after the contracts', () => {
		const s = atSea({ ...base, debts: { lantern_wharf: { principal: 100, amount: 105, due: 2, latePenalties: 0, day: 1 } } }, 'lotus_float'), types = done(s, 'voyage.arrive').events.map(e => e.type);
		assert.ok(types.includes('debtOverdue'), types.join());
	});
	test('200 random steps keep the invariants; there is always a way to cast off', () => {
		const rand = stream(5), { actions } = sys.voyage;
		let s = randomState(rand), sailed = 0;
		for (let i = 0; i < 200; i++) {
			if (!s.voyage) {
				let trips = actions['voyage.castOff'].list(s);
				if (!trips.length) { for (const [goodId, { qty }] of Object.entries(s.cargo)) s = done(s, 'market.sell', { goodId, qty }).state; trips = actions['voyage.castOff'].list(s); }
				assert.ok(trips.length, JSON.stringify(s));
				s = act(s, 'voyage.castOff', { toPortId: trips[Math.floor(rand() * trips.length)].toPortId }).state;
				sailed++;
			} else if (s.voyage.leg === 'encounter') s = done(s, 'encounter.choose', { choiceId: 'enc_parley' }).state;
			else s = done(s, sys.voyage.enemyAhead(s.voyage) ? 'voyage.meet' : 'voyage.arrive').state;
		}
		assert.ok(sailed > 50);
	});
});

describe('timing and texts of the screens', () => {
	const trip = (days, encounter = null, more = {}) => ({ days, encounter: encounter && { outcome: null, ...encounter }, leg: 'sailing', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', landPortId: 'lotus_float', ...more });
	test('2.4 to 4.2 s; each day an equal share; reduced motion 1.0 to 1.8 s', () => {
		assert.deepEqual([1, 2, 3, 5, 6, 8, 9].map(d => legPlan(trip(d), false).totalMs), [2400, 2400, 2700, 3300, 3600, 4200, 4200]);
		assert.deepEqual([1, 2, 4, 8].map(d => legPlan(trip(d), true).totalMs), [1000, 1000, 1300, 1800]);
		for (const reduced of [false, true]) for (let d = 1; d <= 9; d++) {
			const p = legPlan(trip(d), reduced), seen = new Set();
			for (let ms = 0; ms <= p.totalMs; ms += 5) seen.add(p.dayAt(ms));
			assert.deepEqual([...seen], Array.from({ length: d + 1 }, (_, i) => i), `${d} days`);
			assert.equal(p.meetAtMs, null);
		}
	});
	test('the enemy waits in the middle of its day; the rest of the trip skips the launch and lasts at least 700 ms', () => {
		const p = legPlan(trip(3, { day: 2 }), false), day = 1600 / 3;
		assert.equal(p.meetAtMs, 600 + 1.5 * day);
		assert.equal(p.dayAt(p.meetAtMs), 2);
		const rest = legPlan(trip(3, { day: 2, outcome: 'win' }), false);
		assert.deepEqual([rest.meetAtMs, rest.sailMs, rest.totalMs, rest.dayAt(0), rest.dayAt(rest.totalMs)], [null, 1.5 * day, 1.5 * day + 500, 2, 3]);
		assert.equal(legPlan(trip(1, { day: 1, outcome: 'passed' }), false).sailMs, 700);
		assert.equal(legPlan(trip(3, { day: 2, outcome: 'lose' }, { leg: 'returning' }), false).dayAt(1e9), 3);
	});
	test('numbers of the screen, from the event and from the state alone', () => {
		const s = makeState({ day: 9, coins: 100, cargo: { sea_salt: { qty: 3, cost: 9 } } }), r = done(s, 'voyage.castOff', { toPortId: 'lotus_float' });
		const live = voyageFacts(r.state, r.events), bare = voyageFacts(r.state, []);
		assert.deepEqual([live.upkeep, bare.upkeep], [12, null]);
		assert.deepEqual({ ...live, upkeep: null }, bare);
		assert.deepEqual([live.used, live.hold, live.winds.length], [sys.cargo.holdUsed(r.state), 20, 3]);
	});
	test('hold weight, GAME_FEEL 6.3', () => {
		assert.deepEqual(loadLook(0, 20), { load: 0, sink: 2, tilt: 3.2, period: 2000, wake: 24, thick: 2, crates: 0 });
		assert.deepEqual(loadLook(20, 20), { load: 1, sink: 14, tilt: 1.2, period: 3400, wake: 68, thick: 5, crates: 4 });
		assert.deepEqual([loadLook(5, 0).load, loadLook(1, 20).crates, loadLook(30, 20).load], [0, 1, 1]);
	});
	test('arrow keys reach every port of the map', () => {
		const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
		for (const start of PORT_IDS) {
			const seen = new Set([start]);
			for (const at of seen) for (const key of KEYS) { const to = portTowards(at, key); if (to) seen.add(to); }
			assert.equal(seen.size, 5, start);
		}
		assert.equal(portTowards('blue_kiln', 'ArrowRight'), 'lantern_wharf');
		assert.equal(portTowards('blue_kiln', 'ArrowUp'), null);
	});
	test('contract warning and port labels', () => {
		const s = makeState({ contracts: [6, 3, 5].map(due => ({ contractId: `c${due}`, due, toPortId: 'lotus_float', goodId: 'sea_salt', qty: 1, sealed: true })) });
		assert.deepEqual([lateContracts(s, 'lotus_float', 6), lateContracts(s, 'lotus_float', 3)].map(list => list.map(c => c.due)), [[3, 5], []]);
		const i18n = createI18n('en', Object.values(TEXT)), of = (state, id) => portLabel(i18n, state, id);
		const open = makeState({ ...all, portId: 'lotus_float' });
		assert.equal(of(open, 'lotus_float'), 'Lotus Float, You are here');
		assert.equal(of(open, 'agar_bay'), 'Agar Bay, No direct route. Go via Lantern Wharf.');
		assert.equal(of(makeState(), 'blue_kiln'), 'Blue Kiln, Locked');
		assert.equal(of(makeState(), 'lotus_float'), 'Lotus Float, 3 days, Headwind, Risk: Low');
		assert.equal(of(makeState({ day: 21 }), 'lotus_float'), 'Lotus Float, 3 days, Storm Season, Risk: Low');
	});
	test('fx has what the screens call', () => { for (const k of ['motion', 'reduced']) assert.equal(typeof fx[k], 'function'); });
});

describe('contracts that a trip spoils', () => {
	const { earliestArrival, travelDays, neighbors, tripQuote } = routes, first = (s, from, to, day) => earliestArrival(s, from, to, day) ?? Infinity;
	const deal = (toPortId, due, more = {}) => ({ contractId: `${toPortId}${due}`, templateId: 'contract_procure', fromPortId: 'lantern_wharf', toPortId, goodId: 'pearls', qty: 3, slots: 0, sealed: false, rewardCoin: 545, trustDelta: 8, due, ...more }), sealed = { templateId: 'contract_deliver', sealed: true, slots: 2 };
	const at = more => makeState({ quest: 'q_ch1_03', day: 18, tutorialOff: true, cargo: { pearls: { qty: 3, cost: 300 } }, ...more }), late = (s, id) => lateContracts(s, id, tripQuote(s, id).arriveDay).map(c => c.contractId);
	test('earliestArrival: every chain of trips tried by hand gives the same; same port = same day; closed port = null', () => {
		let legs = 0;
		for (const quest of ['q_ch1_01', 'q_ch1_03', 'q_ch2_03']) for (const shipId of SHIP_IDS) for (const day of [1, 8, 10, 18, 20, 27]) {
			const s = makeState({ quest, shipId, day }), { speed } = sys.ship.shipStats(s), open = sys.ports.openPorts(s);
			const walk = (from, today, to, latest) => (today > latest ? Infinity : from === to ? today : Math.min(...neighbors(s, from).map(id => walk(id, today + travelDays(from, id, calendar.phaseOf(today), speed), to, latest))));
			for (const from of open) for (const to of PORT_IDS) {
				const got = earliestArrival(s, from, to, day);
				if (!open.includes(to)) { assert.equal(got, null); continue; }
				assert.equal(got, walk(from, day, to, got), `${quest} ${shipId} ${day} ${from} ${to}`);
				if (from === to) assert.equal(got, day); else if (!routes.routeBetween(from, to)) legs++;
			}
		}
		assert.ok(legs > 50, 'trips of several legs were among them');
		assert.equal(earliestArrival(makeState(), 'lantern_wharf', 'moon', 1), null);
	});
	test('the case of the first player: Pearls for Lotus Float due day 26, story port Blue Kiln', () => {
		const s = at({ contracts: [deal('lotus_float', 26)] }), later = at({ contracts: [deal('lotus_float', 27)] });
		assert.deepEqual([tripQuote(s, 'blue_kiln').arriveDay, earliestArrival(s, 'blue_kiln', 'lotus_float', 22)], [22, 27]);
		assert.deepEqual([late(s, 'blue_kiln'), late(s, 'lotus_float'), late(s, 'salt_dune')], [['lotus_float26'], [], []]);
		assert.deepEqual([firstChoice(s), firstChoice(s, 'blue_kiln'), firstChoice(s, 'salt_dune')], ['lotus_float', 'lotus_float', 'salt_dune']);
		assert.deepEqual([late(later, 'blue_kiln'), firstChoice(later)], [[], 'blue_kiln'], 'one more day is enough');
		const empty = at({ cargo: {}, contracts: [deal('lotus_float', 26)] }), shop = firstChoice(empty);
		assert.ok(data.goods.GOODS.pearls.soldAt.includes(shop), 'nothing aboard: the way leads over a port that sells them');
		assert.deepEqual([late(empty, shop), late(empty, 'blue_kiln')], [[], ['lotus_float26']]);
	});
	test('a port that a card asks for gives way like the story port; it stays when as many contracts can be kept', () => {
		const salt = (due, more = {}) => deal('lotus_float', due, { goodId: 'sea_salt', ...more }), s = at({ day: 15, portId: 'blue_kiln', cargo: { sea_salt: { qty: 3, cost: 30 } }, contracts: [salt(18)] });
		assert.notEqual(sys.quests.objective(s)?.portId, 'lantern_wharf', 'asked for by a card, not the story port');
		assert.deepEqual([late(s, 'lantern_wharf'), late(s, 'lotus_float')], [['lotus_float18'], []]);
		assert.deepEqual([firstChoice(s, 'lantern_wharf'), firstChoice(s, 'lotus_float'), firstChoice({ ...s, contracts: [] }, 'lantern_wharf')], ['lotus_float', 'lotus_float', 'lantern_wharf']);
		const home = due => ({ ...s, contracts: [salt(18), deal('lantern_wharf', due, sealed)] });
		assert.equal(firstChoice(home(30), 'lantern_wharf'), 'lotus_float', 'a contract there that can wait does not hold the choice');
		const by = tripQuote(s, 'lantern_wharf').arriveDay, both = { ...s, contracts: [salt(by + 1), deal('lantern_wharf', by, sealed)] };
		assert.deepEqual([late(both, 'lantern_wharf').length, firstChoice(both, 'lantern_wharf')], [1, 'lantern_wharf'], 'the most urgent one does');
	});
	test('no contracts: the story port as before', () => {
		assert.deepEqual([firstChoice(at({})), firstChoice(at({}), 'blue_kiln'), firstChoice(at({}), 'moon'), late(at({}), 'blue_kiln')], ['blue_kiln', 'blue_kiln', 'blue_kiln', []]);
		assert.equal(firstChoice(makeState({ quest: null, tutorialOff: true })), null);
	});
	test('a contract at the port of the trip, or at the port the ship is in', () => {
		const there = at({ contracts: [deal('blue_kiln', 22)] }), here = at({ contracts: [deal('lantern_wharf', 24)] });
		assert.deepEqual([late(there, 'blue_kiln'), late(at({ contracts: [deal('blue_kiln', 21)] }), 'blue_kiln')], [[], ['blue_kiln21']], 'on the last day it is kept, a day later it ran out on the way');
		assert.equal(firstChoice(there), 'blue_kiln');
		assert.deepEqual([late(here, 'blue_kiln'), late(here, firstChoice(here))], [['lantern_wharf24'], []], 'a trip that is back in time is chosen');
		const today = at({ contracts: [deal('lantern_wharf', 18)] });
		assert.deepEqual([firstChoice(today), ...neighbors(today, 'lantern_wharf').flatMap(id => late(today, id))], ['blue_kiln', ...neighbors(today, 'lantern_wharf').map(() => 'lantern_wharf18')], 'every trip loses it: the story port, with the warning');
	});
	test('a contract that is lost already is shown only when it runs out on the way, and does not move the choice', () => {
		const s = at({ contracts: [deal('lotus_float', 19)] }), days = at({ shipId: 'whale_barge', contracts: [deal('blue_kiln', 22)] });
		assert.deepEqual([late(s, 'blue_kiln'), firstChoice(s)], [['lotus_float19'], 'blue_kiln']);
		assert.deepEqual([tripQuote(days, 'blue_kiln').arriveDay, late(days, 'blue_kiln'), late(days, 'salt_dune')], [23, ['blue_kiln22'], []]);
	});
	test('several legs: only the trips that still fit are free of a warning', () => {
		const s = at({ quest: 'q_ch2_03', portId: 'lotus_float' }), by = earliestArrival(s, 'lotus_float', 'agar_bay', 18), tight = { ...s, contracts: [deal('agar_bay', by, sealed)] }, near = neighbors(s, 'lotus_float'), good = near.filter(id => !late(tight, id).length);
		assert.ok(by > 18 && !routes.routeBetween('lotus_float', 'agar_bay'));
		assert.ok(good.length && good.length < near.length, good.join());
		for (const id of good) assert.equal(earliestArrival(tight, id, 'agar_bay', tripQuote(tight, id).arriveDay), by);
	});
	/** The most contracts one route keeps, by trying every trip and every hand-over; written without a look at bestRoute(). */
	const brute = (s, list, port = s.portId, day = s.day) => {
		const { speed } = sys.ship.shipStats(s), spare = g => Math.max(0, (s.cargo[g]?.qty ?? 0) - (sys.quests.questNeed(s, g)?.n ?? 0)), seen = new Map();
		const go = (here, today, left, stock, shops) => {
			left = left.filter(c => today <= c.due);
			if (!left.length) return 0;
			const bought = [...new Set([...shops, ...left.map(c => c.goodId).filter(g => data.goods.GOODS[g].soldAt.includes(here))])].sort(), key = JSON.stringify([here, today, left.map(c => c.contractId), stock, bought]);
			if (seen.has(key)) return seen.get(key);
			let best = 0;
			for (const c of left) if (c.toPortId === here) {
				const rest = left.filter(x => x !== c);
				if (c.sealed || bought.includes(c.goodId)) best = Math.max(best, 1 + go(here, today, rest, stock, bought));
				else if (stock[c.goodId] >= c.qty) best = Math.max(best, 1 + go(here, today, rest, { ...stock, [c.goodId]: stock[c.goodId] - c.qty }, bought));
			}
			for (const id of neighbors(s, here)) best = Math.max(best, go(id, today + travelDays(here, id, calendar.phaseOf(today), speed), left, stock, bought));
			seen.set(key, best);
			return best;
		};
		return go(port, day, list, Object.fromEntries(list.filter(c => !c.sealed).map(c => [c.goodId, spare(c.goodId)])), []);
	};
	test('goods still to be bought: the story port gives way to the port that sells them, and both trips say what they cost', () => {
		const s = at({ cargo: {}, day: 1, contracts: [deal('lantern_wharf', 9, { goodId: 'blue_ceramics' })], quest: 'q_ch1_03' }), goal = sys.quests.objective(s).portId;
		const other = neighbors(s, 'lantern_wharf').find(id => !data.goods.GOODS.blue_ceramics.soldAt.includes(id));
		assert.equal(goal, 'blue_kiln');
		assert.deepEqual([firstChoice(s), firstChoice(s, other), late(s, other).length, late(s, 'blue_kiln').length], ['blue_kiln', 'blue_kiln', 1, 0]);
	});
	test('goods on sale only here and not bought: every trip warns; once aboard the warnings go', () => {
		const s = at({ portId: 'blue_kiln', day: 1, cargo: {}, contracts: [deal('lantern_wharf', 5, { goodId: 'blue_ceramics' })] });
		assert.ok(neighbors(s, 'blue_kiln').every(id => late(s, id).length === 1));
		assert.ok(PORT_IDS.includes(firstChoice(s, 'lantern_wharf')));
		assert.deepEqual(late({ ...s, cargo: { blue_ceramics: { qty: 3, cost: 90 } } }, 'lantern_wharf'), []);
	});
	test('two contracts in opposite directions: the trip to one names the other', () => {
		const s = at({ day: 30, shipId: 'swallow_runner', cargo: {}, contracts: [deal('blue_kiln', 32, sealed), deal('salt_dune', 32, sealed)] });
		assert.deepEqual([late(s, 'blue_kiln'), late(s, 'salt_dune')], [['salt_dune32'], ['blue_kiln32']]);
	});
	test('500 states against brute force: what is named, and where the map opens', () => {
		const rand = stream(77), pick = list => list[Math.floor(rand() * list.length)], seen = { story: 0, way: 0, all: 0, none: 0, hopeless: 0, together: 0 }, goods = ['pearls', 'blue_ceramics', 'lotus_silk', 'sea_salt', 'agarwood'];
		for (let i = 0; i < 500; i++) {
			const quest = pick(['q_ch1_03', 'q_ch2_01', 'q_ch2_03']), open = sys.ports.openPorts(makeState({ quest })), portId = pick(open), day = 1 + Math.floor(rand() * 28);
			const s = at({ quest, portId, day, shipId: pick(SHIP_IDS), cargo: Object.fromEntries(goods.filter(() => rand() < 0.3).map(g => [g, { qty: 3, cost: 300 }])), contracts: Array.from({ length: Math.floor(rand() * 4) }, (_, n) => deal(pick(open), day + Math.floor(rand() * 15), { contractId: `c${n}`, goodId: pick(goods), ...(rand() < 0.4 ? sealed : {}) })) });
			const list = s.contracts, here = brute(s, list), near = neighbors(s, portId), from = Object.fromEntries(near.map(id => [id, brute(s, list, id, tripQuote(s, id).arriveDay)])), most = Math.max(...Object.values(from)), say = `state ${i}`;
			for (const id of near) {
				const land = tripQuote(s, id).arriveDay, named = late(s, id), must = list.filter(c => c.due < land || (brute(s, [c]) && !brute(s, [c], id, land))).map(c => c.contractId);
				for (const c of must) assert.ok(named.includes(c), `${say} ${id}`);
				assert.ok(named.filter(c => brute(s, [list.find(x => x.contractId === c)])).length >= here - from[id], `${say} ${id}: as many are named as drop out`);
				if (from[id] === here) assert.equal(named.length, must.length, `${say} ${id}: nothing drops out`);
				for (const c of list) if (!brute(s, [c]) && c.due >= land) { seen.hopeless++; assert.ok(!named.includes(c.contractId), `${say} ${id}: it was impossible before`); }
				if (named.length > must.length) seen.together++;
			}
			const goal = sys.quests.objective(s)?.portId, asked = pick([undefined, ...near]), start = asked ?? goal, chosen = firstChoice(s, asked);
			if (!near.includes(start)) { assert.equal(chosen, null); continue; }
			assert.equal(from[chosen], most, say);
			if (from[start] === most) { assert.equal(chosen, start, say); seen.story++; } else seen.way++;
			if (here > most) seen.all++;
			if (list.length && !here) seen.none++;
		}
		for (const [kind, n] of Object.entries(seen)) assert.ok(n > 5, `${kind}: ${n}`);
	});
});

const chrome = await launch().catch(() => null);
describe('the sea map in Chrome', { skip: chrome ? false : 'no Chrome' }, () => {
	let site, page;
	const port = '[role=radio][data-port=lotus_float]';
	/** Real key press: `text` makes the browser activate the focused button, as a keyboard does. */
	const press = async (code, repeat = false) => {
		const enter = code !== 'Space', base = { code, key: enter ? 'Enter' : ' ', windowsVirtualKeyCode: enter ? 13 : 32, text: enter ? '\r' : ' ' };
		await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...base });
		if (repeat) for (let i = 0; i < 3; i++) await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', autoRepeat: true, ...base });
		await page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base, text: undefined });
	};
	const now = () => page.eval(`JSON.stringify([Boolean(__hh.getState().voyage), __hh.getState().coins, document.activeElement.dataset.port ?? document.activeElement.dataset.tut ?? ''])`).then(JSON.parse);
	/** The map with lotus_float focused, and chosen unless `picked` is false; the presses that led here are long past. */
	const open = async (picked = true) => {
		page = await chrome.page({ width: 360, height: 640 });
		await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_sea_map`);
		await page.until('window.__hh && __hh.ready.then(() => true)');
		await page.eval(`__hh.setState(${JSON.stringify(makeState({ coins: 500, tutorialOff: true }))}); ${picked ? `document.querySelector('${port}').click();` : `document.querySelector('[role=radio][data-port=salt_dune]').click();`} document.querySelector('${port}').focus()`);
		await sleep(450);
	};
	before(async () => { site = await serve(); });
	after(async () => { await chrome.close(); await site.close(); });
	afterEach(() => page.close());

	for (const code of ['Enter', 'NumpadEnter']) {
		test(`${code} twice, or held, only goes to Cast off; a calm press after that sails and pays once`, async () => {
			await open();
			await press(code, true);
			await press(code);
			assert.deepEqual(await now(), [false, 500, 'map-depart']);
			await sleep(450);
			await press(code);
			await sleep(100);
			assert.deepEqual((await now()).slice(0, 2), [true, 488]);
			assert.deepEqual(page.problems, []);
		});
	}
	test('Enter three times on a port that is not chosen yet does not sail', async () => {
		await open(false);
		for (let i = 0; i < 3; i++) await press('Enter');
		assert.deepEqual((await now()).slice(0, 2), [false, 500]);
	});
	test('Space chooses the port and stays there, however often; on Cast off a calm Space sails', async () => {
		await open(false);
		for (let i = 0; i < 3; i++) await press('Space');
		assert.deepEqual(await now(), [false, 500, 'lotus_float']);
		await press('Enter');
		await sleep(450);
		await press('Space');
		await sleep(100);
		assert.deepEqual((await now()).slice(0, 2), [true, 488]);
	});
	const INFO = `JSON.stringify([...document.querySelectorAll('.info > p')].map(p => [p.textContent, p.className]))`, rowsOf = async state => { await page.eval(`__hh.setState(${JSON.stringify(state)})`); return JSON.parse(await page.eval(INFO)); };
	const parcel = (more = {}) => ({ contractId: `c${more.due}${more.fromPortId ?? ''}`, templateId: 'contract_deliver', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', goodId: 'sea_salt', qty: 2, slots: 2, sealed: true, rewardCoin: 90, trustDelta: 5, due: 9, ...more });
	test('trip profit is less upkeep, signed and coloured: small loss, zero, profit', async () => {
		const ship = cost => makeState({ quest: null, coins: 500, tutorialOff: true, cargo: { fish_sauce: { qty: 12, cost } }, ledger: { lotus_float: { fish_sauce: { sell: 26, day: 1, source: 'seen' } } } }), plain = routes.tripQuote(ship(0), 'lotus_float');
		assert.ok(plain.upkeep > 3 && plain.cargoResult > plain.upkeep + 9);
		await open();
		// Each cost is chosen so that the trip nets exactly this much; the first two would look like a profit before upkeep.
		for (const [net, text, tone] of [[-3, '\u22123', 'total bad'], [0, '0', 'total '], [9, '+9', 'total good']]) {
			const state = ship(plain.cargoResult - plain.upkeep - net);
			assert.equal(routes.tripQuote(state, 'lotus_float').cargoResult, net + plain.upkeep, 'the quote itself stays before upkeep');
			assert.deepEqual((await rowsOf(state)).at(-1), [`Estimated trip profit, upkeep paid: ${text}`, tone]);
		}
	});
	test('a sealed contract with nothing else to sell: the reward, then reward less upkeep; nothing to earn: no figure', async () => {
		const at = contracts => makeState({ quest: null, coins: 500, tutorialOff: true, contracts });
		await open();
		const { upkeep, cargoResult } = routes.tripQuote(at([parcel()]), 'lotus_float');
		assert.equal(cargoResult, null);
		assert.deepEqual((await rowsOf(at([parcel()]))).slice(-2), [['Contract reward here: +90', ''], [`Estimated trip profit, upkeep paid: +${90 - upkeep}`, 'total good']]);
		for (const contracts of [[], [parcel({ toPortId: 'salt_dune' })], [parcel({ due: 2 })]]) assert.ok(!(await rowsOf(at(contracts))).some(([text]) => /profit|reward/.test(text)), JSON.stringify(contracts));
	});
	test('every late contract has its own warning, with the Trust that is really lost', async () => {
		await open();
		const state = makeState({ quest: null, coins: 500, tutorialOff: true, trust: { lantern_wharf: 3, salt_dune: 40 }, contracts: [parcel({ due: 3, fromPortId: 'salt_dune', toPortId: 'blue_kiln', goodId: 'fish_sauce' }), parcel({ due: 2 }), parcel({ due: 4 })] });
		assert.equal(routes.tripQuote(state, 'lotus_float').arriveDay, 4);
		assert.deepEqual((await rowsOf(state)).filter(([, tone]) => tone === 'warn').map(([text]) => text), ['Too late: Kiln Salt for Lotus Float. Trust at Lantern Wharf \u22123', 'Too late: First-Press Fish Sauce for Blue Kiln. Trust at Salt Dune \u22128']);
	});
	test('three late contracts and 40% longer text: Cast off and the total stay in view in all five frames', async () => {
		const state = makeState({ quest: null, coins: 500, tutorialOff: true, cargo: { fish_sauce: { qty: 5, cost: 60 } }, ledger: { lotus_float: { fish_sauce: { sell: 26, day: 1, source: 'seen' } } }, contracts: [1, 2, 3].map(due => parcel({ due })) });
		for (const [width, height] of FRAMES) {
			page = await chrome.page({ width, height });
			await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&pseudo=1&screen=screen_sea_map&fx=0`);
			await page.until('window.__hh && __hh.ready.then(() => true)');
			await page.eval(`__hh.setState(${JSON.stringify(state)}); document.querySelector('${port}').click()`);
			const seen = JSON.parse(await page.eval(`(() => { const b = document.querySelector('[data-tut=map-depart]'), r = b.getBoundingClientRect(); return JSON.stringify({ total: (() => { const e = document.querySelector('.info > .total'), q = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(q.x + 20, q.y + 3)) && e.contains(document.elementFromPoint(q.x + 20, q.bottom - 3)); })(), rows: document.querySelectorAll('.info > .warn').length, tall: r.height >= 44, top: b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 3)), bottom: b.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 3)) }); })()`));
			assert.deepEqual(seen, { total: true, rows: 3, tall: true, top: true, bottom: true }, `${width}x${height}`);
			if (width !== FRAMES.at(-1)[0] || height !== FRAMES.at(-1)[1]) await page.close();
		}
	});
	test('the first player opens the map: Lotus Float is chosen and Blue Kiln warns before the trip; the quest card does the same', async () => {
		const state = makeState({ quest: 'q_ch1_03', day: 18, coins: 500, tutorialOff: true, cargo: { pearls: { qty: 3, cost: 300 } }, contracts: [parcel({ goodId: 'pearls', qty: 3, slots: 0, sealed: false, templateId: 'contract_procure', rewardCoin: 545, due: 26 })] });
		const chosen = `document.querySelector('[role=radio][aria-checked=true]')?.dataset.port ?? null`, warn = `[...document.querySelectorAll('.info > .warn')].map(e => e.textContent).join('|')`;
		page = await chrome.page({ width: 360, height: 640 });
		await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=en&screen=screen_port&fx=0`);
		await page.until('window.__hh && __hh.ready.then(() => true)');
		for (const params of ['{}', `{ portId: 'blue_kiln' }`]) {
			await page.eval(`__hh.setState(${JSON.stringify(state)}); __hh.goTo('screen_port'); __hh.goTo('screen_sea_map', ${params})`);
			await sleep(200);
			assert.deepEqual([await page.eval(chosen), await page.eval(warn)], ['lotus_float', ''], params);
			await page.eval(`document.querySelector('[role=radio][data-port=blue_kiln]').click()`);
			assert.match(await page.eval(warn), /^Too late: .+ for Lotus Float\. Trust at Lantern Wharf /);
		}
		assert.deepEqual(page.problems, []);
	});
	test('three warnings, every language: the trip profit and Cast off are in view', async () => {
		const state = makeState({ quest: null, coins: 500, tutorialOff: true, trust: 40, cargo: { fish_sauce: { qty: 5, cost: 60 } }, ledger: { blue_kiln: { fish_sauce: { sell: 26, day: 1, source: 'seen' } } }, contracts: [parcel({ due: 7, toPortId: 'lotus_float' }), parcel({ due: 7, toPortId: 'salt_dune', fromPortId: 'agar_bay' }), parcel({ due: 7, toPortId: 'agar_bay', fromPortId: 'salt_dune' })] }), wrong = [];
		page = await chrome.page({ width: 318, height: 478 });
		for (const lang of ['en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko', 'en&pseudo=1']) {
			await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&lang=${lang}&screen=screen_sea_map&fx=0`);
			await page.until('window.__hh && __hh.ready.then(() => true)');
			await page.eval(`__hh.setState(${JSON.stringify(state)}); document.querySelector('[role=radio][data-port=blue_kiln]').click()`);
			for (const [width, height] of [[318, 478], [360, 640], [740, 312]]) {
				await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
				await sleep(60);
				const seen = await page.eval(`(() => { const open = e => { const q = e.getBoundingClientRect(); return [q.y + 3, q.bottom - 3].every(y => e.contains(document.elementFromPoint(q.x + 20, y))); }; return JSON.stringify([innerWidth, document.querySelectorAll('.info > .warn').length, open(document.querySelector('.info > .total')), open(document.querySelector('[data-tut=map-depart]'))]); })()`);
				if (seen !== `[${width},3,true,true]`) wrong.push(`${width}x${height} ${lang} ${seen}`);
			}
		}
		assert.deepEqual(wrong, []);
	});
});
