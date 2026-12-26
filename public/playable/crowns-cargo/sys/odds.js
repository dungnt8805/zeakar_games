// What a battle is likely to bring: plays the real battle rules a few times with plain, sensible orders.
import { afloat, answer, command, createBattle, fighting, own, patient, step, summary } from './battle.js';
import { FOE, SHOTS, TPS } from '../data/battle.js';

const STEADY = { wait: 1, miss: 0, swaps: true };
/** Four captains, from sharp to sleepy. In the Asian seas the odds are theirs together: a number that differs from fight to fight, and is true for more than the best of us. */
const CROWD = [STEADY, { wait: 1.4, miss: 0, swaps: true, grape: true, small: true }, { wait: 1.8, miss: 4, swaps: false }, { wait: 2.2, miss: 3, swaps: false, grape: true, small: true }], EASTERN = ['junk', 'grab'];
/** Captains on their first hunt: two who read every warning slowly and miss some, one of them with an eye for the weakest ship, and one who only mends. The odds against the Magpie are theirs, so that the number grows with every upgrade and the advice can follow it. */
const FIRST = [{ wait: 3, miss: 2, swaps: false }, { wait: 3, miss: 3, swaps: false }, { wait: 3, miss: 3, swaps: false, grape: true, small: true }, { wait: 9, miss: 0, swaps: false }];
const answerTo = plan => Object.keys(SHOTS).find(id => SHOTS[id].answers.includes(plan));
/**
 * @param {object} setup see STEP2.md
 * @param {{wait: number, miss: number, swaps: boolean}} [who] another captain than the steady one: seconds until he acts, every how many warnings he misses (0 = none), whether he relieves the ship in front, `grape`: Grape once she is hurt, `small`: always at the weakest of them
 * @param {'steady' | 'guns' | 'idle' | 'sink'} style steady = answers warnings, mends and boards; guns = the same, but never boards; idle = only watches; sink = gives up (tests)
 */
export function playBattle(setup, style = 'steady', who = STEADY) {
	if (style === 'sink') return { outcome: 'lost', hull: 0, sails: 30, repairsUsed: 0, sunk: [], boarded: [], seconds: 40, fleet: (setup.fleet ?? []).map(s => ({ id: s.id, hull: 0, sails: 30, repairsUsed: 0, out: true })) };
	const b = createBattle(setup), share = s => s.hull / s.hullMax; let seen = null, warnings = 0;
	for (let tick = 0; !b.outcome && tick < 200 * TPS; tick++) {
		if ((style === 'steady' || style === 'guns') && tick % 10 === 0) {
			if (b.plan && b.plan !== seen) { seen = b.plan; warnings++; }
			const plan = b.plan, awake = !who.miss || warnings % who.miss !== 0, sick = patient(b), front = own(b, b.front), foe = b.enemies.find(e => e.id === b.target);
			if (b.mates.length && who.swaps) { const fresh = afloat(b).sort((x, y) => y.hull - x.hull)[0]; if (fresh && fresh.id !== b.front && (front.out || share(front) < 0.45) && share(fresh) > share(front) + 0.2) command(b, { kind: 'front', id: fresh.id }); }
			if (style !== 'guns' && foe && foe.resolve <= FOE.boardAt && command(b, { kind: 'board' })) continue;
			if (plan && (plan.t <= who.wait * TPS || !awake)) { /* he has not seen it yet, or not at all */ }
			else if (plan && answer(b).order) { const { order, ship } = answer(b); command(b, { kind: order, id: ship ?? undefined }); } // fire and hooks
			else if (plan) { command(b, { kind: 'target', id: plan.id }); command(b, { kind: 'shot', id: answerTo(plan.kind) }); } // a second to read the warning
			else if (!plan) { if (who.small) command(b, { kind: 'target', id: fighting(b).sort((x, y) => x.hull - y.hull)[0]?.id }); command(b, { kind: 'shot', id: who.grape && foe && share(foe) < 0.65 ? 'grape' : 'round' }); if (sick && share(sick) < 0.6) command(b, { kind: 'repair' }); }
		}
		step(b);
	}
	return summary(b);
}

/**
 * The odds we show, 0 to 1, for a captain who answers the warnings; the texts say so. Always the same trial battles, whatever the voyage's seed:
 * equal ships see equal odds. Kept, because the same question comes often.
 */
const known = new Map();
export function odds(setup, tries = 48) {
	const near = (x, step, most) => Math.min(most, Math.max(1, Math.round(x / step) * step));
	const fleet = (setup.fleet ?? [{ id: 'player', ...setup.player }]).map(p => ({ ...p, hull: near(p.hull, 5, p.hullMax), sails: near(p.sails, 10, p.sailsMax) }));
	const hunt = setup.enemies.some(e => e.id === 'magpie');
	const key = JSON.stringify([fleet.map(p => [p.sprite, p.guns, p.hullMax, p.hull, p.sails, p.repairs]), setup.effects ?? {}, !!setup.hintFirst, tries, setup.enemies.map(e => [e.sprite, e.level, e.manner, e.might, e.mends]), hunt]);
	if (known.has(key)) return known.get(key);
	let won = 0;
	const crowd = setup.enemies.some(e => EASTERN.includes(e.sprite)) ? CROWD : hunt ? FIRST : [STEADY];
	for (let i = 0; i < tries; i++) if (playBattle({ ...setup, player: undefined, fleet, seed: i * 7919 + 1 }, 'steady', crowd[i % crowd.length]).outcome === 'won') won++;
	known.set(key, won / tries);
	return won / tries;
}
