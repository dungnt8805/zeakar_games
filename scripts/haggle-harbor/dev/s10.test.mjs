// Dev tests of stream 10: quests, captains, tutorial, story texts, both overlays. Run: node --test scripts/haggle-harbor/dev/s10.test.mjs
// Rules are walked twice: with hand-made events (no other stream needed) and through dispatch() with everybody's real rules.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { FRAMES, GAME_URL, launch, serve, sleep } from '../lib/cdp.mjs';
import { doc, load } from '../lib/paths.mjs';

const { CAPTAIN_IDS, LANGS, PORT_IDS, QUEST_IDS, STEP_TYPES, TUT_ANCHORS } = await load('core/ids.js');
const { dispatch, legalActions } = await load('core/game.js');
const { checkInvariants, createCampaign } = await load('core/state.js');
const { eventProblems } = await load('core/events.js');
const { createI18n } = await load('core/i18n.js');
const { TEXT } = await load('i18n/index.js');
const { QUESTS } = await load('data/quests.js');
const { CAPTAINS } = await load('data/captains.js');
const Q = await load('sys/quests.js'), T = await load('sys/tutorial.js');
const S = Object.fromEntries(await Promise.all(['cargo', 'trust', 'ports', 'ship', 'market', 'voyage', 'routes', 'encounter', 'battle', 'contracts', 'save'].map(async f => [f, await load(`sys/${f}.js`)])));
const D = Object.fromEntries(await Promise.all(['enemies', 'trust', 'goods', 'ports', 'ships'].map(async f => [f, await load(`data/${f}.js`)])));
const waits = (...mods) => ({ skip: mods.some(m => m.STUB) ? 'waits for another stream' : false });
const RULES = waits(S.cargo, S.trust, S.ports, S.ship, D.enemies, D.trust, D.goods, D.ports, D.ships), SEA = waits(...Object.values(S), ...Object.values(D));

const REWARD = { q_ch1_01: [60, 'lotus_float'], q_ch1_02: [160, 'salt_dune'], q_ch1_03: [240, 'blue_kiln'], q_ch2_01: [500, 'agar_bay'], q_ch2_02: [750, 'lotus_float'], q_ch2_03: [1250, 'lantern_wharf'] };
const goods = (goodId, qty) => ({ [goodId]: { qty, cost: 0 } });
const fresh = (captainId = 'captain_mai') => createCampaign({ captainId, seed: 7 });
/** State with the given quest open. */
function at(questId, more = {}, ready = false) {
	const s = fresh(), now = QUEST_IDS.indexOf(questId);
	QUEST_IDS.forEach((id, i) => { s.quests[id] = { state: i < now ? 'done' : i > now ? 'locked' : ready ? 'ready' : 'active', steps: Object.fromEntries(Object.entries(QUESTS[id].steps).map(([k, x]) => [k, i < now || (i === now && ready) ? x.target : 0])) }; });
	return Object.assign(s, structuredClone(more));
}
const all = n => Object.fromEntries(PORT_IDS.map(p => [p, n]));
const refuses = (state, type, reason) => { const r = dispatch(state, { type }); assert.deepEqual([r.ok, r.reason, r.state === state], [false, reason, true], type); return r; };

test('captains and quests follow the tables of the docs', () => {
	const row = id => { const { percent, skillId, ...f } = CAPTAINS[id]; return [skillId, percent, Object.fromEntries(Object.entries(f).filter(([, x]) => x !== 1))]; };
	assert.deepEqual(CAPTAIN_IDS.map(row), [['skill_smoke_veil', 10, { contractRewardMul: 1.1, tollMul: 0.9 }], ['skill_golden_shot', 6, { firepowerMul: 1.06 }], ['skill_borrow_wind', 10, { upkeepMul: 0.9, encounterMul: 0.9 }]]);
	const said = {};
	for (const m of doc('narrative/DIALOGUE_SCRIPT.md').matchAll(/^\| `(story\.(q_\w+)\.\w\d)` \| `(\w+)` \| `(\w+)` \|/gm)) (said[`${m[2]} ${m[3]}`] ??= []).push({ key: m[1], speaker: m[4] });
	const mine = Object.fromEntries(QUEST_IDS.flatMap(q => Object.entries(QUESTS[q].scenes).map(([scene, lines]) => [`${q} ${scene}`, structuredClone(lines)])));
	assert.deepEqual(mine, said);
	assert.equal(Object.values(mine).flat().length, 39);
	for (const q of QUEST_IDS) for (const s of Object.values(QUESTS[q].steps)) assert.ok(STEP_TYPES.includes(s.type));
	assert.ok(Object.isFrozen(QUESTS.q_ch2_03.scenes.pact[0]));
});

