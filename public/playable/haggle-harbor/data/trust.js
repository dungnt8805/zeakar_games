// Trust tiers and contract constants. Stream 6. Numbers: ECONOMY_TABLES sections 3 (SPREAD), 7, 8.
const tier = (min, spread, slots, creditLimit, procureCap, rate) => Object.freeze({ min, spread, slots, creditLimit, procureCap, rate });

/** @type {Readonly<Record<string, {min: number, spread: number, slots: number, creditLimit: number, procureCap: number, rate: number}>>} */
export const TIERS = Object.freeze({
  trust_stranger: tier(0, 0.06, 6, 0, 150, 2),
  trust_regular: tier(20, 0.05, 10, 200, 450, 2.2),
  trust_friend: tier(50, 0.04, 16, 600, 1200, 2.5),
  trust_kin: tier(100, 0.03, 24, 1500, 3000, 2.8),
});
export const TRUST_MAX = 120;

/** Trust gained when a contract is kept, and lost when any contract is missed. */
export const CONTRACT_TRUST = Object.freeze({ contract_deliver: 5, contract_procure: 6, contract_rush: 8, contract_consign: 2 });
export const MISSED_TRUST = -8;
/** Trade trust at cast-off: [coins traded during the visit, points], dearest first. */
export const TRADE_TRUST = Object.freeze([[1000, 3], [300, 2], [50, 1]]);

export const BOARD_DAYS = 6, MAX_ACTIVE = 3, REWARD_BASE = 15, DELIVER_SLACK = 4;
export const RUSH_MULT = 1.5, RUSH_SPEED = 12, RUSH_TIER = 'trust_regular';
export const PROCURE_MULT = 1.25, PROCURE_DAYS = 14;
export const CONSIGN_SLOTS = 8, CONSIGN_SLACK = 6, CONSIGN_BASE = 30, CONSIGN_PER_DAY = 6;
/** CONSIGN_THRESHOLD = this many coins plus this many days of upkeep. */
export const CONSIGN_FLOOR = 100, CONSIGN_FLOOR_DAYS = 5;

export const CREDIT_FEE = 0.05, CREDIT_DAYS = 14, CREDIT_TIER = 'trust_regular';
export const LATE_DAYS = 7, LATE_FIRST = -10, LATE_NEXT = -5;
