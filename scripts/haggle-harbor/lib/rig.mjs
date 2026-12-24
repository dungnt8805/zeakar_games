// Owned by QA. Shared parts of the G3 tests of one stream. Own stub = failed test; a stub of another stream = the test is
// skipped by name and moves to G4. Expected values come from lib/model.mjs, never from the game.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { code, doc, load, packed, SHARE_KB } from './paths.mjs';
import * as M from './model.mjs';

const G = 'public/playable/haggle-harbor/';
export const ownership = doc('tech/DEV_STREAMS.md').split('```ownership')[1].split('```')[0].trim().split(/\r?\n/).map(l => l.split(': '));
export const filesOf = n => ownership.filter(([s, p]) => s === `S${n}` && p.startsWith(G)).map(([, p]) => p.slice(G.length));
const ownerOf = file => ownership.find(([, p]) => p === G + file)?.[0] ?? 'S1';

/** Modules most rules lean on, by kind. */
export const PRICES = ['sys/calendar', 'data/calendar', 'sys/trust', 'data/trust', 'sys/ports', 'data/ports', 'data/goods', 'data/quests'];
export const PORT_RULES = [...PRICES, 'sys/cargo', 'sys/market', 'sys/ship', 'data/ships', 'sys/routes', 'data/routes', 'data/captains', 'sys/quests', 'sys/ledger', 'sys/contracts'];
export const SEA_RULES = [...PORT_RULES, 'sys/voyage', 'sys/encounter', 'sys/battle', 'data/enemies', 'data/skills'];
const SYS = ['cargo', 'market', 'trust', 'contracts', 'rumors', 'ship', 'calendar', 'routes', 'voyage', 'battle', 'encounter', 'quests', 'tutorial', 'ports', 'ledger', 'save'];
const DATA = ['calendar', 'captains', 'enemies', 'goods', 'ports', 'quests', 'routes', 'ships', 'skills', 'trust'];
/** sys.market, data.goods, core.game ... of the game. */
export const sys = Object.fromEntries(await Promise.all(SYS.map(async f => [f, await load(`sys/${f}.js`)])));
export const data = Object.fromEntries(await Promise.all(DATA.map(async f => [f, await load(`data/${f}.js`)])));
export const { dispatch, legalActions } = await load('core/game.js');
export const { checkInvariants, createCampaign } = await load('core/state.js');
export const { eventProblems, BATTLE_EVENTS } = await load('core/events.js');

const moduleOf = name => { const [dir, file] = name.split('/'); return dir === 'sys' ? sys[file] : data[file]; };
/** Test options: skip when a module of another stream is still a stub. Every rule reads some table, so list all that matter. */
export function needs(stream, ...names) {
	const missing = names.filter(n => moduleOf(n).STUB && ownerOf(`${n}.js`) !== `S${stream}`);
	return missing.length ? { skip: `moves to G4: waits for ${[...new Set(missing.map(n => ownerOf(`${n}.js`)))].sort().join(', ')}` } : {};
}
/** Sn-C5, code half: no STUB, no import of core/stubs.js in any file of the stream. */
export function finished(stream) {
	test(`S${stream}-C5 every file of the stream is finished`, async () => {
		const bad = [];
		for (const file of filesOf(stream).filter(f => f.endsWith('.js'))) {
			if ((await load(file)).STUB) bad.push(`${file} is a stub`);
			if (stream !== 1 && /core\/stubs\.js/.test(code(file))) bad.push(`${file} imports core/stubs.js`);
		}
		assert.deepEqual(bad, []);
		const size = packed(filesOf(stream)); assert.ok(size <= SHARE_KB[stream] * 1024, `${size} bytes gzipped, the share is ${SHARE_KB[stream]} KB`);
	});
}

