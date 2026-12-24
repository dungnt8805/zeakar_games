// Owned by QA. S10-1, S10-2: story-quests, onboarding-tutorial, captains, DIALOGUE_SCRIPT. Run: node --test scripts/haggle-harbor/unit/s10.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doc } from '../lib/paths.mjs';
import * as M from '../lib/model.mjs';
import { act, atSea, createCampaign, data, done, eventProblems, finished, needs, PORT_RULES, problemsOf, randomState, refused, sys } from '../lib/rig.mjs';

const { quests, tutorial } = sys, ALL = needs(10, ...PORT_RULES);
const COINS = { q_ch1_01: 60, q_ch1_02: 160, q_ch1_03: 240, q_ch2_01: 500, q_ch2_02: 750, q_ch2_03: 1250 };
const HOME = { q_ch1_01: 'lotus_float', q_ch1_02: 'salt_dune', q_ch1_03: 'blue_kiln', q_ch2_01: 'agar_bay', q_ch2_02: 'lotus_float', q_ch2_03: 'lantern_wharf' };
// Lines as written: scene -> [key, speaker] in the order of the table.
const LINES = Object.fromEntries(M.QUESTS.map(q => [q, {}]));
for (const m of doc('narrative/DIALOGUE_SCRIPT.md').matchAll(/^\| `(story\.(q_\w+)\.\w\d)` \| `(\w+)` \| `(\w+)` \|/gm)) (LINES[m[2]][m[3]] ??= []).push({ key: m[1], speaker: m[4] });

finished(10);
test('S10 captains: factors, percent shown, own skill', () => {
	for (const id of M.CAPTAINS) assert.deepEqual({ ...data.captains.CAPTAINS[id] }, { skillId: M.OWN_SKILL[id], contractRewardMul: M.REWARD_MUL[id] ?? 1, tollMul: M.TOLL_MUL[id] ?? 1, firepowerMul: M.FIRE_MUL[id] ?? 1, upkeepMul: M.UPKEEP_MUL[id] ?? 1, encounterMul: M.MEET_MUL[id] ?? 1, percent: { captain_mai: 10, captain_khoi: 6, captain_ba_sau: 10 }[id] }, id);
});
test('S10 quest table and the scene of each of the 39 lines', () => {
	const step = (type, target, more = {}) => ({ type, target, ...more }), Q = data.quests.QUESTS;
	const STEPS = {
		q_ch1_01: { s1: step('buy', 1, { goodId: 'fish_sauce', portId: 'lantern_wharf' }), s2: step('sell', 1, { portId: 'lotus_float' }) }, q_ch1_02: { s1: step('contract', 2), s2: step('deliver', 6, { goodId: 'sticky_rice', portId: 'salt_dune' }) },
		q_ch1_03: { s1: step('arrive', 1, { portId: 'blue_kiln' }), s2: step('deliver', 6, { goodId: 'sedge_mats', portId: 'blue_kiln' }) }, q_ch2_01: { s1: step('encounter', 1, { enemyId: 'black_wave_cutter' }), s2: step('deliver', 4, { goodId: 'blue_ceramics', portId: 'agar_bay' }) },
		q_ch2_02: { s1: step('trust', 3, { tierId: 'trust_regular' }) }, q_ch2_03: { s1: step('defeat', 1, { enemyId: 'black_wave_flagship' }) },
	};
	assert.equal(Object.values(LINES).flatMap(Object.values).flat().length, 39);
	for (const id of M.QUESTS) {
		const q = Q[id]; assert.deepEqual([q.chapterId, q.turnInPortId, Math.round(q.rewardT * M.T[q.chapterId]), Math.round(q.rewardG * 20)], [id.slice(2, 5), HOME[id], COINS[id], id === 'q_ch2_03' ? 5 : 10], id);
		for (const [k, want] of Object.entries(STEPS[id])) for (const [field, value] of Object.entries(want)) assert.equal(q.steps[k][field], value, `${id} ${k} ${field}`);
		assert.deepEqual(Object.keys(q.steps), Object.keys(STEPS[id]));
		for (const scene of ['start', 'arrive', 'boss_intro', 'boss_win', 'pact', 'ending', 'turnin']) assert.deepEqual(quests.sceneLines(id, scene).map(l => ({ key: l.key, speaker: l.speaker })), LINES[id][scene] ?? [], `${id} ${scene}`);
	}
});
test('S10 a new campaign', () => {
	const q = quests.initQuests(); assert.deepEqual(q, M.questsAt('q_ch1_01'));
	M.QUESTS.forEach((id, i) => assert.equal(quests.stageOf(M.makeState({ quest: id })), i < 3 ? 'ch1' : 'ch2')); assert.equal(quests.stageOf(M.makeState({ quest: null })), 'free_trade'); assert.equal(quests.currentQuest(M.makeState({ quest: null })), null);
});

