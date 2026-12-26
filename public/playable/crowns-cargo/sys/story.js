// The course of any story. A story is data (data/tale.*.js) and text (i18n/); nothing here knows a name, a port or a good.
// Pure rules: tell(tale) gives functions that take the story as a plain object and return a new one.

/** @typedef {{id: string, stage: 'offer' | 'choose' | 'active' | 'report' | 'done', sold: number, tries: number, alone: boolean, met: boolean, shown: boolean, chosen: Record<string, string>, card: string | null, list?: string[], blots?: number, sheets?: Record<string, 0 | 1>, pace?: number}} Story
 * sold = how far a task has come: units, coins, jobs or voyages. card = the card that still has to be read. list = ports called at in this beat, blots = drawings that a fight has spoiled, sheets = every port drawn so far, 1 = spoiled (these three only where tale.tracks), pace = voyages made in this beat, from the first one on, seen = its small moments that have been shown (both only where tale.moments) */
/** @typedef {{at: string, cargo?: Record<string, number>, free?: number, coins?: number, guns?: number, officers?: string[], stored?: number, jobs?: number}} Here
 * What is true on this quay now: units aboard by good, room in the hold, guns of the fleet, units in the warehouse of this port, jobs that end here and have been taken. */

const sum = x => Object.values(x ?? {}).reduce((a, b) => a + b, 0);
const range = (x, low, high) => (Number.isFinite(x) ? Math.min(high, Math.max(low, Math.round(x))) : low);
const goodsOf = task => task.goods ?? [task.good];
const aboard = (task, cargo = {}) => goodsOf(task).reduce((n, g) => n + (cargo[g] ?? 0), 0);
/** The units that are handed over, from the largest heap first. */
function taken(task, cargo = {}) {
	if (task.good) return { [task.good]: task.count };
	const take = {}; let left = task.count;
	for (const g of goodsOf(task).filter(g => cargo[g] > 0).sort((a, b) => cargo[b] - cargo[a])) { const n = Math.min(left, cargo[g]); if (n) take[g] = n; left -= n; }
	return take;
}

/**
 * The kinds of tasks. ready = done by what is true on the quay; have = how far that has come; place = where in the port one gets on with it.
 * Kinds without ready are counted while things happen (sold, arrived, prize, payIn, fought) and stand in story.sold.
 */
export const KINDS = {
	sell: { place: 'market' },
	bring: { place: 'market', have: (task, here) => aboard(task, here.cargo), takes: true },
	load: { place: 'market', have: (task, here) => aboard(task, here.cargo) }, // stays aboard
	guns: { place: 'shipyard', have: (task, here) => here.guns ?? 0, need: (task, here) => (task.less && here.officers?.includes(task.less.officer) ? task.less.count : task.count) },
	officer: { place: 'tavern', have: (task, here) => (here.officers?.includes(task.officer) ? 1 : 0), need: () => 1 },
	store: { place: 'warehouse', have: (task, here) => here.stored ?? 0 },
	carry: {}, battle: {}, cross: {},
	pay: { place: 'governor' }, // coins, in any number of parts
	jobs: {}, prize: {}, quiet: {}, visit: {},
};
/** Kinds that story.sold counts, up to task.count. */
const COUNTED = ['sell', 'pay', 'jobs', 'quiet'];

