// What a story has opened: the end of the first chapter, the ports of Asia, and the next story of the same captain. Called after everything that happens in port (commit in main.js); a second call changes nothing.
import { CAPTAINS } from '../data/captains.js';
import { PORTS_BY } from '../data/world.js';
import { openAsia } from './actions.js';
import { note } from './market.js';
import { foresees } from './captains.js';
import { openPorts, reach } from './ports.js';
import { begin, book } from './saga.js';

/** The first story of each captain; Inês begins with the three tasks of data/quests.js. */
export const FIRST = { thomas: 'hale', annika: 'dewit', marco: 'bellini' };
/** Begins the story of a new captain. */
export function setOut(state) { if (FIRST[state.captain]) { state.quest = { id: 'own', stage: 'done', sold: 0, tries: 0, alone: false, stopped: true }; state.intro = state.endSeen = true; /* the first card of chapter 1 belongs to Inês */ begin(state, FIRST[state.captain]); } return state; }
/** @returns {string[]} what has just been opened: 'chapter2', ports of Asia, 'move' */
export function openUp(state) {
	if (!CAPTAINS[state.captain] || state.sea) return [];
	const fresh = [];
	if (state.captain === 'ines' && !state.saga && state.story2?.id === 'done' && !state.story2.card) { begin(state, 'move'); fresh.push('move'); }
	const b = state.saga && book(state);
	if (foresees(state) && reach(state).some(p => state.seen[p]?.day !== state.day)) note(state); // a new ship, or a new chart: he knows today's prices there at once
	if (!b) return fresh;
	const opened = b.e.opened(b.story);
	if (opened.includes('chapter2') && state.quest.id === 'own') {
		state.quest = { ...state.quest, id: 'done' };
		state.ended = { day: state.day, coins: state.coins, won: state.won, trips: state.trips, profit: state.profit }; state.endSeen = false;
		for (const p of openPorts(state)) if (!state.seen[p]) note(state, p);
		fresh.push('chapter2');
	}
	const ports = opened.includes('asia') ? PORTS_BY[4] : opened.filter(x => PORTS_BY[4].includes(x));
	return [...fresh, ...openAsia(state, ports)];
}
