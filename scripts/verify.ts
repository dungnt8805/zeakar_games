// Checks a running site (the vinext dev server, `wrangler dev` of a build, or production) against the rules the
// Astro build enforced in scripts/verify-build.mjs: hash-locked legacy policy files, app policy URLs, store images,
// privacy documents, sitemaps, robots/llms files, translations, and the SEO head of every site page.
// Every failed check is listed (not just the first), so a partly ported site shows everything that is left.
//
//   node scripts/verify.ts https://lamian.dev
//   node scripts/verify.ts http://localhost:3203 --dev                 # vinext dev: root legacy .html files unstyled
//   node scripts/verify.ts http://localhost:8787 --dist dist/client    # a local build: also count static assets
//
// The styled root .html files only exist in a build's output (scripts/legacy-policies.ts --out), hence --dev.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import * as cheerio from 'cheerio';
import { preparePolicyHtml, stripLegacyPresentation } from '../src/site/lib/policy-presentation.mjs';

const app = resolve(import.meta.dirname, '..');
let repo = app;
while (!existsSync(join(repo, 'docs/ui-review/legacy-policy-manifest.json'))) {
	if (dirname(repo) === repo) throw new Error('docs/ui-review/legacy-policy-manifest.json not found');
	repo = dirname(repo);
}
const args = process.argv.slice(2);
const origin = args.find(a => /^https?:\/\//.test(a))?.replace(/\/$/, '');
if (!origin) throw new Error('usage: node scripts/verify.ts <origin> [--dev] [--dist <dir>]');
const dev = args.includes('--dev');
const distDir = args.includes('--dist') ? resolve(app, args[args.indexOf('--dist') + 1]) : null;

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const sha256 = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');
const SITE = 'https://lamian.dev';
const LOCALES = ['en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko'];
const LANG_TAGS: Record<string, string> = { en: 'en', vi: 'vi', zh: 'zh-Hans', fr: 'fr', th: 'th', ja: 'ja', ko: 'ko' };
const localizedRoute = (locale: string, route: string) => `${locale === 'en' ? '' : `/${locale}`}${route}`;

const failures: string[] = [];
let checks = 0;
/** Runs one check; a failure is recorded and the run goes on. */
async function check(run: () => unknown) {
	checks++;
	try { await run(); } catch (err) { failures.push((err as Error).message.split('\n')[0]); }
}
async function pool<T>(items: T[], run: (item: T) => unknown, size = 8) {
	let next = 0;
	await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) { const item = items[next++]; await check(() => run(item)); } }));
}
async function get(path: string) {
	const res = await fetch(origin + path, { redirect: 'manual' });
	assert.equal(res.status, 200, `${path}: status ${res.status}${res.headers.get('location') ? ` → ${res.headers.get('location')}` : ''}`);
	return new Uint8Array(await res.arrayBuffer());
}
const text = async (path: string) => new TextDecoder().decode(await get(path));
async function page(path: string) {
	const html = await text(path);
	return { $: cheerio.load(html), html };
}

// Data the checks share.
type ManifestFile = { path: string; outputPath?: string; sha256: string; revisions?: { archive: string; previousSha256: string }[] };
const policies = json(join(repo, 'docs/ui-review/legacy-policy-manifest.json')) as { files: ManifestFile[] };
const gamesSource = readFileSync(join(app, 'src/site/data/games.ts'), 'utf8');
const appPolicies: Record<string, string> = Object.fromEntries([...gamesSource.matchAll(/id: '([^']+)',\s+privacyUrl: '(https:\/\/game\.lamian\.dev\/[^']+)'/g)].map(m => [m[1], m[2]]));
const media = json(join(app, 'src/site/data/game-media.json')) as Record<string, Record<string, { icon: string; banner: string; screenshots: string[] }>>;
const mediaManifest = json(join(repo, 'docs/ui-review/google-play-media-manifest.json')) as { listings: { id: string; locale: string; app_policy_url: string }[]; assets: { path: string; sha256: string }[] };
const messages = json(join(app, 'src/site/i18n/messages.json'));
const arcadeContent = json(join(app, 'src/site/i18n/arcade-games.json'));
const translatedPolicies = json(join(app, 'src/site/data/privacy-translations.json')) as Record<string, { originalUrl: string; locales: Record<string, string> }>;
const arcadeIds = Object.keys(messages.en.arcade.games);
const gameRoutes = Object.keys(appPolicies).map(id => `/games/${id}/`);
const arcadeRoutes = arcadeIds.map(id => `/play/${id}/`);
const policyRoutes = ['/policies/', ...Object.keys(appPolicies).map(id => `/policies/${id}/`)];
const searchRoutes = ['/', '/play/', '/play/privacy/', ...arcadeRoutes, ...gameRoutes, ...policyRoutes];
const expectedUrls = LOCALES.flatMap(locale => searchRoutes.map(route => SITE + localizedRoute(locale, route)));

