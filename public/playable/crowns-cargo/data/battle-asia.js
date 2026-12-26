// Enemies of the Asian seas and the advantages of the captains. Part of data/battle.js; the rules for the two new plans are described at `PLANS_ASIA`.

/** Hulls, like FOES. The sprites are the artist's `junk` and `grab`. */
export const FOES_ASIA = {
  junk: { hull: 205, crew: 2.6, guns: 6, damage: 2.7, reload: 5.8, accuracy: 0.72, ram: 20, plans: ['broadside', 'ram'] },
  grab: { hull: 160, crew: 2.3, guns: 7, damage: 2.05, reload: 5, accuracy: 0.76, ram: 18, plans: ['ram', 'broadside'] },
};

/**
 * Two plans that no shot answers. most: never more than this share of a ship's full hull at one blow, so that no sound ship is lost at a stroke. Both use orders which the player knows already:
 * fire: fire pots at the ship in front. Answer: the button Repair, which reads "Douse" meanwhile. It takes `douse` seconds, costs no timber; that ship's guns are silent.
 *       Not answered: hull (in rams) and sails burn.
 * hook: grapples at the ship in front. Answer: send another ship to the front; the hooks fall into the sea. The warning lasts until the slowest of them could have done it.
 *       Not answered: the ship is held (`stun` seconds without guns) and hit. With a single ship of ours she tries a ram instead (answer: Chain).
 */
export const PLANS_ASIA = {
  fire: { douse: 1.8, spare: 0.7, hull: 1.25, most: 0.32, sails: 16 },
  hook: { spare: 0.6, hull: 1, most: 0.38, sails: 8, stun: 5, heart: 10 },
};
/** Manners, like MANNERS. answer: an order instead of a shot. */
export const MANNERS_ASIA = {
  burner: { plans: ['fire', 'fire', 'broadside'], every: 0.62, crew: 1, answer: 'repair' },
  grappler: { plans: ['hook', 'hook', 'ram'], every: 0.62, crew: 1, answer: 'front' },
};

/** What a captain brings to every battle: setup.effects. Multiply them with the officers' and the story's. */
export const CAPTAIN_EFFECTS = {
  ines: {}, // ships 10% faster: only on the chart
  hale: { round: 1.1, chain: 1.1, grape: 1.1 }, // guns 10% stronger
  annika: {}, // buys 4% cheaper
  marco: {}, // sees the kind of an enemy before a meeting
};
/** Several sets of effects as one. */
export const together = (...sets) => sets.reduce((all, one) => { for (const [k, v] of Object.entries(one ?? {})) all[k] = (all[k] ?? 1) * v; return all; }, {});

/**
 * Named opponents of the stories, ready for `setup.enemies` (`might` comes from mightFor as usual).
 * quick: he holds a ship until she pays, so he throws hooks. account: a navy supplier has timber without end; Round is the answer, and the gun from Havana makes Round stronger. mends = how much more she mends than others when nobody stops her: who never answers does not beat her.
 */
export const NAMED_ASIA = {
  quick: { id: 'quick', nameKey: 'foe.fairwarning', sprite: 'grab', level: 3, manner: 'grappler' },
  account: { id: 'account', nameKey: 'foe.account', sprite: 'raider', level: 3, manner: 'mender', mends: 1.8 },
};

/**
 * Ordinary pirates of the Asian seas. from, to = guns of our fleet for which a group is right; [sprite, level, manner].
 * odds: [share of voyages, how often we should win]; mightForOdds() of sys/battle-fit.js makes them so strong, but never more than `most` times a fair fight, which would only be long.
 */
export const SEA_ASIA = {
  groups: [
    { from: 0, to: 24, ships: [['junk', 2]] }, { from: 0, to: 24, ships: [['junk', 2, 'burner']] }, { from: 8, to: 30, ships: [['grab', 2, 'grappler']] },
    { from: 0, to: 34, ships: [['junk', 2], ['sloop', 2]] }, { from: 12, to: 99, ships: [['grab', 2, 'grappler'], ['sloop', 2]] }, { from: 16, to: 99, ships: [['junk', 2, 'burner'], ['grab', 2]] },
    { from: 26, to: 99, ships: [['junk', 2, 'burner'], ['grab', 2], ['sloop', 2]] }, { from: 40, to: 99, ships: [['grab', 2, 'grappler'], ['junk', 2], ['junk', 2]] },
  ],
  odds: [[0.4, 0.9], [0.35, 0.7], [0.25, 0.5]], most: 1.8,
};
