// How strong must these enemies be, so that a sensible captain wins about so often? For the ordinary pirates of the Asian seas.
// mightFor() weighs hulls against guns; with several ships or a manner that is too rough: the odds jump from "always" to "never".
import { mightFor } from './battle.js';
import { odds } from './odds.js';
import { SEA_ASIA } from '../data/battle-asia.js';

/**
 * @param {object} setup as for the battle, with whole ships: a fleet that comes damaged should see worse odds, not weaker pirates
 * @param {number} target the odds we want, 0.4 to 0.95
 * @param {object} [limits] bold: at most so many times as strong as a fair fight
 * @returns {number} `might` for every enemy. Always the same for the same setup and target.
 */
export function mightForOdds(setup, target, { least = 0.8, most = 9, bold = SEA_ASIA.most, steps = 5, tries = 12 } = {}) {
  const ours = setup.fleet ?? [setup.player], fair = mightFor(ours, setup.enemies), won = might => odds({ ...setup, enemies: setup.enemies.map(e => ({ ...e, might })) }, tries);
  let low = Math.max(least, fair * 0.7), high = Math.max(low, Math.min(most, fair * bold));
  for (let i = 0; i < steps; i++) { const middle = Math.round(Math.sqrt(low * high) * 100) / 100; if (won(middle) >= target) low = middle; else high = middle; }
  return Math.round(low * 100) / 100;
}

/**
 * The pirates of one meeting in the Asian seas, without names. @param {object[]} fleet ours, as in setup.fleet, with whole ships @param {() => number} r a random stream of the voyage, 0 to 1
 * @param {object} [effects] setup.effects @param {object[]} [floor] a fleet {sprite, guns}: pirates are at least a fair fight for it, so that ships without guns are in danger
 * @returns {{id: string, sprite: string, level: number, manner?: string, might: number}[]}
 */
export function asianPirates(fleet, r, effects = {}, floor = null) {
  const guns = Math.max(fleet.reduce((n, s) => n + s.guns, 0), floor ? floor.reduce((n, s) => n + s.guns, 0) * 0.5 : 0), fit = SEA_ASIA.groups.filter(g => g.from <= guns && guns <= g.to), group = fit[Math.floor(r() * fit.length)];
  let roll = r(); const target = (SEA_ASIA.odds.find(([share]) => (roll -= share) < 0) ?? SEA_ASIA.odds[0])[1];
  const enemies = group.ships.map(([sprite, level, manner], i) => ({ id: 'abc'[i], sprite, level, ...(manner && { manner }) }));
  const whole = fleet.map(s => ({ ...s, hull: s.hullMax, sails: s.sailsMax })), might = Math.max(mightForOdds({ fleet: whole, enemies, effects }, target), floor ? mightFor(floor, enemies, 0.9) : 0);
  return enemies.map(e => ({ ...e, might }));
}