/** @param {object} tale a file data/tale.*.js */
export function tell(tale) {
	const { beats } = tale, ids = Object.keys(beats);
	const begin = (id, chosen, card = null, { blots = 0, sheets = {} } = {}) => ({ id, stage: beats[id]?.begin ?? 'done', sold: 0, tries: 0, alone: false, met: false, shown: false, chosen, card, ...(tale.tracks ? { list: [], blots, sheets } : {}) });
	const options = beat => Object.keys(beat.choice?.options ?? {});
	const optionOf = (story, id = story.id) => beats[id]?.choice?.options[story.chosen[id]];
	const nextOf = (story, id) => optionOf(story, id)?.next ?? beats[id].next;
	const full = (beat, n) => n >= beat.task.count;
	const count = (story, n) => { const all = Math.min(beats[story.id].task.count, story.sold + n); return { ...story, sold: all, stage: full(beats[story.id], all) ? 'report' : 'active' }; };
	const now = (story, kind) => story.stage === 'active' && beats[story.id]?.task.kind === kind && beats[story.id];
	/** An option as the state gets it: without what only the story needs to know. */
	const gift = ({ next, pay, single, ...rest } = {}) => rest;

	/** @returns {Story} */
	const newStory = () => begin(tale.first, {}, tale.opening);
	/** The card has been read. After the last one comes the end. */
	const read = story => ({ ...story, card: story.id === 'done' && story.card !== null && story.card !== 'end' ? 'end' : null });
	/** The beats behind us, in the order in which they were lived. */
	function done(story) {
		const path = [];
		for (let id = tale.first; id !== story.id; id = nextOf(story, id)) { if (!beats[id] || path.includes(id)) return story.id === 'done' ? ids : ids.slice(0, ids.indexOf(story.id)); path.push(id); }
		return path;
	}
	/** What finished beats have opened: 'americas', 'asia' and whatever a tale names. */
	const opened = story => done(story).flatMap(id => beats[id].opens ?? []);

	// ---- things that happen on the way
	/** Counts goods sold. Profit matters only where the task says so. */
	function sold(story, { at, good, n, profit = 1 }) {
		const beat = now(story, 'sell');
		return beat && (beat.task.ports ? beat.task.ports.includes(at) : at === beat.to) && goodsOf(beat.task).includes(good) && n > 0 && !(beat.task.profit && !(profit > 0)) ? count(story, n) : story;
	}
	/**
	 * The ship makes fast. fought = there was a battle on this voyage (a flight or a payment is a quiet voyage).
	 * regions = the port's region by name, for a task that asks for a crossing.
	 */
	function arrived(story, voyage) {
		const after = called(story, voyage);
		if (!tale.moments || (tale.paced === 'licence' && !voyage.licensed) || after.id !== story.id || after.stage !== 'active' || after.card) return after;
		const pace = Math.min(99, (after.pace ?? 0) + 1); // a long wait has small moments of its own
		const seen = after.seen ?? [], open = tale.moments.filter(m => m.during === after.id && !seen.includes(m.id));
		const card = (voyage.crossed && open.find(m => m.crossing)?.id) || (open.find(m => m.after <= pace)?.id ?? null); // one card a voyage; `crossing` = at the latest when we cross from Europe to the Americas
		return { ...after, pace, ...(card && { seen: [...seen, card] }), card };
	}
	function called(story, { at, from = null, fought = false }) {
		const beat = beats[story.id], task = beat?.task;
		if (story.stage !== 'active' || !task) return story;
		if (task.kind === 'carry') return at === beat.to ? { ...story, stage: 'report' } : story;
		if (task.kind === 'cross') return task.from.includes(from) && task.into.includes(at) ? finished({ ...story, stage: 'report' }) : story;
		if (task.kind === 'quiet') return from === at || (task.ports && !task.ports.includes(at)) ? story : fought ? { ...story, blots: story.blots + 1 } : count(story, 1);
		if (task.kind === 'visit' && task.ports.includes(at) && !story.list.includes(at)) {
			const list = [...story.list, at], all = list.length === task.ports.length;
			return finished({ ...story, list, sold: story.sold + (fought ? 0 : 1), blots: story.blots + (fought ? 1 : 0), sheets: { ...story.sheets, [at]: fought ? 1 : 0 }, stage: all ? 'report' : 'active' });
		}
		return story;
	}
	/** A beat with `auto` needs nobody: it closes itself, at sea or on the quay, and leaves its card. */
	const finished = story => (story.stage === 'report' && beats[story.id].auto ? begin(nextOf(story, story.id), story.chosen, story.id, story) : story);
	/** A job has been kept in this port. task.ports = where it counts; without them only where the beat ends. */
	const jobKept = (story, { at }) => { const beat = now(story, 'jobs'); return beat && (beat.task.ports ?? [beat.to]).includes(at) ? count(story, 1) : story; };
	/** A battle with ordinary pirates is over, on the way between these ports. Won or lost, we have seen what we wanted to see. */
	const prize = (story, { from, to }) => { const beat = now(story, 'prize'); return beat && beat.task.ports.includes(from) && beat.task.ports.includes(to) ? { ...story, stage: 'report' } : story; };
	/** Does the story want pirates on this way? Then they come for certain. */
	const wantsPirates = (story, { from, to }) => { const beat = now(story, 'prize'); return !!beat && beat.task.ports.includes(from) && beat.task.ports.includes(to); };
	/** Pays a part. @returns {{story: Story, paid: number}} */
	function payIn(story, amount, { at, coins }) {
		const beat = now(story, 'pay'), paid = beat && at === beat.to ? Math.max(0, Math.floor(Math.min(amount, coins, beat.task.count - story.sold))) : 0;
		return paid ? { story: count(story, paid), paid } : { story, paid: 0 };
	}

	// ---- the people of the story
	const need = (task, here) => KINDS[task.kind].need?.(task, here) ?? task.count;
	const ready = (task, here) => !!KINDS[task.kind].have && KINDS[task.kind].have(task, here) >= need(task, here);
	/**
	 * Who has business with us in this port? pay = a sum is paid here in parts.
	 * @param {Story} story @param {Here} here
	 * @returns {{stage: 'offer' | 'choose' | 'report' | 'pay', face: string} | null}
	 */
	function business(story, here) {
		const beat = beats[story.id];
		if (!beat || story.stage === 'done') return null;
		if (story.stage === 'offer' || story.stage === 'choose') return here.at === beat.from ? { stage: story.stage, face: beat.offerFace } : null;
		if (here.at !== beat.to) return null;
		if (story.stage === 'report' || beat.task.kind === 'carry' || ready(beat.task, here)) return { stage: 'report', face: beat.face };
		return beat.task.kind === 'pay' ? { stage: 'pay', face: beat.face } : null;
	}
	const accept = (story, here) => (business(story, here)?.stage === 'offer' ? { ...story, stage: 'active' } : story);
	/** Can this option be taken? Goods need room. @returns {'room' | null} what stops it */
	function stopped(story, key, { free }) {
		const beat = beats[story.id], task = beat?.task;
		return sum(beat?.choice?.options[key]?.goods) > free + (task && KINDS[task.kind].takes ? task.count : 0) ? 'room' : null; // what we hand over makes room
	}
	/** The numbers for the texts of an option, taken from the data. */
	function pickVars(id, key) {
		const beat = beats[id], o = beat.choice.options[key], { round, repairTime, reload, repair, tenth } = { ...o.battle, ...o.effects }, after = beats[o.next]?.task;
		return {
			coins: o.pay ?? o.coins ?? 0, rest: o.pay === undefined ? 0 : beat.coins - o.pay, standing: sum(o.standing), goods: sum(o.goods),
			percent: Math.round(100 * (round ? round - 1 : repairTime ? 1 - repairTime : reload ? 1 - reload : repair ? repair - 1 : tenth ?? 0)),
			sum: after?.kind === 'pay' ? after.count : 0,
		};
	}
	/** The numbers for the texts of a beat (do, offer, report), taken from the data. */
	function taskVars(id) {
		const { task, coins, blot } = beats[id];
		return { n: task.count ?? task.ports?.length ?? 0, less: task.less?.count ?? 0, coins, cost: blot?.cost ?? 0, least: blot?.least ?? 0, other: task.foe?.way.reward ?? 0, toll: task.foe?.way.toll ?? 0 };
	}
	/** The drawings that this beat asks for and a fight has spoiled. @returns {string[]} ports */
	const spoiled = story => (beats[story.id]?.blot?.ports ?? []).filter(p => story.sheets?.[p]);
	/** What the beat pays in coins, without the choice. */
	function rewardOf(story) {
		const beat = beats[story.id];
		if (!beat) return 0;
		const coins = story.shown ? beat.task.foe.way.reward : optionOf(story)?.pay ?? beat.coins;
		return beat.blot ? Math.max(beat.blot.least, coins - beat.blot.cost * spoiled(story).length) : coins; // a spoiled drawing is worth less
	}
	/** A choice that comes before the task. @returns {{story: Story, gain: object} | null} */
	function choose(story, key, here) {
		const beat = beats[story.id];
		if (business(story, here)?.stage !== 'choose' || !options(beat).includes(key)) return null;
		return { story: { ...story, stage: 'active', chosen: { ...story.chosen, [story.id]: key } }, gain: gift(beat.choice.options[key]) };
	}
	/**
	 * Ends the beat: the reward and, where the beat has one, the choice that belongs to it. take = goods handed over.
	 * @returns {{story: Story, gain: {coins: number, goods?: object, take?: object, standing?: object}} | null} null when it cannot be done
	 */
	function report(story, key, here) {
		const beat = beats[story.id];
		if (business(story, here)?.stage !== 'report') return null;
		const asks = beat.choice?.at === 'report';
		if (asks && (!options(beat).includes(key) || stopped(story, key, here))) return null;
		const option = asks ? beat.choice.options[key] : {}, chosen = asks ? { ...story.chosen, [story.id]: key } : story.chosen;
		const gain = { ...gift(option), coins: rewardOf(story) + (option.coins ?? 0) };
		if (KINDS[beat.task.kind].takes) gain.take = taken(beat.task, here.cargo);
		const after = begin(nextOf({ chosen }, story.id), chosen, story.id, story), calls = beats[after.id]?.task;
		if (calls?.kind === 'visit' && calls.ports.includes(here.at)) { after.list = [here.at]; after.sold = 1; after.sheets = { ...after.sheets, [here.at]: 0 }; } // we are already in one of them
		return { story: after, gain };
	}

	// ---- the battle of a beat
	const battleNow = (story, stages) => { const beat = beats[story.id]; return beat?.task.kind === 'battle' && stages.includes(story.stage) ? beat.task.foe : null; };
	/** Help for this battle from earlier choices. */
	const helpFor = story => Object.keys(story.chosen).map(id => optionOf(story, id)?.battle).filter(Boolean).filter(b => !b.for || b.for === story.id);
	/**
	 * The enemy of the story waits on every voyage to the end of the beat until he is beaten or the other way has been found.
	 * options: fight, turn, and foe.way.word once we have met. toll = what the other way costs now.
	 * @param {{to: string, coins?: number}} voyage
	 */
	function meeting(story, { to, coins = 0 }) {
		const foe = battleNow(story, ['choose', 'active']);
		if (!foe || to !== beats[story.id].to) return null;
		const single = foe.ships.length === 1 || story.alone || !!optionOf(story)?.single, help = Object.assign({}, ...helpFor(story)), { repairs = 0, for: _, ...effects } = help;
		return {
			kind: foe.kind ?? 'story', at: foe.at, enemies: single ? [foe.ships[0]] : foe.ships,
			hard: Math.round(Math.max(foe.least, foe.hard[single ? 'single' : 'both'] - foe.easier * story.tries) * 100) / 100,
			options: story.met ? ['fight', 'turn', foe.way.word] : ['fight', 'turn'],
			repairs, effects, name: foe.named ? story.chosen[foe.named] ?? options(beats[foe.named])[0] : null,
			...(foe.way.toll ? { toll: Math.min(foe.way.toll, Math.floor(coins / 2)) } : {}),
		};
	}
	/** After the battle. Only the first ship counts, not the word "won". After a failed try the voyage ends where it began. */
	function fought(story, { sunk = [], boarded = [] }) {
		const foe = beats[story.id]?.task.foe;
		if (!foe) return story;
		return [...sunk, ...boarded].includes(foe.ships[0].id) ? { ...story, stage: 'report' } : { ...story, tries: story.tries + 1, alone: true, met: true };
	}
	/** We turned back before the first shot. They are as strong as before, but now we know what they want. */
	const turned = story => (beats[story.id]?.task.foe ? { ...story, met: true } : story);
	/** The way without a battle. */
	const show = story => (beats[story.id]?.task.foe && story.met ? { ...story, stage: 'report', shown: true } : story);
	/** Effects that stay for good. */
	const keepsakes = story => Object.assign({}, ...Object.keys(story.chosen).map(id => optionOf(story, id)?.effects));

	// ---- cards and the next step
	/**
	 * The key of a text of this story. part: '', do, offer, report, title, go, ask. A beat or card with `by` speaks differently after an earlier choice:
	 * by: 'stone' means that the text ends in .<what was chosen in the beat stone>, for the parts named in `parts` (report and the card's own text without them).
	 */
	function textKey(story, kind, id, part = '') {
		const own = kind === 'card' ? tale.cards[id] : beats[id], base = `${tale.text[kind]}.${id}${part && `.${part}`}`;
		if (kind === 'task' && part === 'report' && story.shown && story.id === id && own.task.foe) return `${base}Shown`;
		return own?.by && (own.parts ?? (kind === 'card' ? [''] : ['report'])).includes(part) && story.chosen[own.by] ? `${base}.${story.chosen[own.by]}` : base;
	}
	/** The card that waits to be shown here: one that has to be read, or a choice before a task. */
	const cardHere = (story, here) => story.card ?? (business(story, here)?.stage === 'choose' ? beats[story.id].ask : null);
	/**
	 * The next step, for the "Next" line. to = the port, go = the place there, need = goods that are missing.
	 * With tale.lines every beat has lines of its own; otherwise the lines step.* are shared by all stories, and who = the key of the person.
	 */
	function step(story, here) {
		const beat = beats[story.id];
		if (!beat) return null;
		const { task } = beat, { at, cargo = {} } = here, met = business(story, here), who = `${beat.who ?? `gov.${beat.to}`}`;
		const line = (name, vars, to, go, more) => ({ key: tale.lines ? `${tale.lines}.${name}` : `step.${name}`, vars, to, go, ...(tale.lines ? {} : more) });
		if (met) return tale.lines ? line(`${met.stage}.${story.id}`, {}, at, 'governor') : line(met.stage, { who: met.stage === 'offer' || met.stage === 'choose' ? beat.asker ?? `gov.${beat.from}` : who, n: task.count - story.sold }, at, 'governor');
		if (story.stage === 'offer' || story.stage === 'choose') return line('back', { port: beat.from }, beat.from, 'map');
		if (story.stage === 'report') return line('see', tale.lines ? { port: beat.to } : { port: beat.to, who }, beat.to, 'map');
		const left = task.kind === 'sell' ? task.count - story.sold : 0;
		if (left && (task.ports ? task.ports.includes(at) : at === beat.to)) return line('sell', { n: left }, at, 'market', { need: goodsOf(task) });
		if (left && task.ports) return line('sellAt', { n: left }, task.ports[0], 'map', { any: task.ports, need: goodsOf(task) });
		if (task.kind === 'bring' && !ready(task, here)) return tale.lines ? line(at === beat.to ? `${task.line}Here` : task.line, {}, beat.to, 'market') : line('bring', { n: task.count - aboard(task, cargo), port: beat.to }, beat.to, 'market', { need: goodsOf(task) });
		if (at === beat.to && task.kind === 'battle') return line('out', { port: beat.from }, beat.from, 'map'); // only if a voyage ended here without him
		if (tale.lines) return line(`active.${story.id}`, { port: beat.to }, beat.to, 'map');
		if (at === beat.to && KINDS[task.kind].place && !ready(task, here)) return line(task.kind, { n: need(task, here) - KINDS[task.kind].have(task, here), officer: `officer.${task.officer}` }, at, KINDS[task.kind].place, task.good || task.goods ? { need: goodsOf(task) } : {});
		if (task.kind === 'officer' && !ready(task, here)) return at === task.at ? line('officer', { n: 1, officer: `officer.${task.officer}` }, at, 'tavern') : line('officerAt', { officer: `officer.${task.officer}`, port: task.at }, task.at, 'map');
		if (task.kind === 'visit') { const to = task.ports.filter(p => !story.list.includes(p) && p !== at); return line('visit', { n: task.ports.length - story.list.length, port: to[0] ?? task.by }, to[0] ?? task.by, 'map', { any: to }); }
		if (task.kind === 'prize') { const inside = task.ports.includes(at), to = task.ports.filter(p => p !== at); return line(inside ? 'prize' : 'go', { port: to[0] }, to[0], 'map', { any: inside ? to : task.ports }); }
		if (task.kind === 'quiet') { const to = (task.ports ?? [beat.to]).filter(p => p !== at); return line('quiet', { n: task.count - story.sold, port: to[0] ?? null }, to[0] ?? null, 'map', { any: to }); }
		if (task.kind === 'cross') { const over = task.from.includes(at); return line(over ? 'cross' : 'go', { port: over ? task.into[0] : task.from[0] }, over ? task.into[0] : task.from[0], 'map', { any: over ? task.into : task.from }); }
		if (task.kind === 'jobs') return line('jobs', { n: task.count - story.sold, port: beat.to }, at, 'governor');
		return line('go', { port: beat.to }, beat.to, 'map');
	}

	/** Drawings from a save: only of ports that some beat asks for. */
	const sheetsFrom = raw => { const asked = ids.flatMap(id => (beats[id].task.kind === 'visit' ? beats[id].task.ports : [])); return Object.fromEntries(Object.entries(raw ?? {}).filter(([p, x]) => asked.includes(p) && (x === 0 || x === 1))); };
	/** The small moments of this beat that have been shown. An older save only knows how many voyages it was. */
	const seenFrom = raw => { const now = (tale.moments ?? []).filter(m => m.during === raw.id), names = now.map(m => m.id), seen = Array.isArray(raw.seen) ? [...new Set(raw.seen)].filter(id => names.includes(id)) : now.filter(m => m.after <= raw.pace).map(m => m.id); return seen.length ? { seen } : {}; };
	/** A story from a save, with everything that cannot be true put right. */
	function readStory(raw) {
		if (raw?.id !== 'done' && !Object.hasOwn(beats, raw?.id ?? '')) return newStory();
		const chosen = {};
		for (const id of ids) if (options(beats[id]).includes(raw.chosen?.[id])) chosen[id] = raw.chosen[id];
		const before = ids.filter(id => nextOf({ chosen }, id) === raw.id), cards = [...(raw.id === tale.first ? [tale.opening] : before), ...(raw.id === 'done' ? ['end'] : []), ...(tale.moments ?? []).filter(m => m.during === raw.id).map(m => m.id)];
		const beat = beats[raw.id], task = beat?.task;
		const fresh = begin(raw.id, chosen, cards.includes(raw.card) ? raw.card : null, { blots: range(raw.blots, 0, 99), sheets: sheetsFrom(raw.sheets) });
		if (!beat) return fresh;
		const story = { ...fresh, stage: [beat.begin, 'active', 'report'].includes(raw.stage) ? raw.stage : beat.begin, ...(tale.moments && raw.pace > 0 && { pace: range(raw.pace, 0, 99) }), ...seenFrom(raw), tries: range(raw.tries, 0, 999), alone: !!raw.alone, met: !!raw.met, shown: !!raw.shown };
		if (COUNTED.includes(task.kind)) { story.sold = range(raw.sold, 0, task.count); if (full(beat, story.sold)) story.stage = 'report'; else if (story.stage === 'report') story.stage = 'active'; }
		if (task.kind === 'visit') { story.list = [...new Set(Array.isArray(raw.list) ? raw.list : [])].filter(p => task.ports.includes(p)); story.sold = range(raw.sold, 0, story.list.length); if (story.list.length === task.ports.length) story.stage = 'report'; else if (story.stage === 'report') story.stage = 'active'; }
		if (KINDS[task.kind].have && story.stage === 'report') story.stage = 'active'; // what is on the quay decides
		return story;
	}

	return { tale, newStory, read, done, opened, sold, arrived, jobKept, prize, wantsPirates, payIn, business, accept, stopped, taskVars, pickVars, spoiled, rewardOf, choose, report, meeting, fought, turned, show, keepsakes, textKey, cardHere, step, readStory };
}
