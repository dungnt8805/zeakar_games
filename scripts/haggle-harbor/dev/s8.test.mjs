// Stream 8: battle and encounter rules. node --test scripts/haggle-harbor/dev/s8.test.mjs
// Win rates: s8-balance.mjs. Random states come from the QA rig; expected numbers are written here from the BA documents.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, atSea, BATTLE_EVENTS, checkInvariants, data, dispatch, done, event, eventProblems, legalActions, omit, randomState, refused, sys } from '../lib/rig.mjs';
import { FRAMES, GAME_URL, launch, serve, sleep } from '../lib/cdp.mjs';
import { makeState, neighbors, sealed, stream } from '../lib/model.mjs';

const { battle: B, encounter: E } = sys;
const waits = ['sys/voyage', 'sys/ship', 'sys/cargo', 'sys/quests', 'data/ships', 'data/captains', 'data/quests'].filter(n => (n.startsWith('sys') ? sys : data)[n.slice(n.indexOf('/') + 1)].STUB);
const ready = waits.length ? { skip: `waits for ${waits.join(', ')}` } : {};
const RANDOM = ['reef_raider', 'black_wave_cutter', 'copper_star_enforcer'], BOSS = 'black_wave_flagship', PHASES = ['phase_south_wind', 'phase_north_wind', 'phase_storm'];
const STANCES = ['close', 'range', 'withdraw'];
const stance = id => ({ kind: 'stance', id: `stance_${id}` }), skill = id => ({ kind: 'skill', id: `skill_${id}` });

const KIT = { A: ['reed_skiff', 80, 10, 24, 8], C1: ['swallow_runner', 126, 14, 38, 11 * 1.15], D1: ['swallow_runner', 143, 14.8, 38, 11 * 1.3] };
const config = (kit, captain, enemyId, seed, more = {}) => {
	const [shipId, hull, speed, hold, firepower] = KIT[kit];
	return { enemyId, captainId: `captain_${captain}`, stage: 'ch1', storm: false, seed, hullMul: 1, ship: { shipId, hull, hullMax: hull, speed, hold, firepower }, cargo: [], sealedSlots: 0, canJettison: enemyId !== BOSS, ...more };
};
/** Plays with fixed inputs: tick -> list. */
function play(cfg, inputs = {}, opening = 'stance_range') {
	const b = B.createBattle(cfg), events = [];
	B.startBattle(b, opening);
	while (!b.outcome) events.push(...B.stepBattle(b, inputs[b.t + 1] ?? []));
	return { b, events };
}
const seaFor = (r, enemyId) => {
	const boss = enemyId === BOSS, s = randomState(r, boss ? { quest: 'q_ch2_03', portId: 'salt_dune' } : {}), next = neighbors(s, s.portId);
	return atSea(s, boss ? 'agar_bay' : next[Math.floor(r() * next.length)], 'encounter', enemyId);
};
const trip = (from, to, phaseId = PHASES[0]) => ({ routeId: Object.keys(data.enemies.ROUTE_RISK).find(id => id.includes(from) && id.includes(to)), toPortId: to, phaseId, days: 3 });
const cast = (s, t, voyageIndex) => { const draft = { ...structuredClone(s), voyageIndex }; return { draft, met: E.rollEncounter(draft, t) }; };

test('the five battles of COMBAT_TABLES section 8, and their logs replay', ready, () => {
	const rows = [
		['A', 'mai', 'reef_raider', 1, {}, 'win 225 25/80 0/65'],
		['A', 'khoi', 'copper_star_enforcer', 2, {}, 'lose 239 0/80 63/105'],
		['C1', 'ba_sau', 'black_wave_cutter', 3, { 30: [skill('volley')], 60: [skill('borrow_wind')], 81: [stance('withdraw')], 101: [stance('close')], 130: [stance('range')], 150: [skill('volley'), skill('quick_patch')] }, 'win 223 83/126 0/150'],
		['D1', 'khoi', BOSS, 5, { 95: [skill('golden_shot')], 96: [stance('close'), skill('volley')], 130: [stance('range')], 150: [skill('quick_patch')] }, 'win 300 57/143 0/255'],
		['D1', 'mai', BOSS, 6, { 82: [stance('withdraw'), skill('smoke_veil')], 103: [stance('close'), skill('volley')], 130: [stance('range')], 150: [skill('quick_patch')], 240: [skill('volley')] }, 'win 325 12/143 0/255'],
	];
	for (const [kit, captain, enemyId, seed, inputs, expected] of rows) {
		const cfg = config(kit, captain, enemyId, seed), { b, events } = play(cfg, inputs);
		assert.equal(`${b.outcome} ${b.t} ${b.hull}/${b.hullMax} ${b.eHull}/${b.eHullMax}`, expected);
		assert.deepEqual(B.replayBattle(cfg, b.log), b);
		assert.deepEqual(play(cfg, inputs).events, events, 'same seed and inputs give the same events');
		assert.deepEqual(events.flatMap(e => eventProblems(e, BATTLE_EVENTS)), []);
	}
});

