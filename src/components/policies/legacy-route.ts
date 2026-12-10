import { LEGACY_PAGES, type LegacyPage } from './legacy-pages.generated';

/**
 * A route handler for an extensionless legacy policy URL (/privacy/, /tos/, /math_privacy/, /sudoku_policy/): the
 * original document in the shared policy look, exactly as the Astro site served it. English only, like before.
 */
export function legacyPolicyRoute(name: LegacyPage) {
	return async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
		if ((await params).lang !== 'en') return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
		return new Response(LEGACY_PAGES[name], { headers: { 'content-type': 'text/html; charset=utf-8' } });
	};
}
