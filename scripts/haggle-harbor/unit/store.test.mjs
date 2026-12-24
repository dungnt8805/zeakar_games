// Owned by QA. G2-04: bus, dispatch, store, campaign state. A check that needs a later stream is skipped until G4.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../lib/paths.mjs';

const bus = await load('core/bus.js'), game = await load('core/game.js'), state = await load('core/state.js'), store = await load('core/store.js'), storage = await load('core/storage.js');
const debug = await load('core/debug.js'), router = await load('core/router.js');
const save = await load('sys/save.js'), cargo = await load('sys/cargo.js'), ports = await load('sys/ports.js'), quests = await load('sys/quests.js'), ledger = await load('sys/ledger.js');
const C = await load('core/catalog.js'), widgets = await load('ui/widgets.js'), { TEXT } = await load('i18n/index.js');
const LATER = [save, cargo, ports, quests, ledger];
/** Runs with the modules it needs. A Stream 1 stub fails the test; a stub of a later stream skips it, and the check moves to G4. */
const it = (name, mods, run) => test(name, { skip: mods.some(m => LATER.includes(m) && m.STUB) && 'moves to G4: needs a later stream' }, () => {
	assert.ok(!mods.some(m => m.STUB), 'a Stream 1 module it needs is still a stub');
	return run();
});
const START = { type: 'campaign.start', captainId: 'captain_mai', seed: 7 };
const clone = value => structuredClone(value);

/** A campaign that is sound whatever the other streams have finished. */
function fresh() {
	const s = clone(state.createCampaign({ captainId: 'captain_mai', seed: 7 }));
	for (const id of C.PORT_IDS) s.trust[id] ??= 0;
	if (quests.STUB) s.quests = Object.fromEntries(C.QUEST_IDS.map((id, i) => [id, { state: i ? 'locked' : 'active', steps: { s1: 0, s2: 0 } }]));
	return s;
}

it('G2-04 bus: order, wildcard, off, a listener that throws', [bus], () => {
	const errors = [], heard = [], b = bus.createBus(e => errors.push(e.message));
	const off = b.on('arrived', e => heard.push(['a', e.portId]));
	b.on('arrived', () => { throw new Error('boom'); });
	b.on('arrived', e => heard.push(['b', e.portId]));
	b.on('*', e => heard.push(['*', e.type]));
	b.emit({ type: 'arrived', portId: 'salt_dune' });
	assert.deepEqual(heard.filter(h => h[0] !== '*'), [['a', 'salt_dune'], ['b', 'salt_dune']]);
	assert.deepEqual(heard.filter(h => h[0] === '*'), [['*', 'arrived']]);
	assert.deepEqual(errors, ['boom']);
	off();
	b.emit({ type: 'arrived', portId: 'agar_bay' });
	assert.equal(heard.filter(h => h[0] === 'a').length, 1);
});

it('G2-04 dispatch refuses bad actions and never throws or changes its input', [game, state], () => {
	const s = fresh(), before = JSON.stringify(s);
	const bad = [{ type: 'nope' }, { type: '__proto__' }, { type: 'toString' }, {}, { type: null }, { type: 'market.buy' }, { type: 'market.buy', goodId: 'fish_sauce', qty: 1, credit: false, extra: 1 },
		{ type: 'market.buy', goodId: 'zzz', qty: 1, credit: false }, { type: 'market.buy', goodId: 'fish_sauce', qty: -1, credit: false }, { type: 'market.buy', goodId: 'fish_sauce', qty: 1.5, credit: false },
		{ type: 'voyage.arrive' }, { type: 'voyage.meet' }, { type: 'encounter.choose', choiceId: 'enc_fight' }, { type: 'battle.end', log: [] },
		{ type: 'campaign.start', captainId: 'zzz', seed: 1 }, { type: 'campaign.start', captainId: 'captain_mai', seed: -1 }, { type: 'campaign.start', captainId: 'captain_mai' }];
	for (const action of bad) {
		const r = game.dispatch(s, action), label = JSON.stringify(action);
		assert.equal(r.ok, false, label);
		assert.equal(r.state, s, `${label}: must return the same object`);
		assert.deepEqual([r.events, r.persist], [[], null], label);
		assert.ok(Object.hasOwn(C.REASONS, r.reason), `${label}: reason ${r.reason}`);
	}
	for (const type of ['voyage.arrive', 'battle.end', 'nope']) assert.equal(game.dispatch(s, { type, ...(type === 'battle.end' ? { log: [] } : {}) }).reason, 'invalid', type);
	for (const type of Object.keys(C.ACTIONS).filter(t => t !== 'campaign.start')) assert.equal(game.dispatch(null, { type }).ok, false, type);
	for (const junk of [null, undefined, 5, 'market.buy', []]) assert.equal(game.dispatch(s, junk).ok, false, String(junk));
	assert.equal(JSON.stringify(s), before);
});