// ---- Legacy policy files: unchanged originals inside the shared presentation ----
await pool(policies.files, async file => {
	for (const revision of file.revisions ?? []) {
		assert.equal(sha256(readFileSync(join(repo, revision.archive))), revision.previousSha256, `Previous policy revision lost: ${file.path}`);
	}
	let bytes: Uint8Array | string = await get(file.outputPath ? file.outputPath.replace(/index\.html$/, '') : file.path);
	if (file.path.endsWith('.html') || file.outputPath?.endsWith('.html')) {
		const html = new TextDecoder().decode(bytes);
		if (!(dev && !file.outputPath)) assert(html.includes('milaan-policy-head:start'), `Missing shared policy style: ${file.path}`);
		bytes = stripLegacyPresentation(html);
	}
	assert.equal(sha256(bytes), file.sha256, `Legacy file changed or missing: ${file.path}`);
});

// ---- App policy URLs and store media ----
await check(() => {
	assert.equal(Object.keys(appPolicies).length, 7, 'Expected 7 app policy URLs in games.ts');
	for (const url of Object.values(appPolicies)) assert(policies.files.some(file => file.path === new URL(url).pathname), `App policy URL is not preserved: ${url}`);
	for (const listing of mediaManifest.listings) assert.equal(appPolicies[listing.id], listing.app_policy_url, `Published app policy URL changed for ${listing.id}/${listing.locale}`);
	assert.equal(Object.keys(media).length, 7, 'Expected media for 7 games');
});
const mediaPaths = new Set<string>();
for (const [id, locales] of Object.entries(media)) {
	for (const locale of ['vi', 'en']) {
		const entry = locales[locale];
		await check(() => assert(entry?.screenshots.length, `No screenshots for ${id}/${locale}`));
		for (const asset of entry ? [entry.icon, entry.banner, ...entry.screenshots] : []) {
			await check(() => assert(asset.startsWith('/media/games/'), `Expected a local media snapshot: ${asset}`));
			mediaPaths.add(asset);
		}
	}
}
await pool([...mediaPaths], path => get(path));
await pool(mediaManifest.assets, async asset => assert.equal(sha256(await get(asset.path)), asset.sha256, `Store image changed: ${asset.path}`));

// ---- Static files the old hosts needed ----
await pool(arcadeIds, id => get(`/playable/${id}/index.html`));
await check(async () => assert.equal((await text('/CNAME')).trim(), 'lamian.dev', 'CNAME must name lamian.dev'));
await check(() => get('/.nojekyll'));

// ---- Sitemaps, robots, llms ----
const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
let wikiUrls = 0;
await check(async () => {
	const parts = locs(await text('/sitemap.xml'));
	assert.equal(parts[0], `${SITE}/sitemap-site.xml`, 'Sitemap index must start with the site pages');
	// The wikis are switched off (worker-entry.ts WIKIS_OFF): the index lists the site pages only.
	assert(!parts.some(p => /\/sitemap\/(?:petit-planet|gta6)\./.test(p)), 'Sitemap index lists the switched-off wikis');
	await pool(parts.slice(1), async part => {
		const urls = locs(await text(new URL(part).pathname));
		assert(urls.length > 0 && urls.length < 50_000, `${part} has ${urls.length} URLs (must be 1–49,999)`);
		wikiUrls += urls.length;
	}, 4);
});
await check(async () => {
	const siteUrls = locs(await text('/sitemap-site.xml'));
	assert.deepEqual([...siteUrls].sort(), [...expectedUrls].sort(), 'Site sitemap must list every canonical site page once');
});
// The switched-off wikis answer 404 everywhere, before the app (worker-entry.ts).
for (const off of ['/gta6/', '/vi/gta6/', '/petit-planet/', '/th/petit-planet/codes/', '/sitemap-gta6.xml', '/sitemap/gta6.en.xml', '/api/pp/codes']) {
	await check(async () => assert.equal((await fetch(origin + off, { redirect: 'manual' })).status, 404, `${off} must answer 404 while the wikis are off`));
}
await check(async () => assert((await text('/robots.txt')).includes(`Sitemap: ${SITE}/sitemap.xml`), 'Missing robots.txt sitemap URL'));
await check(async () => {
	const llms = await text('/llms.txt');
	const llmsFull = await text('/llms-full.txt');
	for (const route of [...arcadeRoutes, ...gameRoutes]) {
		assert(llms.includes(`](${SITE}${route})`), `llms.txt is missing ${route}`);
		assert(llmsFull.includes(`URL: ${SITE}${route}\n`), `llms-full.txt is missing ${route}`);
	}
});