/** The campaign with events made by hand, the way ARCHITECTURE section 5 orders them. */
class Walk {
	constructor(captainId) { this.scenes = []; this.persisted = null; this.s = fresh(captainId); this.hear([{ type: 'sceneRequested', questId: 'q_ch1_01', scene: 'start' }]); }
	hear(events) {
		for (const e of events) { assert.deepEqual(eventProblems(e), []); if (e.type === 'sceneRequested') this.scenes.push(`${e.questId} ${e.scene}`); }
		const open = QUEST_IDS.filter(id => ['active', 'ready'].includes(this.s.quests[id].state));
		assert.equal(open.length, Q.stageOf(this.s) === 'free_trade' ? 0 : 1);
		assert.deepEqual(checkInvariants(this.s), []);
		// A reload in any state shows the same goal.
		assert.deepEqual(Q.objective(JSON.parse(JSON.stringify(this.s))), Q.objective(this.s));
	}
	send(type, payload, change = () => {}) {
		const d = structuredClone(this.s), queue = [{ type, ...payload }];
		change(d);
		for (let i = 0; i < queue.length; i++) Q.onEvent(d, queue[i], (t, p = {}) => queue.push({ type: t, ...p }));
		this.s = d;
		this.hear(queue);
		return queue;
	}
	do(type) { const r = dispatch(this.s, { type }); assert.ok(r.ok, `${type}: ${r.reason}`); this.s = r.state; this.hear(r.events); return r; }
	bought(goodId, qty) { this.send('goodsBought', { goodId, qty, cost: 1, credit: false, coinBefore: 9, coinAfter: 8, holdUsed: qty, hold: 20 }, d => { d.cargo = goods(goodId, qty); }); }
	sold(goodId) { this.send('goodsSold', { goodId, qty: 1, revenue: 1, costBasis: 0, profit: 1, coinBefore: 8, coinAfter: 9, holdUsed: 0, hold: 20 }, d => { d.cargo = {}; }); }
	land(portId, towed = false) { return this.send('arrived', { portId, towed, turnedBack: false, day: this.s.day + 2, phaseId: 'phase_south_wind' }, d => { d.day += 2; d.portId = portId; d.voyage = null; }); }
	trust(portId, points) { this.send('trustChanged', { portId, before: this.s.trust[portId], after: points, tierBefore: 'trust_stranger', tierAfter: 'trust_regular', cause: 'trade' }, d => { d.trust[portId] = points; }); }
	/** Everything between cast-off and landing around one enemy. */
	sea(from, to, enemyId, script, outcome) {
		const isBoss = script === 'boss', routeId = [`${from}__${to}`, `${to}__${from}`].find(r => S.routes.routeBetween?.(from, to) === r) ?? `${from}__${to}`, back = outcome === 'lose' || (isBoss && !['win', 'settled'].includes(outcome));
		this.s = { ...this.s, portId: from, voyage: { routeId, fromPortId: from, toPortId: to, landPortId: to, days: 2, phaseId: 'phase_south_wind', leg: 'encounter', towed: false, turnedBack: false, encounter: { enemyId, isBoss, script, hullMul: 1, day: 1, droppedSlots: 0, choiceId: null, outcome: null } } };
		this.send('encounterStarted', { enemyId, isBoss, day: 1 });
		this.send('encounterResolved', { enemyId, isBoss, choiceId: 'enc_fight', outcome, coinDelta: 0, cargoLost: [], loot: [], leftBehind: 0, hullBefore: 9, hullAfter: 9, turnedBack: false }, d => { Object.assign(d.voyage, { leg: 'result', towed: outcome === 'lose', landPortId: back ? from : to }); d.voyage.encounter.outcome = outcome; });
		this.send('voyageResumed', { enemyId, isBoss, outcome, returning: back }, d => { d.voyage.leg = back ? 'returning' : 'sailing'; });
		this.land(back ? from : to, outcome === 'lose');
	}
	report(questId) {
		const [coin, portId] = REWARD[questId], points = questId === 'q_ch2_03' ? all(5) : { [portId]: 10 };
		assert.equal(this.s.quests[questId].state, 'ready');
		if (this.s.portId !== portId) { refuses(this.s, 'quest.report', 'wrongPort'); this.land(portId); }
		const was = this.s;
		this.do('quest.report');
		assert.equal(this.s.coins - was.coins, coin);
		for (const p of PORT_IDS) assert.equal(this.s.trust[p] - was.trust[p], points[p] ?? 0, p);
		for (let i = 0; i < 9; i++) assert.equal(dispatch(this.s, { type: 'quest.report' }).ok, false, 'one reward however often it is pressed');
	}
	/** One unit per visit, then more than is needed. */
	handOver(goodId, portId, total) {
		if (this.s.portId !== portId) { refuses(this.s, 'quest.deliver', 'wrongPort'); this.land(portId); }
		assert.equal(refuses(this.s, 'quest.deliver', 'missingGoods').data.n, total);
		for (let left = total; left > 0;) {
			this.s = { ...this.s, cargo: goods(goodId, left > 3 ? 1 : 5) };
			const { n } = Q.deliverQuote(this.s);
			this.do('quest.deliver');
			left -= n;
		}
		assert.equal(this.s.cargo[goodId].qty, 2);
		refuses(this.s, 'quest.deliver', 'invalid');
		this.s = { ...this.s, cargo: {} };
	}
}
/** Chapter 1 and the quests before the last one; returns with q_ch2_03 active. */
function toBoss(w, otherGoods) {
	w.bought(otherGoods ? 'sedge_mats' : 'fish_sauce', 2);
	assert.equal(w.s.quests.q_ch1_01.steps.s1, otherGoods ? 0 : 1);
	w.land('salt_dune'); w.sold('fish_sauce'); assert.equal(w.s.quests.q_ch1_01.state, 'active');
	w.land('lotus_float'); w.sold('sedge_mats'); w.report('q_ch1_01');
	for (let i = 0; i < 3; i++) w.send('contractCompleted', { contractId: String(i), templateId: 'contract_consign', portId: 'salt_dune', rewardCoin: 1, trustDelta: 2 });
	assert.equal(S.ports.isOpen(w.s, 'blue_kiln'), false);
	w.handOver('sticky_rice', 'salt_dune', 6); w.report('q_ch1_02');
	assert.deepEqual([S.ports.isOpen(w.s, 'blue_kiln'), S.ports.isOpen(w.s, 'agar_bay')], [true, false]);
	w.sea('lantern_wharf', 'blue_kiln', 'reef_raider', 'raider', 'lose');
	assert.deepEqual([w.s.flags.metRaider, w.s.quests.q_ch1_03.steps.s1, Q.questSteps(w.s, 'q_ch1_03').length], [true, 0, 1]);
	w.land('blue_kiln'); assert.equal(Q.questSteps(w.s, 'q_ch1_03').length, 2);
	w.land('lantern_wharf'); w.land('blue_kiln'); // the arrival scene is not asked for again
	w.handOver('sedge_mats', 'blue_kiln', 6); w.report('q_ch1_03');
	assert.deepEqual([S.ports.isOpen(w.s, 'agar_bay'), Q.stageOf(w.s)], [true, 'ch2']);
	w.sea('agar_bay', 'lantern_wharf', 'black_wave_cutter', null, 'win'); assert.equal(w.s.quests.q_ch2_01.steps.s1, 0, 'only on the way to agar_bay');
	w.sea('lantern_wharf', 'agar_bay', 'black_wave_cutter', 'cutter', 'lose'); assert.equal(w.s.losses.cutter, 1);
	w.sea('lantern_wharf', 'agar_bay', 'black_wave_cutter', 'cutter', otherGoods ? 'passed' : 'timeout');
	w.handOver('blue_ceramics', 'agar_bay', 4); w.report('q_ch2_01');
	w.trust('lantern_wharf', 20); w.trust('lotus_float', 20); w.trust('lotus_float', 15);
	assert.equal(Q.objective(w.s).value, 1, 'counts the ports that hold the tier now');
	w.trust('lotus_float', 20); w.trust('salt_dune', 20); assert.equal(w.s.quests.q_ch2_02.state, 'ready');
	w.trust('salt_dune', 12); assert.equal(w.s.quests.q_ch2_02.state, 'ready', 'a finished step stays finished');
	w.report('q_ch2_02');
}
/** A road to the end: outcomes of the boss meetings in order. pact = win all five ports first. */
const ROADS = { 'boss win': { ending: 'fight', meet: ['win'] }, settled: { ending: 'pact', pact: true, meet: ['settled'] }, 'five losses, then settled': { ending: 'pact', pact: true, meet: ['lose', 'lose', 'lose', 'lose', 'lose', 'settled'] },
	'five ports, then the boss win': { ending: 'fight', pact: true, meet: ['escape', 'passed', 'win'] } };
for (const captainId of CAPTAIN_IDS) for (const [name, road] of Object.entries(ROADS)) test(`campaign by events: ${captainId}, ${name}`, RULES, () => {
	const w = new Walk(captainId);
	toBoss(w, Boolean(road.pact));
	if (road.pact) {
		assert.equal(w.s.flags.pactReady, false);
		for (const p of PORT_IDS) if (w.s.trust[p] < 20) w.trust(p, 20);
		w.trust('blue_kiln', 8);
		assert.deepEqual(Q.pactProgress(w.s), { ready: true, ports: Object.fromEntries(PORT_IDS.map(p => [p, true])), have: 5, need: 5 });
	}
	for (const outcome of road.meet) { assert.equal(w.s.ending, null); w.sea('salt_dune', 'agar_bay', 'black_wave_flagship', 'boss', outcome); }
	assert.deepEqual([w.s.ending, w.s.losses.boss, w.s.quests.q_ch2_03.state], [road.ending, road.meet.filter(o => o === 'lose').length, 'ready']);
	w.report('q_ch2_03');
	assert.deepEqual([Q.stageOf(w.s), Q.objective(w.s), Q.currentQuest(w.s), Q.deliverQuote(w.s), Q.canReport(w.s)], ['free_trade', null, null, null, false]);
	const want = QUEST_IDS.flatMap(q => ['start', 'arrive', 'boss_intro', road.ending === 'fight' ? 'boss_win' : 'pact', 'ending', 'turnin'].filter(x => QUESTS[q].scenes[x]).map(x => `${q} ${x}`));
	assert.deepEqual(w.scenes, want);
	assert.equal(want.flatMap(x => Q.sceneLines(...x.split(' '))).length, road.ending === 'fight' ? 36 : 38);
});

test('q_ch2_02 with three ports already won is ready at once; the pact counts from the first moment', RULES, () => {
	let r = dispatch(at('q_ch2_01', { portId: 'agar_bay', trust: { ...all(0), lantern_wharf: 20, lotus_float: 30, salt_dune: 20 } }, true), { type: 'quest.report' });
	assert.equal(r.state.quests.q_ch2_02.state, 'ready');
	assert.deepEqual(r.events.filter(e => e.type === 'questStateChanged').map(e => `${e.questId} ${e.state}`), ['q_ch2_01 done', 'q_ch2_02 active', 'q_ch2_02 ready']);
	r = dispatch(at('q_ch2_02', { portId: 'lotus_float', trust: { ...all(20), lotus_float: 10 } }, true), { type: 'quest.report' });
	assert.equal(r.state.flags.pactReady, true, 'the reward itself can win the fifth port');
	r = dispatch(at('q_ch2_02', { portId: 'lotus_float', trust: { ...all(20), lotus_float: 9 } }, true), { type: 'quest.report' });
	assert.equal(r.state.flags.pactReady, false);
});
test('mats brought early, sealed goods, and lists that dispatch accepts', RULES, () => {
	const early = at('q_ch1_03', { portId: 'blue_kiln', cargo: goods('sedge_mats', 6) });
	assert.equal(dispatch(early, { type: 'quest.deliver' }).state.quests.q_ch1_03.steps.s2, 6);
	const contract = { contractId: 'x', templateId: 'contract_deliver', fromPortId: 'lotus_float', toPortId: 'salt_dune', goodId: 'sticky_rice', qty: 6, slots: 6, sealed: true, rewardCoin: 5, trustDelta: 5, due: 9 };
	refuses(at('q_ch1_02', { portId: 'salt_dune', contracts: [contract] }), 'quest.deliver', 'missingGoods');
	for (const s of [early, at('q_ch1_02', { portId: 'salt_dune' }, true), fresh()]) for (const a of legalActions(s).filter(a => /^(quest|tutorial)/.test(a.type))) assert.ok(dispatch(s, a).ok, a.type);
});

