import { FOES_ASIA, MANNERS_ASIA, PLANS_ASIA } from './battle-asia.js';
// All numbers of the sea battle. Times are seconds, chances 0..1. Why they are what they are: docs/games/crowns-cargo/BATTLE.md

export const TPS = 20; // ticks a second

/** What one hit does to the target. `answers` = the enemy plans that this shot breaks. */
export const SHOTS = {
  round: { hull: 6.2, sails: 0.6, resolve: 1, answers: ['mend'] },
  chain: { hull: 1.4, sails: 12.8, resolve: 0.8, answers: ['ram', 'flee'] },
  grape: { hull: 1, sails: 0, resolve: 7.4, answers: ['broadside', 'swarm'] },
};

export const PLAYER = {
  reload: 4.2, // with whole sails
  slow: 0.6, // extra reload time with no sails left: 0.6 = 60 %
  accuracy: 0.8, // share of a volley that hits. Never a whole volley wasted by bad luck: 3 guns hit 2 or 3 times
  firstVolley: 2.4,
  sailShare: 0.35, // sail damage that an enemy hit does, as a share of its hull damage
};

export const VOLLEY = { gap: 0.15, flight: 0.9 }; // seconds between two guns; seconds in the air

/** Enemy hulls. `crew` = how many times harder it is to scare than one point of grape. `guns` = the guns of one side. `plans` = what the ship may try; fleeing is added when it is badly hurt. */
export const FOES = {
  sloop: { hull: 124, crew: 1.5, guns: 3, damage: 3.75, reload: 4.8, accuracy: 0.75, ram: 16, plans: ['ram', 'broadside'] },
  brig: { hull: 150, crew: 2.1, guns: 5, damage: 2.45, reload: 5.6, accuracy: 0.75, ram: 18, plans: ['broadside', 'ram'] },
  raider: { hull: 215, crew: 2.8, guns: 8, damage: 2.3, reload: 6, accuracy: 0.72, ram: 22, plans: ['broadside', 'ram'] },
  xebec: { hull: 165, crew: 2.5, guns: 7, damage: 2.1, reload: 5.2, accuracy: 0.75, ram: 18, plans: ['ram', 'broadside'] },
};
/** Other names for the same hull. */
export const SAME_AS = { 'raider-near': 'raider' };

/** Level 1: first meeting. Level 2: ordinary pirate. Level 3: a named captain, who never flees. */
export const LEVELS = {
  1: { hull: 0.95, damage: 0.8, traits: false, flees: true },
  2: { hull: 1, damage: 1, traits: true, flees: true },
  3: { hull: 1.15, damage: 1.9, traits: true, flees: false },
};

/** Two pirates together are each a smaller catch, so that the battle stays short. */
export const PACK = { hull: 0.62, crew: 0.7, damage: 1.1, mighty: 0.95 }; // mighty = damage of a pair whose strength was set with `might`, as for fleets
export const PACK3 = { hull: 0.5, crew: 0.6, damage: 0.72 };

/** Named pirates: `manner` in the setup of an enemy. Each has a plan of her own that asks for another shot. `every` = plans come that much sooner. */
export const MANNERS = {
  rammer: { plans: ['ram', 'ram', 'broadside'], every: 0.62, ram: 1.25, answer: 'chain' },
  boarder: { plans: ['swarm'], every: 0.62, crew: 1.7, answer: 'grape' },
  mender: { plans: ['mend', 'broadside', 'mend'], every: 0.45, crew: 1.3, answer: 'round' },
};
/** `might` of an enemy (1 = as in the tables above) makes the same ship fit for bigger waters. Damage grows more slowly than hull and crew. */
export const MIGHT = { damage: 0.85 };

/** What our ships are good at. 1 = like the caravel. reload: time; hurt: damage taken; guard: the same, only in front; dodge: share of enemy hits; behind: accuracy from the second line; turn: seconds to take the front. */
export const ROLES = {
  caravel: {},
  pinnace: { reload: 0.72, dodge: 0.55, turn: 1.4 },
  fluyt: { hurt: 1.2, turn: 3 },
  brigantine: { reload: 0.92, behind: 0.8 },
  frigate: { guard: 0.68 },
  galleon: { reload: 1, hurt: 0.85, turn: 3.6 },
};
/** For mightFor(): the hull of all enemies together that is a fair fight for one caravel (3 guns a side). */
export const FAIR = { side: 3, hull: 200 };
/** The front ship takes most of the fire and hits best. */
export const LINE = { behind: 0.58, hidden: 0.7, front: 0.86, turn: 2.2 }; // accuracy from behind; enemy accuracy against ships behind; share of enemy volleys at the front ship; seconds to take the front