test('the reference battles B1 to B3 of COMBAT_TABLES section 9.1, replayed from their inputs', ready, () => {
	const rows = [
		['A', 'mai', 'black_wave_cutter', 4, '60 volley 90 withdraw 95 smoke_veil 110 range 163 quick_patch 190 volley 213 withdraw 233 close 281 range 285 smoke_veil 334 quick_patch 336 withdraw 337 volley', 'win 337 23/80 0/102'],
		['A', 'khoi', 'black_wave_cutter', 3, '85 withdraw 86 golden_shot 105 close 106 volley 124 quick_patch 125 range 213 close 234 volley', 'win 250 15/80 0/102'],
		['D1', 'ba_sau', BOSS, 2, '57 borrow_wind 85 withdraw 101 quick_patch 105 close 106 volley 135 range 197 withdraw 217 close 231 volley 243 borrow_wind 269 quick_patch', 'win 296 57/143 0/255'],
	];
	for (const [kit, captain, enemyId, seed, inputs, expected] of rows) {
		const words = inputs.split(' '), log = [[0, 'stance', 'stance_range']];
		for (let i = 0; i < words.length; i += 2) log.push(STANCES.includes(words[i + 1]) ? [Number(words[i]), 'stance', `stance_${words[i + 1]}`] : [Number(words[i]), 'skill', `skill_${words[i + 1]}`]);
		const b = B.replayBattle(config(kit, captain, enemyId, seed, { stage: 'ch2', sealedSlots: KIT[kit][3] / 2 }), log);
		assert.equal(`${b.outcome} ${b.t} ${b.hull}/${b.hullMax} ${b.eHull}/${b.eHullMax}`, expected);
		assert.deepEqual(b.log, log, 'every input had an effect');
	}
});

test('what follows one battle: at most 450 ticks, one volley event, one jettison', ready, () => {
	for (const enemyId of [...RANDOM, BOSS]) for (let seed = 0; seed < 400; seed++) {
		const { b } = play(config('A', 'mai', enemyId, seed), {}, ['stance_close', 'stance_range', 'stance_withdraw'][seed % 3]);
		assert.ok(b.t <= 450 && b.outcome);
	}
	const cfg = config('A', 'mai', 'reef_raider', 4, { cargo: [{ goodId: 'sea_salt', qty: 9 }, { goodId: 'pearls', qty: 3 }], sealedSlots: 5 }), b = B.createBattle(cfg);
	B.startBattle(b, 'stance_withdraw');
	assert.equal(B.inputBlock(b, skill('volley')).reason, 'notReady');
	let volleys = 0;
	for (let t = 0; t < 40; t++) volleys += B.stepBattle(b, Array(20).fill(skill('volley'))).filter(e => e.type === 'shot' && e.skill === 'skill_volley').length;
	assert.equal(volleys, 1);
	const drop = { kind: 'jettison' }, [first] = B.stepBattle(b, [drop, drop]).filter(e => e.type === 'jettison');
	assert.deepEqual(first.items, [{ goodId: 'sea_salt', qty: 2 }]); // 3 slots of 24, 2 slots per unit
	assert.equal(B.inputBlock(b, drop).reason, 'dropUsed');
	assert.equal(B.inputBlock(B.createBattle({ ...cfg, canJettison: false }), drop).reason, 'noDrop');
	assert.equal(B.inputBlock(B.createBattle({ ...cfg, cargo: [] }), drop).reason, 'nothingToDrop');
	for (const odd of [stance('x'), skill('x'), skill('golden_shot'), { kind: 'win' }, { kind: 'stance', id: 'toString' }]) assert.equal(B.inputBlock(b, odd).reason, 'invalid');
});