test('what a quest needs, what is spare, and which contract would double a quest', RULES, () => {
	const both = (s, id) => [Q.questNeed(s, id), Q.spareUnits(s, id)], rice = at('q_ch1_02', { cargo: goods('sticky_rice', 9) });
	assert.deepEqual(both(rice, 'sticky_rice'), [{ n: 6, portId: 'salt_dune' }, 3]);
	rice.quests.q_ch1_02.steps.s2 = 4;
	assert.deepEqual(both(rice, 'sticky_rice'), [{ n: 2, portId: 'salt_dune' }, 7], 'partly handed in');
	rice.cargo = goods('sticky_rice', 1); assert.equal(Q.spareUnits(rice, 'sticky_rice'), 0, 'never below 0');
	assert.deepEqual(both(rice, 'sea_salt'), [null, 0]);
	assert.equal(Q.isQuestDelivery(rice, 'sticky_rice', 'salt_dune'), true);
	assert.equal(Q.isQuestDelivery(rice, 'sticky_rice', 'lotus_float'), false);
	assert.equal(Q.isQuestDelivery(rice, 'sedge_mats', 'blue_kiln'), true, 'the next quest');
	assert.equal(Q.isQuestDelivery(rice, 'blue_ceramics', 'agar_bay'), false, 'the quest after the next');
	rice.quests.q_ch1_02.steps.s2 = 6;
	assert.deepEqual([Q.questNeed(rice, 'sticky_rice'), Q.isQuestDelivery(rice, 'sticky_rice', 'salt_dune')], [null, false], 'that step is done');
	const ready = at('q_ch1_02', { cargo: goods('sticky_rice', 5) }, true);
	assert.deepEqual(both(ready, 'sticky_rice'), [null, 5]);
	assert.deepEqual([Q.isQuestDelivery(ready, 'sticky_rice', 'salt_dune'), Q.isQuestDelivery(ready, 'sedge_mats', 'blue_kiln')], [false, true]);
	const mats = at('q_ch1_03', { cargo: goods('sedge_mats', 8) });
	assert.deepEqual([...both(mats, 'sedge_mats'), Q.isQuestDelivery(mats, 'sedge_mats', 'blue_kiln')], [null, 8, true], 'the ledger does not show the mats yet');
	mats.quests.q_ch1_03.steps.s1 = 1; assert.deepEqual(both(mats, 'sedge_mats'), [{ n: 6, portId: 'blue_kiln' }, 2]);
	const free = at(null, { cargo: goods('blue_ceramics', 4) });
	for (const id of QUEST_IDS) free.quests[id].state = 'done';
	assert.deepEqual([...both(free, 'blue_ceramics'), Q.isQuestDelivery(free, 'blue_ceramics', 'agar_bay')], [null, 4, false]);
	assert.equal(Q.isQuestDelivery(at('q_ch2_03'), 'blue_ceramics', 'agar_bay'), false, 'there is no next quest');
	assert.ok(dispatch(at('q_ch1_02', { cargo: goods('sticky_rice', 6), portId: 'salt_dune' }), { type: 'market.sell', goodId: 'sticky_rice', qty: 6 }).ok, 'selling is never blocked');
});

test('goods for contracts are not spare either', RULES, () => {
	const deal = (contractId, goodId, qty, toPortId, due, sealed = false) => ({ contractId, templateId: sealed ? 'contract_deliver' : 'contract_procure', fromPortId: toPortId, toPortId, goodId, qty, slots: qty, sealed, rewardCoin: 5, trustDelta: 5, due });
	const see = (s, id) => [Q.questNeed(s, id)?.n ?? 0, Q.contractNeed(s, id), Q.spareUnits(s, id)], rice = more => at('q_ch1_02', { day: 5, cargo: goods('sticky_rice', 9), ...more });
	assert.deepEqual(see(rice(), 'sticky_rice'), [6, null, 3], 'quest only');
	assert.deepEqual(see(rice({ cargo: goods('pearls', 4), contracts: [deal('a', 'pearls', 1, 'agar_bay', 9)] }), 'pearls'), [0, { n: 1, portId: 'agar_bay', total: 1 }, 3], 'contract only');
	const both = rice({ contracts: [deal('a', 'sticky_rice', 2, 'lotus_float', 9)] });
	assert.deepEqual(see(both, 'sticky_rice'), [6, { n: 2, portId: 'lotus_float', total: 2 }, 1], 'quest and contract');
	assert.deepEqual(see(both, 'sea_salt'), [0, null, 0], 'another good');
	both.cargo = goods('sticky_rice', 7); assert.equal(Q.spareUnits(both, 'sticky_rice'), 0, 'never below 0');
	assert.deepEqual(see(rice({ contracts: [deal('a', 'sticky_rice', 2, 'lotus_float', 9), deal('b', 'sticky_rice', 1, 'lantern_wharf', 7)] }), 'sticky_rice'), [6, { n: 1, portId: 'lantern_wharf', total: 3 }, 0], 'two ports: n is for the port of the one due first, all of it is kept');
	assert.deepEqual(see(rice({ cargo: goods('sticky_rice', 12), contracts: [deal('a', 'sticky_rice', 2, 'lotus_float', 9), deal('b', 'sticky_rice', 1, 'lotus_float', 8)] }), 'sticky_rice'), [6, { n: 3, portId: 'lotus_float', total: 3 }, 3], 'two contracts for the same port');
	assert.deepEqual(see(rice({ contracts: [deal('a', 'sticky_rice', 3, 'lotus_float', 9, true)] }), 'sticky_rice'), [6, null, 3], 'sealed goods are not mine');
	assert.deepEqual(see(rice({ contracts: [deal('a', 'sticky_rice', 3, 'lotus_float', 4)] }), 'sticky_rice'), [6, null, 3], 'overdue');
	assert.equal(Q.contractNeed(rice({ portId: 'lotus_float', contracts: [deal('a', 'sticky_rice', 3, 'lotus_float', 5)] }), 'sticky_rice').n, 3, 'the last day still counts');
	const free = at(null, { day: 5, cargo: goods('pearls', 4), contracts: [deal('a', 'pearls', 1, 'agar_bay', 9)] });
	for (const id of QUEST_IDS) free.quests[id].state = 'done';
	assert.deepEqual(see(free, 'pearls'), [0, { n: 1, portId: 'agar_bay', total: 1 }, 3], 'free trade');
});

