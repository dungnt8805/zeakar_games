// Injected storage (TR-11). The only file that touches localStorage. Stream 1.

/** @typedef {{getItem(key: string): string | null, setItem(key: string, text: string): void, removeItem(key: string): void}} Backend */
/**
 * @typedef {object} Storage
 * @property {(key: string) => string | null} read null when missing or blocked
 * @property {(key: string, text: string) => boolean} write false when blocked or full; never throws
 * @property {(key: string) => boolean} remove
 */

/** @param {() => Backend} getBackend called inside try, because reading window.localStorage may itself throw @returns {Storage} */
export function createStorage(getBackend) {
  const attempt = (run, failed) => { try { return run(getBackend()); } catch { return failed; } };
  return {
    read: key => attempt(b => b.getItem(key), null),
    write: (key, text) => attempt(b => { b.setItem(key, text); return true; }, false),
    remove: key => attempt(b => { b.removeItem(key); return true; }, false),
  };
}

/** In-memory backend for tests and for ?debug=1 (TR-08). @param {Record<string, string>} [seed] @returns {Backend} */
export function memoryBackend(seed = {}) {
  const map = new Map(Object.entries(seed));
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => { map.set(k, String(v)); }, removeItem: k => { map.delete(k); } };
}
