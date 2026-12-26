// Lines of the log for the stories, for screens/sealog.js. Texts: sealog.<tale>.<id> in i18n/sealog.en.js.
// beats = only while the story is there (left out = always), chose = only after this decision, to = only on the way there, after = not while this beat still waits for its first choice, cargo = [goods, units] that must be aboard. What a line says has to be true whenever it can come.
import { BAY } from './asia.js';

/** Annika's way before the turn. */
const LIGHT = ['sign', 'room', 'bearer', 'order', 'holder'];
const EAST = ['goa', 'malacca', 'macau'];
export const SEALOG = {
	move: [
		{ id: 'tenth', beats: ['fleet', 'stone'] }, { id: 'garrison', beats: ['fleet', 'stone', 'stores'], cargo: [['wine', 'oil'], 1] }, { id: 'stars', to: [BAY] },
		{ id: 'read', beats: ['stores'], chose: ['stone', 'read'] }, { id: 'sealed', beats: ['stores'], chose: ['stone', 'sealed'] },
		{ id: 'questions', beats: ['paper', 'threads'], after: 'paper' }, { id: 'planks', beats: ['paper', 'threads'], after: 'paper' }, { id: 'fish', beats: ['paper', 'threads'], after: 'paper' }, { id: 'chess', beats: ['paper', 'threads'], after: 'paper' }, { id: 'far', beats: ['paper', 'threads'], after: 'paper' },
		{ id: 'mended', beats: ['paper', 'threads', 'names', 'done'], chose: ['paper', 'aboard'] }, { id: 'move', beats: ['paper', 'threads', 'names', 'done'], chose: ['paper', 'aboard'] },
		{ id: 'one', beats: ['names', 'done'] }, { id: 'three', beats: ['names'] }, { id: 'card', beats: ['done'], chose: ['paper', 'aboard'] },
	],
	hale: [
		{ id: 'sing' }, { id: 'practice' }, { id: 'wool', beats: ['cloth'], cargo: [['cloth'], 1] }, { id: 'nothing', beats: ['iron', 'receipts', 'escort', 'done'] },
		{ id: 'count', beats: ['iron'] }, { id: 'smythe', beats: ['iron'] }, { id: 'blanket', beats: ['receipts', 'escort', 'pilot', 'account', 'court', 'widows', 'done'], chose: ['iron', 'mount'] },
		{ id: 'knock', beats: ['receipts', 'escort'] }, { id: 'buttons', beats: ['pilot'] },
		{ id: 'four', beats: ['account', 'court'] }, { id: 'sleep', beats: ['account', 'court'] }, { id: 'button', beats: ['account', 'court'], chose: ['pilot', 'wait'] }, { id: 'paper', beats: ['account', 'court'], chose: ['pilot', 'take'] },
		{ id: 'books', beats: ['court'] }, { id: 'hat', beats: ['widows'] }, { id: 'six', beats: ['done'] },
	],
	bellini: [
		{ id: 'sail' }, { id: 'fold' }, { id: 'reader' }, { id: 'straw', beats: ['lens', 'world'], cargo: [['glass'], 1] }, { id: 'whisper', beats: ['quiet'], to: ['lisbon'] }, { id: 'upside', beats: ['harbours', 'coast'] }, { id: 'capes', beats: ['harbours', 'coast'] },
		{ id: 'plate', beats: ['coast', 'island'] }, { id: 'soup', beats: ['pass'] }, { id: 'cloud', beats: ['spring', 'rooms', 'depths', 'copies', 'world', 'chart', 'done'] }, { id: 'south', to: [BAY] },
		{ id: 'secret', beats: ['rooms', 'depths', 'copies', 'world'], chose: ['spring', 'white'] }, { id: 'underneath', beats: ['rooms', 'depths', 'copies', 'world', 'chart'], chose: ['spring', 'draw'] },
		{ id: 'lead', beats: ['depths'], to: EAST }, { id: 'coat', beats: ['copies'] }, { id: 'fish', beats: ['world'], cargo: [['glass'], 12] }, { id: 'pens', beats: ['chart'] }, { id: 'names', beats: ['done'] },
	],
	/** Her jokes stop in Salvador, and a few come back at the end. */
	dewit: [
		...['leak', 'free', 'wager', 'string'].map(id => ({ id, beats: [...LIGHT, 'done'] })), ...['sunset', 'coin', 'lamp'].map(id => ({ id, beats: LIGHT })),
		{ id: 'column', beats: ['contract', 'uncle', 'price', 'copy', 'copper'] }, { id: 'fair', beats: ['contract', 'uncle', 'price', 'copy', 'copper', 'book'] }, { id: 'daylight', beats: ['contract', 'uncle', 'copper'] },
		{ id: 'ribbon', beats: ['price', 'copy'] }, { id: 'half', beats: ['copy'] }, { id: 'aloud', beats: ['book'] }, { id: 'asked', beats: ['book', 'purse', 'last'] }, { id: 'thanks', beats: ['purse', 'last'] }, { id: 'with', beats: ['done'] },
	],
};
/** Before the battle of a story: the line of that voyage. */
export const BEFORE = { move: { threads: 'paint' }, hale: { halfpay: 'quiet', anchor: 'quiet', account: 'quiet' } };
/** Usual lines that only Inês can write: log.11 is about her father. The others have one of their own. */
export const HERS = [11];