it('G2-04 dispatch works on a copy, checks fields first and hands events to the caller', [game, state], async () => {
	// Port actions are stubs that refuse until G4, so a probe stands in for one of them.
	const { actions } = await load('sys/market.js'), real = actions['market.buy'], asked = [];
	actions['market.buy'] = {
		check: (_, action) => { asked.push(action); return null; }, list: () => [],
		apply(draft, action, emit) { draft.coins -= 5; draft.trust.lantern_wharf = 3; emit('coinChanged', { before: 300, after: 295, cause: 'debt' }); },
	};
	try {
		const s = fresh(), before = JSON.stringify(s), buy = { type: 'market.buy', goodId: 'fish_sauce', qty: 1, credit: false };
		for (const bad of [{ ...buy, extra: 1 }, { type: 'market.buy', goodId: 'fish_sauce', qty: 1 }]) assert.equal(game.dispatch(s, bad).reason, 'invalid');
		assert.equal(asked.length, 0, 'fields are compared before the handler is asked');
		const r = game.dispatch(s, buy);
		assert.equal(JSON.stringify(s), before, 'the input state changed');
		assert.deepEqual([r.ok, r.state.coins, r.state.trust.lantern_wharf], [true, 295, 3]);
		assert.deepEqual(r.events[0], { type: 'coinChanged', before: 300, after: 295, cause: 'debt' });
		assert.deepEqual(r.persist, r.state);
	} finally { actions['market.buy'] = real; }
});

