// Checks a running site (`npm run start` of a build, `npm run dev`, or production) against the rules the Astro build
// enforced in scripts/verify-build.mjs: hash-locked legacy policy files, app policy URLs, store images, privacy
// documents, sitemaps, robots/llms files, translations, and the SEO head of every site page. It also runs the offline
// wiki data validator (scripts/validate-data.ts, all wikis), which must exit 0.
// Every failed check is listed (not just the first), so a partly ported site shows everything that is left.
//
//   node scripts/verify.ts https://lamian.dev
//   node scripts/verify.ts http://localhost:3000                       # npm run build && npm run start
//
// The wikis' content is only in Postgres, so a local copy needs `npm run db:dev` and `npm run db:seed` first. For each
// wiki in data/*/wiki.json and the languages en, vi and ja (where the wiki has them), checks the
// indexing of the wikis:
//   - /sitemap/<wiki>.<lang>.xml: a sample of up to 40 URLs (with every /page/<n>/ URL of the hub with the most
//     pages) answers 200, its <link rel=canonical> is the URL itself, its hreflang alternates (x-default included)
//     are exactly the sitemap's xhtml:link set, and it is not noindex;
//   - that hub's pagination: /page/1/ answers 308 to the hub, /page/<last+1>/ answers 404, and page 2 has a
//     nav.pager with rel=prev (and rel=next when there is a page 3) and a self canonical;
//   - /wiki-index/<wiki>.<lang>.json has the { n, p, t, a?, h? } entries, at least one a section hub (h: 1);
//   - /wiki-list/<wiki>.<lang>.<type>~.json of that hub lists as many items as the hub's .hub-count data-total.
//
// --dev skips the styled root .html files and /.nojekyll, for a dev server that does not run src/proxy.ts the same way.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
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
if (!origin) throw new Error('usage: node scripts/verify.ts <origin> [--dev]');
const dev = args.includes('--dev');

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
const gameIds = [...gamesSource.matchAll(/id: '([^']+)',\s+privacyUrl: '/g)].map(m => m[1]);
// The first games' policies were published on game.lamian.dev and must keep their URLs; newer ones live on lamian.dev.
const appPolicies: Record<string, string> = Object.fromEntries([...gamesSource.matchAll(/id: '([^']+)',\s+privacyUrl: '(https:\/\/game\.lamian\.dev\/[^']+)'/g)].map(m => [m[1], m[2]]));
const media = json(join(app, 'src/site/data/game-media.json')) as Record<string, Record<string, { icon: string; banner: string; screenshots: string[] }>>;
const mediaManifest = json(join(repo, 'docs/ui-review/google-play-media-manifest.json')) as { listings: { id: string; locale: string; app_policy_url: string }[]; assets: { path: string; sha256: string }[] };
const messages = json(join(app, 'src/site/i18n/messages.json'));
const arcadeContent = json(join(app, 'src/site/i18n/arcade-games.json'));
const translatedPolicies = json(join(app, 'src/site/data/privacy-translations.json')) as Record<string, { originalUrl: string; locales: Record<string, string> }>;
const capyPolicy = json(join(app, 'src/site/data/capy-tidy-policy.json')) as { name: string; privacy: string; terms: string; icon: string };
const arcadeIds = Object.keys(messages.en.arcade.games);
const gameRoutes = gameIds.map(id => `/games/${id}/`);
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

// ---- Capy Tidy's standalone app policy URLs (public originals, shared presentation) ----
await pool([capyPolicy.privacy, capyPolicy.terms], async path => {
	const html = await text(path);
	const original = readFileSync(join(repo, 'public', path), 'utf8');
	assert.equal(stripLegacyPresentation(html), original, `Capy Tidy document differs from source: ${path}`);
	if (!dev) {
		assert(html.includes('milaan-policy-head:start'), `Missing policy presentation: ${path}`);
		assert.equal(cheerio.load(html)('h1.legal-title').text(), capyPolicy.name);
	}
	assert(html.includes('support@lamian.dev') && html.includes('2026-12-29'), `Missing support or effective date: ${path}`);
	const other = path === capyPolicy.privacy ? capyPolicy.terms : capyPolicy.privacy;
	assert(cheerio.load(html)(`a[href="https://lamian.dev${other}"]`).length > 0, `Missing cross-link: ${path}`);
});
await check(async () => assert.equal(sha256(await get(capyPolicy.icon)), sha256(readFileSync(join(repo, 'public', capyPolicy.icon))), 'Capy Tidy policy icon changed'));

