// Owned by QA. G1-04 and the shape half of G1-03. Run: node --test scripts/haggle-harbor/unit/contract.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doc, gameFiles, load } from '../lib/paths.mjs';

const BROWSER = ['window', 'document', 'localStorage', 'sessionStorage', 'AudioContext', 'requestAnimationFrame', 'navigator'];
for (const name of BROWSER) Object.defineProperty(globalThis, name, { configurable: true, get() { throw new Error(`${name} touched during import`); } });
const modules = {}, failed = [];
for (const file of gameFiles().filter(f => f.endsWith('.js') && f !== 'main.js')) {
	try { modules[file] = await load(file); } catch (error) { failed.push(`${file}: ${error.message}`); }
}
for (const name of BROWSER) delete globalThis[name];
const C = modules['core/catalog.js'];

test('G1-04 every module imports without touching the browser', () => assert.deepEqual(failed, []));
test('G1-03 actions, handlers and documents agree', () => {
	const listed = [...doc('tech/ARCHITECTURE.md').split('### 21 hành động')[1].split('Lý do từ chối')[0].matchAll(/^\| `([\w.]+)` \|/gm)].map(m => m[1]);
	assert.deepEqual(listed.sort(), Object.keys(C.ACTIONS).sort());
	const handlers = modules['core/game.js'].handlers();
	assert.deepEqual(Object.keys(handlers).sort(), Object.keys(C.ACTIONS).sort());
	for (const [type, handler] of Object.entries(handlers)) for (const part of ['check', 'apply', 'list']) assert.equal(typeof handler[part], 'function', `${type}.${part}`);
});
test('G1-03 events and documents agree', () => {
	const table = doc('tech/ARCHITECTURE.md').split('## 6. Bảng sự kiện')[1].split('**Tên cũ')[0];
	const listed = [...table.matchAll(/^\| (`.*?) \|/gm)].flatMap(row => [...row[1].matchAll(/`(\w+)`/g)].map(m => m[1]));
	assert.deepEqual(listed.sort(), Object.keys(C.EVENTS).sort());
});
test('G1-03 screens, overlays and tables hold every ID', () => {
	assert.deepEqual(Object.keys(modules['screens/index.js'].SCREENS), [...C.SCREEN_IDS]);
	assert.deepEqual(Object.keys(modules['screens/index.js'].OVERLAYS), [...C.OVERLAY_IDS]);
	const tables = { 'calendar.PHASES': C.PHASE_IDS, 'calendar.FAIRS': C.PORT_IDS, 'goods.GOODS': C.GOOD_IDS, 'ports.PORTS': C.PORT_IDS, 'routes.ROUTES': C.ROUTE_IDS,
		'trust.TIERS': C.TIER_IDS, 'ships.SHIPS': C.SHIP_IDS, 'ships.UPGRADES': C.UPGRADE_IDS, 'enemies.ENEMIES': C.ENEMY_IDS, 'enemies.STAGES': C.STAGE_IDS,
		'enemies.ROUTE_RISK': C.ROUTE_IDS, 'skills.STANCES': C.STANCE_IDS, 'skills.SKILLS': C.SKILL_IDS, 'captains.CAPTAINS': C.CAPTAIN_IDS, 'quests.QUESTS': C.QUEST_IDS };
	for (const [name, ids] of Object.entries(tables)) { const [file, key] = name.split('.'); assert.deepEqual(Object.keys(modules[`data/${file}.js`][key]).sort(), [...ids].sort(), name); }
});
test('shared numbers: random streams and rounding (C-15)', () => {
	const { mulberry32, rand01, fnv1a32 } = modules['core/rng.js'], { statInt, ceilE, floorE } = modules['core/round.js'];
	const next = mulberry32(12345);
	assert.deepEqual([next(), next(), next()], [0.9797282677609473, 0.3067522644996643, 0.484205421525985]);
	assert.equal(fnv1a32('1|noise|lantern_wharf|fish_sauce|2'), 3069504677);
	assert.equal(rand01('1|noise|lantern_wharf|fish_sauce|2'), 0.7511909443419427);
	assert.deepEqual([statInt(110, 0.15), statInt(170, 0.15), ceilE(190 * 1.05), floorE(-0.0000001)], [126, 195, 200, 0]);
});
