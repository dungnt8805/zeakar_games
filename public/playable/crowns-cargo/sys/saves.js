// One saved voyage for each captain. A voyage from before the four captains becomes that of Inês, with her advantage from then on.
import { CAPTAIN_IDS, READY_IDS } from '../data/captains.js';
import { load, newGame, store } from './game.js';

const OLD = 'save', key = captain => `save.${captain}`, LAST = 'captain';
/** A voyage without `captain` as a voyage of Inês. @returns {object | null} */
export const adopt = state => state && (state.captain ? state : load(JSON.stringify({ ...newGame(state.seed, 'ines'), ...state, v: 3, captain: 'ines' })));
/** @param {ReturnType<typeof import('../core/storage.js').createStorage>} storage */
export function createSaves(storage) {
	/** Once: the old voyage moves into the place of Inês. It is deleted only after it has been written there. */
	const move = () => {
		const text = storage.read(OLD);
		if (text === null || storage.read(key('ines')) !== null) return;
		const state = adopt(load(text));
		if (state && storage.write(key('ines'), store(state))) { storage.remove(OLD); if (storage.read(LAST) === null) storage.write(LAST, 'ines'); }
	};
	const read = captain => { if (captain === 'ines') move(); const s = load(storage.read(key(captain))); return s?.captain === captain ? s : null; };
	return {
		read,
		/** @returns {boolean} false when nothing could be written */
		write(state) {
			if (!state.captain) return storage.write(OLD, store(state)); // only in tests
			storage.write(LAST, state.captain); return storage.write(key(state.captain), store(state));
		},
		/** Is there something that cannot be read? Then the title says so instead of silently beginning anew. */
		broken: captain => !read(captain) && (storage.read(key(captain)) !== null || (captain === 'ines' && storage.read(OLD) !== null)),
		/** Puts a text that cannot be read aside, so that a new voyage does not destroy it. @returns {boolean} */
		aside(captain) { const text = this.broken(captain) ? storage.read(key(captain)) ?? storage.read(OLD) : null; if (text !== null) storage.write(`broken.${captain}`, text); return text !== null; },
		remove(captain) { if (captain === 'ines') storage.remove(OLD); storage.remove(key(captain)); },
		/** Every captain who can be chosen, with the voyage that waits, for the choice on the title. @returns {{captain: string, state: object | null}[]} */
		all: () => READY_IDS.map(captain => ({ captain, state: read(captain) })),
		/** Whose voyage "Continue" goes on with. @returns {string | null} */
		last() { move(); const id = storage.read(LAST); return CAPTAIN_IDS.includes(id) && read(id) ? id : CAPTAIN_IDS.find(c => read(c)) ?? null; },
	};
}
