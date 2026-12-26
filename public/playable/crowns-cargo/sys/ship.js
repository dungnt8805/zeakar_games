// The fleet: figures of each ship and of all together, repair, upgrades, buying and selling. state.ships[0] is the flagship.
import { regionOf } from '../data/world.js';
import { ASIA_YARDS } from '../data/asia.js';
import { paceOf } from './captains.js';
import { FLEET, REPAIR, TYPES, UPGRADES } from '../data/ship.js';
import { reduced } from './places.js';

/** @typedef {{id: string, type: string, name: string | null, hull: number, sails: number, up: {guns: number, hull: number, hold: number}}} Ship  name null = the usual name of this ship */
/** @returns {Ship} */
export const flag = state => state.ships[0];
export const shipOf = (state, id) => state.ships.find(s => s.id === id) ?? null;
/** @returns {Ship} */
const ART = { fluyt: 'fluyt2', frigate: 'frigate2' }, OWN = { thomas: 'caravel-hale', annika: 'caravel-annika', marco: 'caravel-marco' };
/** The picture of a ship by its file name without the ending: a caravel flies the colours of her captain. A type or a ship. */
export const shipArt = (state, ship) => { const type = ship.type ?? ship; return (type === 'caravel' && OWN[state.captain]) || (ART[type] ?? type); };
export const newShip = (id, type, name = null) => ({ id, type, name, hull: TYPES[type].hull, sails: FLEET.sails, up: { guns: 0, hull: 0, hold: 0 } });

const addOf = (type, kind) => { const x = TYPES[type][kind] * UPGRADES[kind].add; return kind === 'guns' ? Math.max(2, Math.round(x / 2) * 2) : Math.round(x); };
const figure = (ship, kind) => TYPES[ship.type][kind] + addOf(ship.type, kind) * ship.up[kind];
// one ship
export const hullMax = ship => figure(ship, 'hull');
export const guns = ship => figure(ship, 'guns');
export const holdOf = ship => figure(ship, 'hold');
export const sailsMax = () => FLEET.sails;
// all ships together
const sum = (state, f) => state.ships.reduce((n, s) => n + f(s), 0);
export const hold = state => sum(state, holdOf);
export const crewCost = state => sum(state, s => TYPES[s.type].crew);
export const speed = state => Math.min(...state.ships.map(s => TYPES[s.type].speed)) * paceOf(state);
export const seaworthy = state => state.ships.some(s => TYPES[s.type].ocean);
/** The worst hull of the fleet, 0 to 1. */
export const worst = state => Math.min(...state.ships.map(s => s.hull / hullMax(s)));

const points = state => state.standing[state.at] ?? 0;
/**
 * One ship, or all of them when no id is given. With a thin purse we mend what we can pay.
 * @returns {{cost: number, full: number, hull: number, sails: number, ships: {id: string, hull: number, sails: number}[]}} full = coins for everything; hull and sails = points mended for `cost`
 */
export function repairPlan(state, id = null) {
	const all = state.ships.filter(s => id === null || s.id === id).map(s => ({ id: s.id, hull: hullMax(s) - s.hull, sails: FLEET.sails - s.sails }));
	const full = reduced(Math.ceil(all.reduce((n, s) => n + s.hull * REPAIR.hull + s.sails * REPAIR.sails, 0)), points(state)), share = full > state.coins ? state.coins / full : 1;
	const ships = all.map(s => ({ id: s.id, hull: Math.floor(s.hull * share), sails: Math.floor(s.sails * share) }));
	return { full, cost: Math.min(full, state.coins), hull: ships.reduce((n, s) => n + s.hull, 0), sails: ships.reduce((n, s) => n + s.sails, 0), ships };
}
export function repair(state, id = null) {
	const plan = repairPlan(state, id);
	if (plan.hull + plan.sails < 1) return null;
	state.coins -= plan.cost;
	for (const p of plan.ships) { const s = shipOf(state, p.id); s.hull += p.hull; s.sails += p.sails; }
	return plan;
}

/** Coins for the next level: a caravel pays the plain price, a dearer ship more. */
const upCost = (ship, kind, level) => { const c = UPGRADES[kind].cost[level]; return c === undefined ? null : Math.round(c * Math.max(1, TYPES[ship.type].price / TYPES.caravel.price) / 10) * 10; };
/** @returns {{kind: string, level: number, cost: number | null, now: number, next: number}} cost null = nothing left to add */
export function upgradePlan(state, kind, id = flag(state).id) {
	const ship = shipOf(state, id), now = figure(ship, kind);
	return { kind, level: ship.up[kind], cost: upCost(ship, kind, ship.up[kind]), now, next: now + addOf(ship.type, kind) };
}
export function upgrade(state, kind, id = flag(state).id) {
	const plan = upgradePlan(state, kind, id), ship = shipOf(state, id);
	if (plan.cost === null || plan.cost > state.coins) return null;
	state.coins -= plan.cost; ship.up[kind]++;
	if (kind === 'hull') ship.hull += plan.next - plan.now;
	return plan;
}
/** Guns and hull upgrades of the flagship: how ready she is for the Magpie. */
export const strength = state => flag(state).up.guns + flag(state).up.hull;

