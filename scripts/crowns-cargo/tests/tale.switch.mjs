// The switch from screens/story2.js, sys/story2.js and data/story2.js to the shared story screens, as a list of replacements. Nothing is written unless one asks for it.
// node scripts/crowns-cargo/tests/tale.switch.mjs          checks that every replacement still fits the files of today
// node scripts/crowns-cargo/tests/tale.switch.mjs --write  changes the files. Then these three can go: screens/story2.js, sys/story2.js, data/story2.js
// Tests run against the switched game in memory: node --import ./scripts/crowns-cargo/tests/tale.swap.mjs <file>
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url));
/** From a mark up to (not with) the next one, for longer pieces. */
const cut = (from, to, by) => ({ from, to, by });

/** Wishes of players for step 4 that change what chapter 2 looks like. With SAME=1 they are left out, to compare before and after. */
const WISHES = process.env.SAME ? {} : {
	'screens/governor.js': [
		["	function room() {\n", `	/** A letter or a passenger without any warning may be accepted from the board: all that a reader has to know stands there. */
	const easy = job => ['letter', 'passenger'].includes(job.kind) && jobPlan(s).ok && !jobWarnings(s, job).length;
	function room() {\n`],
		["key: `hand-${job.id}`, data: `data-id=\"${job.id}\"` }) : ''}</li>`;", "key: `hand-${job.id}`, data: `data-id=\"${job.id}\"` }) : ''}${!taken && easy(job) ? button('quick', t('job.quick', { date: app.date(job.last) }), { cls: 'quick', key: `quick-${job.id}`, data: `data-id=\"${job.id}\" aria-label=\"${t('job.quick', { date: app.date(job.last) })}: ${t(`job.${job.kind}`, w)}\"` }) : ''}</li>`;"],
		["<p class=\"soft\">${t('job.fixed')}</p>`", "<p class=\"soft\">${t('job.fixed')}${list.some(easy) ? ` ${t('job.quickText', { port: t(`port.${s.at}`), n: JOBS.broken })}` : ''}</p>`"],
		["		if (act === 'take') {\n			const job = picked,", "		if (act === 'quick') { picked = list.find(j => j.id === id); if (!picked || !easy(picked)) return; }\n		if (act === 'take' || act === 'quick') {\n			const job = picked,"],
	],
};
export const SWITCH = {
	'index.html': [['<link rel="stylesheet" href="css/places.css" onerror="window.lost = true">', '<link rel="stylesheet" href="css/places.css" onerror="window.lost = true">\n<link rel="stylesheet" href="css/tale.css" onerror="window.lost = true">']],
	'main.js': [
		["import storyWords from './i18n/story2.en.js';", "import storyWords from './i18n/story2.en.js';\nimport taleWords from './i18n/tales.en.js';\nimport moveWords from './i18n/tale.move.en.js';\nimport haleWords from './i18n/tale.hale.en.js';\nimport belliniWords from './i18n/tale.bellini.en.js';\nimport dewitWords from './i18n/tale.dewit.en.js';"],
		["import { battleSetup, castOff", "import { captainOf, cardWaits, FACE_OF } from './sys/saga.js';\nimport { battleSetup, castOff"],
		["import { story2 } from './screens/story2.js';", "import { tale } from './screens/tale.js';\nimport { storyLetPass } from './screens/talk.js';"],
		['result, story, story2, end }', 'result, story, tale, end }'], ["'story', 'story2', 'end'", "'story', 'tale', 'end'"],
		['...placeWords, ...storyWords }', '...placeWords, ...storyWords, ...taleWords, ...moveWords, ...haleWords, ...belliniWords, ...dewitWords }'],
		["	ines: mood => art(faces[`ines-${mood}`] ?? 'ines.webp'),", "	ines: mood => art(faces[`ines-${mood}`] ?? 'ines.webp'),\n	/** the captain of this voyage */\n	captain: mood => { const face = FACE_OF[app.state ? captainOf(app.state) : 'ines']; return art(faces[`${face}-${mood}`] ?? faces[face]); },"],
		['	governor: at => (faces[`governor-${at}`] ? art(faces[`governor-${at}`]) : null),', "	governor: at => { const face = faces[`governor-${at === 'capetown' ? 'tablebay' : at}`]; return face ? art(face) : null; },"],
		["if (name === 'port' && app.state?.story2?.card) name = 'story2';", "if (name === 'port' && app.state && cardWaits(app.state)) name = 'tale';"],
		["v.word === 'shown' ? app.t('result2.show')", "v.word === 'shown' ? (m.kind === 'story' ? storyLetPass(app) : app.t('result2.show'))"],
	],
	'sys/actions.js': [
		["import * as story from './story2.js';\nimport { BEATS } from '../data/story2.js';", "import estrela from '../data/tale.estrela.js';"],
		['const ids = Object.keys(BEATS)', 'const ids = Object.keys(estrela.beats)'],
		["// The rules themselves are in places.js, jobs.js and story2.js; here they meet the state.", '// The rules themselves are in places.js and jobs.js; here they meet the state. Everything about the stories is in saga.js.'],
		cut('function give(state', '\n// ---- the licence', ''),
		cut('\n// ---- chapter 2\n', null, "\n// ---- the stories (sys/saga.js)\nexport { acceptStory, cardHere, chooseStory, payStory, readCard, reportStory, storyHere, storyStop } from './saga.js';\n"),
	],
	'sys/game.js': [
		["import { newStory2, readStory2 } from './story2.js';", "import { newTale, readSaga, readTale } from './saga.js';"],
		['licence: false, story2: null,', 'licence: false, story2: null, saga: null,'],
		['state.story2 = done ? (s.story2 ? readStory2(s.story2) : newStory2()) : null;', "state.saga = readSaga(s.saga);\n	state.story2 = done && (s.story2 || !state.saga) ? readTale('estrela', s.story2) : null;"],
	],
	'sys/quests.js': [
		["import { EUROPEAN } from '../data/story2.js';", "import { EUROPEAN } from '../data/tale.regions.js';"],
		["import { newStory2, sold, step2 } from './story2.js';", "import { newTale, storySold, storyStep } from './saga.js';"],
		['if (state.story2) state.story2 = sold(state.story2, { at: state.at, good, n: done.n });', 'storySold(state, { good, n: done.n, profit: done.profit });'],
		['state.story2 = newStory2();', "state.story2 = newTale('estrela');"],
		['const step = step2(state.story2, { at, cargo });\n	if (!step) return tradeStep(state);', "const step = storyStep(state);\n	if (!step) return tradeStep(state);\n	if (state.saga) return step.go !== 'map' || reach(state).includes(step.to) ? step : tradeStep(state);"],
	],
	'sys/voyage.js': [
		["import { arrived, fought, keepsakes, meeting2, show, turned } from './story2.js';", "import { book, ofStory, storyArrived, storyFought, storyJobKept, storyKeeps, storyMeeting, storyPrize, storyShown, storyTurned, storyWantsPirates, storyWon } from './saga.js';"],
		['const story = state.story2 && meeting2(state.story2, { to });', 'const story = storyMeeting(state, to);'],
		["(to === 'cape' || hunted(state) || waiting(state, to) ? 1", "(to === 'cape' || hunted(state) || waiting(state, to) || storyWantsPirates(state, to) ? 1"],
		['state.story2 ? keepsakes(state.story2) : {}', 'storyKeeps(state)'],
		["	if (m.kind === 'kalfas') {\n		state.story2 = fought(state.story2, result);\n		card.done = state.story2.stage === 'report';", "	if (m.kind === 'pirate') storyPrize(state, { from: v.from, to: v.to });\n	if (ofStory(m)) {\n		storyFought(state, result);\n		card.done = storyWon(state);"],
		['if (state.story2) state.story2 = arrived(state.story2, { at: port });', 'const spoiled = storyArrived(state, { from: v.from, fought: !!v.card });'],
		['news: hearNews(state), kept, ...passed }', 'news: hearNews(state), kept, spoiled, ...passed }'],
		['	addStanding(state, done.standing);\n	return { job: done.job, pay };', '	addStanding(state, done.standing); storyJobKept(state);\n	return { job: done.job, pay };'],
		["sea.back = m.kind === 'kalfas' && !sea.card.done;", 'sea.back = ofStory(m) && !sea.card.done;'],
		["if (m.kind === 'kalfas') state.story2 = turned(state.story2);", 'if (ofStory(m)) storyTurned(state);'],
		["if (choice === 'show') { state.story2 = show(state.story2); return after('shown'); }", "if (choice === 'show' || choice === 'toll') { storyShown(state, m); return after('shown'); }"],
		["show (the chart, to Kalfas).", 'show or toll (the way of the story without a battle).'], ["'turn' | 'show' | 'fight'", "'turn' | 'show' | 'toll' | 'fight'"],
		["['kalfas', 'bounty'].includes(m.kind) || num(m.flee, m.pay)) || (m.kind === 'kalfas' && !state.story2)", "['kalfas', 'story', 'bounty'].includes(m.kind) || num(m.flee, m.pay)) || (ofStory(m) && !book(state)?.tale.beats[book(state).story.id]?.task.foe) || !num(m.toll ?? 0)"],
	],
	'screens/governor.js': [
		["import { BEATS } from '../data/story2.js';\n", ''],
		['acceptJob, acceptStory, buyLicence,', 'acceptJob, buyLicence,'], ['readyJobs, reportStory, storyHere, storyStop }', 'readyJobs }'],
		["import { rewardOf } from '../sys/story2.js';", "import { acceptStory, payStory, reportStory, storyHere, storyStep } from '../sys/saga.js';"],
		["import { doesText } from './story2.js';", "import { callerRow, greeting, storyTask, storyView, thanks } from './talk.js';"],
		["picked = null, said = '';", "picked = null, said = '', debt = null;"],
		cut('	function secondStory() {', '\n	// ---- the room', "	const secondStory = () => storyView(app, { head, task, button, reward }, { debt, said: slip() });\n"),
		[', beat = BEATS[s.story2?.id];', ';'],
		["words = t(after ? `gov.after.${s.at}` : `gov.idle.${s.at}`);", "words = greeting(app) ?? t(after ? `gov.after.${s.at}` : `gov.idle.${s.at}`);"],
		['poor = mayWork(s), wait = storyHere(s), ready', 'poor = mayWork(s), ready'],
		cut('		const caller = wait ?', '		const plan = jobPlan', '		const caller = callerRow(app, () => stepText(app, storyStep(s)));\n'),
		cut('		const story = !wait && beat', '		const title = head(face', '		const story = storyTask(app, task);\n'),
		["	return ({ act, id, key }) => {\n		if (act === 'main' || act === 'story') { app.audio.play('press'); picked = null; return turn(act); }", "	return ({ act, id, key, n }) => {\n		if (act === 'main' || act === 'story') { app.audio.play('press'); picked = null; debt = null; return turn(act); }\n		if (act === 'debt' || act === 'undebt') { app.audio.play('page'); debt = act === 'debt' ? key : null; return turn('story'); }\n		if (act === 'part') { const paid = payStory(s, Number(n)); if (!paid) return; app.audio.play('coin'); ctl.done(); return turn('story', thanks(app, paid)); }"],
		["return app.go('story2'); }\n		if (act === 'claim')", "return app.go('tale'); }\n		if (act === 'claim')"],
		["app.commit(); return app.go('story2'); }", "app.commit(); return app.go('tale'); }"],
		["import { hush, ic, oddsText,", "import { stepText } from './step.js';\nimport { hush, ic, oddsText,"],
	],
	'screens/meeting.js': [
		['<div class="view meeting"><div', '<div class="view meeting${m.kind === \'story\' ? \' told\' : \'\'}"><div'],
		['<div class="view meeting after ${card.outcome}">', '<div class="view meeting after ${card.outcome}${card.kind === \'story\' ? \' told\' : \'\'}">'],
		["import { used } from '../sys/market.js';", "import { used } from '../sys/market.js';\nimport { captainOf } from '../sys/saga.js';"],
		["oddsText, presses, shape, stats } from './kit.js';", "oddsText, presses, shape, stats } from './kit.js';\nimport { storyHail, storyResult, storyWay } from './talk.js';"],
		["function special({ t }, s, m) {", "function special(app, s, m) {\n	const { t } = app;\n	if (m.kind === 'story') return storyHail(app, s);"],
		["src=\"${app.ines('worried')}\" alt=\"${t('ines.alt')}\">`}", "src=\"${app.captain('worried')}\" alt=\"${t(`${captainOf(s)}.alt`)}\">`}"],
		["${can('show') ? option(", "${m.kind === 'story' ? storyWay(app, m, option) : can('show') ? option("],
		["t(m.kind === 'kalfas' ? 'meet2.turnText' : 'meet.turnBack'", "t({ kalfas: 'meet2.turnText', story: 'tale.turn' }[m.kind] ?? 'meet.turnBack'"],
		["show: act('show', 'page'),", "show: act('show', 'page'), toll: act('toll', 'coin'),"],
		["const words = named ?", "const words = card.kind === 'story' ? storyResult(app, card, lost) : named ?"],
		["src=\"${app.ines(won ? 'amused' : 'worried')}\" alt=\"${t('ines.alt')}\">", "src=\"${app.captain(won ? 'amused' : 'worried')}\" alt=\"${t(`${captainOf(s)}.alt`)}\">"],
	],
	'screens/port.js': [
		["import { door, newDoor } from '../sys/doors.js';", "import { door, newDoor } from '../sys/doors.js';\nimport { captainOf } from '../sys/saga.js';"],
		["import { ledger } from './ledger.js';", "import { ledger } from './ledger.js';\nimport { stepText } from './step.js';\nimport { spoiledText } from './talk.js';"],
		cut('/** Text of the next step', 'export const newsText', ''),
		["return [\n		...kept.map", "return [\n		spoiledText(app), ...kept.map"],
		["alt=\"${t('ines.alt')}\">\n		<section class=\"talk panel\" aria-live=\"polite\"><h2>${t('ines')} <small>${t('ines.role')}</small></h2>", "alt=\"${t(`${captainOf(s)}.alt`)}\">\n		<section class=\"talk panel\" aria-live=\"polite\"><h2>${t(captainOf(s))} <small>${t(`${captainOf(s)}.role`)}</small></h2>"],
		['const src = app.ines(mood)', 'const src = app.captain(mood)'],
	],
};

