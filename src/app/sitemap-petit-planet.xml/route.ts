import { sitemapIndex, wikiSitemaps } from '@/lib/site-files';

// The Astro site's petit-planet sitemap URL, which search engines already know: now an index of the wiki's per-language
// sitemaps (the same pages, one file per language).
// Read from Postgres per request (one row), so the build needs no database.
export const dynamic = 'force-dynamic';

export async function GET() {
	return sitemapIndex(await wikiSitemaps('petit-planet'));
}
