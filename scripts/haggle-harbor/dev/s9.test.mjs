// Stream 9's own tests: presentation never changes a battle, every outcome has a scene, sound limits. Run: node --test scripts/haggle-harbor/dev/s9.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

const GAME = '../../../public/playable/haggle-harbor/', load = f => import(GAME + f);

// Just enough of a browser for the canvas scene. Every drawing call is accepted; numbers must be finite.
const bad = [];
const pen = new Proxy({ measureText: () => ({ width: 10 }) }, {
	get: (t, k) => t[k] ?? ((...args) => { if (args.some(a => typeof a === 'number' && !Number.isFinite(a))) bad.push(`${String(k)}(${args})`); }),
	set: () => true,
});
const canvas = () => ({ clientWidth: 360, clientHeight: 240, width: 0, height: 0, getContext: () => pen });
globalThis.document = { createElement: canvas, hidden: false, addEventListener() {}, querySelector: () => null };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#000' });
globalThis.Image = class { naturalWidth = 320; width = 320; set src(_) { queueMicrotask(() => this.onload?.()); } };
globalThis.devicePixelRatio = 1;

const { createBattle, startBattle, stepBattle, replayBattle, inputBlock } = await load('sys/battle.js'), { battleConfig } = await load('sys/encounter.js');
const { createCampaign } = await load('core/state.js'), { dispatch } = await load('core/game.js'), { CAPTAIN_IDS, LANGS, SFX_IDS } = await load('core/ids.js');
const { audio, createAudioEngine, SFX } = await load('fx/audio.js'), { soundOf } = await load('fx/director.js'), { createBattleScene, LIMITS, takePaid } = await load('fx/battle_scene.js'), { bindFx, fx, fxScreen, perksOf, settleFx } = await load('fx/fx.js');
const { resultView } = await load('screens/result.js'), { previewEnd } = await load('screens/battle.js'), { shipStats } = await load('sys/ship.js');

/** Settings of the page; reduced motion follows the test. */
let still = false;
fx.init(() => ({ sound: true, haptics: true, reducedMotion: still, shortcuts: true }));
/** Muted, but what the scene asks to hear is logged. */
audio.init(() => ({ sound: false, haptics: true, reducedMotion: null, shortcuts: true }), { log: true });
const listen = () => { audio.log.length = 0; }, sounds = () => audio.log.map(x => x.id);