/** A campaign driven by the events other streams send; the quest code reacts as dispatch() makes it. */
class Story {
	constructor(captainId) { this.s = createCampaign({ captainId, seed: 5 }); this.s.quests = quests.initQuests(); this.s.coins = 100_000; this.lines = []; this.events = []; this.take([{ type: 'campaignStarted', captainId, seed: 5 }, { type: 'sceneRequested', questId: 'q_ch1_01', scene: 'start' }]); }
	take(list) { for (const e of list) { assert.deepEqual(eventProblems(e), []); this.events.push(e); if (e.type === 'sceneRequested') this.lines.push(...quests.sceneLines(e.questId, e.scene).map(l => l.key)); } this.sound(); }
	sound() { const open = M.QUESTS.filter(id => ['active', 'ready'].includes(this.s.quests[id].state)); assert.equal(open.length, this.s.quests.q_ch2_03.state === 'done' ? 0 : 1, 'exactly one quest is open'); assert.equal(quests.currentQuest(this.s), open[0] ?? null); assert.deepEqual(problemsOf(this.s), []); this.s = JSON.parse(JSON.stringify(this.s)); }
	send(type, payload, change = () => {}) { const d = structuredClone(this.s), queue = [{ type, ...payload }]; change(d); const emit = (t, p = {}) => queue.push({ type: t, ...p }); for (let i = 0; i < queue.length; i++) quests.onEvent(d, queue[i], emit); this.s = d; this.take(queue); return queue; }
	act(type, args) { const r = done(this.s, type, args); this.s = structuredClone(r.state); this.take(r.events); return r.events; }
	buy(goodId, qty, portId = this.s.portId) { this.go(portId); return this.send('goodsBought', { goodId, qty, cost: qty, credit: false, coinBefore: 1, coinAfter: 1, holdUsed: 1, hold: 20 }, d => { d.cargo[goodId] = { qty: (d.cargo[goodId]?.qty ?? 0) + qty, cost: qty }; }); }
	sell(goodId, qty) { return this.send('goodsSold', { goodId, qty, revenue: qty, costBasis: 0, profit: qty, coinBefore: 1, coinAfter: 1, holdUsed: 0, hold: 20 }, d => { d.cargo[goodId].qty -= qty; if (!d.cargo[goodId].qty) delete d.cargo[goodId]; }); }
	go(portId, more = {}) { if (portId === this.s.portId && !more.force) return []; return this.send('arrived', { portId, towed: false, turnedBack: false, day: this.s.day + 3, phaseId: M.phaseOf(this.s.day + 3), ...more.event }, d => { d.day += 3; d.portId = portId; d.voyage = null; }); }
	contract() { return this.send('contractCompleted', { contractId: 'c', templateId: 'contract_consign', portId: this.s.portId, rewardCoin: 1, trustDelta: 2 }); }
	trust(portId, after) { const before = this.s.trust[portId]; return this.send('trustChanged', { portId, before, after, tierBefore: M.TIERS[M.tierNo(before)], tierAfter: M.TIERS[M.tierNo(after)], cause: 'trade' }, d => { d.trust[portId] = after; }); }
	/** One meeting at sea with this end. Afterwards the ship lands. */
	meet(from, to, enemyId, script, outcome) {
		this.go(from); this.s = atSea(this.s, to, 'encounter', { enemyId, script }); const isBoss = enemyId === 'black_wave_flagship', back = outcome === 'lose';
		this.send('encounterStarted', { enemyId, isBoss, day: 1 });
		this.send('encounterResolved', { enemyId, isBoss, choiceId: outcome === 'settled' ? 'enc_settle' : 'enc_fight', outcome, coinDelta: 0, cargoLost: [], loot: [], leftBehind: 0, hullBefore: 9, hullAfter: 9, turnedBack: false }, d => { d.voyage.encounter.outcome = outcome; d.voyage.leg = 'result'; d.voyage.towed = back; if (back) d.voyage.landPortId = from; });
		this.send('voyageResumed', { enemyId, isBoss, outcome, returning: back }, d => { d.voyage.leg = back ? 'returning' : 'sailing'; }); this.go(back ? from : to, { force: true, event: { towed: back } });
	}
	report() {
		const id = quests.currentQuest(this.s), before = structuredClone(this.s); assert.equal(this.s.quests[id].state, 'ready', id);
		if (HOME[id] !== this.s.portId) { assert.equal(quests.canReport(this.s), false); refused(this.s, 'quest.report', {}, 'wrongPort', { portId: HOME[id] }); assert.deepEqual([quests.objective(this.s).key, quests.objective(this.s).portId, quests.objective(this.s).stepId], ['story.step.turnin', HOME[id], null]); this.go(HOME[id]); before.portId = HOME[id]; }
		assert.equal(quests.canReport(this.s), true); const events = this.act('quest.report'); assert.equal(this.s.coins - before.coins, COINS[id], `${id} coins`);
		for (const p of M.PORTS) assert.equal(this.s.trust[p] - before.trust[p], id === 'q_ch2_03' ? 5 : p === HOME[id] ? 10 : 0, `${id} trust at ${p}`);
		const main = events.find(e => e.type === 'questStateChanged' && e.state === 'done'); assert.deepEqual([main.questId, main.rewardCoin, main.chapterDone], [id, COINS[id], ['q_ch1_03', 'q_ch2_03'].includes(id)]);
		for (let i = 0; i < 9; i++) assert.equal(act(this.s, 'quest.report').ok, quests.canReport(this.s)); return events;
	}
	deliver(goodId, portId, total) {
		this.go(portId); refused(this.s, 'quest.deliver', {}, 'missingGoods'); this.s = structuredClone(this.s); let left = total;
		for (const have of [1, total + 3]) { const s = this.s.cargo[goodId]?.qty ?? 0; this.s.cargo[goodId] = { qty: s + have, cost: 0 }; const n = Math.min(left, s + have); assert.deepEqual(quests.deliverQuote(this.s), { goodId, n, blocked: null }); this.act('quest.deliver'); left -= n; }
		assert.equal(this.s.cargo[goodId]?.qty, 4, 'only what is missing is taken'); this.s = { ...this.s, cargo: {} }; refused(this.s, 'quest.deliver', {}, 'invalid');
	}
}
for (const captainId of M.CAPTAINS) for (const ending of ['fight', 'pact']) test(`S10-1 whole story, ${captainId}, ending ${ending}`, ALL, () => {
	const g = new Story(captainId), state = id => g.s.quests[id].state;
	assert.deepEqual([quests.objective(g.s).key, quests.objective(g.s).stepId, quests.objective(g.s).portId], ['story.step.buy', 's1', 'lantern_wharf']);
	if (ending === 'fight') g.buy('fish_sauce', 3); else { g.buy('sedge_mats', 3); assert.equal(state('q_ch1_01'), 'active'); }
	g.go('lotus_float'); g.sell(ending === 'fight' ? 'fish_sauce' : 'sedge_mats', 1); assert.equal(state('q_ch1_01'), 'ready', 'selling anything at lotus_float also closes the buying step'); g.s.cargo = {}; g.report();
	assert.equal(state('q_ch1_02'), 'active'); assert.equal(M.isOpen(g.s, 'blue_kiln'), false); g.contract(); g.contract(); g.contract(); assert.equal(g.s.quests.q_ch1_02.steps.s1, 2, 'steps stop at their target');
	g.deliver('sticky_rice', 'salt_dune', 6); assert.ok(g.report().some(e => e.type === 'portUnlocked' && e.portId === 'blue_kiln')); g.go('lantern_wharf');
	g.meet('lantern_wharf', 'blue_kiln', 'reef_raider', 'raider', 'lose'); assert.equal(g.s.flags.metRaider, true, 'only one scripted raider'); assert.equal(g.s.quests.q_ch1_03.steps.s1, 0, 'being towed is not an arrival');
	const arrive = g.go('blue_kiln'); assert.equal(arrive.filter(e => e.type === 'sceneRequested' && e.scene === 'arrive').length, 1); g.go('lantern_wharf'); assert.equal(g.go('blue_kiln').filter(e => e.type === 'sceneRequested').length, 0, 'the arrival scene plays once');
	g.deliver('sedge_mats', 'blue_kiln', 6); assert.ok(g.report().some(e => e.type === 'portUnlocked' && e.portId === 'agar_bay')); assert.equal(quests.stageOf(g.s), 'ch2');
	g.meet('lantern_wharf', 'agar_bay', 'black_wave_cutter', 'cutter', 'lose'); assert.deepEqual([g.s.losses.cutter, g.s.quests.q_ch2_01.steps.s1], [1, 0]); g.meet('lantern_wharf', 'agar_bay', 'black_wave_cutter', 'cutter', ending === 'fight' ? 'win' : 'passed'); assert.equal(g.s.quests.q_ch2_01.steps.s1, 1);
	g.deliver('blue_ceramics', 'agar_bay', 4); g.report();
	if (ending === 'fight') { g.trust('lantern_wharf', 20); g.trust('lotus_float', 20); assert.equal(g.s.quests.q_ch2_02.steps.s1, 2); g.trust('lotus_float', 19); assert.equal(quests.questSteps(g.s, 'q_ch2_02')[0].value, 1, 'counts the ports that hold the tier now'); }
	for (const p of ['lantern_wharf', 'lotus_float', 'salt_dune']) if (g.s.trust[p] < 20) g.trust(p, 20);
	assert.equal(state('q_ch2_02'), 'ready'); const fell = structuredClone(g.s); g.trust('salt_dune', 19); assert.equal(state('q_ch2_02'), 'ready', 'finished stays finished'); g.s = fell; g.report(); const pact = quests.pactProgress(g.s); assert.deepEqual([pact.need, pact.have, pact.ready], [5, M.PORTS.filter(p => g.s.trust[p] >= 20).length, false]);
	g.meet('salt_dune', 'agar_bay', 'black_wave_flagship', 'boss', 'lose'); assert.deepEqual([g.s.losses.boss, g.s.flags.bossMet, g.s.ending], [1, true, null]);
	if (ending === 'pact') { for (const p of M.PORTS) if (g.s.trust[p] < 20) g.trust(p, 20); assert.equal(g.s.flags.pactReady, true); g.trust('blue_kiln', 12); assert.deepEqual([g.s.flags.pactReady, quests.pactProgress(g.s).ready], [true, true], 'once ready, always ready'); }
	g.meet('agar_bay', 'salt_dune', 'black_wave_flagship', 'boss', ending === 'fight' ? 'win' : 'settled'); assert.deepEqual([g.s.ending, state('q_ch2_03')], [ending, 'ready']); g.report();
	assert.equal(quests.stageOf(g.s), 'free_trade'); assert.equal(quests.objective(g.s), null); refused(g.s, 'quest.report'); assert.equal(g.events.filter(e => e.type === 'campaignFinished').length, 1);
	const order = ['start', 'arrive', 'boss_intro', ending === 'fight' ? 'boss_win' : 'pact', 'ending', 'turnin'], want = M.QUESTS.flatMap(q => order.flatMap(scene => (LINES[q][scene] ?? []).map(l => l.key)));
	assert.deepEqual(g.lines, want); assert.equal(g.lines.length, ending === 'fight' ? 36 : 38);
});
test('S10-1 q_ch2_02 and the pact count what is already there', ALL, () => {
	const base = M.makeState({ quest: 'q_ch2_01', ready: true, portId: 'agar_bay', trust: { lantern_wharf: 20, lotus_float: 25, salt_dune: 90 } }), r = done(base, 'quest.report');
	assert.equal(r.state.quests.q_ch2_02.state, 'ready'); const mine = r.events.filter(e => e.questId === 'q_ch2_02').map(e => e.scene ?? e.state ?? e.type); assert.ok(mine.includes('active') && mine.includes('ready') && mine.includes('start'), mine.join());
	const last = done(M.makeState({ quest: 'q_ch2_02', ready: true, portId: 'lotus_float', trust: 20 }), 'quest.report'); assert.equal(last.state.flags.pactReady, true, 'five ports before the quest starts');
	const four = done(M.makeState({ quest: 'q_ch2_02', ready: true, portId: 'lotus_float', trust: { lantern_wharf: 20, lotus_float: 9, salt_dune: 20, blue_kiln: 20, agar_bay: 20 } }), 'quest.report'); assert.equal(four.state.flags.pactReady, false);
	const reward = done(M.makeState({ quest: 'q_ch2_02', ready: true, portId: 'lotus_float', trust: { lantern_wharf: 20, lotus_float: 12, salt_dune: 20, blue_kiln: 20, agar_bay: 20 } }), 'quest.report'); assert.equal(reward.state.flags.pactReady, true, 'the reward itself can complete the pact');
});
test('S10-1 q_ch1_03 reported from blue_kiln itself, and a wrong enemy or route does not count', ALL, () => {
	const g = new Story('captain_mai'); g.s.quests = M.questsAt('q_ch2_01'); g.meet('blue_kiln', 'lantern_wharf', 'black_wave_cutter', null, 'win'); g.meet('lantern_wharf', 'agar_bay', 'reef_raider', null, 'win'); assert.equal(g.s.quests.q_ch2_01.steps.s1, 0);
	const early = new Story('captain_mai'); early.contract(); early.go('salt_dune'); assert.deepEqual(early.s.quests, M.questsAt('q_ch1_01'), 'steps of later quests do not count early'); early.buy('sea_salt', 2); early.sell('sea_salt', 1); assert.equal(early.s.quests.q_ch1_01.state, 'active', 'only lotus_float counts');
});
test('S10-1 objective, ledger steps and hand-over on 1,000 random states', ALL, () => {
	const r = M.stream(101), TYPE = { q_ch1_01: ['buy', 'sell'], q_ch1_02: ['contract', 'deliver'], q_ch1_03: ['arrive', 'deliver'], q_ch2_01: ['encounter', 'deliver'], q_ch2_02: ['trust'], q_ch2_03: ['defeat'] };
	for (let i = 0; i < 1000; i++) {
		const s = randomState(r), id = quests.currentQuest(s); if (!id) { assert.equal(quests.objective(s), null); assert.equal(quests.deliverQuote(s), null); continue; }
		const keys = Object.keys(s.quests[id].steps), target = M.questsAt(id, true)[id].steps; if (keys.length > 1 && i % 2) s.quests[id].steps[keys[i % 4 < 2 ? 0 : 1]] = target[keys[i % 4 < 2 ? 0 : 1]];
		const rows = quests.questSteps(s, id), open = rows.findIndex(x => !x.done), o = quests.objective(s);
		assert.deepEqual(rows.map(x => [x.stepId, x.key, x.value, x.target, x.done]), keys.map((k, n) => [k, `story.step.${TYPE[id][n]}`, s.quests[id].steps[k], target[k], s.quests[id].steps[k] >= target[k]]).filter(([k]) => id !== 'q_ch1_03' || k === 's1' || s.quests[id].steps.s1 >= 1), 'q_ch1_03 shows s2 after s1');
		assert.deepEqual([o.questId, o.stepId, o.key, o.value, o.target], [id, keys[open], rows[open].key, rows[open].value, rows[open].target], 'the first open step');
	}
	// The contract names no keys for vars, so only the values are compared; the finished sentence is read in e2e.
	const vars = quest => Object.values(quests.objective(M.makeState({ quest })).vars).sort();
	assert.deepEqual(vars('q_ch1_01'), ['fish_sauce', 'lantern_wharf']); assert.deepEqual(vars('q_ch2_02'), [3, 'trust_regular']); assert.deepEqual(vars('q_ch2_03'), ['black_wave_flagship']); assert.deepEqual(vars('q_ch1_02'), [2]);
	const s = M.makeState({ quest: 'q_ch1_02', portId: 'lotus_float', cargo: { sticky_rice: { qty: 2, cost: 1 } } }); assert.deepEqual(quests.deliverQuote(s).blocked, { reason: 'wrongPort', data: { portId: 'salt_dune' } }); refused(s, 'quest.deliver', {}, 'wrongPort');
	const sealed = M.board(M.makeState({ portId: 'salt_dune' }))[0]; assert.ok(quests.deliverQuote(M.makeState({ quest: 'q_ch1_02', portId: 'salt_dune', contracts: [{ ...sealed, goodId: 'sticky_rice', due: 30 }] })).blocked, 'sealed rice is not mine to give');
});
test('S10-2 the seven situations of onboarding section 4, step by step', ALL, () => {
	const s = (quest, more = {}, ready = false) => M.makeState({ quest, ready, tutorialOff: false, ...more }), step = (state, screen = 'screen_port') => tutorial.tutorialStep(state, screen), fish = { fish_sauce: { qty: 1, cost: 1 } }, Q = 'q_ch1_01';
	for (const [name, state, screen, want] of [
		['start', s(Q), 'screen_port', 1], ['in the market', s(Q), 'screen_market', 2], ['other goods', s(Q, { cargo: { sedge_mats: { qty: 1, cost: 1 } } }), 'screen_market', 3], ['sold back at home', s(Q), 'screen_port', 1], ['has cargo', s(Q, { cargo: fish }), 'screen_port', 3],
		['sea map', s(Q, { cargo: fish }), 'screen_sea_map', 4], ['at salt_dune', s(Q, { cargo: fish, portId: 'salt_dune' }), 'screen_port', 3], ['at salt_dune, map', s(Q, { cargo: fish, portId: 'salt_dune' }), 'screen_sea_map', 4], ['lotus_float with cargo', s(Q, { cargo: fish, portId: 'lotus_float' }), 'screen_port', 5],
		['lotus_float, empty', s(Q, { portId: 'lotus_float' }), 'screen_port', 1], ['lotus_float, empty, market', s(Q, { portId: 'lotus_float' }), 'screen_market', 2], ['ready', s(Q, { portId: 'lotus_float', cargo: fish }, true), 'screen_port', 6], ['done', s('q_ch1_02', { cargo: fish }), 'screen_port', null], ['free trade', s(null), 'screen_market', null],
	]) { assert.equal(step(state, screen), want, name); assert.equal(step(JSON.parse(JSON.stringify(state)), screen), want, `${name}, reloaded`); }
	for (const state of [s(Q), s(Q, { cargo: fish }), s(Q, { portId: 'lotus_float' }, true)]) { const off = done(state, 'tutorial.off').state; assert.equal(off.tutorialOff, true); assert.equal(step(off), null); }
});
test('S10-2 what the bubble points at', () => {
	const at = (n, screen, more = {}) => tutorial.tutorialAnchor(n, screen, { goodId: null, portId: null, ...more });
	for (const [n, screen, more, want] of [[1, 'screen_port', {}, 'dock-market'], [2, 'screen_market', {}, 'market-row'], [2, 'screen_market', { goodId: 'fish_sauce' }, 'market-action'], [3, 'screen_port', {}, 'dock-sail'], [3, 'screen_market', {}, 'dock-sail'], [4, 'screen_sea_map', {}, 'map-port'], [4, 'screen_sea_map', { portId: 'lotus_float' }, 'map-depart'], [5, 'screen_port', {}, 'dock-market'], [6, 'screen_port', {}, 'dock-guild']]) assert.equal(at(n, screen, more), want, `step ${n} on ${screen}`);
	for (const screen of ['screen_title', 'screen_captain_select', 'screen_voyage', 'screen_encounter', 'screen_battle', 'screen_result']) for (let n = 1; n <= 6; n++) assert.equal(at(n, screen), null, `step ${n} on ${screen}`);
});
test('S10-2 a text that is only true in one port is shown only there', () => {
	for (const port of M.PORTS) for (let n = 1; n <= 6; n++) assert.equal(tutorial.tutorialFits(n, port), n === 2 ? port === 'lantern_wharf' : n === 6 ? port === 'lotus_float' : true, `step ${n} in ${port}`);
});
test('S10 goods needed: the quest, the contracts and what is left to sell', ALL, () => {
	const r = M.stream(77); let both = 0, many = 0, ports = 0;
	for (let i = 0; i < 600; i++) {
		const s = randomState(r); s.contracts = Array.from({ length: Math.floor(r() * 4) }, (_, n) => ({ contractId: `c${n}`, templateId: 'contract_procure', fromPortId: 'lantern_wharf', toPortId: M.openPorts(s)[Math.floor(r() * M.openPorts(s).length)], goodId: ['sticky_rice', 'sedge_mats', 'blue_ceramics'][Math.floor(r() * 3)], qty: 1 + Math.floor(r() * 9), due: s.day - 2 + n + Math.floor(r() * 8) * 4, rewardCoin: 100, trustDelta: 6, sealed: r() < 0.25, slots: 0 }));
		for (const g of M.GOOD_IDS) { const q = M.questNeed(s, g), c = M.contractNeed(s, g); if (q && c) both++; if (c && c.n < c.total) ports++; if (s.contracts.filter(x => x.goodId === g && !x.sealed).length > 1) many++; assert.deepEqual(quests.questNeed(s, g), q, `quest ${i} ${g}`); assert.deepEqual(quests.contractNeed(s, g), c, `contracts ${i} ${g}`); assert.equal(quests.spareUnits(s, g), M.spareUnits(s, g), `spare ${i} ${g}`); }
	}
	assert.ok(both > 5 && many > 20 && ports > 20, `the sample is too thin: ${both}, ${many}, ${ports}`);
});
