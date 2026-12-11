import { WIKIS } from '@/lib/paths';
import { sitemapIndex, wikiSitemaps } from '@/lib/site-files';
import { SITE } from '@/site/seo';

// The sitemap index: the site pages, then each wiki's per-language
// sitemaps (a sitemap index can't list another index, so the wikis' languages are listed here directly). Rendered per
// request: the wikis' languages come from Postgres, which the build does not need.
export const dynamic = 'force-dynamic';

export async function GET() {
	const wikis = (await Promise.all(WIKIS.map(wikiSitemaps))).flat();
	return sitemapIndex([new URL('/sitemap-site.xml', SITE).href, ...wikis]);
}
