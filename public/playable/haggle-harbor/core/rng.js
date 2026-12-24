// The only source of randomness in rules. LOCKED. Vectors: balance/ECONOMY_TABLES.md section 1, sea-encounters section 3.

/** @param {string} s @returns {number} uint32 */
export function fnv1a32(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/**
 * Next number of a mulberry32 stream whose uint32 cursor lives in plain JSON (`holder.rng`).
 * @param {{rng: number}} holder cursor is advanced in place
 * @returns {number} in [0, 1)
 */
export function nextRand(holder) {
  const a = holder.rng = (holder.rng + 0x6D2B79F5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** @param {number} seed uint32 @returns {() => number} closure form of the same stream */
export function mulberry32(seed) {
  const holder = { rng: seed >>> 0 };
  return () => nextRand(holder);
}

/** First number of the stream keyed by a string. Economy uses only this. @param {string} key */
export const rand01 = key => nextRand({ rng: fnv1a32(key) });

/**
 * Start cursor of a voyage stream; give it to `nextRand` through a holder.
 * @param {number} seed campaign seed
 * @param {'encounter'|'evade'|'battle'|'loot'} name
 * @param {number} voyageIndex value after the cast-off increment
 */
export const streamSeed = (seed, name, voyageIndex) => fnv1a32(`${seed}|${name}|${voyageIndex}`);