/** A real campaign: every step goes through dispatch(). Only purse, hull and trust are given, to keep it short. */
for (const captainId of CAPTAIN_IDS) for (const ending of ['fight', 'pact']) test(`campaign by the real rules: ${captainId}, ${ending}`, SEA, () => {
	let s = null, saved = null;
	const scenes = [], act = (type, args = {}) => {
		const r = dispatch(s, { type, ...args });
		assert.ok(r.ok, `${type} ${JSON.stringify(args)}: ${r.reason} ${JSON.stringify(r.data)}`);
		assert.deepEqual(r.events.flatMap(e => eventProblems(e)), []);
		assert.deepEqual(checkInvariants(r.state), []);
		s = r.state;
		if (r.persist) saved = r.persist;
		scenes.push(...r.events.filter(e => e.type === 'sceneRequested').map(e => `${e.questId} ${e.scene}`));
		if (r.events.some(e => e.type === 'campaignFinished')) {
			assert.deepEqual([r.persist.voyage, r.persist.ending, r.persist.quests.q_ch2_03.state, r.persist.portId], [null, ending, 'ready', s.voyage.toPortId], 'closing the page now loses nothing');
			assert.ok(!S.save.STUB && S.save.deserialize(S.save.serialize(r.persist)));
		}
		return r;
	};
	const help = more => { s = structuredClone(s); Object.assign(s, more); s.hull = S.ship.shipStats(s).hull; };
	const sail = to => {
		if (S.routes.routeBetween(s.portId, to) === null) sail('lantern_wharf');
		help({ coins: Math.max(s.coins, 5000) });
		act('voyage.castOff', { toPortId: to });
		while (s.voyage) {
			const { leg, encounter } = s.voyage;
			if (leg === 'encounter') {
				if (!encounter.isBoss) act('encounter.choose', { choiceId: 'enc_parley' });
				else if (s.flags.pactReady && ending === 'pact') act('encounter.settle');
				else act('encounter.choose', { choiceId: 'enc_fight' });
			} else if (leg === 'battle') {
				const b = S.battle.createBattle(S.encounter.battleConfig(s));
				S.battle.startBattle(b, 'stance_range');
				while (!b.outcome) S.battle.stepBattle(b, ['skill_volley', 'skill_quick_patch'].filter(id => !S.battle.inputBlock(b, { kind: 'skill', id })).map(id => ({ kind: 'skill', id })));
				act('battle.end', { log: b.log });
			} else if (leg === 'result') act('voyage.resume');
			else act(encounter && encounter.outcome === null ? 'voyage.meet' : 'voyage.arrive');
		}
	};
	const buy = (goodId, qty) => act('market.buy', { goodId, qty, credit: false });
	s = dispatch(null, { type: 'campaign.start', captainId, seed: 11 }).state;
	scenes.push('q_ch1_01 start');
	buy('fish_sauce', 5); sail('lotus_float'); act('market.sell', { goodId: 'fish_sauce', qty: 5 }); act('quest.report');
	help({ shipId: 'whale_barge', upgrades: { upg_hull: 3, upg_sail: 3, upg_hold: 3, upg_cannon: 3 } });
	buy('sticky_rice', 6);
	for (let trips = 0; s.quests.q_ch1_02.steps.s1 < 2; trips++) {
		assert.ok(trips < 40, 'two contracts within 40 trips');
		for (const c of S.contracts.offers(s)) if (['contract_deliver', 'contract_rush'].includes(c.templateId)) dispatch(s, { type: 'guild.accept', contractId: c.contractId }).ok && act('guild.accept', { contractId: c.contractId });
		sail(s.contracts[0]?.toPortId ?? (s.portId === 'lotus_float' ? 'salt_dune' : 'lotus_float'));
	}
	if (s.portId !== 'salt_dune') sail('salt_dune');
	act('quest.deliver'); act('quest.report');
	sail('lantern_wharf'); buy('sedge_mats', 6); sail('blue_kiln'); act('quest.deliver'); act('quest.report');
	buy('blue_ceramics', 4); sail('agar_bay'); act('quest.deliver'); act('quest.report');
	const near = more => help({ trust: { ...s.trust, ...more } }), visit = p => { if (s.portId !== p) sail(p); const good = D.ports.PORTS[p].makes[0]; buy(good, 12); act('market.sell', { goodId: good, qty: 12 }); };
	near({ lantern_wharf: 19, lotus_float: 19, salt_dune: 19, blue_kiln: 0, agar_bay: 0 });
	for (const p of ['lantern_wharf', 'lotus_float', 'salt_dune']) visit(p);
	sail('lotus_float'); act('quest.report'); assert.equal(s.flags.pactReady, false);
	if (ending === 'pact') {
		near({ salt_dune: 20, blue_kiln: 20, agar_bay: 19 }); visit('agar_bay');
		// The fifth port is won by the trade of the very cast-off that leads to the Wave Lord.
		sail('salt_dune');
	} else { sail('salt_dune'); sail('agar_bay'); }
	assert.equal(s.ending, ending);
	assert.ok(scenes.at(-1) === 'q_ch2_03 ending', 'scenes play on the way');
	assert.deepEqual(saved.quests.q_ch2_03, s.quests.q_ch2_03);
	sail('lantern_wharf'); act('quest.report');
	assert.equal(Q.stageOf(s), 'free_trade');
	assert.equal(scenes.flatMap(x => Q.sceneLines(...x.split(' '))).length, ending === 'fight' ? 36 : 38);
	assert.equal(new Set(scenes).size, scenes.length);
});

test('tutorial: step, anchor and Skip', () => {
	const fish = goods('fish_sauce', 2), step = (screen, more, quest = 'q_ch1_01', ready) => T.tutorialStep(at(quest, more, ready), screen);
	for (const [got, want] of [
		[step('screen_port'), 1], [step('screen_market'), 2], [step('screen_market', { cargo: goods('sedge_mats', 1) }), 3], [step('screen_sea_map', { cargo: fish }), 4], [step('screen_port', { cargo: fish, portId: 'salt_dune' }), 3],
		[step('screen_port', { cargo: fish, portId: 'lotus_float' }), 5], [step('screen_port', { portId: 'lotus_float' }), 1], [step('screen_port', { portId: 'lotus_float' }, 'q_ch1_01', true), 6], [step('screen_port', {}, 'q_ch1_02'), null], [step('screen_port', { tutorialOff: true }), null],
	]) assert.equal(got, want);
	const point = (n, screen, chosen = {}) => T.tutorialAnchor(n, screen, chosen);
	assert.deepEqual([point(1, 'screen_port'), point(2, 'screen_market'), point(2, 'screen_market', { goodId: 'sea_salt' }), point(2, 'screen_market', { goodId: 'fish_sauce' }), point(3, 'screen_market'), point(4, 'screen_sea_map', { portId: 'salt_dune' }), point(4, 'screen_sea_map', { portId: 'lotus_float' }), point(5, 'screen_port'), point(5, 'screen_market'), point(6, 'screen_port')],
		['dock-market', 'market-row', 'market-row', 'market-action', 'dock-sail', 'map-port', 'map-depart', 'dock-market', 'market-action', 'dock-guild']);
	for (let n = 1; n <= 6; n++) for (const screen of ['screen_port', 'screen_market', 'screen_guild_hall', 'screen_shipyard', 'screen_sea_map']) assert.ok(point(n, screen) === null || TUT_ANCHORS.includes(point(n, screen)));
	for (const screen of ['screen_title', 'screen_voyage', 'screen_battle', 'screen_result', 'screen_ledger']) assert.equal(point(1, screen), null);
	const off = dispatch(at('q_ch1_01', { cargo: fish }), { type: 'tutorial.off' });
	assert.equal(T.tutorialStep(JSON.parse(JSON.stringify(off.persist)), 'screen_port'), null);
	refuses(off.state, 'tutorial.off', 'invalid');
});

test('bubble place: off the target, hides part of one card rather than whole dock buttons, stays on the screen', async () => {
	const { placeBubble } = await load('screens/tutorial.js'), area = { w: 318, h: 478 }, bubble = { w: 216, h: 84 };
	const dock = [0, 1, 2, 3].map(i => ({ x: 8 + i * 62, y: 410, w: 58, h: 60 })), card = { x: 8, y: 298, w: 302, h: 98, soft: true };
	assert.equal(placeBubble({ x: 262, y: 410, w: 48, h: 60 }, bubble, area, [...dock, card]).side, 'above');
	assert.equal(placeBubble({ x: 8, y: 60, w: 100, h: 44 }, bubble, area, []).side, 'below');
	assert.equal(placeBubble({ x: 8, y: 60, w: 94, h: 240 }, bubble, { w: 740, h: 312 }, []).side, 'right');
	const row = { x: 10, y: 80, w: 283, h: 59 }, tray = { x: 8, y: 219, w: 302, h: 198 }, buy = { x: 20, y: 361, w: 278, h: 48 };
	assert.deepEqual((({ clear, aimed, y }) => [clear, aimed, y >= 139 && y + 48 <= 219])(placeBubble(buy, { w: 300, h: 48 }, area, dock, [row, tray])), [true, false, true], 'between the fish row and the tray');
	assert.equal(placeBubble(buy, { w: 300, h: 105 }, area, dock, [row, tray, { x: 0, y: 0, w: 318, h: 56 }]).clear, false, 'too tall, so the low form is tried');
	for (let i = 0; i < 400; i++) { const w = 44 + i % 100, target = { x: (i * 37) % (area.w - w), y: (i * 53) % 430, w, h: 44 }, { x, y } = placeBubble(target, bubble, area, dock); assert.ok(x >= 0 && y >= 0 && x + bubble.w <= area.w && y + bubble.h <= area.h); assert.ok(y + bubble.h <= target.y || y >= target.y + target.h || x + bubble.w <= target.x || x >= target.x + target.w); }
});

