// The four captains: where they begin, with what, and what each of them can do better. Stories are in Dev C's files.

/**
 * home and near = the three ports of the first chapter; the other two of Europe open after it.
 * speed = factor on the speed of the fleet, buy = factor on what a purchase costs, battle = factors for setup.effects (data/battle.js),
 * foresight = sees the true price in the ports we can sail to, and who waits on the way; may let a day go by for it. store = has a warehouse of the smallest size at home from the first day.
 * enters = may sail into these ports without a middleman.
 */
export const CAPTAINS = {
	ines: { home: 'lisbon', near: ['seville', 'london'], ship: { type: 'caravel', up: {} }, coins: 400, speed: 1.1 },
	thomas: { home: 'london', near: ['amsterdam', 'lisbon'], ship: { type: 'pinnace', up: { guns: 1, hull: 1 } }, coins: 420, battle: { round: 1.1, chain: 1.1, grape: 1.1 } },
	annika: { home: 'amsterdam', near: ['london', 'lisbon'], ship: { type: 'caravel', up: { hold: 1 } }, coins: 360, buy: 0.96, store: true, enters: ['nagasaki'] },
	marco: { home: 'venice', near: ['seville', 'lisbon'], ship: { type: 'pinnace', up: { hold: 1 } }, coins: 440, foresight: true },
};
export const CAPTAIN_IDS = Object.keys(CAPTAINS);
/** Captains whose story is not ready to be told; they are left out of the choice. */
const WAITING = [];
/** Who can be chosen on the title. */
export const READY_IDS = CAPTAIN_IDS.filter(id => !WAITING.includes(id));
