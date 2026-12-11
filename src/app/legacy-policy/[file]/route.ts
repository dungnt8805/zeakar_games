import { LEGACY_FILES } from '@/components/policies/legacy-pages.generated';

// The root legacy policy files (/privacy.html, /aster-tos.html …) in the shared policy look. src/proxy.ts rewrites
// them here; public/ keeps the original bytes.
export const dynamic = 'force-static';

export function generateStaticParams() {
	return Object.keys(LEGACY_FILES).map(file => ({ file }));
}

export async function GET(_request: Request, { params }: RouteContext<'/legacy-policy/[file]'>) {
	const html = LEGACY_FILES[(await params).file];
	if (!html) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
	return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
