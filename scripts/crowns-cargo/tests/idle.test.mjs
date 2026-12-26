// "Next" must never lead in circles: whole games of chapters 1 and 2, followed literally, without three voyages in a row on which nothing was bought or sold.
// Not counted, because they are not trade: a voyage for the story (the letter, the Magpie, a task of chapter 2), also when it is repeated after a lost battle.
// Some seeds are games in which freeze 5 sailed back and forth between London and Amsterdam. IDLE_SEEDS=n plays more.
import assert from 'node:assert/strict';
import test from 'node:test';
import estrela from '../../../public/playable/crowns-cargo/data/tale.estrela.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';
import { newGame } from '../../../public/playable/crowns-cargo/sys/game.js';
import { owned } from '../../../public/playable/crowns-cargo/sys/market.js';
import { playBattle } from '../../../public/playable/crowns-cargo/sys/odds.js';
import { accept, business, claim, isSale, mostOf, purchase, spare, trade, work } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { buyShip, repair, sellShip, upgrade } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { battleSetup, castOff, decide, harbour, land, meet } from '../../../public/playable/crowns-cargo/sys/voyage.js';
import { shownStep as nextStep } from '../../../public/playable/crowns-cargo/sys/guide.js'; // what the page shows

const TRADE = /^next\.(sailCargo|sailEmpty)$/;
function sail(s, to, style) {
	const v = castOff(s, to);
	if (!v.meeting) return land(s, v);
	meet(s, v);
	if (v.meeting.options.includes('guard') && style === 'sink') decide(s, 'guard');
	else if (v.meeting.kind === 'kalfas' && v.meeting.options.includes('show') && s.story2.tries > 3) decide(s, 'show');
	else { decide(s, 'fight'); decide(s, 'end', playBattle(battleSetup(s, v.meeting), style)); }
	return harbour(s);
}
function governor(s, step) {
	const ready = act.readyJobs(s), story = act.storyHere(s);
	if (step.key === 'next.licence') return act.buyLicence(s);
	if (ready.length) return act.closeJob(s, ready[0].id);
	if (story?.stage === 'offer') return act.acceptStory(s);
	if (story) { const key = Object.keys(estrela.beats[s.story2.id].choice.options).find(k => !act.storyStop(s, k)); return story.stage === 'choose' ? act.chooseStory(s, key) : act.reportStory(s, key); }
	return business(s) === 'offer' ? accept(s) : business(s) ? claim(s) : work(s);
}
/** @returns {{end: boolean, worst: string[]}} worst = the longest row of voyages without a trade */
function play(s, style) {
	let row = [], worst = [], traded = false;
	for (let i = 0; i < 6000 && s.trips < 200; i++) {
		if (s.story2?.card) s.story2.card = null;
		if (s.story2?.id === 'done') return { end: true, worst };
		const step = nextStep(s);
		if (step.go === 'map') {
			if (traded || !TRADE.test(step.key)) row = [];
			if (!traded && TRADE.test(step.key)) row.push(`day ${s.day}: ${s.at} to ${step.to}, ${s.coins} coins, ${JSON.stringify(s.cargo)}`);
			if (row.length > worst.length) worst = [...row];
			traded = false; sail(s, step.to, style);
		} else if (step.go === 'governor') governor(s, step);
		else if (step.go === 'money') act.payLoan(s);
		else if (step.go === 'shipyard') { if (step.key === 'next.sellShip') sellShip(s, step.vars.ship); else if (step.vars.ship) buyShip(s, step.vars.ship); else if (step.vars.kind) upgrade(s, step.vars.kind); else repair(s); }
		else { assert.ok(isSale(step) ? trade(s, step.good, spare(s, step.good) || owned(s, step.good)) : purchase(s, step.good, mostOf(s, step.good, step)?.n), `cannot follow ${step.key} ${step.good}`); traded = true; }
	}
	return { end: false, worst };
}
const CIRCLES = [1111, 3035, 5588, 50001, 54515, 59843], IDLE = [8363, 53331, 56328, 2887], more = Number(process.env.IDLE_SEEDS) || 25;
test('following "Next" never means more than two voyages in a row without a sale or a purchase', () => {
	const games = [...CIRCLES.map(s => [s, 'steady']), ...IDLE.map(s => [s, 'idle']), ...Array.from({ length: more }, (_, i) => [20011 + i * 41, i % 2 ? 'steady' : 'idle'])];
	for (const [seed, style] of games) {
		const s = newGame(seed); s.intro = true;
		const { end, worst } = play(s, style);
		assert.ok(end, `seed ${seed} ${style}: no end after ${s.trips} voyages`);
		assert.ok(worst.length <= 2, `seed ${seed} ${style}: ${worst.length} idle voyages\n${worst.join('\n')}`);
	}
});
test('goods taken as loot are carried only to a port that pays more for them than this one', () => {
	for (const good of ['cloth', 'saffron', 'glass']) for (let i = 0; i < 40; i++) {
		const s = newGame(700 + i * 13); Object.assign(s, { intro: true, at: 'amsterdam', day: 60 + i, coins: 30, trips: 9, met: true, fought: true, quest: { id: 'done', stage: 'done', sold: 12, tries: 0, alone: true, stopped: true }, cargo: { [good]: { n: 5, paid: 0 } } });
		const step = nextStep(s);
		if (step.key !== 'next.sailCargo') continue;
		const here = act.worth({ ...s, coins: 0, ships: [], stores: {}, loan: null });
		const t = structuredClone(s); t.met = false; t.trips = 0; land(t, { ...castOff(t, step.to), meeting: null });
		assert.ok(act.worth({ ...t, coins: 0, ships: [], stores: {}, loan: null }) > here * 0.95, `${good}, seed ${s.seed}: ${step.to}`);
	}
});
test('a captain who loses every battle and always fights gets to the end too', () => {
	const trips = [];
	for (let i = 0; i < (Number(process.env.IDLE_SEEDS) || 30); i++) {
		const s = newGame(1000 + i * 37); s.intro = true;
		const { end } = play(s, 'sink'); trips.push(s.trips);
		assert.ok(end && s.trips <= 110, `seed ${s.seed}: ${end ? 'end' : 'no end'} after ${s.trips} voyages`);
	}
	trips.sort((a, b) => a - b); assert.ok(trips[trips.length >> 1] <= 56, `median ${trips[trips.length >> 1]}`);
	if (process.env.IDLE_SEEDS) console.log(`loses every battle: voyages median ${trips[trips.length >> 1]}, p90 ${trips[Math.floor(trips.length * 0.9)]}, max ${trips.at(-1)}`);
});
test('the Magpie is as strong as ever in the first two tries, then weaker; after three lost tries there is a way without a battle', () => {
	const at = tries => { const s = newGame(5); Object.assign(s, { at: 'seville', met: true, fought: true, quest: { id: 'magpie', stage: 'active', sold: 0, tries, alone: false, stopped: true } }); return s; };
	const might = tries => castOff(at(tries), 'cape').meeting;
	for (const tries of [0, 1]) { assert.ok(might(tries).enemies.every(e => e.might === undefined)); assert.deepEqual(might(tries).options, ['fight', 'turn']); }
	assert.ok(might(2).enemies[0].might > might(3).enemies[0].might); assert.ok(!might(2).options.includes('guard')); assert.ok(might(3).options.includes('guard'));
	const s = at(3), v = castOff(s, 'cape'); meet(s, v); assert.ok(decide(s, 'guard')); harbour(s);
	assert.equal(s.at, 'seville'); assert.equal(s.quest.stage, 'report');
});
