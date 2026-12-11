import { HUB_PAGE_SIZE, SITE_ORIGIN, WIKIS, refRel } from '@/lib/paths';
import { getUrls, getWiki } from '@/lib/wiki';
import { wikiAlternates } from '@/lib/wiki-seo';

// /sitemap/index.xml lists one sitemap per wiki and language, /sitemap/<wiki>.<lang>.xml; each URL there lists its
// translations as hreflang alternates (the same set as the page head: wikiAlternates), plus x-default. Hubs and
// category pages list every page of their list (/page/<n>/), counted from the seeded sizes: a sitemap reads only
// getWiki and getUrls.
export const revalidate = 86400;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const xml = (body: string) =>
	new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`, {
		headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
	});

export async function GET(_request: Request, { params }: RouteContext<'/sitemap/[file]'>) {
	const { file } = await params;
	if (file === 'index.xml') {
		const metas = (await Promise.all(WIKIS.map(getWiki))).filter(m => m !== null);
		const files = metas.flatMap(meta => meta.langs.map(lang => `<sitemap><loc>${esc(`${SITE_ORIGIN}/sitemap/${meta.id}.${lang}.xml`)}</loc></sitemap>`));
		return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.join('\n')}\n</sitemapindex>`);
	}

	const match = file.match(/^([a-z0-9-]+)\.([a-z-]+)\.xml$/);
	const meta = match && (await getWiki(match[1]));
	const lang = match?.[2] ?? '';
	if (!meta || !meta.langs.includes(lang)) return new Response('Not found', { status: 404 });
	const { entities, hubs } = await getUrls(meta.id);
	// Category types share their listed type's hub URL, so only types without `lists` own a hub. Only languages with
	// the text are listed: a page shown in English under another language is noindex.
	const refs = [
		...hubs.filter(h => meta.types[h.type] && !meta.types[h.type].lists)
			// The 'page' type has no list (its "hub" is the wiki home), so it has no /page/<n>/ either.
			.map(h => ({ rel: refRel(meta, `${h.type}/`), langs: h.langs, pages: h.type === 'page' ? 1 : pageCount(meta.types[h.type].count) })),
		...entities.map(e => ({ rel: refRel(meta, `${e.type}/${e.slug}`), langs: e.langs, pages: pageCount(e.members) })),
	].filter(r => r.langs.includes(lang));
	const seen = new Set<string>();
	const urls = refs.flatMap(({ rel, langs, pages }) =>
		Array.from({ length: pages }, (_, i) => {
			const { canonical, languages } = wikiAlternates(meta, rel, lang, langs, i + 1);
			const loc = SITE_ORIGIN + canonical;
			if (seen.has(loc)) return '';
			seen.add(loc);
			const alts = Object.entries(languages)
				.map(([code, path]) => `<xhtml:link rel="alternate" hreflang="${code}" href="${esc(SITE_ORIGIN + path)}"/>`).join('');
			return `<url><loc>${esc(loc)}</loc>${alts}</url>`;
		}).filter(Boolean));
	return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>`);
}

/** Pages of a list of `size` cards; an empty or unknown list still has its page 1. */
const pageCount = (size: number | undefined) => Math.max(1, Math.ceil((size ?? 0) / HUB_PAGE_SIZE));
