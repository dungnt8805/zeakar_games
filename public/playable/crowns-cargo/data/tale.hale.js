// The story of Thomas Hale, "In Good Order", for sys/story.js. Texts in i18n/tale.hale.en.js, outline in docs/games/crowns-cargo/STORIES.md.
import { AMERICAS } from './tale.regions.js';

export default {
	id: 'hale', captain: 'thomas', first: 'halfpay', opening: 'start', tracks: true,
	text: { task: 'hale.task', card: 'hale.card', pick: 'hale.pick', end: 'hale.end', meet: 'hale.meet' },
	beats: {
		// ---- chapter 1, at home
		halfpay: {
			from: 'london', to: 'amsterdam', begin: 'offer', coins: 120, face: 'governor-amsterdam', offerFace: 'governor-london', next: 'cloth',
			task: { kind: 'battle', foe: { at: 0.5, ships: [{ id: 'gull', nameKey: 'foe.gull', sprite: 'sloop', level: 1 }], hard: { single: 0.7 }, easier: 0.1, least: 0.5, way: { word: 'show', reward: 60 } } },
		},
		cloth: { to: 'amsterdam', begin: 'active', task: { kind: 'sell', good: 'cloth', count: 8, profit: true }, coins: 100, face: 'governor-amsterdam', next: 'anchor' },
		anchor: {
			from: 'amsterdam', to: 'london', begin: 'offer', coins: 500, face: 'governor-london', offerFace: 'governor-amsterdam', opens: ['chapter2'], next: 'iron',
			task: { kind: 'battle', foe: { at: 0.5, ships: [{ id: 'intent', nameKey: 'foe.intent', sprite: 'brig', level: 2 }], hard: { single: 0.85 }, easier: 0.12, least: 0.55, way: { word: 'show', reward: 200 } } },
		},
		// ---- the Americas
		iron: {
			to: 'havana', begin: 'active', task: { kind: 'prize', ports: AMERICAS }, coins: 250, face: 'governor-havana', next: 'receipts',
			choice: { at: 'report', options: { hand: { standing: { havana: 2 } }, mount: { battle: { round: 1.15, for: 'account' } } } },
		},
		receipts: { to: 'cartagena', begin: 'active', task: { kind: 'officer', officer: 'carpenter', at: 'cartagena' }, coins: 200, face: 'governor-cartagena', next: 'escort' },
		// ---- the East
		escort: { to: 'london', begin: 'active', task: { kind: 'guns', count: 24, less: { officer: 'gunner', count: 16 } }, coins: 0, face: 'governor-london', opens: ['asia'], next: 'pilot' },
		pilot: {
			to: 'malacca', begin: 'active', task: { kind: 'carry' }, coins: 0, face: 'fell', who: 'fell', next: 'account',
			choice: { at: 'report', options: { take: {}, wait: {} } },
		},
		account: {
			from: 'malacca', to: 'goa', begin: 'active', coins: 900, face: 'governor-goa', next: 'court',
			task: { kind: 'battle', foe: { at: 0.6, ships: [{ id: 'account', nameKey: 'foe.account', sprite: 'raider', level: 3, manner: 'mender', mends: 1.8 }], hard: { single: 1.1 }, easier: 0.12, least: 0.6, way: { word: 'show', reward: 400, icon: 'rumour' } } },
		},
		court: {
			to: 'london', begin: 'active', task: { kind: 'carry' }, coins: 0, face: 'governor-london', by: 'pilot', next: 'done',
			choice: { at: 'report', options: { aloud: {}, silent: {}, widows: { next: 'widows' } } },
		},
		widows: { from: 'london', to: 'london', begin: 'active', task: { kind: 'pay', count: 1500 }, coins: 0, face: 'governor-london', next: 'done' },
	},
	cards: {
		start: { face: 'hale', person: 'thomas', place: 'london' }, halfpay: { face: 'hale', person: 'thomas', place: 'amsterdam' }, cloth: { face: 'hale-amused', person: 'thomas', place: 'amsterdam' }, anchor: { face: 'hale-worried', person: 'thomas', place: 'london' },
		iron: { face: 'hale', person: 'thomas', place: 'havana', by: 'iron' }, receipts: { face: 'hale-worried', person: 'thomas', place: 'cartagena' }, escort: { face: 'hale', person: 'thomas', place: 'london' }, pilot: { face: 'fell', person: 'fell', place: 'malacca', by: 'pilot' },
		account: { face: 'hale-worried', person: 'thomas', place: 'goa' }, postage: { face: 'hale', person: 'thomas' }, plates: { face: 'hale-amused', person: 'thomas' }, court: { face: 'hale', person: 'thomas', place: 'london', by: 'court' }, widows: { face: 'hale-amused', person: 'thomas', place: 'london' }, end: {},
	},
	/** Small cards on the long way to the licence and a large ship: after so many voyages in that beat, in whatever port that is. */
	moments: [{ id: 'postage', during: 'iron', after: 2 }, { id: 'plates', during: 'iron', after: 4, crossing: true }],
	/** Scenes after which nobody speaks of prices until we sail (sys/saga.js, graveNow). */
	rest: ['court', 'widows', 'end'],
	icons: {},
};
