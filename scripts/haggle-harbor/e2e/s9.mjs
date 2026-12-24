// Owned by QA. S9-1: the same battle gives the same events and the same end without a picture (Node), at normal speed, at 2x, with reduced
// motion, without effects, with uneven frames, with the speed switched all the time and with the tab hidden. Also: the sounds of a battle
// (AUDIO_DIRECTION section 3), the limits of COMBAT_PRESENTATION section 13, the preview of the end, the result screen, double clicks.
// Probes go into the served copy only. Run: node scripts/haggle-harbor/e2e/s9.mjs [--part same|play|result|hidden|double|moves|opening|strip|before|skills|stands|tier|vibrate|lesson|golden|locked|cut|ends|layout|stills] [--shots <folder>]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { FRAMES, GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { doc, load } from '../lib/paths.mjs';
import { atSea, dispatch, sys } from '../lib/rig.mjs';

const option = name => { const at = process.argv.indexOf(name); return at < 0 ? null : process.argv[at + 1]; };
const part = option('--part'), shots = option('--shots'), { check, end } = report(`battle and result${part ? ` ${part}` : ''}`), { battleConfig } = await load('sys/encounter.js');
const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v), text = v => JSON.stringify(sorted(v)), same = (a, b) => text(a) === text(b);
const NAME = Object.fromEntries([...doc('GLOSSARY.md').matchAll(/^\| [^|]+ \| ([^|]+) \| `(\w+)` \|/gm)].map(m => [m[2], m[1].trim()]));
Object.assign(NAME, { tide_coin: 'Tide Coin', towed_home: 'Towed Home' });
const COPY = Object.fromEntries([...doc('design/UI_COPY.md').matchAll(/^\| `([\w.]+)` \| \w+ \| ([^|]+) \|/gm)].map(m => [m[1], m[2].trim()]));
const STANCES = ['stance_close', 'stance_range', 'stance_withdraw'], skillsOf = s => ['skill_volley', 'skill_quick_patch', M.OWN_SKILL[s.captainId]], stack = qty => ({ qty, cost: 9 });

// ---------- battles: found by random play on the rules, one for each ending ----------
const battleState = (enemy, over = {}, to = 'lotus_float') => { const s = M.makeState({ quest: enemy === 'black_wave_flagship' ? 'q_ch2_03' : 'q_ch2_02', coins: 200, ...over }); Object.assign(s.flags, { seenHeavyHint: true, metRaider: true, bossMet: true }); const at = atSea(s, to, 'battle', enemy); at.voyage.encounter.choiceId = 'enc_fight'; return at; };
/** Plays inputs [[tick, kind, id]] on the rules alone. first = opening stance. */
function without(state, first, inputs) {
	const b = sys.battle.createBattle(battleConfig(state)), events = []; sys.battle.startBattle(b, first);
	while (!b.outcome) { const now = inputs.filter(i => i[0] === b.t + 1).map(([, kind, id]) => ({ kind, id: id ?? undefined })), list = sys.battle.stepBattle(b, now); if (list.length) events.push([b.t, structuredClone(list)]); }
	const { state: after, events: news } = dispatch(state, { type: 'battle.end', log: b.log });
	return { first, inputs: b.log.slice(1), log: b.log, events, outcome: b.outcome, after, end: news.find(e => e.type === 'encounterResolved'), dropped: b.dropped, stance: b.stance };
}
function find(name, make, wanted, plan) {
	for (let i = 0; i < 6000; i++) {
		const r = M.stream(i * 31 + 7), state = make(i), own = skillsOf(state), inputs = []; let first = STANCES[Math.floor(r() * 3)];
		if (plan) first = plan(r, inputs, own); else for (let t = 5; t < 450; t += 3 + Math.floor(r() * 30)) inputs.push(r() < 0.45 ? [t, 'stance', STANCES[Math.floor(r() * 3)]] : r() < 0.94 ? [t, 'skill', own[Math.floor(r() * 3)]] : [t, 'jettison', null]);
		const run = without(state, first, inputs); if (wanted(run)) return { name, state, ...run };
	}
	throw new Error(`no battle found: ${name}`);
}
const CARGO = { sea_salt: stack(3), fish_sauce: stack(2), pearls: stack(3) }, reed = i => ({ seed: i, captainId: M.CAPTAINS[i % 3], cargo: CARGO }), strong = { upgrades: { upg_hull: 3, upg_sail: 0, upg_hold: 1, upg_cannon: 1 }, shipId: 'whale_barge' };
const full = (i, free) => { const o = { ...reed(i), ...strong }; return { ...o, cargo: { sea_salt: stack((M.shipStats(battleState('reef_raider', o)).hold - free) / M.GOODS.sea_salt.bulk) } }; }, dropped = r => r.log.some(l => l[1] === 'jettison'), units = list => list.reduce((n, x) => n + x.qty, 0);
const close = (r, inputs, own) => { for (let t = 40; t < 450; t += 40) inputs.push([t, 'skill', own[Math.floor(r() * 3)]]); return 'stance_close'; }, weave = (r, inputs, own) => { for (let t = 60; t < 450; t += 95) inputs.push([t, 'skill', own[1]]); return 'stance_withdraw'; }; // a slow, full ship that only withdraws is neither sunk nor away in time
const drops = (r, inputs, own) => { inputs.push([22 + Math.floor(r() * 9), 'stance', 'stance_withdraw'], [40, 'jettison', null], [60, 'stance', 'stance_close'], [70, 'skill', own[0]]); return 'stance_range'; };
const boss = i => battleState('black_wave_flagship', { seed: i, portId: 'salt_dune', captainId: M.CAPTAINS[i % 3], shipId: 'swallow_runner', upgrades: { upg_hull: 2, upg_sail: 1, upg_hold: 1, upg_cannon: 2 }, cargo: CARGO }, 'agar_bay');
const CASES = [
	find('win at range', i => battleState('reef_raider', reed(i)), r => r.outcome === 'win' && r.stance === 'stance_range' && r.inputs.length > 6),
	find('win close, all loot fits', i => battleState('black_wave_cutter', { ...reed(i), ...strong }), r => r.outcome === 'win' && units(r.end.loot) > 1 && r.end.leftBehind === 0, close),
	find('win close, room for a part', i => battleState('reef_raider', full(i, 4)), r => r.outcome === 'win' && units(r.end.loot) > 0 && r.end.leftBehind > 0, close),
	find('win close, full hold', i => battleState('reef_raider', full(i, 0)), r => r.outcome === 'win' && !units(r.end.loot) && r.end.leftBehind > 0, close),
	find('rout', i => battleState('reef_raider', reed(i)), r => r.outcome === 'rout'),
	find('rage, all three stances', i => battleState('black_wave_cutter', { ...reed(i), shipId: 'swallow_runner' }), r => r.events.some(([, l]) => l.some(e => e.type === 'rage')) && new Set(r.log.map(l => l[2])).size > 5), find('a golden shot breaks a heavy shot', i => battleState('copper_star_enforcer', { ...reed(i), shipId: 'swallow_runner', captainId: 'captain_khoi' }), r => r.events.some(([, l]) => l.some(e => e.type === 'skill' && e.id === 'skill_golden_shot') && l.some(e => e.type === 'mode' && e.mode === 'exposed'))),
	find('escape after a jettison', i => battleState('black_wave_cutter', reed(i)), r => r.outcome === 'escape' && dropped(r)),
	find('time runs out', i => battleState('copper_star_enforcer', full(i, 0)), r => r.outcome === 'timeout', weave), find('time runs out, goods dropped', i => battleState('copper_star_enforcer', full(i, 0)), r => r.outcome === 'timeout' && dropped(r), (r, inputs, own) => { const s = weave(r, inputs, own); inputs.push([48, 'jettison', null], [250, 'stance', 'stance_range']); return s; }),
	find('defeat', i => battleState('copper_star_enforcer', reed(i)), r => r.outcome === 'lose' && !dropped(r)),
	find('defeat after a jettison', i => battleState('copper_star_enforcer', { ...reed(i), cargo: { sea_salt: stack(6), pearls: stack(6) } }), r => r.outcome === 'lose' && dropped(r) && r.end.cargoLost.some(c => r.dropped.some(d => d.goodId === c.goodId && d.qty < c.qty)), drops),
	find('boss beaten, second phase', boss, r => r.outcome === 'win' && r.events.some(([, l]) => l.some(e => e.type === 'phase2'))),
	find('boss: defeat', boss, r => r.outcome === 'lose'), find('boss: escape', boss, r => r.outcome === 'escape'),
];

// ---------- the page ----------
const PROBE = {
	'/sys/battle.js': t => t.replace('export function stepBattle(battle, inputs) {', 'export function stepBattle(battle, inputs) { const list = plainStep(battle, inputs), runs = (globalThis.__runs ??= []); let run = runs.find(r => r.battle === battle); if (!run) runs.push(run = { battle, events: [] }); if (list.length) run.events.push([battle.t, structuredClone(list)]); return list; }\nfunction plainStep(battle, inputs) {'),
	'/fx/battle_scene.js': t => t.replace('export function createBattleScene(', 'export function createBattleScene(...a) { return (globalThis.__scene = plainScene(...a)); }\nfunction plainScene('),
	'/screens/battle.js': t => t.replace('export function previewEnd(state, battle) {', 'export function previewEnd(state, battle) { const look = () => JSON.stringify([state, globalThis.__hh.getState(), battle, globalThis.__hh.events.length, Object.entries(localStorage)]), was = look(), out = plainPreview(state, battle); (globalThis.__previews ??= []).push(was === look() ? "clean" : "changed"); return out; }\nfunction plainPreview(state, battle) {'),
};
const rewrite = (url, body) => { const file = Object.keys(PROBE).find(f => url.endsWith(f)); if (!file) return body; const out = PROBE[file](body); if (out === body) throw new Error(`probe does not fit ${file}`); return out; };
/** The page's frames come from __pump, so a battle of 45 s takes a second and an input falls on its exact tick. */
const PUMP = `(() => { let now = 0, id = 0, queue = new Map(), random = 0;
	const real = window.requestAnimationFrame.bind(window); let held = false; window.requestAnimationFrame = f => { if (!held) return real(f); queue.set(--id, f); return id; }; const cancel = window.cancelAnimationFrame.bind(window); window.cancelAnimationFrame = i => { queue.delete(i); cancel(i); };
	window.__hold = async on => { held = on; if (on) { await new Promise(r => real(() => real(r))); now = performance.now(); } else { for (const f of queue.values()) real(f); queue.clear(); } };
	window.__frame = dt => { now += dt; const list = [...queue.values()]; queue.clear(); for (const f of list) f(now); };
	window.__press = code => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
	window.__fight = async (first, inputs, { dt = 32, fast = 0, toggles = 0, stop = 1e9, hang = 1e9 } = {}) => {
		const code = ([, kind, id], skills) => kind === 'jettison' ? 'KeyJ' : kind === 'stance' ? 'Digit' + (${JSON.stringify(STANCES)}.indexOf(id) + 1) : 'Digit' + (skills.indexOf(id) + 4);
		window.__runs = []; window.__previews = []; const top = { bits: 0, balls: 0, numbers: 0 }, left = [...inputs]; let ms = 0, next = 1, flying = [], over = 0; await new Promise(r => setTimeout(r, 300)); await __hold(true); for (let i = 0; i < 10; i++) __frame(32); // past the 250 ms in which a battle takes no press; the first held frame also carries the real time since the last one
		__press('Digit' + (${JSON.stringify(STANCES)}.indexOf(first) + 1));
		for (let n = 0; n < 60000 && document.querySelector('[data-screen="screen_battle"]'); n++) {
			const b = window.__runs[0]?.battle, t = b?.t ?? 0; if (t >= stop) return { t }; // still held
			if (b?.outcome) { over ||= ms; } else { while (left.length && left[0][0] <= t + 1) __press(code(left.shift(), window.__skills)); if (toggles && t >= next * 9 && next <= toggles) { __press('KeyF'); next++; } }
			const step = typeof dt === 'number' ? dt : (random = (random * 1103515245 + 12345) % 2147483648) % 290 + 3; __frame(step); ms += step;
			const s = window.__scene.stats(); for (const k in top) top[k] = Math.max(top[k], s[k]); if (s.flying.length >= flying.length) flying = s.flying;
			if (over && ms - over >= hang) return { t }; if (over && ms - over > 9000) break; if (n % 40 === 0 || over) await new Promise(r => setTimeout(r));
		}
		const { battle, events } = window.__runs[0]; await __hold(false); await new Promise(r => setTimeout(r, 30));
		return { log: battle.log, events, outcome: battle.outcome, top, flying, ms: over, tail: ms - over, rest: window.__scene.stats(), previews: window.__previews, after: __hh.getState(), news: __hh.events.find(e => e.type === 'encounterResolved'), sounds: __hh.audioLog.map(x => ({ id: x.id, steps: x.steps })) };
	}; })()`;
