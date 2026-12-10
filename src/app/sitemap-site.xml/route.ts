import { sitePaths, xmlResponse } from '@/lib/site-files';
import { SITE } from '@/site/seo';

// Site pages outside the wikis.
export const dynamic = 'force-static';

export function GET() {
	return xmlResponse([
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...sitePaths().map(path => `  <url><loc>${new URL(path, SITE).href}</loc></url>`),
		'</urlset>',
	]);
}
