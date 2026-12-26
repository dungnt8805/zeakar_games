// Chapter 2 as its own rules had it before the shared engine: what story.test.mjs holds sys/story.js against. For tests only, and never to be changed.

export const EUROPEAN = ['wine', 'salt', 'oil', 'saffron', 'cloth', 'clocks', 'glass'];

/**
 * to = where the beat ends. begin = its first stage: offer (a governor asks), choose (a choice comes first) or active.
 * choice.at = 'report' (with the reward) or 'choose' (before the task starts). Gains of an option: coins, goods, standing, effects (kept), battle (for the story battle only).
 * face = who speaks, a name of art/sheets.js FACES.
 */
export const BEATS = {
	chairs: {
		to: 'havana', begin: 'active', task: { kind: 'sell', goods: EUROPEAN, count: 12 }, coins: 200, face: 'governor-havana', next: 'clock',
		choice: { at: 'report', options: { own: { standing: { havana: 2 } }, borrowed: { coins: 150 } } },
	},
	clock: {
		to: 'veracruz', begin: 'active', task: { kind: 'bring', good: 'clocks', count: 1 }, coins: 0, face: 'merchant-veracruz', next: 'passenger',
		choice: { at: 'report', options: { gift: { goods: { cocoa: 12 }, standing: { veracruz: 2 } }, price: { coins: 350 } } },
	},
	passenger: {
		from: 'veracruz', to: 'cartagena', begin: 'offer', task: { kind: 'carry' }, coins: 200, face: 'governor-cartagena', offerFace: 'governor-veracruz', next: 'wake',
		choice: { at: 'report', options: { planks: { battle: { repairs: 1 } }, powder: { battle: { round: 1.15 } } } },
	},
	wake: {
		from: 'cartagena', to: 'salvador', begin: 'choose', task: { kind: 'battle' }, coins: 500, face: 'governor-salvador', offerFace: 'rook-grave', next: 'moves',
		choice: { at: 'choose', options: { alone: {}, rook: {} } },
	},
	moves: {
		from: 'salvador', to: 'lisbon', begin: 'choose', task: { kind: 'carry' }, coins: 600, face: 'governor-lisbon', offerFace: 'governor-salvador', next: 'done',
		choice: { at: 'choose', options: { aboard: { effects: { repairTime: 0.85 } }, stay: { standing: { salvador: 2 } } } },
	},
};
export const FIRST = 'chairs';

/** The battle of beat 4. hard goes into mightFor() of sys/battle.js. */
export const KALFAS = {
	ship: { id: 'kalfas', nameKey: 'foe.regrets', sprite: 'xebec', level: 3, manner: 'boarder' },
	escort: { id: 'escort', nameKey: 'foe.condolences', sprite: 'sloop', level: 2 },
	at: 0.55, // share of the voyage where he waits
	hard: { both: 0.84, single: 0.95 }, easier: 0.12, least: 0.6, // less after every failed try, but never less than `least`. A single brigantine wins about 8 of 10 against both
	pay: { alone: 500, rook: 200, shown: 0 }, // Rook keeps the difference
};

// The course of chapter 2. Pure rules: every function takes the story as a plain object and returns a new one.

/** @typedef {{id: string, stage: 'offer' | 'choose' | 'active' | 'report' | 'done', sold: number, tries: number, alone: boolean, met: boolean, shown: boolean, chosen: Record<string, string>, card: string | null}} Story2  card = the card of the story that still has to be read */

const begin = (id, chosen, card = null) => ({ id, stage: BEATS[id]?.begin ?? 'done', sold: 0, tries: 0, alone: false, met: false, shown: false, chosen, card });
/** @returns {Story2} */
export const newStory2 = () => begin(FIRST, {}, 'start');

/** The card has been read. After the last one comes the end of the chapter. */
export const read = story => ({ ...story, card: story.card === 'moves' ? 'end' : null });

/** Counts goods sold towards the first beat. Profit does not matter. */
export function sold(story, { at, good, n }) {
	const beat = BEATS[story.id];
	if (story.stage !== 'active' || beat?.task.kind !== 'sell' || at !== beat.to || !beat.task.goods.includes(good) || !(n > 0)) return story;
	const all = Math.min(beat.task.count, story.sold + n);
	return { ...story, sold: all, stage: all === beat.task.count ? 'report' : 'active' };
}
/** The ship makes fast. What is carried has arrived. */
export function arrived(story, { at }) {
	const beat = BEATS[story.id];
	return story.stage === 'active' && beat?.task.kind === 'carry' && at === beat.to ? { ...story, stage: 'report' } : story;
}

