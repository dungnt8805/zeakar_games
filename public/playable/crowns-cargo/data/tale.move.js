// Chapter 3 of Inês, "Your Move", for sys/story.js. Texts in i18n/tale.move.en.js, outline in docs/games/crowns-cargo/STORIES.md.
import { ASIA, BAY } from './tale.regions.js';

const STORES = ['wine', 'oil'];

/** The East opens port by port: Macau only when she knows who waits there. */
export default {
	id: 'move', captain: 'ines', first: 'fleet', opening: 'start', tracks: true,
	text: { task: 'move.task', card: 'move.card', pick: 'move.pick', end: 'move.end', meet: 'move.meet' },
	beats: {
		fleet: { from: 'lisbon', to: 'lisbon', begin: 'offer', task: { kind: 'load', goods: STORES, count: 30 }, coins: 0, face: 'governor-lisbon', offerFace: 'governor-lisbon', opens: ['capetown', 'goa'], next: 'stone' },
		stone: {
			to: BAY, begin: 'active', task: { kind: 'bring', goods: ['tobacco', 'cloth'], count: 10 }, coins: 0, face: 'governor-tablebay', next: 'stores',
			choice: { at: 'report', options: { read: {}, sealed: {} } },
		},
		stores: { to: 'goa', begin: 'active', task: { kind: 'bring', goods: STORES, count: 30 }, coins: 1500, face: 'governor-goa', opens: ['malacca'], next: 'paper' },
		paper: {
			from: 'goa', to: 'malacca', begin: 'choose', ask: 'box', task: { kind: 'jobs', ports: ASIA, count: 2 }, coins: 300, face: 'governor-malacca', offerFace: 'rui', asker: 'rui', opens: ['macau', 'nagasaki'], next: 'threads',
			choice: { at: 'choose', options: { aboard: { effects: { repair: 1.2 } }, ashore: { standing: { goa: 2 } } } },
		},
		threads: {
			from: 'malacca', to: 'macau', begin: 'active', coins: 0, face: 'governor-macau', next: 'names',
			task: {
				kind: 'battle',
				foe: { who: 'quick', at: 0.5, ships: [{ id: 'quick', nameKey: 'foe.fairwarning', sprite: 'grab', level: 3, manner: 'grappler' }], hard: { single: 0.95 }, easier: 0.12, least: 0.6, way: { word: 'toll', toll: 300, reward: 0 } },
			},
			choice: { at: 'report', options: { ines: {}, rui: {} } },
		},
		names: {
			from: 'macau', to: 'lisbon', begin: 'active', task: { kind: 'pay', count: 600 }, coins: 0, face: 'governor-lisbon', next: 'done',
			choice: { at: 'report', options: { speaks: {}, writes: {} } },
		},
	},
	cards: {
		start: { face: 'ines', person: 'ines', place: 'lisbon' }, fleet: { face: 'ines-amused', person: 'ines', place: 'lisbon' }, stone: { face: 'ines-worried', person: 'ines', place: BAY, by: 'stone' },
		stores: { face: 'rui', person: 'rui', place: 'goa', by: 'stone' }, box: { face: 'children', person: 'children', place: 'goa' }, paper: { face: 'ines', person: 'ines', place: 'malacca', by: 'paper' },
		threads: { face: 'rui-open', person: 'rui', place: 'macau', by: 'threads' }, names: { face: 'rui-open', person: 'rui', place: 'lisbon', by: 'names' }, end: {},
	},
	more: ['simao'], // a line for the last page that belongs to no choice
	/** Scenes after which nobody speaks of prices until we sail (sys/saga.js, graveNow). */
	rest: ['stores', 'threads', 'names', 'end'],
	icons: { aboard: 'repair', ashore: 'governor' },
};
