import { fieldValueText, attrRefs } from '@/components/Attrs';
import type { RenderCtx } from '@/components/Blocks';
import { fieldLabel, termLabel } from './labels';
import { mediaUrl, refPath } from './paths';
import { ui } from './ui';
import { getCards, type Card, type ListPage, type WikiMeta } from './wiki';

// The rows a hub's list shows (HubGrid), built the same way for a server-rendered page and for the whole list the
// client fetches from /wiki-list/ when someone searches or filters.

export type HubItem = { href: string; name: string; image: string | null; facts: string; values: Record<string, string[]>; group: string | null };
export type HubFilter = { key: string; label: string; options: { value: string; label: string }[] };
export type HubGroup = { value: string; label: string };

/** URL of a list's full JSON (app/wiki-list), e.g. /wiki-list/gta6.vi.vehicle-classes~standout.json. */
export const listUrl = (meta: WikiMeta, lang: string, list: string) => `/wiki-list/${meta.id}.${lang}.${list.replaceAll('/', '~')}.json?v=${meta.version}`;

/** Cards of `type` (in display order) as list rows: link, picture, card facts, filter values and group. */
export async function buildHubItems(meta: WikiMeta, lang: string, terms: Record<string, string>, type: string, cards: Card[]): Promise<HubItem[]> {
	const schema = meta.types[type];
	const cardFields = schema.fields.filter(f => schema.card?.includes(f.key) && !f.hidden);
	const refs = await getCards(meta.id, lang, [...new Set(cards.flatMap(c => attrRefs(cardFields, c.attrs)))]);
	const ctx: RenderCtx = { meta, lang, terms, cards: new Map(refs.map(c => [`${c.type}/${c.slug}`, c])) };
	return cards.map((c): HubItem => ({
		href: refPath(meta, lang, `${type}/${c.slug}`),
		name: c.name,
		image: mediaUrl(c.image),
		facts: cardFields.map(f => fieldValueText(f, type, c.attrs[f.key], ctx, f.key, c.attrs)).filter(Boolean).join(' · '),
		values: Object.fromEntries((schema.filters ?? []).map(k => [k, [c.attrs[k] as string | string[]].flat().filter(Boolean).map(String)])),
		group: schema.group ? String([c.attrs[schema.group]].flat()[0] ?? '') || null : null,
	}));
}

/**
 * The filters and group headings of a list of `type`, from the facets of the whole list (not just one page), so
 * every page offers the same choices. Filters with a single option are dropped.
 */
export async function buildHubFilters(meta: WikiMeta, lang: string, terms: Record<string, string>, type: string, facets: ListPage['facets']) {
	const schema = meta.types[type];
	const isRef = (key: string) => {
		const kind = schema.fields.find(f => f.key === key)?.kind;
		return kind === 'ref' || kind === 'refs';
	};
	const keys = (schema.filters ?? []).filter(k => (facets[k]?.length ?? 0) > 1);
	const labelled = schema.group && !keys.includes(schema.group) ? [...keys, schema.group] : keys;
	const refCards = await getCards(meta.id, lang, [...new Set(labelled.filter(isRef).flatMap(k => facets[k] ?? []))]);
	const names = new Map(refCards.map(c => [`${c.type}/${c.slug}`, c.name]));
	const label = (key: string, value: string) => (isRef(key) ? names.get(value) ?? value : termLabel(terms, key, value));
	const filters: HubFilter[] = keys
		.map(key => ({
			key,
			label: fieldLabel(terms, type, key),
			options: facets[key].map(value => ({ value, label: label(key, value) })).sort((a, b) => a.label.localeCompare(b.label, lang, { numeric: true })),
		}))
		.filter(f => f.options.length > 1);
	// Headings for the group sections (a ref group, like animals' groups, is named by its card); ungrouped items
	// come last under "Other".
	const groups: HubGroup[] | null = schema.group
		? [...(facets[schema.group] ?? []).map(value => ({ value, label: label(schema.group!, value) })), { value: '', label: ui(lang).other }]
		: null;
	return { filters, groups };
}
