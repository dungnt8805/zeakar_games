// Owned by QA. G0 and G1 document checks. Run: node scripts/haggle-harbor/doc-check.mjs [overrides|ids|keys|streams]
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { DOCS, ROOT, doc, gameFiles, load, walk } from './lib/paths.mjs';
import { report } from './lib/cdp.mjs';

const out = report('doc-check');
const docs = walk(DOCS).filter(f => f.endsWith('.md') && !f.startsWith('qa/'));
const design = docs.filter(f => !f.startsWith('tech/'));
const C = await load('core/catalog.js');
const glossary = new Set([...doc('GLOSSARY.md').matchAll(/`([a-z][a-z0-9_]*)`/g)].map(m => m[1]));
const uiRows = [...doc('design/UI_COPY.md').matchAll(/^\| `([a-z]+\.[a-z_0-9]+)` \| (\w) \| (.*?) \| (.*?) \|/gm)];
const storyRows = [...doc('narrative/DIALOGUE_SCRIPT.md').matchAll(/^\| `(story\.[^`]+)` \|(.*)/gm)].map(([, key, rest]) => {
	const cells = rest.split('|').map(s => s.trim());
	return [key, ...(key.startsWith('story.q_') ? cells.slice(2, 4) : cells.slice(0, 2))];
});
const rumors = [...doc('features/port-services/design.md').matchAll(/^\| `(guild\.rumor\.\w+)` \| (.*?) \| (.*?) \|/gm)].map(m => m.slice(1, 4));
const texts = [...uiRows.map(m => [m[1], m[3], m[4]]), ...storyRows, ...rumors];

const checks = {
	overrides() {
		// The story bible forbids "grandfather"; the rule itself names the word, so it is not searched here.
		const stale = /\{gameTitle\}|monsoon.?ledger|Sổ Gió Mùa/i;
		out.check('G0-02', 'no superseded names', docs.flatMap(f => doc(f).split('\n').flatMap((line, i) => (stale.test(line) ? [`${f}:${i + 1} ${line.match(stale)[0]}`] : []))));
	},
	ids() {
		const technical = new Set([...C.SCENES, ...C.TEXT_MODULES, 'game_title', ...C.ICON_IDS]);
		const dropped = new Set([...doc('tech/ARCHITECTURE.md').split('**Tên cũ đổi hoặc bỏ**')[1].split('**Kết cục')[0].matchAll(/`(\w+)`/g)].map(m => m[1]));
		out.check('G0-03', 'every snake_case ID is in GLOSSARY or the technical list', design.flatMap(f => [...new Set([...doc(f).matchAll(/`([a-z][a-z0-9]*(?:_[a-z0-9]+)+)`/g)].map(m => m[1]))]
			.filter(id => !glossary.has(id) && !technical.has(id) && !dropped.has(id)).map(id => `${f}: ${id}`)));
	},
	keys() {
		const limits = { D: 11, C: 18, B: 22, L: 42, P: 100 }, slots = s => (s.match(/\{\w+\}/g) ?? []).sort().join(), known = new Set(texts.map(t => t[0]));
		const ids = new Set([...glossary, 'game_title']);
		const used = design.flatMap(f => [...doc(f).matchAll(/`((?:common|shell|market|port|ledger|voyage|guild|shipyard|encounter|battle|result|story|name)\.[a-z_0-9.]+)`/g)].map(m => [f, m[1]]))
			.filter(([, k]) => !/\.(md|js)$/.test(k) && (k.startsWith('name.') ? !ids.has(k.slice(5)) : !known.has(k)) && !k.endsWith('.'));
		out.check('G0-04', 'every key mentioned is defined', [...new Set(used.map(([f, k]) => `${k} in ${f}`))]);
		out.check('G0-04', 'slots match and texts fit', [...texts.filter(([, en, vi]) => slots(en) !== slots(vi)).map(t => `${t[0]}: slots`), ...uiRows.filter(m => m[3].length > limits[m[2]]).map(m => `${m[1]}: ${m[3].length} characters`), ...storyRows.filter(t => t[1].length > 120).map(t => `${t[0]}: ${t[1].length} characters`)]);
		const names = Number(doc('design/UI_COPY.md').match(/^\| Tên thực thể .*?\| (\d+) \|/m)?.[1]), total = known.size + names;
		out.check('G0-04', `${total} keys, at most 345`, texts.length === known.size && total <= 345 ? [] : [`${total} keys, ${texts.length - known.size} duplicates`]);
	},
	streams() {
		const block = tag => doc('tech/DEV_STREAMS.md').split(`\`\`\`${tag}`)[1].split('```')[0].trim().split(/\r?\n/);
		const rows = block('ownership').map(r => r.split(': ')), paths = rows.map(r => r[1]);
		out.check('G1-02', `${paths.length} files, one owner each`, paths.filter((p, i) => paths.indexOf(p) !== i));
		const game = 'public/playable/haggle-harbor/';
		out.check('G1-02', 'game files and ownership agree', [...gameFiles().filter(f => !paths.includes(game + f)).map(f => `no owner: ${f}`), ...paths.filter(p => p.startsWith(game) && !existsSync(path.join(ROOT, p))).map(p => `missing: ${p}`)]);
		const covered = block('coverage').flatMap(r => r.split(': ')[1].split(' ')), want = [...readdirSync(path.join(DOCS, 'features')), ...C.SCREEN_IDS, ...C.OVERLAY_IDS];
		out.check('G1-02', `${want.length} features, screens and overlays covered once`, [...want.filter(w => covered.filter(c => c === w).length !== 1), ...covered.filter(c => !want.includes(c)).map(c => `unknown: ${c}`)]);
		out.check('G1-02', 'streams stay out of the QA files', paths.filter(p => p.startsWith('scripts/haggle-harbor/') && !p.startsWith('scripts/haggle-harbor/dev/')));
	},
};
const wanted = process.argv.slice(2);
const unknown = wanted.filter(name => !Object.hasOwn(checks, name));
if (unknown.length) { console.error(`Unknown check: ${unknown.join(', ')}. Use: ${Object.keys(checks).join(', ')}`); process.exitCode = 2; }
else { for (const name of wanted.length ? wanted : Object.keys(checks)) checks[name](); out.end(); }