// ---- Translations ----
const flattenKeys = (value: object, prefix = ''): string[] => Object.entries(value).flatMap(([key, v]) => (typeof v === 'object' && v ? flattenKeys(v, `${prefix}${key}.`) : [`${prefix}${key}`])).sort();
await check(() => {
	const chromeExtra = json(join(app, 'src/site/i18n/chrome-extra.json'));
	const playerEn = json(join(app, 'src/site/i18n/player.json')).en;
	const chromeKeys = flattenKeys(chromeExtra.de);
	for (const part of ['nav', 'footer', 'theme']) assert.deepEqual(flattenKeys(chromeExtra.de[part]), flattenKeys(messages.en[part]), `chrome-extra ${part} keys differ from messages.json`);
	for (const key of ['skip', 'home', 'mainNav', 'mobileNav', 'openMenu', 'language', 'getOn']) assert(chromeExtra.de.page[key], `chrome-extra page.${key} missing`);
	for (const key of flattenKeys(chromeExtra.de.player)) assert(flattenKeys(playerEn).includes(key), `chrome-extra player.${key} is not a player.json key`);
	for (const key of ['signIn', 'createAccount', 'signInTitle', 'signInText', 'verifyText', 'accountFor', 'guestNote', ...Object.keys(playerEn.errors).map((k: string) => `errors.${k}`)]) {
		assert(chromeKeys.includes(`player.${key}`), `chrome-extra player.${key} missing`);
	}
	for (const locale of ['de', 'es', 'es-mx', 'pt-br', 'it', 'pl', 'ru', 'zh-hant']) assert.deepEqual(flattenKeys(chromeExtra[locale] ?? {}), chromeKeys, `chrome-extra keys differ: ${locale}`);
	for (const locale of LOCALES) assert.deepEqual(flattenKeys(messages[locale]), flattenKeys(messages.en), `Translation keys differ: ${locale}`);
});

