// People whom one meets again, as parts of other sheets: the friend at Table Bay in the governor's place, Lin Shouyi before Nagasaki, another captain in a tavern. Rules in sys/folk.js.
// Texts are looked up with word() = app.t; folk.test.mjs checks that they exist.
import { FACES } from '../art/sheets.js';
import { BAY, LIN, WATER } from '../data/asia.js';
import { buyWater, waterPlan } from '../sys/actions.js';
import { throughLin } from '../sys/captains.js';
import { friendHere, friendTold, heardLin, maySay, nextTable, sayBack } from '../sys/folk.js';
import { owned } from '../sys/market.js';
import { reach, voyageDays } from '../sys/ports.js';
import { nextStep, spare } from '../sys/quests.js';
import { FACE_OF, storyKeeps } from '../sys/saga.js';
import { bar, flagName, ic, paragraphs, presses, stats } from './kit.js';

const who = app => app.state.captain ?? 'ines', lines = text => text.replaceAll('|', '<br>');

// ---- the governor's place: Table Bay and Nagasaki
/** The name over the sheet. Once she has told us hers we no longer write the name that sailors gave her, and hers is not in the book. */
export const hostName = ({ t: word, state }) => word(state.at === BAY && friendTold(state) ? 'gov.capetown.friend' : `gov.${state.at}`);
/** What the host says before anything else at this call, or null for the usual words. */
export function hostWords(app) {
	const { t: word, state: s } = app, f = s.folk;
	if (!f) return null;
	if (s.at === BAY && f.today === 'told') return lines(word(`bay.told.${who(app)}`));
	if (s.at === BAY && f.today === 'second') return word('bay.second');
	if (throughLin(s) && f.lin === 1) return word('gov.nagasaki.junk');
	return null;
}
/** Nobody has come down to the beach: the whole sheet. more = what can be done here all the same. @returns {string} empty when she is here */
export function emptyBeach(app, head, more = '') {
	const { t: word, state: s } = app;
	return s.at !== BAY || friendHere(s) ? '' : `${head('', word('port.capetown'), word('port.capetown.sub'))}<div class="words" data-scroll><p class="speech">${word('bay.away')}</p>${more}</div>`;
}
/** A line above the interpreter's words: we never set foot in his town. */
export const aboardLine = ({ t: word, state }) => (throughLin(state) ? `<p class="soft">${word('lin.aboard')}</p>` : '');

/** Fresh meat and water for goods, and the two questions about her name. */
export function bayPart(app, button) {
	const { t: word, num, state: s } = app;
	if (s.at !== BAY || !s.folk || !friendHere(s)) return '';
	const plan = waterPlan(s), long = { days: WATER.long, percent: Math.round((1 - WATER.share) * 100) };
	const step = nextStep(s), to = plan && [s.course, step.goal, step.to, ...reach(s)].filter(p => reach(s).includes(p)).find(p => p !== s.at && voyageDays(s, p) >= WATER.long), saves = to ? plan.saves(voyageDays(s, to)) : 0;
	const give = ({ good, n, can }) => { const have = owned(s, good), free = spare(s, good) >= n, why = can && free ? '' : have < n ? word('bay.few', { n: have }) : word('bay.pledged'); return `<button class="btn" data-do="act" data-act="water" data-id="${good}" data-k="water-${good}" ${why ? 'disabled' : ''}><span>${ic(good)}${word('bay.give', { n, good: word(`low.${good}`) })}${why ? `<small>${why}</small>` : ''}</span></button>`; };
	const trade = !plan ? `<p>${word('bay.have', long)}</p>` : plan.rest ? `<p>${word('bay.notToday')}</p>` : `<p>${word('bay.deal', long)}${saves ? `${word('mark.gap')}${word('bay.saves', { port: word(`port.${to}`), n: num(saves) })}` : ''}</p><div class="gives">${plan.deals.map(give).join('')}</div>`;
	const name = friendTold(s) ? '' : `<div class="asks">${button('name', word('bay.buy'))}${maySay(s) ? button('back', word('bay.say')) : ''}</div>`;
	return `<section class="paper bay now"><h3>${ic('hold')}${word('bay.trade')}</h3>${trade}</section>${name}`;
}
/** The presses of bayPart. @returns {string | null} what is said now; null when the press is not ours or nothing was done */
export function bayAct(app, act, id) {
	const { t: word, state: s } = app;
	if (act === 'water') { const plan = waterPlan(s), deal = plan?.deals.find(d => d.good === id); if (!deal || spare(s, id) < deal.n) return null; const done = buyWater(s, id); if (!done) return null; app.audio.play('buy'); return word('bay.given', { n: done.n, good: word(`low.${id}`), days: WATER.long }); }
	if (act === 'name') { app.audio.play('press'); return word('bay.price'); }
	if (act === 'back') { if (!sayBack(s)) return null; app.audio.play('press'); return word('bay.said'); }
	return null;
}