for (const [file, list] of Object.entries(WISHES)) SWITCH[file].push(...list);

/** The switch has been written: the files are served as they are. The list above stays as a record of what was changed. */
export const DONE = true;
/** @param {string} file as in SWITCH @param {string} text @returns {string} the switched text; an error when a piece is not there exactly once */
export function switched(file, text) {
	if (DONE) return text;
	for (const change of SWITCH[file] ?? []) {
		const [from, to, by] = Array.isArray(change) ? change : [change.from, change.to, change.by];
		if (text.split(from).length !== 2) throw new Error(`${file}: found ${text.split(from).length - 1} times: ${from.slice(0, 90)}`);
		if (Array.isArray(change)) { text = text.replace(from, () => to); continue; }
		const start = text.indexOf(from), end = to === null ? text.length : text.indexOf(to, start + from.length);
		if (end < 0) throw new Error(`${file}: no end: ${to}`);
		text = text.slice(0, start) + by + text.slice(end);
	}
	return text;
}
/** A file of the game as it will be. */
export const readSwitched = file => switched(file, readFileSync(GAME + file, 'utf8').replaceAll('\r\n', '\n'));

if (process.argv[1] === fileURLToPath(import.meta.url) && DONE) console.log('the switch is in; nothing to do');
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const all = Object.keys(SWITCH).map(file => [file, readSwitched(file)]); // all of them first: either everything fits or nothing is written
	if (process.argv.includes('--write')) for (const [file, text] of all) writeFileSync(GAME + file, text);
	console.log(`${all.length} files ${process.argv.includes('--write') ? 'switched' : 'fit the switch; nothing was written'}`);
}