// ---- buying and selling

/** How many ship.spare texts there are: enough for a whole fleet. */
const SPARE_NAMES = 4;
/** Text of the name that a ship has until the player gives her one. spare = her usual name was taken when she was built. */
export const nameKey = ship => (ship.id === 's1' ? 'ship.name' : ship.spare ? `ship.spare.${ship.spare}` : `ship.usual.${ship.type}`);
/** Gives a new ship a name that no ship of the fleet has. taken(key): is this name in use, also as one that the player chose? */
export function nameFree(ship, ships, taken = key => ships.some(s => !s.name && nameKey(s) === key)) {
	for (let n = 0; n <= SPARE_NAMES; n++) { if (n) ship.spare = n; if (!taken(nameKey(ship))) return ship; }
	return ship;
}
/** What the yard of this port builds, with what stops us. @returns {{type: string, cost: number, stop: 'full' | 'coins' | null}[]} */
export const yard = state => Object.keys(TYPES).filter(t => TYPES[t].yards.includes(state.at) || ASIA_YARDS[state.at]?.includes(t)).map(type => ({ type, cost: TYPES[type].price, stop: state.ships.length >= FLEET.most ? 'full' : TYPES[type].price > state.coins ? 'coins' : null }));
/** @returns {Ship | null} */
export function buyShip(state, type, name = null, taken = undefined) {
	const offer = yard(state).find(o => o.type === type);
	if (!offer || offer.stop) return null;
	const ship = newShip(`s${1 + Math.max(...state.ships.map(s => Number(s.id.slice(1))))}`, type, name);
	if (!name) nameFree(ship, state.ships, taken);
	state.coins -= offer.cost; state.ships.push(ship);
	return ship;
}
/** Coins that went into a ship: her price and all upgrades. */
const paidFor = ship => TYPES[ship.type].price + Object.keys(UPGRADES).reduce((n, k) => n + Array.from({ length: ship.up[k] }, (_, i) => upCost(ship, k, i)).reduce((a, b) => a + b, 0), 0);
export const shipWorth = ship => {
	const paid = paidFor(ship);
	const broken = (hullMax(ship) - ship.hull) * REPAIR.hull + (FLEET.sails - ship.sails) * REPAIR.sails;
	return Math.max(10, Math.round((paid * FLEET.back - broken) / 10) * 10);
};
/** @returns {{coins: number, stop: 'last' | 'cargo' | 'ocean' | null}} last = our only ship; cargo = the goods aboard would not fit into the others; ocean = she alone can bring us home over the ocean */
export function sellShipPlan(state, id) {
	const ship = shipOf(state, id), rest = { ...state, ships: state.ships.filter(s => s.id !== id) }, load = Object.values(state.cargo).reduce((n, c) => n + c.n, 0);
	return { coins: shipWorth(ship), stop: !rest.ships.length ? 'last' : load > hold(rest) ? 'cargo' : regionOf(state.at) !== 'europe' && seaworthy(state) && !seaworthy(rest) ? 'ocean' : null };
}
/**
 * With four ships there is no room for another one: the ship whose sale costs us least, that is what went into her less what the yard pays. The flagship only when no other is cheaper.
 * @returns {{id: string, coins: number, stop: string | null} | null} null when there is room for one more; stop as in sellShipPlan
 */
export function spareShip(state) {
	if (state.ships.length < FLEET.most) return null;
	const all = [...state.ships.slice(1), flag(state)].map(s => ({ id: s.id, ...sellShipPlan(state, s.id), loss: paidFor(s) - shipWorth(s) })).sort((a, b) => a.loss - b.loss);
	const { id, coins, stop } = all.find(s => !s.stop) ?? all[0];
	return { id, coins, stop };
}
export function sellShip(state, id) {
	if (!shipOf(state, id)) return null;
	const plan = sellShipPlan(state, id);
	if (plan.stop) return null;
	state.coins += plan.coins; state.ships = state.ships.filter(s => s.id !== id);
	return plan;
}
export function makeFlag(state, id) {
	const ship = shipOf(state, id);
	if (!ship) return false;
	state.ships = [ship, ...state.ships.filter(s => s !== ship)];
	return true;
}
export const SHIP_NAME_MOST = 18;
export function renameShip(state, id, name) { const ship = shipOf(state, id), text = String(name ?? '').replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, SHIP_NAME_MOST); if (ship) ship.name = text || null; return !!ship; }
