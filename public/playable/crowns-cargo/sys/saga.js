// Where the stories meet the state: which story is being told, and what the voyage does to it. Rules of a story: sys/story.js.
// Chapter 2 of Inês stays in state.story2, as in every save so far. All other stories stand in state.saga = { id, story, past }, past = finished stories of this captain, for what they left behind.
import bellini from '../data/tale.bellini.js';
import dewit from '../data/tale.dewit.js';
import estrela from '../data/tale.estrela.js';
import hale from '../data/tale.hale.js';
import move from '../data/tale.move.js';
import { addStanding } from './days.js';
import { used } from './market.js';
import { atlantic } from './ports.js';
import { guns, hold } from './ship.js';
import { tell } from './story.js';
import { regionOf } from '../data/world.js';

const ENGINES = Object.fromEntries([estrela, move, hale, bellini, dewit].map(tale => [tale.id, tell(tale)]));
/** The name of each captain's pictures in art/sheets.js; the key of the name in the texts is the captain. */
export const FACE_OF = { ines: 'ines', thomas: 'hale', annika: 'annika', marco: 'marco' };

/** The story that is being told now. @returns {{e: object, tale: object, story: object} | null} */
export function book(state) {
	const id = state.saga?.id ?? (state.story2 ? 'estrela' : null), e = ENGINES[id];
	return e ? { e, tale: e.tale, story: state.saga ? state.saga.story : state.story2 } : null;
}
/** A story as it begins, and a story from a save. */
export const newTale = id => ENGINES[id].newStory();
export const readTale = (id, raw) => ENGINES[id].readStory(raw);
export const captainOf = state => book(state)?.tale.captain ?? 'ines';
const put = (state, story) => { if (state.saga) state.saga.story = story; else state.story2 = story; };
/** Runs a rule of the story and keeps what comes of it. */
const turn = (state, rule, ...args) => { const b = book(state); if (b) put(state, b.e[rule](b.story, ...args)); };
/** Opens a story. The one that was told before is kept for what it left behind. */
export function begin(state, id) {
	const now = state.saga;
	state.saga = { id, story: newTale(id), past: now ? [...now.past, { id: now.id, story: now.story }] : [] };
}
/** state.saga from a save, or null. */
export function readSaga(raw) {
	if (!Object.hasOwn(ENGINES, raw?.id ?? '') || raw.id === 'estrela') return null;
	const read = x => ({ id: x.id, story: ENGINES[x.id].readStory(x.story) }), past = (Array.isArray(raw.past) ? raw.past : []).filter(x => Object.hasOwn(ENGINES, x?.id ?? '') && x.id !== raw.id);
	return { ...read(raw), past: past.map(read) };
}

/** What is true on this quay now. */
export const quay = state => ({
	at: state.at, cargo: Object.fromEntries(Object.entries(state.cargo).map(([g, c]) => [g, c.n])), free: Math.max(0, hold(state) - used(state)),
	coins: state.coins, guns: state.ships.reduce((n, s) => n + guns(s), 0), officers: state.officers, stored: Object.values(state.stores[state.at]?.goods ?? {}).reduce((n, c) => n + c.n, 0),
});
/** Chapter 2 waits for the Atlantic; every other story says itself what it needs. */
export const told = state => { const b = book(state); return b && (b.tale.id !== 'estrela' || atlantic(state)) ? b : null; };

