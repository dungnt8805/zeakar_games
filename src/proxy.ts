import { NextResponse, type NextRequest } from 'next/server';

// Every page lives under app/[lang]; English URLs have no prefix (/play/x is /en/play/x internally), as on the
// Astro site. /en/... redirects to the unprefixed URL.
const LANGS = new Set(['en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko', 'de', 'es', 'es-mx', 'pt-br', 'it', 'pl', 'ru', 'zh-hant']);

export function proxy(request: NextRequest) {
	if (!new URL(request.url).pathname.endsWith('/')) {
		const target = new URL(request.url);
		target.pathname += '/';
		return NextResponse.redirect(target, 308);
	}
	const url = request.nextUrl;
	const first = url.pathname.split('/')[1] ?? '';
	if (first === 'en') {
		const target = new URL(request.url);
		target.pathname = target.pathname.slice(3) || '/';
		return NextResponse.redirect(target, 308);
	}
	if (LANGS.has(first)) return;
	url.pathname = `/en${url.pathname}`;
	return NextResponse.rewrite(url);
}

export const config = {
	// Pages only: not Next's own files, the API, sitemaps/robots/llms, or any path with a file extension (static files).
	matcher: ['/((?!_next/|api/|sitemap/|CNAME$|.*\\.[a-z0-9]+$).*)'],
};