function meeting({ enemyId, captainId = 'captain_mai', seed = 1, hullMul = 1, cargo = { fish_sauce: { qty: 4, cost: 40 }, pearls: { qty: 3, cost: 90 } } }) {
	const state = createCampaign({ captainId, seed });
	state.cargo = structuredClone(cargo);
	state.voyage = { routeId: 'lantern_wharf__lotus_float', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', landPortId: 'lotus_float', days: 3, phaseId: 'phase_south_wind', leg: 'battle', towed: false, turnedBack: false, encounter: { enemyId, isBoss: enemyId === 'black_wave_flagship', script: null, hullMul, day: 2, droppedSlots: 0, choiceId: 'enc_fight', outcome: null } };
	return state;
}
/** Plays with a simple plan: change stance and use what is ready. */
function fight(state, plan, watch) {
	const battle = createBattle(battleConfig(state));
	startBattle(battle, plan(0));
	watch?.start(battle);
	while (!battle.outcome) {
		const inputs = [{ kind: 'stance', id: plan(battle.t) }, ...Object.keys(battle.cooldown).map(id => ({ kind: 'skill', id })), { kind: 'jettison' }].filter(i => !inputBlock(battle, i) && i.id !== battle.stance && battle.t % 7 === 0);
		const events = stepBattle(battle, inputs);
		if (watch) watch.tick(events, battle);
	}
	return battle;
}
const PLANS = [() => 'stance_close', () => 'stance_range', () => 'stance_withdraw', t => (t % 120 < 60 ? 'stance_withdraw' : 'stance_range'), t => (t % 90 < 60 ? 'stance_close' : 'stance_withdraw')];
/** One real battle for every enemy and outcome that the plans can reach. */
const FOUND = {};
for (const enemyId of ['reef_raider', 'black_wave_cutter', 'copper_star_enforcer', 'black_wave_flagship']) for (const hullMul of [0.3, 1, 3]) for (let seed = 1; seed <= 12; seed++) PLANS.forEach((plan, p) => {
	const state = meeting({ enemyId, seed, hullMul, captainId: CAPTAIN_IDS[seed % 3] }), { outcome } = fight(state, plan);
	FOUND[`${enemyId} ${outcome}`] ??= { state, plan: p, outcome };
});

const VIEWS = {
	normal: { dts: [16, 17, 33], speed: 1 }, double: { dts: [16], speed: 2 }, 'skipped frames': { dts: [500], speed: 1 }, 'all at once': { dts: [], speed: 1 }, reduced: { dts: [50], speed: 1, still: true },
};
/** The same battle through the scene, checking the limits after every frame. */
async function watched({ state, plan }, { dts, speed, still: calm = false }) {
	still = calm;
	listen();
	let scene, frames = 0, shown = Infinity, over = false;
	const check = b => { const s = scene.stats(), h = scene.hull(); assert.ok(s.bits <= LIMITS.bits && s.balls <= LIMITS.balls + 1 && s.numbers <= LIMITS.numbers + 1 && s.trauma <= 0.8, JSON.stringify(s)); assert.ok(h.me >= 0 && h.you >= 0 && h.me <= b.hullMax && h.you <= shown, `hull ${JSON.stringify(h)} after ${shown}`); shown = h.you; };
	const battle = fight(state, PLANS[plan], {
		start(b) { scene = createBattleScene(canvas(), { phaseId: 'phase_storm', shipId: b.config.ship.shipId, enemyId: b.config.enemyId, reduced: () => still, name: id => id }); scene.ended().then(() => { over = true; }); scene.push([], b); scene.open(); scene.frame(0, b, speed); },
		tick(events, b) { scene.push(events, b); if (!dts.length) return; let left = 100 / speed; while (left > 0) { const dt = dts[frames++ % dts.length]; scene.frame(dt, b, speed); check(b); left -= dt; } },
	});
	assert.equal(over, false, 'the scene ends after the battle');
	let ms = 0;
	for (; ms < 4000 && !over; ms += 50) { scene.frame(50, battle, speed); check(battle); await null; await null; }
	assert.ok(over, `scene of ${battle.outcome} never ends`);
	assert.deepEqual(scene.hull(), { me: battle.hull, you: battle.eHull }, 'the last hull shown is the true one');
	scene.destroy();
	assert.deepEqual(scene.stats(), { ...scene.stats(), bits: 0, balls: 0, numbers: 0, trauma: 0, busy: false });
	return { battle, ms, sounds: sounds() };
}

test('S9-1 plans reach win, rout, escape, timeout and lose, and boss win, lose and turning back', () => {
	const got = Object.keys(FOUND), outcomes = new Set(Object.values(FOUND).map(f => f.outcome));
	assert.deepEqual([...outcomes].sort(), ['escape', 'lose', 'rout', 'timeout', 'win']);
	for (const o of ['win', 'lose']) assert.ok(got.includes(`black_wave_flagship ${o}`), o);
	assert.ok(got.some(k => /flagship (escape|timeout)/.test(k)), got.join(', '));
});
test('S9-1 speed, lost frames and reduced motion never change a battle; limits hold; every ending ends', async () => {
	for (const [key, found] of Object.entries(FOUND)) {
		const plain = fight(found.state, PLANS[found.plan]);
		for (const [view, how] of Object.entries(VIEWS)) {
			const { battle, ms } = await watched(found, how);
			assert.deepEqual([battle.outcome, battle.hull, battle.eHull, battle.t, battle.log], [plain.outcome, plain.hull, plain.eHull, plain.t, plain.log], `${key} ${view}`);
			assert.ok(ms <= 3200, `${key} ${view}: ${ms} ms`);
			const again = replayBattle(battle.config, battle.log);
			assert.deepEqual([again.outcome, again.hull], [battle.outcome, battle.hull]);
		}
	}
	assert.deepEqual(bad, [], 'a drawing call got NaN');
});
test('S9-1 one volley event shows three balls and one number; a miss shows none', () => {
	still = false;
	for (const hit of [true, false]) {
		const b = createBattle(battleConfig(meeting({ enemyId: 'reef_raider' })));
		startBattle(b, 'stance_range');
		const scene = createBattleScene(canvas(), { phaseId: 'phase_south_wind', shipId: 'reed_skiff', enemyId: 'reef_raider', reduced: () => false });
		scene.push([], b);
		b.eHull -= hit ? 20 : 0;
		scene.push([{ type: 'shot', from: 'player', hit, dmg: hit ? 20 : 0, heavy: false, skill: 'skill_volley' }], b);
		const steps = [];
		let most = 0, numbers = 0;
		for (let t = 0; t < 900; t += 10) { scene.frame(10, b, 1); most = Math.max(most, scene.stats().balls); numbers = Math.max(numbers, scene.stats().numbers); if (scene.hull().you !== steps.at(-1)) steps.push(scene.hull().you); }
		assert.equal(most, 3);
		assert.equal(numbers, hit ? 1 : 0);
		assert.deepEqual(steps, hit ? [b.eHull + 20, b.eHull + 14, b.eHull + 8, b.eHull] : [b.eHull]);
	}
});
test('S9-1 endings sound as in AUDIO_DIRECTION; the rout pays once', async () => {
	const LAST = { win: 'sfx_win', rout: 'sfx_sell', escape: 'sfx_cast_off', timeout: 'sfx_cast_off', lose: 'sfx_lose' };
	takePaid();
	for (const [key, found] of Object.entries(FOUND)) {
		const { sounds: all } = await watched(found, VIEWS.normal);
		assert.equal(all.at(-1), LAST[found.outcome], key);
		assert.equal(takePaid(), found.outcome === 'rout', key);
		assert.equal(takePaid(), false);
	}
});
test('screen_result names every outcome, hides empty parts and boss losses', () => {
	const seen = {};
	for (const [key, { state, plan, outcome }] of Object.entries(FOUND)) {
		const battle = fight(state, PLANS[plan]), { ok, state: after, events } = dispatch(state, { type: 'battle.end', log: battle.log }), sum = rows => rows.reduce((n, r) => n + (r.id === 'tide_coin' ? 0 : -r.qty), 0);
		assert.ok(ok, key);
		const event = events.find(e => e.type === 'encounterResolved'), view = resultView(after, event, battle.dropped), boss = key.startsWith('black_wave_flagship');
		seen[outcome] = view.title;
		assert.equal(sum(view.lost) + sum(view.dropped), event.cargoLost.reduce((n, i) => n + i.qty, 0), key);
		assert.equal(sum(view.dropped), battle.dropped.reduce((n, i) => n + i.qty, 0), `${key}: thrown overboard`);
		if (boss) assert.deepEqual([view.gained, view.lost], [[], []], key);
		assert.equal(Boolean(view.backTo), boss && ['escape', 'timeout'].includes(outcome), key);
		if (outcome === 'rout') assert.deepEqual([view.note, view.gained.length], ['story.hint.rout', 1]);
		assert.equal(resultView(after).title, view.title, 'after a reload');
	}
	assert.deepEqual(seen, { win: 'result.won', rout: 'result.won', escape: 'encounter.passed', timeout: 'encounter.passed', lose: 'name.towed_home' });
});

const deepFreeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
test('the preview changes nothing: same state, same draws, same final state as without it', () => {
	for (const [key, { state, plan }] of Object.entries(FOUND)) {
		const battle = fight(state, PLANS[plan]), action = { type: 'battle.end', log: battle.log }, before = structuredClone(state), log = structuredClone(battle);
		const without = dispatch(structuredClone(state), structuredClone(action));
		deepFreeze(state);
		const random = Math.random;
		Math.random = () => assert.fail('the preview drew a number');
		try { assert.ok(previewEnd(state, battle), key); previewEnd(state, battle); } finally { Math.random = random; }
		assert.deepEqual(state, before, key);
		assert.deepEqual(battle, log, key);
		assert.deepEqual(dispatch(state, action), without, key);
	}
	assert.equal(previewEnd(FOUND['reef_raider win'].state, { log: [], dropped: [] }), undefined, 'a refused log shows no goods');
});
/** The crates of the last scene. */
function lastScene(state, plan, calm) {
	const battle = fight(state, plan), view = previewEnd(state, battle), scene = createBattleScene(canvas(), { phaseId: 'phase_south_wind', shipId: 'reed_skiff', enemyId: battle.config.enemyId, reduced: () => calm }), only = rows => rows.filter(r => r.id !== 'tide_coin').map(r => ({ id: r.id, qty: Math.abs(r.qty) }));
	scene.push([{ type: 'end', outcome: battle.outcome }], battle, { gained: only(view.gained), lost: only(view.lost), leftBehind: view.leftBehind });
	const seen = new Set();
	let most = [];
	for (let t = 0; t < 1500; t += 25) { scene.frame(25, battle, 1); const { flying } = scene.stats(); if (flying.length > most.length) most = flying; flying.forEach(id => seen.add(id)); }
	return { battle, view, event: dispatch(state, { type: 'battle.end', log: battle.log }).events.find(e => e.type === 'encounterResolved'), crates: most, kinds: [...seen] };
}
test('crates of the last scene are the goods the rules move, also with reduced motion', () => {
	for (const calm of [false, true]) {
		const close = PLANS[0], sized = free => { const s = meeting({ enemyId: 'reef_raider', hullMul: 0.3, cargo: {} }), { hold } = shipStats(s); if (hold > free) s.cargo.fish_sauce = { qty: hold - free, cost: 20 }; return s; };
		const roomy = lastScene(sized(20), close, calm), part = [1, 2, 3].map(free => lastScene(sized(free), close, calm)).find(r => r.event.loot.length && r.event.leftBehind), full = lastScene(sized(0), close, calm);
		assert.deepEqual([roomy.battle.outcome, roomy.event.leftBehind], ['win', 0]);
		assert.deepEqual(roomy.crates, Array(Math.min(4, roomy.event.loot[0].qty)).fill(roomy.event.loot[0].goodId));
		assert.deepEqual([part.event.loot[0].qty, part.event.leftBehind > 0], [1, true]);
		assert.deepEqual(part.kinds, [part.event.loot[0].goodId]);
		assert.equal(part.crates.length, 1 + Math.min(2, part.event.leftBehind));
		assert.deepEqual(full.event.loot, []);
		assert.deepEqual(full.kinds, ['ico_hold'], 'nothing fitted: plain crates on the water, no goods aboard');
		// Everything of the cheapest good went overboard, so the enemy can only take the other one.
		const s = meeting({ enemyId: 'black_wave_cutter', hullMul: 3, cargo: { fish_sauce: { qty: 2, cost: 20 }, pearls: { qty: 6, cost: 90 } } });
		const lost = lastScene(s, t => (t < 30 ? 'stance_withdraw' : 'stance_close'), calm);
		assert.equal(lost.battle.outcome, 'lose');
		assert.deepEqual(lost.battle.dropped.map(i => i.goodId), ['fish_sauce']);
		assert.deepEqual(lost.event.cargoLost.map(i => i.goodId).sort(), ['fish_sauce', 'pearls']);
		assert.deepEqual(lost.kinds, ['pearls']);
	}
});
test('perks of a new tier: GAME_FEEL 5.2, a double jump, and none for a fall', () => {
	const ctx = { t: (key, v) => (v ? `${key}(${v.n}/${v.max})` : key), fmt: { name: id => id, num: String } }, of = (a, b) => perksOf(`trust_${a}`, `trust_${b}`, ctx);
	assert.equal(of('stranger', 'regular'), 'contract_rush · shipyard shipyard.level(2/3) · market.credit ≤ 200');
	assert.equal(of('regular', 'friend'), 'shipyard shipyard.level(3/3) · market.credit ≤ 600');
	assert.equal(of('friend', 'kin'), 'market.credit ≤ 1500');
	assert.equal(of('stranger', 'friend'), 'contract_rush · shipyard shipyard.level(3/3) · market.credit ≤ 600');
	assert.equal(of('friend', 'regular'), '');
});

/** The scene as the first stance is chosen. */
function opened(enemyId, calm) {
	still = calm;
	listen();
	const scene = createBattleScene(canvas(), { phaseId: 'phase_calm', shipId: 'shp_reed_sampan', enemyId, reduced: () => still, name: id => id });
	const battle = createBattle(battleConfig(FOUND[`${enemyId} win`].state));
	scene.push([], battle);
	const quiet = sounds().length;
	startBattle(battle, 'stance_range');
	scene.open();
	const run = ms => { for (; ms > 0; ms -= 50) scene.frame(50, battle, 1); };
	return { scene, run, quiet, names: () => scene.stats().numbers };
}
test('opening: the name stays 900 ms, the flagship rings twice, a press ends it, also with reduced motion', () => {
	for (const enemyId of ['reef_raider', 'black_wave_flagship']) for (const calm of [false, true]) {
		const a = opened(enemyId, calm), label = `${enemyId} ${calm}`;
		assert.equal(a.quiet, 0, label);
		assert.deepEqual(sounds(), enemyId === 'black_wave_flagship' ? ['sfx_cast_off'] : [], label);
		a.run(850);
		assert.equal(a.names(), 1, `${label} at 850 ms`);
		a.run(100);
		assert.equal(a.names(), 0, `${label} at 950 ms`);
		a.scene.destroy();
		const b = opened(enemyId, calm);
		b.run(200);
		b.scene.settle();
		assert.equal(b.names(), 0, `${label} after a press`);
		b.scene.destroy();
	}
	still = false;
	assert.deepEqual(bad, []);
});

/** A slot and elements with only what the strip of a new tier uses. */
function fakePage() {
	const node = () => {
		const on = {}, el = {
			style: {}, children: [], parent: null, textContent: '',
			setAttribute() {}, matches: () => el.hover === true, addEventListener: (type, run) => { on[type] = run; },
			append(...kids) { for (const k of kids) if (k?.style) { k.parent = el; el.children.push(k); } },
			remove() { if (el.parent) el.parent.children = el.parent.children.filter(c => c !== el); el.parent = null; },
			animate: () => ({ finished: Promise.resolve(), finish() {}, cancel() {} }), click: () => on.click?.({ target: el }),
			get isConnected() { return el === home || Boolean(el.parent?.isConnected); },
		};
		return el;
	};
	const home = node();
	return { home, node };
}
test('strip of a new tier: no space taken, timers end with it, held before the stamp, ended by a new screen once read', async t => {
	const { home, node } = fakePage(), page = globalThis.document;
	globalThis.document = { ...page, createElement: node, querySelector: s => (s === '.banners' ? home : null) };
	t.after(() => { globalThis.document = page; bindFx(null); still = false; });
	t.mock.timers.enable({ apis: ['setTimeout'] });
	let now = 0, heard = 0, ended = 0;
	t.mock.method(performance, 'now', () => now);
	const pass = async ms => { for (; ms > 0; ms -= 10) { now += 10; t.mock.timers.tick(10); await null; } for (let i = 0; i < 8; i++) await null; };
	bindFx({ ctx: { t: k => k, fmt: { name: id => id, num: String } }, soundOf: () => { heard++; return null; }, rose: () => true });
	const show = (tierBefore = 'trust_stranger', tierAfter = 'trust_regular') => { heard = ended = 0; fx.celebrate('trustChanged', { type: 'trustChanged', portId: 'lotus_float', tierBefore, tierAfter }).then(() => { ended++; }); };
	const texts = el => [el.textContent, ...el.children.flatMap(texts)].join(' ');
	const state = async () => { await pass(10); return [home.children.length, heard, ended]; };

	for (const calm of [false, true]) {
		still = calm;
		show();
		await pass(400);
		assert.match(texts(home.children[0]), /trust_regular/);
		assert.doesNotMatch(texts(home.children[0]), /trust_stranger/, 'the old tier before the stamp');
		await pass(300);
		assert.deepEqual(await state(), [1, 1, 0], 'up and stamped');
		assert.doesNotMatch(texts(home.children[0]), /trust_stranger/, 'the old tier after the stamp');
		assert.doesNotMatch(home.children[0].style.cssText, /margin|(^|;)height/);
		await pass(4500);
		assert.deepEqual(await state(), [0, 1, 1], 'left by itself');
	}
	still = false;
	show(); await pass(400); home.children[0].click();
	assert.equal(home.children.length, 0, 'gone within the press');
	await pass(6000);
	assert.deepEqual(await state(), [0, 0, 1], 'a press ends it, nothing sounds later');

	show(); await pass(400); home.children[0].remove(); await pass(6000);
	assert.deepEqual(await state(), [0, 0, 1], 'slot emptied from outside');

	show(); await pass(500); fxScreen('screen_voyage'); await pass(6000);
	assert.deepEqual(await state(), [0, 0, 1], 'cut off before the stamp');
	fxScreen('screen_port'); await pass(700);
	assert.deepEqual((await state()).slice(0, 2), [1, 1], 'plays again in port');
	fxScreen('screen_market');
	assert.equal(home.children.length, 1, 'not read yet: it stays');
	await pass(700); fxScreen('screen_port');
	assert.equal(home.children.length, 0, 'read: a new screen ends it');
	await pass(6000); fxScreen('screen_port'); await pass(700);
	assert.deepEqual(await state(), [0, 1, 1], 'and it does not come back');
});

/** AudioContext double that records what plays. */
function fakeContext(at = { now: 0 }) {
	const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime(v) { this.target = v; } });
	const node = () => ({ gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect() {}, disconnect() {}, start() { c.started++; }, stop() {} });
	const c = { started: 0, state: 'suspended', sampleRate: 100, destination: {}, get currentTime() { return at.now; }, resume() { c.state = 'running'; return Promise.resolve(); }, suspend() { c.state = 'suspended'; return Promise.resolve(); }, createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }) };
	for (const k of ['Gain', 'Oscillator', 'BufferSource', 'BiquadFilter', 'DynamicsCompressor', 'Analyser']) c[`create${k}`] = node;
	return c;
}
test('S9-2 sound starts only after a gesture, is throttled, keeps 8 voices and stops at once when muted', async () => {
	const settings = { soundOn: true, volume: 1 }, at = { now: 0 }, context = fakeContext(at);
	let made = 0;
	const e = createAudioEngine({ getSettings: () => settings, createContext: () => { made++; return context; } });
	assert.equal(e.play('sfx_win'), false);
	assert.equal(made, 0);
	e.unlock();
	e.unlock();
	assert.equal(made, 1);
	assert.equal(e.play('sfx_deny'), true);
	assert.equal(e.play('sfx_deny'), false, 'same sound inside its gap');
	assert.equal(e.play('nope'), false);
	for (let i = 0; i < 12; i++) { for (const id of SFX_IDS) e.play(id); assert.ok(e.liveCount() <= 8, `${e.liveCount()} voices`); await new Promise(done => setTimeout(done, 45)); }
	assert.equal(e.liveCount(), 8);
	settings.soundOn = false;
	e.refresh();
	assert.equal(e.liveCount(), 0);
	const n = context.started;
	assert.equal(e.play('sfx_win'), false);
	assert.equal(context.started, n);
	assert.equal(e.tap().constructor, Object);
});
test('S9-2 soundOf survives every event with missing fields it does not own', () => {
	for (const type of ['settingsChanged', 'screenChanged', 'toString', 'actionRejected']) assert.equal(soundOf({ type }), null);
	assert.deepEqual(Object.keys(SFX), SFX_IDS);
	assert.equal(soundOf({ type: 'encounterResolved', outcome: 'settled' }).id, 'sfx_trust');
	assert.equal(soundOf({ type: 'encounterResolved', outcome: 'win' }), null);
});
test('texts: 14 keys in seven languages with the same slots', async () => {
	const { default: rows } = await load('i18n/battle.js');
	assert.equal(Object.keys(rows).length, 14);
	for (const [key, row] of Object.entries(rows)) { assert.equal(row.length, LANGS.length, key); for (const text of row) assert.deepEqual(text.match(/\{\w+\}/g), row[0].match(/\{\w+\}/g), `${key}: ${text}`); }
});

