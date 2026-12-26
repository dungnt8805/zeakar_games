// Ships, their upgrades, and what pirates ask, carry and do.
import { SHIP_TYPES } from './battle.js';

/**
 * The six types. price = coins when new, crew = coins a day at sea, speed = 1 is a caravel; the slowest ship sets the pace of the fleet.
 * ocean = may lead a crossing of the Atlantic. yards = ports whose shipyard builds her.
 */
/** Hull and guns belong to the balance of the battle: data/battle.js. */
const body = type => ({ hull: SHIP_TYPES[type].hull, guns: SHIP_TYPES[type].guns });
export const TYPES = {
	caravel: { price: 900, ...body('caravel'), hold: 40, crew: 3, speed: 1, ocean: false, yards: ['lisbon', 'seville', 'cartagena', 'salvador'] },
	pinnace: { price: 600, ...body('pinnace'), hold: 26, crew: 2, speed: 1.25, ocean: false, yards: ['lisbon', 'london', 'amsterdam', 'veracruz', 'havana'] },
	fluyt: { price: 1200, ...body('fluyt'), hold: 100, crew: 4, speed: 0.9, ocean: true, yards: ['amsterdam', 'london', 'salvador'] },
	brigantine: { price: 1900, ...body('brigantine'), hold: 70, crew: 6, speed: 1.1, ocean: true, yards: ['london', 'amsterdam', 'havana'] },
	frigate: { price: 3400, ...body('frigate'), hold: 60, crew: 7, speed: 1.2, ocean: true, yards: ['london', 'venice'] },
	galleon: { price: 4200, ...body('galleon'), hold: 180, crew: 10, speed: 0.85, ocean: true, yards: ['seville', 'venice', 'havana'] },
};
export const FLEET = { most: 4, sails: 100, repairs: 2, back: 0.65, dear: 16 }; // dear = coins a day for the crews from which short voyages in Europe earn less than a caravel alone (table in ECONOMY.md); a galleon always does that; back = share of price and upgrades that a yard pays for a sound ship
/** add = share of the type's own figure at each level (guns in pairs), cost = coins for level 1 and 2 of a caravel; dearer ships pay by their price */
export const UPGRADES = {
	guns: { add: 1 / 3, cost: [520, 760] },
	hull: { add: 0.3, cost: [460, 680] },
	hold: { add: 0.35, cost: [380, 620] },
};
export const REPAIR = { hull: 1, sails: 0.6 }; // coins a point
export const TOWED = { hull: 0.4, sails: 0.4, cargo: 0.5, out: 0.15 }; // out = least hull of a ship that dropped out of a battle we won; least share of hull and sails after a lost battle, and the cargo that stays

export const PIRATES = {
	spare: { after: 3, share: 0.35 }, // after so many lost battles in a row word goes round that robbing us does not pay: this share of the usual risk, until we win one
	names: ['plum', 'promise', 'penny', 'supper', 'gull', 'weasel', 'helping', 'hat', 'cousin', 'soup', 'spoon', 'invoice', 'button', 'candle', 'crab', 'excuse', 'blanket', 'biscuit', 'goat', 'cough', 'boot', 'stocking', 'kettle', 'pillow'],
	gone: 18, // so many names of beaten ships are remembered: a ship that was sunk or taken does not come back
	first: [{ id: 'first', nameKey: 'foe.plum', sprite: 'sloop', level: 1 }],
	flee: { base: 0.3, sails: 0.5 }, // chance = base + sails * share of sails left, times the square of the fleet's speed
	quiet: 5, // voyages before ordinary pirates show themselves, when no letter has brought them earlier
	pay: { share: 0.13, least: 25, first: 0.09 }, // share of coins and cargo together
	loot: { sunk: [25, 45], boarded: [55, 90], levelBonus: 0.35, cargo: [3, 6] }, // chapter 1
	/** From chapter 2 on, for `might` 1: coins for a sunk pirate, coins and units of cargo from a boarded one. A raider has many hands and a price on her head: sink her. A sloop is full of other people's cargo: board her. */
	prize: { sloop: { sunk: [25, 40], boarded: [25, 35], cargo: [2, 3] }, brig: { sunk: [60, 80], boarded: [40, 55], cargo: [1, 2] }, raider: { sunk: [100, 130], boarded: [40, 55], cargo: [0, 1] }, xebec: { sunk: [80, 100], boarded: [50, 65], cargo: [1, 2] }, junk: { sunk: [60, 80], boarded: [60, 80], cargo: [2, 4] }, grab: { sunk: [90, 115], boarded: [45, 60], cargo: [0, 1] } }, // one entry for every kind of enemy; saves accept exactly these
	/** After chapter 1 they come as strong as the fleet they meet: hard goes into mightFor() of sys/battle.js. from = guns of the fleet from which this group comes. */
	groups: [
		{ from: 0, ships: [['sloop', 2]] }, { from: 8, ships: [['brig', 2]] }, { from: 10, ships: [['sloop', 2], ['sloop', 2]] },
		{ from: 14, ships: [['raider', 2]] }, { from: 18, ships: [['brig', 2], ['sloop', 2]] }, { from: 26, ships: [['raider', 2], ['brig', 2]] }, { from: 34, ships: [['raider', 2], ['brig', 2], ['sloop', 2]] },
	],
	hard: { least: 0.9 }, // least: for the two ships of `ocean`
	/** How the fights of a sea turn out for a captain who answers the warnings: [share of the meetings, odds]. sys/battle-fit.js looks for the strength that gives them. */
	odds: { europe: [[0.5, 0.95], [0.35, 0.85], [0.15, 0.7]], americas: [[0.35, 0.9], [0.4, 0.75], [0.25, 0.6]], beaten: 0.75, alone: [0.95, 1.25] }, // beaten: after a lost battle, until we win one: this part of a fair fight, so that somebody who only watches wins again. alone: one single ship in Europe: odds, and at most so many times a fair fight, so that a slow captain wins there too
	bolder: 4, // on the ocean groups come that would else need so many guns more
	ocean: ['caravel', 'brigantine'], // on the ocean and in the Americas they are at least as strong as a fair fight for these two: cargo ships without guns are in danger there
};
