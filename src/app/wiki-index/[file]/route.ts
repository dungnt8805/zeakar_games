import { typeLabel } from '@/lib/labels';
import { refPath } from '@/lib/paths';
import { getIndex, getTerms, getWiki } from '@/lib/wiki';

// /wiki-index/<wiki>.<lang>.json: every entity's name, page and type label, for the wiki sidebar's search
// (src/site/client/wiki-nav.ts). Regenerated with the pages (ISR), cached by browsers for a day.
export const revalidate = 604800;

export async function GET(_request: Request, { params }: RouteContext<'/wiki-index/[file]'>) {
	const match = (await params).file.match(/^([a-z0-9-]+)\.([a-z-]+)\.json$/);
	const meta = match && (await getWiki(match[1]));
	const lang = match?.[2] ?? '';
	if (!meta || !meta.langs.includes(lang)) return new Response('Not found', { status: 404 });
	const [entries, terms] = await Promise.all([getIndex(meta.id, lang), getTerms(meta.id, lang)]);
	const items = entries
		.filter(e => meta.types[e.type] && !(e.type === 'page' && e.slug === 'home'))
		.map(e => ({ n: e.name, p: refPath(meta, lang, `${e.type}/${e.slug}`), t: e.type === 'page' ? '' : typeLabel(terms, e.type) }))
		.sort((a, b) => a.n.localeCompare(b.n, lang));
	return new Response(JSON.stringify(items), {
		headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=86400' },
	});
}