test('a golden shot during a charge: no heavy shot, exposed in the same tick', ready, () => {
	const b = B.createBattle(config('A', 'khoi', 'black_wave_cutter', 9));
	B.startBattle(b, 'stance_range');
	while (b.mode !== 'charging') B.stepBattle(b, []);
	const events = B.stepBattle(b, [skill('golden_shot')]);
	assert.equal(b.mode, 'exposed');
	assert.ok(events.some(e => e.type === 'shot' && e.skill === 'skill_golden_shot' && e.hit) && !events.some(e => e.heavy));
});

test('Khoi hits 6 % harder', ready, () => {
	const total = captain => { let sum = 0; for (let seed = 0; seed < 300; seed++) sum += play(config('A', captain, BOSS, seed)).events.filter(e => e.from === 'player' && e.hit).slice(0, 2).reduce((n, e) => n + e.dmg, 0); return sum; };
	const ratio = total('khoi') / total('mai');
	assert.ok(ratio > 1.03 && ratio < 1.09, String(ratio));
});

test('calm waters: nothing before q_ch1_02 is done, never two random meetings in a row', ready, () => {
	const early = makeState({ quest: 'q_ch1_02' });
	for (let i = 1; i < 3000; i++) assert.equal(cast(early, trip('lantern_wharf', 'lotus_float'), i).met, null);
	assert.equal(E.riskOf(early, 'lotus_float').p, 0);
	let s = makeState({ quest: null }), before = false, met = 0;
	for (let i = 1; i < 5000; i++) {
		const { draft, met: now } = cast(s, trip('salt_dune', 'agar_bay', 'phase_storm'), i);
		assert.ok(!(before && now), `trip ${i}`);
		if (now) { met++; draft.encounterImmune = true; }
		before = Boolean(now); s = draft;
	}
	assert.ok(met > 1000);
});

test('frequency of 20,000 cast-offs, and Ba Sau has 10 % calmer seas on the label too', ready, () => {
	for (const captainId of ['captain_mai', 'captain_ba_sau']) for (const [routeId, { risk }] of Object.entries(data.enemies.ROUTE_RISK)) for (const [i, phaseId] of PHASES.entries()) {
		const s = makeState({ quest: null, captainId }), p = Math.min(0.45, risk * [1, 1.1, 1.4][i] * (captainId === 'captain_ba_sau' ? 0.9 : 1)), t = { routeId, toPortId: routeId.split('__')[1], phaseId, days: 2 };
		let n = 0;
		for (let v = 1; v <= 20000; v++) { s.voyageIndex = v; s.encounterImmune = false; if (E.rollEncounter(s, t)) n++; }
		assert.ok(Math.abs(n / 20000 - p) <= 0.01, `${routeId} ${phaseId}: ${n / 20000}, expected ${p}`);
	}
	const label = captainId => E.riskOf(makeState({ quest: null, captainId, portId: 'salt_dune' }), 'agar_bay').p;
	assert.ok(Math.abs(label('captain_ba_sau') / label('captain_mai') - 0.9) < 1e-9);
});

test('reload and cast off again 100 times: same enemy, same evade result', ready, () => {
	const s = makeState({ quest: null }), t = trip('lantern_wharf', 'agar_bay', 'phase_storm'), index = Array.from({ length: 50 }, (_, i) => i + 1).find(i => cast(s, t, i).met), want = cast(s, t, index).met;
	const sea = { ...atSea(s, 'agar_bay', 'encounter', want.enemyId), voyageIndex: index }, leg = done(sea, 'encounter.choose', { choiceId: 'enc_evade' }).state.voyage.leg;
	for (let i = 0; i < 100; i++) {
		assert.deepEqual(cast(JSON.parse(JSON.stringify(s)), t, index).met, want);
		assert.equal(done(structuredClone(sea), 'encounter.choose', { choiceId: 'enc_evade' }).state.voyage.leg, leg);
	}
});

