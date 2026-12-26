// Chapter 2 of Inês, "The Estrela's Wake", for sys/story.js. Texts in i18n/story2.en.js, outline in docs/games/crowns-cargo/STORY2.md.

const EUROPEAN = ['wine', 'salt', 'oil', 'saffron', 'cloth', 'clocks', 'glass'];

export default {
	id: 'estrela', captain: 'ines', first: 'chairs', opening: 'start', lines: 'next2',
	text: { task: 'task2', card: 'story2', pick: 'pick', end: 'end2' },
	beats: {
		chairs: {
			to: 'havana', begin: 'active', task: { kind: 'sell', goods: EUROPEAN, count: 12 }, coins: 200, face: 'governor-havana', next: 'clock',
			choice: { at: 'report', options: { own: { standing: { havana: 2 } }, borrowed: { coins: 150 } } },
		},
		clock: {
			to: 'veracruz', begin: 'active', task: { kind: 'bring', good: 'clocks', count: 1, line: 'clock' }, coins: 0, face: 'merchant-veracruz', next: 'passenger',
			choice: { at: 'report', options: { gift: { goods: { cocoa: 12 }, standing: { veracruz: 2 } }, price: { coins: 350 } } },
		},
		passenger: {
			from: 'veracruz', to: 'cartagena', begin: 'offer', task: { kind: 'carry' }, coins: 200, face: 'governor-cartagena', offerFace: 'governor-veracruz', next: 'wake',
			choice: { at: 'report', options: { planks: { battle: { repairs: 1 } }, powder: { battle: { round: 1.15 } } } },
		},
		wake: {
			from: 'cartagena', to: 'salvador', begin: 'choose', ask: 'rook', coins: 500, face: 'governor-salvador', offerFace: 'rook-grave', next: 'moves',
			task: {
				kind: 'battle',
				foe: {
					kind: 'kalfas', named: 'chairs', at: 0.55, // share of the voyage where he waits
					ships: [{ id: 'kalfas', nameKey: 'foe.regrets', sprite: 'xebec', level: 3, manner: 'boarder' }, { id: 'escort', nameKey: 'foe.condolences', sprite: 'sloop', level: 2 }],
					hard: { both: 0.84, single: 0.95 }, easier: 0.12, least: 0.6, way: { word: 'show', reward: 0 },
				},
			},
			choice: { at: 'choose', options: { alone: { pay: 500 }, rook: { pay: 200, single: true } } }, // Rook keeps the difference
		},
		moves: {
			from: 'salvador', to: 'lisbon', begin: 'choose', ask: 'bell', task: { kind: 'carry' }, coins: 600, face: 'governor-lisbon', offerFace: 'governor-salvador', next: 'done',
			choice: { at: 'choose', options: { aboard: { effects: { repairTime: 0.85 } }, stay: { standing: { salvador: 2 } } } },
		},
	},
	/** Who stands beside each card, and before which picture. person = the class of the figure and the key of its description. */
	cards: {
		start: { face: 'ines', person: 'ines' }, chairs: { face: 'ines-worried', person: 'ines', place: 'havana' }, clock: { face: 'merchant-veracruz', person: 'luisa', place: 'veracruz' }, passenger: { face: 'ines', person: 'ines', place: 'cartagena' },
		rook: { face: 'rook-grave', person: 'rook', place: 'cartagena' }, hold: { face: 'ines-worried', person: 'ines' }, wake: { face: 'ines', person: 'ines', place: 'salvador' }, bell: { face: 'ines', person: 'ines', place: 'salvador' }, moves: { face: 'ines-amused', person: 'ines', place: 'lisbon' }, end: {},
	},
	/** A small card on the way from the licence to a larger ship: only voyages with the licence count (paced), in whatever port that is. */
	paced: 'licence', moments: [{ id: 'hold', during: 'chairs', after: 3 }],
	icons: { alone: 'round', rook: 'sail', aboard: 'repair', stay: 'governor' },
};
