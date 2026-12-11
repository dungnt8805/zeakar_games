import { buildHubItems } from '@/lib/hub-items';
import { getListAll, getListPage, getTerms, getWiki } from '@/lib/wiki';

// /wiki-list/<wiki>.<lang>.<list>.json: a whole hub or category list as HubGrid rows, in display order, for searching
// and filtering beyond the page shown (components/HubGrid.tsx). The list key's '/' is written '~'
// (gta6.vi.vehicle-classes~standout.json). Regenerated with the pages (ISR). Pages link it with
// ?v=<seed version> (lib/store/types WikiMeta), so browsers may keep it for a week: a new seed changes the URL.
export const revalidate = 604800;

const notFound = () => new Response('Not found', { status: 404 });

export async function GET(_request: Request, { params }: RouteContext<'/wiki-list/[file]'>) {
	const match = (await params).file.match(/^([a-z0-9-]+)\.([a-z-]+)\.([a-z0-9~-]+)\.json$/);
	const meta = match && (await getWiki(match[1]));
	const lang = match?.[2] ?? '';
	if (!match || !meta || !meta.langs.includes(lang)) return notFound();
	const list = match[3].replaceAll('~', '/');
	// A hub ("type/", type paths may hold '/') of a type with its own list, or an existing category entity
	// ("category-type/slug"; every one has a list, so its first list_pages row, without cards, says it exists).
	const i = list.lastIndexOf('/');
	const owner = list.slice(0, i);
	const slug = list.slice(i + 1);
	const schema = i > 0 && owner !== 'page' ? meta.types[owner] : undefined;
	let type: string | null = null;
	if (schema && !slug && !schema.lists) type = owner;
	else if (schema?.lists && slug && (await getListPage(meta.id, list, lang, 1, 0))) type = schema.lists.type;
	if (!type) return notFound();
	const [cards, terms] = await Promise.all([getListAll(meta.id, list, lang), getTerms(meta.id, lang)]);
	const items = await buildHubItems(meta, lang, terms, type, cards);
	return new Response(JSON.stringify(items), {
		headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=604800' },
	});
}