test('texts: seven languages, readable length, names as in names.js, one wording for the wind', () => {
	const mark = /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/, broad = /[\u1100-\u115f\u2e80-\uffdc]/, wide = s => [...s].reduce((n, c) => n + (mark.test(c) ? 0 : broad.test(c) ? 2 : 1), 0), bad = [];
	assert.equal(Object.keys(TEXT.story).length, 82);
	for (const [key, row] of Object.entries(TEXT.story)) {
		assert.equal(row.length, LANGS.length, key);
		assert.ok([...row[0]].length <= (/\.q_\w+\.[lp]\d/.test(key) ? 120 : 100), key);
		row.forEach((text, i) => {
			if (i > 1 && wide(text) > Math.max(wide(row[0]) * 1.4, wide(row[0]) + 4)) bad.push(`${key} ${LANGS[i]} is long`);
			if (/haggle harbor/i.test(text)) bad.push(`${key} ${LANGS[i]} names the game`);
		});
		if (/ [!?:;%]/.test(row[3])) bad.push(`${key} fr needs a no-break space`);
		if (/[,.!?:;](?!\.)/.test(row[2].replace(/\{\w+\}/g, ''))) bad.push(`${key} zh has half-width marks`);
		if (/\.$/.test(row[4])) bad.push(`${key} th ends with a full stop`);
	}
	// Port names written out inside a sentence. Vietnamese shortens some of them on purpose.
	for (const [key, id] of [['q_ch1_01.l2', 'lotus_float'], ['q_ch1_01.l6', 'salt_dune'], ['q_ch1_02.l1', 'salt_dune'], ['q_ch1_02.l3', 'salt_dune'], ['q_ch1_02.l5', 'blue_kiln'], ['q_ch1_03.l4', 'blue_kiln'], ['q_ch2_01.l1', 'agar_bay'], ['q_ch2_01.l3', 'agar_bay'], ['tut.4', 'lotus_float']])
		LANGS.forEach((lang, i) => { if (i !== 1 && !TEXT.story[`story.${key}`][i].includes(TEXT.names[`name.${id}`]?.[i])) bad.push(`${key} ${lang} misses ${id}`); });
	for (const [i, word] of [[0, 'the wind'], [2, '都怪风'], [3, 'le vent'], [4, 'เพราะลม'], [5, '風のせい'], [6, '바람 탓']]) for (const key of ['q_ch1_01.l5', 'q_ch2_02.l2', 'q_ch2_03.l5']) if (!TEXT.story[`story.${key}`][i].includes(word)) bad.push(`${key} ${LANGS[i]} lost the wind`);
	assert.deepEqual(bad, []);
	const { t } = createI18n('fr', Object.values(TEXT));
	assert.equal(t('story.captain.captain_mai', { n: 10 }).includes('{'), false);
});

