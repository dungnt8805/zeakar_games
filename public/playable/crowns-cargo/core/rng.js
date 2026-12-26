// The only source of chance in the rules. Every number comes from the voyage's seed and a name.

/** @param {string} text @returns {number} uint32 */
export function hash(text) {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
	return h >>> 0;
}
/** @param {number | string} seed @returns {() => number} numbers in [0, 1), always the same for one seed */
export function stream(seed) {
	let a = typeof seed === 'number' ? seed >>> 0 : hash(seed);
	return () => {
		a = (a + 0x6D2B79F5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
/** One number for one name. @param {string} key */
export const roll = key => stream(key)();
/** @param {number} r in [0, 1) @param {number[]} range whole numbers, both ends included */
export const between = (r, [low, high]) => low + Math.floor(r * (high - low + 1));