test('screen_battle: a press counts only 250 ms after it opens, a held key only once', async t => {
	const { GAME_URL, launch, serve, sleep } = await import('../lib/cdp.mjs'), browser = await launch().catch(() => null);
	if (!browser) { t.skip('no Chromium browser found'); return; }
	const site = await serve();
	t.after(async () => { await browser.close(); await site.close(); });
	/** Events are sent inside the page and by its clock, so a slow computer does not change the gaps. */
	const tools = `
		/* at = when the player pressed: like a real press, it keeps that time although a slow page hears it later */ window.key = (code, repeat = false, at) => { const e = new KeyboardEvent('keydown', { code, key: code === 'Enter' ? code : code.slice(-1), repeat, bubbles: true, cancelable: true }); if (at) Object.defineProperty(e, 'timeStamp', { value: at }); return (document.activeElement ?? document.body).dispatchEvent(e); };
		window.until = ms => { while (performance.now() < ms); };
		window.wait = ms => new Promise(r => setTimeout(r, ms));
		window.all = () => [...document.querySelectorAll('[data-screen="screen_battle"] .choice')];
		window.chosen = () => all().findIndex(e => e.getAttribute('aria-checked') === 'true');`;
	const run = async (label, body, want) => {
		const page = await browser.page({ width: 360, height: 640 });
		await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&screen=screen_encounter`);
		assert.ok(await page.until('window.__hh && __hh.ready.then(() => true)', 20000));
		await sleep(500);
		await page.eval(tools);
		assert.deepEqual(await page.eval(`(async () => { ${body} })()`), want, label);
		assert.deepEqual(page.problems, [], label);
		await page.close();
	};
	for (const gap of [90, 120, 200]) {
		for (const n of [1, 2]) await run(`${n} twice, ${gap} ms`, `const at = performance.now(); key('Digit${n}'); until(at + ${gap}); key('Digit${n}', false, at + ${gap}); await wait(400); return chosen();`, -1);
		await run(`3 twice, ${gap} ms`, `const at = performance.now(); key('Digit3'); until(at + ${gap}); key('Digit3', false, at + ${gap}); const now = [all().length, chosen()]; await wait(300); key('Digit3'); return [...now, chosen()];`, [3, -1, 2]);
	}
	await run('3 held', `key('Digit3'); for (let i = 0; i < 12; i++) { await wait(50); key('Digit3', true); } return [all().length, chosen()];`, [3, -1]);
	await run('Enter held on Speed up', `key('Digit3'); await wait(300); const speed = document.querySelector('[data-action="speed"]'); speed.focus(); return [key('Enter'), key('Enter', true)];`, [true, false]);
	const down = `dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))`;
	await run('pointer', `key('Digit3'); const [a, b] = all(); a.${down}; a.click(); const now = chosen(); a.${down}; await wait(300); a.click(); const late = chosen(); b.${down}; b.click(); return [now, late, chosen()];`, [-1, -1, 1]);
});

test('leaving the tab stops a vibration only after the player has acted', t => {
	const page = globalThis.document, real = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
	let calls = 0;
	const player = { hasBeenActive: false };
	Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userActivation: player, vibrate() { calls++; } } });
	globalThis.document = { ...page, hidden: true };
	t.after(() => { globalThis.document = page; if (real) Object.defineProperty(globalThis, 'navigator', real); });
	settleFx();
	assert.equal(calls, 0);
	player.hasBeenActive = true;
	settleFx();
	assert.equal(calls, 1);
});

test('screen_battle explains stances and skills without moving a button or covering a ship; the lesson keeps no press', async t => {
	const { GAME_URL, launch, serve } = await import('../lib/cdp.mjs'), browser = await launch().catch(() => null);
	if (!browser) { t.skip('no Chromium browser found'); return; }
	const site = await serve();
	t.after(async () => { await browser.close(); await site.close(); });
	const tools = `
		window.wait = ms => new Promise(r => setTimeout(r, ms));
		window.one = q => document.querySelector('[data-screen="screen_battle"] ' + q);
		window.all = q => [...document.querySelectorAll('[data-screen="screen_battle"] ' + q)];
		window.box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
		window.places = () => JSON.stringify([...all('.choice'), ...all('.bt-tools > .btn'), ...all('.bt-skills > .btn')].map(box));
		window.off = e => e.getAttribute('aria-disabled') === 'true';
		/** px between the lowest part of a hull and the top of a text; the picture has its water line at 68% (fx/battle_scene.js). */
		window.under = e => { const s = one('canvas').getBoundingClientRect(), u = Math.min(2, Math.max(0.75, Math.min(s.width / 360, s.height / 200))); return Math.round(e.getBoundingClientRect().top - s.top - s.height * 0.68 - 6 * u); };
		window.meet = async (lesson, over = {}) => {
			const n = structuredClone(__hh.getState());
			Object.assign(n, over); n.flags.seenHeavyHint = !lesson; n.voyage.leg = 'battle';
			Object.assign(n.voyage.encounter, { enemyId: 'black_wave_cutter', isBoss: false, choiceId: 'enc_fight' });
			__hh.setState(n); await wait(500);
		};`;
	const run = async (label, [width, height], query, body) => {
		const page = await browser.page({ width, height });
		await page.goto(`${site.origin}${GAME_URL}?debug=1&seed=1&screen=screen_encounter${query}`);
		assert.ok(await page.until('window.__hh && __hh.ready.then(() => true)', 20000));
		await page.eval(tools);
		const got = await page.eval(`(async () => { ${body} })()`);
		assert.deepEqual(page.problems, [], label);
		await page.close();
		return got;
	};
	const small = [[318, 478], [360, 640], [740, 312], [740, 360]], roomy = [[412, 860], [1280, 720]];
	for (const frame of [...small, ...roomy]) for (const lang of ['en', 'fr']) {
		const label = `${frame.join('x')} ${lang}`, tight = small.includes(frame);
		const got = await run(label, frame, `&lang=${lang}`, `await meet(false);
			const before = places(), about = one('.bt-about'), shown = about.getClientRects().length > 0, area = one('.bt-skills').getBoundingClientRect(), hid = getComputedStyle(one('.bt-skills')).visibility;
			const lines = shown ? [...about.children].map(p => { const r = p.getBoundingClientRect(); return p.innerText.length > 20 && r.top >= one('.segment').getBoundingClientRect().bottom && r.bottom <= area.bottom && r.bottom <= innerHeight && p.scrollWidth <= p.clientWidth + 1 && p.contains(document.elementFromPoint(r.left + 5, r.top + 5)); }) : all('.choice .btn-line:not([hidden])').map(e => e.offsetWidth > 20);
			const start = under(one('.bt-call'));
			all('.choice')[1].click(); await wait(60);
			const same = before === places(), gone = !one('.bt-about') && getComputedStyle(one('.bt-skills')).visibility === 'visible';
			__hh.stepBattle(62); await wait(60);
			const told = [];
			for (const el of all('.bt-skills > .btn')) { const ready = !off(el); el.click(); __hh.stepBattle(1); await wait(40); const e = one('.bt-told'); told.push([ready, !!e && e.textContent === el.querySelector('.btn-line').textContent, e ? under(e) >= 0 && e.getBoundingClientRect().bottom <= one('.bt-scene').getBoundingClientRect().bottom : true]); }
			if (one('.bt-told')) await wait(2350); // the last one stands its full time, the ones before were cut short
			await meetAgain(); return { shown, hid, lines, start, same, gone, told, again: window.again };
			async function meetAgain() { window.again = []; const [first, , last] = all('.bt-skills > .btn'); for (const s of [first, last]) { for (let i = 0; i < 60 && off(s) && s.isConnected; i++) { __hh.stepBattle(4); one('[data-action="battle-hint"]')?.click(); await wait(5); } if (!s.isConnected || off(s)) { window.again.push('never ready'); continue; } s.click(); __hh.stepBattle(1); await wait(40); window.again.push(all('.bt-told').filter(e => e.textContent === s.querySelector('.btn-line').textContent).length); } }`);
		assert.equal(got.shown, tight, label);
		assert.equal(got.hid, tight ? 'hidden' : 'visible', label);
		assert.deepEqual(got.lines, [true, true, true], `${label}: descriptions`);
		assert.ok(got.start >= 0, `${label}: the start line is ${got.start} px under the hulls`);
		assert.ok(got.same, `${label}: a button moved at the start`);
		assert.ok(got.gone, label);
		assert.deepEqual(got.told, Array(3).fill([true, tight, true]), `${label}: skills`);
		assert.deepEqual(got.again, [tight ? 1 : 0, 0], `${label}: the one cut short comes back, the one that stood does not`);
	}
	// The first heavy shot: the battle waits, only a stance or the hint counts, and nothing pressed meanwhile comes later.
	const early = await run('keys before the start', [360, 640], '', `await meet(false); const key = code => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true })), speed = one('[data-action="speed"]'), was = speed.getAttribute('aria-pressed'); key('KeyF'); key('KeyJ'); key('Digit4'); await wait(60); return [was, speed.getAttribute('aria-pressed'), !!one('.bt-about'), document.querySelectorAll('.toast').length];`);
	assert.deepEqual(early, ['false', 'true', true, 0]);
	const lesson = await run('lesson', [360, 640], '', `await meet(true, { captainId: 'captain_mai' });
		all('.choice')[1].click(); await wait(60);
		for (let i = 0; i < 300 && !one('[data-action="battle-hint"]'); i++) { __hh.stepBattle(1); if (i % 10 === 0) await wait(1); }
		await wait(60);
		const skills = all('.bt-skills > .btn'), drop = one('[data-action="jettison"]'), clock = one('.bt-hud > .num').textContent, idle = skills.map(e => e.dataset.left);
		const seen = { hint: !!one('[data-action="battle-hint"]'), ready: idle.every(x => x === '0'), off: [...skills, drop].map(off), badges: all('.bt-cool > b').filter(e => e.getClientRects().length).length };
		skills.forEach(e => e.click()); drop.click(); __hh.stepBattle(3); await wait(60);
		seen.stopped = clock === one('.bt-hud > .num').textContent && !!one('[data-action="battle-hint"]') && !one('.bt-told');
		all('.choice')[2].click(); __hh.stepBattle(3); await wait(60);
		return { ...seen, on: skills.map(off), untouched: skills.every(e => e.dataset.left === '0'), stance: all('.choice').findIndex(e => e.getAttribute('aria-checked') === 'true') };`);
	assert.deepEqual(lesson, { hint: true, ready: true, off: [true, true, true, true], badges: 0, stopped: true, on: [false, false, false], untouched: true, stance: 2 });
	// Round 5: Golden Shot breaks the heavy shot it is explained at; a locked stance does nothing.
	const freeze = (captainId, stanceAt) => `await meet(true, { captainId: '${captainId}' });
		all('.choice')[1].click();
		let n = 0; // no waiting between the steps, so no real time gets in
		for (; n < 300 && !one('[data-action="battle-hint"]'); n++) { ${stanceAt} __hh.stepBattle(1); }
		await wait(60);
		const golden = one('[data-action="skill_golden_shot"]'), hint = () => !!one('[data-action="battle-hint"]'), clock = () => one('.bt-hud > .num').textContent;`;
	for (const how of ['press', 'key']) assert.deepEqual(await run(`golden shot by ${how}`, [360, 640], '', `${freeze('captain_khoi', '')}
		const others = [...all('.bt-skills > .btn').filter(e => e !== golden), one('[data-action="jettison"]')], seen = { hint: hint(), golden: off(golden), others: others.map(off), charging: !!one('.is-charging') };
		others.forEach(e => e.click()); __hh.stepBattle(3); await wait(60); seen.still = hint();
		${how === 'key' ? "window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit' + (4 + all('.bt-skills > .btn').indexOf(golden)), bubbles: true, cancelable: true }))" : 'golden.click()'};
		seen.gone = !hint(); __hh.stepBattle(1); await wait(60);
		return { ...seen, used: Number(golden.dataset.left) > 100, exposed: !!one('.is-exposed'), kept: all('.bt-skills > .btn').filter(e => e !== golden).every(e => e.dataset.left === '0') };`),
	{ hint: true, golden: false, others: [true, true, true], charging: true, still: true, gone: true, used: true, exposed: true, kept: true }, how);
	const when = await run('when the heavy shot comes', [360, 640], '', `${freeze('captain_mai', '')} return n;`);
	// Already in Withdraw the lesson shows at once; the two stances still locked do nothing.
	assert.deepEqual(await run('a locked stance', [360, 640], '', `${freeze('captain_mai', `if (n === ${when - 6}) all('.choice')[2].click();`)}
		const [close, range, withdraw] = all('.choice'), seen = { hint: hint(), locked: [close, range, withdraw].map(off), chosen: withdraw.getAttribute('aria-checked') }, t = clock();
		close.click(); range.click(); __hh.stepBattle(5); await wait(60);
		seen.still = hint() && clock() === t && withdraw.getAttribute('aria-checked') === 'true';
		withdraw.click(); __hh.stepBattle(12); await wait(60);
		return { ...seen, on: !hint() && clock() !== t, chosen2: withdraw.getAttribute('aria-checked') };`),
	{ hint: true, locked: [true, true, false], chosen: 'true', still: true, on: true, chosen2: 'true' });
	// Round 7: the lesson asks for Withdraw, so it comes only when Withdraw can be pressed and still softens that shot. ago = ticks from the stance change to the start of loading.
	// With seed 2 every heavy shot here hits, and the barge outlives two of them.
	// Only the cutter loads for less time (18 ticks) than a stance stays locked (20): changed in its last 2 ticks, the lesson waits for the next heavy shot.
	for (const [captainId, enemyId, telegraph] of [['captain_mai', 'black_wave_cutter', 18], ['captain_khoi', 'reef_raider', 20], ['captain_ba_sau', 'copper_star_enforcer', 22]]) {
		const got = await run(`lesson after a stance change, ${captainId}`, [360, 640], '', `const base = structuredClone(__hh.getState());
			const hint = () => one('[data-action="battle-hint"]'), charging = () => !!one('.is-charging'), hull = () => Number(one('.bt-hud').innerText.match(/(\\d+)\\/\\d+/)[1]);
			const again = async lesson => { __hh.goTo('screen_title'); await wait(700); const n = structuredClone(base); Object.assign(n, { captainId: '${captainId}', shipId: 'whale_barge', hull: 170, seed: 2 }); n.flags.seenHeavyHint = !lesson; n.voyage.leg = 'battle'; Object.assign(n.voyage.encounter, { enemyId: '${enemyId}', isBoss: false, choiceId: 'enc_fight' }); __hh.setState(n); await wait(500); all('.choice')[1].click(); };
			const step = () => __hh.stepBattle(1); // no waiting between steps, so no real time gets in
			await again(false); let load = 0; while (!charging()) { step(); load++; }
			const out = [], fight = async (ago, press) => { await again(true); let n = 0, shots = 0, was = false, bad = 0;
				for (; n < 300 && !hint(); n++) { if (n === load - ago) all('.choice')[0].click(); step(); if (charging() && !was) shots++; was = charging(); }
				const r = { ago, shot: shots, late: n - load, open: !!hint() && !off(all('.choice')[2]), charging: charging() };
				await wait(600); const before = hull(); press().click(); r.gone = !hint(); for (let i = 0; i < 24 && charging(); i++) step(); await wait(700); return { ...r, stance: all('.choice').findIndex(e => e.getAttribute('aria-checked') === 'true'), hurt: before - hull() }; };
			for (const ago of [1, 2, 3, 10, 19, 20]) out.push([await fight(ago, () => all('.choice')[2]), await fight(ago, hint)]);
			${captainId === 'captain_mai' ? `// Put off, and the battle is over before the next one: the lesson comes in the next battle, once, although the flag is set.
			await again(true); for (let n = 0; n < load + 25; n++) { if (n === load - 1) all('.choice')[0].click(); step(); } const put = !hint(), shown = []; for (let k = 0; k < 2; k++) { await again(false); for (let n = 0; n < load + 1 && !hint(); n++) step(); shown.push(!!hint()); } return { out, memory: [put, ...shown] };` : 'return { out };'}`);
		for (const [soft, plain] of got.out) {
			const { ago } = soft, label = `${captainId}, stance changed ${ago} ticks before: ${JSON.stringify([soft, plain])}`, late = 20 - ago, next = late >= telegraph;
			for (const r of [soft, plain]) assert.ok(r.open && r.charging && r.gone && r.shot === (next ? 2 : 1) && (next || r.late === late), label);
			assert.ok(soft.stance === 2 && plain.stance === 0 && plain.hurt > 0 && soft.hurt < plain.hurt * 0.6, label);
		}
		if (got.memory) assert.deepEqual(got.memory, [true, true, false]);
	}
	// Round 6: an explanation stands its full time, whatever the stance; cut short, it comes back at the next use.
	const use = `const press = async i => { const e = all('.bt-skills > .btn')[i]; for (let k = 0; k < 400 && off(e) && e.isConnected; k++) { __hh.stepBattle(1); if (k % 10 === 0) await wait(1); } await wait(30); e.click(); __hh.stepBattle(1); await wait(40); return one('.bt-told'); };`;
	assert.deepEqual(await run('a stance change', [360, 640], '', `await meet(false); ${use} all('.choice')[1].click(); await wait(60); const el = await press(0), before = places(), from = performance.now();
		await wait(350); all('.choice')[2].click(); await wait(200); const chosen = all('.choice')[2].getAttribute('aria-checked'), after = one('.bt-told') === el, still = before === places();
		while (el.isConnected && performance.now() - from < 4000) await wait(20); const ms = performance.now() - from; return { chosen, after, still, stood: ms > 2000 && ms < 3500, again: !!await press(0) };`),
	{ chosen: 'true', after: true, still: true, stood: true, again: false });
	assert.deepEqual(await run('the lesson takes the place', [360, 640], '', `${use} ${freeze('captain_mai', `if (n === ${when - 3}) all('.bt-skills > .btn')[1].click(); if (n === ${when - 1}) window.up = !!one('.bt-told');`)}
		const seen = { up: window.up, hint: hint(), told: all('.bt-told').length }; await wait(2300); one('[data-action="battle-hint"]').click(); await wait(60); return { ...seen, again: !!await press(1) };`),
	{ up: true, hint: true, told: 0, again: true });
	assert.deepEqual(await run('a pause', [360, 640], '', `await meet(false); ${use} all('.choice')[1].click(); await wait(60); const up = !!await press(0); __hh.openOverlay('overlay_settings'); await wait(2500); const told = all('.bt-told').length;
		window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true })); await wait(1400); return { up, told, again: !!await press(0) };`),
	{ up: true, told: 0, again: true });
	assert.deepEqual(await run('the end', [360, 640], '', `const base = structuredClone(__hh.getState()); await meet(false); ${use} all('.choice')[0].click(); await wait(60); const root = document.querySelector('[data-screen="screen_battle"]'); let up = '';
		for (let i = 0; i < 460 && !('over' in root.dataset); i++) { up = one('.bt-told')?.textContent ?? ''; all('.bt-skills > .btn').forEach(e => { if (!off(e)) e.click(); }); __hh.stepBattle(1); if (i % 5 === 0) await wait(1); } const got = { up: up !== '', over: 'over' in root.dataset, left: one('.bt-note').childElementCount };
		__hh.goTo('screen_title'); await wait(700); __hh.setState(base); await wait(300); await meet(false); all('.choice')[1].click(); await wait(60);
		const i = all('.bt-skills > .btn').findIndex(e => e.querySelector('.btn-line').textContent === up); return { ...got, fresh: one('.bt-skills') !== root.querySelector('.bt-skills'), next: (await press(i))?.textContent === up };`),
	{ up: true, over: true, left: 0, fresh: true, next: true });
});
