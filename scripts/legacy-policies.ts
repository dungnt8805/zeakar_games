// The legacy policy documents (docs/ui-review/legacy-policy-manifest.json) keep their original, hash-locked HTML;
// the site serves them inside the shared policy look, exactly as the Astro build's
// scripts/style-legacy-policies.mjs did. The presentation is wrapped in <!-- milaan-policy-…:start/end --> markers,
// so stripLegacyPresentation() gives back the original bytes (scripts/verify.ts checks that against the manifest).
//
//   node scripts/legacy-policies.ts           # regenerate src/components/policies/legacy-*.generated.ts
//   node scripts/legacy-policies.ts --check   # fail if the generated modules are out of date
//
// The extensionless legacy URLs (/privacy/ …) are routes (app/[lang]/(site)/<name>/route.ts), and the root files
// (/privacy.html …) are served by app/legacy-policy/[file]/route.ts, which src/proxy.ts rewrites them to (public/ keeps
// the originals). Both serve the styled strings from legacy-pages.generated.ts; the proxy only needs the file names,
// from the small legacy-files.generated.ts.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { stripLegacyPresentation } from '../src/site/lib/policy-presentation.mjs';

const app = resolve(import.meta.dirname, '..');
// The repository root holds the manifest, legacy/ and public/.
let repo = app;
while (!existsSync(join(repo, 'docs/ui-review/legacy-policy-manifest.json'))) {
	if (dirname(repo) === repo) throw new Error('docs/ui-review/legacy-policy-manifest.json not found');
	repo = dirname(repo);
}
const args = process.argv.slice(2);
const check = args.includes('--check');

type ManifestFile = { path: string; outputPath?: string };
const read = (path: string) => readFileSync(path, 'utf8');
const manifest = JSON.parse(read(join(repo, 'docs/ui-review/legacy-policy-manifest.json'))) as { files: ManifestFile[] };
const documents = JSON.parse(read(join(app, 'src/site/data/privacy-translations.json'))) as Record<string, { originalUrl: string; termsUrl: string; sourceFile: string }>;
const media = JSON.parse(read(join(app, 'src/site/data/game-media.json'))) as Record<string, { en: { icon: string } }>;
const names: Record<string, string> = { 'aster-strike': 'Aster Strike', 'blokito-puzzle': 'Blokito Puzzle', 'grill-pop': 'Foodie: Grill Pop', 'mochi-tiles': 'Mochi Tiles', 'memory-pairs': 'Memory Pairs', 'math-challenge': 'Math Challenge', 'sudoku-challenge': 'Sudoku Challenge' };
// Newer policies published straight to public/ (not legacy, so not hash-locked): same look, linked to each other.
type Shell = { name: string; icon?: string; privacy: string; terms: string; translated?: string };
const STANDALONE: Record<string, Shell> = {
	'capy-tidy': JSON.parse(read(join(app, 'src/site/data/capy-tidy-policy.json'))) as Shell,
	'harbor-rush': JSON.parse(read(join(app, 'src/site/data/harbor-rush-policy.json'))) as Shell,
	'bus-jam': { name: 'Bus Jam Parking', privacy: '/bus-jam-privacy.html', terms: '/bus-jam-tos.html' },
	'mahjong': { name: 'Mahjong Solitaire', privacy: '/mahjong-policy.html', terms: '/mahjong-tos.html' },
	'cloud-mart': { name: 'Cloud Mart: Good Sort', privacy: '/cloud-mart-policy.html', terms: '/cloud-mart-tos.html' },
};
const locales: Record<string, string> = { en: 'English', vi: 'Tiếng Việt', zh: '简体中文', fr: 'Français', th: 'ไทย', ja: '日本語', ko: '한국어' };

