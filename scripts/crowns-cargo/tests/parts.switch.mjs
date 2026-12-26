// After tale.switch.mjs and captains.switch.mjs: the log at sea for the stories, Table Bay, Lin Shouyi, the captains in the taverns. The same rules: everything fits, or nothing is written.
// node scripts/crowns-cargo/tests/parts.switch.mjs [--write] [--hooks] [file ...]     without files: all of them; --hooks = also the hints about Quick; only when the battle knows hooks (data/battle-asia.js merged) and his ship in data/tale.move.js has manner 'grappler'
// Tests against the game as it will be, in memory: PARTS=1 (or PARTS=hooks) node --import ./scripts/crowns-cargo/tests/tale.swap.mjs <file>
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url));
export const PARTS = {
	'main.js': [
		["import dewitWords from './i18n/tale.dewit.en.js';", "import dewitWords from './i18n/tale.dewit.en.js';\nimport folkWords from './i18n/folk.en.js';\nimport logWords from './i18n/sealog.en.js';\nimport voiceWords from './i18n/voices.en.js';"],
		['...dewitWords }', '...dewitWords, ...folkWords, ...logWords, ...voiceWords }'],
		["import { tale } from './screens/tale.js';", "import { lin } from './screens/folk.js';\nimport { tale } from './screens/tale.js';"],
		["import { openUp } from './sys/open.js';", "import { linWaits } from './sys/folk.js';\nimport { openUp } from './sys/open.js';"],
		["t(key, vars) { const said = text.t(key, vars);", "t(key, vars) { const own = `${key}~${app.state?.captain}`, said = text.t(text.has(own) ? own : key, vars);"],
		['story, tale, end }', 'story, tale, lin, end }'], ["'tale', 'end'", "'tale', 'lin', 'end'"],
		["cardWaits(app.state)) name = 'tale'; // a card that nobody has read yet", "cardWaits(app.state)) name = 'tale'; // a card that nobody has read yet\n		if (name === 'port' && app.state && linWaits(app.state)) name = 'lin'; // his terms come before the port"],
	],
	'sys/voyage.js': [
		["import { book, ofStory, storyArrived,", "import { folkArrived } from './folk.js';\nimport { book, ofStory, storyArrived,"],
		['	const spoiled = storyArrived(state, { from: v.from, fought: !!v.card });', '	const spoiled = storyArrived(state, { from: v.from, fought: !!v.card });\n	folkArrived(state);'],
	],
	'sys/game.js': [
		["import { newTale, readSaga, readTale } from './saga.js';", "import { newFolk, readFolk } from './folk.js';\nimport { newTale, readSaga, readTale } from './saga.js';"],
		['asia: [], water: false, waited: 0 });', 'asia: [], water: false, waited: 0, folk: newFolk() });'],
		['state.waited = whole(s.waited, 0, 1e4); }', 'state.waited = whole(s.waited, 0, 1e4); state.folk = readFolk(s.folk, state.captain); }'],
	],
	'screens/voyage.js': [
		["import { ownLine } from './seatalk.js';", "import { ownLine } from './seatalk.js';\nimport { usualLine } from './sealog.js';"],
		['pick = i => t(`log.${(first + i) % 12 + 1}`)', 'pick = i => t(usualLine(s, (first + i) % 12 + 1))'],
	],
	'screens/seatalk.js': [
		["import { roll } from '../core/rng.js';", "import { roll } from '../core/rng.js';\nimport { beforeLine, taleLine } from './sealog.js';"],
		["	if (v.meeting?.kind === 'kalfas') return t('log2.kalfas');", "	if (v.meeting?.kind === 'kalfas') return t('log2.kalfas');\n	const before = beforeLine(s, v), tale = s.saga && taleLine(s, v);\n	if (before) return t(before);"],
		['	lines.push(...s.officers.map(id => `officer.${id}.log`));', '	if (tale) lines.push(tale, tale); // the story speaks more often than each officer\n	lines.push(...s.officers.map(id => `officer.${id}.log`));'],
	],
	'screens/governor.js': [
		["import { hash } from '../core/rng.js';", "import { hash } from '../core/rng.js';\nimport { aboardLine, bayAct, bayPart, emptyBeach, hostName, hostWords } from './folk.js';"],
		['words = greeting(app) ??', 'words = hostWords(app) ?? greeting(app) ??'],
		['		const title = head(face, t(`gov.${s.at}`), t(`gov.${s.at}.role`));\n		if (!second)', '		const title = head(face, hostName(app), t(`gov.${s.at}.role`)), empty = emptyBeach(app, head);\n		if (empty) return empty;\n		if (!second)'],
		['${caller}${labour}<p class="speech">${words}</p>${regard()}', '${caller}${labour}${aboardLine(app)}<p class="speech">${words}</p>${bayPart(app, button)}${regard()}'],
		["		if (act === 'see') {", "		if (['water', 'name', 'back'].includes(act)) { const says = bayAct(app, act, id); if (!says) return; ctl.done(); return turn('main', says); }\n		if (act === 'see') {"],
	],
	'screens/talk.js': [
		["export function person(", "/** The friend at Table Bay has told us her name: from then on nobody here calls her Kate. */\nexport function person("],
		['name: `gov.${at}`, role', "name: at === 'capetown' && friendTold(app.state) ? 'gov.capetown.friend' : `gov.${at}`, role"],
		["import * as sheets from '../art/sheets.js';", "import * as sheets from '../art/sheets.js';\nimport { friendTold } from '../sys/folk.js';"],
	],
	'screens/market.js': [
		["import { canBuy, forecastSteps, history, ourMove,", "import { canBuy, forecastSteps, history, linPart, ourMove,"],
		["import { newsText } from './port.js';", "import { linKept, linStrip } from './folk.js';\nimport { newsText } from './port.js';"],
		['<footer aria-live="polite">${foot()}</footer>', '<footer aria-live="polite">${linStrip(app)}${foot()}</footer>'],
		['const free = !paidEach(s, good), done = trade(', 'const free = !paidEach(s, good), his = linPart(s, good, Number(n)), done = trade('],
		["t('market.even')}</b>` };", "t('market.even')}</b>${linKept(app, his)}` };"],
	],
	'screens/tavern.js': [
		["import { hush, ic, repaint } from './kit.js';", "import { tablePart } from './folk.js';\nimport { hush, ic, repaint } from './kit.js';"],
		["	talk(s); ctl.done();", "	const beside = tablePart(app); // another captain, noted before the save\n	talk(s); ctl.done();"],
		['<section class="gossip"><h3>', '<section class="gossip">${beside}<h3>'],
	],
};
/** The hints about Quick's hooks: at Malacca, while there is a yard at hand, and again before the battle. */
export const HOOKS = {
	'i18n/tale.move.en.js': [
		['He is quite honest about it.|', 'He is quite honest about it. When he throws his hooks, they are for the ship in front. So the clever ones come with two, and change places. If you come with one, he will ram you first. Have chain shot ready for that.|'],
	],
	'screens/meeting.js': [
		["import { storyHail, storyResult, storyWay } from './talk.js';", "import { hookHint } from './hint.js';\nimport { storyHail, storyResult, storyWay } from './talk.js';"],
		['<p>${text}</p>${m.kind', '<p>${text}</p>${hookHint(app, s, m)}${m.kind'],
	],
};
const LISTS = hooks => (hooks ? [PARTS, HOOKS] : [PARTS]);
export const touches = (file, hooks) => LISTS(hooks).some(list => list[file]);
export function withParts(file, text, hooks = false) {
	for (const list of LISTS(hooks)) for (const [from, to] of list[file] ?? []) {
		if (text.includes(to)) continue; // written already
		if (text.split(from).length !== 2) throw new Error(`${file}: found ${text.split(from).length - 1} times: ${from.slice(0, 90)}`);
		text = text.replace(from, () => to);
	}
	return text;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const hooks = process.argv.includes('--hooks'), named = process.argv.slice(2).filter(x => !x.startsWith('--')), files = [...new Set(LISTS(hooks).flatMap(Object.keys))].filter(f => !named.length || named.includes(f)), bad = [], all = [];
	for (const file of files) try { all.push([file, withParts(file, readFileSync(GAME + file, 'utf8').replaceAll('\r\n', '\n'), hooks)]); } catch (error) { bad.push(error.message); }
	if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
	if (process.argv.includes('--write')) for (const [file, text] of all) writeFileSync(GAME + file, text);
	console.log(`${all.length} files ${process.argv.includes('--write') ? 'changed' : 'fit; nothing was written'}`);
}
