import { ARCADE_GAMES } from '@/site/data/arcade';
import { GAMES } from '@/site/data/games';
import PRIVACY from '@/site/data/privacy-translations.json';
import { LOCALES, localizedArcadePath, localizedGamePath, localizedPath } from '@/site/i18n/ui';
import { SITE } from '@/site/seo';
import { getWiki } from './wiki';

// The site's text and XML files at the root (robots.txt, llms*.txt, sitemap*.xml); routes in app/<file>/route.ts.

export const textResponse = (body: string) => new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
export const xmlResponse = (lines: string[]) =>
	new Response(['<?xml version="1.0" encoding="UTF-8"?>', ...lines].join('\n'), { headers: { 'content-type': 'application/xml; charset=utf-8' } });

/** Every canonical site page outside the wikis (the Astro site's sitemap-site.xml). */
export function sitePaths() {
	return LOCALES.flatMap(lang => [
		localizedPath(lang),
		localizedArcadePath(lang),
		...ARCADE_GAMES.map(game => localizedArcadePath(lang, game.id)),
		localizedPath(lang, '/play/privacy/'),
		localizedPath(lang, '/policies/'),
		...Object.keys(PRIVACY).map(id => localizedPath(lang, `/policies/${id}/`)),
		...GAMES.map(game => localizedGamePath(lang, game.id)),
	]);
}

/** The per-language sitemaps of a wiki (app/sitemap/[file]/route.ts serves them from Postgres). */
export async function wikiSitemaps(wiki: string) {
	const meta = await getWiki(wiki);
	return (meta?.langs ?? []).map(lang => new URL(`/sitemap/${wiki}.${lang}.xml`, SITE).href);
}

export const sitemapIndex = (urls: string[]) => xmlResponse([
	'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
	...urls.map(url => `  <sitemap><loc>${url}</loc></sitemap>`),
	'</sitemapindex>',
]);