// ---- Harbor Rush standalone policies, with matching store name and reciprocal links ----
const harborPolicy = json(join(app, 'src/site/data/harbor-rush-policy.json')) as { name: string; privacy: string; terms: string; icon: string };
await pool([harborPolicy.privacy, harborPolicy.terms], async path => {
  const html = await text(path);
  assert.equal(stripLegacyPresentation(html), readFileSync(join(repo, 'public', path), 'utf8'), `Harbor Rush document differs from source: ${path}`);
  if (!dev) assert.equal(cheerio.load(html)('h1.legal-title').text(), harborPolicy.name);
  assert(html.includes('support@lamian.dev') && html.includes('2027-01-01'), `Missing effective date/support: ${path}`);
  const other = path === harborPolicy.privacy ? harborPolicy.terms : harborPolicy.privacy;
  assert(cheerio.load(html)(`a[href="https://lamian.dev${other}"]`).length > 0, `Missing cross-link: ${path}`);
});
await check(async () => assert.equal(sha256(await get(harborPolicy.icon)), sha256(readFileSync(join(repo, 'public', harborPolicy.icon))), 'Harbor Rush icon differs'));

// ---- App policy URLs and store media ----
await check(() => {
	assert.equal(Object.keys(appPolicies).length, 7, 'Expected 7 app policy URLs in games.ts');
	for (const url of Object.values(appPolicies)) assert(policies.files.some(file => file.path === new URL(url).pathname), `App policy URL is not preserved: ${url}`);
	for (const listing of mediaManifest.listings.filter(listing => listing.id in appPolicies)) assert.equal(appPolicies[listing.id], listing.app_policy_url, `Published app policy URL changed for ${listing.id}/${listing.locale}`);
	assert.deepEqual(Object.keys(media), gameIds, 'Expected media for every game');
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

// ---- Contact-only support page (also available in regions where game pages are restricted) ----
await check(async () => {
	const { $ } = await page('/support.html');
	assert.equal($('h1').text(), 'App support', 'Support page heading');
	assert.equal($('script, iframe, form, img, video, audio, object, embed, link').length, 0, 'Support page must be self-contained');
	const links = $('a').map((_, link) => $(link).attr('href')).get();
	assert.equal(links.length, 4, 'Support page contact links');
	assert.deepEqual([...new Set(links)].sort(), ['mailto:milaanmobilegames@gmail.com', 'mailto:support@lamian.dev'], 'Support page must contain only contact links');
	assert.equal($('[lang="vi"] h2').text(), 'Hỗ trợ ứng dụng', 'Vietnamese support page');
});

// ---- Static files the old hosts needed ----
await pool(arcadeIds, id => get(`/playable/${id}/index.html`));
await check(async () => assert.equal((await text('/CNAME')).trim(), 'lamian.dev', 'CNAME must name lamian.dev'));
if (!dev) await check(() => get('/.nojekyll'));

// ---- Sitemaps, robots, llms ----
const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
let wikiUrls = 0;
await check(async () => {
	const parts = locs(await text('/sitemap.xml'));
	assert.equal(parts[0], `${SITE}/sitemap-site.xml`, 'Sitemap index must start with the site pages');
	for (const wiki of ['gta6', 'petit-planet', 'ananta', 'nexus-anima']) {
		assert(parts.some(p => p.startsWith(`${SITE}/sitemap/${wiki}.`)), `Sitemap index must list ${wiki}`);
	}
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
// ---- Wiki data (offline): schemas, refs, texts and terms of every wiki in data/ ----
await check(() => {
	const run = spawnSync(process.execPath, [join(app, 'scripts/validate-data.ts')], { cwd: app, encoding: 'utf8' });
	const errors = `${run.stdout ?? ''}${run.stderr ?? ''}`.split('\n').filter(l => /error/i.test(l)).slice(0, 3).join(' | ');
	assert.equal(run.status, 0, `scripts/validate-data.ts exited ${run.status ?? run.signal}${errors ? `: ${errors}` : ''}`);
});

// ---- Wiki indexing: sitemaps against page heads, pagination, search index, list JSON ----
const wikiStats = { sitemaps: 0, pages: 0, paginated: 0, indexes: 0, lists: 0 };
{
	type WikiJson = { id: string; langs: string[]; types: Record<string, { path?: string; lists?: unknown }> };
	const wikis = readdirSync(join(app, 'data'), { withFileTypes: true })
		.filter(d => d.isDirectory() && existsSync(join(app, 'data', d.name, 'wiki.json')))
		.map(d => json(join(app, 'data', d.name, 'wiki.json')) as WikiJson);
	const unescape = (s: string) => s.replace(/&lt;/g, '<').replace(/&amp;/g, '&');
	const sitePath = (url: string) => (url.startsWith(SITE) ? url.slice(SITE.length) : new URL(url, SITE).pathname);
	const pairs = (list: [string, string][]) => list.map(([code, href]) => `${code} ${href}`).sort();
	const wikiTasks: (() => Promise<void>)[] = [];
	for (const wiki of wikis) for (const lang of ['en', 'vi', 'ja'].filter(l => wiki.langs.includes(l))) {
		const prefix = `${lang === 'en' ? '' : `/${lang}`}/${wiki.id}/`;
		/** The hub type whose URL is `path` (a hub of a type without `lists`), or null. */
		const hubType = (path: string) => {
			const rel = path.startsWith(prefix) ? path.slice(prefix.length).replace(/\/$/, '') : null;
			return Object.entries(wiki.types).find(([type, t]) => type !== 'page' && !t.lists && (t.path ?? type) === rel)?.[0] ?? null;
		};
		wikiTasks.push(async () => {
			const sitemap = `/sitemap/${wiki.id}.${lang}.xml`;
			const xml = await text(sitemap);
			wikiStats.sitemaps++;
			const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>(.*?)<\/url>/g)].map(m => ({
				loc: unescape(m[1]),
				alts: [...m[2].matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map(a => [a[1], unescape(a[2])] as [string, string]),
			}));
			assert(urls.length > 0, `${sitemap} lists no URLs`);
			assert(urls.every(u => u.alts.some(([code]) => code === 'x-default')), `${sitemap}: a URL has no x-default alternate`);
			// The hub with the most /page/<n>/ URLs; all of them are checked, plus an even spread of the rest.
			const paged = new Map<string, number>();
			for (const { loc } of urls) {
				const m = sitePath(loc).match(/^(.*\/)page\/(\d+)\/$/);
				if (m && hubType(m[1])) paged.set(m[1], Math.max(paged.get(m[1]) ?? 0, Number(m[2])));
			}
			const [hub, last] = [...paged].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
			const sample = urls.filter(u => hub && sitePath(u.loc).startsWith(`${hub}page/`)).slice(0, 40);
			const rest = urls.filter(u => !sample.includes(u));
			const step = Math.max(1, rest.length / Math.max(1, 40 - sample.length));
			for (let i = 0; sample.length < 40 && Math.floor(i) < rest.length; i += step) sample.push(rest[Math.floor(i)]);
			await pool(sample, async ({ loc, alts }) => {
				const path = sitePath(loc);
				const { $ } = await page(path);
				wikiStats.pages++;
				assert.equal($('link[rel="canonical"]').attr('href'), loc, `Wrong canonical: ${path}`);
				const head = $('link[rel="alternate"][hreflang]').toArray().map(el => [$(el).attr('hreflang')!, $(el).attr('href')!] as [string, string]);
				assert.deepEqual(pairs(head), pairs(alts), `hreflang alternates differ from ${sitemap}: ${path}`);
				assert(!/noindex/i.test($('meta[name="robots"]').attr('content') ?? ''), `Sitemap URL is noindex: ${path}`);
			}, 4);
			if (!hub) return;
			// Pagination of that hub: /page/1/ is the hub itself, past the end is not found, page 2 links both ways.
			wikiStats.paginated++;
			const first = await fetch(`${origin}${hub}page/1/`, { redirect: 'manual' });
			assert.equal(first.status, 308, `${hub}page/1/ must answer 308, got ${first.status}`);
			assert.equal(new URL(first.headers.get('location') ?? '', origin).pathname, hub, `${hub}page/1/ must redirect to ${hub}`);
			assert.equal((await fetch(`${origin}${hub}page/${last + 1}/`, { redirect: 'manual' })).status, 404, `${hub}page/${last + 1}/ must answer 404`);
			const second = (await page(`${hub}page/2/`)).$;
			assert(second('nav.pager a[rel="prev"]').length, `No rel=prev link in nav.pager: ${hub}page/2/`);
			if (last > 2) assert(second('nav.pager a[rel="next"]').length, `No rel=next link in nav.pager: ${hub}page/2/`);
			assert.equal(second('link[rel="canonical"]').attr('href'), `${SITE}${hub}page/2/`, `Page 2 must be its own canonical: ${hub}page/2/`);
			// The hub's whole list as JSON (filters and search) has as many items as the hub says it has.
			const type = hubType(hub)!;
			const listFile = `/wiki-list/${wiki.id}.${lang}.${type.replaceAll('/', '~')}~.json`; // a list key's '/' is written '~'
			const list = JSON.parse(await text(listFile)) as unknown[];
			const total = Number((await page(hub)).$('.hub-count').first().attr('data-total') ?? -1); // the list's size, unformatted
			assert(Array.isArray(list) && list.length === total, `${listFile} has ${list.length} items, ${hub} shows ${total}`);
			wikiStats.lists++;
		});
		wikiTasks.push(async () => {
			const path = `/wiki-index/${wiki.id}.${lang}.json`;
			const entries = JSON.parse(await text(path)) as { n: unknown; p: unknown; t: unknown; a?: unknown; h?: unknown }[];
			assert(Array.isArray(entries) && entries.length, `${path} is empty`);
			const bad = entries.find(e => typeof e.n !== 'string' || typeof e.p !== 'string' || typeof e.t !== 'string' || (e.a !== undefined && typeof e.a !== 'string') || (e.h !== undefined && e.h !== 1));
			assert(!bad, `${path}: entry is not { n, p, t, a?, h? }: ${JSON.stringify(bad)}`);
			assert(entries.some(e => e.h === 1), `${path} has no section hub (h: 1)`);
			wikiStats.indexes++;
		});
	}
	await pool(wikiTasks, task => task(), 2);
}

await check(async () => assert((await text('/robots.txt')).includes(`Sitemap: ${SITE}/sitemap.xml`), 'Missing robots.txt sitemap URL'));
await check(async () => {
	const llms = await text('/llms.txt');
	const llmsFull = await text('/llms-full.txt');
	for (const route of [...arcadeRoutes, ...gameRoutes]) {
		assert(llms.includes(`](${SITE}${route})`), `llms.txt is missing ${route}`);
		assert(llmsFull.includes(`URL: ${SITE}${route}\n`), `llms-full.txt is missing ${route}`);
	}
	// Each wiki's home and section hubs are listed, and every wiki link answers 200.
	const wikiLinks = [...llms.matchAll(/\]\((https:\/\/lamian\.dev\/(?:gta6|petit-planet|ananta|nexus-anima)\/[^)]*)\)/g)].map(m => m[1]);
	for (const wiki of ['gta6', 'petit-planet', 'ananta', 'nexus-anima']) assert(wikiLinks.includes(`${SITE}/${wiki}/`), `llms.txt is missing the ${wiki} wiki`);
	await pool(wikiLinks, link => get(new URL(link).pathname), 4);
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
		for (const path of [capyPolicy.privacy, capyPolicy.terms]) assert(directory.$(`a[href="${path}"]`).length, `Capy Tidy policy not linked from directory: ${locale}/${path}`);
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

// ---- The API behind the reverse proxy (deploy/nginx.conf): changes from our own pages pass, those from other sites do not ----
// The path does not exist, so 404 means that the origin check let the request through.
for (const [from, status] of [[SITE, 404], ['https://example.com', 403], ['null', 403]] as const) await check(async () => {
	const headers = { origin: from, 'x-forwarded-host': new URL(SITE).host, 'x-forwarded-proto': 'https' };
	const res = await fetch(`${origin}/api/origin-check`, { method: 'POST', headers });
	assert.equal(res.status, status, `API request from ${from}: status ${res.status}, expected ${status}`);
});

console.log(`${checks} checks: ${policies.files.length} legacy policy files, ${mediaManifest.assets.length} store images, ${expectedUrls.length} site pages, sitemaps (${wikiUrls} wiki URLs), robots/llms, translations, wiki data, wikis: ${wikiStats.sitemaps} sitemaps, ${wikiStats.pages} pages, ${wikiStats.paginated} paginated hubs, ${wikiStats.indexes} search indexes, ${wikiStats.lists} list files.`);
if (failures.length) {
	console.log(`\n${failures.length} failed:\n  ${failures.slice(0, 80).join('\n  ')}${failures.length > 80 ? `\n  … and ${failures.length - 80} more` : ''}`);
	process.exitCode = 1;
} else console.log('All passed.');