describe('overlays in Chrome', () => {
	let browser, site;
	before(async () => { [browser, site] = await Promise.all([launch(), serve()]); });
	after(async () => { await browser?.close(); await site?.close(); });
	const open = async (query, size = FRAMES[1], fx = 'fx=0&') => {
		const page = await browser.page({ width: size[0], height: size[1] });
		await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&${fx}screen=screen_port&${query}`);
		assert.ok(await page.until('window.__hh && document.querySelector("[data-overlay]")'));
		await sleep(80);
		return page;
	};
	const FOCUS = `document.activeElement.dataset.tut ?? document.activeElement.outerHTML`;
	const TALK = `document.querySelector('[data-overlay="overlay_dialogue"]')`, COACH = `document.querySelector('[data-overlay="overlay_tutorial"]')`;

	test('every line fits at five frames in seven languages and with 40% more text; the buttons never move', async () => {
		const bad = [];
		for (const size of FRAMES) for (const lang of [...LANGS, 'en&pseudo=1']) {
			const page = await open(`lang=${lang}`, size);
			bad.push(...(await page.eval(`(async () => {
				const { QUESTS } = await import('/playable/haggle-harbor/data/quests.js'), out = [], wait = () => new Promise(done => setTimeout(done, 0));
				for (const [questId, quest] of Object.entries(QUESTS)) for (const scene of Object.keys(quest.scenes)) {
					__hh.openOverlay('overlay_dialogue', { questId, scene });
					const all = [...document.querySelectorAll('[data-overlay="overlay_dialogue"]')], root = all.at(-1), go = root.querySelector('.btn--primary'), top = go.getBoundingClientRect().top;
					for (let i = 0; i < quest.scenes[scene].length; i++) {
						const sheet = root.querySelector('.sheet'), r = go.getBoundingClientRect(), id = questId + ' ' + scene + ' ' + (i + 1);
						if (sheet.scrollHeight > sheet.clientHeight + 1 || sheet.scrollWidth > sheet.clientWidth + 1) out.push(id + ': scrolls');
						if (r.bottom > innerHeight || r.right > innerWidth || r.height < 44 || Math.abs(r.top - top) > 1) out.push(id + ': button at ' + r.top + ', was ' + top);
						if (sheet.getBoundingClientRect().top < 0) out.push(id + ': cut at the top');
						if (/[{}]|story\\./.test(sheet.textContent)) out.push(id + ': raw text');
						go.click();
					}
					await wait();
				}
				return out;
			})()`)).map(x => `${size.join('x')} ${lang} ${x}`), ...page.problems);
			await page.close();
		}
		assert.deepEqual(bad, []);
	});
	test('dialogue by keyboard: focus stays inside, one press one line, last line without Skip, focus goes back', async () => {
		const page = await open('lang=en');
		await page.click(`document.querySelector('[data-tut="dock-guild"]')`); await sleep(400);
		const held = await page.eval(FOCUS);
		await page.eval(`void __hh.openOverlay('overlay_dialogue', { questId: 'q_ch1_01', scene: 'turnin' })`);
		const at = () => page.eval(`[document.activeElement.dataset.action, ${TALK}.querySelector('.talk-count').textContent, ${TALK}.querySelector('h2').textContent]`);
		assert.deepEqual(await at(), ['dialogue-continue', '1/4', 'Broker Sen']);
		assert.deepEqual(await page.eval(`[${TALK}.getAttribute('role'), ${TALK}.getAttribute('aria-modal'), document.getElementById(${TALK}.getAttribute('aria-labelledby')).textContent, document.getElementById(${TALK}.getAttribute('aria-describedby')).textContent.length > 20]`), ['dialog', 'true', 'Broker Sen', true]);
		await sleep(450); await page.key('Tab'); assert.equal((await at())[0], 'dialogue-skip');
		await page.key('Tab'); assert.equal((await at())[0], 'dialogue-continue');
		await page.key('Digit1'); assert.equal(await page.eval(`document.querySelector('[data-screen]').dataset.screen`), 'screen_guild_hall');
		await page.eval('document.activeElement.blur()');
		await page.key('Enter'); assert.deepEqual(await at(), ['dialogue-continue', '2/4', 'Broker Sen']);
		await sleep(400); await page.click(`${TALK}.querySelector('.talk-face')`); assert.deepEqual(await at(), ['dialogue-continue', '3/4', 'Ledger']);
		await sleep(400); await page.click(`${TALK}.querySelector('.btn--primary')`); assert.deepEqual(await at(), ['dialogue-continue', '4/4', 'Broker Sen']);
		assert.equal(await page.eval(`${TALK}.querySelector('[data-action="dialogue-skip"]').hidden`), true);
		await sleep(400); await page.click(`${TALK}.querySelector('.btn--primary')`); await sleep(400);
		assert.equal(await page.eval(TALK), null);
		assert.equal(await page.eval(FOCUS), held, 'focus returns to where it was');
		await page.eval(`void __hh.openOverlay('overlay_dialogue', { questId: 'q_ch2_03', scene: 'pact' })`);
		await sleep(450); await page.key('Escape'); await sleep(350); assert.equal(await page.eval(TALK), null);
		await page.eval(`void __hh.openOverlay('overlay_dialogue', { questId: 'q_ch1_03', scene: 'start' })`); await sleep(350);
		assert.equal(await page.eval(TALK), null, 'a scene without lines closes itself');
		assert.deepEqual(page.problems, []);
		await page.close();
	});
	/** A real double click: the second press lands where the first one did, whatever stands there by then. */
	const twice = async (page, expression, gap) => {
		const at = await page.eval(`(() => { const e = ${expression}; if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
		assert.ok(at, expression);
		for (const clickCount of [1, 2]) {
			const from = Date.now();
			for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount });
			if (clickCount === 1) await sleep(Math.max(0, gap - (Date.now() - from)));
		}
		await sleep(150);
	};
	for (const fx of ['fx=0&', '']) test(`one double press does one thing${fx ? '' : ', with animations'}`, async () => {
		const page = await open('lang=en&overlay=overlay_tutorial', FRAMES[0], fx), bad = [];
		const see = () => page.eval(`({ screen: document.querySelector('[data-screen]').dataset.screen, talk: ${TALK}?.querySelector('.talk-count').textContent ?? null, off: __hh.getState().tutorialOff, other: document.querySelectorAll('[data-overlay]:not([data-overlay="overlay_dialogue"], [data-overlay="overlay_tutorial"])').length })`);
		const is = async (id, want) => { const got = await see(); for (const [k, x] of Object.entries(want)) if (got[k] !== x) bad.push(`${id}: ${k} is ${got[k]}, not ${x}`); };
		const talk = async (scene, lines) => { await page.eval(`__hh.goTo('screen_port'); void __hh.openOverlay('overlay_dialogue', { questId: 'q_ch1_01', scene: '${scene}' }); for (let i = 1; i < ${lines}; i++) ${TALK}.querySelector('.btn--primary').click()`); await sleep(450); };
		for (const gap of [120, 180, 250]) {
			const go = `${TALK}.querySelector('.btn--primary')`, skip = `${TALK}.querySelector('[data-action="dialogue-skip"]')`, home = { screen: 'screen_port', talk: null, other: 0 };
			await talk('turnin', 1); await twice(page, go, gap); await is(`next line, ${gap}`, { talk: '2/4' });
			await sleep(400); await twice(page, `${TALK}.querySelector('.talk-face')`, gap); await is(`sheet, ${gap}`, { talk: '3/4' });
			await sleep(400); await twice(page, skip, gap); await sleep(400); await is(`Skip, ${gap}`, home);
			await talk('turnin', 4); await twice(page, go, gap); await sleep(400); await is(`last line, ${gap}`, home);
			// The same place is a dock button now, so a later press must work again.
			await talk('turnin', 4);
			const under = await page.eval(`(() => { const r = ${go}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
			await page.click(go); await sleep(450);
			if (!(await page.eval(`Boolean(document.elementFromPoint(${under}).closest('button'))`))) bad.push('no control behind the button: the check proves nothing');
			await page.click(`document.elementFromPoint(${under}).closest('button')`); await sleep(200);
			if (await page.eval(`[...document.querySelectorAll('[data-screen]')].every(e => e.dataset.screen === 'screen_port')`)) bad.push(`${gap}: the port stayed dead after the scene`);
			// Presses that pass through the bubble, and bring Skip or a new screen under the pointer.
			for (const [tut, patch] of [['dock-market', 'cargo: {}'], ['dock-sail', 'cargo: { fish_sauce: { qty: 2, cost: 9 } }']]) {
				await page.eval(`__hh.setState({ ...structuredClone(__hh.getState()), ${patch} }); __hh.goTo('screen_port')`); await sleep(500);
				await twice(page, `document.querySelector('[data-tut="${tut}"]')`, gap); await is(`${tut}, ${gap}`, { off: false });
			}
			await page.eval(`__hh.setState({ ...structuredClone(__hh.getState()), cargo: {} }); __hh.goTo('screen_market')`); await sleep(500);
			await twice(page, `document.querySelector('[data-tut="market-action"]')`, gap); await is(`first purchase, ${gap}`, { off: false, screen: 'screen_market' });
		}
		// The press that hands in the quest opens the scene under the same pointer.
		await page.eval(`(async () => { const { QUESTS } = await import('/playable/haggle-harbor/data/quests.js'); const s = structuredClone(__hh.getState()); s.quests.q_ch1_01 = { state: 'ready', steps: Object.fromEntries(Object.entries(QUESTS.q_ch1_01.steps).map(([k, x]) => [k, x.target])) }; __hh.setState({ ...s, portId: 'lotus_float', cargo: {} }); __hh.goTo('screen_guild_hall'); })()`); await sleep(600);
		await twice(page, `document.querySelector('[data-action="quest.report"]')`, 250); await sleep(300); await is('report', { talk: '1/4' });
		assert.deepEqual([...bad, ...page.problems], []);
		await page.close();
		for (const size of FRAMES) for (const gap of [120, 250]) {
			const p = await open('lang=en&overlay=overlay_tutorial', size, fx); assert.ok(await p.until(LOOK)); await sleep(450);
			await twice(p, `${COACH}.querySelector('button')`, gap); await sleep(300);
			assert.deepEqual(await p.eval(`[__hh.getState().tutorialOff, document.querySelector('[data-screen]').dataset.screen, document.querySelectorAll('[data-overlay]').length]`), [true, 'screen_port', 0], `tutorial Skip ${size} ${gap}`);
			await p.close();
		}
	});
	test('keys: a double Enter or Space does one thing, Tab then Enter always works', async () => {
		const page = await open('lang=en&overlay=overlay_tutorial', FRAMES[0]), bad = [];
		const real = async code => { for (const type of ['keyDown', 'keyUp']) await page.cdp('Input.dispatchKeyEvent', { type, code, key: { Enter: 'Enter', Space: ' ', Tab: 'Tab' }[code], windowsVirtualKeyCode: { Enter: 13, Space: 32, Tab: 9 }[code], ...(type === 'keyDown' && code !== 'Tab' && { text: code === 'Enter' ? '\r' : ' ' }) }); };
		const see = () => page.eval(`[document.querySelector('[data-screen]').dataset.screen, ${TALK}?.querySelector('.talk-count').textContent ?? null, document.querySelectorAll('[data-screen]').length, __hh.getState().tutorialOff].join()`);
		const is = async (id, want) => { const got = await see(); if (got !== want) bad.push(`${id}: ${got}, not ${want}`); };
		const talk = async lines => { if (await page.eval(`Boolean(${TALK})`)) { await page.key('Escape'); await sleep(400); } await page.eval(`__hh.goTo('screen_port')`); await sleep(400); await page.eval(`document.querySelector('[data-tut="dock-guild"]').focus(); void __hh.openOverlay('overlay_dialogue', { questId: 'q_ch1_01', scene: 'turnin' }); for (let i = 1; i < ${lines}; i++) ${TALK}.querySelector('.btn--primary').click()`); };
		for (const code of ['Enter', 'Space']) for (const gap of [120, 250]) {
			await talk(1); await sleep(400); await real(code); await sleep(gap - 60); await real(code); await sleep(100); await is(`${code} next, ${gap}`, 'screen_port,2/4,1,false');
			await talk(4); await sleep(400); await real(code); await sleep(gap - 60); await real(code); await sleep(400); await is(`${code} last line, ${gap}`, 'screen_port,,1,false');
			await real(code); await sleep(400); await is(`${code} later, ${gap}`, 'screen_guild_hall,,1,false');
		}
		// Once a scene takes presses: Tab to Skip, Enter. Right after it closes: Tab to the next dock button, Enter.
		await talk(1); await sleep(450); await real('Tab'); await real('Enter'); await is('Tab, Enter after opening', 'screen_port,,1,false');
		await sleep(400); await talk(4); await sleep(400); await real('Enter');
		await page.until(`document.activeElement.dataset.tut === 'dock-guild'`, 300); await real('Tab'); await real('Enter'); await sleep(100); await is('Tab, Enter after closing', 'screen_shipyard,,1,false');
		await page.eval(`__hh.goTo('screen_port')`); await page.until(LOOK); await sleep(400);
		await page.eval(`${COACH}.querySelector('button').focus()`); await real('Enter'); await sleep(60); await real('Enter'); await sleep(400); await is('Skip twice', 'screen_port,,1,true');
		await real('Enter'); await sleep(200); await is('Enter on the target later', 'screen_market,,1,true');
		assert.deepEqual([...bad, ...page.problems], []);
		await page.close();
	});
	test('a new conversation takes no press for 400 ms: mouse, touch, keys, Skip, Escape, held keys', async () => {
		const page = await open('lang=en', FRAMES[1], ''), bad = [], WAYS = ['mouse', 'Skip', 'touch', 'Enter', 'Space', 'Escape', 'Tab'];
		await page.eval(`for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, e => { window.__at ??= e.timeStamp - window.__shown; }, true)`);
		const KEY = { Enter: ['Enter', 13, '\r'], Space: [' ', 32, ' '], Escape: ['Escape', 27], Tab: ['Tab', 9] };
		const key = (type, code, more = {}) => page.cdp('Input.dispatchKeyEvent', { type, code, key: KEY[code][0], windowsVirtualKeyCode: KEY[code][1], ...(type === 'keyDown' && { text: KEY[code][2] }), ...more });
		const look = () => page.eval(`[${TALK}?.querySelector('.talk-count').textContent ?? null, document.activeElement?.dataset.action ?? null].join()`);
		const begin = async scene => {
			if (await page.eval(`Boolean(${TALK} && !${TALK}.inert)`)) { await sleep(700); await key('keyDown', 'Escape'); await key('keyUp', 'Escape'); }
			await sleep(700);
			return page.eval(`window.__at = undefined; window.__shown = performance.now(); void __hh.openOverlay('overlay_dialogue', { questId: 'q_ch1_01', scene: '${scene}' });`);
		};
		const press = async (way, [x, y], [px, py] = []) => {
			if (way === 'mouse' || way === 'Skip') { for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: way === 'Skip' ? px : x, y: way === 'Skip' ? py : y, button: 'left', clickCount: 1 }); }
			else if (way === 'touch') { await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
			else { await key('keyDown', way); await key('keyUp', way); }
		};
		// The page gives nothing the focus before its first press, and the sheet slides in: press once and measure at rest.
		await key('keyDown', 'Tab'); await key('keyUp', 'Tab'); await begin('turnin'); await sleep(700);
		const [spot, skip] = await page.eval(`['continue', 'skip'].map(a => { const r = ${TALK}.querySelector('[data-action="dialogue-' + a + '"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })`);
		// The bus to Chrome is not exact to the millisecond, so each press is judged by the time it really came, and one too near the limit is done again.
		for (const way of WAYS) for (const wish of [50, 200, 360, 390, 450]) for (let tries = 0, shift = 0; ; tries++) {
			await begin('turnin');
			const spent = await page.eval('performance.now() - __shown');
			await sleep(Math.max(0, wish - spent - 6 - shift));
			await press(way, spot, skip);
			const at = await page.eval('window.__at'), wanted = wish < 400 ? at < 398 && at > wish - 40 : at > 422 && at < 520;
			if (!wanted) { if (tries > 12) { bad.push(`${way} ${wish}: came at ${at}`); break; } shift += (at - wish) / 2; continue; }
			await sleep(120);
			const got = await look(), done = { mouse: '2/4,dialogue-continue', touch: '2/4,dialogue-continue', Enter: '2/4,dialogue-continue', Space: '2/4,dialogue-continue', Tab: '1/4,dialogue-skip' }[way];
			const ok = wish < 400 ? got === '1/4,dialogue-continue' : done ? got === done : !(await page.eval(`${TALK} && !${TALK}.inert`));
			if (!ok) bad.push(`${way} at ${Math.round(at)}: ${got}`);
			break;
		}
		// Held from before the scene and from its first moment, then let go; the next press works.
		for (const code of ['Enter', 'Space']) for (const before of [true, false]) {
			await begin('turnin'); await sleep(700); await key('keyDown', 'Escape'); await key('keyUp', 'Escape'); await sleep(700);
			await page.eval('document.activeElement.blur()'); // else the key would press a button of the port
			if (before) await key('keyDown', code);
			await page.eval(`void __hh.openOverlay('overlay_dialogue', { questId: 'q_ch1_02', scene: 'turnin' })`);
			for (let i = 0; i < 20; i++) { await key('keyDown', code, { autoRepeat: before || i > 0 }); await sleep(45); }
			await key('keyUp', code); await sleep(80);
			if (await look() !== '1/4,dialogue-continue') bad.push(`held ${code}, ${before ? 'from before' : 'from the start'}: ${await look()}`);
			await sleep(400); await key('keyDown', code); await key('keyUp', code); await sleep(80);
			if (await look() !== '2/4,dialogue-continue') bad.push(`${code} after letting go: ${await look()}`);
		}
		// Normal reading: from the second line on nothing waits longer than the shared 350 ms.
		await begin('turnin'); await sleep(650);
		for (const want of ['2/4', '3/4', '4/4']) { await press('mouse', spot); await sleep(30); const got = (await look()).split(',')[0]; if (got !== want) bad.push(`reading: ${got}, not ${want}`); await sleep(370); }
		assert.deepEqual([...bad, ...page.problems], []);
		await page.close();
	});
	test('two conversations in a row: a double press up to 400 ms apart keeps the first line', async () => {
		const bad = [];
		for (const way of ['mouse', 'Enter']) for (const gap of [200, 360, 385]) for (let tries = 0, done = false; !done; tries++) {
			const page = await open('lang=en', FRAMES[1], '');
			await page.eval(`window.__presses = []; for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, e => __presses.push(e.timeStamp), true)`);
			await sleep(500);
			const spot = await page.eval(`(async () => { const say = (questId, scene) => __hh.openOverlay('overlay_dialogue', { questId, scene }); void say('q_ch1_01', 'turnin').then(() => say('q_ch1_02', 'start')); for (let i = 1; i < 4; i++) ${TALK}.querySelector('.btn--primary').click(); const r = ${TALK}.querySelector('.btn--primary').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
			await sleep(700);
			const press = async () => { if (way === 'mouse') for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: spot[0], y: spot[1], button: 'left', clickCount: 1 }); else for (const type of ['keyDown', 'keyUp']) await page.cdp('Input.dispatchKeyEvent', { type, code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' && { text: '\r' }) }); };
			const from = Date.now(); await press(); await sleep(gap - 4 * tries - (Date.now() - from)); await press(); await sleep(250);
			if (await page.eval('__presses[1] - __presses[0]') > 398 && tries < 8) { await page.close(); continue; } // came too late: again
			done = true;
			const count = () => page.eval(`${TALK}?.querySelector('.talk-count').textContent + ' ' + document.activeElement?.dataset.action`);
			if (await count() !== '1/2 dialogue-continue') bad.push(`${way} ${gap}: ${await count()}`);
			await sleep(400); await press(); await sleep(80);
			if (await count() !== '2/2 dialogue-continue') bad.push(`${way} ${gap}, later: ${await count()}`);
			bad.push(...page.problems); await page.close();
		}
		assert.deepEqual(bad, []);
	});
	test('the first press right after the start is never swallowed', async () => {
		// The opening scene is made and closed during the start.
		for (let i = 0; i < 4; i++) {
			const page = await open('lang=en');
			await page.click(`document.querySelector('[data-tut="dock-guild"]')`, { fast: true }); await sleep(100);
			assert.equal(await page.eval(`document.querySelector('[data-screen]').dataset.screen`), 'screen_guild_hall');
			await page.close();
		}
	});
	/** Where the bubble stands against its target. */
	const LOOK = `(() => { const c = ${COACH}, b = c?.querySelector('.coach'), t = document.querySelector('[aria-describedby~="' + (b?.querySelector('p').id) + '"]');
		if (!b || b.hidden || !t) return null; const r = b.getBoundingClientRect(), q = t.getBoundingClientRect(), s = b.querySelector('button').getBoundingClientRect();
		const rect = e => e.getBoundingClientRect(), hit = e => { const k = rect(e); return Math.min(k.right, r.right) - Math.max(k.left, r.left) > .5 && Math.min(k.bottom, r.bottom) - Math.max(k.top, r.top) > .5; };
		const port = document.querySelector('[data-tut="map-port"]'), name = port && [...document.querySelectorAll('.chart .name')].filter(e => Math.min(rect(e).right, rect(port).right) > Math.max(rect(e).left, rect(port).left)).sort((a, b) => Math.abs(rect(a).bottom - rect(port).bottom) - Math.abs(rect(b).bottom - rect(port).bottom))[0], ring = rect(c.querySelector('.coach-ring'));
		const must = [...document.querySelectorAll('[data-tut="coins"], [data-tut="hold"], [data-tut="wind"], ' + (t.dataset.tut === 'dock-sail' ? '' : '[data-tut="market-row"], ') + (innerWidth > innerHeight * 1.25 ? '[data-tut^="dock-"], ' : '') + '.tray, [data-tut="map-port"]'), name, document.querySelector('[data-tut="map-depart"]')?.closest('.panel')].filter(e => e?.getClientRects().length && (!e.querySelector('[data-tut="map-depart"]') || document.querySelector('[data-tut="map-depart"]').getClientRects().length));
		const cut = name && t === port && !(rect(name).left >= ring.left && rect(name).right <= ring.right && rect(name).bottom <= ring.bottom);
		return { hides: must.filter(hit).map(e => e.dataset.tut ?? e.className), cut: Boolean(cut), named: !port || Boolean(name), tut: t.dataset.tut, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, over: Math.min(r.right, q.right) > Math.max(r.left, q.left) && Math.min(r.bottom, q.bottom) > Math.max(r.top, q.top), skip: s.width >= 44 && s.height >= 44, wide: r.width <= 300 && [...b.querySelectorAll('p, .coach-count, button')].every(e => { const k = e.getBoundingClientRect(); return k.left >= r.left && k.right <= r.right && e.scrollWidth <= e.clientWidth + 1; }) }; })()`;
	test('tutorial bubble: on the screen, hides neither target, status bar, trade tray, fish row, nor port and its name, at five frames in seven languages and 40% longer', async () => {
		const bad = [];
		for (const size of FRAMES) for (const lang of [...LANGS, 'en&pseudo=1']) {
			const page = await open(`lang=${lang}&overlay=overlay_tutorial`, size), fish = '{ fish_sauce: { qty: 2, cost: 9 } }';
			for (const [screen, patch, then] of [['screen_port', '{}'], ['screen_market', '{}'], ['screen_port', `{ cargo: ${fish} }`], ['screen_market', `{ cargo: ${fish} }`], ['screen_sea_map', `{ cargo: ${fish} }`], ['screen_sea_map', `{ cargo: ${fish} }`, `document.querySelector('.node[data-port="lotus_float"]').click()`], ['screen_port', `{ cargo: ${fish}, portId: 'lotus_float' }`], ['screen_market', `{ cargo: ${fish}, portId: 'lotus_float' }`]]) {
				await page.eval(`__hh.setState({ ...structuredClone(__hh.getState()), cargo: {}, portId: 'lantern_wharf', ...${patch} }); __hh.goTo('${screen}')`);
				await sleep(320);
				if (then) { await page.eval(then); await sleep(320); }
				const seen = await page.until(LOOK, 900), id = `${size.join('x')} ${lang} ${screen} ${seen?.tut}`;
				if (!seen) { if (!(await page.eval(`document.querySelector('[data-screen="${screen}"]').classList.contains('is-placeholder')`))) bad.push(`${id}: no bubble`); continue; }
				if (!seen.inside || seen.over || !seen.skip || !seen.wide || seen.hides.length || seen.cut || !seen.named) bad.push(`${id}: ${JSON.stringify(seen)}`);
			}
			bad.push(...page.problems);
			await page.close();
		}
		assert.deepEqual(bad, []);
	});
	test('S10-m1: no dock button is covered while any free place exists, every step on every dock screen', async () => {
		const bad = [], fish = 'cargo: { fish_sauce: { qty: 2, cost: 9 } }';
		for (const size of FRAMES) for (const lang of ['en', 'vi', 'th', 'en&pseudo=1']) {
			const page = await open(`lang=${lang}&overlay=overlay_tutorial`, size);
			await page.eval(`window.__quest = structuredClone(__hh.getState().quests)`);
			for (const [step, patch, ready] of [[1, 'cargo: {}', false], [3, fish, false], [5, `${fish}, portId: 'lotus_float'`, false], [6, "cargo: {}, portId: 'lotus_float'", true]]) for (const screen of ['screen_port', 'screen_market', 'screen_guild_hall', 'screen_shipyard', 'screen_sea_map']) {
				await page.eval(`{ const quests = structuredClone(__quest); if (${ready}) quests.q_ch1_01 = { state: 'ready', steps: { s1: 1, s2: 1 } }; __hh.setState({ ...structuredClone(__hh.getState()), ${patch}, quests }); __hh.goTo('${screen}'); }`);
				await sleep(320);
				const seen = await page.eval(`(() => { const b = document.querySelector('.coach'); if (!b || b.hidden) return null; const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, all = q => [...document.querySelectorAll(q)].filter(e => e.getClientRects().length).map(box);
					const dock = all('[data-tut^="dock-"]'), go = document.querySelector('[data-tut="map-depart"]'), must = [...dock, ...all('[data-tut="coins"], [data-tut="hold"], [data-tut="wind"], [data-tut="market-row"], .tray, [data-tut="map-port"]'), ...(go?.getClientRects().length ? [box(go.closest('.panel'))] : [])];
					const hit = (r, k) => Math.min(r[2], k[2]) - Math.max(r[0], k[0]) > .5 && Math.min(r[3], k[3]) - Math.max(r[1], k[1]) > .5, r = box(b), w = r[2] - r[0], h = r[3] - r[1], covered = dock.filter(k => hit(r, k)).length;
					let free = null; if (covered) for (let y = 4; y + h <= innerHeight - 4 && !free; y += 2) for (let x = 4; x + w <= innerWidth - 4 && !free; x += 2) if (!must.some(k => hit([x, y, x + w, y + h], k))) free = [x, y];
					return { covered, free }; })()`);
				if (seen?.free) bad.push(`${size.join('x')} ${lang} step ${step} ${screen}: covers ${seen.covered}, free at ${seen.free}`);
				else if (seen?.covered) console.log(`no free place: ${size.join('x')} ${lang} step ${step} ${screen}`);
			}
			bad.push(...page.problems); await page.close();
		}
		assert.deepEqual(bad, []);
	});
	test('tutorial never blocks: presses go through, it hides under overlays, Skip follows the target and ends it', async () => {
		const page = await open('lang=en&overlay=overlay_tutorial');
		assert.equal((await page.until(LOOK)).tut, 'dock-market');
		assert.equal(await page.eval(`(() => { const r = ${COACH}.querySelector('.coach p').getBoundingClientRect(); return Boolean(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('[data-overlay]')); })()`), false, 'the text lets presses through');
		assert.notEqual(await page.eval('document.activeElement.dataset.action'), 'tutorial-skip');
		await sleep(400); await page.key('KeyP'); assert.equal(await page.until(`!(${LOOK})`), true);
		await sleep(400); await page.key('Escape'); assert.ok(await page.until(LOOK));
		await sleep(400); await page.key('KeyL'); assert.equal(await page.until(`!(${LOOK})`), true, 'hidden by the ledger');
		await sleep(400); await page.key('KeyL'); assert.ok(await page.until(LOOK)); await sleep(400);
		await page.eval(`document.querySelector('[data-tut="dock-market"]').focus()`);
		await page.key('Tab'); assert.equal(await page.eval('document.activeElement.dataset.action'), 'tutorial-skip');
		await page.key('Tab'); assert.equal(await page.eval('document.activeElement.dataset.tut'), 'dock-guild');
		await page.eval(`document.querySelector('[data-tut="dock-market"]').focus()`);
		await page.key('Tab');
		// page.key sends Enter without its character, and Chrome presses a focused button only with it.
		for (const type of ['keyDown', 'keyUp']) await page.cdp('Input.dispatchKeyEvent', { type, code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' && { text: '\r' }) });
		assert.ok(await page.until(`!(${COACH})`));
		assert.deepEqual(await page.eval(`[__hh.getState().tutorialOff, document.activeElement.dataset.tut, document.querySelector('[data-tut="dock-market"]').hasAttribute('aria-describedby')]`), [true, 'dock-market', false]);
		await page.eval(`__hh.goTo('screen_market')`); await sleep(300); assert.equal(await page.eval(COACH), null, 'gone for good');
		assert.deepEqual(page.problems, []);
		await page.close();
	});
});
