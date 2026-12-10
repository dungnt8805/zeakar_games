import { textResponse } from '@/lib/site-files';
import { llmsIndex } from '@/site/lib/llms';
import { SITE } from '@/site/seo';

export const dynamic = 'force-static';

export function GET() {
	return textResponse(llmsIndex(new URL(SITE)));
}