test('10,000 random states: no choice makes anything negative or touches sealed goods', ready, () => {
	const r = stream(808), stances = ['stance_close', 'stance_range', 'stance_withdraw'];
	for (let i = 0; i < 10000; i++) {
		let s = seaFor(r, i % 10 ? RANDOM[i % 3] : BOSS);
		const contracts = s.contracts, slots = sealed(s), choices = legalActions(s).filter(a => a.type.startsWith('encounter.'));
		assert.ok(choices.length >= 2);
		s = done(s, ...(({ type, ...rest }) => [type, rest])(choices[Math.floor(r() * choices.length)])).state;
		if (s.voyage?.leg === 'battle') s = done(s, 'battle.end', { log: [[0, 'stance', stances[i % 3]]] }).state;
		assert.ok(s.coins >= 0 && s.hull >= 1 && Object.values(s.cargo).every(c => c.qty > 0), `state ${i}`);
		assert.deepEqual(s.contracts, contracts);
		assert.equal(sealed(s), slots);
	}
});

test('each dropped bundle raises the odds until the limit', ready, () => {
	const cargo = { sticky_rice: { qty: 12, cost: 60 } };
	let s = atSea(makeState({ quest: null, cargo, coins: 0 }), 'lotus_float', 'encounter', 'black_wave_cutter'), last = E.encounterQuote(s).evadePercent, drops = 0;
	for (; s.cargo.sticky_rice && last < 95; drops++) {
		s = done(s, 'encounter.jettison', { items: [{ goodId: 'sticky_rice', qty: 2 }] }).state;
		const now = E.encounterQuote(s).evadePercent;
		assert.ok(now > last, `${last} -> ${now}`);
		last = now;
	}
	assert.ok(drops >= 2 && last === 95);
});

test('no coins, empty hold: parley always works; the boss always lets you turn back', ready, () => {
	for (const enemyId of RANDOM) {
		const r = done(atSea(makeState({ quest: null, coins: 0 }), 'lotus_float', 'encounter', enemyId), 'encounter.choose', { choiceId: 'enc_parley' });
		assert.deepEqual([r.state.coins, r.state.voyage.leg, event(r, 'encounterResolved').outcome], [0, 'sailing', 'passed']);
	}
	const s = atSea(makeState({ quest: 'q_ch2_03', portId: 'salt_dune', coins: 0, hull: 1 }), 'agar_bay', 'encounter', BOSS), r = done(s, 'encounter.choose', { choiceId: 'enc_evade' });
	assert.deepEqual([r.state.voyage.leg, r.state.voyage.landPortId, r.state.hull], ['returning', 'salt_dune', 1]);
});

test('the boss: four losses cost no coins and no goods, then it has round(255 x 0.94^4)', ready, () => {
	let s = makeState({ quest: 'q_ch2_03', portId: 'salt_dune', coins: 500, cargo: { pearls: { qty: 2, cost: 9 } } });
	for (let i = 1; i <= 4; i++) {
		s.hull = 5;
		const { met } = cast(s, trip('salt_dune', 'agar_bay'), i), sea = { ...atSea(s, 'agar_bay', 'battle', BOSS), voyageIndex: i };
		sea.voyage.encounter = met;
		const end = done(sea, 'battle.end', { log: [[0, 'stance', 'stance_close']] });
		assert.deepEqual([event(end, 'encounterResolved').outcome, end.state.coins, end.state.cargo], ['lose', 500, s.cargo]);
		s = structuredClone({ ...s, losses: { ...s.losses, boss: i } });
	}
	const sea = atSea(s, 'agar_bay', 'battle', BOSS);
	sea.voyage.encounter = cast(s, trip('salt_dune', 'agar_bay'), 5).met;
	assert.equal(B.createBattle(E.battleConfig(sea)).eHullMax, Math.round(255 * 0.94 ** 4));
});