/**
 * Who has business with us in this port? cargo = units aboard by good.
 * @returns {{stage: 'offer' | 'choose' | 'report', face: string} | null}
 */
export function business2(story, { at, cargo = {} }) {
	const beat = BEATS[story.id];
	if (!beat || story.stage === 'done') return null;
	if (story.stage === 'offer' || story.stage === 'choose') return at === beat.from ? { stage: story.stage, face: beat.offerFace } : null;
	const ready = story.stage === 'report' || beat.task.kind === 'carry' || (beat.task.kind === 'bring' && (cargo[beat.task.good] ?? 0) >= beat.task.count);
	return ready && at === beat.to ? { stage: 'report', face: beat.face } : null;
}
export const accept2 = (story, here) => (business2(story, here)?.stage === 'offer' ? { ...story, stage: 'active' } : story);

const options = beat => Object.keys(beat.choice.options);
/** Can this option be taken? Goods need room. @returns {'room' | null} what stops it */
export function stopped(story, key, { free }) {
	const goods = BEATS[story.id]?.choice.options[key]?.goods, need = Object.values(goods ?? {}).reduce((sum, n) => sum + n, 0), task = BEATS[story.id]?.task;
	return need > free + (task?.kind === 'bring' ? task.count : 0) ? 'room' : null; // what we hand over makes room
}

/** The numbers for the texts pick.<key>.does and pick.<key>.done, taken from the data. */
export function pickVars(id, key) {
	const o = BEATS[id].choice.options[key], sum = x => Object.values(x ?? {}).reduce((a, b) => a + b, 0), { round, repairTime } = { ...o.battle, ...o.effects };
	return {
		coins: id === 'wake' ? KALFAS.pay[key] : o.coins ?? 0, rest: KALFAS.pay.alone - KALFAS.pay.rook, standing: sum(o.standing), goods: sum(o.goods),
		percent: Math.round(100 * (round ? round - 1 : repairTime ? 1 - repairTime : 0)),
	};
}

/** What the beat pays in coins, without the choice. */
export const rewardOf = story => (story.id === 'wake' ? KALFAS.pay[story.shown ? 'shown' : story.chosen.wake ?? 'alone'] : BEATS[story.id]?.coins ?? 0);

/**
 * A choice that comes before the task. gain: standing to add now, effects to keep.
 * @returns {{story: Story2, gain: object} | null}
 */
export function choose(story, key, here) {
	const beat = BEATS[story.id];
	if (business2(story, here)?.stage !== 'choose' || !options(beat).includes(key)) return null;
	return { story: { ...story, stage: 'active', chosen: { ...story.chosen, [story.id]: key } }, gain: beat.choice.options[key] };
}

/**
 * Ends the beat: the reward and, where the beat has one, the choice that belongs to it. gain: coins (all of them together), goods to add, take = goods handed over, standing.
 * @param {{at: string, cargo?: Record<string, number>, free: number}} here free = room in the hold
 * @returns {{story: Story2, gain: {coins: number, goods?: object, take?: object, standing?: object}} | null} null when it cannot be done
 */
export function report(story, key, here) {
	const beat = BEATS[story.id];
	if (business2(story, here)?.stage !== 'report') return null;
	const asks = beat.choice.at === 'report';
	if (asks && (!options(beat).includes(key) || stopped(story, key, here))) return null;
	const option = asks ? beat.choice.options[key] : {}, chosen = asks ? { ...story.chosen, [story.id]: key } : story.chosen;
	const gain = { ...option, coins: rewardOf(story) + (option.coins ?? 0) };
	if (beat.task.kind === 'bring') gain.take = { [beat.task.good]: beat.task.count };
	return { story: begin(beat.next, chosen, story.id), gain };
}

/**
 * Kalfas waits on every voyage to Salvador until he is beaten or has read the chart.
 * @returns {{kind: 'kalfas', at: number, enemies: object[], hard: number, options: ('fight' | 'turn' | 'show')[], repairs: number, effects: object, name: 'own' | 'borrowed'} | null}
 */