/** One visible habit for each enemy from level 2 on. It moves the best choice of shot from battle to battle. */
export const TRAITS = {
  rotten: { round: 1.4 },
  raw: { grape: 1.4 },
  stubborn: { grape: 0.6 },
  drilled: { reload: 0.75, chain: 1.25 },
};

export const FOE = {
  slow: 1.3, // extra reload time with no sails left
  firstVolley: 3.6,
  crippled: 25, // sails at or below this: cannot ram or flee
  boardAt: 35, // resolve at or below this: can be boarded
  resolveBack: 1.2, // a second, after `calm` seconds without grape
  calm: 4,
  heart: 0.8, // resolve can never be above 100 * (1 - heart * lost share of the hull)
  shaken: 0.6,
  gunsStay: 0.35, // share of her guns that still fire when her hull is nearly gone: Round silences them on the way
  sitting: 0.25, // with no sails left she cannot turn away: our volleys hit so much more often
  fear: 18, // resolve the others lose when one of them sinks
  alone: 12, aloneHeart: 72, // the last one of several: resolve she loses at once, and the most she can have // grape does up to this much more to a ship with a broken hull
};

/** Enemy plans. The warning always lasts until the player had time to answer (`react`) and one volley has landed. */
export const PLANS = {
  first: 7,
  every: [9, 12],
  react: 1.9,
  spare: 0.5,
  need: 2, // hits with the right shot that break the plan: one volley always has them
  broadside: { factor: 2.4 }, // damage of one heavy broadside, in normal volleys
  ram: { self: 6, sails: 8 },
  flee: { below: 0.24, again: 14 },
  swarm: { hull: 1.2, stun: 4, heart: 14 }, // enemy sailors on our deck: damage in rams, seconds our guns are silent, resolve she wins back
  mend: { below: 0.85, hull: 0.19, sails: 20 }, // what she repairs, share of her hull
  spareFleet: 1, // the same as spare for several ships: a hit in the sails may slow one of them meanwhile
  grace: 4, // a plan waits so long for an answer that was aimed in time
  fleetNeed: 0.4, // with several ships: share of one volley of all of them that must hit to break a plan
  stun: 2.2, // a ship whose plan was broken starts to reload this much later
};

export const ORDERS = {
  repair: { time: 3.6, hull: 0.22, sails: 0.15 }, // shares of the maximum
  board: { time: 3.4, hull: 3, fight: 4 }, // hull it costs: 3, and up to 4 more for each point of crew; less when her crew has less heart
  retreat: { time: 5, slow: 6, chase: 3 }, // 5 s, +6 s without sails, -3 s when the pirates have none
};

/** After `from` seconds the ships have drifted together and every hit does more, on both sides. At `end` both break off. */
export const DRIFT = { from: 55, grow: 0.07, end: 88 };
export const DRIFT_FLEET = { from: 82, grow: 0.07, end: 118 }; // with several own ships, three enemies, or a named or mighty one

/** What the shipyard levels should mean for the battle; the balance tests use these. Half of the guns fire at a time. */
export const UPGRADES = { guns: [6, 8, 10], hullMax: [100, 130, 160] };

/** Officers and other help: setup.effects. Every value is a factor, 1 = no change. */
export const EFFECTS = { reload: 1, aim: 1, round: 1, chain: 1, grape: 1, repair: 1, repairTime: 1, hurt: 1, sails: 1, board: 1, retreat: 1, turn: 1 };
/** Proposal for the six types; Dev A's ship table decides in the game. worth = coins, only for the balance tests. */
export const SHIP_TYPES = {
  caravel: { hull: 100, guns: 6, worth: 900 }, pinnace: { hull: 75, guns: 4, worth: 600 }, fluyt: { hull: 130, guns: 4, worth: 1300 },
  brigantine: { hull: 150, guns: 10, worth: 1800 }, frigate: { hull: 185, guns: 16, worth: 3200 }, galleon: { hull: 270, guns: 16, worth: 3900 },
};

Object.assign(FOES, FOES_ASIA); Object.assign(MANNERS, MANNERS_ASIA); Object.assign(PLANS, PLANS_ASIA);