test('settling: shut at 4/5, open at 5/5 and stays open, changes nothing you own, and lands with the quest ready', ready, () => {
	const trust = { lantern_wharf: 20, lotus_float: 20, salt_dune: 20, blue_kiln: 20, agar_bay: 19 }, s = makeState({ quest: 'q_ch2_03', portId: 'salt_dune', trust, coins: 77, cargo: { pearls: { qty: 2, cost: 9 } } });
	refused(atSea(s, 'agar_bay', 'encounter', BOSS), 'encounter.settle', {}, 'pactNotReady', { tierId: 'trust_regular', need: 5, have: 4 });
	const open = atSea({ ...s, trust: { ...trust, blue_kiln: 12 }, flags: { ...s.flags, pactReady: true } }, 'agar_bay', 'encounter', BOSS);
	assert.deepEqual(E.encounterQuote(open).settle, { have: 5, need: 5, blocked: null });
	const settled = done(open, 'encounter.settle').state;
	assert.deepEqual([settled.coins, settled.cargo, settled.hull], [77, s.cargo, open.hull]);
	const next = legalActions(JSON.parse(JSON.stringify(settled))).filter(a => a.type.startsWith('voyage.'));
	assert.equal(next.length > 0, true, 'the trip goes on after a reload');
	const landed = done(settled, next[0].type, omit(next[0], 'type')).state;
	assert.deepEqual([landed.portId, landed.quests.q_ch2_03.state], ['agar_bay', 'ready']);
});

test('refusals: wrong moment, wrong data', ready, () => {
	const port = makeState({ quest: null }), sea = atSea(makeState({ quest: null, cargo: { pearls: { qty: 2, cost: 9 } } }), 'lotus_float', 'encounter', 'reef_raider'), fight = done(sea, 'encounter.choose', { choiceId: 'enc_fight' }).state, ok = [[0, 'stance', 'stance_range']];
	for (const s of [port, fight]) { refused(s, 'encounter.choose', { choiceId: 'enc_fight' }, 'invalid'); refused(s, 'encounter.settle', {}, 'invalid'); refused(s, 'encounter.jettison', { items: [{ goodId: 'pearls', qty: 1 }] }, 'invalid'); }
	for (const s of [port, sea]) refused(s, 'battle.end', { log: ok }, 'invalid');
	for (const items of [undefined, {}, [], [null], [{ goodId: 'x', qty: 1 }], [{ goodId: 'pearls', qty: -1 }], [{ goodId: 'pearls', qty: NaN }]]) refused(sea, 'encounter.jettison', { items }, 'invalid');
	for (const log of [undefined, {}, [], [[1, 'stance', 'stance_range']], [...ok, [5, 'skill', 'x']], [...ok, [9, 'jettison', null], [3, 'jettison', null]], [...ok, [1.5, 'jettison', null]], [...ok, [900, 'jettison', null]]]) refused(fight, 'battle.end', { log }, 'invalid');
	refused(sea, 'encounter.settle', {}, 'invalid');
});

test('a heavy charge ends the first-time hint', ready, () => {
	const s = atSea(makeState({ quest: null }), 'lotus_float', 'battle', 'reef_raider');
	assert.equal(done(s, 'battle.end', { log: [[0, 'stance', 'stance_range']] }).state.flags.seenHeavyHint, true);
});

test('200 random steps of a campaign with many meetings keep the state sound', ready, () => {
	const r = stream(88);
	let s = makeState({ quest: null, coins: 5000 }), met = 0;
	for (let i = 0; i < 200; i++) {
		const all = legalActions(s), sea = all.filter(a => /^(encounter|battle|voyage)\./.test(a.type)), { type, ...rest } = (sea.length ? sea : all)[Math.floor(r() * (sea.length || all.length))];
		if (type.startsWith('encounter.')) met++;
		const next = act(s, type, rest);
		assert.ok(next.ok, `${type} was listed but refused: ${next.reason}`);
		assert.deepEqual(checkInvariants(next.state), []);
		s = next.state;
	}
	assert.ok(met > 5, `${met} meetings`);
	assert.equal(dispatch(s, { type: 'battle.end' }).ok, false);
});

