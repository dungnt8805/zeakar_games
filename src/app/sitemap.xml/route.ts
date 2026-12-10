import { sitemapIndex, wikiSitemaps } from '@/lib/site-files';
import { SITE } from '@/site/seo';

// The sitemap index: the site pages, then each wiki's per-language sitemaps (a sitemap index can't list another
// index, so the wikis' languages are listed here directly).
export const revalidate = 86400;

export async function GET() {
	return sitemapIndex([
		new URL('/sitemap-site.xml', SITE).href,
		...(await wikiSitemaps('petit-planet')),
		...(await wikiSitemaps('gta6')),
	]);
}
