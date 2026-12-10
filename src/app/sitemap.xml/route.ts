import { sitemapIndex } from '@/lib/site-files';
import { SITE } from '@/site/seo';

// The sitemap index: the site pages, then each wiki's per-language sitemaps (a sitemap index can't list another
// index, so the wikis' languages are listed here directly).
export const revalidate = 86400;

export async function GET() {
	// The wikis are switched off (worker-entry.ts), so only the site pages are listed.
	return sitemapIndex([new URL('/sitemap-site.xml', SITE).href]);
}
