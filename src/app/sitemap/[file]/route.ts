import { SITE_ORIGIN, WIKIS, refPath } from '@/lib/paths';
import { getUrls, getWiki } from '@/lib/wiki';

// /sitemap/index.xml lists one sitemap per wiki and language, /sitemap/<wiki>.<lang>.xml; each URL there lists its
// translations as hreflang alternates.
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
	// Category types share their listed type's hub URL, so only types without `lists` own a hub.
	const refs = [
		...hubs.filter(h => meta.types[h.type] && !meta.types[h.type].lists).map(h => ({ ref: `${h.type}/`, langs: h.langs })),
		...entities.map(e => ({ ref: `${e.type}/${e.slug}`, langs: e.langs })),
	].filter(r => r.langs.includes(lang));
	const seen = new Set<string>();
	const urls = refs.flatMap(({ ref, langs }) => {
		const loc = SITE_ORIGIN + refPath(meta, lang, ref);
		if (seen.has(loc)) return [];
		seen.add(loc);
		const alts = meta.langs.filter(l => langs.includes(l))
			.map(l => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(SITE_ORIGIN + refPath(meta, l, ref))}"/>`).join('');
		return [`<url><loc>${esc(loc)}</loc>${alts}</url>`];
	});
	return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>`);
}
