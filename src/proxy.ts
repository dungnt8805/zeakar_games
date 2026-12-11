import { NextResponse, type NextRequest } from 'next/server';
import { LEGACY_FILE_NAMES } from '@/components/policies/legacy-files.generated';
import { wikisOn } from '@/lib/wikis-switch';

// Every page lives under app/[lang]; English URLs have no prefix (/play/x is /en/play/x internally), as on the
// Astro site. /en/... redirects to the unprefixed URL.
const LANGS = new Set(['en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko', 'de', 'es', 'es-mx', 'pt-br', 'it', 'pl', 'ru', 'zh-hant']);

// The GTA 6 and Petit Planet wikis are switched off unless WIKIS=on (lib/wikis-switch, which also shows the header's
// Wikis menu and the wikis' sitemaps in /sitemap.xml): their pages, search index, lists, sitemaps and the Petit Planet
// API answer 404 here, before the app runs. Local testing: WIKIS=on npm run start, then scripts/verify.ts --wikis.
// Before switching them on in production:
// - seed the wikis' Postgres (DATABASE_URL) with `npm run db:seed` so the list pages, counts, search index and sitemap
//   URLs are current, and build with WIKIS=on too (the prerendered site pages carry the header);
// - schedule the Petit Planet code bot (runScheduled in src/server/api.ts);
// - add a wiki section to llms.txt, built from data/<wiki>/wiki.json and data/<wiki>/texts/en/_types.json.
const WIKIS_OFF = /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?(?:gta6|petit-planet)(?:\/|$)|^\/wiki-index\/|^\/sitemap\/(?:gta6|petit-planet)\.|^\/sitemap-(?:gta6|petit-planet)\.xml$|^\/api\/pp\/|^\/sitemap\/index\.xml$|^\/wiki-list\//;

/** Paths that are not pages: Next's own files, the API, sitemaps, CNAME, or anything with a file extension. */
const NOT_PAGE = /^\/(?:_next\/|api\/|sitemap\/|CNAME$)|\.[a-z0-9]+$/i;

export function proxy(request: NextRequest) {
	const url = request.nextUrl;
	const path = url.pathname;
	if (!wikisOn() && WIKIS_OFF.test(path)) {
		return new NextResponse('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
	}
	const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
	if (host === 'www.lamian.dev') return NextResponse.redirect(`https://lamian.dev${path}${url.search}`, 301);

	// Static folders with an index.html (the playable games).
	if (path.startsWith('/playable/')) {
		if (path.endsWith('/')) return NextResponse.rewrite(new URL(`${path}index.html${url.search}`, request.url));
		if (!/\.[a-z0-9]+$/i.test(path)) return NextResponse.redirect(new URL(`${path}/${url.search}`, request.url), 308);
		return;
	}
	// The root legacy policy files, styled (scripts/legacy-policies.ts).
	const file = path.slice(1);
	if (LEGACY_FILE_NAMES.has(file)) return NextResponse.rewrite(new URL(`/legacy-policy/${file}`, request.url));
	// Next does not serve dotfiles from public/; this one is an empty marker kept from GitHub Pages.
	if (path === '/.nojekyll') return new NextResponse('', { headers: { 'content-type': 'text/plain' } });
	if (NOT_PAGE.test(path)) return;

	if (!path.endsWith('/')) {
		const target = new URL(request.url);
		target.pathname += '/';
		return NextResponse.redirect(target, 308);
	}
	const first = path.split('/')[1] ?? '';
	if (first === 'en') {
		const target = new URL(request.url);
		target.pathname = target.pathname.slice(3) || '/';
		return NextResponse.redirect(target, 308);
	}
	if (LANGS.has(first)) return;
	url.pathname = `/en${path}`;
	return NextResponse.rewrite(url);
}

export const config = {
	// Everything but Next's build files: the proxy also guards the switched-off wikis and the API, and serves the
	// playable folders and legacy policy files.
	matcher: ['/((?!_next/static/|_next/image).*)'],
};
