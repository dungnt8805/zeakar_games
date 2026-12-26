// "Next" for all four captains, from the first day to the last card: every line is complete, and nobody sails in circles. ADVICE_SEEDS=n plays more.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAPTAINS } from '../../../public/playable/crowns-cargo/data/captains.js';
import { campaign } from './campaign.mjs';
import { GAP, stepFault, wordsOf } from './unfilled.mjs';

const N = Number(process.env.ADVICE_SEEDS) || 12;
/** Everything a call in port can change by trade, by the story or at the shipyard. */
const goods = s => JSON.stringify([s.coins, s.cargo, s.stores, s.ships.map(x => [x.id, x.up]), s.jobs.length]);
function follow(seed, captain, rich) {
	const faults = new Set(); let trips = null, came = '', row = [], worst = [], from = '';
	const s = campaign(seed, captain, { rich, watch(state, step) {
		if (!step) return;
		const fault = stepFault(state, step); if (fault) faults.add(fault);
		if (state.trips !== trips) { trips = state.trips; came = goods(state); } // just made fast
		if (step.go !== 'map') return;
		if (row.length && state.at === from) row = row.slice(0, -1); // pirates sent us back: the same voyage once more
		from = state.at;
		row = goods(state) === came ? [...row, `day ${state.day}: ${state.at} to ${step.to}, ${step.key}, ${state.coins} coins, ${JSON.stringify(state.cargo)}`] : [];
		if (row.length > worst.length) worst = row;
	} });
	return { s, faults, worst };
}
for (const captain of Object.keys(CAPTAINS)) test(`${captain}: every line of "Next" is complete, and never more than two voyages in a row without a trade`, () => {
	for (let i = 0; i < N; i++) for (const rich of [true, false]) {
		const seed = 100000 + i * (i % 2 ? 97 : 1), { s, faults, worst } = follow(seed, captain, rich);
		assert.equal(s.log.stuck, null, `seed ${seed}`); assert.deepEqual([...faults], [], `seed ${seed}`);
		assert.ok(worst.length <= 2, `seed ${seed} ${rich ? 'rich' : 'lone'}: ${worst.length} voyages\n${worst.join('\n')}`);
	}
});
test('the games in which freeze 7 sailed to and fro between Amsterdam and London, or between London and Lisbon, with goods that nobody wanted', () => {
	for (const [seed, captain] of [[100002, 'thomas'], [100009, 'thomas'], [100070, 'thomas'], [100097, 'thomas'], [100014, 'annika'], [100017, 'annika'], [100071, 'annika']]) { const { s, worst } = follow(seed, captain, false); assert.equal(s.log.stuck, null); assert.ok(worst.length <= 2, `${captain} ${seed}: ${worst.join('\n')}`); }
});
test('the guard knows a gap when it sees one', () => {
	const app = wordsOf({ captain: 'annika', ships: [] });
	assert.ok(GAP.test(app.t('step.sellAt', { port: 'Lisbon' }))); assert.ok(!GAP.test(app.t('step.sellAt', { port: 'Lisbon', n: 5 })));
	assert.match(stepFault({ captain: 'annika', at: 'london', quest: { id: 'own' }, ships: [] }, { key: 'step.see', vars: { port: 'amsterdam' }, go: 'map', to: 'amsterdam' }) ?? '', /\{who\}/);
});
