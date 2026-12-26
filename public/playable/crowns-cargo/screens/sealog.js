// What a captain writes into the log on the way: lines of the story that is being told. Which line can come when: data/sealog.js.
import { hash } from '../core/rng.js';
import { BEFORE, HERS, SEALOG } from '../data/sealog.js';
import { book } from '../sys/saga.js';

/** Lines that are true on this voyage. @returns {string[]} keys */
export function trueLines(s, v) {
	const b = book(s), list = b && SEALOG[b.tale.id];
	if (!list) return [];
	const { id, stage, chosen } = b.story, has = ([goods, n]) => goods.reduce((sum, g) => sum + (s.cargo[g]?.n ?? 0), 0) >= n;
	return list.filter(x => (!x.beats || x.beats.includes(id)) && (!x.chose || chosen[x.chose[0]] === x.chose[1]) && (!x.after || x.after !== id || stage !== 'choose') && (!x.to || (!v.hunt && x.to.includes(v.to))) && (!x.cargo || has(x.cargo))).map(x => `sealog.${b.tale.id}.${x.id}`);
}
/** One line of the story for this voyage: never the same twice running while there is another. @returns {string | null} a key */
export function taleLine(s, v) {
	const list = trueLines(s, v);
	return list.length ? list[(hash(`${s.seed}|sealog`) + s.trips) % list.length] : null;
}
/** The line before the battle of a story. @returns {string | null} a key */
export function beforeLine(s, v) {
	const b = v.meeting?.kind === 'story' && book(s), id = b && BEFORE[b.tale.id]?.[b.story.id];
	return id ? `sealog.${b.tale.id}.${id}` : null;
}
/** The key of a usual line, n = 1 to 12, for the captain of this voyage. */
export const usualLine = (s, n) => (HERS.includes(n) && s.captain && s.captain !== 'ines' ? `sealog.usual.${s.captain}` : `log.${n}`);
