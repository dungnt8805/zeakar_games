import { typeLabel } from '@/lib/labels';
import { refPath } from '@/lib/paths';
import { ui } from '@/lib/ui';
import { getIndex, getTerms, getWiki } from '@/lib/wiki';

// /wiki-index/<wiki>.<lang>.json: every section hub and entity, for the wiki sidebar's search
// (src/site/client/wiki-nav.ts). Each entry is { n: name, p: page, t: badge, a?: English name, h?: 1 for a hub }.
// Built from one seeded search_index row, the terms and the wiki row. Regenerated with the pages (ISR). Pages link it
// with ?v=<seed version> (lib/store/types WikiMeta), so browsers may keep it for a week: a new seed changes the URL.
export const revalidate = 604800;

type Item = { n: string; p: string; t: string; a?: string; h?: 1 };

export async function GET(_request: Request, { params }: RouteContext<'/wiki-index/[file]'>) {
	const match = (await params).file.match(/^([a-z0-9-]+)\.([a-z-]+)\.json$/);
	const meta = match && (await getWiki(match[1]));
	const lang = match?.[2] ?? '';
	if (!meta || !meta.langs.includes(lang)) return new Response('Not found', { status: 404 });
	const [entries, terms] = await Promise.all([getIndex(meta.id, lang), getTerms(meta.id, lang)]);
	const section = ui(lang).section;
	const items = entries
		.filter(e => meta.types[e.type] && !(e.type === 'page' && e.slug === 'home'))
		.map(e => {
			const hub = e.slug === '';
			const item: Item = {
				n: e.name,
				p: refPath(meta, lang, `${e.type}/${e.slug}`),
				t: hub ? section : e.type === 'page' ? '' : typeLabel(terms, e.type),
			};
			if (e.en) item.a = e.en;
			if (hub) item.h = 1;
			return item;
		})
		.sort((a, b) => a.n.localeCompare(b.n, lang));
	return new Response(JSON.stringify(items), {
		headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=604800' },
	});
}
