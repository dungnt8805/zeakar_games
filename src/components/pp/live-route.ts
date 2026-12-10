import type { Metadata } from 'next';
import WikiPage, { generateMetadata as wikiMetadata } from '@/app/[lang]/[wiki]/[[...path]]/page';
import { MEDIA_ORIGIN } from './media';

type WikiProps = Parameters<typeof WikiPage>[0];
// These pages have no image of their own; the old pages used the wiki's hero image for sharing.
const SHARE_IMAGE = `${MEDIA_ORIGIN}/media/petit-planet/ui/hero_planet.webp`;

/**
 * A Petit Planet page with live data, served by the wiki page but from its own route, so it can be cached for
 * minutes (the wiki route caches for a week): the server-rendered codes stay fresh for crawlers.
 */
export function liveRoute(slug: string) {
	const params = (p: Promise<{ lang: string }>) => p.then(({ lang }) => ({ lang, wiki: 'petit-planet', path: [slug] }));
	return {
		generateMetadata: async ({ params: p }: { params: Promise<{ lang: string }> }): Promise<Metadata> => {
			const meta = await wikiMetadata({ params: params(p) } as WikiProps);
			if (!meta.openGraph || meta.openGraph.images) return meta;
			return { ...meta, openGraph: { ...meta.openGraph, images: [SHARE_IMAGE] }, twitter: { card: 'summary_large_image' } };
		},
		Page: ({ params: p }: { params: Promise<{ lang: string }> }) => WikiPage({ params: params(p) } as WikiProps),
	};
}
