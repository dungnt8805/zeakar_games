// No text may ever show a gap that was not filled, like {port}. For the simulations: every line of "Next" in words. For the browser tests: a guard in the page that reports each gap as an error.
import { readdirSync } from 'node:fs';
import { createText } from '../../../public/playable/crowns-cargo/core/i18n.js';

globalThis.document ??= { documentElement: { style: { setProperty() {} } } }; // screens/kit.js sets one style when it is loaded
const { aimText, stepText } = await import('../../../public/playable/crowns-cargo/screens/step.js'), { flagName } = await import('../../../public/playable/crowns-cargo/screens/kit.js');
const TEXTS = new URL('../../../public/playable/crowns-cargo/i18n/', import.meta.url), OWN = { ines: 'tale.move', thomas: 'tale.hale', annika: 'tale.dewit', marco: 'tale.bellini' }, files = {};
for (const f of readdirSync(TEXTS).filter(f => f.endsWith('.en.js') || f === 'en.js')) files[f.replace(/\.?en\.js$/, '')] = (await import(new URL(f, TEXTS))).default;
const shared = Object.assign({}, ...Object.entries(files).filter(([f]) => !f.startsWith('tale.')).map(([, x]) => x)), tables = {};
/** A gap, a value that is none, or a bare key like what.story: in prose no small letter follows a full stop at once. */
export const GAP = /\{\w*\}|\bundefined\b|\bNaN\b|\[object|\b[a-z]\w*\.[a-z]\w*/;
export { files as TEXTS_BY_FILE };
/** The part of the app that the texts of a state need. */
export function wordsOf(state) {
	const who = state.captain ?? 'ines', text = tables[who] ??= createText({ ...shared, ...Object.assign({}, ...Object.entries(files).filter(([f]) => f.startsWith(OWN[who])).map(([, x]) => x)) }), app = { ...text, state };
	app.t = (key, vars) => { const own = `${key}~${who}`, said = text.t(text.has(own) ? own : key, vars); return said.includes('{flag}') ? said.replaceAll('{flag}', flagName(app)) : said; };
	return app;
}
/** What is wrong with the words of a step, or null. */
export function stepFault(state, step) {
	const app = wordsOf(state);
	for (const text of [stepText(app, step), aimText(app, step)]) if (GAP.test(text) ) return `${step.key}: ${text}`;
	return null;
}
/** Runs in the page, before its own scripts: looks at everything that is written there after every change. */
const GUARD = `(() => {
	const seen = new Set(), gap = ${GAP}, look = text => { if (text && gap.test(text) && !seen.has(text)) { seen.add(text); console.error('a gap in the text: ' + text.trim().slice(0, 160)); } };
	const all = node => { if (node.nodeType === 3) { if (!/^(SCRIPT|STYLE)$/.test(node.parentNode?.nodeName)) look(node.data); return; } if (node.nodeType !== 1) return; for (const a of ['aria-label', 'alt', 'title', 'placeholder', 'aria-valuetext']) look(node.getAttribute(a)); node.childNodes.forEach(all); };
	new MutationObserver(list => { for (const m of list) if (m.type === 'childList') m.addedNodes.forEach(all); else all(m.target); }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'alt', 'title', 'placeholder'] });
})();`;
/** The same browser, with the guard in every page. */
export const watched = browser => ({ ...browser, page: (o = {}) => browser.page({ ...o, before: GUARD + (o.before ?? '') }) });