const sound = ['sys/ship', 'sys/cargo', 'sys/ports', 'data/quests', 'data/goods', 'data/ships'];
export const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
export const problemsOf = s => (sound.some(n => moduleOf(n).STUB) ? [] : checkInvariants(s));
/** dispatch with the promises every action makes: input untouched, events well formed, new state sound, plain JSON. */
export function act(state, type, args = {}) {
	const r = dispatch(freeze(state), { type, ...args }), label = `${type} ${JSON.stringify(args)}`;
	if (!r.ok) { assert.equal(r.state, state, `${label}: a refusal must return the same state`); assert.equal(r.events.length, 0); return r; }
	assert.deepEqual(r.events.flatMap(e => eventProblems(e)), [], label);
	assert.deepEqual(problemsOf(r.state), [], label);
	assert.deepEqual(JSON.parse(JSON.stringify(r.state)), r.state, `${label}: state is not plain JSON`);
	return r;
}
/** The action must be accepted. Returns the result. */
export function done(state, type, args) { const r = act(state, type, args); assert.ok(r.ok, `${type} refused: ${r.reason} ${JSON.stringify(r.data ?? {})}`); return r; }
export function refused(state, type, args, reason, fields) {
	const r = act(state, type, args);
	assert.equal(r.ok, false, `${type} ${JSON.stringify(args)} must be refused`);
	if (reason) assert.ok([reason].flat().includes(r.reason), `${type}: ${r.reason}, expected ${reason}`);
	if (fields) assert.deepEqual(r.data, fields, type);
	return r;
}
export const event = (r, type) => r.events.find(e => e.type === type);
/** Calls an exported step such as settleArrival(draft, emit) on a copy. */
export function run(step, state) { const draft = structuredClone(state), events = []; step(draft, (type, payload = {}) => events.push({ type, ...payload })); assert.deepEqual(events.flatMap(e => eventProblems(e)), []); return { state: draft, events }; }

export const omit = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
export const near = (a, b, eps, label) => assert.ok(Math.abs(a - b) <= eps, `${label ?? ''} ${a} is not ${b}`);

/** Random but sound state in port. */
export function randomState(r, over = {}) {
	const pick = list => list[Math.floor(r() * list.length)], int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
	const quest = 'quest' in over ? over.quest : pick(['q_ch1_01', 'q_ch1_02', 'q_ch1_03', 'q_ch2_01', 'q_ch2_02', 'q_ch2_03', null]);
	const upgrades = { upg_hull: int(0, 3), upg_sail: int(0, 3), upg_hold: int(0, 3), upg_cannon: int(0, 3) };
	const s = M.makeState({ quest, upgrades, seed: int(0, 0xffffffff), captainId: pick(M.CAPTAINS), day: int(1, 200), shipId: pick(M.SHIP_IDS), coins: pick([0, int(0, 60), int(0, 500), int(0, 20000)]),
		trust: Object.fromEntries(M.PORTS.map(p => [p, pick([0, 19, 20, 49, 50, 99, 100, 120, int(0, 120)])])), voyageIndex: int(0, 60), ...over });
	if (!over.portId) s.portId = pick(M.openPorts(s));
	s.hull = int(1, M.shipStats(s).hull);
	if (!over.contracts && r() < 0.4) {
		const [offer] = M.board({ ...s, captainId: 'captain_khoi' });
		if (offer && offer.slots <= M.shipStats(s).hold) { s.contracts.push(offer); s.takenOffers.ids.push(offer.contractId); }
	}
	if (!over.cargo) for (let i = int(0, 4); i > 0; i--) {
		const g = pick(M.GOOD_IDS), room = Math.floor((M.shipStats(s).hold - M.used(s)) / M.GOODS[g].bulk);
		if (room > 0 && !s.cargo[g]) s.cargo[g] = { qty: int(1, room), cost: int(0, 900) };
	}
	if (!over.pressure) for (let i = int(0, 6); i > 0; i--) (s.pressure[pick(M.PORTS)] ??= {})[pick(M.GOOD_IDS)] = { p: r() - 0.5, day: int(Math.max(1, s.day - 9), s.day) };
	if (!over.debts && r() < 0.25) s.debts[pick(M.openPorts(s))] = { principal: 100, amount: 105, due: Math.max(1, s.day + int(-10, 13)), latePenalties: 0, day: Math.max(1, s.day - 1) };
	return s;
}
/** The same state at sea, leg by leg. enemy: enemyId or a partial Encounter. */
export function atSea(s, to, leg = 'sailing', enemy = null, trip = {}) {
	const phaseId = M.phaseOf(s.day), days = M.days(s.portId, to, phaseId, M.shipStats(s).speed);
	const e = enemy && { enemyId: 'reef_raider', isBoss: false, script: null, hullMul: 1, day: Math.ceil(days / 2), droppedSlots: 0, choiceId: null, outcome: null, ...(typeof enemy === 'string' ? { enemyId: enemy } : enemy) };
	if (e) e.isBoss = e.enemyId === 'black_wave_flagship';
	if (e?.isBoss) e.script = 'boss';
	return { ...structuredClone(s), voyageIndex: s.voyageIndex + 1, voyage: { routeId: M.routeOf(s.portId, to), fromPortId: s.portId, toPortId: to, landPortId: to, days, phaseId, leg, towed: false, turnedBack: false, encounter: e, ...trip } };
}
