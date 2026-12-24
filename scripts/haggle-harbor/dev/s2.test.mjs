// Stream 2: calendar, save, title, captain select, settings, almanac. Run: node --test scripts/haggle-harbor/dev/s2.test.mjs
// The browser half needs Chrome or Edge (CHROME_PATH) and is skipped, by name, on a machine without one.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { FRAMES, GAME_URL, launch, serve, sleep } from '../lib/cdp.mjs';
import { doc, load } from '../lib/paths.mjs';

const C = await load('core/catalog.js'), { TEXT } = await load('i18n/index.js'), shell = TEXT.shell;
const calendar = await load('sys/calendar.js'), save = await load('sys/save.js'), { PHASES, FAIRS } = await load('data/calendar.js');
const { checkInvariants, createCampaign } = await load('core/state.js'), { dispatch, legalActions } = await load('core/game.js');
const { createSettings, createStore } = await load('core/store.js'), { createStorage, memoryBackend } = await load('core/storage.js'), { createBus } = await load('core/bus.js');
const market = await load('sys/market.js'), quests = await load('sys/quests.js'), ports = await load('sys/ports.js'), voyage = await load('sys/voyage.js'), encounter = await load('sys/encounter.js'), routes = await load('sys/routes.js');
const goods = await load('data/goods.js'), questData = await load('data/quests.js'), captains = await load('data/captains.js'), battle = await load('sys/battle.js');
const { digitKeys } = await load('screens/settings.js'), { ceilE } = await load('core/round.js');
const KEYS = C.STORAGE_KEYS, fresh = (seed = 7) => createCampaign({ captainId: 'captain_mai', seed });
const random = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

describe('calendar', () => {
	test('data equals ECONOMY_TABLES section 4', () => {
		const text = doc('balance/ECONOMY_TABLES.md').split('## 4.')[1].split('## 5.')[0];
		assert.deepEqual([...text.matchAll(/^\| `(phase_\w+)` \| (\d+) \|/gm)].map(m => [m[1], Number(m[2])]), Object.entries(PHASES).map(([id, p]) => [id, p.days]));
		const rows = [...text.matchAll(/^\| `(\w+)` \| `(phase_\w+)` \| `(cat_\w+)` \|/gm)];
		assert.equal(rows.length, 5);
		for (const [, portId, phaseId, catId] of rows) assert.deepEqual(FAIRS[portId], { phaseId, catId });
	});
	test('phases of 200 days, days left, phase start, fairs', () => {
		const order = [['phase_south_wind', 10], ['phase_north_wind', 10], ['phase_storm', 8]];
		let day = 1;
		for (let i = 0; day <= 200; i++) {
			const [phaseId, length] = order[i % 3], start = day;
			for (let left = length; left > 0; left--, day++) {
				assert.deepEqual([calendar.phaseOf(day), calendar.daysLeft(day), calendar.phaseStart(day), calendar.nextPhase(phaseId)], [phaseId, left, start, order[(i + 1) % 3][0]], `day ${day}`);
				for (const id of C.PORT_IDS) {
					const on = FAIRS[id].phaseId === phaseId;
					assert.equal(calendar.fairAt(id, day), on ? FAIRS[id].catId : null);
					let wait = 0;
					while (calendar.phaseOf(day + wait) !== FAIRS[id].phaseId) wait++;
					assert.equal(calendar.fairDaysUntil(id, day), wait, `${id} day ${day}`);
				}
			}
		}
		assert.deepEqual([1, 10, 11, 20, 21, 28, 29].map(calendar.daysLeft), [10, 1, 10, 1, 8, 1, 10]);
	});
	test('wind factors give all 126 trip lengths of ECONOMY_TABLES section 5', () => {
		const text = doc('balance/ECONOMY_TABLES.md').split('## 5.')[1].split('Sau khi nâng')[0], [first, second] = text.split('Số ngày với thuyền');
		const dist = Object.fromEntries([...first.matchAll(/^\| `(\w+__\w+)` \| (\d+) \|/gm)].map(m => [m[1], Number(m[2])]));
		let cells = 0;
		for (const [, id, line] of second.matchAll(/^\| `(\w+__\w+)` \| (.*) \|$/gm)) {
			const [a, b] = id.split('__'), want = line.split(' | ').map(cell => cell.split(' / ').map(Number));
			const trips = [[a, b, 'phase_south_wind', 0], [b, a, 'phase_south_wind', 1], [a, b, 'phase_north_wind', 2], [b, a, 'phase_north_wind', 3], [a, b, 'phase_storm', 4], [b, a, 'phase_storm', 4]];
			for (const [from, to, phaseId, column] of trips) [10, 14, 8].forEach((speed, i) => {
				assert.equal(Math.max(1, ceilE(dist[id] * calendar.windFactor(from, to, phaseId) / speed)), want[column][i], `${from} to ${to} ${phaseId} speed ${speed}`);
				cells++;
			});
		}
		assert.equal(cells, 126);
		assert.deepEqual(['phase_south_wind', 'phase_north_wind', 'phase_storm'].map(p => calendar.windOf('lotus_float', 'agar_bay', p)), ['fair', 'head', 'cross']);
	});
	test('almanac cards: order, waiting days, fairs of open ports only', { skip: (ports.STUB || quests.STUB) && 'needs streams 4 and 10' }, () => {
		const s = { ...fresh(), day: 12 };
		assert.deepEqual(calendar.almanac(s).map(c => [c.phaseId, c.inDays]), [['phase_north_wind', 0], ['phase_storm', 9], ['phase_south_wind', 17]]);
		const south = state => calendar.almanac(state).find(c => c.phaseId === 'phase_south_wind').fairs.map(f => f.portId);
		assert.deepEqual(south(s), ['salt_dune']);
		for (const id of C.QUEST_IDS) s.quests[id].state = 'done';
		assert.deepEqual(south(s), ['salt_dune', 'blue_kiln']);
	});
});

