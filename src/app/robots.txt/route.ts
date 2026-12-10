import { textResponse } from '@/lib/site-files';
import { SITE } from '@/site/seo';

export const dynamic = 'force-static';

export function GET() {
	return textResponse(`User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: ${new URL('/sitemap.xml', SITE).href}\n# LLM-readable site map: ${new URL('/llms.txt', SITE).href}\n`);
}
