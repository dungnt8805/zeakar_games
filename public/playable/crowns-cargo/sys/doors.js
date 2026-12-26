// Which doors of a port are open. They open one at a time, and all of it follows from the voyage so far, so nothing has to be saved.
import { QUESTS } from '../data/quests.js';

const since = state => (state.quest.id === 'done' ? state.trips - (state.ended?.trips ?? 0) : -1);
/** Voyages after chapter 1 until a door opens. */
const AFTER = { board: 0, hands: 0, warehouse: 1, money: 2 };

/**
 * @param {'market' | 'shipyard' | 'governor' | 'tavern' | 'warehouse' | 'money' | 'board' | 'hands'} id board = the governors' jobs, hands = officers for hire in the tavern
 * @returns {{open: boolean, fresh: boolean, left: number | null}} fresh = it opened with this visit; left = voyages until it opens, null = chapter 1 has to end first
 */
export function door(state, id) {
	if (id === 'tavern') { const open = state.quest.id !== 'cargo'; return { open, fresh: state.quest.id === 'letters' && state.at === QUESTS.cargo.to, left: null }; } // the governor of London has paid
	if (!Object.hasOwn(AFTER, id)) return { open: true, fresh: false, left: 0 };
	const n = since(state), left = AFTER[id] - n;
	return { open: n >= AFTER[id], fresh: left === 0, left: n < 0 ? null : Math.max(0, left) };
}
/** The door that has opened just now, for the captain's words, or null. */
export const newDoor = state => ['money', 'warehouse', 'board', 'tavern'].find(id => door(state, id).fresh) ?? null;
