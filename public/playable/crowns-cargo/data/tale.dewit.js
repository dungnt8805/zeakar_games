// The story of Annika de Wit, "& Son", for sys/story.js. Texts in i18n/tale.dewit.en.js (from the turn on: tale.dewit.turn.en.js), outline in docs/games/crowns-cargo/STORIES.md.
import { ASIA, EUROPE, EUROPEAN } from './tale.regions.js';

export default {
	id: 'dewit', captain: 'annika', first: 'sign', opening: 'start', tracks: true,
	text: { task: 'dewit.task', card: 'dewit.card', pick: 'dewit.pick', end: 'dewit.end' },
	beats: {
		// ---- chapter 1, at home
		sign: { from: 'amsterdam', to: 'amsterdam', begin: 'offer', task: { kind: 'sell', goods: EUROPEAN, count: 60, profit: true, ports: EUROPE }, coins: 100, face: 'governor-amsterdam', offerFace: 'governor-amsterdam', next: 'room' },
		room: { to: 'amsterdam', begin: 'active', task: { kind: 'store', count: 15 }, coins: 700, face: 'governor-amsterdam', next: 'bearer' },
		bearer: { to: 'london', begin: 'active', task: { kind: 'pay', count: 300 }, coins: 0, face: 'governor-london', opens: ['chapter2'], next: 'order' },
		// ---- the Americas
		order: { to: 'veracruz', begin: 'active', task: { kind: 'bring', good: 'cloth', count: 24 }, coins: 4400, face: 'merchant-veracruz', who: 'luisa', next: 'holder' },
		holder: { to: 'salvador', begin: 'active', task: { kind: 'carry' }, coins: 0, face: 'esperanca', who: 'esperanca', next: 'contract', choice: { at: 'report', options: { tell: {}, later: {} } } },
		// ---- the East
		contract: { to: 'amsterdam', begin: 'active', task: { kind: 'store', count: 60 }, coins: 0, face: 'governor-amsterdam', opens: ['asia'], next: 'uncle' },
		uncle: { to: 'malacca', begin: 'active', task: { kind: 'carry' }, coins: 0, face: 'governor-malacca', next: 'copy', choice: { at: 'report', options: { break: { next: 'price' }, drink: { next: 'copy' } } } },
		price: { from: 'malacca', to: 'malacca', begin: 'active', task: { kind: 'pay', count: 500 }, coins: 0, face: 'governor-malacca', next: 'copper' },
		copy: { to: 'malacca', begin: 'active', task: { kind: 'quiet', ports: ASIA, count: 1 }, coins: 0, face: 'governor-malacca', next: 'copper' },
		copper: { to: 'nagasaki', begin: 'active', task: { kind: 'load', good: 'copperware', count: 30 }, coins: 0, face: 'governor-nagasaki', next: 'book' },
		book: { to: 'salvador', by: 'uncle', begin: 'active', task: { kind: 'carry' }, coins: 0, face: 'esperanca-grave', who: 'esperanca', next: 'last', choice: { at: 'report', options: { purse: { next: 'purse' }, tenth: { effects: { tenth: 0.1 } } } } },
		purse: { from: 'salvador', to: 'salvador', begin: 'active', task: { kind: 'pay', count: 2000 }, coins: 0, face: 'esperanca', who: 'esperanca', next: 'last' },
		last: { to: 'amsterdam', begin: 'active', task: { kind: 'pay', count: 3700 }, coins: 0, face: 'governor-amsterdam', next: 'done', choice: { at: 'report', options: { house: {}, own: {}, none: {} } } },
	},
	cards: {
		start: { face: 'annika', person: 'annika', place: 'amsterdam' }, sign: { face: 'annika', person: 'annika', place: 'amsterdam' }, room: { face: 'annika-amused', person: 'annika', place: 'amsterdam' }, bearer: { face: 'annika-worried', person: 'annika', place: 'london' },
		order: { face: 'merchant-veracruz', person: 'luisa', place: 'veracruz' }, holder: { face: 'esperanca-grave', person: 'esperanca', place: 'salvador' }, contract: { face: 'annika-worried', person: 'annika', place: 'amsterdam' }, uncle: { face: 'annika-worried', person: 'annika', place: 'malacca', by: 'uncle' }, price: { face: 'annika-worried', person: 'annika', place: 'malacca' }, copy: { face: 'annika-worried', person: 'annika', place: 'malacca' },
		page: { face: 'annika-worried', person: 'annika' }, orange: { face: 'annika-amused', person: 'annika' }, reader: { face: 'annika-worried', person: 'annika' },
		copper: { face: 'annika-worried', person: 'annika', place: 'nagasaki' }, book: { face: 'esperanca-grave', person: 'esperanca', place: 'salvador' }, purse: { face: 'esperanca', person: 'esperanca', place: 'salvador' }, last: { face: 'annika-worried', person: 'annika', place: 'amsterdam' }, end: {},
	},
	/** Small moments on the long way to the licence and the 24 cloth: they ask nothing and stop nothing. */
	moments: [{ id: 'page', during: 'order', after: 2 }, { id: 'orange', during: 'order', after: 5 }, { id: 'reader', during: 'order', after: 8, crossing: true }],
	/** Nothing celebrates here: no coin and no fanfare is heard at these beats and cards, and the music is silent. */
	still: ['holder', 'copper', 'book', 'purse', 'end'],
	/** After these, and while they wait for us, she does not smile, and "Next" gives no advice on trade until we sail (sys/saga.js, graveNow). */
	rest: ['holder', 'uncle', 'price', 'copy', 'copper', 'book', 'purse', 'last', 'end'],
	icons: {},
};
