// What Marco knows about an enemy before a meeting: one short, true sentence for each ship. Pure. Used by ahead() in sys/voyage.js.
import { createBattle } from './battle.js';

/**
 * @param {object} setup exactly the setup of the coming battle, with its final `seed`: traits are drawn from the seed, so another seed would make the sentence untrue.
 * @returns {{id: string, key: string, vars: {name?: string, nameKey?: string, ship: string}, trait: string|null, manner: string|null}[]} vars.ship is a key; translate it first.
 */
export function intelOf(setup) {
  const alone = (setup.fleet?.length ?? 1) < 2; // hooks need a second ship of ours as the answer; against one ship she rams
  return createBattle(setup).enemies.map(e => ({
    id: e.id, trait: e.trait, manner: e.manner, vars: { name: e.name, nameKey: e.nameKey, ship: `intel.ship.${e.kind}` },
    key: e.manner === 'grappler' && alone ? 'intel.manner.rammer' : e.manner ? `intel.manner.${e.manner}` : e.trait ? `intel.trait.${e.trait}` : 'intel.plain',
  }));
}
/** The sentence itself. t: the game's t(key, vars). */
export const intelText = (one, t) => t(one.key, { name: one.vars.nameKey ? t(one.vars.nameKey) : one.vars.name, ship: t(one.vars.ship) });