/** Sound campaigns with every table filled in at random. */
function anyState(r) {
	const pick = list => list[Math.floor(r() * list.length)], int = (a, b) => a + Math.floor(r() * (b - a + 1)), some = (ids, make) => Object.fromEntries(ids.filter(() => r() < 0.6).map(id => [id, make(id)]));
	const s = createCampaign({ captainId: pick(C.CAPTAIN_IDS), seed: int(0, 0xffffffff) }), done = int(0, 6);
	Object.assign(s, { day: int(1, 5000), coins: int(0, 9e12), hull: int(1, 80), visitTrade: int(0, 1e6), rumorHeard: r() < 0.5, tutorialOff: r() < 0.5, voyageIndex: int(0, 1e4), encounterImmune: r() < 0.5 });
	s.upgrades = Object.fromEntries(C.UPGRADE_IDS.map(id => [id, int(0, 3)]));
	s.trust = Object.fromEntries(C.PORT_IDS.map(id => [id, int(0, 120)]));
	s.cargo = some(C.GOOD_IDS.slice(0, 3), () => ({ qty: 1, cost: int(0, 9999) }));
	s.pressure = some(C.PORT_IDS, () => some(C.GOOD_IDS, () => ({ p: r() - 0.5, day: int(Math.max(1, s.day - 40), s.day) })));
	s.ledger = some(C.PORT_IDS, () => some(C.GOOD_IDS, () => ({ sell: int(1, 999), day: int(1, s.day), source: pick(['seen', 'rumor']) })));
	s.rumors = Array.from({ length: int(0, 8) }, () => ({ templateId: pick(C.RUMOR_IDS), portId: pick(C.PORT_IDS), goodId: pick([null, ...C.GOOD_IDS]), catId: pick([null, ...C.CATEGORY_IDS]), price: pick([null, 7]), qty: pick([null, 3]), fairDay: pick([null, 30]), day: s.day, expires: s.day + 9 }));
	s.contracts = Array.from({ length: int(0, 3) }, (_, i) => ({ contractId: `lantern_wharf|3|${i}`, templateId: pick(['contract_deliver', 'contract_procure', 'contract_rush']), fromPortId: pick(C.PORT_IDS), toPortId: pick(C.PORT_IDS), goodId: pick(C.GOOD_IDS), qty: 2, slots: 2, sealed: true, rewardCoin: 95, trustDelta: 3, due: s.day + int(0, 9) }));
	s.takenOffers = { board: int(0, 99), ids: ['lantern_wharf|3|0'] };
	s.debts = some(C.PORT_IDS, () => ({ principal: 100, amount: 110, due: s.day + 5, latePenalties: 0, day: s.day }));
	C.QUEST_IDS.forEach((id, i) => { s.quests[id] = { state: i < done ? 'done' : i === done ? 'active' : 'locked', steps: { s1: i < done ? questData.QUESTS[id].steps.s1?.target ?? 1 : 0, s2: i < done ? questData.QUESTS[id].steps.s2?.target ?? 0 : 0 } }; });
	s.ending = done === 6 ? pick(['fight', 'pact']) : null;
	s.flags = { metRaider: r() < 0.5, bossMet: r() < 0.5, pactReady: r() < 0.5, seenHeavyHint: r() < 0.5 };
	s.losses = { cutter: int(0, 9), boss: int(0, 9) };
	s.portId = pick(C.PORT_IDS.filter(id => ports.isOpen(s, id)));
	return s;
}

