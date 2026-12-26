// What happens when days have passed, at sea or ashore: jobs run out, a loan falls due.
import { lapse } from './jobs.js';
import { loanOn, standingAfter } from './places.js';

/** Adds changes to the standing with ports. */
export function addStanding(state, changes = {}) { for (const [port, n] of Object.entries(changes)) { const now = standingAfter(state.standing[port], n); if (now) state.standing[port] = now; else delete state.standing[port]; } }
/** @returns {{broken: object[], fell: string[], late: boolean}} jobs that can no longer be kept, ports where our standing really dropped for it, and whether the loan has become late just now */
export function daysPass(state) {
	const done = lapse(state.jobs, state.day), loan = loanOn(state.loan, state.day), late = loan !== state.loan;
	state.jobs = done.taken; state.loan = loan;
	const fell = Object.keys(done.standing).filter(p => state.standing[p] > 0);
	addStanding(state, done.standing);
	return { broken: done.broken, fell, late };
}
