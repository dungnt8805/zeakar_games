// Battle simulation, 1 tick = 100 ms (TR-05). Pure. Stream 8. Tick order: naval-combat section 2.
import { reject } from '../core/actions.js';
import { BOSS_ID } from '../core/ids.js';
import { nextRand } from '../core/rng.js';
import { ceilE, clamp } from '../core/round.js';
import { CAPTAINS } from '../data/captains.js';
import { ENEMIES, STAGES } from '../data/enemies.js';
import { GOODS } from '../data/goods.js';
import { SHIPS } from '../data/ships.js';
import { SKILLS, STANCES } from '../data/skills.js';

export const TICK_MS = 100;
// COMBAT_TABLES sections 2, 4 and 7
const BATTLE_CAP = 450, PLAYER_RELOAD = 25, STANCE_LOCK = 20, FLEE_TICKS = 60, LOAD_SLOW = 0.5, JETTISON_CHUNK = 0.1, JETTISON_ESCAPE = 35;
const EXPOSED_MUL = 1.35, HIT_BASE = 0.85, HIT_PER_SPEED = 0.02, HIT_MIN = 0.55, HIT_MAX = 0.95, STORM_HIT = -0.08;
const ESCAPE_PER_TICK = 0.4, ESCAPE_DECAY_PER_TICK = 0.3, ESCAPE_MIN = 0.4, ESCAPE_MAX = 1.5;
const SMOKE_HIT = 0.2, SMOKE_ESCAPE = 8, WIND_RELOAD = 1.6, WIND_DODGE = 0.25, WIND_ESCAPE = 2, PHASE2_HURRY = 20;

/** @typedef {import('../core/types.js').Battle} Battle */
/** @typedef {import('../core/types.js').BattleInput} BattleInput */
/** @typedef {import('../core/types.js').BattleConfig} BattleConfig */

/** Enemy numbers of this fight. @param {string} enemyId @param {string} stage @param {string} shipId @param {number} hullMul */
export function enemyPower(enemyId, stage, shipId, hullMul) {
  const { hull, firepower, reedEase } = ENEMIES[enemyId], power = enemyId === BOSS_ID ? 1 : STAGES[stage].threat * (shipId === 'reed_skiff' ? reedEase : 1);
  return { hull: Math.round(hull * power * hullMul), fire: firepower * power };
}
/** Scale of the enemy table: 10 = an empty reed_skiff without upgrades. load is 0..1. */
export const battleSpeed = (speed, load) => 10 * (speed * (1 - LOAD_SLOW * load)) / SHIPS.reed_skiff.speed;
/** Slots of one jettison bundle. */
export const jettisonChunk = hold => Math.max(1, ceilE(JETTISON_CHUNK * hold));
export const slotsOf = items => items.reduce((n, { goodId, qty }) => n + qty * GOODS[goodId].bulk, 0);
const loadOf = ({ cargo, sealedSlots, ship }, dropped) => (ship.hold > 0 ? clamp((slotsOf(cargo) - slotsOf(dropped) + sealedSlots) / ship.hold, 0, 1) : 0);

/** Reads only config. No tick runs before startBattle. @param {BattleConfig} config @returns {Battle} */
export function createBattle(config) {
  const { enemyId, captainId, ship } = config, enemy = ENEMIES[enemyId], { hull } = enemyPower(enemyId, config.stage, ship.shipId, config.hullMul);
  const skills = ['skill_volley', 'skill_quick_patch', CAPTAINS[captainId].skillId];
  return {
    config, rng: config.seed >>> 0, t: 0, hull: ship.hull, hullMax: ship.hullMax, eHull: hull, eHullMax: hull, stance: null, stanceLock: 0,
    shotIn: PLAYER_RELOAD, eShotIn: enemy.reload, mode: 'normal', modeLeft: enemy.heavyEvery, escape: 0,
    cooldown: Object.fromEntries(skills.map(id => [id, SKILLS[id].startDelay])), smokeLeft: 0, windLeft: 0, rage: false, phase2: false,
    fleeTicks: 0, jettisoned: false, heavySeen: false, dropped: [], load: loadOf(config, []), outcome: null, log: [],
  };
}
/** Opening stance: no lock, logged at tick 0. Works once. @param {Battle} battle @param {string} stanceId */
export function startBattle(battle, stanceId) {
  if (battle.stance || !Object.hasOwn(STANCES, stanceId)) return;
  battle.stance = stanceId;
  battle.log.push([0, 'stance', stanceId]);
}