describe('save text', () => {
	test('1,000 random campaigns come back the same, each under 20 KB', () => {
		const r = random(5);
		let largest = 0;
		for (let i = 0; i < 1000; i++) {
			const s = anyState(r), copy = structuredClone(s);
			assert.deepEqual(checkInvariants(s), [], 'the fixture itself must be sound');
			const text = save.serialize(s), back = save.deserialize(text);
			assert.deepEqual(s, copy, 'serialize changed its input');
			assert.equal(back.status, 'ok');
			assert.deepEqual(back.state, copy);
			largest = Math.max(largest, Buffer.byteLength(text));
		}
		assert.ok(largest < 20 * 1024, `${largest} bytes`);
	});
	test('faint pressure survives a reload, so quotes stay the same to the coin', { skip: market.STUB && 'needs stream 3' }, () => {
		const quotes = s => C.GOOD_IDS.flatMap(g => [1, 18].map(n => [market.quoteBuy(s, g, n), market.quoteSell(s, g, n)]));
		for (const [name, p, age] of [['decayed', 0.1, 60], ['from today', 0.0004, 0]]) for (const sign of [1, -1]) for (let day = 61; day <= 89; day++) {
			const s = { ...fresh(day), day, coins: 1e6, cargo: Object.fromEntries(C.GOOD_IDS.map(g => [g, { qty: 18, cost: 900 }])) };
			s.pressure = { [s.portId]: Object.fromEntries(C.GOOD_IDS.map(g => [g, { p: sign * p, day: day - age }])) };
			const now = Math.abs(market.pressureAt(s, s.portId, 'fish_sauce'));
			assert.ok(now > 0 && now < 0.001, `${name}: ${now}`);
			const back = JSON.parse(save.serialize(s));
			assert.deepEqual(back.pressure, s.pressure);
			assert.deepEqual(quotes(back), quotes(s), `${name}, day ${day}`);
		}
	});
	test('broken text: cut, wrong types, unknown IDs, other versions; never throws', () => {
		const text = save.serialize(fresh()), bad = ['', ' ', 'null', '[]', '5', '"x"', '{}', '{"v":1}', 'NaN', '['.repeat(2e5), '{"__proto__":{"v":1}}'];
		for (let i = 0; i < 120; i++) bad.push(text.slice(0, Math.floor(text.length * i / 120)));
		const spoil = change => { const s = JSON.parse(text); change(s); bad.push(JSON.stringify(s)); };
		for (const key of ['seed', 'captainId', 'coins', 'day', 'portId', 'shipId', 'cargo', 'contracts']) { spoil(s => { delete s[key]; }); spoil(s => { s[key] = null; }); spoil(s => { s[key] = 'zzz'; }); spoil(s => { s[key] = -1; }); }
		for (const key of ['flags', 'losses', 'rumors', 'takenOffers', 'quests', 'tutorialOff', 'trust', 'debts']) for (const v of [null, 5, 'x', [[]]]) spoil(s => { s[key] = v; });
		for (const v of [99, 2, 0, -1, 1.5, '1', null]) spoil(s => { s.v = v; });
		spoil(s => { s.quests.q_ch1_01 = null; });
		spoil(s => { s.quests.q_ch1_01.state = 'zzz'; });
		spoil(s => { s.voyage = {}; });
		assert.ok(bad.length >= 200, `${bad.length} texts`);
		for (const b of bad) assert.deepEqual(save.deserialize(b), { status: 'broken', state: null }, b.slice(0, 80));
		assert.deepEqual(save.deserialize(null), { status: 'none', state: null });
	});
	test('repairs what DATA_SCHEMA section 5 lists', () => {
		const s = fresh(), old = JSON.parse(save.serialize(s));
		for (const key of ['flags', 'losses', 'tutorialOff', 'takenOffers', 'rumors', 'quests']) delete old[key];
		assert.deepEqual(save.deserialize(JSON.stringify(old)).state, s);
		const part = JSON.parse(save.serialize(s));
		delete part.flags.seenHeavyHint;
		part.quests.q_ch9_01 = { state: 'active', steps: {} };
		delete part.quests.q_ch2_02;
		assert.deepEqual(save.deserialize(JSON.stringify(part)).state, s);
		// The quest that was open is gone: the first unfinished one opens.
		const lost = JSON.parse(save.serialize(s));
		lost.quests.q_ch1_01.state = 'done';
		delete lost.quests.q_ch1_02;
		assert.equal(save.deserialize(JSON.stringify(lost)).state.quests.q_ch1_02.state, 'active');
	});
	test('migrate climbs one version at a time and refuses unknown or newer ones', () => {
		assert.deepEqual([{ v: 1, a: 2 }, { v: 2 }, { v: 0 }, {}, null, 'x'].map(save.migrate), [{ v: 1, a: 2 }, null, null, null, null, null]);
		const steps = { 1: s => ({ ...s, b: s.a + 1 }), 2: s => ({ ...s, c: s.b * 2 }) }, raw = { v: 1, a: 1 };
		assert.deepEqual(save.climb(raw, steps, 3), { v: 3, a: 1, b: 2, c: 4 });
		assert.deepEqual([raw, save.climb({ v: 1 }, {}, 2)], [{ v: 1, a: 1 }, null]);
	});
	test('a state at sea is never written', () => assert.throws(() => save.serialize({ ...fresh(), voyage: {} })));
	test('settings and best, field by field', () => {
		const all = { sound: false, haptics: false, reducedMotion: true, shortcuts: false };
		assert.deepEqual(save.parseSettings(JSON.stringify(all)), all);
		for (const junk of [null, '', '{', '[]', '5', 'null', '{"sound":"no","haptics":1,"reducedMotion":3,"x":true}']) assert.deepEqual(save.parseSettings(junk), save.DEFAULT_SETTINGS);
		assert.deepEqual(save.parseSettings('{"sound":false,"shortcuts":"x"}'), { ...save.DEFAULT_SETTINGS, sound: false });
		assert.deepEqual([null, '', 'x', '-5', '1.5', '1e999', '{}', '1234', '99999999999'].map(save.parseBest), [0, 0, 0, 0, 0, 0, 0, 1234, goods.BEST_CAP]);
	});
});

