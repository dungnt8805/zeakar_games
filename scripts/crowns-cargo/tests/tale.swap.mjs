// Runs any test against the game as it will be after the switch (tale.switch.mjs), all in memory: node --import ./scripts/crowns-cargo/tests/tale.swap.mjs <file>
// Modules of the game are read switched, a browser test serves switched files, and what a test calls 'story2' as a screen is called 'tale'.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { touches, withParts } from './parts.switch.mjs';
import { GAME, SWITCH, switched } from './tale.switch.mjs';

/** PARTS=1: with parts.switch.mjs on top; PARTS=hooks: with the hints about hooks as well */
const parts = !!process.env.PARTS, hooks = process.env.PARTS === 'hooks';

const nameOf = file => path.relative(GAME, file).replaceAll('\\', '/');
const changed = name => SWITCH[name] || (parts && touches(name, hooks)) || (process.env.SAME && name === 'data/tale.estrela.js');
globalThis.serveSwitched = file => { const name = nameOf(file); if (!changed(name)) return readFileSync(file); const plain = switched(name, readFileSync(file, 'utf8').replaceAll('\r\n', '\n')), text = parts ? withParts(name, plain, hooks) : plain; return Buffer.from(process.env.SAME ? text.replace(/^\tpaced: .*\n/m, '') : text); }; // SAME=1: chapter 2 as it was, without its small moment
registerHooks({
	load(url, context, next) {
		if (!url.startsWith('file:')) return next(url, context);
		const file = fileURLToPath(url), name = nameOf(file);
		if (changed(name)) return { format: 'module', shortCircuit: true, source: globalThis.serveSwitched(file) };
		if (file.endsWith('.browser.mjs')) return { format: 'module', shortCircuit: true, source: readFileSync(file, 'utf8').replaceAll('\r\n', '\n').replaceAll('readFileSync(file)', 'globalThis.serveSwitched(file)').replaceAll("=== 'story2'", "=== 'tale'") };
		return next(url, context);
	},
});