let browser, site;
async function open({ before, width = 360, height = 640, query = '', reduce = false, lang = 'en', touch = true } = {}) {
	const page = await browser.page({ width, height, before });
	if (reduce) await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
	await page.goto(`${site.origin}${GAME_URL}?lang=${lang}&debug=1&seed=5${query}`);
	// Not a check of the loading time (e2e/speed.mjs is): on a busy machine a page may take longer. Every slow one is reported.
	const from = Date.now(), ready = await page.until('window.__hh && __hh.ready.then(() => true)', 45000), ms = Date.now() - from; if (ms > 5000) console.log(`     slow machine: a page took ${(ms / 1000).toFixed(1)} s to be ready`);
	if (!ready) { const why = page.problems.join('; '); await page.close(); throw new Error(`not ready after 45 s: ${why}`); }
	if (touch) await page.key('Shift');
	page.on = id => page.eval(`!!document.querySelector('[data-screen="${id}"]')`);
	page.wait = (id, ms = 5000) => page.until(`!!document.querySelector('[data-screen="${id}"], [data-overlay="${id}"]')`, ms);
	page.put = async (s, screen = 'screen_battle') => { if (await page.on(screen)) { await page.eval('void __hh.goTo("screen_title")'); if (!await page.until(`document.querySelectorAll('[data-screen="${screen}"]').length === 0 && !!document.querySelector('[data-screen="screen_title"]')`, 8000)) throw new Error('the old screen does not leave'); await sleep(80); } await page.eval(`void __hh.setState(${JSON.stringify(s)}); __hh.events.length = 0; __hh.audioLog.length = 0; window.__skills = ${JSON.stringify(skillsOf(s))}`); if (!await page.wait(screen)) throw new Error(`${screen} did not open`); };
	page.shot = async name => { if (!shots) return; mkdirSync(shots, { recursive: true }); const { data } = await page.cdp('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(shots, `${name}.png`), Buffer.from(data, 'base64')); };
	page.fight = (c, how) => page.eval(`__fight(${JSON.stringify(c.first)}, ${JSON.stringify(c.inputs)}, ${JSON.stringify(how ?? {})})`);
	return page;
}
async function test(name, options, run) { const out = [], expect = (ok, why) => { if (!ok) out.push(why); }; let page = null; try { page = await open(options); await run(page, expect); } catch (e) { out.push(String(e.stack ?? e).split('\n').slice(0, 3).join(' ')); } if (page) { out.push(...page.problems); await page.close(); } check(name.startsWith('G4-04') ? 'G4-04' : name.startsWith('double') ? 'slip' : /^(G4-m\d|S9-m\d) /.test(name) ? name.slice(0, 5) : 'S9-1', name.replace(/^(G4-04|G4-m\d|S9-m\d) /, ''), out); }

// ---------- what a battle must sound like, from its events ----------
const cannon = (gain, rate, more = {}) => ['sfx_cannon', [{ rate, gain, ...more }]];
function score(c, soft) {
	const out = [['sfx_tap', [{ rate: { stance_close: 1.2, stance_range: 1, stance_withdraw: 0.8 }[c.first], gain: 1.2 }]]], isBoss = c.state.voyage.encounter.isBoss, low = steps => steps.map(s => ({ ...s, gain: (s.gain ?? 1) * soft }));
	if (isBoss) out.push(['sfx_cast_off', [0, 260].map(at => ({ at, rate: 0.75, only: ['bell1', 'bell2'] }))]); // COMBAT_PRESENTATION section 9, AUDIO_DIRECTION section 3
	for (const [, list] of c.events) for (const e of list) {
		if (e.type === 'stance') out.push(['sfx_tap', [{ rate: { stance_close: 1.2, stance_range: 1, stance_withdraw: 0.8 }[e.id], gain: 1.2 }]]);
		if (e.type === 'skill') out.push(['sfx_skill', [{ skill_volley: { rate: 0.75 }, skill_quick_patch: { rate: 1 }, skill_smoke_veil: { rate: 0.6, dur: 1.5, only: ['air'] }, skill_golden_shot: { rate: 1.335, gain: 1.2 }, skill_borrow_wind: { rate: 0.85, dur: 1.4, only: ['air', 'rise'] } }[e.id]]]);
		if (e.type === 'mode' && e.mode === 'charging') out.push(['sfx_cast_off', [{ rate: 0.75, gain: 0.7, only: ['bell1', 'bell2'] }]]);
		if (e.type === 'rage' || e.type === 'phase2') out.push(['sfx_skill', [{ rate: 0.55, gain: 0.8, only: ['air'] }]]);
		if (e.type === 'jettison') out.push(['sfx_dock', [{ rate: 0.9, only: ['splash'] }, { at: 110, rate: 0.75, only: ['bump', 'splash'] }]]);
		if (e.type === 'shot') {
			const mine = e.from === 'player', [id, steps] = e.skill === 'skill_volley' ? ['sfx_cannon', [{ rate: 1.05, gain: 0.6 }, { at: 120, rate: 1, gain: 0.6 }, { at: 240, rate: 0.95, gain: 0.75 }]] : e.skill === 'skill_golden_shot' ? cannon(1, 0.9) : mine ? cannon(0.7, 1.05) : e.heavy ? cannon(0.85, 0.65) : cannon(0.55, isBoss ? 0.75 : 0.85);
			out.push([id, low(steps)], e.hit ? ['sfx_hit', low([mine ? { rate: 1.25, gain: 0.7 } : { rate: 0.85, gain: 1 }])] : ['sfx_dock', [{ rate: 1.4, gain: 0.35, dur: 0.5, only: ['splash'] }]]);
		}
		if (e.type === 'end') out.push(...{ win: [['sfx_win', [{ gain: 0.9 }]]], rout: [['sfx_win', [{ gain: 0.6, only: ['drum1', 'drum2', 'low'] }]], ['sfx_sell', [{ only: ['coin', 'ring'] }, { at: 75, rate: 1.189, only: ['coin', 'ring'] }]]], escape: [['sfx_cast_off', [{ rate: 1.12, only: ['sail'] }]]], timeout: [['sfx_cast_off', [{ rate: 1.12, gain: 0.7, only: ['sail'] }]]], lose: [['sfx_lose', [{ gain: 0.75 }]]] }[e.outcome]);
	}
	return out;
}
const note = ([id, steps]) => `${id} ${text(steps.map(s => ({ at: s.at ?? 0, rate: +(s.rate ?? 1).toFixed(3), gain: +(s.gain ?? 1).toFixed(3), dur: s.dur ?? 1, only: s.only ? [...s.only].sort() : null })))}`;

const PARTS = {};
const MODES = { 'normal, 32 ms': [{}, {}], 'speed 2x': [{}, { fast: 1 }], 'reduced motion': [{ reduce: true }, {}], 'no effects': [{ query: '&fx=0' }, {}], 'speed switched 10 times': [{}, { toggles: 10 }], 'uneven frames': [{}, { dt: 'uneven' }], 'uneven frames 2x': [{}, { dt: 'uneven', fast: 1 }] };
PARTS.same = async () => {
	const time = {};
	const modes = Object.entries(MODES); for (let k = 0; k < modes.length; k += 2) await Promise.all(modes.slice(k, k + 2).map(([mode, [options, how]]) => test(`${CASES.length} battles, ${mode}: same events, log and end as without a picture`, { before: PUMP, ...options }, async (page, expect) => {
		if (how.fast) { await page.put(CASES[0].state); await sleep(400); await page.eval("__press('KeyF')"); }
		for (const c of CASES) {
			await page.put(c.state); const r = await page.fight(c, how), at = `${c.name}: `; let want = c;
			if (how.dt) { want = without(c.state, c.first, r.log.slice(1)); const m = M.battle(battleConfig(c.state), c.first, t => r.log.slice(1).filter(l => l[0] === t).map(([, kind, id]) => ({ kind, id }))); expect(m.outcome === r.outcome && m.t === r.events.at(-1)[0], `${at}the independent model ends ${m.outcome} at ${m.t}, the game ${r.outcome} at ${r.events.at(-1)[0]}`); }
			expect(same(r.log, want.log), `${at}another log: ${text(r.log).slice(0, 200)}`); expect(same(r.events, want.events), `${at}another list of events`); expect(r.outcome === want.outcome && same(r.after, want.after) && same(r.news, want.end), `${at}another end`);
			expect(r.previews.length === 1 && r.previews[0] === 'clean', `${at}the preview of the end: ${r.previews}`);
			expect(r.top.bits <= 80 && r.top.balls <= 6 && r.top.numbers <= 4, `${at}too much on screen: ${text(r.top)}`); expect(!r.rest.bits && !r.rest.balls && !r.rest.trauma && !r.rest.busy, `${at}something goes on after the battle: ${text(r.rest)}`);
			(time[mode] ??= []).push([c.name, r.ms, r.tail, r.outcome]);
			if (how.dt || how.toggles) continue;
			const got = r.sounds.filter(x => !(x.steps[0]?.rate === 1 && x.id === 'sfx_none')).map(x => note([x.id, x.steps])), late = []; let lands = 3;
			for (const n of score(c, how.fast ? 0.8 : 1).map(note)) { const i = got.indexOf(n); if (i < 0) late.push(n); else got.splice(i, 1); }
			if (how.fast) for (const n of score(c, 1).map(note)) { const [id, body] = [n.slice(0, n.indexOf(' ')), n.slice(n.indexOf(' ') + 1)], quiet = note([id, JSON.parse(body).map(x => ({ ...x, gain: x.gain * 0.8 }))]), i = late.indexOf(quiet), j = got.indexOf(n); if (i >= 0 && j >= 0 && lands-- > 0) { late.splice(i, 1); got.splice(j, 1); } } // shots that land after the end: the scene is back at 1x
			const soft = note(['sfx_hit', [{ rate: 1.25, gain: 0.5 * (how.fast ? 0.8 : 1) }]]), extra = got.filter(n => n !== soft && !n.startsWith('sfx_sell')); // the two first balls of a volley
			expect(!late.length && !extra.length, `${at}sounds missing ${late.slice(0, 3)}; not expected ${extra.slice(0, 3)}`);
		}
	})));
	const at1 = time['normal, 32 ms'] ?? [], at2 = time['speed 2x'] ?? []; check('S9-1', '2x takes half the time and the ending scene does not run faster', at1.flatMap(([name, ms, tail], i) => (Math.abs(ms / at2[i][1] - 2) > 0.05 || Math.abs(tail - at2[i][2]) > 330 ? [`${name}: ${ms} ms and ${at2[i][1]} ms, ending ${tail} and ${at2[i][2]} ms`] : [])));
	const least = { win: 1200, rout: 1200, escape: 850, timeout: 1100, lose: 1600 }; check('S9-1', 'length of the ending scenes', at1.flatMap(([name, , tail, outcome]) => { const ms = name.startsWith('boss beaten') ? 2200 : least[outcome]; return tail < ms - 40 || tail > ms + 700 ? [`${name}: ${tail} ms, expected ${ms} to ${ms + 650}`] : []; }));
};
PARTS.result = async () => {
	for (const reload of [false, true]) await test(`result screen after every ending${reload ? ', after a reload' : ''}: what was won, lost and dropped`, { before: PUMP }, async (page, expect) => {
		for (const c of CASES) {
			const at = `${c.name}: `, { end: e, after } = c; if (reload) await page.put(after, 'screen_result'); else { await page.put(c.state); await page.fight(c); } if (!await page.wait('screen_result')) { expect(false, `${at}no result screen`); continue; } await sleep(reload ? 200 : 750);
			const { title, sections, all } = await page.eval(`(() => { const q = document.querySelector('[data-screen="screen_result"]'); return { title: q.querySelector('h1').textContent, all: q.innerText.replace(/\\s+/g, ' '), sections: Object.fromEntries([...q.querySelectorAll('section')].map(s => [s.querySelector('h2').textContent, [...s.querySelectorAll('.res-row')].map(r => r.innerText.replace(/\\s+/g, ' ').trim())])) }; })()`);
			const won = ['win', 'rout'].includes(e.outcome), towed = e.outcome === 'lose', line = sign => list => list.map(i => `${NAME[i.goodId]} ${sign}${i.qty}`), plus = line('+'), minus = line('−'), money = e.coinDelta ? [`${NAME.tide_coin} ${e.coinDelta > 0 ? '+' : '−'}${Math.abs(e.coinDelta)}`] : [];
			expect(title === (won ? COPY['result.won'] : towed ? NAME.towed_home : COPY['encounter.passed']), `${at}title "${title}"`);
			const thrown = new Map(c.dropped.map(d => [d.goodId, d.qty])), taken = towed && !e.isBoss ? e.cargoLost.map(i => ({ ...i, qty: i.qty - (thrown.get(i.goodId) ?? 0) })).filter(i => i.qty) : [];
			const want = reload ? {} : Object.fromEntries([['Gained', [...(e.coinDelta > 0 ? money : []), ...plus(e.loot)]], ['Lost', [...(e.coinDelta < 0 ? money : []), ...minus(taken)]], ['Jettison', minus(c.dropped)]].filter(([, l]) => l.length));
			expect(same(Object.fromEntries(Object.entries(sections).map(([k, l]) => [k, [...l].sort()])), Object.fromEntries(Object.entries(want).map(([k, l]) => [k, [...l].sort()]))), `${at}${text(sections)}, expected ${text(want)}`);
			expect(all.includes(`Hold full, ${e.leftBehind} left behind`) === (!reload && e.leftBehind > 0), `${at}left behind ${e.leftBehind}: ${all}`);
			expect(all.includes(COPY['result.towed_note']) === towed, `${at}towed note`); expect(all.includes('Turn back to Salt Dune') === e.turnedBack, `${at}the way back`); expect(all.includes(`${after.hull}/${M.shipStats(after).hull}`), `${at}hull`);
			if (!reload) await page.shot(`result-${c.name.replace(/\W+/g, '-')}`);
			await sleep(300); await page.click(`document.querySelector('[data-action="continue"]')`); expect((await page.eval('__hh.getState()')).voyage?.leg !== 'result', `${at}Continue does nothing`);
			await page.until('__hh.getState().voyage === null', 200); for (let i = 0; i < 60 && await page.eval('!!document.querySelector(\'[data-overlay="overlay_dialogue"]\')'); i++) { await page.key('Enter'); await sleep(120); }
		}
	});
	await test('crates of the last scene are the goods really won or lost', { before: PUMP }, async (page, expect) => {
		for (const c of CASES) { await page.put(c.state); const { flying } = await page.fight(c), e = c.end, thrown = new Map(c.dropped.map(d => [d.goodId, d.qty])), count = Object.groupBy(flying, x => x);
			const real = c.state.voyage.encounter.isBoss ? [] : e.outcome === 'win' ? e.loot : e.outcome === 'lose' ? e.cargoLost.map(i => ({ ...i, qty: i.qty - (thrown.get(i.goodId) ?? 0) })).filter(i => i.qty) : c.dropped, ids = real.map(i => i.goodId);
			if (['win', 'lose'].includes(e.outcome)) expect(ids.length || e.leftBehind ? flying.length > 0 : !flying.length, `${c.name}: ${flying} fly, really ${text(real)}, left behind ${e.leftBehind}`);
			expect(flying.every(f => ids.includes(f) || (f === 'ico_hold' && e.leftBehind)), `${c.name}: ${flying} fly, really ${text(real)}`); if (e.outcome === 'win') for (const [id, l] of Object.entries(count)) if (id !== 'ico_hold') expect(l.length <= (real.find(i => i.goodId === id)?.qty ?? 0) + Math.min(2, e.leftBehind), `${c.name}: ${l.length} crates of ${id}, won ${text(real)}`); }
	});
};
const battleAct = id => `document.querySelector('[data-screen="screen_battle"] [data-action="${id}"]')`, stanceAt = i => `document.querySelectorAll('[data-screen="screen_battle"] .choice')[${i}]`, seenT = '(window.__runs?.[0]?.battle.t ?? 0)';
PARTS.play = async () => {
	await Promise.all([false, true].map(keys => test(`a whole battle in real time by ${keys ? 'keys' : 'mouse'}: stances, skills, jettison, speed, result, onward`, {}, async (page, expect) => {
		const c = CASES[0], s = structuredClone(c.state); s.flags.seenHeavyHint = false; await page.put(s); await sleep(500);
		const press = async (code, element) => { if (keys) await page.key(code); else if (!await page.click(element)) expect(false, `no button for ${code}`); }, stance = () => page.eval('__runs[0].battle.stance');
		expect(await page.eval(`document.activeElement === ${stanceAt(1)}`), 'the first focus is not Hold Range'); expect((await page.eval(`document.querySelector('.bt-note').innerText`)).includes(COPY['battle.start']), 'no call to start'); await press('Digit4', battleAct('skill_volley')); await sleep(300); expect(await page.eval(seenT) === 0, 'time runs before the first stance');
		await press('Digit2', stanceAt(1)); await sleep(400); const t1 = await page.eval(seenT); expect(t1 >= 2 && t1 <= 8, `0.4 s after the start t is ${t1}`);
		await press('Digit3', stanceAt(2)); await sleep(150); expect(await stance() === 'stance_withdraw', 'Withdraw'); await press('Digit1', stanceAt(0)); await sleep(250); expect(await stance() === 'stance_withdraw', 'the lock of a new stance does not hold');
		expect(await page.eval(`${stanceAt(0)}.getAttribute('aria-disabled') === 'true' && getComputedStyle(document.querySelector('.is-locked')).display !== 'none'`), 'locked stances are not greyed'); expect(!await page.eval(`document.body.innerText.includes(${JSON.stringify(COPY['common.action_failed'])})`), 'a locked stance says "failed"');
		await press('KeyJ', battleAct('jettison')); await sleep(200); expect((await page.eval('__runs[0].battle.jettisoned')) && (await page.eval(`${battleAct('jettison')}.innerText`)).includes(COPY['battle.used']), 'Jettison'); await press('KeyF', battleAct('speed')); expect(await page.eval(`${battleAct('speed')}.getAttribute('aria-pressed') === 'true'`), 'Speed up');
		expect(await page.until(`!!${battleAct('battle-hint')}`, 9000), 'no hint at the first heavy shot'); const t2 = await page.eval(seenT); await sleep(500); expect(await page.eval(seenT) === t2, 'the battle goes on behind the hint'); expect(await page.eval(`document.activeElement === ${battleAct('battle-hint')}`), 'the hint has no focus'); if (keys) await page.key('Enter'); else await page.click(battleAct('battle-hint')); await sleep(400); expect(await page.eval(seenT) > t2, 'the battle does not go on after the hint');
		for (let n = 0; n < 60 && await page.on('screen_battle'); n++) { for (const [i, id] of skillsOf(s).entries()) if (await page.on('screen_battle') && !await page.eval('!!__runs[0].battle.outcome')) await press(`Digit${i + 4}`, battleAct(id)).catch(() => {}); await sleep(500); }
		if (!await page.wait('screen_result')) { expect(false, 'no result'); return; } expect(await page.eval(`document.activeElement.tagName`) === 'H1', 'the result does not start at its title'); await sleep(350); if (keys) { await page.key('Tab'); await page.key('Enter'); } else await page.click('document.querySelector(\'[data-action="continue"]\')');
		expect(await page.until('__hh.getState().voyage === null || __hh.getState().voyage.leg !== "result"', 2000), 'Continue'); expect(await page.wait('screen_port', 12000), 'the ship never lands');
	})));
	await test('a settled boss in the browser: straight to the dialogue, no battle, no result', {}, async (page, expect) => {
		const s = structuredClone(CASES.at(-1).state); s.voyage.leg = 'encounter'; s.voyage.encounter.choiceId = null; s.flags.pactReady = true; for (const p of M.PORTS) s.trust[p] = 25; await page.put(s, 'screen_encounter'); await sleep(450); await page.key('Digit1'); expect(await page.wait('overlay_dialogue', 5000), 'no dialogue');
		const sounds = await page.eval('__hh.audioLog.map(x => x.id)'); for (const id of ['sfx_trust', 'sfx_win']) expect(sounds.includes(id), `no ${id}: ${sounds}`); const seen = await page.eval('__hh.events.filter(e => e.type === "screenChanged").map(e => e.screenId)'); expect(!seen.includes('screen_battle') && !seen.includes('screen_result'), `went through ${seen}`);
	});
};
PARTS.hidden = async () => {
	await test('tab hidden for 30 s: the battle stands still, settings open, no sound; it goes on after a count', {}, async (page, expect) => {
		const c = CASES[0]; await page.put(c.state); await sleep(400); await page.click(stanceAt(1)); await sleep(1500); const { windowId } = await page.cdp('Browser.getWindowForTarget'); await page.cdp('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
		if (!await page.until('document.hidden', 3000)) { expect(false, 'the tab could not be hidden'); return; } await sleep(300); const t = await page.eval(seenT), n = await page.eval('__hh.audioLog.length'); await sleep(30000); expect(await page.eval(seenT) === t, `t went from ${t} to ${await page.eval(seenT)}`);
		const during = await page.eval('__hh.audioLog.length'); expect(during === n, `${during - n} sounds while hidden`); await page.cdp('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }); expect(await page.until('!document.hidden', 3000), 'not visible again'); await sleep(600);
		expect(await page.eval(seenT) === t && await page.eval('!!document.querySelector(\'[data-overlay="overlay_settings"]\')'), 'settings are not open, or the battle runs on by itself'); await page.key('Escape'); await sleep(300); expect(await page.eval(seenT) === t && /^[123]$/.test((await page.eval('document.querySelector(".bt-note").innerText')).trim()), 'no count before it goes on'); await sleep(1100); const now = await page.eval(seenT); expect(now > t && now - t < 14, `after the count t went from ${t} to ${now}`);
		await page.eval('window.__two = 0'); expect((await page.eval('__runs[0].battle.log')).length === 1, 'something was logged');
	});
};
PARTS.double = async () => {
	const c = CASES[0], lose = CASES.find(x => x.name === 'defeat after a jettison');
	/** Two presses at one spot, 115 or 200 ms apart, against one press. what() reads the page 450 ms after the first press. */
	const twice = (name, frame, prepare, target, what, extra = {}) => test(`double click on ${name}, ${frame.join('x')}`, { width: frame[0], height: frame[1], before: "window.__taps = []; addEventListener('pointerdown', e => __taps.push(e.timeStamp), true)", ...extra }, async (page, expect) => {
		const go = async gap => { for (let n = 0; n < 12; n++) { await prepare(page); const [x, y] = await page.eval(`(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${target})`); await page.eval('__taps.length = 0'); const tap = clickCount => Promise.all(['mousePressed', 'mouseReleased'].map(type => page.cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount }))), first = tap(1); if (gap) { await sleep(gap); await tap(2); } await first; await sleep(450 - gap); const real = gap ? await page.eval('Math.round(__taps[1] - __taps[0])') : 0; if (!gap || (real > 105 && real < 250)) return [await page.eval(what), real]; } throw new Error('the double click could not be timed'); };
		const [once] = await go(0); for (const gap of [115, 200]) { const [two, real] = await go(gap); expect(two === once, `${real} ms apart: ${two}; one click: ${once}`); }
	});
	const fresh = s => async page => { await page.put(s); await page.eval('window.__runs = []'); await sleep(500); }, running = s => async page => { await fresh(s)(page); await page.click(stanceAt(1)); await sleep(5200); }, log = 'JSON.stringify([document.querySelector("[data-screen]").dataset.screen, (window.__runs?.[0]?.battle.log ?? []).map(l => l.slice(1)), document.querySelector(\'[data-action="speed"]\')?.getAttribute("aria-pressed")])', short = structuredClone(c.state), enc = structuredClone(c.state); short.voyage.encounter.hullMul = 0.1; enc.voyage.leg = 'encounter'; enc.voyage.encounter.choiceId = null;
	for (const code of ['Digit1', 'Digit2', 'Digit3']) await test(`double press of ${code} on the encounter`, { before: "window.__taps = []; addEventListener('keydown', e => __taps.push(e.timeStamp), true)" }, async (page, expect) => {
		const go = async gap => { for (let n = 0; n < 12; n++) { await page.eval('window.__runs = []'); await page.until('!document.querySelector(\'[data-screen="screen_encounter"], [data-screen="screen_voyage"]\')', 12000); await sleep(1500); /* let the last choice play out: a debug goTo in the middle of its scene, which no player can do, leaves the router waiting and the next press unheard */ await page.put(enc, 'screen_encounter'); await sleep(600); await page.eval('__taps.length = 0'); const vk = code.charCodeAt(5), tap = () => Promise.all(['keyDown', 'keyUp'].map(type => page.cdp('Input.dispatchKeyEvent', { type, code, key: code[5], text: type === 'keyDown' ? code[5] : undefined, windowsVirtualKeyCode: vk }))), first = tap(); if (gap) { await sleep(gap); await tap(); } await first; await sleep(500 - gap); const real = gap ? await page.eval('Math.round(__taps[1] - __taps[0])') : 0; if (!gap || Math.abs(real - gap) < 45) return [await page.eval(`JSON.stringify([(window.__runs?.[0]?.battle.log ?? []).map(l => l.slice(1)), window.__runs?.length ?? 0, __hh.getState().coins, __hh.getState().voyage?.encounter?.choiceId ?? null, __hh.events.filter(e => !/^(screen|overlay)Changed$/.test(e.type)).map(e => e.type)])`), real]; } throw new Error('the double press could not be timed'); };
		const [once] = await go(0); for (const gap of [70, 120, 200, 240]) { const [two, real] = await go(gap); expect(two === once, `${real} ms apart: ${two}; one press: ${once}`); }
	});
	for (const f of FRAMES) await Promise.all([
		twice('Fight, into the battle', f, async page => { await page.eval('window.__runs = []'); await page.put(enc, 'screen_encounter'); await sleep(500); }, 'document.querySelector(\'[data-action="enc_fight"]\')', log), twice('the first stance', f, fresh(c.state), stanceAt(2), log), twice('a stance', f, running(c.state), stanceAt(2), log), twice('a skill', f, running(c.state), battleAct('skill_volley'), log),
		twice('Continue after a defeat', f, async page => { await page.put(lose.after, 'screen_result'); await sleep(500); }, 'document.querySelector(\'[data-action="continue"]\')', 'JSON.stringify([__hh.getState().voyage?.leg, __hh.getState().coins, __hh.events.filter(e => !/^(screen|overlay)Changed$/.test(e.type)).map(e => e.type), [...document.querySelectorAll("[data-overlay]")].map(e => e.dataset.overlay)])'),
		twice('a skill while the last scene plays, into the result', f, async page => { await fresh(short)(page); await page.click(stanceAt(0)); if (!await page.until('__runs[0].battle.outcome', 9000)) throw new Error('the battle does not end'); await sleep(700); }, battleAct('skill_volley'), 'JSON.stringify([document.querySelector("[data-screen]").dataset.screen, __hh.getState().voyage?.leg])'),
		twice('Continue after a win', f, async page => { await page.put(c.after, 'screen_result'); await sleep(500); }, 'document.querySelector(\'[data-action="continue"]\')', 'JSON.stringify([__hh.getState().coins, [...document.querySelectorAll("[data-overlay]")].map(e => e.dataset.overlay)])'),
	]);
};
/** Runs in the page. */
const measure = (root, long) => { const out = [], area = document.querySelector(root), box = e => e.getBoundingClientRect(), what = e => `${e.dataset.action ?? e.className} "${e.innerText.replace(/\s+/g, ' ').slice(0, 26)}"`; if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways'); const buttons = [...area.querySelectorAll('button')].filter(e => e.getClientRects().length);
	for (const e of buttons) { const r = box(e); if (r.width < 43.9 || r.height < 43.9) out.push(`${what(e)} is ${Math.round(r.width)}x${Math.round(r.height)}`); if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || (!long && r.bottom > innerHeight + 0.5)) out.push(`${what(e)} leaves the window: ${Math.round(r.left)}..${Math.round(r.right)}, ${Math.round(r.top)}..${Math.round(r.bottom)}`); if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3) out.push(`${what(e)} cuts its text`); }
	buttons.forEach((a, i) => buttons.slice(i + 1).forEach(b => { const p = box(a), q = box(b); if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.push(`${what(a)} covers ${what(b)}`); }));
	for (const e of area.querySelectorAll('h1, h2, p, b, span, strong')) { const r = box(e), css = getComputedStyle(e); if (!e.textContent.trim() || e.children.length || r.width < 2 || css.clipPath !== 'none' || e.closest('.sr')) continue; if (parseFloat(css.fontSize) < 12.9) out.push(`"${e.textContent.slice(0, 24)}" in ${css.fontSize}`); if (e.scrollWidth > e.clientWidth + 1 && css.overflowX !== 'visible') out.push(`cut: "${e.textContent.slice(0, 30)}"`); }
	const canvas = area.querySelector('canvas'); if (canvas && box(canvas).height < 100) out.push(`picture ${Math.round(box(canvas).height)} high`); const hulls = [...area.querySelectorAll('.bt-side')].map(box), toast = [...document.querySelectorAll('.toast, [data-toast]')].map(box); for (const h of hulls) for (const t of toast) if (h.left < t.right && t.left < h.right && h.top < t.bottom && t.top < h.bottom) out.push('a notice covers a hull bar'); return [...new Set(out)]; };