// ---- Every site page: language, canonical, hreflang, content ----
function verifySeo($: cheerio.CheerioAPI, locale: string, route: string) {
	const where = localizedRoute(locale, route);
	assert.equal($('html').attr('lang'), LANG_TAGS[locale], `Wrong language: ${where}`);
	assert.equal($('link[rel="canonical"]').attr('href'), SITE + where, `Wrong canonical: ${where}`);
	for (const alternate of LOCALES) {
		assert.equal($(`link[rel="alternate"][hreflang="${LANG_TAGS[alternate]}"]`).attr('href'), SITE + localizedRoute(alternate, route), `Missing ${alternate} alternate: ${where}`);
	}
	assert.equal($('link[rel="alternate"][hreflang="x-default"]').attr('href'), SITE + route, `Missing x-default: ${where}`);
}
const verificationToken = process.env.GOOGLE_SITE_VERIFICATION?.trim();
const tasks: (() => Promise<void>)[] = [];
for (const locale of LOCALES) {
	tasks.push(async () => {
		const home = await page(localizedRoute(locale, '/'));
		verifySeo(home.$, locale, '/');
		assert(home.html.includes(messages[locale].page.line1), `Wrong homepage copy: ${locale}`);
		if (locale === 'en' && verificationToken) assert.equal(home.$('meta[name="google-site-verification"]').attr('content'), verificationToken, 'Search Console verification tag is missing');
		for (const route of gameRoutes) assert(home.$(`a[href="${localizedRoute(locale, route)}"]`).length, `Missing game link on homepage: ${localizedRoute(locale, route)}`);
	});
	for (const route of gameRoutes) tasks.push(async () => {
		const path = localizedRoute(locale, route);
		const game = await page(path);
		assert(game.$('h1').length && game.html.includes('https://play.google.com/store/apps/details?id='), `Incomplete game page: ${path}`);
		verifySeo(game.$, locale, route);
	});
	tasks.push(async () => {
		const arcade = await page(localizedRoute(locale, '/play/'));
		assert(arcade.html.includes(messages[locale].arcade.title), `Wrong arcade page: ${locale}`);
		verifySeo(arcade.$, locale, '/play/');
		for (const id of arcadeIds) assert(arcade.$(`a[href="${localizedRoute(locale, `/play/${id}/`)}"]`).length, `Arcade game not linked: ${localizedRoute(locale, `/play/${id}/`)}`);
	});
	tasks.push(async () => verifySeo((await page(localizedRoute(locale, '/play/privacy/'))).$, locale, '/play/privacy/'));
	for (const id of arcadeIds) tasks.push(async () => {
		const route = localizedRoute(locale, `/play/${id}/`);
		const content = arcadeContent[locale]?.[id];
		assert(content?.howTo.length === 3 && content.features.length === 3, `Missing arcade content: ${locale}/${id}`);
		const game = await page(route);
		assert(game.$('h1').length, `Incomplete arcade game page: ${route}`);
		assert(game.html.includes(`/playable/${id}/index.html?lang=`), `Game not embedded: ${route}`);
		assert(game.html.includes('"@type":"VideoGame"'), `Missing VideoGame structured data: ${route}`);
		await get(`/media/arcade/${id}.jpg`);
		verifySeo(game.$, locale, `/play/${id}/`);
	});
	tasks.push(async () => {
		const directory = await page(localizedRoute(locale, '/policies/'));
		verifySeo(directory.$, locale, '/policies/');
		for (const id of Object.keys(translatedPolicies)) assert(directory.$(`a[href^="${localizedRoute(locale, `/policies/${id}`)}"]`).length, `Policy not linked from directory: ${locale}/${id}`);
	});
	for (const [id, policy] of Object.entries(translatedPolicies)) tasks.push(async () => {
		assert.equal(policy.originalUrl, appPolicies[id], `Original policy URL changed: ${id}`);
		const html = policy.locales[locale];
		if (id === 'aster-strike') {
			assert(html.includes('2026-12-08'), `Aster effective date missing: ${locale}`);
			for (const value of ['App Store', 'Game Center', 'App Tracking Transparency', 'IDFA', 'href="https://www.apple.com/legal/privacy/"', 'iCloud']) assert(html.includes(value), `Aster iOS disclosure missing ${value}: ${locale}`);
			assert(html.includes('href="https://aster.lamian.dev/delete-account"'), `Aster deletion link missing: ${locale}`);
			for (const value of ['30', '90', 'Firebase Authentication', 'Cloud Firestore', 'Cloud Functions for Firebase']) assert(html.includes(value), `Aster account disclosure missing ${value}: ${locale}`);
			assert(!html.includes('Only aggregated, anonymized data'), 'Outdated Aster sharing disclosure');
			assert(!html.includes('under 16 years') && (locale !== 'en' || html.includes('children under 13 years')), 'Aster minimum age must be 13');
		}
		assert(html?.length > 1000, `Missing policy translation: ${locale}/${id}`);
		assert(!/<script|<style|data-cfemail|\{(?:app|provider|date)\}/i.test(html), `Unresolved/unsafe policy markup: ${locale}/${id}`);
		for (const date of policy.locales.en.match(/\d{4}-\d{2}-\d{2}/g) ?? []) assert(html.includes(date), `Effective date changed: ${locale}/${id}`);
		assert(html.includes(['memory-pairs', 'math-challenge', 'sudoku-challenge', 'aster-strike'].includes(id) ? '13' : '16'), `Child-age threshold missing: ${locale}/${id}`);
		const document = await page(localizedRoute(locale, `/policies/${id}/`));
		verifySeo(document.$, locale, `/policies/${id}/`);
		assert(document.html.includes(preparePolicyHtml(html).html), `Translated document differs from source: ${locale}/${id}`);
		assert(document.html.includes(policy.originalUrl), `No original policy link: ${locale}/${id}`);
	});
}
await pool(tasks, task => task(), 4);

// ---- Static asset count of a build (Workers: 20,000 files per version on Free, 100,000 on Paid) ----
if (distDir) await check(() => {
	const ignored = readFileSync(join(distDir, '.assetsignore'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
	for (const dir of ['/media/petit-planet/', '/fonts/petit-planet/', '/media/gta6/', '/fonts/gta6/']) assert(ignored.includes(dir), `${dir} must stay out of static assets (R2)`);
	const deployed = readdirSync(distDir, { recursive: true, withFileTypes: true })
		.filter(entry => entry.isFile())
		.map(entry => `/${relative(distDir, join(entry.parentPath, entry.name)).split(sep).join('/')}`)
		.filter(path => path !== '/.assetsignore' && !ignored.some(prefix => path.startsWith(prefix)));
	assert(deployed.length < 100_000, `${deployed.length} static asset files exceed the 100,000 per-version limit`);
	console.log(`${deployed.length} static asset files to deploy (limit 100,000 on Workers Paid).`);
});

console.log(`${checks} checks: ${policies.files.length} legacy policy files, ${mediaManifest.assets.length} store images, ${expectedUrls.length} site pages, sitemaps (${wikiUrls} wiki URLs), robots/llms, translations.`);
if (failures.length) {
	console.log(`\n${failures.length} failed:\n  ${failures.slice(0, 80).join('\n  ')}${failures.length > 80 ? `\n  … and ${failures.length - 80} more` : ''}`);
	process.exitCode = 1;
} else console.log('All passed.');