export function meeting2(story, { to }) {
	if (story.id !== 'wake' || !['choose', 'active'].includes(story.stage) || to !== BEATS.wake.to) return null;
	const single = story.alone || story.chosen.wake === 'rook', help = BEATS.passenger.choice.options[story.chosen.passenger]?.battle ?? {};
	return {
		kind: 'kalfas', at: KALFAS.at, enemies: single ? [KALFAS.ship] : [KALFAS.ship, KALFAS.escort],
		hard: Math.round(Math.max(KALFAS.least, KALFAS.hard[single ? 'single' : 'both'] - KALFAS.easier * story.tries) * 100) / 100,
		options: story.met ? ['fight', 'turn', 'show'] : ['fight', 'turn'],
		repairs: help.repairs ?? 0, effects: help.round ? { round: help.round } : {}, name: story.chosen.chairs ?? 'own',
	};
}
/** After the battle. Only Kalfas himself counts, not the word "won". After a failed try the voyage ends where it began. */
export function fought(story, { sunk = [], boarded = [] }) {
	if (story.id !== 'wake') return story;
	return [...sunk, ...boarded].includes(KALFAS.ship.id) ? { ...story, stage: 'report' } : { ...story, tries: story.tries + 1, alone: true, met: true };
}
/** We turned back before the first shot. He is as strong as before, but now we know what he wants. */
export const turned = story => (story.id === 'wake' ? { ...story, met: true } : story);
/** Inês shows him the chart. He goes, and the coins of the task go with him. */
export const show = story => (story.id === 'wake' && story.met ? { ...story, stage: 'report', shown: true } : story);

/** Battle effects that stay for good. */
export const keepsakes = story => BEATS.moves.choice.options[story.chosen.moves]?.effects ?? {};

/** The next step of the story, for the "Next" line. key is a text of story2.en.js; to = the port, go = the place there. */
export function step2(story, { at, cargo = {} }) {
	const beat = BEATS[story.id];
	if (!beat) return null;
	const now = business2(story, { at, cargo });
	if (now) return { key: `next2.${now.stage}.${story.id}`, vars: {}, to: at, go: 'governor' };
	if (story.stage === 'offer' || story.stage === 'choose') return { key: 'next2.back', vars: { port: beat.from }, to: beat.from, go: 'map' };
	if (story.stage === 'report') return { key: 'next2.see', vars: { port: beat.to }, to: beat.to, go: 'map' };
	const left = beat.task.kind === 'sell' ? beat.task.count - story.sold : 0;
	if (at === beat.to && left) return { key: 'next2.sell', vars: { n: left }, to: at, go: 'market' };
	if (beat.task.kind === 'bring' && !(cargo[beat.task.good] >= beat.task.count)) return { key: at === beat.to ? 'next2.clockHere' : 'next2.clock', vars: {}, to: beat.to, go: 'market' };
	if (at === beat.to && beat.task.kind === 'battle') return { key: 'next2.out', vars: { port: BEATS.wake.from }, to: BEATS.wake.from, go: 'map' }; // only if a voyage ended here without him
	return { key: `next2.active.${story.id}`, vars: { port: beat.to }, to: beat.to, go: 'map' };
}

const count = (x, low, high) => (Number.isFinite(x) ? Math.min(high, Math.max(low, Math.round(x))) : low);
/** A story from a save, with everything that cannot be true put right. */
export function readStory2(raw) {
	if (raw?.id !== 'done' && !Object.hasOwn(BEATS, raw?.id ?? '')) return newStory2();
	const chosen = {};
	for (const [id, beat] of Object.entries(BEATS)) if (options(beat).includes(raw.chosen?.[id])) chosen[id] = raw.chosen[id];
	const ids = Object.keys(BEATS), at = raw.id === 'done' ? ids.length : ids.indexOf(raw.id), before = at ? ids[at - 1] : 'start', card = [before, ...(raw.id === 'done' ? ['end'] : [])].includes(raw.card) ? raw.card : null;
	if (raw.id === 'done') return begin('done', chosen, card);
	const beat = BEATS[raw.id], fresh = begin(raw.id, chosen, card), stages = [beat.begin, 'active', 'report'];
	const story = { ...fresh, stage: stages.includes(raw.stage) ? raw.stage : beat.begin, tries: count(raw.tries, 0, 999), alone: !!raw.alone, met: !!raw.met, shown: !!raw.shown };
	if (beat.task.kind === 'sell') { story.sold = count(raw.sold, 0, beat.task.count); if (story.sold === beat.task.count) story.stage = 'report'; else if (story.stage === 'report') story.stage = 'active'; }
	if (beat.task.kind === 'bring') story.stage = 'active'; // the goods in the hold decide
	return story;
}
