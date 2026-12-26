// Tavern, warehouse, moneylender and standing: people and numbers. Rules in sys/places.js, texts in i18n/places.en.js. All numbers are first proposals.

/**
 * Six officers. wage = coins a day at sea, on top of the crew. ports = where each one waits when not aboard.
 * does = the one effect. battle: a factor for setup.effects (data/battle.js); the others are read by sys/places.js. show = the number on the card.
 */
export const OFFICERS = {
	gunner: { wage: 3, ports: ['amsterdam', 'london', 'havana'], does: { battle: { reload: 0.88 } }, show: 12 },
	carpenter: { wage: 3, ports: ['seville', 'cartagena'], does: { battle: { repair: 1.4 } }, show: 40 },
	purser: { wage: 2, ports: ['lisbon', 'veracruz'], does: { jobs: 0.1 }, show: 10 },
	pilot: { wage: 3, ports: ['lisbon', 'salvador'], does: { days: 10 }, show: 10 },
	boatswain: { wage: 2, ports: ['seville', 'veracruz', 'havana'], does: { flee: 0.15 }, show: 15 },
	sailmaker: { wage: 2, ports: ['venice', 'salvador', 'amsterdam'], does: { battle: { sails: 0.5 } }, show: 50 },
};
export const OFFICERS_MOST = 2;
export const FLEE_MOST = 0.95; // no escape is ever certain

/** Named pirates with a bounty. route = the two ports between which they cruise; hard = for mightFor() of sys/battle.js. */
export const ROGUES = {
	flett: { face: 'pirate-rammer', from: 'havana', route: ['havana', 'veracruz'], pay: 700, hard: 1.4, ship: { id: 'flett', nameKey: 'foe.morning', sprite: 'brig', level: 3, manner: 'rammer' } },
	martis: { face: 'pirate-mender', from: 'cartagena', route: ['cartagena', 'havana'], pay: 850, hard: 1.2, ship: { id: 'martis', nameKey: 'foe.asnew', sprite: 'raider', level: 3, manner: 'mender' } },
	kalfas: { face: 'pirate-boarder', from: 'salvador', route: ['cartagena', 'salvador'], pay: 1000, hard: 1.2, after: 'wake', ship: { id: 'kalfas', nameKey: 'foe.regrets', sprite: 'xebec', level: 3, manner: 'boarder' } },
};

/** One room per port. cost = coins for size 1, and for making it size 2. No rent, no loss, no last day. */
export const STORE = { room: [0, 60, 160], cost: [180, 380] };

export const LOAN = {
	share: 0.4, least: 200, most: 4000, step: 50, // the limit: a share of the captain's worth
	parts: [1 / 3, 2 / 3, 1], // the sums on offer
	terms: [{ id: 'short', days: 40, fee: 0.08 }, { id: 'long', days: 100, fee: 0.15 }],
	raise: 0.5, // a late loan: the fee grows once by this share of itself
	feeStep: 5,
};

/** Kept jobs with a port, and what they open: level 0 to 3. discount = on repairs and on the warehouse of that port. */
export const STANDING = { levels: [0, 2, 5, 9], discount: [0, 0.03, 0.06, 0.1], most: 12 };

/** The tavern: one free word, and more for a round of drinks. ahead = how many days before an event people talk of it. fresh = days until the talk changes. */
export const TAVERN = { round: 15, more: 2, ahead: 12, fresh: 7, tales: 14 };