// ---- Nagasaki: Lin Shouyi
const share = () => ({ of: Math.round(1 / LIN.share) });
/** Stands in the market of Nagasaki before every sale. Annika sails in herself and does not see it. */
export function linStrip(app) {
	const { t: word, state: s } = app;
	if (!throughLin(s)) return '';
	const says = s.folk?.lin === 2 ? word('lin.hair') : s.folk?.lin > 2 && s.folk.lin % 3 === 0 ? word('lin.again') : '';
	return `<div class="lin">${FACES.lin ? `<img class="face" src="${app.face('lin')}" alt="">` : ''}<p><b>${word('lin.share', share())}</b>${says ? ` <span>${says}</span>` : ''}</p></div>`;
}
/** After a sale: what he has kept of it. n = linPart of sys/market.js, asked before the sale. */
export const linKept = ({ t: word, num }, n) => (n > 0 ? `${word('mark.gap')}${word('lin.kept', { n: num(n) })}` : '');
/** Annika gives a tenth of every profit to a purse, if she said so: on the note of a sale, and beside the profit that the chart expects. */
export const purseGot = ({ t: word, num }, n) => (n > 0 ? `${word('mark.gap')}${word('dewit.share.gave', { n: num(n) })}` : ''), pursePlan = app => (storyKeeps(app.state).tenth ? ` ${app.t('dewit.share.plan')}` : '');
/** The first call: he says what he does and what he takes, before the port opens. */
export function lin(root, app) {
	const { t: word, state: s } = app;
	root.innerHTML = `${bar(app, { title: word('port.nagasaki'), sub: flagName(app, s) })}<div class="view tale card2 terms" data-story="lin"><div class="scenery" style="${app.scenery('nagasaki')}"></div><div class="shade"></div>
		<section class="panel page"><h1>${FACES.lin ? `<img class="face" src="${app.face('lin')}" alt="${word('lin.alt')}">` : ''}<span>${word('lin')}<small>${word('lin.role')}</small></span></h1><div data-scroll tabindex="-1">${paragraphs(word('lin.offer'))}<p class="soft">${word('lin.rule', share())}</p></div><button class="btn red big" data-do="on">${word('lin.agree')}</button></section></div>`;
	stats(root, app, s);
	app.audio.play('page');
	presses(root, { menu: () => app.settings(), on() { app.audio.play('press'); heardLin(s); app.commit(); app.go('port'); } });
	root.querySelector('.page > .btn').focus({ preventScroll: true });
}

// ---- a tavern
/** One of the other captains at the next table: one line, never a task. Notes that we have met. */
export function tablePart(app) {
	const { t: word } = app, id = nextTable(app.state);
	if (!id) return '';
	const face = `${FACE_OF[id]}-medal`;
	return `<h3>${word('met.title')}</h3><ul class="beside"><li>${FACES[face] ? `<img class="face" src="${app.face(face)}" alt="${word(id)}">` : ''}<p>${word(`met.${who(app)}.${id}`)}</p></li></ul>`;
}
