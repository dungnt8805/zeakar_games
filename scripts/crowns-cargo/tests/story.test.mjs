// The shared story engine: chapter 2 must be the same as before, step by step. node --test scripts/crowns-cargo/tests/story.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { BEATS, FIRST, KALFAS } from './story2.old.mjs';
import estrela from '../../../public/playable/crowns-cargo/data/tale.estrela.js';
import tale from '../../../public/playable/crowns-cargo/i18n/story2.en.js';
import * as old from './story2.old.mjs';
import * as neu from './story.engine.mjs';

const PORTS = ['lisbon', 'seville', 'london', 'amsterdam', 'venice', 'havana', 'veracruz', 'cartagena', 'salvador'];
const freeze = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } return x; }; // a rule that writes into its story would throw
const same = (name, ...args) => { args.forEach(freeze); const a = old[name](...args), b = neu[name](...args); if (!isDeepStrictEqual(a, b)) assert.deepStrictEqual(b, a, `${name} ${JSON.stringify(args)}`); return a; };

test('every state that chapter 2 can reach, and every move from it, is the same in both engines', () => {
	const seen = new Map(), queue = [same('newStory2')];
	const HERE = PORTS.flatMap(at => [{}, { clocks: 1 }, { clocks: 3, wine: 9 }].flatMap(cargo => [0, 11, 40].map(free => ({ at, cargo, free }))));
	const keys = Object.values(BEATS).flatMap(b => Object.keys(b.choice.options));
	while (queue.length) {
		const s = queue.pop(), id = JSON.stringify(s);
		if (seen.has(id) || s.tries > 4) continue;
		seen.set(id, s);
		const next = [same('read', s), same('turned', s), same('show', s), same('readStory2', s)];
		for (const r of [{}, { sunk: ['escort'] }, { sunk: ['kalfas'] }, { boarded: ['kalfas'] }]) next.push(same('fought', s, r));
		for (const at of PORTS) { next.push(same('arrived', s, { at })); same('meeting2', s, { to: at }); for (const good of ['wine', 'sugar', 'clocks']) for (const n of [0, 5, 50]) next.push(same('sold', s, { at, good, n })); }
		same('keepsakes', s); same('rewardOf', s);
		for (const here of HERE) {
			same('business2', s, here); same('step2', s, here); next.push(same('accept2', s, here));
			for (const key of [...keys.filter(k => s.id !== 'done' && BEATS[s.id].choice.options[k]), 'nonsense', undefined]) { same('stopped', s, key, here); for (const f of ['choose', 'report']) { const done = same(f, s, key, here); if (done) next.push(done.story); } }
		}
		queue.push(...next);
	}
	assert.ok(seen.size > 500, `only ${seen.size} states`);
	console.log(`${seen.size} states compared`);
});
test('broken saves are read in the same way', () => {
	const ids = [...Object.keys(BEATS), 'done', 'toString', undefined], stages = ['offer', 'choose', 'active', 'report', 'done', 7], cards = [null, 'start', ...Object.keys(BEATS), 'end', 'x'];
	for (const id of ids) for (const stage of stages) for (const card of cards) for (const sold of [undefined, -3, 3, 99, 'x']) for (const chosen of [undefined, { chairs: 'own', wake: 'rook' }, { chairs: 'x', moves: 'stay' }]) same('readStory2', { id, stage, card, sold, chosen, tries: 2, met: 1 });
	for (const bad of [null, undefined, 5, {}, []]) same('readStory2', bad);
});
test('the options say the same, and the data is the same', () => {
	const fill = (vars, key) => ['does', 'done'].map(x => tale[`pick.${key}.${x}`].replace(/\{(\w+)\}/g, (_, name) => vars[name]));
	for (const [id, b] of Object.entries(BEATS)) for (const key of Object.keys(b.choice.options)) assert.deepEqual(fill(neu.pickVars(id, key), key), fill(old.pickVars(id, key), key));
	assert.equal(estrela.first, FIRST); assert.deepEqual(Object.keys(estrela.beats), Object.keys(BEATS)); assert.deepEqual(estrela.beats.wake.task.foe.ships, [KALFAS.ship, KALFAS.escort]);
});
