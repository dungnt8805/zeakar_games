// Owned by QA. Runs the automated checks of a gate. Run: node scripts/haggle-harbor/gate.mjs <G0|G1|G2|regress|S2..S10|G4|G5|G6>
// Skipped tests are listed by the runner and move to G4; a Stream 1 stub never skips, it fails.
import { spawnSync } from 'node:child_process';
import { ROOT, gameFiles, load } from './lib/paths.mjs';

const T = 'scripts/haggle-harbor/';
const unit = name => ['--test', '--test-reporter=spec', `${T}unit/${name}.test.mjs`];
const GATES = {
	G0: [['G0-02 G0-03 G0-04', [`${T}doc-check.mjs`, 'overrides', 'ids', 'keys']]],
	G1: [['G1-02', [`${T}doc-check.mjs`, 'streams']], ['G1-03 G1-04', unit('contract')], ['G1-04', unit('static')]],
	G2: [['G2-01 G2-02 G2-06 G2-07', [`${T}e2e/smoke.mjs`]], ['G2-03', [`${T}e2e/nav.mjs`]], ['G2-04 G2-07', unit('store')], ['G2-05', unit('static')], ['S1-1', unit('keys')], ['S1-C4', [`${T}e2e/layout.mjs`, '--stream', '1']], ['text', unit('i18n')]],
};
GATES.regress = [...GATES.G1, ...GATES.G2];
// G3, one stream: ownership, regression, its own rules, its screens. S1 is judged in G2 and at the door of G4.
for (let n = 2; n <= 10; n++) GATES[`S${n}`] = [[`S${n}-C1`, [`${T}ownership.mjs`, '--stream', `${n}`]], [`S${n}-C2`, unit('{contract,static,store,keys,i18n}')], [`S${n}-C2 smoke`, [`${T}e2e/smoke.mjs`]], [`S${n} rules`, unit(`s${n}`)], [`S${n}-C4`, [`${T}e2e/layout.mjs`, '--stream', `${n}`]], ...([2, 3, 4, 5, 6, 7, 10].includes(n) ? [[`S${n} screens`, [`${T}e2e/screens.mjs`, '--stream', `${n}`]]] : [])];
GATES.S8.push(['S8 screens', [`${T}e2e/s8.mjs`]]);
GATES.S9.push(['S9 screens', [`${T}e2e/s9.mjs`]], ['S9-3', [`${T}e2e/audio.mjs`]]);
// The rest of G4 and G5 is in QUALITY_GATES sections 6 and 7; what is missing here has no script yet or needs a person, and counts as not run.
GATES.G4 = [['G4 door', ['--test', '--test-reporter=spec', `${T}unit/*.test.mjs`]], ['S1-2', [`${T}e2e/screens.mjs`, '--stream', '3', '--only', 'S1-2']], ['G4-01', [`${T}e2e/campaign.mjs`]], ['G4-01 two presses', [`${T}e2e/campaign.mjs`, '--captain', 'captain_khoi', '--ending', 'pact', '--seed', '13']], ['G4-02', [`${T}sim/run.mjs`, 'campaign']], ['G4-m4 forecast', [`${T}sim/forecast.mjs`]], ['G4-03', [`${T}e2e/reload.mjs`]], ['G4-04', [`${T}e2e/s9.mjs`, '--part', 'ends']], ['G4-05', [`${T}e2e/notice-order.mjs`]], ['G4-05 first line', [`${T}e2e/first-line.mjs`]], ['G4-06', unit('counts')], ['G4 layout shift', [`${T}e2e/layout-shift.mjs`]], ['G4-07 advice', [`${T}sim/advice.mjs`]], ['G4-10', [`${T}e2e/audio.mjs`, '--play']]];
GATES.G5 = [...[['G5-01', 'greedy'], ['G5-02', 'routes'], ['G5-03', 'loops'], ['G5-04', 'best']].map(([id, name]) => [id, [`${T}sim/balance.mjs`, name]]), ['G5-05, G5-06, G5-07', ['--test', '--test-name-pattern=S8 balance|S8-2 how often', `${T}unit/s8.test.mjs`]], ['G5-08', [`${T}sim/run.mjs`, 'pace']], ['G5-09', [`${T}sim/run.mjs`, 'endings']]];
// G6-02 is read by a person or an AI session, G6-12 needs a real phone and another browser: both are missing here and never count as passed. Run G6 alone: the speed is measured.
GATES.G6 = [['G6-01', unit('i18n')], ['G6-03, G6-04', [`${T}e2e/look.mjs`, 'layout']], ['G6-05', [`${T}e2e/keyboard.mjs`]], ['G6-06', [`${T}e2e/look.mjs`, 'tree']], ['G6-07', [`${T}e2e/look.mjs`, 'contrast']], ['G6-08, G6-11', [`${T}e2e/motion.mjs`]], ['G6-09, G6-10', [`${T}e2e/speed.mjs`]]];
const gate = process.argv[2];
if (!Object.hasOwn(GATES, gate ?? '')) { console.error(`Use: ${Object.keys(GATES).join(', ')}`); process.exit(2); }

if (process.env.HH_GAME) { console.error('HH_GAME points at another copy of the game: a gate judges the real one'); process.exit(2); }

const results = GATES[gate].map(([ids, args]) => {
	console.log(`\n=== ${ids}: node ${args.join(' ')}`);
	const { status } = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' });
	return [ids, status === 0];
});
if (gate === 'G2') {
	const own = ['main.js', ...gameFiles().filter(f => /^(core|ui)\/.*\.js$/.test(f)), 'i18n/common.js'];
	const stubs = [];
	for (const f of own) if ((await load(f)).STUB) stubs.push(f);
	if (stubs.length) console.log(`\nStream 1 files still marked STUB: ${stubs.join(', ')}`);
	results.push(['Stream 1 finished', stubs.length === 0]);
}
console.log(`\n${results.map(([ids, ok]) => `${ok ? 'PASS' : 'FAIL'}  ${ids}`).join('\n')}`);
console.log(`${gate}: ${results.every(r => r[1]) ? 'automated checks passed' : 'FAIL'}`);
process.exitCode = results.every(r => r[1]) ? 0 : 1;
