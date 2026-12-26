// What a captain has promised for good from every profit: a part of it goes to a purse that is not ours. Only where the choice of a story says so (effects.tenth).
import { storyKeeps } from './saga.js';

/** Takes the promised part of a profit out of our coins. A coin is never split in the captain's favour. @returns {number} coins given */
export function giveShare(state, profit) {
	const part = storyKeeps(state).tenth ?? 0, given = part && profit > 0 ? Math.ceil(profit * part - 1e-9) : 0;
	state.coins -= given;
	return given;
}
