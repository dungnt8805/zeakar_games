// The story of Marco Bellini, "The White Places", for sys/story.js. Texts in i18n/tale.bellini.en.js, outline in docs/games/crowns-cargo/STORIES.md.
// He can fail in small ways: a fight on the way spoils the drawing (story.blots). It costs a few coins and it stays on the chart, and that is all.
import { AMERICAS, BAY, EUROPE } from './tale.regions.js';

export default {
	id: 'bellini', captain: 'marco', first: 'lens', opening: 'start', tracks: true,
	text: { task: 'bellini.task', card: 'bellini.card', pick: 'bellini.pick', end: 'bellini.end' },
	beats: {
		// ---- chapter 1, at home
		lens: { from: 'venice', to: 'venice', begin: 'offer', task: { kind: 'sell', good: 'glass', count: 8, profit: true, ports: ['seville', 'lisbon'] }, coins: 80, face: 'governor-venice', offerFace: 'governor-venice', next: 'quiet' },
		quiet: { to: 'lisbon', begin: 'active', task: { kind: 'quiet', ports: ['lisbon'], count: 1 }, coins: 100, face: 'governor-lisbon', next: 'harbours' },
		harbours: { to: 'venice', begin: 'active', task: { kind: 'visit', ports: ['seville', 'lisbon', 'venice'], by: 'venice' }, coins: 400, blot: { ports: ['seville', 'lisbon', 'venice'], cost: 60, least: 0 }, face: 'agnese', who: 'agnese', opens: ['chapter2'], next: 'coast' },
		// ---- the Americas
		coast: { begin: 'active', auto: true, to: 'havana', task: { kind: 'visit', ports: AMERICAS, by: 'havana' }, coins: 0, blot: { ports: AMERICAS, cost: 60, least: 0 }, face: null, /* the cost is taken off in Lisbon, by `pass` */ next: 'island' },
		island: { begin: 'active', auto: true, to: 'lisbon', task: { kind: 'cross', from: AMERICAS, into: ['lisbon', ...EUROPE.filter(p => p !== 'lisbon')] }, coins: 0, face: null, next: 'pass' },
		// ---- the East
		pass: {
			to: 'lisbon', begin: 'active', task: { kind: 'carry' }, coins: 600, blot: { ports: AMERICAS, cost: 60, least: 0 }, face: 'governor-lisbon', opens: ['asia'], next: 'spring',
			choice: { at: 'report', options: { erase: {}, note: {} } },
		},
		spring: {
			to: BAY, begin: 'active', task: { kind: 'carry' }, coins: 0, face: 'governor-tablebay', next: 'rooms',
			choice: { at: 'report', options: { white: { standing: { [BAY]: 2 } }, draw: { coins: 150 } } },
		},
		rooms: {
			to: 'goa', begin: 'active', task: { kind: 'carry' }, coins: 0, face: 'governor-goa', next: 'depths',
			choice: { at: 'report', options: { own: { standing: { macau: 2 }, next: 'depths' }, spy: { coins: 250, next: 'copies' } } },
		},
		depths: { to: 'malacca', begin: 'active', task: { kind: 'quiet', ports: ['goa', 'malacca', 'macau'], count: 3 }, coins: 300, face: 'governor-malacca', next: 'world' },
		copies: { from: 'goa', to: 'malacca', begin: 'active', task: { kind: 'carry' }, coins: 250, face: 'governor-malacca', next: 'world' },
		world: { to: 'nagasaki', begin: 'active', task: { kind: 'bring', good: 'glass', count: 12 }, coins: 0, face: 'governor-nagasaki', next: 'chart' },
		chart: {
			to: 'venice', begin: 'active', task: { kind: 'carry' }, coins: 0, face: 'agnese', who: 'agnese', next: 'done',
			choice: { at: 'report', options: { both: {}, alone: {} } },
		},
	},
	cards: {
		start: { face: 'marco', person: 'marco', place: 'venice' }, lens: { face: 'marco-amused', person: 'marco', place: 'venice' }, quiet: { face: 'marco', person: 'marco', place: 'lisbon' }, harbours: { face: 'agnese', person: 'agnese', place: 'venice' },
		coast: { face: 'marco-amused', person: 'marco' }, mother: { face: 'marco-worried', person: 'marco' }, masts: { face: 'marco-amused', person: 'marco' }, island: { face: 'marco-worried', person: 'marco' }, pass: { face: 'marco', person: 'marco', place: 'lisbon', by: 'pass' }, spring: { face: 'marco', person: 'marco', place: BAY, by: 'spring' },
		rooms: { face: 'marco', person: 'marco', place: 'goa', by: 'rooms' }, depths: { face: 'marco-amused', person: 'marco', place: 'malacca' }, copies: { face: 'marco-worried', person: 'marco', place: 'malacca' },
		world: { face: 'marco', person: 'marco', place: 'nagasaki' }, chart: { face: 'agnese', person: 'agnese', place: 'venice', by: 'chart' }, end: {},
	},
	/**
	 * The seven white places of the last chart, at = pixels of the chart (1280 x 760). A place with `by` shows what was decided there: drawn = the choices after which it is not white any more.
	 * The others were white before he was born.
	 */
	white: [
		{ id: 'island', by: 'pass', at: [372, 300], drawn: ['erase', 'note'] }, { id: 'spring', by: 'spring', at: [756, 606], drawn: ['draw'] }, { id: 'depths', by: 'rooms', at: [1126, 470], drawn: ['own'] },
		{ id: 'four', at: [1040, 130] }, { id: 'five', at: [900, 588] }, { id: 'six', at: [1130, 272] }, { id: 'seven', at: [608, 606], tiny: true },
	],
	/** Small cards on the long way to the licence and a large ship: after so many voyages in that beat, in whatever port that is. */
	moments: [{ id: 'mother', during: 'coast', after: 3 }, { id: 'masts', during: 'coast', after: 6, crossing: true }],
	/** Scenes after which nobody speaks of prices until we sail (sys/saga.js, graveNow). */
	rest: ['island'],
	icons: {}, more: ['blots'],
};