// ---------- the screen, in a real browser ----------
const VIEW = '[data-screen="screen_encounter"]', el = id => `document.querySelector('${VIEW} [data-action="${id}"]')`;
const goods = (...ids) => Object.fromEntries(ids.map(id => [id, { qty: 2, cost: 10 }]));
const ONE = goods('sea_salt'), FOUR = goods('sea_salt', 'sticky_rice', 'fish_sauce', 'pearls'), SEVEN = Object.fromEntries(['sea_salt', 'sticky_rice', 'sedge_mats', 'fish_sauce', 'pearls', 'cinnamon_bark', 'white_pepper'].map(id => [id, { qty: 1, cost: 10 }]));
const KEY = { Enter: { key: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }, Space: { key: ' ', windowsVirtualKeyCode: 32, text: ' ' }, Escape: { key: 'Escape', windowsVirtualKeyCode: 27 }, KeyJ: { key: 'j', windowsVirtualKeyCode: 74, text: 'j' }, Tab: { key: 'Tab', windowsVirtualKeyCode: 9 } };
const down = (page, code, more = {}) => page.cdp('Input.dispatchKeyEvent', { type: KEY[code].text ? 'keyDown' : 'rawKeyDown', code, ...KEY[code], ...more });
const up = (page, code, more = {}) => page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', code, ...KEY[code], text: undefined, ...more });
/** Opens the encounter and lets the first guard pass. */
async function meet(browser, site, [width, height], cargo, query = '') {
	const page = await browser.page({ width, height });
	await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=5&lang=en${query}`);
	assert.ok(await page.until('window.__hh && __hh.ready.then(() => true)'));
	await page.key('Shift');
	await page.eval(`void __hh.setState(${JSON.stringify(atSea(makeState({ quest: 'q_ch1_03', seed: 5, coins: 300, cargo }), 'lotus_float', 'encounter', 'reef_raider'))})`);
	assert.ok(await page.until(`!!${el('jettison')}`));
	await page.eval("window.__presses = []; for (const type of ['pointerdown', 'keydown']) addEventListener(type, e => __presses.push(e.timeStamp), true); 1");
	await sleep(450);
	return page;
}
/** Runs the jobs on a few pages at once and lists what went wrong. */
async function inBrowser(jobs, run) {
	const browser = await launch(), site = await serve(), wrong = [];
	try { await Promise.all([1, 2, 3, 4].map(async () => { for (let job; (job = jobs.shift());) { const page = await meet(browser, site, job.frame, job.cargo, job.query); wrong.push(...await run(page, job).catch(e => [String(e)]).then(list => [...list, ...page.problems].map(x => `${job.name}: ${x}`))); await page.close(); } })); } finally { await browser.close(); await site.close(); }
	return wrong;
}
const shape = page => page.eval(`(() => { const s = __hh.getState(), drop = ${el('drop')}; return JSON.stringify({ leg: s.voyage?.leg, choice: s.voyage?.encounter?.choiceId, coins: s.coins, slots: s.voyage?.encounter?.droppedSlots, salt: s.cargo.sea_salt?.qty ?? 0, tray: Boolean(drop?.getClientRects().length), picked: [...document.querySelectorAll('${VIEW} output')].filter(e => e.getClientRects().length).map(e => e.textContent).join(''), overlays: document.querySelectorAll('[data-overlay]').length }); })()`);

test('one double press on the jettison tray does one thing: mouse, touch, keys, five frames', { ...ready, timeout: 280_000 }, async () => {
	const jobs = [];
	for (const frame of FRAMES) for (const [kinds, cargo] of [['one kind', ONE], ['four kinds', FOUR]]) for (const [target, ways] of [['tray-close', ['mouse', 'touch', 'Enter', 'Space', 'Escape', 'KeyJ']], ['drop', ['mouse', 'touch', 'Enter', 'Space']], ['jettison', ['mouse', 'touch', 'Enter', 'Space', 'KeyJ']]]) for (const how of ways) jobs.push({ frame, cargo, target, how, name: `${target} twice by ${how}, ${kinds}, ${frame.join('x')}` });
	const wrong = await inBrowser(jobs, async (page, job) => {
		const { target, how } = job;
		if (how === 'touch') await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
		const press = async (at, count) => {
			if (how === 'mouse') { const [x, y] = at; for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: count }); }
			else if (how === 'touch') { await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] }); await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
			else { await down(page, how); await up(page, how); }
		};
		if (target !== 'jettison') { await page.eval(`${el('jettison')}.click()`); await page.eval(`${el('more-sea_salt')}.click()`); await sleep(620); }
		const at = await page.eval(`(e => { e.scrollIntoView({ block: 'nearest' }); e.focus(); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${el(target)})`);
		await press(at, 1);
		const once = await shape(page);
		await sleep(110);
		await press(at, 2);
		const gap = await page.eval('__presses.at(-1) - __presses.at(-2)');
		await sleep(200);
		const twice = await shape(page);
		if (gap > 330) { job.tries = (job.tries ?? 0) + 1; if (job.tries < 8) { jobs.push(job); return []; } return [`not measured: ${gap} ms apart`]; } // a busy computer
		const { tray, salt } = JSON.parse(once);
		return [...(tray === (target === 'jettison') && salt === (target === 'drop' ? 1 : 2) ? [] : [`one press gave ${once}`]), ...(twice === once ? [] : [`${Math.round(gap)} ms apart: ${twice}, one press: ${once}`])];
	});
	assert.deepEqual(wrong, []);
});

test('a held key does one thing; the next choice after 0.4 s counts', { ...ready, timeout: 120_000 }, async () => {
	const jobs = [];
	for (const frame of [FRAMES[0], FRAMES[1], FRAMES[2]]) for (const [target, how] of [['tray-close', 'Enter'], ['tray-close', 'Space'], ['tray-close', 'Escape'], ['tray-close', 'KeyJ'], ['drop', 'Enter'], ['drop', 'Space'], ['jettison', 'Enter'], ['jettison', 'KeyJ'], ['tray-close', 'then parley']]) jobs.push({ frame, cargo: ONE, target, how, name: `${target}, ${how} held, ${frame.join('x')}` });
	const wrong = await inBrowser(jobs, async (page, { target, how }) => {
		if (target !== 'jettison') { await page.eval(`${el('jettison')}.click()`); await page.eval(`${el('more-sea_salt')}.click()`); await sleep(620); }
		if (how === 'then parley') {
			await page.click(el('tray-close')); await sleep(400); await page.click(el('enc_parley'));
			return JSON.parse(await shape(page)).choice === 'enc_parley' ? [] : ['the next choice was lost'];
		}
		await page.eval(`${el(target)}.focus()`);
		await down(page, how);
		for (let i = 0; i < 25; i++) { await sleep(i ? 33 : 600); await down(page, how, { autoRepeat: true }); }
		await up(page, how);
		await sleep(150);
		const now = JSON.parse(await shape(page)), want = { leg: 'encounter', choice: null, coins: 300, salt: target === 'drop' ? 1 : 2, tray: target === 'jettison', overlays: 0 };
		return Object.keys(want).filter(k => now[k] !== want[k]).map(k => `${k} is ${now[k]}, expected ${want[k]}`);
	});
	assert.deepEqual(wrong, []);
});

test('the button with the focus is never under the Drop bar, also with 40 % longer text', { ...ready, timeout: 180_000 }, async () => {
	const jobs = FRAMES.flatMap(frame => ['', '&pseudo=1'].map(query => ({ frame, query, cargo: SEVEN, name: `${frame.join('x')}${query}` })));
	const wrong = await inBrowser(jobs, async page => {
		const covered = new Set(), seen = new Set();
		await down(page, 'KeyJ'); await up(page, 'KeyJ'); await sleep(620);
		const look = async when => { const [name, ok] = await page.eval(`(e => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2; return [e.dataset.action ?? e.tagName, e === document.body || [r.top + 4, r.top + r.height / 2, r.bottom - 4].every(y => e.contains(document.elementFromPoint(x, y)))]; })(document.activeElement)`); seen.add(name); if (!ok) covered.add(`${name} ${when}`); };
		await look('when the tray opens');
		for (const modifiers of [0, 8]) for (let n = 0; n < 24; n++) {
			await down(page, 'Tab', { modifiers }); await up(page, 'Tab', { modifiers }); await sleep(30); await look(modifiers ? 'going back' : 'going down');
			if (!modifiers && await page.eval("/^more-/.test(document.activeElement.dataset.action ?? '')")) { await down(page, 'Enter'); await up(page, 'Enter'); await sleep(60); await look('after a press'); }
		}
		return [...(seen.has('drop') && seen.has('more-pearls') ? [] : [`Tab reached only ${[...seen]}`]), ...(covered.size ? [`covered: ${[...covered].join(', ')}`] : [])];
	});
	assert.deepEqual(wrong, []);
});
