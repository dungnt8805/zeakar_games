// Holds the current state, calls dispatch(), writes what dispatch() says to persist. Stream 1.
import { STORAGE_KEYS } from './ids.js';
import { dispatch } from './game.js';
import { BEST_CAP } from '../data/goods.js';
import { netWorth } from '../sys/market.js';
import { deserialize, parseBest, parseSettings, serialize } from '../sys/save.js';

/**
 * @typedef {object} Store
 * @property {() => import('./types.js').State | null} getState treat as read-only
 * @property {(action: import('./types.js').Action) => import('./types.js').DispatchResult} dispatch rules, save, best, then listeners, then bus
 * @property {(fn: (state: import('./types.js').State, events: import('./types.js').GameEvent[], result: import('./types.js').DispatchResult) => void) => () => void} subscribe
 * @property {() => {status: 'none' | 'ok' | 'broken', state: import('./types.js').State | null}} peekSave reads without making it current
 * @property {() => boolean} continueSave makes the saved campaign current
 * @property {() => void} close back to title: drops the current campaign, keeps the save
 * @property {() => number} best highest net worth ever saved, 0 when none
 * @property {() => boolean} saveOk false after a failed write of the campaign, until one succeeds; overlay_settings shows it
 * @property {(state: import('./types.js').State) => void} replaceState debug only
 */
/**
 * @param {{storage: import('./storage.js').Storage, bus: import('./bus.js').Bus}} deps
 * @returns {Store}
 */
export function createStore({ storage, bus }) {
  const listeners = new Set();
  let state = null, written = true, top = parseBest(storage.read(STORAGE_KEYS.best));
  const tell = (events, result) => {
    for (const fn of [...listeners]) { try { fn(state, events, result); } catch (error) { console.error(error); } }
  };
  const save = (persist, type) => {
    written = storage.write(STORAGE_KEYS.save, serialize(persist));
    top = Math.max(top, parseBest(storage.read(STORAGE_KEYS.best))); // another tab may have done better
    const worth = type === 'voyage.castOff' ? 0 : Math.min(netWorth(persist), BEST_CAP);
    if (worth > top) { top = worth; storage.write(STORAGE_KEYS.best, JSON.stringify(top)); }
  };
  const peekSave = () => deserialize(storage.read(STORAGE_KEYS.save));
  return {
    getState: () => state,
    dispatch(action) {
      const result = dispatch(state, action);
      if (!result.ok) {
        bus.emit({ type: 'actionRejected', action, reason: result.reason, data: result.data });
        return result;
      }
      state = result.state;
      if (result.persist) save(result.persist, action.type);
      const failed = result.persist && !written;
      tell(result.events, result);
      for (const event of result.events) bus.emit(event);
      if (failed) bus.emit({ type: 'saveFailed' });
      return result;
    },
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    peekSave,
    continueSave() {
      const found = peekSave();
      if (found.status !== 'ok') return false;
      state = found.state;
      return true;
    },
    close() { state = null; },
    best: () => top,
    saveOk: () => written,
    replaceState(next) { state = next; tell([], { ok: true, state, events: [], persist: null }); },
  };
}

/**
 * Settings, exposed as Ctx.settings and Ctx.setSettings. Read once from STORAGE_KEYS.settings through save.parseSettings.
 * set(patch): merge known fields over the current values, apply at once, write JSON, emit settingsChanged {settings}.
 * No change = no write and no event. A failed write keeps the new values for this session and emits saveFailed.
 * @param {{storage: import('./storage.js').Storage, bus: import('./bus.js').Bus}} deps
 * @returns {{get: () => import('./types.js').Settings, set: (patch: Partial<import('./types.js').Settings>) => void}}
 */
export function createSettings({ storage, bus }) {
  let now = Object.freeze(parseSettings(storage.read(STORAGE_KEYS.settings)));
  const fits = (key, value) => typeof value === 'boolean' || (key === 'reducedMotion' && value === null);
  return {
    get: () => now,
    set(patch) {
      const news = Object.entries(patch).filter(([k, v]) => Object.hasOwn(now, k) && fits(k, v) && now[k] !== v);
      if (!news.length) return;
      now = Object.freeze({ ...now, ...Object.fromEntries(news) });
      const ok = storage.write(STORAGE_KEYS.settings, JSON.stringify(now));
      bus.emit({ type: 'settingsChanged', settings: now });
      if (!ok) bus.emit({ type: 'saveFailed' });
    },
  };
}

/** Fresh uint32 campaign seed. Screens use Ctx.newSeed, where ?seed= wins in debug mode. The only unseeded randomness that reaches the rules. @returns {number} */
export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
