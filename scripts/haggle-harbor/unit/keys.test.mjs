// Owned by QA. S1-1, pure half: UI_COMPONENTS section 4. The Escape cases also run in e2e/nav.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../lib/paths.mjs';

const keys = await load('core/keys.js');
const { DOCK_SCREENS } = await load('core/ids.js');
const at = (screenId, more = {}) => ({ screenId, overlayId: null, dock: ['screen_port', ...DOCK_SCREENS].includes(screenId), shortcuts: true, ...more });
const kind = (code, where) => keys.keyMeaning(code, where)?.kind ?? null;
const index = (code, where) => keys.keyMeaning(code, where)?.index;

test('S1-1 digits: dock, choices, stances and skills', () => {
	assert.ok(!keys.STUB, 'core/keys.js is still a stub');
	for (const screen of ['screen_port', ...DOCK_SCREENS]) for (const n of [1, 2, 3, 4, 5]) for (const row of ['Digit', 'Numpad']) assert.equal(kind(`${row}${n}`, at(screen)), 'dock', `${screen} ${n}`);
	const run = (screen, count) => Array.from({ length: count }, (_, i) => index(`Digit${i + 1}`, at(screen)));
	for (const [screen, count] of [['screen_port', 5], ['screen_encounter', 3], ['screen_battle', 6]]) {
		const found = run(screen, count);
		assert.deepEqual(found.map(i => i - found[0]), found.map((_, i) => i), `${screen}: ${found}`);
	}
	for (const n of [1, 2, 3]) assert.equal(kind(`Digit${n}`, at('screen_encounter')), 'pick');
	for (const n of [1, 2, 3, 4, 5, 6]) assert.equal(kind(`Digit${n}`, at('screen_battle')), 'pick');
	assert.equal(kind('Digit4', at('screen_encounter')), null);
	assert.equal(kind('Digit6', at('screen_port')), null);
	assert.equal(kind('Digit1', at('screen_title')), null);
});
test('S1-1 letters', () => {
	assert.ok(!keys.STUB, 'core/keys.js is still a stub');
	assert.equal(kind('KeyJ', at('screen_battle')), 'jettison');
	assert.equal(kind('KeyJ', at('screen_encounter')), 'jettison');
	assert.equal(kind('KeyJ', at('screen_port')), null);
	assert.equal(kind('KeyF', at('screen_battle')), 'speed');
	assert.equal(kind('KeyF', at('screen_port')), null);
	assert.equal(kind('KeyL', at('screen_market')), 'ledger');
	assert.equal(kind('KeyL', at('screen_battle')), null);
	assert.equal(kind('KeyW', at('screen_voyage')), 'almanac');
	assert.equal(kind('KeyW', at('screen_battle')), null);
	assert.equal(kind('KeyP', at('screen_battle')), 'settings');
	assert.equal(kind('KeyP', at('screen_title')), null);
});
test('S1-1 shortcuts off leaves only Escape', () => {
	assert.ok(!keys.STUB, 'core/keys.js is still a stub');
	for (const code of ['Digit1', 'Numpad3', 'KeyJ', 'KeyF', 'KeyL', 'KeyW', 'KeyP']) for (const screen of ['screen_port', 'screen_battle', 'screen_encounter']) assert.equal(kind(code, at(screen, { shortcuts: false })), null, `${code} ${screen}`);
	assert.equal(kind('Escape', at('screen_port', { shortcuts: false })), 'escape');
});