// ---- in port
/** @returns {{stage: 'offer' | 'choose' | 'report' | 'pay', face: string} | null} who has business with us in this port */
export const storyHere = state => { const b = told(state); return b && b.e.business(b.story, quay(state)); };
export function acceptStory(state) { if (storyHere(state)?.stage !== 'offer') return false; turn(state, 'accept', quay(state)); return true; }
export const storyStop = (state, key) => { const b = book(state); return b.e.stopped(b.story, key, quay(state)); };
/** A choice before the task. @returns {object | null} the gain */
export function chooseStory(state, key) { const b = told(state), done = b && b.e.choose(b.story, key, quay(state)); if (!done) return null; put(state, done.story); addStanding(state, done.gain.standing); return done.gain; }
/** Ends the beat, with its choice where it has one. @returns {object | null} the gain */
export function reportStory(state, key = null) {
	const b = told(state), done = b && b.e.report(b.story, key, quay(state));
	if (!done) return null;
	const { gain } = done;
	put(state, done.story); state.coins += gain.coins ?? 0;
	for (const [g, n] of Object.entries(gain.take ?? {})) { const c = state.cargo[g], paid = Math.round(c.paid * n / c.n); c.n -= n; c.paid -= paid; if (!c.n) delete state.cargo[g]; }
	for (const [g, n] of Object.entries(gain.goods ?? {})) { const c = state.cargo[g] ??= { n: 0, paid: 0 }; c.n += n; }
	addStanding(state, gain.standing);
	return gain;
}
/** Pays a part of what the story asks for. @returns {number} coins paid */
export function payStory(state, amount) { const b = told(state); if (!b) return 0; const done = b.e.payIn(b.story, amount, quay(state)); put(state, done.story); state.coins -= done.paid; return done.paid; }
/** The card of the story that waits to be shown here: one that has to be read, or a choice before a task. */
export const cardHere = state => { const b = book(state); return b && (b.story.card ?? (told(state) ? b.e.cardHere(b.story, quay(state)) : null)); };
/** Does the story ask for silence now? The card that waits, or the beat of the person who waits for us in this port. */
export const stillNow = state => { const b = book(state), still = b?.tale.still; if (!still) return false; const card = cardHere(state); return still.includes(card ?? (storyHere(state) ? b.story.id : '')); };
/** A heavy scene lies just behind us, or it waits in this port: the captain does not smile, and until we sail nobody speaks of prices. tale.rest = these beats and cards. */
export const graveNow = state => { const b = book(state), rest = b?.tale.rest ?? []; return (!!state.folk?.rest && state.folk.rest === state.trips + 1) || rest.includes(b?.story.card ?? (storyHere(state) ? b.story.id : '')); };
/** A card that ends one task has begun the next one, and nobody offers that one: the card names it. Not after a heavy scene. @returns {string | null} the beat */
export function taskAfter(state, card) { const { tale, story } = book(state); return story.stage === 'active' && story.id !== card && tale.beats[card] && tale.beats[story.id] && !tale.rest?.includes(card) ? story.id : null; }
/** A card that nobody has read yet: it comes before the port. */
export const cardWaits = state => !!book(state)?.story.card;
export function readCard(state) { const b = book(state), heavy = state.folk && b?.tale.rest?.includes(b.story.card); if (heavy) state.folk.rest = state.trips + 1; turn(state, 'read'); if (heavy) still.set(state.folk, touched(state)); }
/** What the player can change in a port. */
const touched = s => JSON.stringify([s.at, s.day, s.coins, s.cargo, s.ships, s.stores, s.loan, s.jobs, s.quest, s.saga ?? s.story2, s.licence, s.officers]);
const still = new WeakMap(); // the state as it was when a heavy scene had been read. Not in the save: after a reload the first look sets it again
/** Has the player done nothing since a heavy scene in this port? Then "Next" does not speak of trade yet (shownStep in sys/guide.js). */
export function justRead(state) {
	if (!state.folk?.rest || state.folk.rest !== state.trips + 1) return false;
	if (!still.has(state.folk)) still.set(state.folk, touched(state));
	return still.get(state.folk) === touched(state);
}
/** The next step of the story, for the "Next" line. */
export const storyStep = state => { const b = book(state); return b && b.e.step(b.story, quay(state)); };

// ---- on the way
export const storySold = (state, sale) => turn(state, 'sold', { at: state.at, ...sale });
/** The ship makes fast. @returns {number} drawings that were spoiled on this voyage */
export function storyArrived(state, { from, fought }) { const before = book(state)?.story.blots ?? 0; turn(state, 'arrived', { at: state.at, from, fought, licensed: state.licence, crossed: regionOf(from) === 'europe' && regionOf(state.at) === 'americas' }); return (book(state)?.story.blots ?? 0) - before; }
export const storyJobKept = state => turn(state, 'jobKept', { at: state.at });
export const storyPrize = (state, voyage) => turn(state, 'prize', voyage);
export const storyWantsPirates = (state, to) => { const b = book(state); return !!b && b.e.wantsPirates(b.story, { from: state.at, to }); };
export const storyMeeting = (state, to) => { const b = book(state); return b && b.e.meeting(b.story, { to, coins: state.coins }); };
export const storyFought = (state, result) => turn(state, 'fought', result);
export const storyTurned = state => turn(state, 'turned');
/** The way without a battle. A toll is taken from the purse. */
export function storyShown(state, m) { state.coins -= Math.min(state.coins, m.toll ?? 0); turn(state, 'show'); }
export const storyWon = state => book(state)?.story.stage === 'report';
/** Is this a meeting of the story, and not with ordinary pirates or for a bounty? */
export const ofStory = m => m.kind === 'kalfas' || m.kind === 'story';
/** Battle effects that stay for good, from this story and from those before it. */
export const storyKeeps = state => Object.assign({}, state.story2 ? ENGINES.estrela.keepsakes(state.story2) : {}, ...(state.saga ? [...state.saga.past, state.saga].map(x => ENGINES[x.id].keepsakes(x.story)) : []));