/** A tab: the same backend, a new store. */
const tab = backend => { const bus = createBus(), heard = []; bus.on('*', e => heard.push(e)); return { store: createStore({ storage: createStorage(() => backend), bus }), heard }; };

describe('save timing through the real store', () => {
	const need = [market, voyage, encounter, routes, quests, battle, ports].some(m => m.STUB) && 'needs streams 3, 4, 5, 8, 10';
	test('a bad, newer or full storage never loses the text that is there', () => {
		const good = save.serialize(fresh());
		for (const text of ['{cut', JSON.stringify({ ...JSON.parse(good), v: 99 })]) {
			const backend = memoryBackend({ [KEYS.save]: text }), { store } = tab(backend);
			assert.deepEqual([store.peekSave().status, store.continueSave(), store.getState(), backend.getItem(KEYS.save)], ['broken', false, null, text]);
			store.dispatch({ type: 'campaign.start', captainId: 'captain_mai', seed: 1 });
			assert.equal(store.peekSave().status, 'ok', 'a new voyage replaces it');
		}
		const backend = memoryBackend({ [KEYS.save]: good }), full = { ...backend, setItem() { throw new Error('full'); } }, { store, heard } = tab(full);
		assert.equal(store.continueSave(), true);
		assert.equal(store.dispatch({ type: 'campaign.start', captainId: 'captain_khoi', seed: 2 }).ok, true);
		assert.deepEqual([backend.getItem(KEYS.save), store.saveOk(), heard.filter(e => e.type === 'saveFailed').length], [good, false, 1]);
	});
	test('reload at every leg and cast off again: same days, fee, enemy and evade; the save changes only in port', { skip: need }, () => {
		const legs = new Set(), r = random(11);
		for (let seed = 1; seed <= 40; seed++) {
			// The sea is calm until q_ch1_02 is done, so the campaign starts after it.
			const midway = createCampaign({ captainId: C.CAPTAIN_IDS[seed % 3], seed }), backend = memoryBackend(), { store } = tab(backend);
			for (const id of ['q_ch1_01', 'q_ch1_02']) midway.quests[id] = { state: 'done', steps: Object.fromEntries(Object.entries(questData.QUESTS[id].steps).map(([k, step]) => [k, step.target])) };
			midway.quests.q_ch1_03.state = 'active';
			backend.setItem(KEYS.save, save.serialize(midway));
			assert.equal(store.continueSave(), true);
			for (let trip = 0; trip < 3; trip++) {
				const cast = legalActions(store.getState()).filter(a => a.type === 'voyage.castOff');
				if (!cast.length) break;
				const action = cast[Math.floor(r() * cast.length)], port = store.getState(), choice = ['enc_evade', 'enc_fight', 'enc_parley'][seed % 3];
				const play = s => {
					const log = [s.dispatch(action).events], stopped = [backend.getItem(KEYS.save)];
					while (s.getState().voyage) {
						legs.add(s.getState().voyage.leg);
						const list = legalActions(s.getState()), next = list.find(a => a.choiceId === choice) ?? list.find(a => a.type !== 'encounter.jettison');
						assert.ok(next, `stuck at ${s.getState().voyage.leg}`);
						log.push(s.dispatch(next).events);
						if (s.getState().voyage && !s.getState().ending) stopped.push(backend.getItem(KEYS.save));
					}
					return { log, stopped };
				};
				const one = play(store);
				for (const text of one.stopped) assert.deepEqual(JSON.parse(text), JSON.parse(save.serialize(port)), 'the save at sea is the port before casting off');
				const landed = store.getState(), after = backend.getItem(KEYS.save);
				assert.deepEqual(save.deserialize(after).state, JSON.parse(save.serialize(landed)));
				backend.setItem(KEYS.save, one.stopped[0]);
				const again = tab(backend).store;
				assert.equal(again.continueSave(), true);
				assert.deepEqual(play(again).log, one.log);
				backend.setItem(KEYS.save, after);
			}
		}
		for (const leg of ['sailing', 'encounter', 'battle', 'result']) assert.ok(legs.has(leg), `never reached ${leg}`);
	});
	test('the ending is saved the moment it is decided, already docked', { skip: need }, () => {
		const s = fresh();
		C.QUEST_IDS.forEach((id, i) => { s.quests[id].state = i < 5 ? 'done' : 'active'; });
		for (const id of C.PORT_IDS) s.trust[id] = 60;
		s.flags = { metRaider: true, bossMet: true, pactReady: true, seenHeavyHint: true };
		s.voyage = { routeId: 'lantern_wharf__agar_bay', fromPortId: 'lantern_wharf', toPortId: 'agar_bay', landPortId: 'agar_bay', days: 3, phaseId: 'phase_south_wind', leg: 'encounter', towed: false, turnedBack: false,
			encounter: { enemyId: C.BOSS_ID, isBoss: true, script: 'boss', hullMul: 1, day: 2, droppedSlots: 0, choiceId: null, outcome: null } };
		const settled = dispatch(s, { type: 'encounter.settle' });
		assert.equal(settled.ok, true, settled.reason);
		assert.equal(settled.state.ending, 'pact');
		let end = settled.state;
		assert.ok(end.voyage, 'the scene still plays at sea');
		while (end.voyage) end = dispatch(end, { type: end.voyage.leg === 'result' ? 'voyage.resume' : 'voyage.arrive' }).state;
		assert.deepEqual(settled.persist, end);
		assert.equal(end.portId, 'agar_bay');
		assert.equal(save.deserialize(save.serialize(settled.persist)).status, 'ok');
	});
	test('best only grows over random trade and keeps a plain number', { skip: need }, () => {
		const backend = memoryBackend(), { store } = tab(backend), r = random(3);
		store.dispatch({ type: 'campaign.start', captainId: 'captain_mai', seed: 3 });
		let top = 0, trips = 0;
		for (let i = 0; i < 6000 && trips < 200; i++) {
			const list = legalActions(store.getState()), action = list[Math.floor(r() * list.length)];
			const done = store.dispatch(action);
			assert.equal(done.ok, true, JSON.stringify(action));
			if (action.type === 'voyage.arrive') trips++;
			const text = backend.getItem(KEYS.best), n = text === null ? 0 : Number(text);
			assert.ok(n >= top && n <= goods.BEST_CAP && (text === null || /^[1-9]\d*$/.test(text)), `${text} after ${top}`);
			top = n;
		}
		assert.equal(trips, 200);
	});
	test('settings: one event a change, none without a change, kept after a reload', () => {
		const backend = memoryBackend(), bus = createBus(), heard = [], open = () => createSettings({ storage: createStorage(() => backend), bus });
		bus.on('settingsChanged', e => heard.push(e));
		const s = open();
		for (const key of Object.keys(save.DEFAULT_SETTINGS)) {
			const count = heard.length, to = !s.get()[key];
			s.set({ [key]: to });
			s.set({ [key]: to });
			assert.equal(heard.length, count + 1, key);
			assert.equal(open().get()[key], to);
		}
	});
});

