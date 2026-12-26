// Jobs from the governors. Rules in sys/jobs.js, texts in i18n/places.en.js. All numbers are first proposals.

export const JOBS = {
	offers: 3, // on the board of one port
	taken: 3, // at a time
	fresh: 8, // days until a taken or lapsed offer is replaced
	near: 14, chanceNear: 0.75, // most jobs go to a port within so many days, where there is one
	open: 12, // an offer stays at least so many days on the board
	tight: 3, // fewer spare days than this: we say so
	kinds: ['deliver', 'deliver', 'passenger', 'letter'], // how often each comes up; a bounty comes first where one is open
	/** days = direct voyage * times + plus, counted from the last day on which the offer can be taken */
	deliver: { times: 1.6, plus: 12, value: [160, 320], valueLevel: 0.5, units: [2, 24], holdShare: 0.4, over: 0.18, overLevel: 0.04 },
	passenger: { times: 1.4, plus: 7, pay: 30, payDay: 5, people: 8 },
	letter: { times: 1.2, plus: 4, pay: 20, payDay: 4, people: 6 },
	bounty: { days: 150 },
	levelPay: 0.1, // passengers and letters pay so much more with each level of standing
	kept: 1, broken: 1, // standing won and lost
};