/** One bundle, cheapest per slot first: config.cargo already has that order. */
function bundle({ cargo, ship }) {
  let need = jettisonChunk(ship.hold);
  return cargo.flatMap(({ goodId, qty }) => {
    const n = Math.min(qty, Math.max(0, Math.ceil(need / GOODS[goodId].bulk)));
    need -= n * GOODS[goodId].bulk;
    return n ? [{ goodId, qty: n }] : [];
  });
}

/** Reject for a button now; notReady = lock, cooldown, not started or over. The stance in use gives null, although pressing it does nothing.
 * @param {Battle} battle @param {BattleInput} input @returns {import('../core/types.js').Reject | null} */
export function inputBlock(battle, { kind, id = '' }) {
  const { config, stance, cooldown } = battle, wait = when => (battle.outcome || when ? reject('notReady') : null);
  if (kind === 'stance' && Object.hasOwn(STANCES, id)) return wait(stance && id !== stance && battle.stanceLock > 0);
  if (kind === 'skill' && Object.hasOwn(cooldown, id)) return wait(!stance || cooldown[id] > 0);
  if (kind !== 'jettison') return reject('invalid');
  if (!config.canJettison) return reject('noDrop');
  if (battle.jettisoned) return reject('dropUsed');
  if (!config.cargo.length) return reject('nothingToDrop');
  return stance === 'stance_withdraw' ? wait(false) : reject('needStance', { stanceId: 'stance_withdraw' });
}

/** One tick. Mutates battle, logs handled inputs. Does nothing before startBattle and after the end.
 * @param {Battle} battle @param {BattleInput[]} inputs in the order received
 * @returns {import('../core/types.js').GameEvent[]} rows of BATTLE_EVENTS; 'end' comes last */