test('shell text: seven languages, French spacing, no Thai full stop; digit keys follow the screen', () => {
	assert.equal(Object.keys(shell).length, 17);
	for (const [key, row] of Object.entries(shell)) {
		assert.equal(row.length, 7, key);
		assert.doesNotMatch(row[3], /[^\u00a0\u202f][:!?]/, key);
		assert.doesNotMatch(row[4], /\.$/, key);
	}
	assert.deepEqual(['screen_port', 'screen_encounter', 'screen_battle'].map(digitKeys), ['1–5', '1–3', '1–6']);
});

const start = await launch().catch(() => null);
await start?.close();
describe('screens in the browser', { skip: !start && 'no Chromium browser' }, () => {
	let browser, site;
	before(async () => { browser = await launch(); site = await serve(); });
	after(async () => { await browser.close(); await site.close(); });
	const at = async (query, size, before) => {
		const page = await browser.page({ width: size?.[0], height: size?.[1], before });
		await page.goto(`${site.origin}${GAME_URL}?${query}`);
		assert.ok(await page.until(query.includes('debug=1') ? 'window.__hh && __hh.ready.then(() => true)' : 'document.querySelector("[data-screen]") !== null'));
		return page;
	};
	const by = action => `document.querySelector('[data-overlay] [data-action="${action}"], [data-screen] [data-action="${action}"]')`;
	const shown = page => page.eval('document.querySelector("[data-screen]").dataset.screen');
	const clean = page => assert.deepEqual(page.problems, []);
	const saved = page => page.eval(`localStorage.getItem('${KEYS.save}')`);

	test('five frames, seven languages and 40% longer text: no side scroll, targets of 44 px, main button in view', async () => {
		const bad = [];
		for (const size of FRAMES) for (const lang of [...C.LANGS, 'en&pseudo=1']) {
			const page = await at(`debug=1&seed=1&fx=0&screen=screen_port&lang=${lang}`, size);
			for (const id of ['screen_title', 'screen_captain_select', 'overlay_almanac', 'overlay_settings']) {
				await page.eval(id.startsWith('screen') ? `void __hh.goTo('${id}')` : `(__hh.goTo('screen_title'), __hh.dispatch({ type: 'campaign.start', captainId: 'captain_mai', seed: 1 }), document.querySelectorAll('[data-overlay]').forEach(e => e.remove()), void __hh.openOverlay('${id}'))`);
				await sleep(40);
				const found = await page.eval(`(() => {
					const root = document.querySelector('[data-${id.startsWith('screen') ? 'screen' : 'overlay'}="${id}"]'), out = [];
					if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
					for (const e of [root, ...root.querySelectorAll('*')]) {
						if (e.closest('.pic, .btn-text > [hidden]') || e.clientWidth <= 1) continue; // 1 px = heading for screen readers
						if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(e.className + ' overflows by ' + (e.scrollWidth - e.clientWidth));
					}
					for (const e of root.querySelectorAll('button')) {
						const r = e.getBoundingClientRect();
						if (!r.width) continue;
						if (r.width < 43.9 || r.height < 43.9) out.push(e.dataset.action + ' is ' + r.width + 'x' + r.height);
						if (e.classList.contains('btn--primary') && (r.top < 0 || r.bottom > innerHeight + .5 || !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))) out.push('main button out of view');
					}
					return out;
				})()`);
				if (found.length) bad.push(`${id} ${size.join('x')} ${lang}: ${found.join('; ')}`);
			}
			clean(page);
			await page.close();
		}
		assert.deepEqual(bad, []);
	});
	test('title: no save, a save, two steps, and going back keeps the save', async () => {
		const page = await at('lang=en');
		await page.eval('localStorage.clear()');
		await page.goto(`${site.origin}${GAME_URL}?lang=en`);
		await page.until(by('new-game'));
		assert.deepEqual(await page.eval(`[${by('continue')}.hidden, ${by('new-game')}.className, document.activeElement === document.body, document.querySelector('.title-best').hidden]`), [true, 'btn btn--primary', true, true]);
		await page.click(by('new-game'));
		assert.equal(await shown(page), 'screen_captain_select');
		await page.click(by('begin'));
		await page.until('document.querySelector("[data-screen]").dataset.screen === "screen_port"');
		const text = await saved(page);
		assert.equal(save.deserialize(text).state.captainId, 'captain_mai');
		await page.goto(`${site.origin}${GAME_URL}?lang=en`);
		await page.until(by('continue'));
		assert.match(await page.eval(`${by('continue')}.innerText`), /^Continue\s+Lantern Wharf · Day 1$/);
		await page.click(by('new-game'));
		assert.equal(await shown(page), 'screen_title');
		assert.ok((await page.eval(`${by('new-game')}.innerText`)).includes(shell['shell.new_game_warn'][0]));
		await sleep(400); // the rest of a double press does not confirm
		await page.click(by('new-game'));
		assert.equal(await shown(page), 'screen_captain_select');
		await page.key('Escape');
		assert.deepEqual([await shown(page), await saved(page)], ['screen_title', text]);
		await page.click(by('continue'));
		assert.equal(await shown(page), 'screen_port');
		clean(page);
		await page.close();
	});
	test('title: a broken or newer save is named, kept, and replaced only by a new voyage', async () => {
		for (const text of ['{broken', JSON.stringify({ ...fresh(), v: 99 })]) {
			const page = await at('lang=en', undefined, `if (!sessionStorage.put) { sessionStorage.put = 1; localStorage.clear(); localStorage.setItem('${KEYS.save}', ${JSON.stringify(text)}); }`);
			assert.deepEqual(await page.eval(`[document.querySelector('.title-broken').hidden, ${by('continue')}.hidden]`), [false, true]);
			await page.click(by('new-game'));
			assert.deepEqual([await shown(page), await saved(page)], ['screen_captain_select', text]);
			await page.click(by('begin'));
			assert.equal(save.deserialize(await saved(page)).status, 'ok');
			clean(page);
			await page.close();
		}
	});
	test('storage that throws: play goes on and settings say so', async () => {
		const page = await at('lang=en', undefined, "Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } })");
		await page.click(by('new-game'));
		await page.click(by('begin'));
		await page.until('document.querySelector("[data-screen]").dataset.screen === "screen_port"');
		await page.eval('document.querySelector(\'.status [data-action="settings"]\').click()');
		assert.equal(await page.eval('document.querySelector(".saved.is-failed").textContent'), TEXT.common['common.save_failed'][0]);
		await page.click(by('to-title'));
		assert.deepEqual([await shown(page), await page.eval(`${by('continue')}.hidden`)], ['screen_title', true]);
		clean(page);
		await page.close();
	});
	test('captains by mouse and by keyboard, with the numbers of data/captains.js', { skip: captains.STUB && 'needs stream 10' }, async () => {
		for (const [i, id] of C.CAPTAIN_IDS.entries()) for (const mouse of [true, false]) {
			const page = await at('debug=1&seed=5&lang=en&screen=screen_captain_select');
			if (mouse) await page.click(`document.querySelector('[data-value="${id}"]')`);
			else {
				await page.key('ArrowRight'); // first touch: the page takes the focus only now
				await page.eval('document.querySelector(\'[role="radio"][tabindex="0"]\').focus()');
				await page.key('Home');
				for (let n = 0; n < i; n++) await page.key('ArrowRight');
			}
			const text = await page.eval('document.querySelector(".captain.is-on").innerText');
			assert.ok(text.includes(TEXT.story[`story.captain.${id}`][0].replaceAll('{n}', captains.CAPTAINS[id].percent)), text);
			assert.ok(text.includes(TEXT.names[`name.${captains.CAPTAINS[id].skillId}`][0]), text);
			assert.equal(await page.eval('document.querySelectorAll(\'[aria-checked="true"]\').length'), 1);
			if (mouse) await page.click(by('begin'));
			else {
				await page.key('Enter');
				assert.equal(await page.eval('document.activeElement.dataset.action'), 'begin');
				assert.equal(await shown(page), 'screen_captain_select', 'the same press does not start the game');
				await page.eval('document.activeElement.click()');
			}
			assert.deepEqual(await page.eval('[__hh.getState().captainId, __hh.getState().seed]'), [id, 5]);
			clean(page);
			await page.close();
		}
	});
	test('captains: a double or held Enter, or Space, never starts the game or touches the old save; a calm second Enter does', async () => {
		const old = save.serialize({ ...fresh(), day: 40 });
		for (const code of ['Enter', 'NumpadEnter', 'Space', 'held']) {
			const page = await at('lang=en', undefined, `if (!sessionStorage.put) { sessionStorage.put = 1; localStorage.setItem('${KEYS.save}', ${JSON.stringify(old)}); }`);
			await page.click(by('new-game'));
			await sleep(400); // the confirming press has to be a calm one too
			await page.click(by('new-game'));
			assert.equal(await page.eval('document.activeElement.getAttribute("role")'), 'radio');
			await sleep(450);
			const press = { code: code === 'held' ? 'Enter' : code, key: code === 'Space' ? ' ' : 'Enter', text: code === 'Space' ? ' ' : '\r', windowsVirtualKeyCode: code === 'Space' ? 32 : 13 };
			const down = autoRepeat => page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', autoRepeat, ...press }), up = () => page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...press });
			if (code === 'held') { for (let i = 0; i < 12; i++) { await down(i > 0); await sleep(50); } await up(); }
			else for (let i = 0; i < 3; i++) { await down(false); await up(); await sleep(60); }
			await sleep(150);
			assert.deepEqual([await shown(page), await saved(page) === old], ['screen_captain_select', true], `${code} started a campaign`);
			assert.equal(await page.eval('document.activeElement.dataset.action ?? document.activeElement.getAttribute("role")'), code === 'Space' ? 'radio' : 'begin');
			if (code !== 'Space') {
				await sleep(400);
				await down(false);
				await up();
				assert.ok(await page.until('document.querySelector("[data-screen]").dataset.screen === "screen_port"'), `${code}: a calm press starts`);
				assert.equal(save.deserialize(await saved(page)).state.day, 1);
			}
			clean(page);
			await page.close();
		}
	});
	test('settings: each switch works at once, is written once and survives a reload', async () => {
		const page = await at('lang=en');
		await page.eval('localStorage.clear()');
		await page.goto(`${site.origin}${GAME_URL}?lang=en`);
		await page.until(by('settings'));
		await page.click(by('settings'));
		assert.deepEqual(await page.eval(`[${by('to-title')}?.hidden, document.querySelector('.saved').hidden, document.querySelector('.sheet-go .btn--primary').innerText]`), [true, true, 'Close']);
		const read = () => page.eval(`JSON.parse(localStorage.getItem('${KEYS.settings}'))`), want = { ...save.DEFAULT_SETTINGS };
		for (const [action, field, to] of [['sound', 'sound', false], ['haptics', 'haptics', false], ['reduced_motion', 'reducedMotion', true], ['shortcuts', 'shortcuts', false]]) {
			if (await page.eval(`${by(action)}.hidden`)) continue;
			await page.click(by(action));
			want[field] = to;
			assert.deepEqual(await read(), want);
			assert.equal(await page.eval(`${by(action)}.getAttribute('aria-checked')`), String(to));
		}
		assert.deepEqual(await page.eval('[document.documentElement.hasAttribute("data-still"), document.documentElement.hasAttribute("data-no-shortcuts"), document.querySelector(".key-list").hidden]'), [true, true, true]);
		assert.equal(await page.eval('getComputedStyle(document.querySelector(".title-boat")).animationName'), 'none');
		await page.goto(`${site.origin}${GAME_URL}?lang=en`);
		await page.until(by('settings'));
		await page.click(by('settings'));
		assert.deepEqual(await page.eval(`['sound', 'reduced_motion', 'shortcuts'].map(a => document.querySelector('[data-overlay] [data-action="' + a + '"]').getAttribute('aria-checked'))`), ['false', 'true', 'false']);
		await page.key('Escape');
		await sleep(400);
		assert.equal(await page.eval('document.querySelector("[data-overlay]")'), null);
		await page.eval('localStorage.clear()');
		clean(page);
		await page.close();
	});
	test('settings: a double click on a switch never changes another one; only shortcuts moves its neighbours', async () => {
		const bad = [], fields = { sound: 'sound', haptics: 'haptics', reduced_motion: 'reducedMotion', shortcuts: 'shortcuts' };
		for (const size of FRAMES) for (const from of ['screen_port', 'screen_title']) {
			const page = await at(`debug=1&seed=1&lang=en&screen=${from}&overlay=overlay_settings`, size);
			await sleep(400);
			const places = () => page.eval(`JSON.stringify([...document.querySelectorAll('[data-overlay="overlay_settings"] button')].map(e => Math.round(e.getBoundingClientRect().top)))`);
			for (const action of [...Object.keys(fields), 'shortcuts']) {
				const node = `document.querySelector('[data-overlay="overlay_settings"] [data-action="${action}"]')`;
				if (await page.eval(`${node}.hidden`)) continue;
				const spot = await page.eval(`(() => { const e = ${node}; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.right - 30, r.y + r.height / 2]; })()`);
				const before = await places(), count = await page.eval('__hh.events.length');
				const press = async clickCount => { for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x: spot[0], y: spot[1], button: 'left', clickCount }); };
				const settings = () => page.eval(`JSON.stringify(__hh.events.filter(e => e.type === 'settingsChanged').at(-1)?.settings ?? ${JSON.stringify(save.DEFAULT_SETTINGS)})`).then(JSON.parse);
				const was = await settings();
				await press(1);
				await sleep(60);
				const now = await places();
				if (action !== 'shortcuts' && now !== before) bad.push(`${size.join('x')} ${from}: ${action} moves its neighbours`);
				await press(2);
				await sleep(60);
				const is = await settings(), other = Object.values(fields).filter(f => f !== fields[action] && is[f] !== was[f]), events = await page.eval(`__hh.events.slice(${count}).filter(e => e.type === 'settingsChanged').length`);
				if (other.length) bad.push(`${size.join('x')} ${from}: ${action} also changed ${other}`);
				if (action === 'shortcuts' && (events !== 1 || is.shortcuts === was.shortcuts)) bad.push(`${size.join('x')} ${from}: shortcuts ${was.shortcuts} to ${is.shortcuts} in ${events} changes`);
				await sleep(400);
			}
			// A calm press works again.
			const last = await page.eval('__hh.events.length');
			await page.click('document.querySelector(\'[data-overlay="overlay_settings"] [data-action="sound"]\')');
			assert.equal(await page.eval(`__hh.events.slice(${last}).filter(e => e.type === 'settingsChanged').length`), 1);
			clean(page);
			await page.close();
		}
		assert.deepEqual(bad, []);
	});
	test('almanac: opened with W, focus on close, day unchanged, focus returns to the wind strip', async () => {
		const page = await at('debug=1&seed=1&lang=en&screen=screen_port');
		await page.eval('__hh.setState({ ...__hh.getState(), day: 12 })');
		await page.eval('document.querySelector(\'[data-tut="wind"]\').focus()');
		await page.key('KeyW');
		assert.equal(await page.eval('document.activeElement.dataset.action'), 'close');
		assert.equal(await page.eval('document.querySelector("[data-overlay=overlay_almanac] h2").textContent'), 'Almanac · Day 12');
		assert.deepEqual(await page.eval('[...document.querySelectorAll(".phase h3")].map(e => e.textContent)'), ['North Wind Now', 'Storm Season in 9 days', 'South Wind in 17 days']);
		assert.deepEqual(await page.eval('[document.querySelectorAll(".ring i").length, [...document.querySelectorAll(".ring i")].findIndex(e => e.className === "is-today")]'), [28, 11]);
		await page.key('KeyW');
		assert.deepEqual(await page.eval('[document.activeElement.dataset.tut ?? document.activeElement.tagName, __hh.getState().day]'), ['wind', 12]);
		clean(page);
		await page.close();
	});
	test('almanac at sea shows the day of the wind strip, not the day of departure', async () => {
		const page = await at('debug=1&seed=1&lang=en&screen=screen_voyage');
		const days = await page.eval(`import('/playable/haggle-harbor/ui/frame.js').then(async frame => {
			void __hh.openOverlay('overlay_settings'); // holds the ship still
			frame.showDay(11);
			void __hh.openOverlay('overlay_almanac');
			const root = document.querySelector('[data-overlay="overlay_almanac"]');
			return [__hh.getState().day, frame.shownDay(), document.querySelector('[data-tut="wind"]').getAttribute('aria-label').split(' · ')[0], root.querySelector('h2').textContent, root.querySelector('.is-now h3').textContent, [...root.querySelectorAll('.ring i')].findIndex(e => e.className === 'is-today')];
		})`);
		assert.deepEqual(days, [1, 11, 'Day 11', 'Almanac · Day 11', 'North Wind Now', 10]);
		clean(page);
		await page.close();
	});
});