/** The Astro script's styling, unchanged: header, table of contents, meta line and footer around the original. */
export function styleLegacyPolicy(path: string, source: string, shell = legacyShell(path)) {
	const original = stripLegacyPresentation(source);
	const terms = /tos/.test(path);
	const title = terms ? 'Terms of service' : 'Privacy policy';
	const date = original.match(/\d{4}-\d{2}-\d{2}/)?.[0];
	const dateLabel = date ? `Effective date · <time datetime="${date}">${date}</time>` : title;
	const languages = terms || !shell.translated ? '' : `<details class="legal-language"><summary>Translations</summary><nav>${Object.entries(locales).map(([locale, label]) => `<a lang="${locale}" href="${locale === 'en' ? '' : `/${locale}`}/policies/${shell.translated}">${label}</a>`).join('')}</nav></details>`;
	const icon = shell.icon ? `<img class="legal-game-icon" src="${shell.icon}" alt="" width="64" height="64">` : '';
	const head = '<!-- milaan-policy-head:start --><link rel="stylesheet" href="/assets/css/policy-pages.css"><!-- milaan-policy-head:end -->';
	const start = `<!-- milaan-policy-shell:start --><header class="legal-header"><div class="legal-header-inner"><a class="legal-brand" href="/"><span class="legal-brand-mark" aria-hidden="true">m</span><span>MILAAN<small>GAMES STUDIO</small></span></a><div class="legal-header-links"><a href="/policies">Privacy and policies</a>${languages}</div></div></header><main id="main-content" class="legal-page"><a class="legal-back" href="/policies">← Privacy and policies</a><div class="legal-hero">${icon}<div><p class="legal-kicker">MILAAN GAMES / ${title}</p><h1 class="legal-title">${shell.name}</h1><p class="legal-subtitle">${title}</p></div></div><details class="legal-mobile-toc"><summary>On this page</summary><nav class="legal-toc" data-legacy-toc></nav></details><div class="legal-layout"><aside class="legal-sidebar"><p class="legal-sidebar-title">On this page</p><nav class="legal-toc" data-legacy-toc></nav><div class="legal-sidebar-source"><a href="${shell.privacy}">Privacy policy ↗</a></div></aside><div class="legal-paper"><div class="legal-meta"><span>${dateLabel}</span><span class="legal-status">Original English</span></div><article class="legal-legacy-content"><!-- milaan-policy-shell:end -->`;
	const end = `<!-- milaan-policy-footer:start --></article><footer class="legal-paper-footer"><a href="${shell.terms}">Terms of service ↗</a><a href="#main-content">Back to top ↑</a></footer></div></div><footer class="legal-bottom"><span>© ${new Date().getFullYear()} Milaan Games</span><a href="/">Back to home ↗</a></footer></main><script src="/assets/js/policy-pages.js" defer></script><!-- milaan-policy-footer:end -->`;
	const styled = original.replace(/<\/head>/i, `${head}</head>`).replace(/<body\b[^>]*>/i, match => match + start).replace(/<\/body>/i, `${end}</body>`);
	if (stripLegacyPresentation(styled) !== original) throw new Error(`Original content changed: ${path}`);
	return styled;
}

/** The header, links and icon of a legacy document: its game's translated policy and terms. */
function legacyShell(path: string): Shell {
	let game = Object.entries(documents).find(([, doc]) => [new URL(doc.originalUrl).pathname, new URL(doc.termsUrl).pathname, `/${doc.sourceFile}`].includes(path))?.[0];
	game ??= path.includes('math') ? 'math-challenge' : path.includes('sudoku') ? 'sudoku-challenge' : 'memory-pairs';
	return { name: names[game], icon: media[game].en.icon, privacy: `/policies/${game}`, terms: documents[game].termsUrl, translated: game };
}

const pages: Record<string, string> = {};
const files: Record<string, string> = {};
for (const file of manifest.files) {
	const output = file.outputPath ?? file.path;
	if (!output.endsWith('.html')) continue;
	if (file.outputPath) {
		// An extensionless legacy URL (/privacy): the snapshot is legacy/<name>.html, served by a route.
		const name = file.path.slice(1);
		pages[name] = styleLegacyPolicy(file.path, read(join(repo, 'legacy', `${name}.html`)));
	} else {
		files[file.path.slice(1)] = styleLegacyPolicy(file.path, read(join(repo, 'public', file.path)));
	}
}

for (const shell of Object.values(STANDALONE)) {
	for (const path of [shell.privacy, shell.terms]) files[path.slice(1)] = styleLegacyPolicy(path, read(join(repo, 'public', path)), shell);
}

const modules: Record<string, string> = {
	'src/components/policies/legacy-pages.generated.ts': `// Generated by scripts/legacy-policies.ts: the legacy policy documents, styled. Do not edit.
// LEGACY_PAGES: the extensionless URLs (/privacy/ …); LEGACY_FILES: the root files (/privacy.html …).
export const LEGACY_PAGES = ${JSON.stringify(pages, null, '\t')} as const;

export const LEGACY_FILES: Record<string, string> = ${JSON.stringify(files, null, '\t')};

export type LegacyPage = keyof typeof LEGACY_PAGES;
`,
	'src/components/policies/legacy-files.generated.ts': `// Generated by scripts/legacy-policies.ts: the root legacy policy files that are served styled. Do not edit.
export const LEGACY_FILE_NAMES = new Set(${JSON.stringify(Object.keys(files), null, '\t')});
`,
};
for (const [path, generated] of Object.entries(modules)) {
	const modulePath = join(app, path);
	if (!check) writeFileSync(modulePath, generated);
	else if (!existsSync(modulePath) || read(modulePath) !== generated) {
		console.error(`${path} is out of date: run node scripts/legacy-policies.ts`);
		process.exit(1);
	}
}
console.log(`${check ? 'Up to date' : 'Styled'}: ${Object.keys(pages).length} legacy policy routes and ${Object.keys(files).length} root files.`);