/** Pictures for the eye: the lock of a stance, rage, the second phase, every ending at five moments. */
PARTS.stills = async () => {
	const more = (page, ms) => page.eval(`(() => { for (let i = 0; i < ${ms}; i += 25) __frame(25); })()`), when = (c, type) => c.events.find(([, l]) => l.some(e => e.type === type))?.[0], pick = name => CASES.find(c => c.name === name);
	await test('stills', { before: PUMP }, async page => {
		for (const [name, c, stop] of [['lock', pick('defeat after a jettison'), pick('defeat after a jettison').log[1][0] + 5], ['rage', pick('rage, all three stances'), when(pick('rage, all three stances'), 'rage')], ['phase2', pick('boss beaten, second phase'), when(pick('boss beaten, second phase'), 'phase2')]]) { await page.put(c.state); await page.fight(c, { stop }); for (const ms of [100, 300, 500]) { await more(page, ms === 100 ? 100 : 200); await page.shot(`still-${name}-${ms}`); } await page.eval('__hold(false)'); }
		for (const c of CASES) { await page.put(c.state); await page.fight(c, { hang: 0 }); let at = 0; for (const ms of [350, 650, 900, 1200, 1500]) { await more(page, ms - at); at = ms; if (await page.on('screen_battle')) await page.shot(`still-end-${c.name.replace(/\W+/g, '-')}-${ms}`); } await page.eval('__hold(false)'); await page.wait('screen_result'); }
	});
};
/** Nothing in battle or result may move a control the player did not touch. The whole battle runs in real frames after one press; every button is sampled, also in the ending and 5 s into the result. */
PARTS.moves = async () => {
	const spy = root => { const seen = window.__seen = {}, moved = window.__moved = []; window.__spy = setInterval(() => { const box = document.querySelector(`[data-screen="${root}"]`); if (!box || document.getAnimations().some(a => a.playState === 'running' && a.effect.target?.contains?.(box))) return; box.querySelectorAll('button, [role=radio], .choice').forEach((el, i) => { const r = el.getBoundingClientRect(), now = [r.x, r.y, r.width, r.height].map(Math.round), was = seen[i]; if (was && was.some((v, k) => Math.abs(v - now[k]) > 2) && !moved.some(m => m.startsWith(`${i} `))) moved.push(`${i} "${el.innerText.replace(/\s+/g, ' ').slice(0, 24)}" ${was} -> ${now}`); seen[i] ??= now; }); }, 50); };
	for (const [width, height] of FRAMES) await Promise.all(['en', 'vi'].map(lang => test(`controls stay where they are, ${width}x${height} ${lang}`, { width, height, lang }, async (page, expect) => {
		const c = CASES.find(x => x.name === 'defeat after a jettison'), s = structuredClone(c.state); s.flags.seenHeavyHint = true; await page.put(s); await sleep(900); await page.click(stanceAt(2)); await sleep(700);
		await page.eval(`(${spy})('screen_battle')`); await sleep(2500); expect(Object.keys(await page.eval('__seen')).length >= 8, 'the buttons were not seen');
		if (!await page.wait('screen_result', 60000)) { expect(false, 'no result'); return; } for (const m of await page.eval('clearInterval(__spy), __moved')) expect(false, `battle: ${m}`);
		await sleep(700); await page.eval(`(${spy})('screen_result')`); await sleep(5000); expect(Object.keys(await page.eval('__seen')).length >= 1, 'Continue was not seen'); for (const m of await page.eval('clearInterval(__spy), __moved')) expect(false, `result: ${m}`);
	})));
};
/** The opening (COMBAT_PRESENTATION section 9): name over the enemy for 900 ms, the flagship comes in within 700 ms; a press ends it; the clock starts at once. */
PARTS.opening = async () => {
	const boss = CASES.at(-1), plain = CASES[0];
	for (const enemyId of ['reef_raider', 'black_wave_cutter', 'copper_star_enforcer', 'black_wave_flagship']) for (const reduce of [false, true]) await test(`opening of ${enemyId}${reduce ? ', reduced motion' : ''}`, { before: PUMP, reduce, lang: reduce ? 'vi' : 'en' }, async (page, expect) => {
		const c = enemyId === 'black_wave_flagship' ? boss : plain, s = structuredClone(c.state); s.voyage.encounter.enemyId = enemyId;
		const look = () => page.eval('(s => ({ t: __runs[0]?.battle.t ?? 0, numbers: s.numbers }))(__scene.stats())'), step = ms => page.eval(`(() => { for (let i = 0; i < ${ms}; i += 25) __frame(25); })()`);
		for (const [width, height] of [[360, 640], [318, 478], [740, 312]]) {
			await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await page.put(s); await sleep(500);
			const at = `${width}x${height}: `; await page.fight({ first: 'stance_range', inputs: [] }, { stop: 1 }); const a = await look(); expect(a.numbers === 1, `${at}no name at the start (${a.numbers})`); await page.shot(`opening-${enemyId}-${reduce ? 'still' : 'normal'}-${width}-100`);
			await step(300); await page.shot(`opening-${enemyId}-${reduce ? 'still' : 'normal'}-${width}-400`); const b = await look(); expect(b.t >= 4 && b.t <= 5, `${at}after 0.4 s the clock is at ${b.t}`); await step(350); await page.shot(`opening-${enemyId}-${reduce ? 'still' : 'normal'}-${width}-750`);
			await page.eval('__hold(false)');
		}
		for (const how of ['key', 'mouse']) { await page.put(s); await sleep(500); await page.fight({ first: 'stance_range', inputs: [] }, { stop: 1 }); expect((await look()).numbers === 1, `${how}: no name`); if (how === 'key') await page.key('Digit4'); else await page.click('document.querySelector(".bt-scene canvas")'); expect((await look()).numbers === 0, `a press by ${how} does not end the opening`); await page.eval('__hold(false)'); }
		const alarm = await page.eval('__hh.audioLog.map(x => x.id)'); if (enemyId === 'black_wave_flagship') expect(alarm.length >= 2, `no bell: ${alarm}`);
	});
};
/** The strip of a new trust tier lies over the port. A press or a double press on it closes it and reaches nothing below. */
PARTS.strip = async () => {
	const s = M.makeState({ quest: null, seed: 5, portId: 'lotus_float', trust: { lotus_float: 25 } });
	for (const [width, height] of FRAMES) await test(`a press on the trust strip, ${width}x${height}`, { width, height }, async (page, expect) => {
		for (const gap of [0, 120, 220]) {
			await page.put(s, 'screen_port'); await sleep(600); const top = await page.eval('Math.round(document.querySelector("[data-screen] button").getBoundingClientRect().top)');
			await page.eval(`void import('${GAME_URL.replace('index.html', '')}fx/fx.js').then(m => m.fx.celebrate('trustChanged', { type: 'trustChanged', portId: 'lotus_float', before: 10, after: 25, tierBefore: 'trust_stranger', tierAfter: 'trust_regular', cause: 'contract' }))`); await sleep(1300);
			const spots = await page.eval(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [0.1, 0.5, 0.9].map(k => [r.x + r.width * k, r.y + r.height / 2]); })(document.querySelector('.banner'))`); if (!spots) { expect(false, 'no strip'); return; }
			expect(await page.eval('Math.round(document.querySelector("[data-screen] button").getBoundingClientRect().top)') === top, 'the strip moves the screen');
			await page.eval('__hh.events.length = 0; window.__clicks = []; if (!window.__c) { window.__c = 1; document.addEventListener("click", e => __clicks.push(e.target.closest("[data-action]")?.dataset.action ?? e.target.className), false); }');
			const [x, y] = spots[gap ? 1 : 2], tap = () => Promise.all(['mousePressed', 'mouseReleased'].map(type => page.cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }))); const one = tap(); if (gap) { await sleep(gap); await tap(); } await one; await sleep(450);
			expect(!await page.eval('!!document.querySelector(".banner")'), `gap ${gap}: the strip stays`); expect(await page.on('screen_port') && !(await page.eval('[...document.querySelectorAll("[data-overlay]")].length')), `gap ${gap}: something opened`); const news = await page.eval('__hh.events.map(e => e.type)'); expect(!news.length, `gap ${gap}: events ${news}`);
		}
	});
};
/** G4-04: every bad or half ending up to the port, with sealed goods in the hold. Expected values: features/sea-encounters sections 5 to 7 and the tables of COMBAT_TABLES, worked out here. */
PARTS.ends = async () => {
	const seal = s => { const at = structuredClone(s), home = M.makeState({ ...at, quest: undefined }); for (let i = 0; i < 400; i++) { const offer = M.board({ ...at, seed: at.seed + i, voyage: null, contracts: [], takenOffers: { ...at.takenOffers, ids: [] } }).find(o => o.sealed); if (offer && offer.slots + M.used({ ...at, contracts: [] }) <= M.shipStats(at).hold) { at.contracts = [{ ...offer, dueDay: 400 }]; return at; } } throw new Error(`no sealed offer from ${home.portId}`); };
	const kept = i => seal(battleState('copper_star_enforcer', { ...reed(i), cargo: { fish_sauce: stack(2), pearls: stack(5) } })) /* a quarter of 5 is 2, a fifth is 1 */, slow = (i, to = {}) => { const s = battleState('copper_star_enforcer', full(i, 9), 'lotus_float'); return seal({ ...s, ...to }); };
	const list = [
		find('defeat', kept, r => r.outcome === 'lose' && !dropped(r)), find('defeat after a jettison', i => seal(battleState('copper_star_enforcer', { ...reed(i), cargo: { sea_salt: stack(5), pearls: stack(4) } })), r => r.outcome === 'lose' && dropped(r), drops), find('Withdraw to the end', i => seal(battleState('black_wave_cutter', reed(i))), r => r.outcome === 'escape'),
		find('time runs out', slow, r => r.outcome === 'timeout', weave), find('the enemy flees', i => seal(battleState('reef_raider', reed(i))), r => r.outcome === 'rout'),
		find('boss: defeat', i => seal(boss(i)), r => r.outcome === 'lose'), find('boss: Withdraw to the end', i => seal(boss(i)), r => r.outcome === 'escape'), find('boss: time runs out', i => seal(battleState('black_wave_flagship', { ...boss(i), voyage: null, shipId: 'whale_barge', upgrades: { upg_hull: 3, upg_sail: 0, upg_hold: 1, upg_cannon: 0 }, quest: 'q_ch2_03', hull: undefined, cargo: { sea_salt: stack(20) } }, 'agar_bay')), r => r.outcome === 'timeout'), { name: 'boss: turn back', press: 'enc_evade', state: seal(boss(3)) }, { name: 'boss: settle by trade', press: 'enc_settle', state: seal(boss(3)) },
	];
	for (const how of ['at a phone', 'on a desktop']) await test(`G4-04 every ending up to the port, sealed goods aboard, ${how}`, { before: PUMP, ...(how === 'at a phone' ? {} : { width: 1280, height: 720 }) }, async (page, expect) => {
		for (const c of list) {
			const s = structuredClone(c.state), at = `${c.name}: `, big = s.voyage.encounter.isBoss, from = s.portId, to = s.voyage.toPortId; let gone = {}, rolls = 0;
			if (c.press) { s.voyage.leg = 'encounter'; s.voyage.encounter.choiceId = null; if (c.press === 'enc_settle') Object.assign(s.flags, { pactReady: true }); await page.put(s, 'screen_encounter'); await sleep(700); if (!await page.click(`document.querySelector('[data-action="${c.press}"]')`)) { expect(false, `${at}no button`); continue; } }
			else { await page.put(s); const r = await page.fight(c, {}); expect(r.outcome === c.outcome, `${at}ended ${r.outcome}`); for (const d of c.dropped) gone[d.goodId] = (gone[d.goodId] ?? 0) + d.qty; if (!await page.wait('screen_result')) { expect(false, `${at}no result`); continue; } expect(same((await page.eval('__hh.getState()')).contracts, s.contracts), `${at}sealed goods changed at the result`); await sleep(500); await page.click('document.querySelector(\'[data-action="continue"]\')'); }
			for (let n = 0; n < 40 && !await page.on('screen_port'); n++) { if (await page.eval('!!document.querySelector(\'[data-overlay="overlay_dialogue"]\')')) await page.key('Enter'); await sleep(250); }
			if (!await page.on('screen_port')) { expect(false, `${at}no port`); continue; } const p = await page.eval('__hh.getState()'), lose = c.outcome === 'lose', T = M.T[M.stageOf(s)], home = lose || (big && c.press !== 'enc_settle');
			expect(p.portId === (home ? from : to), `${at}landed at ${p.portId}, expected ${home ? from : to}`); expect(p.day === s.day + s.voyage.days, `${at}day ${p.day}, expected ${s.day + s.voyage.days}`);
			const cargo = Object.fromEntries(Object.entries(s.cargo).map(([g, { qty }]) => { const left = qty - (gone[g] ?? 0); return [g, left - (lose && !big ? Math.ceil(0.25 * left) : 0)]; }).filter(([, n]) => n > 0)), have = Object.fromEntries(Object.entries(p.cargo).map(([g, x]) => [g, x.qty])); expect(same(have, cargo), `${at}goods ${text(have)}, expected ${text(cargo)}`);
			const max = M.shipStats(s).hull, hull = lose ? Math.max(1, Math.round(0.3 * max)) : c.press ? s.hull : c.after.hull; expect(p.hull === hull && (c.press || lose || Math.round(c.events.at(-1)[1].at(-1).hull ?? hull) === hull), `${at}hull ${p.hull}, expected ${hull}`);
			const loot = M.stream(M.fnv(`${s.seed}|loot|${s.voyageIndex}`)), rate = Number(M.combat('| ID | `TOLL_RATE`').find(r => r[0] === s.voyage.encounter.enemyId)?.[3].replace(',', '.')), coins = s.coins - (lose && !big ? Math.min(Math.floor(0.1 * s.coins), Math.round(0.7 * T)) : 0) + (c.outcome === 'rout' ? Math.round(rate * T * (0.9 + 0.2 * loot()) / 2) : 0); rolls = p.coins - coins;
			const paid = p.contracts.some(k => k.contractId === s.contracts[0].contractId) ? 0 : (p.portId === s.contracts[0].toPortId ? s.contracts[0].reward : NaN); expect(rolls === 0 || rolls === paid, `${at}coins ${p.coins}, expected ${coins}`); expect(same(p.contracts, s.contracts) || paid > 0, `${at}sealed goods changed: ${text(p.contracts)}`);
			expect(same(p.trust, s.trust) || paid > 0 || c.press === 'enc_settle', `${at}trust changed`); expect(p.shipId === s.shipId && same(p.upgrades, s.upgrades), `${at}ship or upgrades changed`);
		}
	});
};
PARTS.layout = async () => {
	const c = CASES.find(x => x.name === 'defeat after a jettison'), b = CASES.at(-1), charging = c.events.find(([, l]) => l.some(e => e.type === 'mode'))[0];
	for (const [width, height] of FRAMES) await Promise.all(['en', 'vi', 'fr', 'th', 'ja', 'en&pseudo=1'].map(async lang => {
		try { const page = await open({ before: PUMP, width, height, lang }), long = lang.replace('&pseudo=1', '-long'), out = [], look = async (name, root = '[data-screen="screen_battle"]') => { out.push(...(await page.eval(`(${measure})('${root}', ${lang.includes('pseudo')})`)).map(x => `${name}: ${x}`)); await page.shot(`${name}-${width}x${height}-${long}`); };
		await page.put(c.state); await sleep(300); await look('ready'); await page.fight(c, { stop: 43 }); await page.eval('__frame(16)'); await sleep(150); await look('dropped'); await sleep(2600); await page.eval(`(async () => { for (let i = 0; i < 400 && __runs[0].battle.t < ${charging + 6}; i++) __frame(16); })()`); await look('charging');
		await page.eval('__hold(false)'); await page.put(b.state); await sleep(200); await page.fight(b, { stop: 24 }); await sleep(80); await look('boss'); await page.eval('__hold(false)'); await page.put(c.after, 'screen_result'); await sleep(500); await page.until('document.getAnimations().every(a => a.playState !== "running" || a.effect.getTiming().iterations === Infinity)', 5000); await look('result', '[data-screen="screen_result"]'); check('S9-C4', `layout ${width}x${height} ${long}`, [...new Set(out), ...page.problems]); await page.close(); } catch (e) { check('S9-C4', `layout ${width}x${height} ${lang}`, [String(e.stack ?? e).split('\n').slice(0, 3).join(' ')]); }
	}));
};
// ---------- round 4: ARCHITECTURE section 8.8, SCREEN_SPECS section 10, GAME_FEEL (trust strip), AUDIO_DIRECTION section 7 ----------
const LANGS = ['en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko'], SMALL = [[318, 478], [360, 640], [740, 312], [740, 360]], OPEN = [[412, 860], [1280, 720]]; // OPEN: the buttons themselves carry the descriptions
const WORDS = Object.assign({}, ...Object.values((await load('i18n/index.js')).TEXT)), say = (key, lang) => WORDS[key][LANGS.indexOf(lang)];
/** English and Vietnamese must be the texts of the story bible; the other languages come from the game, unit/i18n checks them. */
const SCRIPT = [...doc('narrative/DIALOGUE_SCRIPT.md').matchAll(/^\| `(story\.(?:stance|skill)\.\w+)` \| ([^|]+) \| ([^|]+) \|/gm)].map(m => [m[1], m[2].trim(), m[3].trim()]);
/** In the page. __ships: the visible pixels of both ships, found by drawing the same moment with and without them. __cover: what is painted over a point above an element.
 * A veil of up to a half, such as the one over a resting skill, hides nothing. __covered: what lies on the ships now, or only the message with this text. __read: why a text cannot be read; empty when it can.
 * __came: every text that came as an element of its own outside the buttons, whatever carries it. __message: that element. */
const EYES = `;(() => { const draw = CanvasRenderingContext2D.prototype.drawImage; let without = false, boxes = null;
	CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) { const ship = img instanceof HTMLImageElement && img.naturalWidth >= 300 && this.canvas.isConnected; if (ship) { if (without) return; if (boxes) { const m = this.getTransform(), [x, y, w, h] = a.length > 4 ? a.slice(4) : a; const p = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([i, j]) => [m.a * i + m.c * j + m.e, m.b * i + m.d * j + m.f]); boxes.push([Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))]); } } return draw.call(this, img, ...a); };
	window.__ships = () => { const canvas = document.querySelector('.bt-scene canvas'), look = () => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data; without = true; __frame(0); const bare = look(); without = false; boxes = []; __frame(0); const full = look(), rects = boxes; boxes = null; const r = canvas.getBoundingClientRect(), kx = r.width / canvas.width, ky = r.height / canvas.height, out = [];
		for (let y = 0; y < canvas.height; y += 3) for (let x = 0; x < canvas.width; x += 3) { const i = 4 * (y * canvas.width + x); if (Math.abs(full[i] - bare[i]) + Math.abs(full[i + 1] - bare[i + 1]) + Math.abs(full[i + 2] - bare[i + 2]) > 24 && rects.some(b => x >= b[0] - 1 && x <= b[2] + 1 && y >= b[1] - 1 && y <= b[3] + 1)) out.push([r.x + (x + 0.5) * kx, r.y + (y + 0.5) * ky]); } return out; };
	const flat = s => s.replace(/\\s+/g, ' ').trim(), alpha = c => { const m = c.match(/[\\d.]+/g); return !m ? 0 : /^rgba|\\//.test(c) ? Number(m.at(-1)) : 1; }, clear = e => { for (let p = e; p; p = p.parentElement) if (Number(getComputedStyle(p).opacity) < 0.05) return true; return false; };
	const paints = (e, x, y) => { const css = getComputedStyle(e); if (clear(e)) return false; if (alpha(css.backgroundColor) > 0.5 || css.backgroundImage !== 'none' || (e instanceof SVGElement && e.tagName !== 'svg')) return true; return [...e.childNodes].some(n => { if (n.nodeType !== 3 || !n.textContent.trim()) return false; const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()].some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom); }); };
	const solid = f => { const s = document.createElement('style'); s.textContent = '* { pointer-events: auto !important }'; document.head.append(s); try { return f(); } finally { s.remove(); } }, called = e => (typeof e.className === 'string' && e.className || e.parentElement?.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 24) + '"';
	/** null = the element is not there at all: cut off, hidden or outside the window. */
	const cover = (el, x, y) => { const all = document.elementsFromPoint(x, y), at = all.findIndex(e => e === el || el.contains(e)); return at < 0 ? null : all.slice(0, at).filter(e => !e.contains(el) && paints(e, x, y)); };
	window.__covered = only => { const pixels = __ships(), canvas = document.querySelector('.bt-scene canvas'), hit = {}; solid(() => { for (const [x, y] of pixels) for (const k of new Set((cover(canvas, x, y) ?? []).filter(e => !only || flat(e.textContent) === only).map(called))) hit[k] = (hit[k] ?? 0) + 1; }); return { seen: pixels.length, hit }; };
	window.__read = (text, root = 'body') => { const all = [...document.querySelector(root).querySelectorAll('*')].filter(e => flat(e.textContent) === text && ![...e.children].some(c => flat(c.textContent) === text)); if (!all.length) return 'is not in the page'; let why = '';
		for (const e of all) { why = solid(() => { const g = document.createRange(); g.selectNodeContents(e); const lines = [...g.getClientRects()].filter(r => r.width > 1); if (!lines.length || clear(e)) return 'is hidden'; if (parseFloat(getComputedStyle(e).fontSize) < 12) return 'is ' + getComputedStyle(e).fontSize; for (const r of lines) for (const x of [r.left + 1, (r.left + r.right) / 2, r.right - 1]) for (const y of [r.top + r.height * 0.2, r.top + r.height * 0.8]) { const c = cover(e, x, y); if (!c) return 'is cut off or hidden'; if (c.length) return 'lies under ' + called(c[0]); } return ''; }); if (!why) return ''; } return why; };
	window.__named = (name, text) => [...document.querySelectorAll('.bt-about *, .split-panel *')].some(e => flat(e.textContent) === text && !e.children.length && flat(e.parentElement.textContent).startsWith(name) && [...e.parentElement.querySelectorAll('*')].some(b => flat(b.textContent) === name && Number(getComputedStyle(b).fontWeight) >= 600));
	window.__came = []; new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.closest('button')) __came.push(...new Set([n, ...n.querySelectorAll('*')].filter(e => !e.closest('button')).map(e => flat(e.textContent)))); }).observe(document, { childList: true, subtree: true });
	window.__message = text => { let e = [...document.querySelectorAll('body *')].filter(e => flat(e.textContent) === text && !e.closest('button') && e.getBoundingClientRect().width > 2).at(-1); while (e && flat(e.parentElement.textContent) === text && getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)') e = e.parentElement; return e; };
	window.__at = () => [...document.querySelectorAll('[data-screen="screen_battle"] .choice')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(v => Math.round(v * 2) / 2).join(' '); }); window.__log = () => (window.__runs?.at(-1)?.battle.log ?? []).slice(1).map(l => l.slice(1).join(' ').trim());
	window.__until = (test, ticks = 440) => { for (let i = 0; i < ticks; i++) { if (test()) return true; if (window.__runs?.at(-1)?.battle.outcome) return false; __frame(100); } return false; };
})();`;
const duel = (shipId, enemyId, captainId, over = {}) => { const s = battleState(enemyId, { seed: 3, shipId, captainId, upgrades: { upg_hull: 3, upg_sail: 0, upg_hold: 1, upg_cannon: 0 }, cargo: CARGO, ...(enemyId === 'black_wave_flagship' ? { portId: 'salt_dune' } : {}), ...over }, enemyId === 'black_wave_flagship' ? 'agar_bay' : 'lotus_float'); return s; };
const DUELS = [duel('reed_skiff', 'reef_raider', 'captain_mai'), duel('whale_barge', 'black_wave_flagship', 'captain_khoi'), duel('swallow_runner', 'copper_star_enforcer', 'captain_ba_sau'), duel('reed_skiff', 'black_wave_cutter', 'captain_mai')];
const still = async page => { await page.eval('window.__runs = []'); await page.eval('__hold(true)'); await page.eval('__frame(32)'); }, off = id => `(e => !e || e.getAttribute('aria-disabled') === 'true')(${battleAct(id)})`;
const onShips = ({ seen, hit }) => [...(seen < 60 ? [`only ${seen} points of the ships found`] : []), ...Object.entries(hit).map(([what, n]) => `${what} covers ${n} of ${seen} points of the ships`)];
/** While the frames are held, the page's long timers (a message that goes after 2.2 s) follow the same clock as the battle, so a slow machine cannot take a message away between two looks. PARTS.stands measures the real time. */
const CLOCK = `;(() => { const real = window.setTimeout.bind(window), drop = window.clearTimeout.bind(window), hold = window.__hold, frame = window.__frame, list = new Map(); let held = false, now = 0, id = 1e9;
	window.setTimeout = (f, ms = 0, ...a) => { if (!held || ms < 1000 || typeof f !== 'function') return real(f, ms, ...a); list.set(++id, { at: now + ms, run: () => f(...a) }); return id; }; window.clearTimeout = i => { if (!list.delete(i)) drop(i); };
	window.__hold = async on => { await hold(on); held = on; if (!on) { for (const x of list.values()) real(x.run, Math.max(0, x.at - now)); list.clear(); } };
	window.__frame = dt => { frame(dt); now += dt; for (const [i, x] of [...list]) if (x.at <= now) { list.delete(i); x.run(); } }; window.__now = () => now; })();`;
/** Two pages at a time. */
const pairs = async (list, run) => { const jobs = [...list]; await Promise.all([1, 2].map(async () => { for (let job; (job = jobs.shift());) await run(job); })); };

/** G4-m6. The call and the three descriptions before the start; nothing moves at the start; everything can be used after it. */
PARTS.before = async () => {
	check('G4-m6', 'the texts of the descriptions are those of the story bible', SCRIPT.length === 8 ? SCRIPT.filter(([key, en, vi]) => say(key, 'en') !== en || say(key, 'vi') !== vi).map(([key]) => key) : [`${SCRIPT.length} rows found`]);
	await pairs([...SMALL, ...OPEN].flatMap(frame => LANGS.map(lang => [frame, lang])), ([[width, height], lang]) => test(`G4-m6 before the battle, ${width}x${height} ${lang}`, { before: PUMP + EYES, width, height, lang }, async (page, expect) => {
		const small = SMALL.some(([w, h]) => w === width && h === height);
		for (const s of ['en', 'vi'].includes(lang) ? DUELS : DUELS.slice(0, 2)) {
			const at = `${s.shipId} against ${s.voyage.encounter.enemyId}: `; await page.put(s); await sleep(450); await still(page); if (s === DUELS[1]) await page.shot(`before-${width}x${height}-${lang}`);
			for (const id of STANCES) { const why = await page.eval(`__read(${JSON.stringify(say(`story.stance.${id}`, lang))}, '.split-panel')`); expect(!why, `${at}the description of ${id} ${why}`); if (small) expect(await page.eval(`__named(${JSON.stringify(say(`name.${id}`, lang))}, ${JSON.stringify(say(`story.stance.${id}`, lang))})`), `${at}no bold name before the description of ${id}`); }
			const call = await page.eval(`__read(${JSON.stringify(say('battle.start', lang))}, '.bt-scene')`); expect(!call, `${at}the call to choose ${call}`);
			const worst = {}; let seen = 1e9; for (const focus of [1, 0, 2]) { await page.eval(`${stanceAt(focus)}.focus()`); for (let n = 0; n < (focus === 1 ? 4 : 1); n++) { const c = await page.eval('__covered()'); seen = Math.min(seen, c.seen); for (const [what, k] of Object.entries(c.hit)) { const key = what.split(' "')[0]; if (!(worst[key]?.[1] >= k)) worst[key] = [what, k]; } await page.eval('__frame(400)'); } }
			for (const x of onShips({ seen, hit: Object.fromEntries(Object.values(worst)) })) expect(false, `${at}${x}`);
			if (!small) for (const id of skillsOf(s)) { const why = await page.eval(`__read(${JSON.stringify(say(`story.skill.${id}`, lang))}, '.split-panel')`); expect(!why, `${at}the description of ${id} ${why}`); }
			// a press before the start on the row that is not in use yet changes nothing
			await page.key('Digit4'); await page.key('KeyJ'); const was = await page.eval('__at()'); expect(was.length === 3, `${at}${was.length} stances`);
			await page.click(stanceAt(2)); await page.eval('__frame(100)'); expect(same(await page.eval('__at()'), was), `${at}the stances move at the start: ${was} -> ${await page.eval('__at()')}`); await sleep(260); await page.eval('__frame(300)'); expect(same(await page.eval('__at()'), was), `${at}the stances move after the start`);
			if (small) for (const id of STANCES) expect(await page.eval(`__read(${JSON.stringify(say(`story.stance.${id}`, lang))}, '.split-panel')`) !== '', `${at}the description of ${id} stays after the start`);
			expect(await page.eval('!__runs.at(-1)?.battle.log.some(l => l[1] !== "stance")'), `${at}a press from before the start is used`);
			if (s !== DUELS[0]) { await page.eval('__hold(false)'); continue; }
			const pressed = () => page.eval(`${battleAct('speed')}.getAttribute('aria-pressed')`), p = await pressed(); await page.click(battleAct('speed')); expect(await pressed() !== p, 'Speed up does not answer'); await page.click(battleAct('speed'));
			for (const id of [...skillsOf(s), 'jettison']) { if (!await page.eval(`__until(() => !(${off(id)}))`)) { expect(false, `${id} is never ready`); continue; } await page.click(battleAct(id)); await page.eval('__frame(100)'); expect((await page.eval('__log()')).some(l => l.includes(id)), `${id} does not answer a click`); }
			expect(same(await page.eval('__at()'), was), `${at}the stances have moved during the battle`); await page.eval('__hold(false)');
		}
	}));
};
/** G4-m6. What a skill does, told once since the page was opened, where its button does not show it. */
PARTS.skills = async () => {
	const kinds = [[DUELS[1], 1], [DUELS[3], 0], [DUELS[2], 2]];
	await pairs([...SMALL.flatMap(frame => LANGS.map((lang, i) => [frame, lang, ...kinds[i % 3]])), ...SMALL.flatMap(frame => kinds.map(k => [frame, 'en', ...k])), ...OPEN.map(frame => [frame, 'en', ...kinds[0]])], ([[width, height], lang, s, first]) => test(`G4-m6 what a skill does, ${width}x${height} ${lang}, ${s.captainId}`, { before: PUMP + CLOCK + EYES, width, height, lang }, async (page, expect) => {
		const small = SMALL.some(([w, h]) => w === width && h === height), told = id => page.eval(`__came.filter(t => t === ${JSON.stringify(say(`story.skill.${id}`, lang))}).length`), want = small ? 1 : 0;
		for (const round of ['the first battle', 'the next battle']) {
			await page.put(s); await sleep(450); await still(page); await page.click(stanceAt(first)); await page.eval('__frame(1200)');
			for (const use of [1, 2]) for (const [i, id] of skillsOf(s).entries()) {
				const fresh = round === 'the first battle' && use === 1, at = `${round}, use ${use}, ${id}: `; if (fresh) expect(await told(id) === 0, `${at}told before it is used`);
				if (!await page.eval(`__until(() => !(${off(id)}))`)) { expect(use > 1 && !fresh, `${at}never ready`); continue; } if (i % 2) await page.key(`Digit${i + 4}`); else await page.click(battleAct(id));
				await page.eval('__frame(100)'); await sleep(60); const n = await told(id); expect(n === want, `${at}told ${n} times, expected ${want}`);
				if (fresh && small && n) { const worst = {}; let seen = 1e9; for (const ms of [0, 150, 300, 600]) { await page.eval(`__frame(${ms})`); const c = await page.eval(`__covered(${JSON.stringify(say(`story.skill.${id}`, lang))})`); seen = Math.min(seen, c.seen); for (const [what, k] of Object.entries(c.hit)) worst[what] = Math.max(worst[what] ?? 0, k); } for (const x of onShips({ seen, hit: worst })) expect(false, `${at}${x}`); const why = await page.eval(`__read(${JSON.stringify(say(`story.skill.${id}`, lang))})`); expect(!why, `${at}the message ${why}`); const bars = await page.eval(`(() => { const a = __message(${JSON.stringify(say(`story.skill.${id}`, lang))})?.getBoundingClientRect(); return !a ? 'is gone within 1.1 s' : [...document.querySelectorAll(".bt-side .meter")].map(e => e.getBoundingClientRect()).every(b => a.top >= b.bottom - 1 || a.bottom <= b.top + 1 || a.left >= b.right || a.right <= b.left) ? '' : 'covers a hull bar'; })()`); expect(!bars, `${at}the message ${bars}`); if (i === 2) await page.shot(`skill-${id}-${width}x${height}-${lang}`); for (let k = 0; k < 14; k++) await page.eval('__frame(100)'); expect(!await page.eval('__runs.at(-1).battle.outcome'), `${at}the battle ends before the message has stood its time: the check proves nothing`); expect(!await page.eval(`!!__message(${JSON.stringify(say(`story.skill.${id}`, lang))})`), `${at}the message stays`); }
			}
			await page.eval('__hold(false)');
		}
	}));
};
/** G4-m6. In real time the message stands as long as a Toast (GAME_FEEL M13: held 2200 ms, with reduced motion 2600), also on a page six times slower. */
PARTS.stands = async () => {
	const WATCH = `;window.__stood = []; new MutationObserver(list => { for (const m of list) { for (const n of m.addedNodes) if (n.nodeType === 1 && !n.closest('button')) __stood.push({ n, text: n.textContent.trim(), from: performance.now() }); for (const n of m.removedNodes) for (const x of __stood) if (x.n === n && !x.ms) x.ms = performance.now() - x.from; } }).observe(document, { childList: true, subtree: true });`;
	for (const [rate, reduce] of [[1, false], [1, true], [6, false]]) await test(`G4-m6 the message about a skill stands as long as a toast${reduce ? ', reduced motion' : ''}${rate > 1 ? `, ${rate} times slower` : ''}`, { before: PUMP + EYES + WATCH, width: 740, height: 360, reduce }, async (page, expect) => {
		await page.put(DUELS[1]); await sleep(450); await page.cdp('Emulation.setCPUThrottlingRate', { rate }); await page.click(stanceAt(1));
		for (const id of skillsOf(DUELS[1])) { const text = say(`story.skill.${id}`, 'en'); if (!await page.until(`!(${off(id)})`, 30000)) { expect(false, `${id} is never ready`); continue; } await page.click(battleAct(id)); await sleep(3200); const ms = await page.eval(`__stood.find(x => x.text === ${JSON.stringify(text)})?.ms ?? 0`); expect(ms >= (reduce ? 2550 : 2150) && ms < 4000, `${id}: the message stood ${Math.round(ms)} ms`); }
		await page.cdp('Emulation.setCPUThrottlingRate', { rate: 1 });
	});
};
/** G4-m7. The strip of a new tier: from its first moment on only the new name. */
PARTS.tier = async () => {
	const TIERS = ['trust_stranger', 'trust_regular', 'trust_friend', 'trust_kin'].filter(id => WORDS[`name.${id}`]); check('G4-m7', 'four tiers', TIERS.length === 4 ? [] : [`${TIERS}`]);
	for (const reduce of [false, true]) await test(`G4-m7 the strip never names the old tier${reduce ? ', reduced motion' : ''}`, { reduce }, async (page, expect) => {
		await page.put(M.makeState({ quest: null, seed: 5, portId: 'lotus_float', trust: { lotus_float: 25 } }), 'screen_port'); await sleep(600);
		await page.eval('window.__said = []; new MutationObserver(() => { for (const e of document.querySelectorAll(".banner")) { const t = e.textContent; if (__said.at(-1) !== t) __said.push(t); } }).observe(document.body, { childList: true, subtree: true, characterData: true })');
		for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 2], [3, 2], [1, 0]]) {
			const [old, now] = [a, b].map(i => say(`name.${TIERS[i]}`, 'en')), at = `${old} to ${now}: `; await page.eval('__said.length = 0');
			await page.eval(`void import('${GAME_URL.replace('index.html', '')}fx/fx.js').then(m => m.fx.celebrate('trustChanged', { type: 'trustChanged', portId: 'lotus_float', before: ${[0, 25, 60, 110][a]}, after: ${[0, 25, 60, 110][b]}, tierBefore: '${TIERS[a]}', tierAfter: '${TIERS[b]}', cause: 'contract' }))`); await sleep(1400);
			const said = await page.eval('__said'); expect(said.length > 0, `${at}no strip`); for (const t of said) { expect(!t.includes(old), `${at}says "${t}"`); expect(t.split(now).length > 2, `${at}"${t}" does not show the new name beside the text for screen readers`); }
			await page.click('document.querySelector(".banner")'); await sleep(200);
		}
	});
};
/** S9-m1. A hidden tab stops the vibration, but only after the player has touched the page. */
PARTS.vibrate = async () => {
	await test('S9-m1 a tab hidden before any press: no call, no message; after a press it stops the vibration', { touch: false, before: 'window.__buzz = []; { const v = Navigator.prototype.vibrate; Navigator.prototype.vibrate = function (p) { __buzz.push(JSON.stringify(p)); return v.call(this, p); }; }' }, async (page, expect) => {
		const { windowId } = await page.cdp('Browser.getWindowForTarget'), hide = async () => { await page.cdp('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } }); if (!await page.until('document.hidden', 3000)) throw new Error('the tab could not be hidden'); await sleep(500); await page.cdp('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }); if (!await page.until('!document.hidden', 3000)) throw new Error('not visible again'); await sleep(300); };
		await sleep(500); expect(!await page.eval('navigator.userActivation.hasBeenActive'), 'the page counts as touched, the check proves nothing'); await hide(); await hide(); const early = await page.eval('__buzz'); expect(!early.length, `${early.length} calls before any press: ${early}`); expect(!page.problems.length, 'a message in the console');
		await page.click('[...document.querySelectorAll("[data-screen] button")].find(b => b.getClientRects().length && b.getAttribute("aria-disabled") !== "true")'); await sleep(300); expect(await page.eval('navigator.userActivation.hasBeenActive'), 'the press does not count'); await page.eval('__buzz.length = 0'); await hide(); expect((await page.eval('__buzz')).includes('0'), 'after a press a hidden tab no longer stops the vibration');
	});
};
/** G4-m2. While the first heavy shot waits for the player, only what acts looks as if it did, and no press is kept. */
PARTS.lesson = async () => {
	const look = id => page => page.eval(`(e => { const c = getComputedStyle(e); return { off: e.getAttribute('aria-disabled') === 'true', look: [c.borderTopStyle, c.borderTopColor, c.backgroundColor, c.color, c.opacity, ...[...e.querySelectorAll('.bt-cool')].map(x => getComputedStyle(x).display)].join() }; })(${battleAct(id)})`), HINT = `!!document.querySelector('[data-action="battle-hint"]')`;
	await pairs(['captain_khoi', 'captain_mai', 'captain_ba_sau'].flatMap(c => ['the message', 'the stance in use', 'another stance'].map(way => [c, way])), ([captainId, way]) => test(`G4-m2 the first heavy shot, ${captainId}, on with ${way}`, { before: PUMP + EYES, ...(way === 'another stance' ? { width: 740, height: 312 } : {}) }, async (page, expect) => {
		const s = duel('whale_barge', 'copper_star_enforcer', captainId); s.flags.seenHeavyHint = false; await page.put(s); await sleep(450); await still(page); await page.click(stanceAt(2));
		const all = [...skillsOf(s), 'jettison'], ready = {}; for (let n = 0; n < 440 && !await page.eval(HINT); n++) { for (const id of all) { const l = await look(id)(page); if (!l.off) ready[id] = l.look; } await page.eval('__frame(100)'); }
		if (!await page.eval(HINT)) { expect(false, 'the message never comes'); return; } if (way === 'the message') await page.shot(`lesson-${captainId}`); expect(Object.keys(ready).length >= 2, `only ${Object.keys(ready)} were ready before: too little to judge`); await page.eval('__frame(100)');
		const t = await page.eval(seenT), log = await page.eval('__log()'), told = await page.eval('__came.length'); expect(await page.eval('[...document.querySelectorAll(".bt-scene ~ * .choice, .choice")].some(e => e.getAttribute("aria-disabled") !== "true")'), 'no stance can be chosen');
		// Round 5: Golden Shot, when it is ready, is the one skill that acts during the wait. It must look usable, and is not pressed here.
		const golden = all.includes('skill_golden_shot') && ready.skill_golden_shot ? 'skill_golden_shot' : '', barred = all.filter(id => id !== golden); if (golden) { const l = await look(golden)(page); expect(!l.off && l.look === ready[golden], 'Golden Shot is ready but locked during the wait'); }
		for (const id of barred) { const l = await look(id)(page); expect(l.off && l.look !== ready[id], `${id} ${l.off ? 'is marked as disabled but looks' : 'is not marked as disabled and looks'} ${l.look === ready[id] ? 'as if it could be used' : 'different'}`); }
		for (const id of barred) await page.click(battleAct(id)); for (const code of ['Digit4', 'Digit5', 'Digit6', 'KeyJ']) if (!golden || code !== `Digit${skillsOf(s).indexOf(golden) + 4}`) await page.key(code); for (let i = 0; i < 5; i++) await page.eval('__frame(100)');
		expect(await page.eval(HINT) && await page.eval(seenT) === t, 'a press on a button that does not act ends the wait'); const news = (await page.eval('__came')).slice(told).filter(x => skillsOf(s).some(id => x === say(`story.skill.${id}`, 'en'))); expect(!news.length, `a press during the wait is answered as if the skill were used: ${news}`);
		const speed = () => page.eval(`${battleAct('speed')}.getAttribute('aria-pressed') + ${battleAct('speed')}.getAttribute('aria-disabled')`), p = await speed(); await page.click(battleAct('speed')); if (await speed() === p) expect(p.endsWith('true'), 'Speed up neither acts nor looks disabled'); else await page.click(battleAct('speed'));
		await page.click(way === 'the message' ? 'document.querySelector(\'[data-action="battle-hint"]\')' : stanceAt(way === 'another stance' ? 0 : 2)); expect(!await page.eval(HINT), 'the message stays'); for (let i = 0; i < 12; i++) await page.eval('__frame(100)'); expect(await page.eval(seenT) > t, 'the battle does not go on');
		const kept = (await page.eval('__log()')).slice(log.length).filter(l => !l.startsWith('stance')); expect(!kept.length, `kept from the wait and used afterwards: ${kept}`);
		for (const id of Object.keys(ready).filter(x => x !== 'jettison').slice(0, 2)) { if (!await page.eval(`__until(() => !(${off(id)}), 200)`)) { expect(false, `${id} stays locked afterwards`); continue; } await page.click(battleAct(id)); await page.eval('__frame(100)'); expect((await page.eval('__log()')).some(l => l.includes(id)), `${id} does not answer afterwards`); }
		await page.eval('__hold(false)');
	}));
};
/** SCREEN_SPECS section 10, the first heavy shot: Golden Shot, when ready, goes on and fires at once; not ready it is locked like the rest. A locked stance does nothing (S9-m3). */
const HINTED = `!!document.querySelector('[data-action="battle-hint"]')`, lesson = async (page, captainId, { early = null, at = 1e9, first = 1 } = {}) => {
	const s = duel('whale_barge', 'copper_star_enforcer', captainId); s.flags.seenHeavyHint = false; await page.put(s); await sleep(450); await still(page); await page.click(stanceAt(first)); let done = false;
	for (let n = 0; n < 440 && !await page.eval(HINTED); n++) { if (early && !done && await page.eval(seenT) >= at && !await page.eval(off('skill_golden_shot')).catch(() => false)) { done = true; await early(); } await page.eval('__frame(100)'); } if (!await page.eval(HINTED)) throw new Error('the message never comes'); await sleep(260); return s; };
const fight = page => page.eval('(({ t, mode, stance, stanceLock, cooldown }) => ({ t, mode, stance, stanceLock, golden: cooldown.skill_golden_shot }))(__runs.at(-1).battle)');
PARTS.golden = async () => {
	const go = { press: page => page.click(battleAct('skill_golden_shot')), 'key 6': page => page.key('Digit6'), 'Enter on the button': async page => { await page.eval(`${battleAct('skill_golden_shot')}.focus()`); await page.key('Enter'); } };
	await pairs([[318, 478], [360, 640], [740, 312], [1280, 720]].flatMap(f => Object.keys(go).map(way => [f, way])), ([[width, height], way]) => test(`G4-m2 Golden Shot in the first lesson, ${way}, ${width}x${height}`, { before: PUMP + CLOCK + EYES, width, height }, async (page, expect) => {
		await lesson(page, 'captain_khoi'); const was = await fight(page), log = (await page.eval('__log()')).length; expect(was.mode === 'charging', `the enemy is ${was.mode}`); expect(!await page.eval(off('skill_golden_shot')), 'Golden Shot is locked'); expect(await page.eval(off('skill_volley')) && await page.eval(off('skill_quick_patch')) && await page.eval(off('jettison')), 'another button than Golden Shot is open'); await page.shot(`golden-${width}x${height}`);
		await go[way](page); expect(!await page.eval(HINTED), 'the message stays'); await page.eval('__frame(100)'); const now = await fight(page); expect(now.t === was.t + 1, `the battle went from tick ${was.t} to ${now.t}`); expect(same((await page.eval('__log()')).slice(log), ['skill skill_golden_shot']), `used: ${(await page.eval('__log()')).slice(log)}`); expect(now.mode === 'exposed', `the heavy shot is not broken: the enemy is ${now.mode}`); expect(now.golden > 0 && await page.eval(off('skill_golden_shot')), 'Golden Shot does not rest afterwards');
		for (let i = 0; i < 40; i++) await page.eval('__frame(100)'); expect(!await page.eval(HINTED), 'the message comes again'); expect((await page.eval('__log()')).slice(log).length === 1, 'something else was kept from the wait'); await page.eval('__hold(false)');
	}));
	await test('G4-m2 Golden Shot not ready in the first lesson: locked, nothing kept', { before: PUMP + CLOCK + EYES }, async (page, expect) => {
		await lesson(page, 'captain_khoi', { at: 60, early: () => page.click(battleAct('skill_golden_shot')) }); const was = await fight(page), log = (await page.eval('__log()')).length; expect(was.golden > 0, 'it is ready, the check proves nothing'); expect(await page.eval(off('skill_golden_shot')), 'it is not marked as disabled');
		for (const way of Object.values(go)) await way(page); await page.eval('__frame(100)'); expect(await page.eval(HINTED) && (await fight(page)).t === was.t, 'a press on it ends the wait'); await page.click('document.querySelector(\'[data-action="battle-hint"]\')'); for (let i = 0; i < 5; i++) await page.eval('__frame(100)'); expect((await page.eval('__log()')).length === log, 'the press is kept'); await page.eval('__hold(false)');
	});
};
/** Round 7: the lesson opens only when Withdraw can be pressed while the shot is loading: at once, or when the lock of the last change ends, or at a later heavy shot. Its tick and what the press saves come from the rules alone. */
const LESSON_AT = 80, taught = (state, change, pressed = true) => {
	const b = sys.battle.createBattle(battleConfig(state)), withdraw = { kind: 'stance', id: 'stance_withdraw' }; sys.battle.startBattle(b, 'stance_range'); let opens = 0, loading = 0, heavy = null;
	while (!b.outcome && !heavy) { const now = b.t + 1 === change[0] ? [{ kind: 'stance', id: change[1] }] : opens && b.t === opens && pressed ? [withdraw] : []; heavy = sys.battle.stepBattle(b, now).find(e => e.type === 'shot' && e.heavy) ?? null; if (!loading && b.mode === 'charging') loading = b.t; if (!opens && b.mode === 'charging' && !sys.battle.inputBlock(b, withdraw)) opens = b.t; }
	return { opens, loading, heavy, t: b.t, hull: b.hull, max: b.hullMax };
};
PARTS.locked = async () => {
	const before = [1, 2, 5, 10, 15, 20], make = seed => { const s = duel('whale_barge', 'copper_star_enforcer', 'captain_mai', { seed }); s.flags.seenHeavyHint = false; return s; };
	// a battle whose first heavy shot hits, with and without the press, for every moment of the change
	const seed = [...Array(400).keys()].find(n => before.every(k => [true, false].every(p => taught(make(n), [LESSON_AT - k, 'stance_close'], p).heavy?.hit))), s = make(seed ?? 1), plan = taught(s, [0, '']);
	check('S9-m3', 'the battle for the first lesson', seed === undefined ? ['no battle found'] : plan.loading === LESSON_AT ? [] : [`the first heavy shot loads at tick ${plan.loading}, expected ${LESSON_AT}`]);
	const to = async (page, k, i) => { await page.put(s); await sleep(450); await still(page); await page.click(stanceAt(1)); while (await page.eval(seenT) < LESSON_AT - k - 1) await page.eval('__frame(100)'); await page.click(stanceAt(i)); }, hull = page => page.eval('__runs.at(-1).battle.hull');
	// a button that is greyed out never ends the wait
	await pairs([[360, 640], [740, 312]].flatMap(f => [1, 8, 15, 18].map(k => [f, k])), ([[width, height], k]) => test(`S9-m3 a locked stance in the first lesson, changed to Withdraw ${k / 10} s before the shot loads, ${width}x${height}`, { before: PUMP + CLOCK + EYES, width, height }, async (page, expect) => {
		await to(page, k, 2); const due = taught(s, [LESSON_AT - k, 'stance_withdraw']).opens; for (let n = 0; n < 60 && !await page.eval(HINTED); n++) await page.eval('__frame(100)'); if (!await page.eval(HINTED)) { expect(false, 'the message never comes'); return; } await sleep(260);
		const was = await fight(page), log = (await page.eval('__log()')).length; expect(was.t === due, `the message comes at tick ${was.t}, expected ${due}`); expect(was.stance === 'stance_withdraw' && was.stanceLock > 0, `${was.stance}, lock ${was.stanceLock}: the check proves nothing`);
		for (const i of [0, 1]) { expect(await page.eval(`${stanceAt(i)}.getAttribute('aria-disabled') === 'true'`), `stance ${i + 1} is not marked as disabled`); await page.click(stanceAt(i)); await page.key(`Digit${i + 1}`); await page.eval('__frame(100)'); expect(await page.eval(HINTED) && (await fight(page)).t === was.t, `stance ${i + 1}, locked, ends the wait`); expect(await page.eval(`${stanceAt(2)}.getAttribute('aria-checked') === 'true' && ${stanceAt(i)}.getAttribute('aria-checked') !== 'true'`), `stance ${i + 1} looks chosen`); }
		await page.click(stanceAt(2)); expect(!await page.eval(HINTED), 'the stance in use does not answer the message'); for (let i = 0; i < 4; i++) await page.eval('__frame(100)'); const now = await fight(page); expect(now.t > was.t && now.stance === 'stance_withdraw' && (await page.eval('__log()')).length === log, 'a press on a locked stance is kept'); await page.eval('__hold(false)');
	}));
	// the message asks for Withdraw, so Withdraw works
	await pairs([[318, 478], [360, 640], [740, 312]].flatMap((f, n) => before.map((k, m) => [f, k, (n + m) % 2 ? 'key 3' : 'press', (n + m) % 3 === 2])), ([[width, height], k, way, fast]) => test(`S9-m3 the first lesson asks for Withdraw when it can be pressed: changed to Close In ${k / 10} s before the shot loads, ${way}${fast ? ', twice the speed' : ''}, ${width}x${height}`, { before: PUMP + CLOCK + EYES, width, height }, async (page, expect) => {
		const due = taught(s, [LESSON_AT - k, 'stance_close']), without = taught(s, [LESSON_AT - k, 'stance_close'], false); await to(page, k, 0); await page.eval('__frame(100)'); if (fast) await page.click(battleAct('speed'));
		const greyed = `${stanceAt(2)}.getAttribute('aria-disabled') === 'true'`; for (let n = 0; n < 200 && !await page.eval(HINTED) && !await page.eval('!!__runs.at(-1).battle.outcome'); n++) await page.eval('__frame(100)'); if (!await page.eval(HINTED)) { expect(false, 'the message never comes'); return; }
		const was = await fight(page); expect(was.t === due.opens, `the message comes at tick ${was.t}, expected ${due.opens}`); expect(was.stance === 'stance_close', `the stance is ${was.stance}: the check proves nothing`); expect(was.mode === 'charging', `it comes while the enemy is ${was.mode}`); expect(was.stanceLock === 0 && !await page.eval(greyed), `Withdraw is locked for ${was.stanceLock} more ticks while the message asks for it`);
		await sleep(260); await page.shot(`withdraw-${k}-${width}x${height}`); if (way === 'press') await page.click(stanceAt(2)); else await page.key('Digit3'); expect(!await page.eval(HINTED), 'one press on Withdraw does not end the wait'); if (fast) await page.click(battleAct('speed')); await page.eval('__frame(100)'); expect((await fight(page)).stance === 'stance_withdraw', 'one press on Withdraw does not change the stance');
		for (let n = 0; n < 60 && (await fight(page)).t < due.t; n++) await page.eval('__frame(100)'); const left = await hull(page); expect(left === due.hull && due.heavy.dmg < without.heavy.dmg, `after the heavy shot the hull is ${left}, expected ${due.hull}; without the press the shot does ${without.heavy.dmg}, with it ${due.heavy.dmg}`); expect(!await page.eval(HINTED), 'the message comes again'); await page.eval('__hold(false)');
	}));
	// broken by Golden Shot while Withdraw is still locked: the lesson waits for the next heavy shot
	await pairs([[360, 640], [740, 312]], ([width, height]) => test(`S9-m3 no lesson for a heavy shot broken before Withdraw can be pressed: it comes with the next one, ${width}x${height}`, { before: PUMP + CLOCK + EYES, width, height }, async (page, expect) => {
		const state = duel('whale_barge', 'black_wave_flagship', 'captain_khoi'); state.flags.seenHeavyHint = false; const plain = taught(state, [0, '']), inputs = [[plain.loading - 1, { kind: 'stance', id: 'stance_close' }], [plain.loading + 3, { kind: 'skill', id: 'skill_golden_shot' }]];
		const b = sys.battle.createBattle(battleConfig(state)), loads = []; let due = 0; sys.battle.startBattle(b, 'stance_range'); while (!b.outcome && !due) { for (const e of sys.battle.stepBattle(b, inputs.filter(i => i[0] === b.t + 1).map(i => i[1]))) if (e.type === 'mode' && e.mode === 'charging') loads.push(b.t); if (b.mode === 'charging' && !sys.battle.inputBlock(b, { kind: 'stance', id: 'stance_withdraw' })) due = b.t; }
		expect(loads.length === 2 && due >= loads[1], `loads at ${loads}, due at ${due}: the check proves nothing`); await page.put(state); await sleep(450); await still(page); await page.click(stanceAt(1)); const until = async tick => { while (await page.eval(seenT) < tick && !await page.eval(HINTED)) await page.eval('__frame(100)'); };
		await until(plain.loading - 2); await page.click(stanceAt(0)); await until(plain.loading + 2); expect(!await page.eval(HINTED), 'the message comes while Withdraw is locked'); await page.click(battleAct('skill_golden_shot')); await page.eval('__frame(100)'); expect((await fight(page)).mode === 'exposed', 'the first heavy shot is not broken: the check proves nothing');
		await until(due + 3); const now = await fight(page); expect(await page.eval(HINTED) && now.t === due, `the message ${await page.eval(HINTED) ? 'is there' : 'is not there'} at tick ${now.t}, expected at ${due}`); await page.click(stanceAt(2)); await page.eval('__frame(100)'); expect((await fight(page)).stance === 'stance_withdraw', 'one press on Withdraw does not change the stance'); await page.eval('__hold(false)');
	}));
};
/** G4-m6, round 6. An explanation cut short does not count: a change of stance leaves it for its full time (GAME_FEEL M13: 2200 ms); the message of the first heavy shot, another skill, a pause or the end of the battle may take it away, and then it comes back at the next use, once in full and never again. */
PARTS.cut = async () => {
	const STOOD = `;window.__stood = []; new MutationObserver(list => { for (const m of list) { for (const n of m.addedNodes) if (n.nodeType === 1 && n.textContent.trim() === ${JSON.stringify(say('story.skill.skill_volley', 'en'))} && !n.closest('button')) __stood.push({ n, from: __now() }); for (const n of m.removedNodes) for (const x of __stood) if (x.n === n) x.ms ??= __now() - x.from; } }).observe(document, { childList: true, subtree: true });`;
	const id = 'skill_volley', other = 'skill_quick_patch', text = JSON.stringify(say(`story.skill.${id}`, 'en')), shown = page => page.eval(`!!__message(${text})`), told = page => page.eval(`__came.filter(t => t === ${text}).length`);
	const use = async (page, which) => { if (!await page.eval(`__until(() => !(${off(which)}))`)) throw new Error(`${which} is never ready`); await page.click(battleAct(which)); await page.eval('__frame(100)'); }, stood = async page => { for (let ms = 0; ms < 4000 && await shown(page); ms += 100) await page.eval('__frame(100)'); return page.eval('__stood.at(-1)?.ms ?? 1e9'); };
	await pairs([[318, 478], [360, 640]].flatMap(f => ['a stance by mouse', 'a stance by key', 'two stances', 'the first heavy shot', 'another skill', 'a pause with P', 'a pause with the button', 'the end of the battle'].map(way => [f, way])), ([[width, height], way]) => test(`G4-m6 the explanation of a skill, cut short by ${way}, ${width}x${height}`, { before: PUMP + CLOCK + EYES + STOOD, width, height }, async (page, expect) => {
		const hint = way === 'the first heavy shot', stance = way.includes('stance'), over = way === 'the end of the battle', s = over ? duel('reed_skiff', 'black_wave_flagship', 'captain_mai') /* lost, so the skill itself does not end it */ : duel('whale_barge', 'copper_star_enforcer', 'captain_mai', { upgrades: { upg_hull: 3, upg_sail: 0, upg_hold: 0, upg_cannon: 0 } }); s.flags.seenHeavyHint = !hint; const pause = way.startsWith('a pause'), start = async () => { await page.put(s); await sleep(450); await still(page); await page.click(stanceAt(1)); }; await start();
		// the same battle twice: first to learn its last tick, then with the skill one second before it
		if (over) { await page.eval('__frame(200)'); await page.eval('__until(() => __runs.at(-1).battle.outcome)'); const last = await page.eval(seenT); await page.eval('__hold(false)'); await start(); while (await page.eval(seenT) < last - 10) await page.eval('__frame(100)'); }
		if (hint) { while (await page.eval(seenT) < 70) await page.eval('__frame(100)'); } else await page.eval(`__until(() => !(${off(id)}) && !(${off(other)}))`);
		await use(page, id); expect(await shown(page) && await told(page) === 1, `the first use: told ${await told(page)} times`);
		if (stance) {
			for (let i = 0; i < 4; i++) await page.eval('__frame(100)'); if (way === 'a stance by key') await page.key('Digit1'); else await page.click(stanceAt(0)); await page.eval('__frame(100)'); expect(await page.eval('__runs.at(-1).battle.stance') === 'stance_close', 'the stance does not change: the check proves nothing');
			expect(await shown(page), 'a change of stance takes the explanation away'); if (await shown(page)) { for (const x of onShips(await page.eval(`__covered(${text})`))) expect(false, x); const why = await page.eval(`__read(${text})`); expect(!why, `after the change it ${why}`); await page.shot(`cut-${width}x${height}`); }
			if (way === 'two stances') { while (await page.eval(`${stanceAt(2)}.getAttribute('aria-disabled') === 'true'`)) await page.eval('__frame(100)'); /* the lock is 2 s, so the second change falls just before the end */ await page.click(stanceAt(2)); await page.eval('__frame(100)'); }
			const ms = await stood(page); expect(ms >= 2100 && ms <= 2400, `it stood ${ms} ms of 2200`); expect(await told(page) === 1, `told ${await told(page)} times by the first use`);
		} else {
			for (let i = 0; i < 30 && (hint ? !await page.eval(HINTED) : i < 4); i++) await page.eval('__frame(100)'); if (hint) { expect(await page.eval(HINTED), 'the message of the heavy shot never comes: the check proves nothing'); await page.click('document.querySelector(\'[data-action="battle-hint"]\')'); } else if (pause) {
				const open = () => page.eval('!!document.querySelector(\'[data-overlay="overlay_settings"]\')'); if (way.endsWith('P')) await page.key('KeyP'); else await page.click('document.querySelector(\'header [data-action="settings"]\')');
				for (let i = 0; i < 20 && !await open(); i++) { await page.eval('__frame(16)'); await sleep(50); } expect(await open(), 'the pause does not open: the check proves nothing'); const at = await page.eval(seenT); for (let i = 0; i < 30; i++) await page.eval('__frame(100)'); expect(await page.eval(seenT) === at, 'the battle runs on during the pause');
				await sleep(500); await page.key('Escape'); for (let i = 0; i < 20 && await open(); i++) { await page.eval('__frame(16)'); await sleep(50); } expect(!await open(), 'the pause does not close'); for (let i = 0; i < 14; i++) await page.eval('__frame(100)'); expect(await page.eval(seenT) > at, 'the battle does not go on after the pause');
			} else if (over) { await page.eval('__until(() => __runs.at(-1).battle.outcome, 40)'); expect(await page.eval('!!__runs.at(-1).battle.outcome'), 'the battle does not end: the check proves nothing'); } else await use(page, other);
			await page.eval('__frame(100)'); const kept = await shown(page), ms = await stood(page); expect(kept ? ms >= 2100 && ms <= 2400 : ms < 2100, `it stood ${ms} ms and was ${kept ? 'not ' : ''}replaced`);
			if (over) { await page.eval('__hold(false)'); await start(); } await use(page, id); if (!kept) { expect(await told(page) === 2 && await shown(page), 'cut short, it does not come back at the next use'); const again = await stood(page); expect(again >= 2100 && again <= 2400, `the second time it stood ${again} ms of 2200`); }
		}
		const n = await told(page); await use(page, id); expect(await told(page) === n && !await shown(page), 'told again after it has stood its full time'); await page.eval('__hold(false)');
	}));
};
if (part && !PARTS[part]) { console.error(`Use: --part ${Object.keys(PARTS).join('|')}`); process.exit(2); }
browser = await launch(); site = await serve({ rewrite });
try { for (const name of part ? [part] : Object.keys(PARTS).filter(n => !['stills', 'ends'].includes(n))) await PARTS[name](); } finally { await browser.close(); await site.close(); }
end();