it('G2-04 at sea, port actions are refused as invalid', [game, state], () => {
	const s = fresh();
	s.voyage = { routeId: 'lantern_wharf__lotus_float', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', landPortId: 'lotus_float', days: 3, phaseId: 'phase_south_wind', leg: 'sailing', towed: false, turnedBack: false, encounter: null };
	const args = { goodId: 'fish_sauce', qty: 1, credit: false, contractId: 'x', upgradeId: 'upg_hull', shipId: 'whale_barge', toPortId: 'lotus_float' };
	for (const [type, row] of Object.entries(C.ACTIONS).filter(([t]) => /^(market|guild|shipyard|quest|tutorial)\.|^voyage\.castOff$/.test(t))) {
		assert.equal(game.dispatch(s, { type, ...Object.fromEntries(row.args.map(a => [a, args[a]])) }).reason, 'invalid', type);
	}
});

it('G2-04 campaign.start gives a sound state, saves it and reports well-formed events', [game, state], () => {
	const r = game.dispatch(null, START);
	assert.equal(r.ok, true, r.reason);
	assert.deepEqual(r.persist, r.state);
	assert.deepEqual(JSON.parse(JSON.stringify(r.state)), r.state);
	const { day, portId, coins, shipId, hull, seed, captainId, voyage } = r.state;
	assert.deepEqual({ day, portId, coins, shipId, hull, seed, captainId, voyage }, { day: 1, portId: 'lantern_wharf', coins: 300, shipId: 'reed_skiff', hull: 80, seed: 7, captainId: 'captain_mai', voyage: null });
	assert.deepEqual(r.events.flatMap(e => C.eventProblems(e)), []);
	assert.deepEqual(r.events.map(e => e.type), ['campaignStarted', 'sceneRequested']);
	assert.deepEqual(r.events[1], { type: 'sceneRequested', questId: 'q_ch1_01', scene: 'start' });
	assert.deepEqual(game.dispatch(null, START).state, r.state, 'same seed, same campaign');
});

it('G2-04 checkInvariants accepts a new campaign', [state], () => assert.deepEqual(state.checkInvariants(fresh()), []));
const cell = { qty: 1, cost: 5 }, consign = id => ({ contractId: id, templateId: 'contract_consign', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', goodId: 'fish_sauce', qty: 1, slots: 1, sealed: true, rewardCoin: 60, trustDelta: 2, due: 9 });
const deliver = i => ({ ...consign(`c${i}`), templateId: 'contract_deliver' });
const BREAK = {
	'NaN coins': s => { s.coins = NaN; }, 'negative coins': s => { s.coins = -1; }, 'fractional coins': s => { s.coins = 1.5; }, 'unsafe coins': s => { s.coins = 2 ** 60; }, 'infinite day': s => { s.day = Infinity; }, 'day 0': s => { s.day = 0; },
	'undefined field': s => { s.visitTrade = undefined; }, 'unknown port': s => { s.portId = 'atlantis'; }, 'unknown ship': s => { s.shipId = 'raft'; }, 'unknown captain': s => { s.captainId = 'captain_x'; }, 'unknown good': s => { s.cargo.gold = cell; },
	'hull 0': s => { s.hull = 0; }, 'hull above max': s => { s.hull = 9999; }, 'upgrade 4': s => { s.upgrades.upg_hull = 4; }, 'cargo qty 0': s => { s.cargo.fish_sauce = { qty: 0, cost: 0 }; }, 'cargo cost below 0': s => { s.cargo.fish_sauce = { qty: 1, cost: -1 }; },
	'trust 121': s => { s.trust.salt_dune = 121; }, 'trust fraction': s => { s.trust.salt_dune = 1.5; }, 'pressure 0.6': s => { s.pressure = { salt_dune: { pearls: { p: 0.6, day: 1 } } }; },
	'four contracts': s => { s.contracts = [1, 2, 3, 4].map(deliver); }, 'two consignments': s => { s.contracts = [consign('a'), consign('b')]; }, 'duplicate contract': s => { s.contracts = [deliver(1), deliver(1)]; }, 'overdue contract in port': s => { s.contracts = [{ ...deliver(1), due: 0 }]; },
	'two active quests': s => { s.quests.q_ch1_02.state = 'active'; }, 'no active quest': s => { s.quests.q_ch1_01.state = 'locked'; }, 'ending too early': s => { s.ending = 'fight'; },
	'unknown leg': s => { s.voyage = { routeId: 'lantern_wharf__lotus_float', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', landPortId: 'lotus_float', days: 3, phaseId: 'phase_south_wind', leg: 'flying', towed: false, turnedBack: false, encounter: null }; },
	'battle without an enemy': s => { s.voyage = { routeId: 'lantern_wharf__lotus_float', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', landPortId: 'lotus_float', days: 3, phaseId: 'phase_south_wind', leg: 'battle', towed: false, turnedBack: false, encounter: null }; },
};
for (const [name, spoil] of Object.entries(BREAK)) it(`G2-04 checkInvariants reports: ${name}`, [state], () => { const s = fresh(); spoil(s); assert.notDeepEqual(state.checkInvariants(s), []); });
it('G2-04 checkInvariants reports an overfull hold', [state, cargo], () => { const s = fresh(); s.cargo.fish_sauce = { qty: 999, cost: 1 }; assert.notDeepEqual(state.checkInvariants(s), []); });
it('G2-04 checkInvariants reports a closed port', [state, ports, quests], () => { const s = fresh(); s.portId = 'agar_bay'; assert.notDeepEqual(state.checkInvariants(s), []); });
it('new campaign has the ledger of port-services section 4', [state, ledger], () => {
	const book = state.createCampaign({ captainId: 'captain_mai', seed: 7 }).ledger;
	assert.equal(Object.keys(book.lantern_wharf).length, 10);
	assert.deepEqual(book.lotus_float, { fish_sauce: { sell: 20, day: 1, source: 'rumor' } });
});

it('TR-11 storage survives a backend that throws', [storage], () => {
	const no = () => { throw new Error('blocked'); };
	for (const get of [no, () => ({ getItem: no, setItem: no, removeItem: no }), () => null]) {
		const s = storage.createStorage(get);
		assert.deepEqual([s.read('k'), s.write('k', 'v'), s.remove('k')], [null, false, false]);
	}
	const backend = storage.memoryBackend({ a: '1' }), s = storage.createStorage(() => backend);
	assert.deepEqual([s.read('a'), s.read('b'), s.write('b', '2'), s.read('b')], ['1', null, true, '2']);
});

it('G2-04 store: accepted actions save and announce, refused ones do neither', [store, bus, storage, game, state], () => {
	const backend = storage.memoryBackend(), b = bus.createBus(), heard = [], seen = [];
	b.on('*', e => heard.push(e.type));
	const s = store.createStore({ storage: storage.createStorage(() => backend), bus: b });
	s.subscribe(() => { throw new Error('a broken listener'); });
	const off = s.subscribe((now, events) => seen.push([now.day, events.length, backend.getItem(C.STORAGE_KEYS.save) !== null]));
	assert.equal(s.getState(), null);
	assert.equal(s.dispatch({ type: 'market.buy', goodId: 'fish_sauce', qty: 1, credit: false }).ok, false);
	assert.equal(backend.getItem(C.STORAGE_KEYS.save), null);
	assert.deepEqual(heard, ['actionRejected']);
	assert.equal(s.dispatch(START).ok, true);
	assert.deepEqual(seen, [[1, 2, true]], 'one call, after the save was written');
	assert.ok(heard.includes('campaignStarted'));
	off();
	s.dispatch({ ...START, seed: 8 });
	assert.equal(seen.length, 1);
	assert.equal(s.getState().seed, 8);
	s.close();
	assert.equal(s.getState(), null);
	assert.notEqual(backend.getItem(C.STORAGE_KEYS.save), null, 'closing keeps the save');
});
it('G2-07 store: a failing write is announced and the game goes on', [store, bus, storage, game, state], () => {
	const b = bus.createBus(), heard = [];
	b.on('saveFailed', () => heard.push('saveFailed'));
	const s = store.createStore({ storage: storage.createStorage(() => { throw new Error('blocked'); }), bus: b });
	assert.equal(s.dispatch(START).ok, true);
	assert.equal(s.getState().day, 1);
	assert.ok(heard.length >= 1);
});
it('G1-05 settings: merge, apply, save and announce once', [store, bus, storage], () => {
	const backend = storage.memoryBackend(), b = bus.createBus(), heard = [];
	b.on('*', e => heard.push(e));
	const s = store.createSettings({ storage: storage.createStorage(() => backend), bus: b }), start = { sound: true, haptics: true, reducedMotion: null, shortcuts: true };
	assert.deepEqual(s.get(), start);
	s.set({ sound: true });
	assert.deepEqual([heard.length, backend.getItem(C.STORAGE_KEYS.settings)], [0, null], 'no change, no write, no event');
	s.set({ sound: false });
	assert.deepEqual(s.get(), { ...start, sound: false });
	assert.deepEqual(JSON.parse(backend.getItem(C.STORAGE_KEYS.settings)), { ...start, sound: false });
	assert.deepEqual(heard, [{ type: 'settingsChanged', settings: { ...start, sound: false } }]);
	s.set({ stranger: 1 });
	assert.equal(Object.hasOwn(s.get(), 'stranger'), false);
});
it('G1-05 settings: a failed write keeps the value and is announced', [store, bus, storage], () => {
	const b = bus.createBus(), heard = [];
	b.on('*', e => heard.push(e.type));
	const s = store.createSettings({ storage: storage.createStorage(() => { throw new Error('blocked'); }), bus: b });
	s.set({ shortcuts: false });
	assert.equal(s.get().shortcuts, false);
	assert.deepEqual(heard.sort(), ['saveFailed', 'settingsChanged']);
});
it('store: saveOk follows the last write, newSeed gives fresh uint32 values', [store, bus, storage, game, state], () => {
	let blocked = true;
	const memory = storage.memoryBackend(), s = store.createStore({ storage: storage.createStorage(() => { if (blocked) throw new Error('blocked'); return memory; }), bus: bus.createBus() });
	assert.equal(s.saveOk(), true);
	s.dispatch(START);
	assert.equal(s.saveOk(), false);
	blocked = false;
	s.dispatch(START);
	assert.equal(s.saveOk(), true);
	const seeds = Array.from({ length: 20 }, store.newSeed);
	assert.ok(seeds.every(n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff));
	assert.ok(new Set(seeds).size > 15);
});
it('every reject reason reads as a full sentence', [widgets], () => {
	const texts = Object.assign({}, ...Object.values(TEXT)), value = { n: 3, keep: 20, need: 5, have: 2, tierId: 'trust_regular', stanceId: 'stance_withdraw', portId: 'salt_dune', viaPortId: 'salt_dune' };
	const ctx = { t: (key, vars = {}) => texts[key][0].replace(/\{(\w+)\}/g, (slot, k) => vars[k] ?? slot), fmt: { name: id => texts[`name.${id}`][0], num: String } };
	for (const [reason, row] of Object.entries(C.REASONS)) {
		const text = widgets.reasonText(ctx, { reason, data: Object.fromEntries(row.data.map(k => [k, value[k]])) });
		assert.doesNotMatch(text, /[{}]|undefined|_/, `${reason}: ${text}`);
		assert.notEqual(text, reason);
	}
});
it('store: continue a saved campaign', [store, bus, storage, game, state, save], () => {
	const backend = storage.memoryBackend(), make = () => store.createStore({ storage: storage.createStorage(() => backend), bus: bus.createBus() });
	const first = make();
	first.dispatch(START);
	const second = make();
	assert.equal(second.peekSave().status, 'ok');
	assert.equal(second.getState(), null);
	assert.equal(second.continueSave(), true);
	assert.deepEqual(second.getState(), first.getState());
});

it('TR-09 flags count only with debug=1', [debug], () => {
	const off = { debug: false, seed: null, pseudo: false, fxOff: false };
	for (const search of ['', '?lang=vi', '?seed=5&pseudo=1&fx=0', '?debug=0&seed=5']) assert.deepEqual(debug.parseFlags(search), off, search);
	assert.deepEqual(debug.parseFlags('?debug=1&seed=5&pseudo=1&fx=0'), { debug: true, seed: 5, pseudo: true, fxOff: true });
	assert.equal(debug.parseFlags('?debug=1&seed=abc').seed, null);
});
it('router: screen that a state must be on', [router, state], () => {
	const s = fresh(), at = leg => ({ ...s, voyage: { leg } });
	assert.equal(router.requiredScreen(s), null);
	assert.deepEqual(['sailing', 'returning', 'encounter', 'battle', 'result'].map(leg => router.requiredScreen(at(leg))), ['screen_voyage', 'screen_voyage', 'screen_encounter', 'screen_battle', 'screen_result']);
});

// save-settings section 5, criterion 7 (G4-s5): the record over 200 trips of a player who takes any legal action, read back with the parseBest of the site itself.
it('G4-s5 best: never falls over 200 trips, stays within the cap, and the site reads the same number', LATER, async () => {
	const { parseBest } = await import('../../../src/site/data/leaderboards.ts'), M = await import('../lib/model.mjs'), KEY = 'milaan.haggleHarbor.best', CAP = 10_000_000;
	const play = (s, trips) => {
		const kept = new Map(), writes = [], shop = store.createStore({ bus: bus.createBus(() => {}), storage: { read: k => kept.get(k) ?? null, write: (k, v) => { kept.set(k, v); if (k === KEY) writes.push(v); return true; }, remove: k => kept.delete(k) } }), r = M.stream(s.seed); shop.replaceState(s);
		let sailed = 0, top = 0, fell = 0, worth = 0;
		for (let i = 0; i < 60_000 && sailed < trips; i++) {
			const now = shop.getState(), open = game.legalActions(now), go = open.filter(a => a.type === 'voyage.castOff'), list = !now.voyage && go.length && r() < 0.3 ? go : open; assert.ok(list.length, `stuck on day ${now.day}`);
			const action = list[Math.floor(r() * list.length)], done = shop.dispatch(action); assert.ok(done.ok, `${action.type}: ${done.reason}`); if (action.type === 'voyage.castOff') sailed++;
			// A press to sail writes the arrival already, so its worth counts only once the player is there.
			if (!shop.getState().voyage) { const w = Math.min(M.netWorth(shop.getState()), CAP); if (w < worth) fell++; worth = w; top = Math.max(top, w); assert.ok(shop.best() >= top, `trip ${sailed}: record ${shop.best()}, worth ${w}`); }
			if (kept.has(KEY)) { assert.match(kept.get(KEY), /^[1-9]\d*$/); assert.equal(parseBest(kept.get(KEY)), shop.best()); }
		}
		const numbers = writes.map(Number); assert.deepEqual(numbers, [...new Set(numbers)].sort((a, b) => a - b), 'the record fell or was written twice'); assert.ok(Math.max(0, ...numbers) <= CAP, 'over the cap'); return { sailed, fell, writes: writes.length, best: shop.best() };
	};
	let sailed = 0, fell = 0, writes = 0; // Random walks: go on until the sample shows both falls and records, so that a change of the rules cannot make it thin by chance.
	for (let seed = 1; seed <= 40 && (seed <= 6 || fell <= 20 || writes <= 10); seed++) { const x = play(M.makeState({ quest: null, portId: 'lantern_wharf', trust: 30, coins: 1500, seed }), 50); sailed += x.sailed; fell += x.fell; writes += x.writes; }
	assert.ok(sailed >= 300 && fell > 20 && writes > 10, `the sample is too thin: worth fell ${fell} times, ${writes} records`);
	assert.equal(play(M.makeState({ quest: null, portId: 'lantern_wharf', coins: CAP + 5000, seed: 9 }), 3).best, CAP);
});