export function stepBattle(battle, inputs) {
  /** @type {import('../core/types.js').GameEvent[]} */
  const events = [];
  if (battle.outcome || !battle.stance) return events;
  const b = battle, { config } = b, { ship } = config, enemy = ENEMIES[config.enemyId], power = enemyPower(config.enemyId, config.stage, ship.shipId, config.hullMul).fire;
  const speed = () => battleSpeed(ship.speed, b.load), odds = side => HIT_BASE + side * (speed() - enemy.speed) * HIT_PER_SPEED + (config.storm ? STORM_HIT : 0);
  const setMode = (mode, ticks) => { b.mode = mode; b.modeLeft = ticks; events.push({ type: 'mode', mode, ticks }); };
  const end = outcome => { b.outcome = outcome; events.push({ type: 'end', outcome }); return events; };

  // Every shot draws two numbers, hit first, also when the hit is certain.
  const damage = (sure, chance, make) => { const hit = nextRand(b) < chance || sure, spread = 0.9 + 0.2 * nextRand(b); return hit ? Math.max(1, Math.round(make(STANCES[b.stance ?? ''], spread))) : 0; };
  const shoot = (mult, skill = null) => {
    const golden = skill === 'skill_golden_shot', open = b.mode === 'exposed';
    const dmg = damage(golden, clamp(odds(1), HIT_MIN, HIT_MAX), (s, spread) => ship.firepower * CAPTAINS[config.captainId].firepowerMul * mult * s.out * spread * (open ? EXPOSED_MUL : golden ? 1 : 1 - enemy.armor));
    b.eHull = Math.max(0, b.eHull - dmg);
    events.push({ type: 'shot', from: 'player', hit: dmg > 0, dmg, heavy: false, skill });
  };
  const enemyShoots = heavy => {
    const chance = clamp(odds(-1) - (b.windLeft > 0 ? WIND_DODGE : 0), HIT_MIN, HIT_MAX) * (b.smokeLeft > 0 ? SMOKE_HIT : 1);
    const dmg = damage(false, chance, (s, spread) => power * (heavy ? enemy.heavyMul : 1) * s.in * spread);
    b.hull = Math.max(0, b.hull - dmg);
    events.push({ type: 'shot', from: 'enemy', hit: dmg > 0, dmg, heavy, skill: null });
  };
  const use = {
    stance(id) { b.stance = id; b.stanceLock = STANCE_LOCK; events.push({ type: 'stance', id }); },
    skill(id) {
      const { cd, duration, mult, heal = 0 } = SKILLS[id], healed = Math.min(b.hullMax - b.hull, Math.round(b.hullMax * heal));
      b.cooldown[id] = cd;
      b.hull += healed;
      events.push({ type: 'skill', id, healed });
      if (mult) shoot(mult, id);
      if (id === 'skill_golden_shot' && b.mode === 'charging') setMode('exposed', enemy.exposed);
      if (id === 'skill_borrow_wind') b.windLeft = duration;
      if (id === 'skill_smoke_veil') { b.smokeLeft = duration; if (b.stance === 'stance_withdraw') b.escape += SMOKE_ESCAPE; }
    },
    jettison() {
      const items = b.dropped = bundle(config);
      b.jettisoned = true;
      b.load = loadOf(config, items);
      b.escape += JETTISON_ESCAPE;
      events.push({ type: 'jettison', units: items.reduce((n, i) => n + i.qty, 0), items: structuredClone(items) });
    },
  };

  b.t += 1;
  for (const input of inputs) {
    const { kind, id = null } = input;
    if (inputBlock(b, input) || (kind === 'stance' && id === b.stance)) continue;
    b.log.push([b.t, kind, id]);
    use[kind](id);
  }
  if (b.eHull > 0 && --b.shotIn <= 0) { shoot(1); b.shotIn = b.windLeft > 0 ? Math.round(PLAYER_RELOAD / WIND_RELOAD) : PLAYER_RELOAD; }
  if (b.eHull <= 0) return end('win');

  const left = b.eHull / b.eHullMax;
  if (!b.rage && left < (enemy.rageBelow ?? 0)) { b.rage = true; events.push({ type: 'rage' }); }
  if (!b.phase2 && left < (enemy.phase2Below ?? 0)) {
    b.phase2 = true;
    if (b.mode === 'normal') b.modeLeft = Math.min(b.modeLeft, PHASE2_HURRY);
    events.push({ type: 'phase2' });
  }
  if (left < (enemy.fleeBelow ?? 0) && ++b.fleeTicks >= FLEE_TICKS && b.stance !== 'stance_close') return end('rout');

  b.modeLeft -= 1;
  if (b.mode === 'normal') {
    if (--b.eShotIn <= 0) { enemyShoots(false); b.eShotIn = Math.round(enemy.reload * (b.rage ? enemy.rageReload ?? 1 : 1)); }
    if (b.modeLeft <= 0) { b.heavySeen = true; setMode('charging', enemy.telegraph); }
  } else if (b.modeLeft <= 0) {
    if (b.mode === 'charging') { enemyShoots(true); setMode('exposed', enemy.exposed); }
    else { setMode('normal', (b.phase2 && enemy.heavyEvery2) || enemy.heavyEvery); b.eShotIn = Math.round(enemy.reload / 2); }
  }
  if (b.hull <= 0) return end('lose');

  if (b.stance === 'stance_withdraw') b.escape += ESCAPE_PER_TICK * clamp(speed() / enemy.speed, ESCAPE_MIN, ESCAPE_MAX) * (b.windLeft > 0 ? WIND_ESCAPE : 1);
  else if (b.stance === 'stance_close') b.escape = Math.max(0, b.escape - ESCAPE_DECAY_PER_TICK);
  if (b.escape >= 100) return end('escape');
  if (b.t >= BATTLE_CAP) return end('timeout');

  for (const key of ['stanceLock', 'smokeLeft', 'windLeft']) b[key] = Math.max(0, b[key] - 1);
  for (const id in b.cooldown) b.cooldown[id] = Math.max(0, b.cooldown[id] - 1);
  return events;
}

/** Plays a log to the end. Inputs that were not possible at their tick have no effect, as in play.
 * @param {BattleConfig} config @param {import('../core/types.js').BattleLogEntry[]} log
 * @returns {Battle | null} null when the log has no opening stance or holds an unknown entry */
export function replayBattle(config, log) {
  const known = (entry, i) => {
    if (!Array.isArray(entry) || entry.length !== 3) return false;
    const [t, kind, id] = entry, inTime = i ? t >= Math.max(1, log[i - 1][0]) && t <= BATTLE_CAP : t === 0 && kind === 'stance';
    return Number.isInteger(t) && inTime && (kind === 'jettison' ? id === null : Object.hasOwn({ stance: STANCES, skill: SKILLS }[kind] ?? {}, id));
  };
  if (!Array.isArray(log) || !log.length || !log.every(known)) return null;
  const battle = createBattle(config);
  startBattle(battle, /** @type {string} */ (log[0][2]));
  for (let at = 1; !battle.outcome;) {
    const inputs = [];
    for (; log[at]?.[0] === battle.t + 1; at++) inputs.push({ kind: log[at][1], id: log[at][2] ?? undefined });
    stepBattle(battle, inputs);
  }
  return battle;
}
