// After tale.switch.mjs --write: "Next" for the stories of all four captains (sys/guide.js), and what a story opens (sys/open.js). The same rules: everything fits, or nothing is written.
// node scripts/crowns-cargo/tests/captains.switch.mjs [--write]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url));
const SWITCH = {
	'sys/quests.js': [
		["import { ready, schedule } from './jobs.js';", "import { ready, schedule } from './jobs.js';\nimport { storyGuide } from './guide.js';"],
		['keep = a good that a task needs.', 'keep = a good, or a list of goods, that a task needs.'],
		['filter(g => g !== keep && spare(state, g) > 0)', 'filter(g => g !== keep && !(Array.isArray(keep) && keep.includes(g)) && spare(state, g) > 0)'],
		["	if (state.saga) return step.go !== 'map' || reach(state).includes(step.to) ? step : tradeStep(state);", '	if (state.saga) return storyGuide(state, step, guideBy(state));'],
		['	return chapter2(state) ? withJobs(state, secondStep(state)) : tradeStep(state);\n}', `	if (chapter2(state)) return withJobs(state, secondStep(state));
	const step = state.saga && storyStep(state); // the first chapter of Thomas, Annika and Marco
	return step ? storyGuide(state, step, guideBy(state)) : tradeStep(state);
}
/** What sys/guide.js may use of the advice for trade. */
const guideBy = state => ({ trade: (ports, keep) => tradeStep(state, ports?.length ? ports : undefined, keep), towards: (key, port, keep) => towards(state, key, port, keep) });`],
	],
	'main.js': [
		["import { battleSetup, castOff", "import { openUp } from './sys/open.js';\nimport { battleSetup, castOff"],
		["	commit() {\n", "	commit() {\n		openUp(app.state); // changes nothing for a voyage without `captain`\n"],
	],
};
const all = Object.entries(SWITCH).map(([file, list]) => {
	let text = readFileSync(GAME + file, 'utf8').replaceAll('\r\n', '\n');
	for (const [from, to] of list) { if (text.split(from).length !== 2) throw new Error(`${file}: found ${text.split(from).length - 1} times: ${from.slice(0, 90)}. Has tale.switch.mjs --write run?`); text = text.replace(from, () => to); }
	return [file, text];
});
if (process.argv.includes('--write')) for (const [file, text] of all) writeFileSync(GAME + file, text);
console.log(`${all.length} files ${process.argv.includes('--write') ? 'switched' : 'fit; nothing was written'}`);
