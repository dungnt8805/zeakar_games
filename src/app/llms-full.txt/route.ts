import { textResponse } from '@/lib/site-files';
import { llmsFull } from '@/site/lib/llms';
import { SITE } from '@/site/seo';

export const dynamic = 'force-static';

export function GET() {
	return textResponse(llmsFull(new URL(SITE)));
}
