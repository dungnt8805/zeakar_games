// Text <-> state, settings and best. Pure. Stream 2. Format: tech/DATA_SCHEMA.md section 5.
import { QUEST_IDS, SAVE_VERSION } from '../core/ids.js';
import { clamp } from '../core/round.js';
import { checkInvariants, isObject } from '../core/state.js';
import { BEST_CAP } from '../data/goods.js';
import { initQuests } from './quests.js';

/** Parsed JSON, or undefined for text that is not JSON. */
const parse = text => { try { return JSON.parse(text); } catch { return undefined; } };

/** The whole state, so that a reload changes no price. Refuses a state with a voyage. @param {import('../core/types.js').State} state @returns {string} JSON under 20 KB */
export function serialize(state) {
  if (state.voyage) throw new Error('a save never holds a voyage');
  return JSON.stringify(state);
}

/** Never throws. @param {string | null} text @returns {{status: 'none' | 'ok' | 'broken', state: import('../core/types.js').State | null}} */
export function deserialize(text) {
  if (text === null || text === undefined) return { status: 'none', state: null };
  try {
    const raw = migrate(parse(text)), state = raw && repair(raw);
    if (state && state.voyage === null && !checkInvariants(state).length) return { status: 'ok', state };
  } catch { /* a shape nobody foresaw is a broken save too */ }
  return { status: 'broken', state: null };
}

/** Fills only what DATA_SCHEMA section 5 allows. A field that is there but wrong stays wrong, so the save is reported as broken. */
function repair(raw) {
  const fill = (key, defaults) => (raw[key] === undefined ? defaults : isObject(raw[key]) ? { ...defaults, ...raw[key] } : raw[key]);
  return {
    ...raw,
    flags: fill('flags', { metRaider: false, bossMet: false, pactReady: false, seenHeavyHint: false }),
    losses: fill('losses', { cutter: 0, boss: 0 }),
    takenOffers: raw.takenOffers === undefined ? { board: 0, ids: [] } : raw.takenOffers,
    tutorialOff: raw.tutorialOff === undefined ? false : raw.tutorialOff,
    rumors: raw.rumors === undefined ? [] : raw.rumors,
    quests: repairQuests(raw.quests === undefined ? {} : raw.quests),
  };
}

/** story-quests section 7: a missing quest is locked, an unknown one is dropped, and the first unfinished one opens when none is open. */
function repairQuests(saved) {
  if (!isObject(saved)) return saved;
  const blank = initQuests();
  const quests = Object.fromEntries(QUEST_IDS.map(id => [id, Object.hasOwn(saved, id) ? saved[id] : { state: 'locked', steps: { ...blank[id]?.steps } }]));
  const states = QUEST_IDS.map(id => quests[id]?.state);
  if (!states.some(s => s === 'active' || s === 'ready')) {
    const first = states.findIndex(s => s !== 'done');
    if (first >= 0 && states[first] === 'locked') quests[QUEST_IDS[first]] = { ...quests[QUEST_IDS[first]], state: 'active' };
  }
  return quests;
}

/** STEPS[v] turns a save of version v into version v + 1. Version 1 is the first, so there is none yet.
 * @type {Readonly<Record<number, (raw: any) => object>>} */
const STEPS = Object.freeze({});

/** The climb behind migrate, with its table and goal as parameters so that tests can use an invented history.
 * @param {any} raw @param {Readonly<Record<number, (raw: any) => object>>} steps @param {number} goal @returns {object | null} */
export function climb(raw, steps, goal) {
  if (!isObject(raw) || !Number.isInteger(raw.v) || raw.v > goal) return null;
  let now = raw;
  while (now.v < goal) {
    if (!Object.hasOwn(steps, now.v)) return null;
    now = { ...steps[now.v](now), v: now.v + 1 };
  }
  return now;
}
/** Raises an older save step by step to SAVE_VERSION. @param {object} raw @returns {object | null} null when the version is unknown or newer */
export function migrate(raw) { return climb(raw, STEPS, SAVE_VERSION); }

/** @type {Readonly<import('../core/types.js').Settings>} */
export const DEFAULT_SETTINGS = Object.freeze({ sound: true, haptics: true, reducedMotion: null, shortcuts: true });
/** Field by field; a wrong type falls back to its default. @param {string | null} text @returns {import('../core/types.js').Settings} */
export function parseSettings(text) {
  const raw = text ? parse(text) : null, out = { ...DEFAULT_SETTINGS };
  if (isObject(raw)) for (const key of Object.keys(out)) if (Object.hasOwn(raw, key) && typeof raw[key] === 'boolean') out[key] = raw[key];
  return out;
}
/** @param {string | null} text @returns {number} whole number 0..BEST_CAP */
export function parseBest(text) {
  const n = text ? parse(text) : 0;
  return Number.isSafeInteger(n) ? clamp(n, 0, BEST_CAP) : 0;
}
